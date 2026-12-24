# Lane G: flying over the family and diving in

Checked 2026-12-24. Question: what makes a world you see from above and zoom into feel incredible to fly, and how do we build that on the web? Guided walks are in [report 05](05-best-walks-through-time.md) and rendering tools are in [report 06](06-techniques.md).

**Marks:** **[V]** I opened and read the source. **[S]** A search summary only. **[I]** My inference. **[U]** Unverified. Nobody flew anything for this report: descriptions of games and sites come from what I read, plus screenshots where I say so. Source code is read at a fixed commit, so the line links won't drift.

## The answer

1. **A river-system family tree already exists, three times over, and at least two are from the last six weeks.** The one I could see is a chart with dots, and another owner called his first version unusable. The river is a fine skeleton and a bad selling point. Our edge has to be the real photographs, handwriting and maps you find on the way down.
2. **The great ones change what the world is made of as you climb.** Terrain becomes colored realms, then a paper map on a table. They don't shrink the same picture.
3. **The feel is mostly solved math.** Use the van Wijk and Nuij path, about 0.6 to 2.5 seconds a flight, keep the thing under the cursor still, and lean the camera as it comes down.
4. **The way people get lost is a deep dive in one go.** Going in 4 map levels (16 times) cost about half a second more than panning. Something you saw above has to still be there below.
5. **Buttons come first.** If "tap a thing, fly to it" and "Back up" work, then drag, wheel and pinch are extras and a 75-year-old misses nothing.

## 1. Fifteen experiences and the one move to take

