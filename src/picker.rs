//! Profile-local cosmetic rules. The page can propose only a single class
//! or ID. The host comes from the tab and a trusted gesture commits the rule.
use serde::Deserialize;

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Action {
    Begin,
    Review,
    Apply,
    Undo,
    Cancel,
}

pub const BEGIN: &str = r##"(()=>{
 const key="__axisSelection";
 window[key]?.cancel?.();
 const handler=new AbortController(), options={capture:true,signal:handler.signal};
 let node=null,old="",prior="";
 const clear=()=>{if(node){node.style.setProperty("outline",old,prior);node=null;}};
 const stop=()=>{clear();handler.abort();};
 const box={choice:"",cancel:stop};window[key]=box;
 const candidate=el=>{
   if(!el || el===document.body || el===document.documentElement)return "";
   const valid=v=>/^[a-zA-Z_][a-zA-Z0-9_-]{1,79}$/.test(v);
   return valid(el.id)?"#"+el.id:Array.from(el.classList).filter(valid).map(c=>"."+c)[0]||"";
 };
 function point(e){
   clear();
   const path=e.composedPath().filter(e=>e instanceof Element);
   node=path.find(candidate);
   if(!node)return;
   old=node.style.getPropertyValue("outline");prior=node.style.getPropertyPriority("outline");
   node.style.setProperty("outline","2px dashed currentColor","important");
 }
 window.addEventListener("pointermove",point,options);
 window.addEventListener("click",e=>{
   if(!e.isTrusted)return;
   e.preventDefault();e.stopImmediatePropagation();point(e);
   box.choice=candidate(node);stop();
 },options);
 window.addEventListener("keydown",e=>{if(e.key==="Escape")stop();},options);
 setTimeout(stop,45000);
})()"##;
pub const READ: &str = r#"(()=>{const p=window.__axisSelection;p?.cancel?.();return p?.choice||""})()"#;
pub const CANCEL: &str = "window.__axisSelection?.cancel?.()";

pub fn rule(host: &str, selector: &str) -> Option<String> {
    if host.is_empty() || !host.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'.')) {
        return None;
    }
    let name = selector.strip_prefix(['.', '#'])?;
    if !(2..=80).contains(&name.len())
        || !name.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
        || !name.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
    {
        return None;
    }
    Some(format!("{host}##{selector}"))
}

pub fn undo(text: &str, host: &str) -> Option<String> {
    let mut rows: Vec<_> = text.lines().collect();
    let prefix = format!("{host}##");
    let index = rows.windows(2).rposition(|w| w[0] == "! Axis element picker" && w[1].starts_with(&prefix))?;
    rows.drain(index..index + 2);
    Some(rows.join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn selectors_cannot_add_rules_or_affect_other_sites() {
        for bad in ["#a\n||other.com^", "#a,body", ".ad:has(iframe)", "*", "#id > input", "##a", ""] {
            assert!(rule("example.com", bad).is_none());
        }
        assert!(rule("example.com,other.com", ".ad").is_none());
        assert_eq!(rule("example.com", "#ad-2").unwrap(), "example.com###ad-2");
        let rules = "example.com##.own\n! Axis element picker\nexample.com##.ad\n! Axis element picker\nother.com##.ad";
        let reduced = undo(rules, "example.com").unwrap();
        assert_eq!(reduced, "example.com##.own\n! Axis element picker\nother.com##.ad");
        assert!(undo(&reduced, "example.com").is_none());
    }
}
