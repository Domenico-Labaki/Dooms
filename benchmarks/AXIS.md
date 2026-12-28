# Windows qualification for Axis

**Release status · Hold**

The Windows x64 build is a development preview. The comparison target is the unchanged [Gunwale e25ee31](https://github.com/Hansolox80/gunwale/tree/e25ee31e71c52272b4258ef56094dad0b4795fa1). The browser sources used for the local build are recorded in [fd6b540](https://github.com/Domenico-Labaki/Dooms/commit/fd6b540). Candidate and reference executables are identified by their SHA-256 hashes in the raw measurements. A change to the binary requires a new comparison.

## First timing series

Windows 11 build 26200, WebView2 159.0.4402.78, 1920 × 1080, 125% scaling, Balanced power mode. Both optimized binaries used disposable profiles, local loopback pages, bundled filter rules, matching hardware acceleration and disabled network update checks. Each workload alternated launch order across ten pairs. The table gives medians. Local navigation times are sensitive to scheduling, especially on a very short page. A fresh profile does not flush the Windows file cache.

| Workload | Gunwale | Axis | Difference | Limit |
|---|---:|---:|---:|---:|
| Launch to simple page first paint | 616.93 ms | 609.75 ms | −1.2% | +5% |
| Simple page load | 29.95 ms | 33.45 ms | +11.7% | +5% |
| Launch to heavy page first paint | 589.03 ms | 632.96 ms | +7.5% | +5% |
| Heavy page load | 84.85 ms | 64.30 ms | −24.2% | +5% |

[Raw page timings](results/axis-local-pages.jsonl). The simple reference load included a 913 ms outlier. The simple-load and heavy first-paint results require another series. Do not infer real-world site speed, power efficiency or a cold-start pass from this comparison.

## Reproduce

From the project root in PowerShell, supply paths to optimized x64 binaries named `gunwale.exe` and `axis.exe`. Python 3 and PowerShell 7 are required. The wrapper runs on a separate Windows desktop to keep keyboard focus and mouse input on the user's desktop. Use the same machine, power setting, runtime, display and workload for both binaries.

```powershell
python benchmarks/axis_desktop.py bench $gunwale $axis --cases simple,heavy --runs 10 --timing-only
python benchmarks/axis_desktop.py bench $gunwale $axis --cases idle,ten,saved --runs 10
python benchmarks/axis_desktop.py privacy $axis
```

The benchmark writes its run environment and raw observations to `target/measurements`. It checks each session after shutdown. Memory collection covers the root and descendants, including WebView2. Each sample settles for 22 seconds before the three-second CPU interval. A changed process tree invalidates the sample. The 50-tab case starts with 45 saved tabs and opens five. The test checks server requests and saved session titles to distinguish loaded pages from sleeping entries.

The privacy test uses a synthetic site on loopback. It checks cookie and local-storage isolation, a one-time text disclosure through the CLI and MCP, exclusion of hidden and editable text, switching Spaces and rejection of a second read. It runs the helper next to the selected browser. All local fixtures use disposable profiles below `target`.

## Remaining release checks

- Repeat measurements outside the limits. Idle and 50-tab private memory may rise at most 10%, ten awake tabs 5%, wake latency 10%, and idle CPU must stay within observed measurement noise.
- Confirm awake Space switch below 100 ms, command bar below 50 ms and motion at 60 fps. Measure provider activity, workers, memory during a task and cleanup after stopping.
- Validate full isolation of history, vault, download and autofill data. Test restart, migration failure, sleep, split view and account boundaries. Validate the Codex path with a signed-in test account.
- Check installed and portable packages on clean Windows, including missing WebView2, upgrade, rollback and removal. Verify provenance against the exact revision and package digest. Leave in-app installation off if the authenticity or recovery checks fail.