| # | What it is | From high up | Closer | Take this |
|---|---|---|---|---|
| 1 | **Crusader Kings 3** | [A paper map on a table](https://www.gamewatcher.com/crusader-kings-3-map), with sea monsters and a frayed edge where the world stops [V] | Colored realms, then each barony with its terrain [V] | Three materials, one place. Fray the paper where the records stop [I] |
| 2 | **Victoria 3** | Small illustrations on the map, and [a table with objects around it](https://www.altchar.com/game-news/victoria-3-map-changes-and-interactive-elements-arHA17n8bMtb) so you're "overlooking the world" [V] | Cities, with chimney smoke that [switches off by height](https://github.com/tjysdsg/Victoria-3-files/blob/0e8b62590c36/game/common/defines/00_graphics.txt#L461-L462) [V] | The top view needs its own detail and a surface to sit on |
| 3 | **Civilization VI** | Unexplored land looks like [old cartography, with sketches that melt away](https://www.digitaltrends.com/gaming/art-civilization-vi/) to show the live place [V] | The full-color world, only where you've been [V] | "We don't know" as drawn, unfinished paper, never an empty gap |
| 4 | **Supreme Commander** | The whole 6,000 square km battlefield, with [units drawn as diagrams](https://www.shacknews.com/article/50813/supreme-commander-on-xbox-360) [V] | [One truck-sized robot](https://www.pcgamer.com/the-making-of-supreme-commander/) [V] | People travel by pulling out and diving in elsewhere, [not by scrolling or a mini-map](https://www.shacknews.com/article/50813/supreme-commander-on-xbox-360) [V] |
| 5 | **Elemental** | 3D blends into [a flat "cloth map"](https://www.gamedeveloper.com/game-platforms/stardock-s-wardell-on-i-elemental-i-s-strategy-game-engine-power) [V] | Single workers on the ground [V] | Swap models and textures by height as part of the zoom itself |
| 6 | **Grand Theft Auto V** character switch | Up to [three steps up, a slide across, three steps down](https://gta.wiki/w/Switch_Scenes_in_GTA_V) [V] | You land in the middle of what that person is doing [V] | Land on a moment of a life. If two people are close, skip the climb. The high view also [hides loading](https://www.neoteo.com/en/how-gta-5-made-character-switches-feel-seamless-on-ps3-and-xbox-360) [V] |
| 7 | **Google Earth** | A flat, straight-down view [V] | The view [tilts by itself as it nears the ground](https://maps.googleblog.com/2008/04/swoop-from-space-to-streets-in-google.html), called the swoop [V] | One control (closer), and the lean comes free |
| 8 | **Google Earth VR** | Wind, then [stratospheric noise](https://history.siggraph.org/wp-content/uploads/2022/09/2017-Talks-Kaeser_The-Making-of-Google-Earth-VR.pdf) [V] | Birds near the ground. The planet has friction when you grab it [V] | Sound tied to height. It's cheap and nobody on a family site does it [I] |
| 9 | **OneZoom**, the tree of life | One tree, with [familiar groups as landmarks](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.1001406) [V] | Each branch repeats the same shape, down to one leaf with its data [V] | All of it on one page and "all the user has to do is zoom" |
| 10 | **ZoomPast**, the same author, for families (2015) | [A digital "painting"](https://www.imperial.ac.uk/news/165638/fly-around-your-family-tree-with/) of the whole tree [V] | Dates, photo, jobs. It flies between two people through every branch that joins them [V] | "How are we related?" answered by the flight. It's the direct ancestor of our idea [I] |
| 11 | **VIKUS Viewer**, museum archives | Thousands of small pictures piled up by year [V] | [Timeline text appears a little way in, more at full zoom](https://github.com/cpietsch/vikus-viewer). Pictures come in at 256, 1024, then 4096 pixels [V] | Real old things seen from above, all the way to paper grain. Open source, MIT license [S] |
| 12 | **Google Arts: t-SNE Map and Free Fall** | [A landscape made of artworks](https://experiments.withgoogle.com/t-sne-map) [V] | Single works [up to 1024 pixels](https://experiments.withgoogle.com/free-fall) [V] | Pictures can be the land. Both say desktop only, so phone cost is the catch [V] |
| 13 | **Map of GitHub** | Named "countries" made from [690,000 dots](https://github.com/anvaka/map-of-github) [count S, naming V] | Single projects [V] | Give regions names people remember, and let viewers correct them |
| 14 | **ChronoZoom**, big history (retired) | All of time | One day. It began as [photos nested in photos](https://www.sociostudies.org/almanac/articles/from_concept_to_reality_developing_a_zoomable_timeline_for_big_history/) because drawing tools stopped at 64 times zoom [V] | Nesting gives depth. Reset the coordinates as you go deep |
| 15 | **The River** (one family, November 2026) | [Fourteen generations as streams](https://github.com/cgbarlow/barlow-river) [V, screenshots seen] | Names, places and findings appear by height [V] | Doubt drawn into the water. See section 5 |

**Three lessons from the makers**
- **Don't change everything at once.** A modder found that Crusader Kings 3 drops trees, buildings, armies, foam and name sizes [on the same zoom step](https://github.com/mekedron/ck3-zoom-transition-fix), which causes a visible hitch. The fix spread the changes over neighboring steps. The studio itself later [removed pop-in between map modes](https://devtrackers.gg/crusader-kings/p/3c2f2816-dev-diary-177-a-fresh-coat-of-paint). [V]
- **Seeing everything makes people care less about each thing.** Stardock refused this zoom in one game because players who pull far out ["stop caring"](https://www.gamewatcher.com/2016-09-02-stardock-on-why-ashes-of-the-singularity-won-t-get-a-strategic-zoom-camera) about terrain and single units. [V] For us, the top view must keep pulling you down toward a person. [I]
- **Exaggerate height for close up.** True-scale mountains [read as noise](https://devtrackers.gg/crusader-kings/p/3c2f2816-dev-diary-177-a-fresh-coat-of-paint) when zoomed in. [V]

## 2. Camera feel, with the numbers

### The path

- **What it does:** zoom out while you travel, then zoom in, so the picture moves past at an even pace. [Van Wijk and Nuij, 2003](https://vanwijk.win.tue.nl/zoompan.pdf) worked out the best curve. [V]
- **What people chose:** 26 users set a curve of 1.42 and [a speed of 0.90](https://vanwijk.win.tue.nl/zoompan.pdf#page=7). They varied "much" more than the authors expected (0.47 and 0.43 standard deviation), and all were experienced computer users. [V]
- **The libraries run faster than that.** They use 1.2. Matching the study makes each flight a third longer, which is where I'd start for this audience. [I]

| Code | Curve | Speed or time | File |
|---|---|---|---|
| D3 `interpolateZoom` | √2 (1.414) | time = path x curve / √2 | [zoom.js](https://github.com/d3/d3-interpolate/blob/2f4cba6cdfe1/src/zoom.js#L60-L71) |
| MapLibre `flyTo` | 1.42 | speed 1.2, no upper limit on time | [camera.ts](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/camera.ts#L1306-L1312) |
| deck.gl fly-to | 1.414 | speed 1.2 | [fly-to](https://github.com/visgl/deck.gl/blob/ce359fbb3fae/modules/core/src/transitions/fly-to-interpolator.ts#L16-L17) |
| Leaflet `flyTo` | 1.42 | path x 0.8 s, slows down only at the end | [Map.js](https://github.com/Leaflet/Leaflet/blob/ca31671f7caf/src/map/Map.js#L1052-L1078) |
| Cesium `flyTo` | its own arc | 2 s plus 1 for each 1,000 km started, capped at 3 s, so really always 3 s | [flight path](https://github.com/CesiumGS/cesium/blob/27d026f47c8b/packages/engine/Source/Scene/CameraFlightPath.js#L447-L452) |
| OneZoom | straight zoom | grows with how far you zoom, 0.2 s at least | [position](https://github.com/OneZoom/OZtree/blob/5d80ca6d35bb/OZprivate/rawJS/OZTreeModule/src/position_helper.js#L272) |

All [V].

**How long that makes a flight.** I ran the formulas (distance in screen widths): [V math, not timed in a browser]

| Move | D3 | MapLibre | At the study's 0.90 |
|---|---|---|---|
| Half a screen across | 0.7 s | 0.6 s | 0.8 s |
| One screen | 1.3 s | 1.0 s | 1.4 s |
| Three screens | 2.6 s | 2.1 s | 2.9 s |
| Ten screens | 4.2 s | 3.5 s | 4.7 s |
| A hundred screens | 7.5 s | 6.2 s | 8.3 s |
| Straight in, 4 times | 1.0 s | 0.8 s | 1.1 s |
| Straight in, 16 times | 2.0 s | 1.6 s | 2.2 s |

- **Cap it near 2.5 to 3 seconds.** Cesium stops at 3. [V] On MapLibre, `maxDuration` isn't a cap: go over it and [the time becomes 0](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/camera.ts#L1417-L1419), which is a jump cut. Set `duration` yourself. [V]
- **About one second is the studied sweet spot for a short hop.** [Bederson and Boltman](https://www.cs.umd.edu/projects/hcil/jazz/learn/papers/CS-TR-3964.pdf) used exactly 1 second, easing in and out. [V]

### Hand feel

| Thing | Values in the wild |
|---|---|
| **Glide after a drag** | MapLibre: [2500 px/s² slowdown, 1400 px/s top speed, gentle factor 0.3](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/handler_inertia.ts#L11-L20), measured over the last 160 ms. A 1000 px/s flick glides 0.4 s and 60 px; 3000 px/s glides 1.2 s and 540 px (my math). Leaflet: [3400 px/s²](https://github.com/Leaflet/Leaflet/blob/ca31671f7caf/src/map/Map.js#L206-L212), same top speed |
| **Glide in 3D** | three.js OrbitControls: [damping 0.05](https://github.com/mrdoob/three.js/blob/0fe7e6bb9102/examples/jsm/controls/OrbitControls.js#L209-L219), **off** by default. camera-controls: [0.25 s settle, 0.125 s while dragging](https://github.com/yomotsu/camera-controls/blob/c51601107e26/src/CameraControls.ts#L234-L240). Cesium: [0.9 spin, 0.8 zoom](https://github.com/CesiumGS/cesium/blob/27d026f47c8b/packages/engine/Source/Scene/ScreenSpaceCameraController.js#L98-L114) |
| **Photo zoom** | OpenSeadragon: [stiffness 6.5 over 1.2 s](https://github.com/openseadragon/openseadragon/blob/07f5034a6d68/src/openseadragon.js#L1369-L1370), 1.2 times per wheel step, 2 times per click |
| **One wheel notch (100 px)** | D3 [1.15 times](https://github.com/d3/d3-zoom/blob/6072b76679f9/src/zoom.js#L35), and a pinch counts 10 times as much. MapLibre 1.11 times, [eased over 200 ms](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/handler/scroll_zoom.ts#L19-L24). OrbitControls 1.05 times |
| **Buttons and keys** | MapLibre [arrow keys move 100 px, plus and minus change one level, 300 ms](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/handler/keyboard.ts#L6-L22). D3 double-click: 250 ms |

All [V] in source.

- **OrbitControls' damping runs per frame, not per second.** Half the motion dies in about 225 ms on a 60 Hz screen and 113 ms at 120 Hz, so the same site feels stiffer on a new iPhone. Use time-based smoothing (camera-controls does). [V code, I math]
- **Zoom toward the cursor.** Maps do it by default. The 3D controls ship it [switched off](https://github.com/mrdoob/three.js/blob/0fe7e6bb9102/examples/jsm/controls/OrbitControls.js#L306), so turn it on. For buttons, zoom to whatever is selected, or the center. [V, then I]
- **Overshoot: don't.** None of these controls bounce past the target by default in the code I read, and camera-controls has a line to [prevent it](https://github.com/yomotsu/camera-controls/blob/c51601107e26/src/utils/math-utils.ts#L78). Save a tiny settle for a photo or card, never the whole world. [V, then I]

### Tilt that follows height

- **Victoria 3's own numbers:** 16 heights. The camera leans at [35° up close and rises to 85°](https://github.com/tjysdsg/Victoria-3-files/blob/0e8b62590c36/game/common/defines/00_graphics.txt#L416-L419) (almost straight down) from high up. A public copy of the game's settings file. [V]
- **Crusader Kings 3:** [50° to 85°](https://github.com/Warcraft-GoA-Development-Team/Warcraft-Guardians-of-Azeroth-2/blob/457be4ae25f6/common/defines/graphic/00_graphics.txt#L161-L164), and the lean reaches 85° well before the paper map arrives at step 21. The table comes from a mod's file, and a second mod has the same tilt numbers. I couldn't check the original. [V file, S for the base game]
- **Both also limit how far you can tilt at each height,** so nobody ends up looking at the edge of the world. [V]
- **Why it works:** flat reads as "map" and leaning reads as "place". You get arrival without asking anyone to steer a camera. [I]

## 3. What to show at each height

### How many levels

- **Three or four kinds of content, with a smooth camera between them.** I found no study that names a best number. [I] The support:
  - Crusader Kings 3 uses [three looks](https://www.gamewatcher.com/crusader-kings-3-map) across 30-odd camera steps (the step count is from mod files). [V]
  - In the [Hornbæk study](https://courses.ischool.berkeley.edu/i247/s04/resources/p362-hornbaek.pdf) (32 people), a map with labels at three scales (39 names, then 261, then 533) beat one that showed all 806 at one scale. The authors warn that the two maps also differed in content. [V]
- **What ours could be:** [I]

| Height | You see | Goes away | Never goes away |
|---|---|---|---|
| **The whole family** | An old paper map on a table: 4 to 8 big named branches, real map scans for ground, tiny photographs massed like towns | Single names | Your own marker, and the shape of the land |
| **A branch** | Color comes up. Couples as places, one portrait or one signature each, 10 to 40 names | Paper folds, big branch names shrink to the edge | The branch's color and landmark |
| **A household** | The camera leans. Photos stand, handwriting is legible as marks, sound changes | Other households go soft | The parent and child links |
| **One person or page** | Nearly full screen: the actual photo or record, to the grain of the paper | The land, except its edge | "Back up", and who this is |

### Labels that fade and don't pop

- **300 ms fades,** MapLibre's [default](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/map.ts#L574). When you pull out fast it [fades and re-checks sooner](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/symbol/placement.ts#L1382-L1388) so names don't pile up. [V]
- **Rank the names, then place them in that order.** The River places [the selected person first, lit people next, then ancestors](https://github.com/cgbarlow/barlow-river/blob/e07e3d94c280/src/river.ts#L584), and hides any name that would cover another. Its names switch on and off at fixed heights, with no in-between. [V] Ours should blend across a band. [I]
- **Use different heights for on and off** (on at 1.7, off at 1.5, say), so a name on the edge doesn't flicker. [I]
- **Cross-fade the same thing between looks.** A dot, a town and a portrait of one person must share one spot on the ground. [I]

### How people stay found

- **Animate, always.** The best study for us used **family trees made of photographs**. With a 1-second glide, people [rebuilt the tree with fewer mistakes](https://www.cs.umd.edu/projects/hcil/jazz/learn/papers/CS-TR-3964.pdf) (p = .001) and took no longer. Twenty people, mean age 27, nine-person trees, and other measures didn't change. [V]
- **A second study agrees:** on metro maps, people with animated zooms were [twice as fast](https://hci.cs.umanitoba.ca/publications/details/the-effect-of-animated-transitions-in-zooming-interfaces) with fewer errors. [V abstract] Short ones worked as well as long ones. [S]
- **Deep dives lose people.** In [a survey of 160 people](https://drops.dagstuhl.de/storage/00lipics/lipics-vol277-giscience2023/LIPIcs.GIScience.2023.73/LIPIcs.GIScience.2023.73.pdf), zooming in 4 levels cost 506 ms more than a pan. Two levels didn't show it, and neither did zooming out. Only 16 of them were 60 or over. [V]
- **"Desert fog"** is the name for a view with [no clues in it](https://cs.au.dk/~elm/pdf/polyzoom.pdf). [V] The mapping lab's advice: slow the zoom, add cues while it moves, and [stop before the landmarks vanish](https://ica-abs.copernicus.org/articles/7/86/2024/ica-abs-7-86-2024.pdf). That's a proposal, not a result. [V]
- **Mini-map: liked, and slower.** In Hornbæk, [80% preferred having one](https://courses.ischool.berkeley.edu/i247/s04/resources/p362-hornbaek.pdf), but on the map with good labels people were 22% faster without it. [V] So skip it on phones, and spend the effort on landmarks. [I]
- **A trail of names worked for the closest competitor.** After people got lost, the [family-river builder](https://github.com/OLA-AUS/infinity-timeline/pull/171) dropped its general breadcrumb and made the person bar the trail. [V]
- **What we need:** Home, Back up one, "you are here" in words (Mother's side > this couple > this person), search, and a web address for every spot. [I]

## 4. Getting sick, turning motion down, and one-button use

### What the evidence says

- **Zoom is a named trigger.** Apple's WebKit team lists [scaling and zooming first](https://webkit.org/blog/7551/responsive-design-for-motion/), then spinning, layers moving at different speeds, and tilting planes. [V] Our plan uses all four, so this isn't a side issue. [I]
- **Zoom the user drives is treated as safer.** The same page says it's [okay to keep pinch-to-zoom](https://webkit.org/blog/7551/responsive-design-for-motion/) and other direct control. [V] The research is mixed. Drivers of virtual cars are described as [less likely to feel sick than passengers](https://par.nsf.gov/servlets/purl/10526134) in some studies [V, review text], while a search summary says later ones didn't always find it. [S]
- **Older people may feel the motion more.** One study of 19 younger and 19 older adults [set out to test this](https://eld.bl.uk/catalog/100162044423_0x000001) [V record], and is reported to have found stronger, longer self-motion in the older group. Another found no age difference. [S] Self-motion isn't sickness, so test it with the family. [I]
- **Fast visual flow disorients.** [Igarashi and Hinckley](https://www-ui.is.s.u-tokyo.ac.jp/~takeo/papers/uist2000.pdf) zoom out by themselves when you scroll fast, to keep the speed across the screen constant. [V] That's the same idea as the flight curve, applied to dragging. [I]
- **No study of zooming websites and sickness turned up here either.** Report 06 found none, and neither did I. Prezi stories are [anecdotes](https://blogs.lse.ac.uk/impactofsocialsciences/2013/06/07/prezi-in-the-academic-environment). [S]

### What the guidelines require

| Rule | What it means for us |
|---|---|
| [Dragging needs another way](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). W3C's own example is a map with up, down, left and right buttons [V] | Move buttons, or better, "next relative" buttons |
| [Pinch needs a single-tap way](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html), with plus and minus as the example [V] | Closer and Back up, always on screen |
| [Motion can be turned off](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) unless it's essential [V] | Obey the device setting, and put our own switch in view |
| Apple: [let people cancel motion](https://developer.apple.com/design/human-interface-guidelines/motion), keep it off the edges of view, avoid slow swaying near 0.2 Hz [V] | A tap stops a flight at once. No idle bobbing camera (0.2 Hz is one sway every 5 seconds) |
| Apple: don't delete a transition that explains where you are. [Swap in a dissolve or fade](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/reduced-motion-evaluation-criteria) [V] | Calm mode fades between heights and names the place in words |
| Xbox: [avoid camera bob, shake and motion blur](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117), or let people switch them off [V] | None of them, at all |

- **MapLibre's calm mode is a hard jump.** With reduced motion on, `flyTo` [lands instantly](https://github.com/maplibre/maplibre-gl-js/blob/db2b4998217e/src/ui/camera.ts#L918-L919). [V] We'd have to add the fade. [I]

### Older hands and one button

- **Pinch is slower for older adults, and drag is their slowest touch action.** People aged 61 to 86 took [1.88 s a pinch against 1.13 s](https://faculty.washington.edu/wobbrock/pubs/chi-13.04.pdf) for younger people. Of pointing, crossing, steering and dragging, dragging was slowest on a touchscreen. They could do it, so gestures are fine as an extra. [V]
- **The best keyboard pattern is Google Maps'.** Focus the map and you get [a numbered list of the places in view](https://support.google.com/maps/answer/6396990), up to 7 at a time. Press a number to open one. [V]
- **Our version:** at every height the 3 to 7 best things in view are real buttons, in order. Tab walks them, Enter flies, Escape goes back up. One switch or one thumb can see the whole family. It also works on a TV remote. [I]

## 5. Families drawn as land and water

**Does a river-system family tree already exist? Yes.** I found three working ones, plus one looser cousin:

| Who | How it looks | What went wrong |
|---|---|---|
| **[The River](https://github.com/cgbarlow/barlow-river)**, one New Zealand family, Nov 2026. Streams join at each marriage, width is people alive, dashed water is doubt, and a disproved line is an oxbow lake [V] | Screenshots seen: dark blue dashboard, right-angled colored pipes, white dots for people, side panel, legend, year slider. Clever and honest. **It's the chart with dots we've been told not to make.** The panel holds text cards, and I saw no photo in the two shots | Its own [review](https://github.com/cgbarlow/barlow-river/blob/e07e3d94c280/.campaign/council-report-post-build.md) says the opening was a thin strip and a cousin arriving cold needs a how-to-read guide. The fix was starting close and pulling back [V] |
| **[River Basin](https://explorefamilytree.com/views/river-basin)** in Family Tree Explorer, one of 79 views [V] | Described as channels as wide as the ancestors they carry, with you at the mouth. "Zoom in to name more people" [V, not seen] | It answers "where do lines meet?" and then stops at names [I] |
| **[Family river](https://github.com/OLA-AUS/infinity-timeline/pull/170)** in a timeline app, Dec 2026 [V] | One thread per person, then one life down the middle with children branching off [V] | First version: 262 people made [a mess of long sideways lines](https://github.com/OLA-AUS/infinity-timeline/pull/168). The owner called it unusable. The redesign shows one person's river at a time and you dive into a child's [V] |
| **Kinfolk Observatory**, [River of Lifetimes](https://observatory.vibegenealogy.ai/history/) [V] | Lives as bars on a scale of years. A river in name only | - |

**Other shapes people have tried**
- **Mountains and valleys of time.** [GeoTAMs](https://diglib.eg.org/bitstream/handle/10.2312/vmv20241201/vmv20241201.pdf) (Graz, 2024) lay contour lines under a family graph so height means years. Twenty people tried it. The time landscape was the least easy part to understand (3.35 out of 5, against 3.95 and 4.00 for the map and circles). One wrote: "Takes some time to fully understand". [V] **So if height or distance means time, say so in words on the ground.** [I]
- **Stars.** [GalaxyRoots](https://gramps.discourse.group/t/galaxyroots-your-family-in-the-cosmos/9385) and [ASTRA](https://github.com/jlnetosci/astra). [V] Handsome, and still dots in the dark. [I]
- **Metro lines.** [Family metro maps](https://aminer.org/pub/619baaf31c45e57ce9cf1709/family-metro-maps). [S]
- **Life lines over a globe.** [Interactive Genealogy Explorer](https://www.ceur-ws.org/Vol-1399/paper15.pdf), 2015: height above Google Earth is the date. [V]
- **A city, an island group or a coast made from a family:** I found none in 5 searches. Private family sites wouldn't show up. [I]

**What that leaves open.** Nobody I found makes the ground itself out of the family's real maps, photographs and handwriting, or changes what the world is made of as you come down. [I]

**Why rivers go wrong with real families** [I, from the three above]
- Rivers only merge. That fits ancestors flowing down to you, and breaks for brothers, sisters and cousins, who need branches going the other way.
- Two people per generation doubling back 10 times is 1,024 streams. Most would be blank.
- If width means "how many ancestors we've found", the best-researched line looks like the most important one.

## 6. Do these eight, in this order

1. **Make every place reachable by tap.** Tap a thing to fly there, plus Back up, Home, and 3 to 7 numbered things in view. *(W3C drag and pinch rules; Google Maps' list; older adults slowest at drag.)*
2. **Change what the world is made of at three or four heights:** paper map on a table, color land, leaning household, the real page. *(Crusader Kings 3, Victoria 3, Elemental.)*
3. **Make the ground and the towns out of real material,** in three picture sizes (256, 1024, 4096), so diving always ends at a face or handwriting. *(VIKUS; the gap left by every river above.)*
4. **Fly on the van Wijk curve at 1.42,** speed 0.9 to 1.2, about 1 second for a hop, never over 3, and a tap stops it. *(User study; Cesium's cap; Apple.)*
5. **Lean with height:** about 85° up high to 45 or 50° at a household, automatic, and none in calm mode. Flat again for a page. *(Victoria 3 and Crusader Kings 3 tables; Google's swoop.)*
6. **Keep one landmark through every change, and break deep dives into stops of about 4 times each.** *(160-person survey; the family-tree animation study.)*
7. **Spread the changes over a band of heights.** Labels fade in 300 ms, ranked, faster when pulling out. *(The Crusader Kings 3 hitch; MapLibre.)*
8. **Draw not-knowing as unfinished map,** and give each height its own sound. *(Civilization VI; the frayed edge; dashed water; Google Earth VR.)* Sound starts only when asked for.

## 7. Avoid these five

1. **Selling it as "your family as a river".** It's been done at least three times, twice since November. Use streams as quiet structure if they help. *(Section 5.)*
2. **Dots, pipes, a legend and a side panel.** *(The River's screenshots.)* If the top view needs a key, it's a chart.
3. **Showing every person at once at one level.** *(262 threads; the 806-label map lost to the layered one.)*
4. **Camera extras:** bounce, sway, shake, blur, spin, drifting layers. *(WebKit, Apple and Xbox lists.)*
5. **Trusting defaults.** MapLibre's calm mode is a jump and its `maxDuration` jumps too. three.js damping changes with the screen. Cursor zoom is off. *(Section 2.)*

## What I couldn't confirm, and dead ends

- **Crusader Kings 3's own map diary** (Paradox forum) wouldn't load. I used press coverage, a later diary on a mirror site, and mod files.
- **Blocked:** GameSpot, IGN, Twinfinite, Justia patents, the Minnesota motion-sickness paper. A search summary says Google patented fading labels across a zoom band. [S]
- **Didn't load:** Savage and Cockburn's automatic-zoom study, and the first topographic-map paper from Graz.
- **Not tried:** the live sites for ZoomPast, River Basin, VIKUS, OneZoom and the Google experiments. The no-browser rule means I can't say how they feel or if they still run. The River's address does answer. [V]
- **No phone numbers here.** Section 2 is what the code does, not how it runs. Report 06 has what we measured.

## What this means for the next step

**Build one dive before more research:** the whole made-up family from above, down to one couple, down to one real page, by tap only. Put the river idea in only as terrain. Then time three speeds (0.9, 1.05, 1.2) and calm mode with somebody over 75, and after each landing ask "where are we now?" If they can't answer, the landmark failed, and a prettier camera won't fix it.
