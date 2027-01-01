//! The window keeps only recently used Spaces live. Others are session data until selected.
use super::{
    Browser, Instant, Placement, Query, QueryTarget, Session, TabId, TabManager, reopen_tabs, session_of,
    translate_titles,
};
use crate::spaces::Edit;
use crate::storage::Job;
use crate::{favicons, navigation, protocol};
use std::collections::{BTreeMap, HashSet};

#[derive(Default)]
pub(super) struct Live {
    pub id: u32,
    sleeping: BTreeMap<u32, Session>,
    parked: BTreeMap<u32, (TabManager, Option<String>)>,
}

impl Live {
    pub fn restore(session: &mut Session, spaces: &[crate::spaces::Space]) -> Self {
        let known = |id| spaces.iter().any(|s| s.id == id && !s.isolated);
        let id = if known(session.space_id) {
            session.space_id
        } else {
            spaces.iter().find(|s| !s.isolated).map_or(1, |s| s.id)
        };
        let sleeping = std::mem::take(&mut session.other_spaces)
            .into_iter()
            .filter(|s| s.space_id != id && known(s.space_id))
            .map(|mut s| {
                s.other_spaces.clear();
                s.windows.clear();
                (s.space_id, s)
            })
            .collect();
        Self { id, sleeping, parked: BTreeMap::new() }
    }

    pub fn save(&self, session: &mut Session, restart: bool) {
        session.space_id = self.id;
        session.other_spaces.extend(self.sleeping.values().cloned());
        for (&id, (tabs, workspace)) in &self.parked {
            let mut saved = session_of(tabs, restart, false);
            saved.space_id = id;
            saved.workspace.clone_from(workspace);
            session.other_spaces.push(saved);
        }
    }

    pub fn background(&mut self, id: TabId) -> Option<&mut TabManager> {
        self.parked.values_mut().map(|(tabs, _)| tabs).find(|tabs| tabs.get(id).is_some())
    }

    pub(super) fn parked_sources(&self) -> impl Iterator<Item = (u32, &TabManager)> {
        self.parked.iter().map(|(&id, (tabs, _))| (id, tabs))
    }

    pub fn parked_tabs(&self) -> impl Iterator<Item = &TabManager> {
        self.parked.values().map(|(tabs, _)| tabs)
    }
}

impl Browser {
    pub(super) fn space_snapshot(&self) -> Vec<crate::storage::backup::Bundle> {
        let mut current = session_of(&self.tabs, false, false);
        self.live.save(&mut current, false);
        let mut saved = std::mem::take(&mut current.other_spaces);
        saved.push(current);
        self.config.spaces.iter().filter(|s| !s.isolated).map(|space| {
            let entry = saved.iter().position(|s| s.space_id == space.id).map(|i| saved.swap_remove(i)).unwrap_or_default();
            crate::storage::backup::Bundle {
                space: space.clone(),
                tabs: entry.tabs,
                groups: entry.groups,
                folders: Vec::new(),
                bookmarks: Vec::new(),
            }
        }).collect()
    }

    pub(super) fn install_spaces(&mut self, copies: Vec<crate::storage::backup::Bundle>) {
        for copy in copies {
            let id = copy.space.id;
            self.config.spaces.push(copy.space);
            if !copy.tabs.is_empty() {
                self.live.sleeping.insert(id, Session {
                    space_id: id, tabs: copy.tabs, groups: copy.groups, ..Default::default()
                });
            }
        }
        crate::spaces::sanitize(&mut self.config.spaces);
        self.save_config();
        self.save_session(Instant::now());
        self.mark_changed();
    }

