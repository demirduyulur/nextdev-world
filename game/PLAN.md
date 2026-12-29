# Neon district: plan and budgets

Unreal Engine 5 on a Mac mini M6 (12 CPU cores, 12 GPU cores, 16 GB). Written 29 December 2026.

**The game:** one dense, rainy-night district of about 1 km × 1 km, on foot and in three cars, with traffic, police chases and three short missions.

**The rule:** a packaged Shipping build under 8 GB of memory that holds these frame rates. If looks and frame rate conflict, frame rate wins.

| Mode in the settings menu | Rendered at | 1% lows | Average |
|---|---|---|---|
| **1080p** (default) | 1280×720, upscaled | 75 fps or better | 90 fps or better |
| **4K** | about 1680×945, upscaled | 40 fps or better | 50 fps or better, capped at 60 |

Native 4K isn't realistic on this GPU. By the budget below it would run at about 17 fps.

**How hard that is:** reviewers get about 55 fps from Cyberpunk 2077 at 1080p on this chip, with a low of 46.6 fps on Medium. We need lows 1.6 times higher in the 1080p mode. So we copy the mood of games like that, not how they render it: few real shadows, and glow, fog and wet reflections doing the work.

## Frame budget: 13.3 ms at 1080p, 25 ms at 4K

These are design targets, not measurements. The GPU and each CPU thread run side by side, so each has to fit by itself. Planning below the limit leaves room for spikes.

| GPU | 1080p, ms | 4K, ms | Game thread, both modes | ms |
|---|---|---|---|---|
| Buildings, cars, people | 2.6 | 3.5 | Traffic and pedestrians | 2.0 |
| Lighting | 1.6 | 2.8 | Vehicles and physics | 1.4 |
| Wet-road reflections, ambient occlusion | 1.4 | 2.4 | World streaming | 1.0 |
| Upscaling | 1.3 | 5.2 | Engine overhead | 1.0 |
| Shadows: the moon and 2 local lights | 1.2 | 1.2 | Animation | 0.8 |
| Fog, rain, glass | 1.2 | 2.1 | Player, camera, police, missions | 0.8 |
| Bloom, tonemapping, UI | 0.7 | 2.8 | UI and audio | 0.5 |
| **Planned** | **10.0** | **20.0** | **Planned** | **7.5** |
| Reserve for spikes | 3.3 | 5.0 | Reserve for spikes at 1080p | 5.8 |

The render thread gets 8 ms. In the 4K mode, upscaling costs more than anything else, so the upscaler test below matters most there.

## Memory budget: 8 GB

| Textures | Engine, gameplay | Meshes | Render targets, shadows | Shaders, Metal | Physics, navigation | Audio, animation | **Planned** | Reserve |
|---|---|---|---|---|---|---|---|---|
| 1.8 | 1.4 | 0.9 | 0.7 | 0.6 | 0.4 | 0.4 | **6.2** | 1.8 |

The 4K mode needs about 0.5 GB more for render targets: 6.7 planned, 1.3 in reserve.

## Tests that decide the look (Stage 2)

Each option runs the same benchmark route three times, and the middle 1% low counts. I expect the cheap column to win. The numbers decide.

| | Cheap | Expensive | What we know so far |
|---|---|---|---|
| Geometry and shadows | Normal LODs, cascaded shadow maps | Nanite, Virtual Shadow Maps | Epic still marks both as beta on Mac |
| Indirect light | Reflection captures, SSR | Software Lumen | Supported on Mac |
| Upscaling: 60, 67, 70% at 1080p; 40, 44, 50% at 4K | TAAU | TSR | No published Mac timings found |
| MetalFX | Off | Community plugin | Its author calls it experimental |

## How we measure

- We measure **Shipping** builds, the same build you play. The launcher version of Unreal can't make Test builds.
- Shipping has no console, no setting overrides from the command line and no Unreal Insights. So the overlay, the logger and the benchmark's settings are our own C++, with Apple's Metal HUD as the cross-check. We hunt for bottlenecks in a Development build, then confirm every fix in Shipping.
- Both modes, same route, three runs each. VSync and Low Power Mode off, no 60 fps cap, no generated frames.
- **1% low** means the average of the slowest 1% of frames, the stricter of the two common definitions.
- Stages follow the brief. Each one ends with a packaged build, the benchmark log, screenshots and a commit. No stage starts while 1% lows are under 75 fps at 1080p or 40 fps at 4K.

