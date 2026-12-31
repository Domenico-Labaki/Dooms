# Axis · A new way to browse in 2027

Phase one research · 31 December 2026 · [Axis on GitHub](https://github.com/Domenico-Labaki/axis) · revision 19cebdc

**What makes Axis distinctive?** Switch projects and the tabs, bookmarks and assistant conversation change together. Then choose exactly what goes to an agent. That connection between everyday organization and AI makes a stronger case for a new browser than a list of integrations.

## Recommended order of mention

This ranking covers the whole browser. The linked inventories give the individual controls, engineering evidence and qualifications. In 30–45 seconds, name the main benefits and let the interface demonstrate supporting features together. Giving each setting its own headline would leave too little time to read an actual result.

| Order | Product point | Supporting details |
|---|---|---|
| 1 | Axis and the 2027 positioning | Lightweight desktop browsing. No account or always-running agent needed to browse. |
| 2 | [Performance](metrics.md) | Saved background Spaces, sleeping tabs, Memory Saver, Energy Saver and on-demand controls. Rust and system web engines. The Windows build cut initial internal UI requests from four to two. Keep that scope attached to the number. |
| 3 | [Spaces](browser.md) | Up to 12. Switch tabs, pins, bookmark folders and sessions together. Ordinary Spaces share logins. Separate profiles are Windows-only. |
| 4 | Ease of use | Drag tabs into bookmark folders, search from the keyboard, group tabs, compare in Split View and revisit local snapshots with Time Machine. |
| 5 | Protection and personal settings | Ad and tracker blocking, site controls, private browsing, local vault, import, themes, installed sites and download tools. |
| 6 | [AI built into the browsing workflow](ai.md) | Pip beside the page, @ask, Space-specific conversations, public page research and comparisons across two sources. Codex setup is separate. Verify signed-in responses before showing one. |
| 7 | Agent access under your control | Preview excerpts and approve once. CLI and MCP let a local agent read selected text. A real handoff ends with the approved text reaching the tool. Form filling by an agent and independent browsing exceed current capabilities. |
| 8 | [Find Axis on GitHub](https://github.com/Domenico-Labaki/axis) | MIT-licensed source. Windows, Linux and macOS targets. Beta packages were still in draft at review. Check release status before advertising downloads. |

## Reference findings

**[Introducing GPT-6.3 Astra](https://www.youtube.com/watch?v=DqJv5m-Tr6s) · primary reference.** The [director’s account, available in an excerpt](https://www.xxvok.com/2026/12/12/m4lkxx-2131522632688291959/), describes a particularly effective connection. A rainy driving shot becomes an attachment, then a playable driving experience. The rain makes the relationship obvious even as the viewpoint changes. The initial brief also describes revealing playback controls and pulling back into the app that made the film. The first example demonstrates transformation. The second changes what the viewer understands about the image without losing their place.

For Axis, the equivalent is identity across states. A favicon, page title and distinctive piece of content can identify the same page in a tab, a bookmark, a split pane and a permission preview. Keep the recognisable detail visible across changes in scale. That lets viewers follow the page even if they have never seen Axis before.

The director describes Python UI animation, Blender shots and a small library of HyperFrames references for recurring movements such as cursor travel. The useful production lesson is to perfect a few reusable gestures. The account distinguishes the initial brief from the finished work. The hosted video was unavailable for direct frame and audio inspection here, so these are documented techniques, without measured edit timings or soundtrack claims.

**Apple · [Don’t Blink analysis](https://partners.motionographer.com/2016/09/14/4-ways-dont-blink-is-a-masterclass-of-type-and-rhythm/).** Short words make quick typography readable. A sudden quiet, spacious AirPods image carries weight because of the speed around it. Use that contrast selectively. A viewer can absorb “Spaces” quickly. A permission preview requires enough stillness to read the recipient and decision.

**Apple · [Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/).** A gesture feels connected to the next state when the moving object inherits its speed and direction. In a filmed interaction, keep the tab attached to the pointer during the drag, then let it settle as the surrounding rows make room. A pause at the release point breaks that relationship.

**[Michal Stencel’s independent Linear concept](https://www.mstencel.com/work/linear).** A vague report becomes three tracked issues in fourteen seconds. That visible change explains the agent’s value. The designer checked typography, spacing and actual product states against Linear. For Axis, compare against [the design guide](../design.md), [tokens](../ui/shared/tokens.css) and current UI. Use the actual Spindle mark and Pip. Keep recipient, permission and result legible even when simplifying peripheral chrome.

## Motion quality criteria for HyperFrames

- Follow one object with your eyes across the transition. Its position, direction and speed should remain continuous unless an intentional impact changes them.
- Give the cursor, camera and content distinct jobs. When the cursor chooses something, keep the target stable. Move the camera with the result. Avoid three competing focal points.
- Let the transition carry the outgoing interface away. Keep it visible until the handoff begins. Reuse a primary movement and reserve accents for a change in meaning.
- Inspect a silent playback at normal speed for comprehension, then step through the joins for duplicate cursors, clipped text, scale jumps and blank frames. Test at 60 fps and check that repeated renders land on the same frames. A higher frame rate alone cannot repair a discontinuity.

## GitHub skills reviewed

The installed [HeyGen HyperFrames suite](https://github.com/heygen-com/hyperframes) covers HTML composition, GSAP timelines, transitions, preview and rendering. Keep it as the production tool. No additional installation is required for this phase.

| Candidate | Assessment |
|---|---|
| [reference-to-motion](https://github.com/charlie947/motion-graphics-skills/tree/d99fc1b353532f2384d93a1441337d4d41384a3b/skills/reference-to-motion) | Best addition for separating movement from another brand’s styling when reference frames are available. Its prompt format is Claude-oriented. |
| [launch-video](https://github.com/charlie947/motion-graphics-skills/tree/d99fc1b353532f2384d93a1441337d4d41384a3b/skills/launch-video) | Good editorial check for the requested runtime, proof and call to action. Keep the real UI and avoid a rigid template. Both shortlisted folders contain only SKILL.md at the linked revision. The pack documents Codex setup. |
| [Product Launch Motion](https://github.com/ouerf-man/product-launch-motion-skill) | Useful HTML, GSAP and HyperFrames examples. Claude-specific capture workflow and third-party asset requirements limit direct reuse. |
| [Launch Video Kit](https://github.com/timscheuerai/launch-video-kit) | Codex-compatible, strongest when a marketing website supplies the identity. Axis already supplies better evidence in the desktop UI. |
| [Brand Motion Design](https://github.com/ouerf-man/brand-motion-design-skill) | Useful for brand consistency checks. Its social reel timing conventions would compete with readable browser interactions. |

The first two are candidates for installation in the next phase. No third-party skills were installed or executed. No script, shot list, timeline or render was created.
