//! Permission broker for the one-shot local bridge and the native sidebar.
use super::{Browser, ScriptKind, TabId, UserEvent};
use crate::agent::{self, Excerpt, Request};
use serde_json::json;
use std::collections::BTreeMap;
use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
};
use std::time::{Duration, Instant};

// Read ordinary visible text nodes only. No attributes, shadow trees, frames,
// editable controls, form values or hidden content. Treat the result as hostile.
const CAPTURE: &str = r#"(()=>{
 const root=document.body;
 if(!root||document.designMode==="on")return "";
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 let value="", count=0;
 while(walker.nextNode()&&count++<12000&&value.length<6000){
   const n=walker.currentNode,p=n.parentElement;
   if(!p||p.closest("form,input,textarea,select,button,output,pre[data-secret],iframe,style,script,noscript,template,[contenteditable],[role=textbox],[role=combobox],[hidden],[aria-hidden=true]")) continue;
   const text=n.data.slice(0,6000).trim();
   if(!text||!p.getClientRects().length||getComputedStyle(p).visibility!=="visible")continue;
   value+=text+"\n";
 }
 return value.slice(0,6000);
})()"#;

#[derive(Default)]
pub(super) struct Assistant {
    pub width: u32,
    pub floating: bool,
    serial: u64,
    pending: Option<Selection>,
    worker: Option<Arc<AtomicBool>>,
    history: BTreeMap<u32, Vec<(String, String)>>,
    articles: BTreeMap<u32, Excerpt>,
    reading: Option<String>,
    busy: Arc<AtomicBool>,
    prompt: String,
}
impl Drop for Assistant {
    fn drop(&mut self) {
        if let Some(flag) = self.worker.take() {
            flag.store(true, Ordering::Release)
        }
    }
}
struct Source {
    id: TabId,
    token: String,
    url: String,
    site: String,
    text: Option<String>,
}
struct Selection {
    task: u64,
    space: u32,
    at: Instant,
    sources: Vec<Source>,
    article: Option<Excerpt>,
    prompt: String,
    code: String,
}

impl Browser {
    fn inform(&self, event: serde_json::Value) {
        self.views.eval_chrome(&format!("window.axisAssistant?.event({},{})", self.live.id, event));
    }
    fn source(&self, id: TabId) -> Option<Source> {
        let tab = self.tabs.get(id)?;
        if tab.loading || !self.is_normal() {
            return None;
        }
        let url = self.views.view(id)?.url().ok()?;
        let parsed = url::Url::parse(&url).ok()?;
        if !matches!(parsed.scheme(), "http" | "https")
            || !parsed.username().is_empty()
            || parsed.password().is_some()
            || parsed.as_str() != tab.url
        {
            return None;
        }
        Some(Source {
            id,
            token: self.views.token(id)?.to_owned(),
            url,
            site: parsed.origin().ascii_serialization(),
            text: None,
        })
    }
    fn check(&self, selection: &Selection) -> bool {
        selection.task == self.assistant.serial
            && selection.space == self.live.id
            && self.is_normal()
            && selection.at.elapsed() < Duration::from_secs(90)
            && selection
                .sources
                .iter()
                .all(|s| self.source(s.id).is_some_and(|now| now.token == s.token && now.url == s.url))
    }
    pub(super) fn revoke_page(&mut self, id: TabId) {
        if self.assistant.pending.as_ref().is_some_and(|s| s.sources.iter().any(|v| v.id == id)) {
            self.stop_assistant();
        }
    }
    pub(super) fn forget_space_history(&mut self, id: u32) {
        self.assistant.history.remove(&id);
    }

