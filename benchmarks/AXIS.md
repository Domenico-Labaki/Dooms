# Axis performance and qualification

## Windows startup and page load at 01aa887

[Portable build](https://github.com/Domenico-Labaki/axis/actions/runs/53230890519/job/164843456773) · [Raw measurements](results/windows-01aa887.json)

Across 80 Windows pairs per page against Gunwale, median launch to first paint was +2.96% simple and +3.70% heavy. Navigation to full load was −0.71% simple and +1.08% heavy. The combined medians met the 5% budget. Two of eight individual comparisons exceeded it on the heavy page, with +5.94% load in the first run and +8.00% startup in the repeat. Consistency remains open.

Medians in milliseconds. A positive delta means Axis took longer. Compare each metric against the same workload and series. Launch to first contentful paint and navigation to the end of the load event overlap.

| Series | Page | First paint, Gunwale → Axis | Delta | Full load, Gunwale → Axis | Delta |
| --- | --- | ---: | ---: | ---: | ---: |
| First | Simple | 616.735 → 632.715 | +2.59% | 34.30 → 33.40 | −2.62% |
| First | Heavy | 613.700 → 630.665 | +2.76% | 57.20 → 60.60 | **+5.94%** |
| Repeat | Simple | 606.480 → 625.680 | +3.17% | 39.35 → 36.85 | −6.35% |
| Repeat | Heavy | 589.610 → 636.755 | **+8.00%** | 96.20 → 71.20 | −25.99% |
| Combined | Simple | 612.305 → 630.405 | +2.96% | 35.30 → 35.05 | −0.71% |
| Combined | Heavy | 611.420 → 634.055 | +3.70% | 64.85 → 65.55 | +1.08% |

Combined rows pool all 80 observations per browser and page. The two runs remain separate checks. At the 90th percentile, simple startup was 641.83 → 658.44 ms and heavy was 688.90 → 702.97 ms. At the 95th percentile those were 662.23 → 703.81 ms and 713.38 → 742.62 ms. These nearest-rank percentiles describe slower launches. They do not replace the median budget.

Each series alternates launch order for 40 pairs per workload against unchanged Gunwale e25ee31. Both browsers use disposable profiles on the same Windows 11 machine with WebView2 159.0.4402.78, Balanced power, hardware acceleration and bundled blocking enabled. The input pages and reporting script are unchanged. Package verification finished before timing. No samples were removed. These measurements cover local fixtures on one machine. They cannot predict latency on remote sites.

On single-site Windows startup the shell stays hidden until ready. Its navigation starts on page completion, the first shortcut, or the event loop’s 100 ms deadline, whichever comes first. A site cannot keep the controls waiting indefinitely. This can defer sidebar loading by up to 100 ms. Internal pages and new tabs start immediately. The stalled-resource smoke test waits for a visible New Tab button before releasing the page’s image. A short-lived worker prepares the two embedded resources for the shell. The protocol handler takes each response once, only for its exact URL and language. A miss immediately uses normal serving. The first website render queues tab scrolling with the Space switcher and skips the forced style flush used when switching tabs. New-tab artwork is instantiated on demand. Blocking and privacy checks stay on the request path.

### Earlier experiments

The local hidden shell reduced load time but missed heavy startup (+7.19%). Preparing shell resources improved local startup to −0.14% simple and +1.82% heavy. Moving Windows blocker initialization earlier regressed simple startup (+8.56%) and was reverted. The intermediate caff58e portable ZIP met startup in both 20-pair comparisons but missed simple load on repeat (+6.69%). At 86a1ca4, batching layout alone still missed heavy startup in both larger runs (+7.49% and +7.83%). A local trial of the bounded start beat Gunwale in all four medians. These earlier samples are included separately.

## Startup at 1bda9b0

The [portable ZIP](https://github.com/Domenico-Labaki/axis/actions/runs/53216286183/job/164796368655) met the 5% startup target on repeat. The first simple run exceeded it by 0.77 percentage points. [Linux](https://github.com/Domenico-Labaki/axis/actions/runs/53215129373/job/164792698763) met the target. Windows page load remains over budget.

### Median startup in milliseconds

| Build and page | Gunwale | Axis | Change |
| --- | ---: | ---: | ---: |
| Windows portable, simple | 644.715 | 681.910 | +5.77% |
| Windows portable, heavy | 656.255 | 687.040 | +4.69% |
| Windows repeat, simple | 660.540 | 674.355 | +2.09% |
| Windows repeat, heavy | 660.110 | 671.375 | +1.71% |
| Windows local, simple | 936.000 | 858.765 | −8.25% |
| Windows local, heavy | 1010.935 | 967.040 | −4.34% |
| Linux hosted | 186.640 | 195.705 | +4.86% |

[Individual measurements](results/startup-1bda9b0.json) compare unchanged Gunwale e25ee31 with Axis. The local Windows and hosted Linux tests used 64dd3bb. [Only a test assertion changed](https://github.com/Domenico-Labaki/axis/compare/64dd3bb...1bda9b0) before packaging. Each Windows row uses 20 fresh-profile pairs with alternating launch order on Windows 11, WebView2 159.0.4402.78, Balanced power and bundled filtering. Startup ends at first contentful paint. A package download overlapped the first portable run and provenance verification overlapped the repeat. Treat these as separate observations. The differences between runs cannot be attributed to any single cause.

Linux used 12 alternating fresh-profile pairs and measured launch through a loopback callback after two animation frames. Compare within a platform. Median process-tree RSS rose from 353.69 to 365.72 MiB. Median idle CPU was 0.333% for both.

### Windows navigation to load

The page's navigation clock starts later and ends at load. These times overlap startup and cannot be added to it.

| Series | Simple, Gunwale → Axis (ms) | Heavy, Gunwale → Axis (ms) |
| --- | --- | --- |
| Portable | 60.65 → 64.30 (+6.02%) | 87.60 → 89.30 (+1.94%) |
| Repeat | 42.30 → 51.60 (+21.99%) | 73.90 → 83.95 (+13.60%) |
| Local | 61.75 → 101.05 (+63.64%) | 166.45 → 134.95 (−18.92%) |

Linux starts navigation earlier and overlaps filter preparation with controller startup. Windows avoids compositing an empty shell while the sidebar initializes. Default favorite icons ship inline and new tab initialization waits until first use. The browser keeps filtering, media and session features enabled.

Two earlier Windows comparisons at eac5a63 timed out waiting for heavy-page reports. Simple startup was about +7% local and +20.4% packaged. The loopback server now accepts a larger connection backlog for both browsers. All reported candidate series completed. Recheck on an idle desktop with the commands below before treating the Windows margin as consistent.

## Startup profiling

Use the unchanged Gunwale reference and a fresh extraction of the candidate portable ZIP. Run on an otherwise idle Windows desktop. Keep the same filtering, hardware acceleration and profile settings. The optional `--phases` flag samples process creation times after paint and records navigation start and first contentful paint separately. The child timestamps describe process creation, not renderer readiness. Use a separate run without the flag for release qualification.

```powershell
python benchmarks/axis_desktop.py bench $gunwale $axis --cases simple,heavy --runs 12 --timing-only --phases
python benchmarks/axis_desktop.py bench $gunwale $axis --cases simple,heavy --runs 40 --timing-only
```

On Windows a single web launch starts page navigation before loading the sidebar document. Check the 100 ms fallback by running the stalled-resource test in axis_smoke.cjs. The new tab screen and internal pages still load the browser interface immediately. Check a slow or offline site, restored tabs and the new tab screen when changing startup. Compare the median process launch to first paint and the median navigation to load separately for each page. The maximum overhead is 5% per metric.

## Earlier development preview

The Windows x64 build is a development preview. The comparison target is the unchanged [Gunwale e25ee31](https://github.com/Hansolox80/gunwale/tree/e25ee31e71c52272b4258ef56094dad0b4795fa1). The browser sources used for the local build are recorded in [fd6b540](https://github.com/Domenico-Labaki/axis/commit/fd6b540). Candidate and reference executables are identified by their SHA-256 hashes in the raw measurements. A change to the binary requires a new comparison.

## First timing series

Windows 11 build 26200, WebView2 159.0.4402.78, 1920 × 1080, 125% scaling, Balanced power mode. Both optimized binaries used disposable profiles, local loopback pages, bundled filter rules, matching hardware acceleration and disabled network update checks. Each workload alternated launch order across ten pairs. The table gives medians. Local navigation times are sensitive to scheduling, especially on a very short page. A fresh profile does not flush the Windows file cache.

| Workload | Gunwale | Axis | Difference | Limit |
|---|---:|---:|---:|---:|
| Launch to simple page first paint | 616.93 ms | 609.75 ms | −1.2% | +5% |
| Simple page load | 29.95 ms | 33.45 ms | +11.7% | +5% |
| Launch to heavy page first paint | 589.03 ms | 632.96 ms | +7.5% | +5% |
| Heavy page load | 84.85 ms | 64.30 ms | −24.2% | +5% |

[Raw page timings](results/axis-local-pages.jsonl). The simple reference load included a 913 ms outlier. Both the simple load and heavy first-paint results exceeded their limits. These samples cannot establish real-world site speed or power efficiency.

## Repeat timing series

The second ten-pair series used the same binaries and setup. The first two overruns did not repeat, while simple-page launch to first paint exceeded the 5% limit by 0.29 percentage points. Relative performance changed between series, and the variability is large compared with the differences. The startup gate remains unresolved. Neither series was discarded or combined to obtain a pass.

| Workload | Gunwale | Axis | Difference | Standard deviations in ms, Gunwale / Axis |
|---|---:|---:|---:|---:|
| Launch to simple page first paint | 645.58 ms | 679.73 ms | +5.29% | 81.21 / 157.33 |
| Simple page load | 66.90 ms | 61.95 ms | −7.40% | 19.31 / 15.55 |
| Launch to heavy page first paint | 692.29 ms | 715.46 ms | +3.35% | 109.33 / 130.25 |
| Heavy page load | 96.15 ms | 91.95 ms | −4.37% | 30.17 / 16.93 |

[Raw repeat timings](results/axis-local-repeat.jsonl). The next qualification run should isolate competing activity, pin power mode, warm up the harness, and test the exact binaries proposed for publication.

## Private memory

Medians in MiB cover each local browser and its complete WebView2 process tree. Each row uses ten matched pairs. The standard deviations are across the ten samples per browser.

| Session | Gunwale | Axis | Difference | Limit | Standard deviations, Gunwale / Axis |
|---|---:|---:|---:|---:|---:|
| Idle | 159.15 | 168.38 | +5.80% | +10% | 1.47 / 1.24 |
| 10 open pages | 488.71 | 499.21 | +2.15% | +5% | 13.47 / 12.59 |
| 50 saved, 5 awake | 324.30 | 340.28 | +4.93% | +10% | 14.45 / 18.37 |

All three local medians met their limits. Median idle CPU was 0.00% of one core for Axis and 0.26% for Gunwale in short sampling intervals. This cannot establish a sustained CPU or battery advantage. A child process disappeared during one ten-tab sample. That incomplete pair was discarded and repeated in the original order. The [raw memory measurements](results/axis-local-memory.jsonl) contain only complete pairs. Some background development and tests ran during the memory series. The page-load repeat and wake series ran separately.

## Waking a saved tab

Windows UI Automation selected a tab that the loopback server confirmed had not loaded. Median selection to first paint was 2,193.75 ms for Axis and 2,200.45 ms for Gunwale (−0.30%). The respective standard deviations were 106.39 ms and 41.00 ms. Most of the interval occurred before navigation, with a median 2,101.75 ms for Axis and 2,124.95 ms for Gunwale. The UI Automation call is inside this measurement. It cannot establish click latency on an interactive desktop. From navigation to first paint the medians were 84 ms for Axis and 78 ms for Gunwale (+7.69%). Both comparisons were within the 10% budget. [Raw wake samples](results/axis-local-wake.jsonl)

## Build and verification record

The local browser hash was `0675dd3dd895620500fdd54ccddec6339c34f31583770bfb6ab13c32e5d85a4b`. The Gunwale hash was `d23677bdaeb1d8f576862f752050b21d413bee4ad9a0ea57b95308e5c6d656dd`. The independent [hosted candidate build](https://github.com/Domenico-Labaki/axis/actions/runs/52388999605) at [b0407ae](https://github.com/Domenico-Labaki/axis/commit/b0407ae2e0fc865a4693971fd42c081b7cc8a807) produced a different executable. Do not treat the local timing results as release qualification for the GitHub binaries.

- The local Windows suite passed 700 tests and Clippy. The three opt-in checks passed separately, including the live update endpoint, blocker benchmark and EasyList comparison with 14,735 sample addresses. Native WebView2 checks passed with the engine tests enabled.
- A synthetic site verified cookie and local-storage separation between two running profiles. Separate on-disk tests covered history, address suggestions, bookmarks, download records, saved logins, contacts and favicons across reopen and clearing. A forced migration failure preserved the old schema, data and backup and allowed retry.
- Both the local and GitHub portable builds passed the synthetic profile, CLI, MCP and assistant tests. These covered one-time approved text transfer, exclusion of form and hidden content and switching Spaces. The MCP client could not replay a read. A local app-server fixture checked question and page context. The installed Codex CLI accepted the startup options and initialization. No signed-in model request was made.
- The first hosted test caught early loss of the rollback file for an all-users installation. The corrected installer retained the browser and agent together. Both per-user and all-users test installs, upgrades, rollbacks and removal passed on the hosted runner.
- The installer, portable ZIP and checksum file in the unpublished draft matched the attested workflow artifacts after download. The Windows files have no Authenticode signature. The [verification script](../packaging/verify-axis.ps1) requires GitHub CLI and the exact source commit. It does not execute the downloaded files.

## Verify the GitHub packages

Keep all three files in the same directory. From the repository root in PowerShell, set `$downloads` to that directory and `$commit` to the full source commit in the release notes.

```powershell
./packaging/verify-axis.ps1 -Directory $downloads -Commit $commit
```

## Reproduce

From the project root in PowerShell, supply paths to optimized x64 binaries named `gunwale.exe` and `axis.exe`. Python 3 and PowerShell 7 are required. The wrapper runs on a separate Windows desktop to keep keyboard focus and mouse input on the user's desktop. Use the same machine, power setting, runtime, display and workload for both binaries.

```powershell
python benchmarks/axis_desktop.py bench $gunwale $axis --cases simple,heavy --runs 10 --timing-only
python benchmarks/axis_desktop.py bench $gunwale $axis --cases idle,ten,saved --runs 10
python benchmarks/axis_desktop.py bench $gunwale $axis --cases wake --runs 10
python benchmarks/axis_desktop.py privacy $axis
```

The benchmark writes its run environment and raw observations to `target/measurements`. It checks each session after shutdown. Memory collection covers the root and descendants, including WebView2. Each sample settles for 22 seconds before the three-second CPU interval. A changed process tree invalidates the sample. The 50-tab case starts with 45 saved tabs and opens five. The test checks server requests and saved session titles to distinguish loaded pages from sleeping entries.

The privacy test uses a synthetic site on loopback. It checks cookie and local-storage isolation, a one-time text disclosure through the CLI and MCP, exclusion of hidden and editable text, switching Spaces and rejection of a second read. It runs the helper next to the selected browser. It also compiles a small offline stand-in for the Codex app server using `rustc` in a disposable profile. Only that test browser uses the stand-in. No real account or model is needed. All local fixtures use disposable profiles below `target`.

With Playwright and Edge available, run `node benchmarks/axis_ui.cjs` for keyboard interaction, theme, motion, disclosure review and synthetic video filter checks. The script intercepts all requests locally. The UI state in this optional test is simulated.

## Remaining release checks

- Repeat measurements outside the limits. Idle and 50-tab private memory may rise at most 10%, ten awake tabs 5%, wake latency 10%, and idle CPU must stay within observed measurement noise.
- Confirm awake Space switch below 100 ms, command bar below 50 ms and motion at 60 fps. Measure provider activity, workers, memory during a task and cleanup after stopping.
- Exercise full profile isolation through the UI after sleep, restart, split view and account changes. Test crash recovery and the Codex path with a signed-in test account.
- Check the installed and portable candidate binaries on a clean end-user Windows desktop, including missing WebView2 and taskbar identity. Qualify authenticated upgrades from a published earlier version before recommending them.
- Verify live streaming and site compatibility. Independent agent-controlled tabs, multi-step browser actions, live update qualification and a tested extension catalog are outstanding.

## Local Windows beta checks at 589b0a6

Optimized Windows x64, WebView2 159.0.4402.78, Balanced mode, alternating fresh profiles against e25ee31. Each cell shows median milliseconds from launch to first contentful paint, Gunwale → Axis. These figures describe the local build. Keep the 5% gate open.

| Pairs per workload | Simple | Heavy |
|---|---|---|
| 10, container downloads active | 510.84 → 667.94 (+30.8%) | 607.31 → 679.73 (+11.9%) |
| 12, extra phase instrumentation and containers paused | 751.35 → 730.50 (−2.8%) | 714.76 → 629.36 (−11.9%) |
| 20, Docker stopped | 686.84 → 767.87 (+11.8%) | 500.54 → 488.33 (−2.4%) |

In the 20-pair run, window creation took 38.16 → 37.03 ms on the simple workload. The gap appears after the window is created. Simple navigation to load measured 57.95 → 62.95 ms and heavy navigation 106.75 → 106.10 ms. Timing variance was high, so these runs do not establish a single root cause.

The local suite passed 709 Rust tests, Clippy and four media tests. With Node, Edge and Playwright available, run `python benchmarks/axis_desktop.py smoke path/to/axis.exe` on Windows. The test uses a disposable desktop and profile, loads a public CC0 video, generates a short test tone and kills only its own browser instances. It checks the missing-runtime exit, video priority, PiP, audio pause, crash restore and private storage. Use `privacy` instead of `smoke` to check isolated profiles and the offline CLI, MCP and assistant fixtures.

## Native WebKit comparison at 589b0a6

[Linux and macOS run](https://github.com/Domenico-Labaki/axis/actions/runs/53208701486). Five alternating pairs per system. Each launch starts a fresh profile and loads the same local page. The page reports after two animation frames. Each cell shows Gunwale → Axis medians. CPU is sampled for three seconds after settling for three seconds.

| System | Launch to callback, ms | Resident memory, MiB | CPU, % of one core |
|---|---:|---:|---:|
| Ubuntu x64 | 226.73 → 244.63 | 354.45 → 364.43 | 0.333 → 0.333 |
| macOS | 1936.59 → 1957.77 | 93.86 → 94.30 | 1.239 → 1.509 |

This measures the parent and visible descendants. Shared pages can count repeatedly in summed RSS, and detached WebKit services on macOS may be missing. Compare within each OS only. The Windows test uses the browser's first paint timing. Linux startup exceeded the +5% budget. The Mac sample stayed inside it. These hosted runs cannot establish an absolute speed guarantee.

Both engines kept persistent cookies and local storage separate across two isolated profiles and restored the original profile after restart. Video playback, pause and resume passed on both. No PiP API was available for the Linux test stream. Mac advertised PiP but did not enter it on a scripted request. Confirm the floating window from a real user gesture before claiming support.

## Packaged Windows candidate at 589b0a6

The [Windows x64 workflow package](https://github.com/Domenico-Labaki/axis/actions/runs/53208701415/job/164772283689) ran 20 alternating pairs per workload against e25ee31. The simple median to first paint was 867.16 → 909.15 ms (+4.8%). Heavy was 877.97 → 1000.31 ms (+13.9%). Navigation to load took 76.80 → 96.05 ms (+25.1%) and 137.65 → 138.40 ms (+0.5%) respectively. The build exceeds the budget. Timing variability and different results for the local build warrant further profiling before release.
