# Neon district: plan and budgets

Unreal Engine 5 on a Mac mini M6 (12 CPU cores, 12 GPU cores, 16 GB). Written 29 December 2026.

**The game:** one dense, rainy-night district of about 1 km × 1 km, on foot and in three cars, with traffic, police chases and three short missions.

**The rule:** 1% lows of 75 fps or better at 1080p in a packaged build, under 8 GB of memory. If looks and frame rate conflict, frame rate wins.

**How hard that is:** reviewers get about 55 fps from Cyberpunk 2077 at 1080p on this chip, with a low of 46.6 fps on Medium. We need lows 1.6 times higher. So we copy the mood of games like that, not how they render it: few real shadows, and glow, fog and wet reflections doing the work.

## Frame budget: 13.3 ms

These are design targets, not measurements. The GPU and each CPU thread run side by side, so each has to fit by itself. Planning for 10 ms leaves room for spikes.

| GPU, 1280×720 upscaled to 1080p | ms | Game thread | ms |
|---|---|---|---|
| Buildings, cars, people | 2.6 | Traffic and pedestrians | 2.0 |
| Lighting | 1.6 | Vehicles and physics | 1.4 |
| Wet-road reflections, ambient occlusion | 1.4 | World streaming | 1.0 |
| Upscaling | 1.3 | Engine overhead | 1.0 |
| Shadows: the moon and 2 local lights | 1.2 | Animation | 0.8 |
| Fog, rain, glass | 1.2 | Player, camera, police, missions | 0.8 |
| Bloom, tonemapping, UI | 0.7 | UI and audio | 0.5 |
| **Planned** | **10.0** | **Planned** | **7.5** |
| Reserve for spikes | 3.3 | Reserve for spikes | 5.8 |

The render thread gets 8 ms.

## Memory budget: 8 GB

| Textures | Engine, gameplay | Meshes | Render targets, shadows | Shaders, Metal | Physics, navigation | Audio, animation | **Planned** | Reserve |
|---|---|---|---|---|---|---|---|---|
| 1.8 | 1.4 | 0.9 | 0.7 | 0.6 | 0.4 | 0.4 | **6.2** | 1.8 |

## Tests that decide the look (Stage 2)

Each option runs the same benchmark route three times, and the middle 1% low counts. I expect the cheap column to win. The numbers decide.

| | Cheap | Expensive | What we know so far |
|---|---|---|---|
| Geometry and shadows | Normal LODs, cascaded shadow maps | Nanite, Virtual Shadow Maps | Epic still marks both as beta on Mac |
| Indirect light | Reflection captures, SSR | Software Lumen | Supported on Mac |
| Upscaling from 60, 67 and 70% | TAAU | TSR | No published Mac timings found |
| MetalFX | Off | Community plugin | Its author calls it experimental |

## How we measure

- The overlay and logger are our own C++, so they work in every packaged build. Apple's Metal HUD is the cross-check.
- VSync and Low Power Mode off, same route, three runs, no generated frames.
- **1% low** means the average of the slowest 1% of frames, the stricter of the two common definitions.
- Stages follow the brief. Each one ends with a packaged build, the benchmark log, screenshots and a commit. No stage starts while 1% lows are under 75 fps.

## Risks, worst first

1. **Packaging on macOS 27.** Epic recommends macOS 15 and Xcode 26.1.1. New M6 Macs were due to ship with macOS 27, where Xcode 26 reportedly won't open. Unreal 5.8.3 and older reportedly fail to package with Xcode 27. Epic marked that bug fixed for 5.8.4. Nothing I found confirms 5.9.0 either way.
2. **Test builds need an engine compiled from source.** The launcher engine can't make them. Builders report 200 to 330 GB for a source engine. The alternative is to measure in Shipping, which is Test without the profiling tools.
3. **A memory leak in packaged Mac builds.** Still reported on 5.8.4, with no official fix found. One report measured 1 to 2 MB per second, or 1.8 to 3.5 GB in half an hour. Stage 1 therefore includes a 30-minute soak test. Fixing it ourselves would need the source engine.
4. **16 GB is Epic's minimum for development.** They recommend 32. Compile and shader jobs are capped at 6.
5. **Shader stutter.** I found no clear statement from Epic that PSO precaching works on Metal. If it doesn't, we ship a cache recorded on the benchmark route.

## Stage 0

Run both on the Mac, from `game/stage0`:

- `bash check.sh` compares the Mac with Epic's requirements. It installs and changes nothing.
- `bash prove.sh` creates an empty C++ project, compiles it, packages it, launches the app and checks that it renders 300 frames.

**Status:** both scripts were tested against a simulated Mac on Linux. Neither has run on a real Mac or with a real Unreal Engine yet.

## Sources

Read through web search on 29 December 2026.

- Epic: [macOS requirements](https://dev.epicgames.com/documentation/unreal-engine/macos-development-requirements-for-unreal-engine?lang=en-US), [5.9 release notes](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes?lang=en-US), [5.8.4 hotfix](https://forums.unrealengine.com/t/5-8-4-hotfix-released/2842775), [build configurations](https://dev.epicgames.com/documentation/unreal-engine/build-configurations-reference-for-unreal-engine), [Test builds on launcher engines](https://issues.unrealengine.com/issue/UE-145482), [PSO precaching](https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine)
- Apple: [Mac mini M6 specs](https://support.apple.com/en-us/128108), [Metal HUD](https://developer.apple.com/documentation/xcode/monitoring-your-metal-apps-graphics-performance)
- Reports from users and press: [Xcode 27 packaging bug](https://forums.unrealengine.com/t/ue5-8-unable-to-build-game-on-macos-27/2746676), [macOS 27 on new Macs](https://macrumors.com/2026/08/27/new-macs-to-ship-with-macos-golden-gate/), [Xcode 26 on macOS 27](https://github.com/Maipac/Mac-native-shooter/pull/3), [leak on 5.8.4](https://kynris.com/news/mac-unreal-metal-memory-leak-report-gains-another-independent-reproduction), [leak rate](https://developer.apple.com/forums/thread/812368), [MetalFX plugin](https://github.com/LocketGoma/MetalFX), source build size ([guide](https://medium.com/engineworks/building-unreal-engine-5-from-source-on-macos-with-cursor-and-ushell-82c00ef80bcf), [user reports](https://forums.unrealengine.com/t/ue5-for-m1-apple-silicon/259580))
- Cyberpunk 2077 on the M6: [Engadget](https://www.engadget.com/2263471/apple-mac-mini-m6-review/), [Tom's Guide](https://www.tomsguide.com/computing/apple-desktops/mac-mini-m6-review), [nyaa.sh](https://nyaa.sh/reviews/mac-mini-m6-gaming)