    pub(super) fn edit_space(&mut self, from: u32, edit: Edit) {
        if matches!(edit, Edit::Create { .. }) && self.queries.values().any(|q| matches!(q, QueryTarget::SpaceTransfer(..))) {
            return;
        }
        if !crate::spaces::supports_isolation() && matches!(edit, Edit::Create { isolated: true, .. }) { return; }
        if !self.is_normal() || self.live.id != from {
            return;
        }
        if let Edit::Media { tab, command } = edit {
            self.control_media(tab, command);
            return;
        }
        // Resolve the tab in the current Space. A bookmark drag can only move an existing entry.
        match &edit {
            Edit::DropTab { tab, folder } => {
                let Some(page) = self.tabs.get(*tab).filter(|t| super::is_web(&t.url)) else { return };
                let (url, title) = (page.url.clone(), page.title.clone());
                self.drop_bookmark(&url, Some(&title), *folder);
                return;
            }
            Edit::MoveBookmark { url, folder } => {
                self.drop_bookmark(url, None, *folder);
                return;
            }
            _ => {}
        }
        if let Edit::Delete { destination, tabs, bookmarks, folders } = edit {
            if let Err(message) = self.delete_space(from, destination, tabs, bookmarks, folders) {
                self.views.eval_chrome(&format!("window.axisSpaces?.deleteError({})", serde_json::json!(message)));
            }
            return;
        }
        if let Edit::Folder { folder, .. } = &edit
            && !self.bookmark_folders.iter().any(|f| f.id == *folder)
        {
            return;
        }
        let Some(to) = crate::spaces::apply(&mut self.config.spaces, from, edit) else { return };
        self.save_config();
        if let Some(space) = self.config.spaces.iter().find(|s| s.id == to && s.isolated) {
            if crate::spaces::isolated_window(&self.paths, space, &self.config.appearance).is_err() {
                self.views.eval_chrome("window.axisSpaces?.isolationError()");
            }
        } else if to != from {
            self.change_space(to, false);
        }
        self.mark_changed();
    }

