//! Minimal offline stdio fixture used only under a disposable test profile.
use std::{
    env,
    io::{self, BufRead, Write},
    path::PathBuf,
};
fn main() {
    let Some(path) = env::var_os("AXIS_FIXTURE") else { return };
    let path = PathBuf::from(path);
    assert_eq!(env::var_os("CODEX_HOME").unwrap(), path.join("data/assistant"));
    let mut out = std::fs::OpenOptions::new().create(true).append(true).open(path.join("client.log")).unwrap();
    let argv = env::args().collect::<Vec<_>>();
    assert_eq!(argv[1], "app-server");
    assert!(argv.iter().any(|v| v == "shell_tool") && argv.iter().any(|v| v == "mcp_servers={}"));
    writeln!(out, "BEGIN").unwrap();
    for l in io::stdin().lock().lines().map_while(Result::ok) {
        writeln!(out, "{l}").unwrap();
        let answer = if l.contains(r#""method":"initialize""#) {
            r#"{"id":1,"result":{}}"#
        } else if l.contains(r#""method":"account/read""#) {
            r#"{"id":2,"result":{"account":{"type":"chatgpt"}}}"#
        } else if l.contains(r#""method":"thread/start""#) {
            assert!(l.contains(r#""ephemeral":true"#));
            assert!(l.contains(r#""sandbox":"read-only""#));
            r#"{"id":3,"result":{"thread":{"id":"temp"},"approvalPolicy":"never","modelProvider":"openai","sandbox":{"type":"readOnly","networkAccess":false},"instructionSources":[]}}"#
        } else if l.contains(r#""method":"turn/start""#) {
            r#"{"id":4,"result":{}}
{"method":"item/completed","params":{"threadId":"temp","item":{"type":"agentMessage","text":"Offline test response."}}}
{"method":"turn/completed","params":{"threadId":"temp","turn":{"status":"completed"}}}"#
        } else {
            continue;
        };
        println!("{answer}");
        io::stdout().flush().unwrap();
    }
}