## Risks, worst first

1. **Packaging on macOS 27.** Epic recommends macOS 15 and Xcode 26.1.1. New M6 Macs were due to ship with macOS 27, where Xcode 26 reportedly won't open. Unreal 5.8.3 and older reportedly fail to package with Xcode 27. Epic marked that bug fixed for 5.8.4. Nothing I found confirms 5.9.0 either way.
2. **A memory leak in packaged Mac builds.** Still reported on 5.8.4, with no official fix found. One report measured 1 to 2 MB per second, or 1.8 to 3.5 GB in half an hour. Stage 1 therefore includes a 30-minute soak test. Fixing it ourselves would need an engine compiled from source, which reportedly takes 200 to 330 GB.
3. **16 GB is Epic's minimum for development.** They recommend 32. Compile and shader jobs are capped at 6.
4. **Shader stutter.** I found no clear statement from Epic that PSO precaching works on Metal. If it doesn't, we ship a cache recorded on the benchmark route.
5. **Uneven motion in the 4K mode.** On a fixed 60 Hz screen, anything between 40 and 60 fps looks slightly uneven. A screen with variable refresh rate avoids that.
6. **GitHub's free LFS space is 10 GB.** Only assets the game uses go into Git, not whole downloaded packs.

## Stage 0

Run both on the Mac, from the `stage0` folder:

- `bash check.sh` compares the Mac with Epic's requirements. It installs and changes nothing.
- `bash prove.sh` creates an empty C++ project and compiles it. Then it packages a Development and a Shipping app, launches each and checks that it renders 300 frames.

**Status:** both scripts were tested against a simulated Mac on Linux. Neither has run on a real Mac or with a real Unreal Engine yet.

## Sources

Read through web search on 29 December 2026.

- Epic: [macOS requirements](https://dev.epicgames.com/documentation/unreal-engine/macos-development-requirements-for-unreal-engine?lang=en-US), [5.9 release notes](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes?lang=en-US), [5.8.4 hotfix](https://forums.unrealengine.com/t/5-8-4-hotfix-released/2842775), [build configurations](https://dev.epicgames.com/documentation/unreal-engine/build-configurations-reference-for-unreal-engine), [Test builds on launcher engines](https://issues.unrealengine.com/issue/UE-145482), [Insights in Shipping](https://dev.epicgames.com/community/learning/knowledge-base/WjEy/unreal-engine-profiling-on-device-with-unreal-insights), [PSO precaching](https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine)
- Apple: [Mac mini M6 specs](https://support.apple.com/en-us/128108), [Metal HUD](https://developer.apple.com/documentation/xcode/monitoring-your-metal-apps-graphics-performance)
- GitHub: [LFS limits](https://docs.github.com/billing/managing-billing-for-git-large-file-storage/about-billing-for-git-large-file-storage)
- Reports from users and press: [setting overrides in Shipping](https://forums.unrealengine.com/t/configuration-flags-ue-5-5-4/2587610), [Xcode 27 packaging bug](https://forums.unrealengine.com/t/ue5-8-unable-to-build-game-on-macos-27/2746676), [macOS 27 on new Macs](https://macrumors.com/2026/08/27/new-macs-to-ship-with-macos-golden-gate/), [Xcode 26 on macOS 27](https://github.com/Maipac/Mac-native-shooter/pull/3), [leak on 5.8.4](https://kynris.com/news/mac-unreal-metal-memory-leak-report-gains-another-independent-reproduction), [leak rate](https://developer.apple.com/forums/thread/812368), [MetalFX plugin](https://github.com/LocketGoma/MetalFX), source build size ([guide](https://medium.com/engineworks/building-unreal-engine-5-from-source-on-macos-with-cursor-and-ushell-82c00ef80bcf), [user reports](https://forums.unrealengine.com/t/ue5-for-m1-apple-silicon/259580))
- Cyberpunk 2077 on the M6: [Engadget](https://www.engadget.com/2263471/apple-mac-mini-m6-review/), [Tom's Guide](https://www.tomsguide.com/computing/apple-desktops/mac-mini-m6-review), [nyaa.sh](https://nyaa.sh/reviews/mac-mini-m6-gaming)
