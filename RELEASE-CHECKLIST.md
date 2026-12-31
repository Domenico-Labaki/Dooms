# Axis full release checklist

The [Spindle beta candidate](https://github.com/Domenico-Labaki/axis/actions/runs/52974589589) at `19cebdc` produced eight verified packages. The GitHub prerelease remains a draft. Track the remaining work below and link test evidence when checking off an item.

## Windows

- [ ] Sign the installer and executables with Authenticode and verify the signatures on a clean machine.
- [ ] Test fresh installation, upgrades, portable launch and uninstall. Check missing WebView2 handling and preservation of user data.
- [ ] Test live streaming, embedded video, picture-in-picture, audio controls and a signed-in assistant session.
- [ ] Repeat the [Gunwale comparison](benchmarks/AXIS.md#startup-profiling) on additional desktops. Startup met the 5% budget in both runs. Simple-page load exceeded it once (+6.4%) and passed on repeat (+2.2%).

## Linux

- [ ] Benchmark startup, memory and CPU against Gunwale on Linux.
- [ ] Test AppImage and Debian packages on x86_64 and ARM64 across supported distributions.
- [ ] Implement isolated Space profiles and verify separation of cookies, storage and browsing data.
- [ ] Check media playback, picture-in-picture, desktop icons and default-browser integration.

## macOS

- [ ] Sign the app and helper with Developer ID, notarize the distribution and verify Gatekeeper acceptance.
- [ ] Install and test the universal package on physical Intel and Apple Silicon Macs.
- [ ] Benchmark startup, memory and CPU against Gunwale on macOS.
- [ ] Implement isolated Space profiles and verify separation of cookies, storage and browsing data.
- [ ] Complete native audio detection and test miniplayer controls and picture-in-picture.

## All platforms

- [ ] Implement one-click updates with authenticated packages, failed-update recovery and rollback.
- [ ] Complete security, privacy and stability testing, including agent permissions and private browsing.
- [ ] Verify backup, import and crash recovery for bookmarks, Spaces, pinned tabs and sessions.
- [ ] Finalize release notes, screenshots, installation instructions and platform limitations.
- [ ] Verify checksums and provenance for the final downloads against the reviewed commit. Publish on GitHub only after explicit approval.
