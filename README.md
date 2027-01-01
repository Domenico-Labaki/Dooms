<p align="center"><img src="assets/icons/axis-128.png" alt="Spindle, a tilted axis through a ring" width="76"></p>

# Axis

A lightweight desktop browser for **Linux, Windows and macOS**, in development. Switch between classes, projects and personal browsing without sorting tabs and bookmarks twice. Axis builds on [Gunwale](https://github.com/Hansolox80/gunwale) in Rust.

**First public beta candidate · 0.1.0-beta.1**

Look for the packages below on [GitHub Releases](https://github.com/Domenico-Labaki/axis/releases) once the beta is published. Use a separate test profile and back up existing data before upgrading.

| Platform | Native engine | Packages |
|---|---|---|
| Linux x86_64 and ARM64 | WebKitGTK 4.1 | AppImage and Debian package built on Ubuntu 24.04 |
| Windows x64 | Chromium via WebView2 | Setup EXE and portable ZIP, unsigned |
| macOS Intel and Apple Silicon | WKWebView | Universal DMG and ZIP, ad hoc signed |

**Linux** · Install the matching package with `sudo apt install ./axis-v0.1.0-beta.1-linux-amd64.deb` (use `arm64` for ARM). For AppImage, make the file executable and run it with FUSE or the `--appimage-extract-and-run` option. The system needs GTK 3, libsoup 3 and WebKitGTK 4.1.

**macOS** · Open the disk image or extract the archive and drag Axis to Applications. The beta lacks Apple notarization and macOS may block launch. The helper is in `Axis.app/Contents/MacOS/axis-agent`. On Linux and macOS use `axis-agent` and `codex` without the Windows suffix.

Axis uses the system web engine to keep downloads small. Each platform needs its own checks for site compatibility, filtering, isolated profiles, assistant permissions and performance against Gunwale on the same OS. The first Windows measurements do not establish performance on Linux or macOS.

![Axis running on Windows with the Development Space and the assistant docked on the right](assets/axis-windows.png)

## Try a Space

1. In **University**, open a course page. Bookmark the syllabus, pin your learning portal and leave a reading open.
2. Click the code icon at the bottom left. **Development** has its own bookmarks, folders and tabs. Switch back with the graduation cap. The Space name at the top stays a label.
3. Open **Space details** at the bottom to change the accent, icon or name. Expand bookmark folders in place. Use the folder icon control to choose another symbol.
4. Press **Ctrl+L** for the command bar. Use `@ask` followed by a question to prepare an assistant draft. The browser works without an agent.

Shared Spaces use the same sign-ins, history and site storage. Choose isolation at Space creation for a separate window and profile. Windows uses WebView2 data folders, Linux uses separate WebKitGTK and XDG directories, and macOS 14+ uses named WebKit stores. Linux and macOS isolation are experimental pending native verification. Files you download remain on disk.

[See the same build with the assistant closed](assets/axis-new-tab.png)

Hold **Ctrl** (**⌘** on Mac) to reveal tab numbers. Press **1–9** with that modifier to select a regular tab in the current Space. Pinned tabs, favorites and bookmarks do not take a number.

Drag a tab into Bookmarks to save it. Drag a bookmark into a folder or back to the root to reorganize it. Media controls load on demand. Playback detection, embedded video and picture-in-picture support vary by engine and site.

## Run on Windows

Install the Rust MSVC toolchain, Windows C++ build tools, Windows SDK and Microsoft Edge WebView2 Runtime. In a Windows PowerShell terminal at the repository root, build both executables and launch with a new test profile.

```powershell
cargo build --locked --release
$env:AXIS_PROFILE_DIR = Join-Path $env:TEMP ("axis-test-" + [guid]::NewGuid())
.\target\release\axis.exe
```

For the portable package, extract the entire ZIP together and launch `axis.exe`. The program runs without installation. By default its profile lives in Windows application data, outside the extracted directory. Keep the same profile environment setting when starting the agent helper.

## Assistant and external tools

**No account is required to browse.** Open the assistant from the mascot in the toolbar. Dock it, float it or close it. Drafts and recent conversations are held in memory per Space. Switching Spaces cancels the active request. Use **Clear** to discard local conversation context. Stopping a task cannot recall text already delivered.

- **Public research** reads text from a direct HTTPS URL without profile cookies, redirects, scripts or sign-in. The reader limits documents to 1 MiB and excerpts to 6,000 characters. It excludes links with query strings. Use **Open in my profile** only if you want to visit the site with your regular browsing identity.
- **Page context** lets you select up to two sources, including a public research result. Review the exact text before clicking **Allow once**. Form controls are excluded from tab capture, but visible text may still contain personal information. Web content is untrusted.
- **Codex** requires a user-installed `codex.exe` on PATH. Run `axis-agent.exe login` to use ChatGPT sign-in with a dedicated Codex home. Each question starts a temporary Codex app server. It receives the question, up to four prior turns from this Space, and any approved excerpts. It does not import ChatGPT chat history. Live signed-in use is still awaiting validation.
- **CLI** · Run `axis-agent.exe read`, change the recipient from **Codex** to **External**, enter the code and choose the sources. Check the recipient and preview. Approval delivers a single JSON result to the waiting process. Pairing expires in two minutes.
- **MCP** · Configure a local stdio server with the absolute path to `axis-agent.exe` as the command and `["mcp"]` as its arguments. Call `axis_request_selection`, show the code to the user, then call `axis_read_selection` for the approved result. An expired or consumed selection requires another request.

The external bridge exposes only one-time text reads. It has no script execution, form submission, downloads, credential access or remote browser-control endpoint. Other software on your computer can have its own permissions. Independent agent browsing tabs and multi-step automation are still in development.

## Protection and compatibility

The built-in Rust blocker supports network and cosmetic filters, site exceptions, a rule test and local text lists up to 256 KiB. Use **Pick element** in the shield menu, select the page element and reopen the shield to review the change. Hiding a known cookie banner does not communicate a consent decision to the site.

The browser does not load Chrome extensions. Streaming ads and filters that need script injection have coverage limits. No claim of parity with uBlock Origin or verified YouTube coverage is made.

## Inside Axis

```mermaid
flowchart TB
  UI["Trusted browser UI<br/>Space switcher · command bar · assistant"] --> IPC["Validated Rust commands"]
  IPC --> S["Window and Space state"]
  S --> T["Active and suspended tabs"]
  S --> DB["Profile storage<br/>SQLite · sessions · preferences"]
  T --> WV["System web views via Wry<br/>WebKitGTK · WebView2 · WKWebView"]
  WV --> F["Native request filtering"]
  S --> I["Isolated profile window<br/>Separate engine store"]
  IPC --> A["Task and source checks"]
  A --> R["Public text reader"]
  A --> P["Excerpt preview and one-time approval"]
  P --> C["On-demand Codex app server"]
  P --> L["Local pairing channel"]
  L --> E["External CLI or MCP client"]
```

[Space state](src/app/live.rs) keeps unopened Spaces as saved sessions. [Browser-side approval](src/app/assistant.rs) checks the Space, tab identity, URL and consent at delivery. [The helper](src/bin/axis-agent.rs) owns the one-shot listener. The browser does not need a resident agent process.

## Tests and releases

```powershell
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
$env:MB_ENGINE_TESTS = "1"
$env:MB_KEEP_CLIPBOARD = "1"
cargo test --locked --test engine
```

See the [Windows measurements and release gates](benchmarks/AXIS.md) and [candidate notes](packaging/release-notes.md). Automatic checks point at [Axis releases](https://github.com/Domenico-Labaki/axis/releases). One-click installation is experimental for per-user Windows installs, writable AppImages and writable Mac app bundles. It requires a signed-in [GitHub CLI](https://cli.github.com/) with attestation support in its standard location. Axis verifies SHA-256 and the GitHub build attestation against the release tag, beta branch and candidate workflow before preparing and applying an update. Verification failure stops installation. For portable ZIPs, system installs, Debian packages or machines without the verifier, download and verify the package manually. Keep a profile backup. Live upgrades remain unqualified.

The [desktop candidate workflow](https://github.com/Domenico-Labaki/axis/actions/workflows/release.yml) builds eight packages and SHA256SUMS.txt. Follow the [verification instructions](benchmarks/AXIS.md#verify-the-github-packages) for Windows, or add `-All` with all eight packages present. Local builds have different hashes. Windows may warn about unknown publishers on unsigned builds.

## Credits

Axis is a fork of [Gunwale at e25ee31](https://github.com/Hansolox80/gunwale/tree/e25ee31e71c52272b4258ef56094dad0b4795fa1). The Rust shell, WebView integration, native protection engine and tab management build on the work of the Gunwale contributors. See the [MIT license](LICENSE) and [third-party notices](THIRD-PARTY-NOTICES.md).
