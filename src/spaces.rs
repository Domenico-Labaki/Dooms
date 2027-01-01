//! Live Spaces share the profile's storage worker. Manual snapshots remain separate.
use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

pub const MAX_SPACES: usize = 12;
const ICONS: &[&str] = &[
    "folder",
    "study",
    "code",
    "home",
    "book",
    "star",
    "globe",
    "box",
    "file",
    "terminal",
    "work",
    "mail",
    "calendar",
    "inbox",
    "chart",
    "wallet",
    "card",
    "shop",
    "gift",
    "tag",
    "heart",
    "music",
    "play",
    "film",
    "camera",
    "photo",
    "pen",
    "brush",
    "diamond",
    "coffee",
    "moon",
    "sun",
    "cloud",
    "bolt",
    "leaf",
    "pine",
    "mountains",
    "tent",
    "boat",
    "plane",
    "flag",
    "map",
    "pin",
    "compass",
    "lab",
    "pulse",
    "shield",
    "lock",
    "monitor",
    "phone",
    "server",
    "grid",
    "branch",
    "list",
    "check",
    "clock",
    "hourglass",
    "crown",
    "game",
    "person",
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Space {
    pub id: u32,
    /// The identifier of a separate profile. Never an OS path from the UI.
    #[serde(default)]
    pub isolated: bool,
    pub name: String,
    pub icon: String,
    pub accent: String,
    #[serde(default)]
    pub expanded: BTreeSet<i64>,
    #[serde(default)]
    pub icons: BTreeMap<i64, String>,
    #[serde(default)]
    pub scroll: u32,
}

impl Space {
    pub fn new(id: u32, name: &str, icon: &str, accent: &str) -> Self {
        Self {
            id,
            isolated: false,
            name: name.into(),
            icon: icon.into(),
            accent: accent.into(),
            expanded: BTreeSet::new(),
            icons: BTreeMap::new(),
            scroll: 0,
        }
    }
}

pub fn defaults() -> Vec<Space> {
    vec![
        Space::new(1, "University", "study", "#8ba9ff"),
        Space::new(2, "Development", "code", "#48c9a1"),
        Space::new(3, "Personal", "home", "#ff9466"),
    ]
}

fn clean(name: &str) -> String {
    name.trim().chars().filter(|c| !c.is_control()).take(48).collect()
}

pub fn sanitize(spaces: &mut Vec<Space>) {
    let mut ids = BTreeSet::new();
    spaces.retain_mut(|s| {
        if s.id == 1 {
            s.isolated = false;
        }
        s.name = clean(&s.name);
        if !crate::config::is_hex_color(&s.accent) {
            s.accent = "#8ba9ff".into();
        }
        if !ICONS.contains(&s.icon.as_str()) {
            s.icon = "folder".into();
        }
        s.icons.retain(|k, v| *k > 0 && ICONS.contains(&v.as_str()));
        s.id > 0 && !s.name.is_empty() && ids.insert(s.id)
    });
    spaces.truncate(MAX_SPACES);
    if !spaces.iter().any(|s| !s.isolated) {
        spaces.insert(0, defaults().remove(0));
    }
    spaces.truncate(MAX_SPACES);
}

/// Commands for a media source in this window. No arbitrary script or URL.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum MediaCommand {
    Status,
    Toggle,
    Mute,
    Focus,
    Dismiss,
    Seek(f64),
    Volume(f64),
    Rate(f64),
    Picture,
}

/// Only the trusted chrome can choose a Space. An edit identifies the Space it was drawn for.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Edit {
    Media { tab: crate::tabs::TabId, command: MediaCommand },
    DropTab { tab: crate::tabs::TabId, folder: Option<i64> },
    MoveBookmark { url: String, folder: Option<i64> },
    Delete {
        destination: Option<u32>,
        tabs: usize,
        bookmarks: usize,
        folders: usize,
    },
    Switch {
        to: u32,
        scroll: u32,
    },
    Create {
        name: String,
        icon: String,
        accent: String,
        #[serde(default)]
        isolated: bool,
    },
    Rename {
        name: String,
        icon: String,
        accent: String,
    },
    Folder {
        folder: i64,
        expanded: bool,
        icon: String,
    },
}

