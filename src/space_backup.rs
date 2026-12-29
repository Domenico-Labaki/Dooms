//! Portable Space data. Keep this allowlist separate from the full session and profile.
use super::{Bookmark, BookmarkFolder, Store};
use crate::config::{SessionGroup, SessionTab};
use crate::spaces::{MAX_SPACES, Space};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::atomic::Ordering;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Bundle {
    pub space: Space,
    pub tabs: Vec<SessionTab>,
    pub groups: Vec<SessionGroup>,
    pub bookmarks: Vec<Bookmark>,
    pub folders: Vec<BookmarkFolder>,
}

#[derive(Serialize, Deserialize)]
struct Archive {
    format: String,
    spaces: Vec<Bundle>,
}

fn portable(url: &str) -> bool {
    url.len() <= 16384
        && url::Url::parse(url).is_ok_and(|u| {
            matches!(u.scheme(), "http" | "https") && u.has_host() && u.username().is_empty() && u.password().is_none()
        })
}

impl Store {
    pub(super) fn backup_spaces(&self, mut spaces: Vec<Bundle>) -> Result<Vec<u8>, String> {
        for entry in &mut spaces {
            self.space.store(entry.space.id, Ordering::Relaxed);
            entry.folders = self.list_bookmark_folders();
            entry.bookmarks = self.bookmarks("").map_err(|e| e.to_string())?;
            entry.bookmarks.retain(|b| portable(&b.url));
            for b in &mut entry.bookmarks {
                b.favicon = None;
            }
            entry.tabs.retain(|t| portable(&t.url));
            for t in &mut entry.tabs {
                t.omnibox_draft = None;
                t.search_draft = None;
            }
        }
        let data =
            serde_json::to_vec(&Archive { format: "axis-spaces-1".into(), spaces }).map_err(|e| e.to_string())?;
        if data.len() > crate::ipc::IMPORT_LIMIT {
            return Err("Backup exceeds the 16 MiB import limit.".into());
        }
        Ok(data)
    }

