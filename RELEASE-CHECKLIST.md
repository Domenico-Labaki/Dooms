# Axis full release checklist

The GitHub prerelease remains a draft. 12 of 15 engineering checks are complete. Linux and Mac PiP and a live authenticated upgrade remain open. The [build checks](https://github.com/Domenico-Labaki/axis/actions/runs/53230890519) cover 01aa887. See the [Windows measurements](benchmarks/AXIS.md#windows-startup-and-page-load-at-01aa887). Across 80 Windows pairs per page against Gunwale, median launch to first paint was +2.96% simple and +3.70% heavy. Navigation to full load was −0.71% simple and +1.08% heavy. The combined medians met the 5% budget. Two of eight individual comparisons exceeded it on the heavy page, with +5.94% load in the first run and +8.00% startup in the repeat. Consistency remains open.

**🟢** marks work that needs no additional owner setup. A checked box records a completed check. An open box still needs work. **🔴 Owner action needed** means access, sign-in or approval is required to finish that step. Check a box only after completing the work and recording the evidence.

**Out of scope for now** — Paid code-signing certificates and services on every platform, including Windows Authenticode and Apple Developer ID signing and notarization. Keep the Windows packages unsigned and the Mac app ad hoc signed. Document OS warnings and launch restrictions. Keep checksum, provenance and update authentication checks in scope.

## Windows

- [x] 🟢 Test clean installation, upgrades, portable launch, uninstall, missing WebView2 and data preservation. Local NSIS upgrade, rollback, uninstall and retention passed. Missing runtime exit code 1 verified. Local and GitHub portable launches passed.
- [x] 🟢 Test public streams, embedded video, picture-in-picture and audio controls. Passed the public CC0 video, iframe, simultaneous audio, PiP and pause checks in benchmarks/axis_smoke.cjs.
- [ ] 🔴 Test the signed-in assistant after the owner completes `axis-agent login`.
- [ ] 🔴 Test subscription-only playback where needed after the owner signs in to the service.

## Linux

- [x] 🟢 Benchmark startup, memory and CPU against Gunwale on Linux. [Ubuntu medians](https://github.com/Domenico-Labaki/axis/actions/runs/53215129373/job/164792698763) show startup +4.86% over 12 pairs, within budget.
- [x] 🟢 Test AppImage and Debian packages on x86_64 and ARM64 on Ubuntu 24.04 and Debian 13. Installed .deb and extracted AppRun launches, icons and HTTP(S) associations passed on [x64](https://github.com/Domenico-Labaki/axis/actions/runs/53230890519/job/164843456743) and [ARM64](https://github.com/Domenico-Labaki/axis/actions/runs/53230890519/job/164843456709).
- [x] 🟢 Implement isolated Space profiles and verify cookie, storage and browsing data separation. Two stores and a restart passed the cookie and local storage test. See also tests/axis_profiles.rs.
- [ ] 🟢 Check media playback, picture-in-picture, desktop icons and default-browser integration. Playback controls and desktop handlers passed. WebKitGTK reported no PiP support for the test stream.

## macOS

- [x] 🟢 Build the universal package and verify the ad hoc signature, app launch and rendering on hosted runners. [Verified build](https://github.com/Domenico-Labaki/axis/actions/runs/53230890519/job/164843456502).
- [ ] 🔴 Test installation, launch and Gatekeeper behavior on the available Mac when the owner starts a session there. Record whether it uses Intel or Apple Silicon.
- [ ] 🔴 Arrange physical testing on the other processor architecture if still needed after the first Mac test.
- [x] 🟢 Benchmark startup, memory and CPU against Gunwale on macOS. [Mac medians](https://github.com/Domenico-Labaki/axis/actions/runs/53215129373/job/164792698459) show startup +2.14%.
- [x] 🟢 Implement isolated Space profiles and verify cookie, storage and browsing data separation. Two stores and a restart passed the cookie and local storage test. See also tests/axis_profiles.rs.
- [ ] 🟢 Complete native audio detection and test miniplayer controls and picture-in-picture. Native playback query built. Scripted pause and resume passed. Verify toolbar state and PiP with a user gesture on Mac.

## All platforms

- [ ] 🟢 Implement one-click updates with package authentication, failed-update recovery and rollback. Attestation checks implemented. Verifier accepted the previous installer at 19cebdc and rejected a38c5ca for that same installer. Live version-to-version upgrade remains unverified.
- [x] 🟢 Complete security, privacy and stability testing, including agent permissions and private browsing. CLI, MCP, offline disclosure, isolation and private window passed locally and on the GitHub portable build. [Windows and Linux CI](https://github.com/Domenico-Labaki/axis/actions/runs/53230890510), [Mac CI](https://github.com/Domenico-Labaki/axis/actions/runs/53230890552) and the [dependency audit](https://github.com/Domenico-Labaki/axis/actions/runs/53230890535) passed.
- [x] 🟢 Verify backup, import and crash recovery for bookmarks, Spaces, pinned tabs and sessions. Rust archive round trip, transaction rollback and Windows forced restart passed.
- [x] 🟢 Finalize release notes, screenshots, installation instructions and platform limitations. See README.md and packaging/release-notes.md.
- [x] 🟢 Verify checksums and provenance for the final downloads against the reviewed commit. All eight packages and SHA256SUMS.txt verified against [01aa887](https://github.com/Domenico-Labaki/axis/commit/01aa887e592444671305385b2831e5bc27f87e18). All nine draft asset digests matched.
- [ ] 🔴 Obtain explicit approval before publishing the GitHub release.
