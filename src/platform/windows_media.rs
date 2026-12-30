//! WebView2 exposes separate script endpoints for embedded documents. Keep
//! these local to one WebView. Never forward an arbitrary command to a frame.
use std::cell::{Cell, RefCell};
use std::rc::Rc;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::{
    ExecuteScriptCompletedHandler, FrameChildFrameCreatedEventHandler, FrameCreatedEventHandler,
    FrameDestroyedEventHandler,
};
use windows::core::{HSTRING, Interface};
use wry::{WebView, WebViewExtWindows};

type Frame = ICoreWebView2Frame2;

#[derive(Default)]
pub struct MediaFrames {
    frames: RefCell<Vec<Frame>>,
    selected: RefCell<Option<Frame>>,
    generation: Cell<u64>,
}

// WebView2 releases each completion handler after success, failure or frame
// destruction. Publish one result when the last handler releases its share,
// so a fast audio frame cannot replace video while a slower frame responds.
struct Selection {
    state: std::rc::Weak<MediaFrames>,
    generation: u64,
    best: RefCell<Option<(i64, Option<Frame>, String)>>,
    reply: Box<dyn Fn(String)>,
}

impl Drop for Selection {
    fn drop(&mut self) {
        let Some(state) = self.state.upgrade() else { return };
        if self.generation != state.generation.get() {
            return;
        }
        if let Some((_, source, answer)) = self.best.take() {
            if let Some(frame) = &source
                && !state.frames.borrow().contains(frame)
            {
                return;
            }
            state.selected.replace(source);
            (self.reply)(answer);
        }
    }
}

impl MediaFrames {
    pub fn watch(view: &WebView) -> Rc<Self> {
        let state = Rc::new(Self::default());
        if let Ok(engine) = view.webview().cast::<ICoreWebView2_4>() {
            let weak = Rc::downgrade(&state);
            let listener = FrameCreatedEventHandler::create(Box::new(move |_, args| {
                if let (Some(state), Some(args)) = (weak.upgrade(), args) {
                    state.track(args);
                }
                Ok(())
            }));
            // SAFETY: registration on the WebView UI thread. The listener holds only a weak reference.
            let _ = unsafe { engine.add_FrameCreated(&listener, &mut 0) };
        }
        state
    }

    fn track(self: &Rc<Self>, args: ICoreWebView2FrameCreatedEventArgs) {
        // SAFETY: event arguments and COM frame are live for the duration of this callback.
        let Ok(frame) = (unsafe { args.Frame() }).and_then(|f| f.cast::<ICoreWebView2Frame2>()) else { return };
        if self.frames.borrow().len() >= 48 {
            return;
        }
        let weak = Rc::downgrade(self);
        let gone = FrameDestroyedEventHandler::create(Box::new(move |frame, _| {
            if let (Some(state), Some(frame)) = (weak.upgrade(), frame)
                && let Ok(old) = frame.cast::<ICoreWebView2Frame2>()
            {
                state.frames.borrow_mut().retain(|f| *f != old);
                if state.selected.borrow().as_ref() == Some(&old) {
                    state.selected.take();
                }
            }
            Ok(())
        }));
        // SAFETY: WebView2 owns the handler until the frame is destroyed.
        if unsafe { frame.add_Destroyed(&gone, &mut 0) }.is_err() {
            return;
        }
        if let Ok(parent) = frame.cast::<ICoreWebView2Frame7>() {
            let weak = Rc::downgrade(self);
            let nested = FrameChildFrameCreatedEventHandler::create(Box::new(move |_, args| {
                if let (Some(state), Some(args)) = (weak.upgrade(), args) {
                    state.track(args);
                }
                Ok(())
            }));
            // SAFETY: same UI thread and weak lifetime as the outer frame.
            let _ = unsafe { parent.add_FrameCreated(&nested, &mut 0) };
        }
        self.frames.borrow_mut().push(frame);
    }

    pub fn evaluate(self: &Rc<Self>, view: &WebView, js: &str, status: bool, reply: impl Fn(String) + 'static) -> bool {
        let generation = self.generation.get().wrapping_add(1);
        self.generation.set(generation);
        let selection = Rc::new(Selection {
            state: Rc::downgrade(self),
            generation,
            best: RefCell::new(None),
            reply: Box::new(reply),
        });
        let mut targets = vec![self.selected.borrow().clone()];
        if status {
            targets[0] = None;
            targets.extend(self.frames.borrow().iter().cloned().map(Some));
        }
        let code = HSTRING::from(js);
        let mut started = false;
        for target in targets {
            let selection = selection.clone();
            let source = target.clone();
            let handler = ExecuteScriptCompletedHandler::create(Box::new(move |result, answer| {
                if result.is_err() || answer.len() > 32768 {
                    return Ok(());
                }
                let Some(value) = crate::page_scripts::parse_string(&answer)
                    .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
                else {
                    return Ok(());
                };
                let rank = value["rank"].as_i64().unwrap_or(0).clamp(0, 255);
                let mut best = selection.best.borrow_mut();
                if best.as_ref().is_none_or(|(score, _, _)| rank > *score) {
                    *best = Some((rank, source, answer));
                }
                Ok(())
            }));
            // SAFETY: ExecuteScript copies the fixed script and retains the callback.
            // Status is read-only. Actions run exactly once in the winning document.
            let result = unsafe {
                match target {
                    Some(frame) => frame.ExecuteScript(&code, &handler),
                    None => view.webview().ExecuteScript(&code, &handler),
                }
            };
            started |= result.is_ok();
        }
        started
    }
}