    pub(super) fn restore_spaces(&self, raw: &str, existing: &[Space]) -> Result<Vec<Bundle>, String> {
        if raw.len() > crate::ipc::IMPORT_LIMIT {
            return Err("File too large.".into());
        }
        let Archive { format, mut spaces } = serde_json::from_str(raw).map_err(|_| "Invalid Axis backup.")?;
        if format != "axis-spaces-1" || spaces.is_empty() || spaces.len() + existing.len() > MAX_SPACES {
            return Err("Choose a valid backup and stay within the 12 Space limit.".into());
        }
        let mut id = existing.iter().map(|s| s.id).max().unwrap_or(1);
        let tx = self.conn.unchecked_transaction().map_err(|e| e.to_string())?;
        for entry in &mut spaces {
            id = id.checked_add(1).ok_or("No free Space ID.")?;
            let space = &mut entry.space;
            if space.isolated || space.name.trim().is_empty() || entry.tabs.len() > 4096 || entry.groups.len() > 4096 {
                return Err("Invalid Space or too many tabs.".into());
            }
            space.id = id;
            self.space.store(id, Ordering::Relaxed);
            if !self.bookmarks("").map_err(|e| e.to_string())?.is_empty() || !self.list_bookmark_folders().is_empty() {
                return Err("Destination Space is already in use.".into());
            }
            for tab in &mut entry.tabs {
                if !portable(&tab.url) || tab.group.is_some_and(|i| i >= entry.groups.len()) {
                    return Err("Unsupported tab address or group.".into());
                }
                tab.omnibox_draft = None;
                tab.search_draft = None;
            }
            // Resolve parents before children regardless of file order. Reject cycles and missing IDs.
            let mut ids = BTreeMap::new();
            let mut depth = 0;
            while !entry.folders.is_empty() {
                depth += 1;
                let mut pending = Vec::new();
                let count = entry.folders.len();
                for folder in entry.folders.drain(..) {
                    let parent = match folder.parent_id {
                        Some(old) => match ids.get(&old) {
                            Some(id) => Some(*id),
                            None => {
                                pending.push(folder);
                                continue;
                            }
                        },
                        None => None,
                    };
                    let new = self
                        .create_bookmark_folder(&folder.name, parent, folder.is_toolbar)
                        .ok_or("Invalid folder.")?;
                    if ids.insert(folder.id, new.id).is_some() {
                        return Err("Duplicate folder.".into());
                    }
                }
                if pending.len() == count || depth > 128 {
                    return Err("Invalid folder tree.".into());
                }
                entry.folders = pending;
            }
            space.icons = space.icons.iter().filter_map(|(k, v)| ids.get(k).map(|id| (*id, v.clone()))).collect();
            space.expanded = space.expanded.iter().filter_map(|k| ids.get(k).copied()).collect();
            for b in entry.bookmarks.drain(..) {
                let folder = b.folder_id.map(|k| ids.get(&k).copied().ok_or("Missing folder.")).transpose()?;
                if !portable(&b.url)
                    || !self.add_bookmark_in_folder(&b.url, &b.title, b.added_at, folder).map_err(|e| e.to_string())?
                {
                    return Err("Unsupported or duplicate bookmark.".into());
                }
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(spaces)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "set AXIS_TEST_ARCHIVE to a local Spaces file"]
    fn validate_local_archive() {
        let db = Store::open_in_memory().unwrap();
        let file = std::env::var_os("AXIS_TEST_ARCHIVE").unwrap();
        let raw = std::fs::read_to_string(file).unwrap();
        let source: Archive = serde_json::from_str(&raw).unwrap();
        let copies = db.restore_spaces(&raw, &crate::spaces::defaults()).unwrap();
        assert_eq!(copies.len(), source.spaces.len());
        for (copy, original) in copies.iter().zip(&source.spaces) {
            db.space.store(copy.space.id, Ordering::Relaxed);
            assert_eq!(db.list_bookmark_folders().len(), original.folders.len());
            let saved = db.bookmarks("").unwrap();
            assert_eq!(saved.len(), original.bookmarks.len());
            assert!(saved.iter().zip(&original.bookmarks).all(|(a,b)| a.url == b.url && a.title == b.title));
            assert_eq!(copy.tabs.len(), original.tabs.len());
        }
    }

    #[test]
    fn round_trip_and_rollback() {
        let db = super::super::tests::store();
        let mut existing = crate::spaces::defaults();
        let folder = db.create_bookmark_folder("School", None, false).unwrap();
        let child = db.create_bookmark_folder("Notes", Some(folder.id), false).unwrap();
        db.add_bookmark_in_folder("https://example.org/", "Example", 10, Some(child.id)).unwrap();
        let mut space = existing[0].clone();
        space.icons.insert(child.id, "leaf".into());
        space.expanded.insert(folder.id);
        let bundle = Bundle {
            space,
            tabs: vec![SessionTab {
                url: "https://example.org/".into(),
                pinned: true,
                search_draft: Some("private".into()),
                ..Default::default()
            }],
            groups: vec![],
            bookmarks: vec![],
            folders: vec![],
        };
        let raw = String::from_utf8(db.backup_spaces(vec![bundle]).unwrap()).unwrap();
        assert!(!raw.contains("private"));
        let copy = db.restore_spaces(&raw, &existing).unwrap().remove(0);
        assert!(copy.tabs[0].pinned);
        let new_id = db.bookmarks("").unwrap()[0].folder_id.unwrap();
        assert_ne!(child.id, new_id);
        assert_eq!(copy.space.icons[&new_id], "leaf");
        existing.push(copy.space);
        assert!(
            db.restore_spaces(
                &raw.replace("https://example.org/\",\"title\":\"Example", "file:///bad\",\"title\":\"Example"),
                &existing
            )
            .is_err()
        );
        assert!(db.list_bookmark_folders().is_empty());
    }
}
