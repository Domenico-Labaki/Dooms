//! Browser-owned playback controls. Only tabs that the engine reported as audible are eligible.
use super::{Browser, ScriptKind, is_web};
use crate::spaces::MediaCommand;
use crate::tabs::{TabId, cut};
use serde::Serialize;

#[derive(Serialize)]
pub(super) struct Source<'a> {
    tab: TabId,
    space: u32,
    title: &'a str,
    host: &'a str,
    playing: bool,
    muted: bool,
    favicon: Option<String>,
}

impl Browser {
    pub(super) fn media_sources(&self) -> Vec<Source<'_>> {
        let mut sources = Vec::new();
        for (space, tabs) in std::iter::once((self.live.id, &self.tabs)).chain(self.live.parked_sources()) {
            for tab in tabs.tabs() {
                if tab.media_available && is_web(&tab.url) && self.views.has_view(tab.id) {
                    let host = tab.url.split('/').nth(2).unwrap_or_default();
                    sources.push(Source {
                        tab: tab.id,
                        space,
                        title: cut(&tab.title, 256),
                        host: cut(host, 128),
                        playing: tab.playing_audio,
                        muted: tab.muted,
                        favicon: tab
                            .favicon
                            .as_deref()
                            .or_else(|| crate::favicons::lookup_favicon_key(&self.favicon_keys, &tab.url))
                            .map(crate::protocol::favicon_url),
                    });
                }
            }
        }
        sources
    }

    pub(super) fn control_media(&mut self, id: TabId, command: MediaCommand) {
        let space = if self.tabs.get(id).is_some() {
            self.live.id
        } else if let Some((space, _)) = self.live.parked_sources().find(|(_, tabs)| tabs.get(id).is_some()) {
            space
        } else {
            return;
        };
        let tab = if space == self.live.id {
            self.tabs.get_mut(id)
        } else {
            self.live.background(id).and_then(|tabs| tabs.get_mut(id))
        };
        let Some(t) = tab.filter(|t| t.media_available && is_web(&t.url)) else { return };
        if !self.views.has_view(id) {
            return;
        }
        match command {
            MediaCommand::Focus => {
                if space != self.live.id {
                    self.change_space(space, false);
                }
                self.activate_tab(id);
            }
            MediaCommand::Dismiss => {
                t.media_available = false;
                self.chrome_dirty = true;
            }
            MediaCommand::Mute => {
                t.muted = !t.muted;
                self.views.set_muted(id, t.muted);
                self.chrome_dirty = true;
            }
            _ => {
                if command == MediaCommand::Toggle && !t.playing_audio {
                    self.views.resume_media(id);
                }
                let Ok(action) = serde_json::to_string(&command) else { return };
                let script = include_str!("media.js").replace("/*ACTION*/", &action);
                self.views.eval_tab_with_result(id, &script, ScriptKind::Media(command == MediaCommand::Status));
            }
        }
    }

    pub(super) fn media_reply(&self, id: TabId, result: &str) {
        // Metadata is untrusted. Only pass a bounded, re-serialized JSON object into chrome.
        let data = (result.len() <= 32768)
            .then(|| crate::page_scripts::parse_string(result))
            .flatten()
            .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
            .filter(|value| value.is_object())
            .unwrap_or_default();
        self.views.eval_chrome(&format!("window.axisPlayer?.receive({id},{data})"));
    }
}