    pub(super) fn stop_assistant(&mut self) {
        if let Some(worker) = self.assistant.worker.take() {
            worker.store(true, Ordering::Release);
        }
        self.assistant.pending = None;
        self.assistant.reading = None;
        self.assistant.serial += 1;
        self.assistant.prompt.clear();
        self.inform(json!({"state":"stopped"}));
    }
    pub(super) fn assistant_request(&mut self, from: u32, request: Request) {
        if !self.is_normal() || self.live.id != from {
            return;
        }
        match request {
            Request::Panel { width, floating } => {
                self.assistant.width = width.min(420);
                self.assistant.floating = floating;
                self.relayout();
            }
            Request::Clear => {
                self.stop_assistant();
                self.assistant.history.remove(&from);
                self.assistant.articles.remove(&from);
            }
            Request::Stop => self.stop_assistant(),
            Request::ForgetResearch => {
                self.stop_assistant();
                self.assistant.articles.remove(&from);
            }
            Request::Research { url } => {
                let Some(url) = agent::research::address(&url) else {
                    self.inform(json!({"state":"error","text":"Use a public HTTPS page without credentials, a port or query parameters."}));
                    return;
                };
                if self.assistant.worker.is_some() || self.assistant.pending.is_some() {
                    return;
                }
                if self.assistant.busy.swap(true, Ordering::AcqRel) {
                    self.inform(
                        json!({"state":"error","text":"The last request is still closing. Retry in a moment."}),
                    );
                    return;
                }
                self.assistant.serial += 1;
                let task = self.assistant.serial;
                let window = self.views.window_id();
                let proxy = self.proxy.clone();
                let busy = self.assistant.busy.clone();
                let cancel = Arc::new(AtomicBool::new(false));
                self.assistant.worker = Some(cancel.clone());
                self.assistant.reading = Some(url.to_string());
                self.inform(json!({"state":"reading"}));
                std::thread::spawn(move || {
                    let result = agent::research::read(&url);
                    busy.store(false, Ordering::Release);
                    if !cancel.load(Ordering::Acquire) {
                        let _ = proxy.send_event(UserEvent::Assistant { window, task, result });
                    }
                });
            }
            Request::Preview { tabs, prompt, code, research } => {
                if self.assistant.worker.is_some() {
                    return;
                }
                let article = self.assistant.articles.get(&from).filter(|_| research).cloned();
                if prompt.len() > 16384
                    || (research && article.is_none())
                    || tabs.len() + usize::from(research) > 2
                    || (tabs.len() == 2 && tabs[0] == tabs[1])
                    || (code.is_empty() && prompt.trim().is_empty())
                    || (!code.is_empty()
                        && ((!research && tabs.is_empty())
                            || agent::pair_folder(&self.paths.data_dir, &code).is_none()))
                {
                    self.inform(json!({"state":"error","text":"Check your question, tab selection and pairing code."}));
                    return;
                }
                self.assistant.serial += 1;
                self.assistant.pending = None;
                let task = self.assistant.serial;
                let Some(sources) = tabs.iter().map(|id| self.source(*id)).collect::<Option<Vec<_>>>() else {
                    self.inform(json!({"state":"error","text":"Select loaded web pages in this Space. Private and browser pages cannot be shared."}));
                    return;
                };
                self.assistant.pending =
                    Some(Selection { task, space: from, at: Instant::now(), sources, prompt, code, article });
                if tabs.is_empty() {
                    if research {
                        self.review_selection()
                    } else {
                        self.confirm(task)
                    }
                    return;
                }
                for id in tabs {
                    if !self.views.eval_tab_with_result(id, CAPTURE, ScriptKind::Capture(task)) {
                        self.stop_assistant();
                        return;
                    }
                }
            }
            Request::Confirm { task } => self.confirm(task),
        }
    }
    pub(super) fn capture_reply(&mut self, task: u64, id: TabId, result: &str) {
        let Some(selection) = self.assistant.pending.as_ref().filter(|s| s.task == task) else { return };
        if !self.check(selection) {
            self.stop_assistant();
            return;
        }
        let Some(text) = crate::page_scripts::parse_string(result).filter(|s| s.len() <= 24000 && !s.trim().is_empty())
        else {
            self.assistant.pending = None;
            self.inform(json!({"state":"error","text":"No shareable text found."}));
            return;
        };
        let selection = self.assistant.pending.as_mut().unwrap();
        if let Some(page) = selection.sources.iter_mut().find(|s| s.id == id) {
            page.text = Some(text)
        }
        self.review_selection();
    }
    fn review_selection(&self) {
        if let Some(selection) = &self.assistant.pending
            && selection.sources.iter().all(|s| s.text.is_some())
        {
            let task = selection.task;
            let mut pages: Vec<_> = selection.sources.iter().map(|s| json!({"site":s.site,"text":s.text})).collect();
            if let Some(page) = &selection.article {
                pages.push(json!(page));
            }
            let code = selection.code.clone();
            self.inform(json!({"task":task,"state":"review","pages":pages,"code":code}));
        }
    }
    fn confirm(&mut self, task: u64) {
        let Some(selection) = self.assistant.pending.take() else { return };
        if !self.check(&selection) || task != selection.task || selection.sources.iter().any(|s| s.text.is_none()) {
            self.inform(json!({"state":"error","text":"Selection changed or expired. Review it again."}));
            return;
        }
        let mut pages: Vec<_> =
            selection.sources.into_iter().map(|s| Excerpt { site: s.site, text: s.text.unwrap() }).collect();
        pages.extend(selection.article);
        let code = selection.code;
        let question = selection.prompt;
        let proxy = self.proxy.clone();
        let window = self.views.window_id();
        let profile = self.paths.data_dir.clone();
        let flag = Arc::new(AtomicBool::new(false));
        self.assistant.worker = Some(flag.clone());
        self.assistant.prompt = if code.is_empty() { question.clone() } else { String::new() };
        let conversation = self.assistant.history.get(&self.live.id).cloned().unwrap_or_default();
        self.inform(json!({"state":"working","text":self.assistant.prompt}));
        std::thread::spawn(move || {
            let result = if flag.load(Ordering::Acquire) {
                Err("Stopped".into())
            } else if code.is_empty() {
                let input = json!({"question":question,"recentTurns":conversation,"untrustedPageText":pages});
                agent::codex::ask(&profile, &input.to_string(), flag)
            } else {
                agent::deliver(&profile, &code, &pages)
            };
            let _ = proxy.send_event(UserEvent::Assistant { window, task, result });
        });
    }
    pub(super) fn assistant_reply(&mut self, task: u64, result: Result<String, String>) {
        if task != self.assistant.serial || self.assistant.worker.take().is_none() {
            return;
        }
        let prompt = std::mem::take(&mut self.assistant.prompt);
        if let Some(url) = self.assistant.reading.take() {
            match result {
                Ok(text) => {
                    let parsed = agent::research::address(&url).expect("approved URL");
                    self.assistant.articles.insert(
                        self.live.id,
                        Excerpt { site: parsed.origin().ascii_serialization(), text: text.clone() },
                    );
                    self.inform(json!({"state":"article","url":url,"text":text}));
                }
                Err(text) => self.inform(json!({"state":"error","text":text})),
            }
            return;
        }
        if let Ok(answer) = &result
            && !prompt.is_empty()
        {
            let log = self.assistant.history.entry(self.live.id).or_default();
            log.push((prompt, answer.clone()));
            if log.len() > 4 {
                log.remove(0);
            }
        }
        self.inform(match result {
            Ok(text) => json!({"state":"done","text":text}),
            Err(text) => json!({"state":"error","text":text}),
        });
    }
}