pub fn apply(spaces: &mut Vec<Space>, current: u32, edit: Edit) -> Option<u32> {
    let valid = |name: &str, icon: &str, accent: &str| {
        !clean(name).is_empty() && ICONS.contains(&icon) && crate::config::is_hex_color(accent)
    };
    let at = spaces.iter().position(|s| s.id == current)?;
    match edit {
        Edit::Switch { to, scroll } if spaces.iter().any(|s| s.id == to) => {
            spaces[at].scroll = scroll.min(10_000_000);
            return Some(to);
        }
        Edit::Create { name, icon, accent, isolated } if spaces.len() < MAX_SPACES && valid(&name, &icon, &accent) => {
            let id = spaces.iter().map(|s| s.id).max()?.checked_add(1)?;
            let mut next = Space::new(id, &clean(&name), &icon, &accent);
            next.isolated = isolated;
            spaces.push(next);
            return Some(id);
        }
        Edit::Rename { name, icon, accent } if valid(&name, &icon, &accent) => {
            let s = &mut spaces[at];
            s.name = clean(&name);
            s.icon = icon;
            s.accent = accent;
        }
        Edit::Folder { folder, expanded, icon } if folder > 0 && ICONS.contains(&icon.as_str()) => {
            let s = &mut spaces[at];
            if expanded {
                s.expanded.insert(folder);
            } else {
                s.expanded.remove(&folder);
            }
            if icon == "folder" {
                s.icons.remove(&folder);
            } else {
                s.icons.insert(folder, icon);
            }
        }
        _ => return None,
    }
    Some(current)
}

pub(crate) fn supports_isolation() -> bool {
    #[cfg(target_os = "macos")]
    { objc2::available!(macos = 14.0) }
    #[cfg(not(target_os = "macos"))]
    { cfg!(any(windows, target_os = "linux")) }
}

/// Engine environments, OS single-instance routing and all Rust services
/// belong to a process. Never fall back to the parent profile on failure.
pub(crate) fn isolated_window(
    parent: &crate::config::Paths,
    space: &Space,
    appearance: &crate::config::Appearance,
) -> std::io::Result<()> {
    use std::io::Write;
    if !space.isolated || space.id < 2 || !supports_isolation() {
        return Err(std::io::ErrorKind::InvalidInput.into());
    }
    let root = parent.data_dir.join("profiles").join(format!("space-{}", space.id));
    let paths = crate::config::Paths::under(&root);
    crate::owner_only::create_dir(&paths.config_dir)?;
    let profile = paths.config_file();
    if !profile.exists() {
        let mut s = space.clone();
        s.id = 1;
        s.isolated = false;
        let cfg = crate::config::Config { spaces: vec![s], appearance: appearance.clone(), ..Default::default() };
        let mut file = crate::owner_only::create_new_file(&profile)?;
        file.write_all(&serde_json::to_vec(&cfg)?)?;
        file.sync_all()?;
    }
    let mut command = std::process::Command::new(std::env::current_exe()?);
    #[cfg(target_os = "linux")]
    command.env("XDG_DATA_HOME", root.join("xdg-data")).env("XDG_CACHE_HOME", root.join("xdg-cache"));
    command
        .env(crate::config::Paths::PROFILE_DIR_ENV, root)
        .env("AXIS_REQUIRE_SEPARATE_PROFILE", "1")
        .env_remove("WEBVIEW2_USER_DATA_FOLDER")
        .env_remove("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS")
        .spawn()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn independent_state_survives_config_roundtrip() {
        let mut spaces = defaults();
        let folder = Edit::Folder { folder: 3, expanded: true, icon: "star".into() };
        assert_eq!(apply(&mut spaces, 1, folder), Some(1));
        assert_eq!(apply(&mut spaces, 1, Edit::Switch { to: 2, scroll: 160 }), Some(2));
        let edit = Edit::Rename { name: " Work  ".into(), icon: "code".into(), accent: "#44cc88".into() };
        assert_eq!(apply(&mut spaces, 2, edit), Some(2));
        let restored = crate::config::read_config(serde_json::json!({"spaces": spaces}));
        assert_eq!(restored.spaces[1].name, "Work");
        assert!(restored.spaces[1].icons.is_empty());
        assert_eq!(restored.spaces[0].scroll, 160);
        assert_eq!(restored.spaces[0].icons[&3], "star");
        assert!(restored.spaces[0].expanded.contains(&3));
    }

    #[test]
    fn removed_first_space_stays_removed() {
        let mut spaces = defaults();
        spaces.remove(0);
        sanitize(&mut spaces);
        assert_eq!(spaces[0].id, 2);
        spaces.truncate(1);
        spaces[0].isolated = true;
        sanitize(&mut spaces);
        assert!(spaces.iter().any(|s| !s.isolated));
    }

    #[test]
    fn unknown_space_and_css_are_rejected() {
        let mut spaces = defaults();
        assert!(apply(&mut spaces, 1, Edit::Switch { to: 99, scroll: 7 }).is_none());
        let edit =
            Edit::Create { isolated: false, name: "Other".into(), icon: "book".into(), accent: "url(test)".into() };
        assert!(apply(&mut spaces, 1, edit).is_none());
        assert_eq!(spaces, defaults());
    }
}
