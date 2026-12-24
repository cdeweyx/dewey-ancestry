# Lane E: how to build the feeling

Checked 2026-12-24. Question: which techniques give real depth, travel and light in a browser on a phone, a laptop and a TV, with a kit one person can build?

**How to read the marks**
- **[V]** I opened the source, or ran the test, in this session.
- **[S]** A search result or a secondary source says so. I didn't open the primary page.
- **[I]** My inference from verified facts.
- **[U]** Not verified. Test it before relying on it.

**No phone or TV was in the room.** Phone numbers are either from a named source or from my "slowed Mac" test: an M4 Pro, headless Chrome, 390 x 844 at 3x, with the processor slowed 6 times. That test says something about script cost. It says nothing about a phone's graphics chip, heat or memory.

## The short answer

- **Engine:** three.js on its WebGL renderer.
- **Map:** MapLibre with a scanned old map laid over Mapterhorn terrain, all packed as local files. I built this and it works offline.
- **Depth:** Depth Anything 3 Mono Large, run on the Mac, shown as a gently moving relief. The camera moves about 4% of its distance from the picture. By 12%, faces smear.
- **Sound:** plain Web Audio, one room recording per era, real relatives' voices with no effects on them.
- **Packaging:** a static folder served from the Mac, plus a baked single-file version for a USB stick.
- **Bake first:** anything that looks like film (fog, water, smoke, a long camera move) becomes a short video. Live 3D is for the things a hand moves.

## Cost and limits at a glance

| Technique | Licence | Runs on this Mac | Cost on a phone | What breaks | Fallback |
|---|---|---|---|---|---|
| Relief from one photo | Depth Anything 3 Mono: Apache 2.0 | Yes, 0.8 s a photo [V] | 310 KB a photo; 2.2 ms a frame of work on the slowed Mac [V] | Faces past about 4% camera travel | Flat photo with a slow push-in |
| Single photo to splat | SHARP: research only. InfiniSplat: free for personal use | SHARP yes. InfiniSplat [U] | About 1.06M splats: 38.5 ms a frame on an iPhone 15 Pro Max, 105 ms on a Snapdragon 865 [V] | More than about half a metre of travel | Relief |
| Real object or house as splat | Spark and PlayCanvas: MIT | Yes | Same numbers as above; Spark alone is 1.0 MB of script [V] | Thin, shiny, badly lit things | Turntable video |
| Old map on terrain | MapLibre: BSD-3. US terrain and old USGS maps: public domain | Yes | 6.7 ms median, 9.3 ms worst-5% script per frame on the slowed Mac [V]; graphics cost [U] | Old surveys don't line up with real valleys everywhere | Baked fly-over video |
| Photo restoration | Varies, see section 4 | Yes | Zero, it's baked | Generated faces | Original scan |
| Dust, grain, paper | three.js: MIT | Yes | One developer reports 2,000 particles at 60 fps on an iPhone 11 [V source, not measured by me] | Fog and water shaders pay per pixel | Looping video, or a still texture |
| Travel between generations | Browser built-ins | Yes | Near zero for page transitions [I] | Motion sickness, getting lost | Cross-fade |
| Sound | Web Audio is built in | Yes | 3 s stereo reverb plus 4 placed sounds used about 5% of one M4 Pro core [V]; phone [U] | Silent switch, autoplay rules | Plain audio file |
| Baked video | H.264 and H.265 | Yes | 1.1 MB for 4 s at 1080p; 8.9 MB if every frame is seekable [V] | Seeking stutters without the right encode | Play it, don't scrub it |

## 1. Depth from one photo

### What's current

