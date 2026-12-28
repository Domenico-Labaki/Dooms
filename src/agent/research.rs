//! One public document per explicit request. No WebView, profile cookies, subresources,
//! script execution, storage, redirections, credentials or file handling.
use html5ever::tokenizer::{BufferQueue, EndTag, StartTag, Token, TokenSink, TokenSinkResult, Tokenizer};
use std::cell::RefCell;
use std::time::Duration;
use url::Url;

pub fn address(text: &str) -> Option<Url> {
    if text.len() > 2048 {
        return None;
    }
    let mut url = Url::parse(text).ok()?;
    let host = url.domain()?;
    if url.scheme() != "https"
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
        || !host.contains('.')
        || crate::navigation::is_local_host(host)
        || url.query().is_some()
    {
        return None;
    }
    url.set_fragment(None);
    Some(url)
}

#[derive(Default)]
struct Article {
    hidden: Vec<String>,
    output: String,
}
#[derive(Default)]
struct Reader(RefCell<Article>);

impl TokenSink for Reader {
    type Handle = ();
    fn process_token(&self, token: Token, _: u64) -> TokenSinkResult<()> {
        let mut article = self.0.borrow_mut();
        match token {
            Token::TagToken(tag) => {
                let name = tag.name.as_ref();
                if matches!(
                    name,
                    "script"
                        | "style"
                        | "head"
                        | "form"
                        | "select"
                        | "textarea"
                        | "template"
                        | "svg"
                        | "iframe"
                        | "noscript"
                        | "nav"
                        | "footer"
                ) {
                    if tag.kind == StartTag && article.hidden.len() < 128 {
                        article.hidden.push(name.to_owned());
                    } else if tag.kind == EndTag && article.hidden.last().is_some_and(|last| last == name) {
                        article.hidden.pop();
                    }
                }
                if matches!(name, "p" | "br" | "li" | "article" | "section" | "h1" | "h2" | "h3" | "div")
                    && article.hidden.is_empty()
                    && !article.output.ends_with('\n')
                    && article.output.len() < 24000
                {
                    article.output.push('\n');
                }
            }
            Token::CharacterTokens(text) if article.hidden.is_empty() && article.output.len() < 24000 => {
                for word in text.split_whitespace() {
                    if article.output.len() >= 24000 {
                        break;
                    }
                    if !article.output.ends_with(['\n', ' ']) {
                        article.output.push(' ');
                    }
                    article.output.push_str(crate::tabs::cut(word, 24000));
                }
            }
            _ => {}
        }
        TokenSinkResult::Continue
    }
}

fn extract(source: &str) -> String {
    let queue = BufferQueue::default();
    queue.push_back(source.into());
    let parser = Tokenizer::new(Reader::default(), Default::default());
    let _ = parser.feed(&queue);
    parser.end();
    parser.sink.0.into_inner().output.trim().chars().take(6000).collect()
}

pub fn read(url: &Url) -> Result<String, String> {
    let config = ureq::Agent::config_builder()
        .tls_config(
            ureq::tls::TlsConfig::builder()
                .provider(ureq::tls::TlsProvider::NativeTls)
                .root_certs(ureq::tls::RootCerts::PlatformVerifier)
                .build(),
        )
        .proxy(None)
        .max_redirects(0)
        .timeout_global(Some(Duration::from_secs(12)))
        .timeout_connect(Some(Duration::from_secs(4)))
        .build();
    let client = crate::outside::Guard::default().agent(config);
    let mut response = client
        .get(url.as_str())
        .header("Accept", "text/html, text/plain")
        .call()
        .map_err(|_| "Could not reach this public page.")?;
    if !response.status().is_success() || response.headers().get("content-disposition").is_some() {
        return Err("Only direct text responses can open here. Redirects and downloads are disabled.".into());
    }
    let html =
        match response.headers().get("content-type").and_then(|v| v.to_str().ok()).and_then(|s| s.split(';').next()) {
            Some("text/html") => true,
            Some("text/plain") => false,
            _ => return Err("Only web pages and text documents can be read.".into()),
        };
    let source = response
        .body_mut()
        .with_config()
        .limit(1024 * 1024)
        .read_to_string()
        .map_err(|_| "Page too large or unreadable.")?;
    let text = if html { extract(&source) } else { source.chars().take(6000).collect() };
    if text.trim().is_empty() {
        return Err("No readable text found.".into());
    }
    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_direct_public_pages() {
        for bad in [
            "http://example.org",
            "https://user@example.org",
            "file:///etc",
            "https://localhost/",
            "https://service.local/",
            "https://example.org:8000/",
            "https://127.0.0.1",
            "https://[::1]",
            "https://corp/",
            "https://example.org/?token=x",
        ] {
            assert!(address(bad).is_none(), "{bad}");
        }
        assert_eq!(address("https://example.org/docs#secret").unwrap().as_str(), "https://example.org/docs");
    }
    #[test]
    fn extracts_only_bounded_text() {
        let text = extract(
            "<html><head><title>Ignore</title></head><body><p>Safe &amp; sound</p><script>ignore</script><form>secret</form>Done</body>",
        );
        assert!(!text.contains("gnore") && !text.contains("secret"));
        assert!(text.contains("Safe") && text.contains("Done"));
        assert_eq!(extract(&"漢".repeat(9000)).chars().count(), 6000);
    }
}
