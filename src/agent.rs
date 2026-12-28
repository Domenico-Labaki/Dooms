//! A one-shot disclosure is the only privilege of the local bridge. The external
//! client never chooses a document, receives a live handle or runs a script.
use crate::platform;
use serde::{Deserialize, Serialize};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

pub mod codex;
pub mod research;

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Request {
    Panel {
        width: u32,
        floating: bool,
    },
    Preview {
        tabs: Vec<u64>,
        prompt: String,
        code: String,
        #[serde(default)]
        research: bool,
    },
    Research {
        url: String,
    },
    ForgetResearch,
    Confirm {
        task: u64,
    },
    Stop,
    Clear,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(deny_unknown_fields)]
pub struct Excerpt {
    pub site: String,
    pub text: String,
}

pub fn pair_folder(profile: &Path, code: &str) -> Option<PathBuf> {
    (code.len() == 10 && code.bytes().all(|b| b.is_ascii_hexdigit()))
        .then(|| profile.join("agent").join(code.to_ascii_lowercase()))
}

/// The agent owns the receiving end. The browser has no listener or polling loop.
pub fn deliver(profile: &Path, code: &str, pages: &[Excerpt]) -> Result<String, String> {
    let path = pair_folder(profile, code).ok_or("Check the pairing code.")?;
    let mut client =
        platform::connect_instance(&path).map_err(|_| "Pairing expired. Request a fresh code in your agent.")?;
    let mut ready = [0];
    if client.read_within(&mut ready, Duration::from_secs(2)).ok() != Some(1) || ready != [2] {
        return Err("Pairing expired. No page text was sent.".into());
    }
    let mut msg = serde_json::to_vec(pages).map_err(|_| "Could not encode selection.")?;
    if msg.len() > 65535 {
        return Err("Selection too long.".into());
    }
    msg.push(b'\n');
    client.write_all(&msg).map_err(|_| "Agent disconnected.")?;
    let mut ack = [0];
    if client.read_within(&mut ack, Duration::from_secs(2)).ok() != Some(1) || ack[0] != 1 {
        return Err("Delivery could not be confirmed.".into());
    }
    Ok("Shared this selection once. The connection is closed.".into())
}

pub fn receive(mut listener: platform::InstanceListener, deadline: Instant) -> Option<Vec<Excerpt>> {
    let mut pipe = listener.accept().ok()?;
    if Instant::now() >= deadline {
        return None;
    }
    pipe.write_all(&[2]).ok()?;
    let mut bytes = Vec::new();
    let mut buf = [0; 4096];
    loop {
        let budget = deadline.checked_duration_since(Instant::now())?;
        let n = pipe.read_within(&mut buf, budget.min(Duration::from_secs(3))).ok()?;
        if n == 0 || bytes.len() + n > 65536 {
            return None;
        }
        bytes.extend_from_slice(&buf[..n]);
        if bytes.last() == Some(&b'\n') {
            break;
        }
    }
    let pages: Vec<Excerpt> = serde_json::from_slice(&bytes).ok()?;
    if !(1..=2).contains(&pages.len()) {
        return None;
    }
    pipe.write_all(&[1]).ok()?;
    pipe.until_read(Duration::from_secs(1));
    Some(pages)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn narrow_request_surface() {
        for invalid in [
            r#"{"action":"script","js":"1"}"#,
            r#"{"action":"research","url":"https://example.com/","cookies":true}"#,
            r#"{"action":"confirm","task":3,"space":2}"#,
            r#"{"action":"preview","tabs":[1],"code":"","prompt":"read","site":"https://example.org"}"#,
        ] {
            assert!(serde_json::from_str::<Request>(invalid).is_err());
        }
        for bad in ["", "123", "../a/b/c/d", "abcdefghij"] {
            assert!(pair_folder(Path::new("profile"), bad).is_none())
        }
    }

    #[test]
    fn one_shot_local_delivery() {
        let root = tempfile::tempdir().unwrap();
        let code = "face123400";
        let dir = pair_folder(root.path(), code).unwrap();
        std::fs::create_dir_all(&dir).unwrap();
        let listener = platform::InstanceListener::bind(&dir).unwrap();
        let thread = std::thread::spawn(move || receive(listener, Instant::now() + Duration::from_secs(10)));
        let sample = Excerpt { site: "https://example.test".into(), text: "Lecture notes".repeat(550) };
        deliver(root.path(), code, &[sample.clone(), sample.clone()]).unwrap();
        assert_eq!(thread.join().unwrap().unwrap()[1].text, sample.text);
        assert!(deliver(root.path(), code, &[sample]).is_err());
    }
    #[test]
    fn expired_pairing_declines_before_transfer() {
        let root = tempfile::tempdir().unwrap();
        let code = "face123401";
        let dir = pair_folder(root.path(), code).unwrap();
        std::fs::create_dir_all(&dir).unwrap();
        let listener = platform::InstanceListener::bind(&dir).unwrap();
        let deadline = Instant::now();
        let thread = std::thread::spawn(move || receive(listener, deadline));
        let sample = Excerpt { site: "https://example.test".into(), text: "Never sent".into() };
        assert!(deliver(root.path(), code, &[sample]).is_err());
        assert!(thread.join().unwrap().is_none());
    }
}