    fn delete_space(
        &mut self, from: u32, destination: Option<u32>, tabs: usize, bookmarks: usize, folders: usize,
    ) -> Result<(), &'static str> {
        if !self.is_only_window() {
            return Err("Close other browser windows before deleting a Space.");
        }
        if self.queries.values().any(|q| matches!(q, QueryTarget::SpaceTransfer(..) | QueryTarget::ImportReply { .. })) {
            return Err("Wait for the current import or export to finish.");
        }
        let mut remaining = self.config.spaces.clone();
        let index = remaining.iter().position(|s| s.id == from && !s.isolated).ok_or("Space unavailable.")?;
        let old = remaining.remove(index);
        let target = remaining.iter_mut()
            .find(|s| !s.isolated && destination.is_none_or(|id| id == s.id))
            .ok_or("Keep at least one shared Space.")?;
        let to = target.id;
        if destination.is_some() {
            target.icons.extend(old.icons);
            target.expanded.extend(old.expanded);
        }
        if tabs != self.tabs.len() || bookmarks != self.bookmarks.len() || folders != self.bookmark_folders.len() {
            return Err("Contents changed. Review the Space again.");
        }
        // Serialize this one destructive operation with pending edits before switching the live window.
        let (done, result) = std::sync::mpsc::channel();
        self.storage.send(Job::DeleteSpace { destination, bookmarks, folders, done });
        if result.recv() != Ok(true) {
            return Err("Could not delete this Space. Check the contents and try again.");
        }
        self.config.spaces = remaining;
        self.forget_space_history(from);
        self.save_config();
        self.change_space(to, destination.is_some());
        Ok(())
    }

    pub(super) fn change_space(&mut self, to: u32, move_tabs: bool) {
        self.stop_assistant();
        self.leave_page_full_screen(None);
        self.hide_overlay();
        self.close_find();
        self.finish_leaving();
        self.views.set_split(None);
        self.pending_sleep.clear();
        self.queries.retain(|_, q| {
            !matches!(
                q,
                QueryTarget::BookmarkCache
                    | QueryTarget::Suggest
                    | QueryTarget::Page(..)
                    | QueryTarget::ImportReply { .. }
            )
        });
        // Always retire a previous document before its Space loses ownership of the window.
        for id in self.leaving.take_warm() {
            self.put_away(id);
        }
        let now = Instant::now();
        self.tabs.rest_active(now);
        for tab in self.tabs.tabs() {
            if let Some((url, title)) = self.titles.forget(tab.id) {
                self.storage.send(Job::SetTitle { url, title });
            }
            if !self.views.has_view(tab.id) {
                continue;
            }
            // Browser pages can hold old settings, passwords or a list request. Rebuild on return.
            if protocol::is_internal(&tab.url) {
                self.views.close_tab_view(tab.id);
            } else {
                self.views.set_tab_visible(tab.id, false, !tab.playing_audio && !tab.loading);
            }
        }
        let old = self.live.id;
        let (mut next, workspace) = self.live.parked.remove(&to).unwrap_or_default();
        next.continue_ids(&self.tabs);
        let leaving = std::mem::replace(&mut self.tabs, next);
        let removed = !self.config.spaces.iter().any(|s| s.id == old);
        let moved = if !removed {
            self.live.parked.insert(old, (leaving, self.workspace.take()));
            None
        } else if move_tabs {
            Some(leaving)
        } else {
            for tab in leaving.tabs() {
                self.revoke_page(tab.id);
                self.forget_tab_data(tab.id);
                self.views.close_tab_view(tab.id);
            }
            None
        };
        self.live.id = to;
        self.workspace = workspace;
        self.storage.select_space(to);
        self.bookmark_folders.clear();
        self.bookmarks.clear();
        self.bookmark_urls.clear();
        self.latest_import_batch = None;
        self.query(QueryTarget::BookmarkCache, Query::Bookmarks { text: String::new() });
        self.query(QueryTarget::BookmarkCache, Query::BookmarkFolders);
        self.query(QueryTarget::BookmarkCache, Query::LatestImportBatch);
        let front = if let Some(saved) = self.live.sleeping.remove(&to) {
            let front = reopen_tabs(&mut self.tabs, &saved, now);
            self.workspace = saved.workspace;
            translate_titles(&mut self.tabs, &self.config.language);
            front
        } else {
            self.tabs.active_id()
        };
        let front = if let Some(tabs) = moved {
            let active = tabs.active_id();
            self.tabs.absorb_space(tabs);
            front.or(active)
        } else {
            front
        };
        let ids: Vec<_> = self.tabs.tabs().iter().map(|t| t.id).collect();
        for id in ids {
            self.refresh_favicon(id);
        }
        self.mark_changed();
        if let Some(id) = front {
            self.activate_tab(id);
        } else {
            self.open_new_tab(Placement::End);
        }
        self.load_space_icons();
        self.save_session(now);
    }

    pub(super) fn load_space_icons(&mut self) {
        if !self.is_normal() {
            return;
        }
        let origins: HashSet<_> = self
            .tabs
            .tabs()
            .iter()
            .filter_map(|t| favicons::origin_of(&t.url))
            .filter(|origin| !self.favicon_keys.contains_key(origin))
            .collect();
        if !origins.is_empty() {
            self.query(QueryTarget::Startup, Query::FaviconKeys { origins: origins.into_iter().collect() });
        }
    }

    pub(super) fn warm_icons<'a>(&self, urls: impl Iterator<Item = &'a str>) {
        if !self.is_normal() {
            return;
        }
        let mut sent = HashSet::new();
        for origin in urls
            .filter_map(favicons::origin_of)
            .filter(|o| !self.favicon_keys.contains_key(o) && sent.insert(o.clone()))
            .take(32)
        {
            let icon_url = format!("{origin}/favicon.ico");
            self.storage.send(Job::CheckFavicon { origin, icon_url });
        }
    }

    pub(super) fn parked_load(&mut self, id: TabId, url: &str, finished: bool) {
        let Some(tabs) = self.live.background(id) else { return };
        let display = protocol::to_display_url(&navigation::without_credentials(url));
        if super::is_web(&display) {
            tabs.set_url(id, &display);
        }
        tabs.set_loading(id, !finished);
        if !finished && let Some(t) = tabs.get_mut(id) {
            t.media_available = false;
            t.playing_audio = false;
            self.chrome_dirty = true;
        }
        if finished && tabs.get(id).is_some_and(|t| !t.playing_audio) {
            self.views.set_tab_visible(id, false, true);
        }
        self.session_dirty = true;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn removed_default_falls_back_to_first_shared_space() {
        let mut spaces = crate::spaces::defaults();
        spaces.remove(0);
        let mut session = Session { space_id: 1, ..Default::default() };
        assert_eq!(Live::restore(&mut session, &spaces).id, 2);
    }

    #[test]
    fn lazy_restore_separates_ids_and_sessions() {
        let mut first = TabManager::new();
        let id = first.open("https://a.test/", "Lecture", Placement::End, true, true, Instant::now());
        first.activate(id, Instant::now());
        let mut second = TabManager::new();
        second.continue_ids(&first);
        let id2 = second.open("https://b.test/", "Docs", Placement::End, false, true, Instant::now());
        assert_ne!(id, id2);
        let mut live = Live { id: 2, ..Default::default() };
        live.parked.insert(1, (first, None));
        let mut saved = session_of(&second, false, false);
        live.save(&mut saved, false);
        let mut restored: Session = serde_json::from_slice(&serde_json::to_vec(&saved).unwrap()).unwrap();
        let after = Live::restore(&mut restored, &crate::spaces::defaults());
        assert_eq!(after.id, 2);
        assert!(after.parked.is_empty());
        assert_eq!(restored.tabs[0].url, "https://b.test/");
        assert!(after.sleeping[&1].tabs[0].pinned);
    }
}
