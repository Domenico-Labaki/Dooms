# Axis full release checklist

The [Spindle beta candidate](https://github.com/Domenico-Labaki/axis/actions/runs/52974589589) at `19cebdc` produced eight verified packages. The GitHub prerelease remains a draft.

**🟢 Ready to work on** means no additional owner setup is needed. **🔴 Owner action needed** means access, sign-in or approval is required to finish that step. Check a box only after completing the work and recording the evidence.

**Out of scope for now** — Paid code-signing certificates and services on every platform, including Windows Authenticode and Apple Developer ID signing and notarization. Keep the Windows packages unsigned and the Mac app ad hoc signed. Document OS warnings and launch restrictions. Keep checksum, provenance and update authentication checks in scope.

## Windows

- [ ] 🟢 Test clean installation, upgrades, portable launch, uninstall, missing WebView2 and data preservation.
- [ ] 🟢 Test public streams, embedded video, picture-in-picture and audio controls.
- [ ] 🔴 Test the signed-in assistant after the owner completes `axis-agent login`.
- [ ] 🔴 Test subscription-only playback where needed after the owner signs in to the service.
- [ ] 🔴 Repeat the [Gunwale comparison](benchmarks/AXIS.md#startup-profiling) on another Windows desktop or laptop when available. Startup met the 5% budget in both runs. Simple-page load exceeded it once (+6.4%) and passed on repeat (+2.2%).

## Linux

- [ ] 🟢 Benchmark startup, memory and CPU against Gunwale on Linux.
- [ ] 🟢 Test AppImage and Debian packages on x86_64 and ARM64 across supported distributions.
- [ ] 🟢 Implement isolated Space profiles and verify cookie, storage and browsing data separation.
- [ ] 🟢 Check media playback, picture-in-picture, desktop icons and default-browser integration.

## macOS

- [ ] 🟢 Build the universal package and verify the ad hoc signature, app launch and rendering on hosted runners.
- [ ] 🔴 Test installation, launch and Gatekeeper behavior on the available Mac when the owner starts a session there. Record whether it uses Intel or Apple Silicon.
- [ ] 🔴 Arrange physical testing on the other processor architecture if still needed after the first Mac test.
- [ ] 🟢 Benchmark startup, memory and CPU against Gunwale on macOS.
- [ ] 🟢 Implement isolated Space profiles and verify cookie, storage and browsing data separation.
- [ ] 🟢 Complete native audio detection and test miniplayer controls and picture-in-picture.

## All platforms

- [ ] 🟢 Implement one-click updates with package authentication, failed-update recovery and rollback.
- [ ] 🟢 Complete security, privacy and stability testing, including agent permissions and private browsing.
- [ ] 🟢 Verify backup, import and crash recovery for bookmarks, Spaces, pinned tabs and sessions.
- [ ] 🟢 Finalize release notes, screenshots, installation instructions and platform limitations.
- [ ] 🟢 Verify checksums and provenance for the final downloads against the reviewed commit.
- [ ] 🔴 Obtain explicit approval before publishing the GitHub release.