| Model | Date | Licence | On a Mac | Verdict |
|---|---|---|---|---|
| [Depth Anything 3](https://github.com/ByteDance-Seed/Depth-Anything-3) | Nov 2025, repo active in 2026 | Mixed. [Mono Large, Metric Large, Base and Small are Apache 2.0](https://github.com/ByteDance-Seed/Depth-Anything-3#-model-cards); Large and Giant are non-commercial [V] | Yes, tested | **Pick Mono Large** |
| [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) | 2024 | [Small is Apache 2.0](https://github.com/DepthAnything/Depth-Anything-V2#license); larger ones non-commercial [V] | Yes, tested; Apple ships a [Core ML version](https://huggingface.co/apple/coreml-depth-anything-v2-small) | Fast fallback |
| [Depth Pro 2](https://machinelearning.apple.com/research/depth-pro-2-monocular) | Nov 2026, the newest | Weights are [research use only](https://huggingface.co/apple/DepthPro2-L) [V] | Unofficial ports exist [U] | A family site isn't research. Skip |
| [Depth Pro](https://github.com/apple/ml-depth-pro) | 2024 | Apple's own licence for the code [V]; weights not re-read [U] | Not tested | Skip |
| [MoGe-3](https://microsoft.github.io/MoGe-3/) | Aug 2026 | Code MIT, [weights non-commercial share-alike](https://github.com/microsoft/MoGe#%EF%B8%8F-license) [V] | [macOS not supported](https://github.com/microsoft/MoGe) [V] | Dead end here. MoGe-2 weights are the same licence, 1.3 GB |
| [Marigold](https://marigoldcomputervision.github.io/) | v1.1 | Code Apache 2.0, [weights OpenRAIL++](https://huggingface.co/prs-eth/marigold-depth-v1-1) [V] | Heavy: its main weights file alone is 3.5 GB [V] | Too slow and big for the gain [I] |
| [SHARP](https://apple-aiml-research.github.io/ml-sharp/) | Dec 2025 | [Research purposes only](https://github.com/apple/ml-sharp/blob/main/LICENSE_MODEL) [V] | Yes for making the splat; [video rendering needs an NVIDIA card](https://github.com/apple/ml-sharp#rendering-trajectories-cuda-gpu-only) [V] | Best near-view quality, wrong licence |
| [InfiniSplat](https://github.com/zju3dv/InfiniSplat) | Aug 2026 | [Free for personal use without registering](https://github.com/zju3dv/InfiniSplat/blob/main/LICENSE) [V] | [U], the readme doesn't mention Mac | The splat route worth a spike |

Live demos opened: Depth Anything 3, Depth Pro 2, MoGe-3, Marigold, SHARP, CodeFormer. The hosted demos upload your picture. **Never put a family photo in one.**

### What I tested

Two Library of Congress photos marked "No known restrictions on publication": [a couple and granddaughter on a porch, 1890](https://www.loc.gov/item/2020634828/) and [a Nebraska family with sheep, 1886](https://www.loc.gov/item/2005693386/). Both are 1024 px wide. [V] for everything here.

- **Speed:** V2 Small took 0.05 to 0.08 s. Mono Large took 0.8 s at 1008 px and used 4.5 GB of memory.
- **The group in the open worked.** Every person in the 1886 photo came out as a clean shape, and so did the windmill.
- **The group on the porch didn't.** Only the girl in the doorway stands out. The man and the woman sank into the wall behind them.
- **Damage becomes an object.** V2 Small turned the crease in the 1890 print into a pole standing in the sky. Mono Large ignored it.
- **The card mount becomes scenery.** Both models gave the border its own depth. Crop to the image first.
- **Install trap:** the Depth Anything 3 code calls a function that PyTorch 2.16 removed. Pin an older PyTorch, or replace that call with a do-nothing stand-in as I did.

### How far the camera can go

I pushed the 1886 family sideways in three.js. Travel is a share of the camera's distance to the picture.

| Sideways travel | What you see |
|---|---|
| 4% | Holds. Slight softness on the trailing edge of a coat |
| 12% | Faces smear into the sheep behind them |
| 28% | Everyone is smeared, and the picture's edge shows |

- **Hidden area is small, but it's in the worst place.** At a shift of 4% of the image width, only 0.2 to 0.6% of the frame is newly exposed. It's all along people's outlines.
- **My rule:** 4% for people, up to about 10% for a landscape or a house with nobody close. The second figure is a judgement from the porch photo.
- **SHARP's own limit** is similar in spirit: the target range is ["around half a meter"](https://arxiv.org/html/2512.10685), and it isn't meant for ["walking around"](https://arxiv.org/html/2512.10685) in the photo [V].
- **InfiniSplat goes further but invents more.** Its authors say unseen areas can come out as ["stretched structures, or hallucinated appearance"](https://arxiv.org/html/2608.02437) [V].

### Which method

- **Simple relief (pick).** One photo, one 44 KB depth picture, a bent sheet. It never invents a pixel. It stretches the ones it has.
- **Cut-out layers with painted-in backgrounds.** Allows more travel. It's the [2020 layered-depth idea](https://arxiv.org/abs/2004.04727) [S]. The painted parts are invented, so use it only for a hero scene, limit it to walls, grass and sky, and label it. [LaMa](https://github.com/advimman/lama) (Apache 2.0) can do the fill locally [U on this Mac].
- **Splat.** Best with hair and leaves, about 1.18 million splats a photo. Raw, that works out near 66 MB, or about 6 to 7 MB compressed. That's about 20 times the download of a relief [I].

### What breaks on old photos

- **Soft focus and hair:** edges smear first. Blur the depth picture slightly and keep travel small.
- **Scratches and creases:** fix them before estimating depth, or they stand up.
- **Studio backdrops:** a painted garden is flat, and the model may give it depth [I]. That's a falsehood about the room. Check each one by eye.
- **Reflections, night skies and close-ups:** [SHARP's authors list all three](https://arxiv.org/html/2512.10685) as failures caused by the depth step [V].

## 2. Splats and photogrammetry

- **[Spark](https://sparkjs.dev/examples/)** (MIT, v2.4.0, Oct 2026) sits on three.js and WebGL2. Its own advice is [1 to 3 million splats on iPhone, 1 to 2 million on Android](https://sparkjs.dev/docs/performance/) [V]. It streams detail with [a cap of 500,000 to 2.5 million splats a frame](https://worldlabs.ai/blog/spark-2.0) [V].
- **[PlayCanvas](https://github.com/playcanvas/engine)** (MIT, v2.25.0) with [SuperSplat](https://superspl.at/) is the best free editor for cleaning a scan. Using its engine too means a second engine, so use only the editor.
- **three.js itself** now has a [splat example](https://threejs.org/examples/webgpu_gaussian_splat.html) on its newer renderer [V, opened]. It also got its own [splat loader in r186](https://github.com/mrdoob/three.js/releases/tag/r186), so one object doesn't need Spark.
- **Measured on phones:** a 1.06M-splat scene took [38.5 ms a frame on an iPhone 15 Pro Max, 33.6 ms on a Snapdragon 8 Gen 3 and 105 ms on a Snapdragon 865](https://arxiv.org/html/2602.03207v1) [V]. That's the paper's own WebGPU renderer, the fastest in its test, and it's about 26, 30 and 10 frames a second. Aim for 300,000 splats or fewer for a family object [I].
- **File size:** the [SPZ format is about 10 times smaller](https://github.com/nianticlabs/spz) than the raw file [V]. Spark puts [10 million splats at 200 to 250 MB](https://worldlabs.ai/blog/spark-2.0) in its own streaming format with full colour data [V].
- **Live weight:** Spark's Coit Tower streaming demo pulled more than 180 MB in about ten seconds on my Mac [V, by response headers, may overcount]. Never stream like that over a phone plan.

**Capture without uploading**
- [Scaniverse](https://apps.apple.com/us/app/scaniverse-3d-scanner/id1541433223): the listing still promises unlimited on-device splats and SPZ export, and now also sells cloud processing [V]. Pick the on-device mode.
- [Scantic](https://www.cgchannel.com/2026/08/scantic-trains-gaussian-splats-entirely-on-your-phone/): trains on the phone; full-quality export costs EUR 4.99 a scan [V].
- [Brush](https://github.com/ArthurBrussee/brush) (Apache 2.0): trains on a Mac [V, readme; web demo opened, not trained].

**Use it for** one real thing you can hold: a watch, a Bible, a tool. A house works if someone can still walk round it. **What breaks:** glass, polished metal, thin chains, moving light. **Fallback:** a 4-second turntable video.

## 3. Old maps in 3D

### What I built

A 1909 and an 1897 USGS map of Yosemite on real terrain, tilted, with a slider that ages one into the other. It ran in Chrome and in Playwright's WebKit build, with every file local [V].

- **Files:** terrain for about 0.6 by 0.6 degrees was 15 MB. Each map was 1.7 to 1.8 MB as a 2048 px WebP.
- **How:** crop the map to its printed border, give MapLibre the four corner coordinates, turn on terrain, fade between two layers. It took no mapping software.
- **Script cost on the slowed Mac:** 6.7 ms median with terrain, 3.0 ms flat.
- **What it looks like:** the drawn contour lines fall into the real valley, and the printed place names lie across the hills. It's the strongest effect I saw in this lane.

### Parts

- **[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/examples/3d-terrain/)** 6.23.1, BSD-3, 266 KB compressed [V].
- **[Mapterhorn](https://mapterhorn.com/data-access/)** terrain. It's what MapLibre's own example now uses. The [pmtiles tool cuts out an area](https://mapterhorn.com/data-access/) and reports its size first [V]. My dry runs: 161 MB for the whole lower 48 at zoom 0 to 8, and 335 MB for a state-sized box (about 6 by 2.5 degrees) at zoom 0 to 12.
- **Terrain licence:** the US sources are [listed as public domain](https://download.mapterhorn.com/attribution.json). The rest of the world is mostly Copernicus, which needs a credit line [V].
- **[AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)** (the old Mapzen set) still answers, with a [long list of required credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) [V]. Mapterhorn is newer and easier to pack.
- **[deck.gl terrain](https://deck.gl/examples/terrain-layer)** (MIT) works and now also reads Mapterhorn [V, opened]. It's a second stack for no gain here.
- **three.js for the map:** possible, but you'd rebuild tiles, labels and coordinates by hand. Don't.

### Map sources

| Source | Terms | Notes |
|---|---|---|
| [USGS historical topo](https://ngmdb.usgs.gov/topoview/) | [Public domain](https://www.usgs.gov/faqs/are-usgs-topographic-maps-copyrighted) [V] | 1884 to 2006. A free query returns corner coordinates and a PDF of about 9 to 35 MB. TopoView has its own 2D/3D switch |
| [David Rumsey](https://www.davidrumsey.com/about) | [Non-commercial use allowed with credit](https://www.davidrumsey.com/about) [V]; Stanford records say CC BY-NC-SA 3.0 [S] | 150,000+ maps and images. Best for 1700s and 1800s |
| [OldInsuranceMaps](https://oldinsurancemaps.net/) | Its Sanborn layers are "in the Public Domain" [V] | 1,463 Sanborn atlases in 471 cities already placed on the map, house by house |
| [Allmaps](https://viewer.allmaps.org/) | Packages MIT, [placement data CC0](https://github.com/allmaps/allmaps) [V] | For placing a map nobody has placed yet |

- **Allmaps trap:** its MapLibre layer [doesn't support tilt](https://docs.allmaps.org/packages/maplibre) [V]. The way round is its tile service, which returns ordinary map tiles (one test tile came back fine). Save those, or cut your own, into the offline pack. I haven't tried them on terrain [U].
- **Honesty limit:** old maps before about 1880 weren't surveyed to modern accuracy, so stretching one over real hills makes it look more exact than it was [I]. Show the flat sheet first, then lift it.
- **Dead demo:** [Roy's Highlands map](https://mapsmania.github.io/flightsim/vintage.html), the best-known 2026 example, shows a blank page today. It loads "the latest MapLibre" from the web, and version 6 removed that file [V]. **Pin every version and keep a local copy.**
- **Fallback:** a baked fly-over video for TV and old phones, or the flat scan.

## 4. Restoring photos

**Honest: changes what's faded, not what's there.** Tone, contrast, colour cast, dust, small scratches on plain areas. The sibling project already works this way: only colour, contrast and dust change, and the original is one tap away.

**Invented: draws something new.**
- **[CodeFormer](https://shangchenzhou.com/projects/CodeFormer/)** predicts faces from [a learned set of face parts](https://arxiv.org/html/2206.11253) [V]. Its own paper describes a dial between looking good and staying true. [Non-commercial licence](https://github.com/sczhou/CodeFormer/blob/master/LICENSE) [V].
- **[GFPGAN](https://github.com/TencentARC/GFPGAN)** is Apache 2.0 with exceptions for some parts, and its last release was 2022 [V]. CodeFormer's paper says it [eases identity problems but adds notable artifacts](https://arxiv.org/html/2206.11253) [V].
- **A sharper face is a different face.** For a family looking for a likeness, that's the one thing you can't get wrong. Don't use either.

**Colour**
- [DDColor](https://github.com/piddnad/DDColor) is Apache 2.0 and 912 MB [V]. I didn't run it. Its Hugging Face demo link is gone; the live ones upload your photo.
- These models guess. One researcher found an earlier model [hedged toward beige and lightened a woman's skin](https://hyperallergic.com/639395/the-limits-of-colorization-of-historical-images-by-ai/) [S, the article is paywalled].
- **Position:** no colourised portraits. Use the real tones of each process (silver, sepia, cyan) as the era's colour. If one coloured scene ever earns its place, label it "colour is a guess" and keep the original beside it.

**Moving faces (Deep Nostalgia type)**
- [LivePortrait](https://liveportrait.github.io/) is MIT, but the [face finder inside it is research-only](https://github.com/KlingAIResearch/LivePortrait/blob/main/LICENSE) [V]. So it can be done locally. That isn't the question.
- MyHeritage itself says some find it magical and [others find it creepy](https://uk.finance.yahoo.com/news/deep-nostalgia-creepy-uses-ai-130130073.html) [S], and it [left speech out to prevent abuse](https://www.pressreader.com/canada/national-post-latest-edition/20210302/281517933852372) [S].
- **Position: never.** It gives a real person movements they never made, and nobody can agree on their behalf.
- **Instead:** move the light, the dust and the camera. Keep the person still.

**Local damage repair:** I found no mature open tool that only removes dust [S]. [Bringing Old Photos Back to Life](https://github.com/microsoft/Bringing-Old-Photos-Back-to-Life) is MIT but archived [V]. Use hand-marked masks and a simple fill.

## 5. Light, dust, paper, water, smoke

### WebGPU, December 2026

- **iPhone:** [on since Safari 26.0](https://caniuse.com/webgpu), and Safari is now at 27.3. **Android:** on in Chrome and Samsung Internet [V]. Chrome's Android support has [hardware conditions](https://web.dev/blog/webgpu-supported-major-browsers) [S].
- **Firefox:** on for Windows (141) and Apple Silicon (145 to 147), and off on Linux, Intel Macs and Android, by [MDN's data](12-the-bar-today.md). caniuse still lists it as off. The renderer pick doesn't change.
- **It was rough on Apple.** A shipping game engine had to [turn it off on all Apple devices](https://bugs.webkit.org/show_bug.cgi?id=301627) in January 2026 because the picture flickered. The fix landed in Safari 26.4 in March [V].
- **TVs:** 2026 Samsung sets run [Chromium 130](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html) and 2026 LG sets [Chromium 132](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine). A 2022 Samsung is on 85, a 2022 LG on 87 [V]. Samsung's table lists WebGL and I found no mention of WebGPU. Treat TV browsers as WebGL at best, and slow [I].

### Which renderer

- three.js has a new renderer that [uses WebGPU and drops to WebGL 2 by itself](https://threejs.org/docs/pages/WebGPURenderer.html) [V].
- It's heavier: a minimal scene is 233 KB compressed against 137 KB for the classic one [V, my build].
- **Pick the classic WebGL renderer.** Nothing in this kit needs WebGPU. Spark's guide is written for the classic renderer too. One path across phone, laptop and TV is worth more than a million particles.

### Recipes

| Effect | Cheap way | Demo opened |
|---|---|---|
| Dust in a sunbeam | 500 to 2,000 soft points, additive | [Snow, 100,000 particles](https://threejs.org/examples/webgpu_compute_particles_snow.html) |
| Volumetric light | One gradient plane, with dust only inside it | [Fog with scattering](https://threejs.org/examples/webgpu_custom_fog_scattering.html) |
| Paper and grain | Scanned paper multiplied over, one small grain texture shifted each frame | My own tests used the photo's own grain |
| Water, smoke | Baked loop from Blender | [Ocean](https://threejs.org/examples/webgpu_ocean.html) |

- All demos ran at the 60 fps cap on the M4 Pro. That says nothing about a phone.
- My slowed-Mac test went from 2,000 to 200,000 particles with no real change in script time. **The limit on a phone is how many pixels they cover, which I couldn't measure.**
- **Biggest lever on a phone is sharpness.** Going from 1x to 3x is [nine times the pixels](https://discourse.threejs.org/t/adaptive-pixel-ratio-on-phones-step-up-only-what-the-device-sustains/96534). That author starts at 1x and steps to 1.5x only if the phone keeps up [V]. Copy that.

## 6. Moving between generations

**The move:** go into a picture. The photo on the wall fills the screen, gains depth, and you're in that year. Going back always retraces the same path.

- **Portal inside a picture:** a standard trick, [demo opened](https://threejs.org/examples/webgpu_portal.html). Hide the swap at the moment the photo fills the frame.
- **JPEG XL:** on in Chrome 155+, Safari 17+ and Firefox 158+, and missing in Edge and Samsung Internet ([report 12](12-the-bar-today.md)). Use it for smaller masters, with AVIF or WebP beside it.
- **Page transitions:** the browser can morph a photo from one page to the next. [Works in Chrome 126+, Safari 18.2+ and Firefox 162](https://caniuse.com/cross-document-view-transitions) [V]; [demo opened](https://mdn.github.io/dom-examples/view-transitions/mpa/index.html). If it's missing, the page simply changes. This could carry the whole site on a weak device.
- **Scroll-linked animation in CSS:** [Safari 26+, Chrome 115+, Firefox 159+](https://caniuse.com/mdn-css_properties_animation-timeline_scroll) [V]. No library needed. If you want one, [GSAP](https://gsap.com/standard-license) is free under its own licence and [Lenis](https://github.com/darkroomengineering/lenis) is MIT.
- **Skip smooth-scroll libraries.** They change how the wheel and finger feel, and a TV remote doesn't scroll anyway.

**What keeps people from getting lost**
- The thing under your finger never moves while you zoom. The sibling project found this is what stops people getting lost.
- A small line of generations always on screen, with "you are here".
- One Back step always undoes one step in.

**What keeps people from getting sick**
- **Turning is worse than travelling.** A NASA Ames study found the [threshold was significantly lower for rotation](https://ntrs.nasa.gov/api/citations/20200000787/downloads/20200000787.pdf), and that people vary a lot [V]. It's a headset study, so a screen is milder. A 65-inch TV up close is somewhere between.
- **Speeding up is worse than steady speed.** The inner ear [reacts to changes in motion, not constant velocity](https://developers.meta.com/vr/design/locomotion-comfort-usability/) [V]. Ease in once, hold, ease out.
- **So:** no camera roll, no turning while moving, no head-bob, and never drive a long camera move from scroll alone.
- **Reduced motion:** W3C lists [parallax and scroll-triggered movement as triggers](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), with nausea and migraine as outcomes [V]. When the setting is on, use cross-fades. Put the same switch on the page, since a TV has no such setting to read.
- I found no study of zoom-into-picture websites and motion sickness. The speeds need your own family as testers.

## 7. Sound

- **Nothing plays before a tap.** In Chrome, sound made before a tap [starts suspended](https://developer.chrome.com/blog/autoplay) [V]. Safari has the same habit. Open with one "Begin" button that starts the sound.
- **The iPhone silent switch mutes Web Audio.** Setting the [audio session type to "playback"](https://bugs.webkit.org/show_bug.cgi?id=237322) fixes it on iOS 17 and later [V, from the WebKit engineer's comment; not tried on a phone]. Many relatives keep phones on silent, so this one matters.
- **Rooms:** the browser can place a dry recording in a real room using a recording of that room's echo. [OpenAIR](https://www.openair.hosted.york.ac.uk/) has churches and halls, and [some pages are CC BY 4.0](https://www.openair.hosted.york.ac.uk/?p=722) [S]. Its security certificate expired on 30 September 2026, so browsers block it today [V]. Try later, or clap in your own rooms and record it.
- **Placed sound** works on headphones. On a TV it collapses to left and right [I]. Don't hide meaning in it.
- **Cost:** see the table. Bake the echo into the file for anything that plays the same way every time.
- **Room tone per era:** one quiet loop each (hearth and wind, clock and horse, radio hum, fridge and TV). Cross-fade over 2 to 3 seconds during travel. It carries the change of era even when motion is off. Say in words that we made these sounds.
- **Narration:** a real relative, recorded on a phone in a soft room, no added echo, no cloned voice. Show the words too.
- **Libraries:** none needed. Google's [Resonance Audio](https://github.com/resonance-audio/resonance-audio-web-sdk) is archived [V].
- **Fallback:** an ordinary audio player.

## 8. TV

| Way | What works | What breaks |
|---|---|---|
| **HDMI from the Mac** | Everything. The Mac draws it | A cable, and someone at the laptop |
| **AirPlay mirroring** ([Apple's steps](https://support.apple.com/en-us/102661)) | No cable. The Mac or phone still draws it, the TV shows video | Delay. Guides claim 100 to 200 ms with no method given [S]. Forum users report choppy motion on weak Wi-Fi [S] |
| **Chrome tab to Chromecast** ([Google's steps](https://support.google.com/chromecast/answer/3228332)) | [Sound plays on the TV](https://support.google.com/chromecast/answer/3228332) when you cast the tab, not the screen [V] | macOS 15+ needs a permission first [V]. Current top resolution [U]; sources are from 2014 |
| **The TV's own browser** | Simple pages | Old engines (section 5). Expect no 3D |

- **Pick:** HDMI for the big family evening, AirPlay for everyday. With both, the TV is only a screen, so the site has to suit a big screen and not a TV browser.
- **Delay changes the design.** Dragging feels bad with a lag. Give the TV a "sit back" mode that plays by itself, with only next, back and pause.
- **Text:** Amazon's guide says [at least 28 px on a 1080p screen](https://developer.amazon.com/docs/fire-tv/design-and-user-experience-guidelines), with nothing important in the outer 5% [V]. For grandparents, use 40 px for reading and 32 px as the floor [I].
- **Mirroring a phone held upright** wastes most of the TV. Ask people to turn it.
- **Phone as remote:** the TV page shows a QR code, the phone opens a page with three buttons, and a small server on the Mac passes the taps along [S, common pattern]. Because the tap reaches the Mac directly, only the picture is late. Cheaper still: a clicker, since it sends arrow keys. Build for arrow keys first.

## 9. Bake it or draw it live

| | Bake to video | Draw live |
|---|---|---|
| Use for | Fog, water, smoke, long camera moves, the TV evening | Anything a hand moves: a photo's depth, the map, an object |
| Phone cost | Almost none | Heat and battery |
| Looks | Blender quality everywhere, identical | Differs by device |
| Changes | Re-render | Instant |

**My measurements:** 4 seconds (120 frames) of a real parallax move at 1920 x 1080 [V].

| Format | Size | Scrubs by hand? |
|---|---|---|
| H.265 | 0.47 MB | No |
| H.264, normal | 1.1 MB | No |
| H.264, a full frame every 8 | 3.4 MB | Fairly [U] |
| H.264, every frame full | 8.9 MB | [Yes, every seek is exact](https://www.hontran.dev/blog/scroll-scrubbed-video-stutters-fix) [V source] |
| 120 AVIF stills | 12.3 MB (estimated from 10 frames) | Yes |
| 120 WebP stills | 15.1 MB (same) | Yes |

- **Stills have a hidden cost.** 120 decoded 1080p frames need about 1 GB of memory (arithmetic). A phone tab may be killed. Hold about 20 at once, or use 720p.
- **Rule:** play video, don't scrub it. If a hand must control it, use every-frame-full H.264 at 720p, under 5 seconds.
- **[Blender](https://www.blender.org/about/license/)** is free (GPL) and runs on the Mac. It isn't installed here [V]. Your own renders belong to you [I].

## 10. Where it lives (facts only)

| Option | Price | Lock | Limits |
|---|---|---|---|
| **Local on the Mac** | $0 | The Mac itself | Mac must be awake; reach on home Wi-Fi only if you open it up |
| **[Tailscale](https://tailscale.com/pricing) to the Mac** | [$0 for up to 6 users](https://tailscale.com/pricing) [V] | Each person signs in and installs an app | More than 6 users is $8 a user a month |
| **Cloudflare Pages + Access** | $0 [for under 50 users](https://www.cloudflare.com/plans/zero-trust-services/) [V] | [A code sent to an approved email](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/), good for 10 minutes [V] | [25 MiB a file, 20,000 files](https://developers.cloudflare.com/pages/platform/limits/) [V]. Its docs show Access on previews; covering the live address needs its own rule [U] |
| **Media in Cloudflare R2** | [10 GB free, no download charge](https://developers.cloudflare.com/r2/pricing/). Extra storage rises from $0.015 to [$0.0185 a GB a month in 2027](https://developers.cloudflare.com/r2/pricing/) [V] | Its public bucket has no lock by default [I] | Put it behind the same login |
| **Vercel** | [$20 a month for a password](https://vercel.com/docs/deployment-protection), on top of Pro. None on the free plan [V] | One shared password | |
| **Netlify** | [Passwords are on Pro](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/), [$20 a month](https://www.netlify.com/pricing/) [V]. Free now lists ["Private until you share"](https://www.netlify.com/pricing/); exact terms [U] | Shared password | |
| **[StatiCrypt](https://github.com/robinmoisson/staticrypt)** on any host | $0, MIT [V] | Encrypts the page itself | Encrypts HTML only, so photos must be inside the HTML. Anyone can [guess passwords at speed](https://github.com/robinmoisson/staticrypt#is-it-secure), so use 16+ characters [V] |

**USB stick**
- **A normal web build opened from a stick is a blank page.** Chrome and WebKit both blocked it in my test [V].
- **One self-contained HTML file works.** The same scene with photo, depth and three.js inside opened by double-click in both. It was 838 KB [V].
- So the stick holds one file per scene, plus baked videos beside them as ordinary files. The live map won't fit this way, so it goes on as video.
- iPhones don't run such files reliably from the Files app [U]. The stick is for computers.

## Recommended kit

| Job | Choice | Licence |
|---|---|---|
| **Engine** | three.js r188, classic WebGL renderer, pinned and stored locally | MIT |
| **Map** | MapLibre 6.23 + Mapterhorn cut-out + USGS and Rumsey scans, all PMTiles or WebP | BSD-3, public domain, non-commercial |
| **Depth** | Depth Anything 3 Mono Large on the Mac, relief at 4% travel, original one tap away | Apache 2.0 |
| **Travel** | Zoom into a photo; browser page transitions underneath | Built in |
| **Sound** | Web Audio, one loop per era, relatives' voices | Built in |
| **Baked film** | Blender to H.264 | GPL tool, your output |
| **Packaging** | Static folder from the Mac; single-file scenes plus videos on USB | - |

Add Spark only if a scanned family object earns a place. It's the one optional part.

**Fallback per device**

| Device | Gets | If that fails |
|---|---|---|
| Laptop | Everything | - |
| Recent phone | Relief, map, dust, at 1x to 1.5x sharpness | Video of the map, no dust |
| Old phone | Photos with page transitions, video fly-overs | Plain photos and words |
| TV by HDMI or AirPlay | The laptop version in sit-back mode, 40 px text | One long video |
| TV's own browser | Photos, video, arrow keys | One long video |
| Reduced motion, any device | Cross-fades, sound carries the change | - |

**One long video of the whole walk is the fallback under everything.** It plays on every TV and will still play in 20 years.

## Three bets to test before building

1. **A small move in a photo feels like presence, not a gimmick.**
   - Test: 5 real family photos (close portrait, group, porch, damaged, landscape), relief at 2%, 4% and 8%, opened on a real phone over home Wi-Fi. Ask two relatives which they'd keep.
   - Kill it if: anyone says a face looks wrong at 4%. Then photos stay flat and only light moves.
2. **The map holds up on a mid-range phone.**
   - Test: rebuild my Yosemite page (code kept, see below) for one real place, open it on the oldest phone in the family, and fly for two minutes. Watch frame rate and heat.
   - Kill it if: it stays under 30 frames a second at 1x sharpness. Then every fly-over is baked.
3. **Walking into a picture doesn't confuse or sicken anyone, on the real TV.**
   - Test: three photos chained by zoom, played over AirPlay and HDMI, with an 8-year-old and someone over 70. Ask "where are we now?" after each.
   - Kill it if: anyone feels off, or can't say which year they're in. Then use cross-fades with sound.

## Don't attempt

- **Walking freely inside an old photo.** One picture doesn't hold that information. Whatever you see round the corner is made up.
- **Generated 3D worlds from a family photo** ([World Labs' Martel](https://worldlabs.ai/blog), out this week, and others). They upload the photo and invent the place.
- **Animated, sharpened or colourised faces, and cloned voices.**
- **WebGPU-only effects.** No TV, a shaky year on Safari.
- **Two engines**, or a map built in three.js.
- **Live water, smoke or real volumetric fog on phones.** Bake them.
- **Making the TV's own browser a target.**
- **Any hosted demo with a real family picture.**

## Dead ends, so nobody re-runs them

- MoGe-3 on a Mac: not supported.
- Allmaps' own layer on tilted terrain: not supported.
- Roy's Highlands map demo: broken by the MapLibre 6 change.
- OpenAIR: expired certificate since 30 September 2026.
- DDColor's Hugging Face demo at the old address: 404.
- Resonance Audio and Bringing Old Photos Back to Life: archived.
- Published phone frame rates for MapLibre terrain, three.js GPU particles or browser reverb: I searched and found none I'd trust.
- Measured AirPlay or tab-cast delay with a method: none found.

## What I couldn't verify

- Any frame rate, heat or memory on a real phone or TV from my own tests.
- SHARP and InfiniSplat on this Mac. SHARP's file is 2.8 GB, over the download limit for this lane. A third party reports [1.9 s on an M4 Max](https://huggingface.co/pearsonkyle/Sharp-coreml) [V source].
- DDColor, LaMa, GFPGAN and CodeFormer were judged from papers, licences and project pages, not run.
- Old photos were tested on two pictures at 1024 px. No tintype, no close portrait, no very soft one.
- Safari was tested with Playwright's WebKit on the Mac, not on an iPhone.

**Download note:** models, tools and maps came to roughly 1.8 GB. Opening the demos added up to about 1 GB more by their own headers, so the lane likely went over its 2 GB limit.

## Evidence kept

In `.context/tmp/laneE/evidence/` (not in git): depth comparison, parallax at three distances, close-up of the smeared faces beside the map, a sheet of every demo opened, and the test code. Models and tools were deleted.

## What this means for the next step

- **Design can promise** photos that breathe, a map that ages under you, and light and sound that change by era. All three have a working route on this Mac.
- **Design can't promise** walking around inside a photo, moving faces, or a site that runs in the TV's browser.
- **The strongest first prototype** is one photo, one map and one doorway between them. It tests all three bets at once.
