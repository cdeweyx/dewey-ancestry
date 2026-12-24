# Lane J: worlds from above

Researched 2026-12-24. The question: what are the most beautiful ways anyone has drawn or filmed a world from above, and how do we make each one live in a browser?

**Marks.** [V] I opened the source, or ran the test, and it says this. [S] A search summary only. [I] My inference, or what I saw in an image I downloaded. [U] Not verified. Colors marked "sampled" are the median color of a hue group in a public image I downloaded. Scans vary, so treat them as starting points.

## The short answer

- **Pick: the Watershed.** The land near you is painted like a Berann panorama. Going upstream, shadows turn into pen strokes first, then color drains out of the meadows, then the strokes stop at bare paper where nobody knows.
- **I tested that change on a still picture and it works** (section 3). Real pen strokes, traced downhill in rows, look engraved. The cheap shader version looks like zebra hide.
- **The river gives us the direction for free.** Water runs down to you, so the past is uphill, in the mountains, where haze and blank paper belong.
- **The river has one hole.** Streams that only join show your ancestors. Siblings and cousins split off, and a joining river can't show that. Section 6 has the fix.
- **An empty space on a map is a real tradition.** A respected mapmaker in the 1700s left unknown land blank on purpose. That's our "We don't know."

## 1. The great traditions

### Harold Fisk, Mississippi meander maps, 1944
- **What it is:** fifteen sheets at an inch to the mile. [Each shading marks one stage](https://mappingmovement.newberry.org/state-and-federal/1945-ancient-courses) of the river, with dated channels from 1765, 1820, 1880 and 1940 among them [V].
- **Rule 1: time is a ribbon.** Every old course keeps its full shape and overlaps the others. The living river is left as bare paper, so it reads as the brightest thing on the sheet [I].
- **Rule 2: a few chalky inks on cream, never a full rainbow.** Sampled: paper `#EFE5C8`, salmon `#D88978`, tan `#D4A57F`, straw `#C8B67F`, sage `#C4C585` [I].
- **Rule 3: a quiet gray survey map stays visible underneath.** That's what makes the ribbons feel true [I].
- **Get it:** [LSU hosts the full scans](https://biotech.law.lsu.edu/climate/mississippi/fisk/fisk.htm), PDFs up to 30 MB and some TIFFs of 17 to 110 MB [V]. It's a US Army Corps report, and an image archive lists it as [public domain](https://pdimagearchive.org/images/03c7ce69-c0c7-4131-b0f7-85924627a30a) [S for the label].

### Heinrich Berann, painted panoramas, 1930s to 1990s
All rules here come from [Tom Patterson's study](https://cartographicperspectives.org/index.php/journal/article/download/cp36-patterson/pdf), which I read [V].
- **Rule 1: warm light, cool shadow.** Orange peaks and pink cliffs against deep blue shadows. Cool blues sit far off and warm colors sit near. The sky's blue sets the haze color.
- **Rule 2: he bent the land to tell the story.** Denali is stretched about 2:1, with more on the summit. He widened Yosemite Valley by 220% and turned the Tetons 55 degrees. He looked from lowlands up to highlands, because people get lost looking the other way.
- **Rule 3: the sky is a curtain.** Clouds sit at the edges and seem to be pulling back. Sky takes the top third of the painting. White sun glints pick out chosen lakes.
- **Colors, sampled:** sky `#73B2E6`, haze `#CCD0D1`, lit rock `#9C7C61`, meadow `#BBC082`, shadow plum `#5D4850`, violet `#6B5374` [I].
- **Get it:** the National Park Service says these are [in the public domain](https://npgallery.nps.gov/HFC/AssetDetail/1fe70b41-8920-4744-a1b6-203c12fe84eb), free to adapt. The Yosemite file is 103.8 MB [V]. His other work isn't covered [I].

### Eduard Imhof and Swiss relief
- **Rule 1: color depends on height and light together.** Sunlit slopes run [blue-green, olive, yellow, then white](https://mail.colororacle.org/berniejenny/pdf/2006_JennyHurni_SwissStyleShading.pdf). Shaded slopes run green-purple, blue-purple, then dark purple [V].
- **Rule 2: higher is brighter and crisper.** Contrast sharpens toward the peaks. Low flat land stays cool and pale, as if through haze [V, same paper].
- **Rule 3: keep yellow off flat land.** He masked the plains before adding the yellow plate [V, same paper].
- **Light:** the convention is upper left. The same paper shows one Swiss map lit from the south, so it's a habit, not a law [V].
- **Rights:** Imhof's own sheets aren't free to reuse [U, he died in 1986]. Take the rules and leave the pictures.

### Hachures and engraved relief, 1799 to about 1900
- **Rule 1: strokes run straight downhill, in rows.** Imhof's five rules: [steepest direction, horizontal rows, length set by contour spacing, thicker when steeper, constant density](https://en.wikipedia.org/wiki/Hachure_map) [V].
- **Rule 2: ink equals angle.** Lehmann made the inked share [proportional to the slope angle, solid black at 45 or 60 degrees](https://people.csail.mit.edu//bkph/papers/Hill-Shading.pdf) [V].
- **Rule 3: flat land and hilltops stay blank.** For slanting light, strokes thin out on the lit side and the constant-density rule is dropped [V, same page].
- **Colors:** the Dufour scan is pure gray, `#303030` ink on `#F3F3F3` [I]. Warm it: ink `#38322F` (sampled from the 1858 chart below) on Fisk's cream.
- **Get it:** the Dufour Map of Switzerland. Its [open data page](https://ckan.opendata.swiss/dataset/topographische-karte-der-schweiz-dufourkarte) points to attribution terms [V], and the public map service gave me an image. The [product page](https://www.swisstopo.admin.ch/en/digital-dufour-map) says the full dataset is a paid order [V]. Use it as reference.

### Yoshida Hatsusaburo, Japanese bird's-eye maps, 1913 to 1950s
- **Rule 1: the subject is spread flat and the edges curl up.** Some use a [U-shaped fish-eye bend](https://kyotojournal.org/?p=51562) [V]. The town you care about is clear, and the far world still fits on the rim.
- **Rule 2: importance sets size.** Schools and temples are [drawn larger than life](https://www.hm.pref.hokkaido.lg.jp/wp-content/uploads/2026/02/how_to_read_yoshida_hatsusaburo_birds_eye_views.pdf), and railways are red [V].
- **Rule 3: gold ground, not green ground.** Sampled from Kyoto, 1928: gold `#E4C861`, leaf `#658B49`, moss `#9AA754`, indigo `#435F75`, brick `#A95C48` [I]. He trained as a [kimono silk dyer](https://en.wikipedia.org/wiki/Hatsusabur%C5%8D_Yoshida) [V], and the clean gradients look like it [I].
- **Get it:** the [Kyoto set on Commons](https://commons.wikimedia.org/wiki/File:1928_Showa_3_Hiroshi_Yoshida_Railroad_Map_of_Kyoto,_Japan_(4_Maps)_-_Geographicus_-_Kyoto4Maps2-yoshida-1928.jpg) is marked public domain in Japan, and in the US because it's from before 1931 [V]. Check later ones one at a time.

### American panoramic town maps, 1860s to 1920s
- **Rule 1: high oblique view, every building drawn.** They show a town [from a few thousand feet, not to scale](https://blogs.loc.gov/maps/2021/03/getting-a-birds-eye-view/). Artists sketched from a hilltop and then walked every street [V].
- **Rule 2: life in the margins.** Trains, smoke and boats prove the place is busy [V, same post].
- **Rule 3: one muted tint block under black line** [U].
- **Get it:** the Library of Congress holds more than a thousand [S]. The collection page refused my fetch, so check rights item by item [U].

### Long lots and quilted fields
- **Rule 1: strips stand at right angles to the river.** Everybody gets [water at one end](https://en.wikipedia.org/wiki/Ribbon_farm), with the houses in a row along the bank [V]. That's a ready-made shape for a family beside its river.
- **Rule 2: two washes, alternating.** The [1858 chart of the lower Mississippi](https://commons.wikimedia.org/wiki/File:Norman%27s_chart_of_the_lower_Mississippi_River,_LOC_78692178.jpg) uses rose `#C57F84` and slate `#6F899D` on cream `#F7EBD2`, with an owner's name along each strip [I]. The scan is 9,452 x 19,117 and public domain [V].
- **Rule 3: the river is engraved in fine lines along its flow,** with its name in wide capitals following each bend [I]. It's the best river lettering I saw.
- **Warning:** that chart names plantation owners in a slave state in 1858, not the people held there [I]. Take the drawing rules. Don't use the sheet itself as decoration.
- **From space:** in Poland, plots [tens of meters wide](https://science.nasa.gov/earth/earth-observatory/farming-on-the-straight-curved-and-narrow-154057/) curve where nobody had surveyed a straight line [V]. A slight curve is what makes strips look old.

### Early aerial photographs
- **Rule 1: brown, not gray.** Black's balloon view of Boston, 1860, sampled: `#5F4D45`, `#8E7B71`, `#B8A698`, `#EADFCE` [I].
- **Rule 2: low side light and soft corners.** Roofs catch light, streets go dark, and the edges fall out of focus [I].
- **Get it:** the Met's record marks it [public domain](https://collectionapi.metmuseum.org/public/collection/v1/objects/283189) [V].

### Satellite river deltas
- **Rule 1: dark water, glowing land.** The Lena delta, sampled: water `#030336`, moss `#858E48`, tundra gold `#AD9450`, violet channels `#492B79` [I]. It's a [false-color picture](https://science.nasa.gov/earth/earth-observatory/lena-river-delta-2704) from three bands, two of them infrared [V].
- **Rule 2: branches thin by a steady ratio,** which is why it looks alive [I].
- **Rule 3: a delta splits.** It shows one couple's descendants. A headwater joins, and shows one person's ancestors [I].
- **Get it:** NASA and USGS images are generally free to use with credit. [USGS says so plainly](https://www.usgs.gov/faqs/are-usgs-reportspublications-copyrighted) for its own data [V].

### Portolan charts and honest blanks
- **Rule 1: the coast is busy and the middle is empty.** Names stand [at right angles to the shore](https://en.wikipedia.org/wiki/Portolan_chart), and inland is left mostly bare [V].
- **Rule 2: a web of thin colored lines** runs from compass points in 32 directions [V, same page].
- **Colors:** a 1559 Homem chart, sampled: vellum `#D2D0C7`, red `#A25D52`, gold `#998550`, blue `#41516C` [I]. The [scan is public domain](https://commons.wikimedia.org/wiki/File:1559_Portolan_chart_of_the_Aegean_Sea_and_the_Sea_of_Marmara_by_Diogo_Homem.jpg) [V].
- **The blank:** in the 1700s, d'Anville's Africa showed [unknown regions as empty paper](https://journalhistoryknowledge.org/article/download/13955/21346/47587) where others drew ornaments [V]. The same paper warns that those blanks later fed colonial stories of "empty" land. Ours should say in words who looked and where.
- **"Here be dragons" is mostly a myth** [S]. Don't use it.

## 2. How to build each look

### Fields to bake once
Bake these from the family's rivers, offline or in a worker, into textures. Every look then reads the same data, and that's what makes one world possible.

| Field | Holds |
|---|---|
| Height | 16-bit float, about 2048 across |
| Light | Sun shade, sky openness, cast shadow |
| River | Distance to nearest bank, width, flow direction (two numbers) |
| Age | The year at this spot, smooth across the land |
| Known | How well recorded the nearest person is, 0 to 1 |
| Strokes | One record per pen stroke: path, width, order of arrival |

### Land grown from a river tree
- **Best paper:** [Genevaux and others, 2013](https://www.cs.purdue.edu/homes/bbenes/papers/Genevaux13ToG.pdf) [V]. It takes the river tree first and grows the hills from it, which is our case exactly.
- **Ridge height:** `qz = max(az, bz, cz) + λ·d`, with λ from 0 to 0.25. Take the three nearest river points and add slope times distance.
- **Flow and spacing:** `flow = 0.42 · A^0.69`, where A is land drained. Keep rivers apart by at least 3/4 of a segment's length, more for big ones.
- **Erosion touch-up:** [O'Leary's code](https://github.com/mewo2/terrain) (MIT) lowers land by `1000·sqrt(flux)·slope + slope²`, capped at 200, then scaled by the largest value [V].
- **Working browser example:** [Mapgen4](https://www.redblobgames.com/maps/mapgen4/) (Apache 2.0) rebuilds land and rivers live in WebGL2 as you paint [V, code read]. Its light is `ambient + max(0, dot(light, slope))`. One control, `u_biome_colors`, slides from plain to full color.
- **C++ alternative:** [SimpleHydrology](https://github.com/weigert/SimpleHydrology) (MIT) erodes with drops of water and gives real meanders [V]. Bake with it if ours look stiff.
- **Skip:** the only [port of the 2013 paper](https://github.com/wattzhikang/terrainHydrology) I found has no license [V].

### Relief light
- **Soft shade:** use [`(cos θ + 1) / 2`](https://cartographicperspectives.org/index.php/journal/article/download/1789/2207), so shadows keep detail instead of clamping to black [V].
- **Several lights:** northwest 68%, west 16%, north 16%. Those are my test's numbers and they held up [I].
- **Sky openness:** the share of sky a point can see, from [horizon angles in several directions](https://www.mdpi.com/2072-4292/3/2/398/htm) [V]. In code: `1 - average(sin(horizon angle))` [I, from their definition].
- **Fast bake:** [Reusser's line sweep](https://rreusser.github.io/notebooks/line-sweep-terrain-lighting/) (MIT) gets shadows and sky openness together, reading each height once per direction. His fix for muddy results: add sun and sky as two lights. Don't multiply darkenings [V].
- **Imhof color:** a small lookup picture, shade across and height up, exactly as [Jenny and Hurni](https://mail.colororacle.org/berniejenny/pdf/2006_JennyHurni_SwissStyleShading.pdf) describe [V]. An artist can repaint it without touching code.
- **My test's ramp, low to high:** lit `#A9BE93 #C2C987 #E6D79A #FBF6E6`, shaded `#5C7F78 #5F6F78 #5B5478 #4A3A5C` [I].

### Contour lines of even width
- Divide the value by how fast it changes per pixel, and you get [distance to the line in pixels](https://rreusser.github.io/notebooks/adaptive-contouring-in-fragment-shaders) [V]. Use `length(vec2(dFdx(f), dFdy(f)))`. The shortcut `fwidth` runs about 40% off on diagonals [V].
- Written out [I]:
```glsl
float g = length(vec2(dFdx(f), dFdy(f)));
float px = abs(fract(f - 0.5) - 0.5) / g;       // pixels to nearest line
float line = 1.0 - smoothstep(w - 0.5, w + 0.5, px);
```
- When zooming crowds the lines, step to every 2nd or 5th one and blend between steps [V, same page].

### Hachures
- **Do it with real strokes.** [Adam Old's 2026 write-up](https://adamold.net/shadow-hachures-for-a-western-springs-atlas/) is the best guide I found. Put evenly spaced starts on a hidden contour, walk each one downhill, stop at the next contour, taper the foot [V].
- **It already runs in a browser.** His drawing code is about 24 kB, works in 128-pixel blocks with a 40-pixel margin, and has a separate pen setting for each zoom from 12 to 17 [V].
- **His numbers:** 18 strokes per cm at close scales and 15 at the widest. He fades the ink where strokes pile into a hollow [V].
- **License:** his [plugin is GPL-3](https://github.com/adamold/qgis-hachures) [V]. Write our own from Imhof's rules [I].
- **Ink formula:** `width = spacing × clamp(angle / 45°) × light term`. My test used 4.6 px spacing, capped at 72% ink, with light term `1.15 - 1.3 × lit` [I].
- **Even on screen while zooming:** draw strokes as thin quads with width set in pixels. Sort them into nested levels, so zooming in only ever adds strokes. That nesting rule is from [Praun and others](https://hhoppe.com/hatching.pdf) [V].
- **For stipple:** [surface-stable dots](https://github.com/runevision/Dither3D) (MPL 2.0) stick to the land and keep their size on screen [V]. It's a Unity shader, so we'd port it.

### Water
- **Flow:** move a ripple texture along the baked direction in two layers, half a cycle apart, each fading out before it resets. From [Catlike Coding](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/) ([code is MIT-0](https://catlikecoding.com/unity/tutorials/license/)) [V]:
```glsl
progress = fract(time + noise + phase);          // phase 0.0 and 0.5
uv2 = uv - flow * progress + phase + (time - progress) * jump;
weight = 1.0 - abs(1.0 - 2.0 * progress);        // jump = (0.24, 0.2083)
```
- **It guides people.** Valve's testers took [17% fewer wrong turns](https://www.advances.realtimerendering.com/s2010/Vlachos-Waterflow(SIGGRAPH%202010%20Advanced%20RealTime%20Rendering%20Course).pdf) once the water flowed toward the exit [V]. Our river can point to you without an arrow.
- **Old water:** lines parallel to the shore, [each gap 1.3 times the last](https://cartographicperspectives.org/index.php/journal/article/download/cp66-huffman/pdf/815), fainter as they go out [V]. From the bank-distance field, ring n sits at `d0 + gap·(1.3ⁿ - 1)/0.3` [I]. Smooth the inlets rather than [cramming lines in](https://www.fantasticmaps.com/tag/sea/) [V].
- **One water, two dresses:** the engraved lines should drift on the same flow field, so the river never stops moving between eras [I].

### Fields, shadow, cloud
- **Long lots:** use distance along the river, divided by strip width, to number each strip. Random tint per number, slight curve, furrows running away from the bank [I].
- **Cloud shadow:** one soft noise texture sliding over the land, darkening sun only. Crusader Kings 3 [added these in 2025](https://devtrackers.gg/crusader-kings/p/3c2f2816-dev-diary-177-a-fresh-coat-of-paint), with a switch to turn them off [V].
- **Cloud you pass through:** [takram's clouds](https://github.com/takram-design-engineering/three-geospatial) (MIT) are the real thing for three.js. Its author got 36 to 53 fps on an iPhone 13 at low quality, and suggests a sky picture if that's too slow [V].
- **Our version:** three or four large soft cards at two heights that fade as the camera nears, plus [height fog](https://iquilezles.org/articles/fog/) with a one-line formula [I]. It's thin cloud, so nobody will miss the volume.

## 3. One look into another, with no seam

### Who's done it
| Piece | What they do | What to take |
|---|---|---|
| [Civilization VI](https://digitaltrends.com/gaming/art-civilization-vi) | Unseen land is an old map. As you approach, sketches "melt" into real ground, and drawn trees stand beside real ones [V] | The same tree in both looks, at the same spot |
| [Crusader Kings 3](https://gamewatcher.com/news/crusader-kings-3-map) | Zoom out and the land becomes a paper map on a table [V]. Pop-in between modes took [about five years to smooth](https://devtrackers.gg/crusader-kings/p/3c2f2816-dev-diary-177-a-fresh-coat-of-paint) [V] | It's hard. Never swap modes: blend one world |
| [Game of Thrones titles](https://www.artofthetitle.com/title/game-of-thrones/) | Tilting up asked "what's beyond the map?", so they put the world inside a sphere lit by a sun [V] | Design the edge before the camera. Ours is blank paper in haze |
| [Powers of Ten](https://en.wikipedia.org/wiki/Powers_of_Ten_(film_series)) | One steady rate: ten times wider every ten seconds [V] | Constant rate hides joins between sources |
| [Han and Hoppe, 2010](https://www.cs.columbia.edu/cg/continuity/index.html) | Put the fine picture's detail into the coarse one, keeping its color, so zooming doesn't ghost [V] | Match structure first, then color |
| [French mapping institute, 2015](https://isprs-annals.copernicus.org/articles/II-3-W5/507/2015/isprsannals-II-3-W5-507-2015.pdf) | Found plain image blending "insufficient" between photo and map. They interpolate color and texture separately [V] | Confirms: no crossfade |

### Our method: shade becomes ink
A crossfade shows two half-pictures. Instead, each part of the picture hands its job to the next one, at its own time.

1. **Strokes start in the darkest shadows.** They thicken from nothing, so nothing pops.
2. **The paint gives up its shadow as the ink takes it over.** Total darkness stays the same.
3. **Color drains from ridges first and valley floors last,** along a ragged edge like a wash drying.
4. **Water goes last.** Blue thins to a wash, then to drifting lines.
5. **Then the strokes thin out** where records do, and there's paper.

**Never moves:** land shape, river line, light direction, stroke position. Only the materials change.

### What I tested [V]
A made-up family river, about 1,500 px square, computed on the CPU as stills. No WebGL, no motion, no phone.

- **It works in the middle.** At the halfway band you see green land, blue water and pen strokes together, and it reads as a hand-colored engraving. A plain crossfade beside it goes gray and foggy there.
- **Failed: smearing noise downhill.** The usual shader shortcut gives blotches and fused black areas. Don't re-run it.
- **Failed: a tidy branching layout.** Even spacing looked like a tournament bracket carved in clay. Fanning out by number of ancestors, with missing parents left out, looked like country.
- **Cost:** about 85,000 strokes for the full view. That should suit instanced drawing [I], but it needs a phone test [U].
- **Still wrong:** strokes clump in hollows, the picture's border filled with ink, and the ink started too close to home. Old's ink-fading fixes the first.
- **Files:** the test stills were scratch and aren't in the repo.

## 4. Lettering

- **Water leans, land stands.** Italic for rivers is the old habit, because [its curve suggests flow](https://en.wikipedia.org/wiki/Typography_(cartography)) [V]. So a family line is italic along its river, and a town is upright.
- **Rivers: follow a smoothed curve,** on a fairly straight stretch, set tight. Imhof advised [against spreading letters along a line](https://en.wikipedia.org/wiki/Typography_(cartography)), but for spreading them across a region [V]. The 1858 chart breaks this for one great river, and it's glorious [I]. Allow it once, for the main stem.
- **Repeat the name above a big join.** Ordnance Survey says to [repeat along long rivers, near large tributaries](https://docs.os.uk/more-than-maps/geographic-data-visualisation/guide-to-cartography/text-on-maps) [V]. For us that's the surname, once per marriage.
- **Only name a river much longer than its name** ([Turner, via Red Blob](https://www.redblobgames.com/blog/2024-08-20-labels-on-maps/)) [V].
- **Halos match the ground, not white,** and stay small [V, typography page]. Better still, stop the hachures short of each letter, as an engraver would [I].
- **Size means importance,** in three or four clear steps [I]. For us, importance is closeness to you and how much we know. Never wealth.
- **Names on the bank at right angles,** portolan style, suit a crowd of children [I].
- **How to curve it:** place and turn each letter on the path. Set it on the baseline when the curve opens one way and [on the letter tops for the other](https://www.redblobgames.com/blog/2024-10-09-sdf-curved-text/), or the tops collide [V]. [Troika](https://github.com/protectwise/troika/tree/main/packages/troika-three-text) (MIT) draws sharp text in three.js, but its curve is only a [cylinder](https://cdn.jsdelivr.net/npm/troika-three-text@0.52.4/README.md) [V]. We place the letters ourselves.
- **Tilted views:** lay river names on the land, and keep people's names facing the reader. Labels under 14 px switch off [I].

**Open typefaces.** Google Fonts lists all of these under the OFL [V]. The matching is my view [I].

| Where | Face | Why |
|---|---|---|
| Far past, rivers | [IM Fell DW Pica](https://fonts.google.com/specimen/IM+Fell+DW+Pica) italic | Real worn metal type |
| Engraved years, rivers | [Playfair Display](https://fonts.google.com/specimen/Playfair+Display) italic, [Bodoni Moda](https://fonts.google.com/specimen/Bodoni+Moda) at large sizes | Thin and thick, like a burin |
| Regions | [Cinzel](https://fonts.google.com/specimen/Cinzel) capitals, wide | Carved, holds up when spread |
| Near you | [Libre Franklin](https://fonts.google.com/specimen/Libre+Franklin) | Plain road-map voice |
| All reading text | [Newsreader](https://fonts.google.com/specimen/Newsreader) | Has optical sizes, stays legible |

Bodoni Moda and Newsreader each carry an optical-size setting [V], so thin strokes can thicken as letters get small. Use that instead of swapping faces mid-zoom.

## 5. Art direction worth learning from

- **[O Pioneer titles](https://www.stashmedia.tv/?p=99297), Coat of Arms, 2023.** Closest to us. Appalachian terrain built from map data, dressed in old-map textures and dusty sepia, with grand views cut against close-ups of each person's own tool [V]. **Take:** at the lowest height, land gives way to one object that was theirs. **Leave:** sepia everywhere.
- **[The New World titles](https://inreviewonline.com/2025/01/06/waiting-on-america-terrence-malicks-the-new-world/), 2005.** Ships and maps under a swelling score [V]. John Smith's maps of Virginia's rivers are animated [S]. **Take:** open with rivers drawing themselves from the sea inland. Ours draw from you, upstream.
- **[Game of Thrones titles](https://www.artofthetitle.com/title/game-of-thrones/), Elastic, 2011.** Everything had to look like wood, metal and leather "human hands" had made, filmed with a real camera's limits [V]. **Take:** ink, paper and paint as materials with rules. **Leave:** towns rising on gears. It's been copied to death [I].
- **[Okami](https://en.wikipedia.org/wiki/%C5%8Ckami), 2006.** A cursed, drained land you restore, in ink-wash style [V]. **Take:** when a relative adds a photo or a fact, color seeps back into that valley, and it stays. This could be the best idea here [I].
- **[Kentucky Route Zero](https://www.pcgamer.com/uk/welcome-to-the-zero-the-making-of-kentucky-route-zeros-open-road), 2013 to 2020.** They dropped a realistic drive for a bare line map, and the hum of the engine rises and falls with your speed [V]. **Take:** river sound that changes with height and era.
- **[Valles Caldera table](https://ideum.com/portfolio/valles-caldera-interactive-projection-map-table), Ideum.** A 12-foot carved relief map with history projected on it, and a timeline you drag. Every hour the shades close for an eruption [V]. **Take:** one land that holds still while time washes over it, and one rare big event.
- **[River Runner](https://www.mapbox.com/blog/river-runner-how-i-built-it), Sam Learner, 2021.** Follow a raindrop to the sea. Raw river bends made people sick, so he averaged the path, set the camera near 70 degrees and tied speed to height [V]. **Take:** all three rules, for riding the river home. [GPL-3](https://github.com/sdl60660/river-runner), so learn from it and don't copy [V].

## 6. Three complete directions

### A. The Watershed
- **Idea:** you live where the water arrives. Everyone who led to you is upstream.
- **Palette:** near: sky `#73B2E6`, meadow `#C2C987`, lit ridge `#E6D79A`, shadow `#5B5478`, water `#5FA8D8`. Far: paper `#EFE5C8`, ink `#38322F`, one faded wash `#C4C585`.
- **Light:** low sun from the upper left, always. Near you it's golden and casts shadows. Far back it lives on only as which side of a hill has more ink.
- **Water:** flowing blue with a few chosen glints, then engraved lines drifting the same way. Width is how many known ancestors feed it.
- **Lettering:** surnames in italic along the rivers, homes upright, Franklin near you turning to Playfair, then Fell.
- **Aging:** paint, then paint and pen, then pen with a little wash, then pen, then paper. Steered by year, broken up by terrain so it never makes a straight line.
- **High:** the whole basin, mountains on the horizon in haze, your surnames as rivers, cloud shadow crossing.
- **Middle:** one valley. Two rivers meet at a marriage, homes on the banks, that era's pen or paint filling the screen.
- **Low:** one bank, one house, one name, the strokes big enough to see the hand. Their photo or record opens here.
- **Hardest:** strokes that stay steady while you zoom, on a phone.

### B. The Long Lots
- **Idea:** the family is farmland along a river. Each life is a strip, as long as the life was. Brothers and sisters lie side by side.
- **Palette:** near: Yoshida gold `#E4C861`, leaf `#658B49`, moss `#9AA754`, brick `#A95C48`. Older: rose `#C57F84` and slate `#6F899D` on `#F7EBD2`. Oldest: vellum `#D2D0C7`.
- **Light:** morning, raking across furrows. Flat and shadowless once it's a survey.
- **Water:** calm and wide, then lines along the flow. Old courses stay as Fisk ribbons `#D88978`, `#C4C585` for moves and lost branches.
- **Lettering:** a name runs the length of its strip. The river takes huge spaced capitals.
- **Aging:** aerial photo quilt, tinted lithograph, hand-washed survey, bare chart with names on the shore.
- **High:** a glowing quilt, about like a plane window. **Middle:** a row of siblings, crops differing by what's known. **Low:** furrows become the lines of their record.
- **Hardest:** making it feel vast. It's flat, it can turn into a bar chart, and it borrows from plantation maps.

### C. The Lit Delta
- **Idea:** night from orbit. One couple upstream, everyone alive now out along the shore as lights.
- **Palette:** water `#030336`, moss `#5F7A3E`, gold `#AD9450`, violet `#492B79`, lamps `#FFD9A0`. Past: gold line `#998550` on near black.
- **Light:** it comes from people. Living ones glow. The land is moonlit from the upper left.
- **Water:** black glass with slow light moving down to the sea.
- **Lettering:** small, pale, wide capitals. Italic in the channels.
- **Aging:** satellite color, moonlit brown photograph, gold line on dark vellum, stars with no lines.
- **High:** a branching shape of light. **Middle:** one channel splitting into children. **Low:** a lit window on a bank.
- **Hardest:** not looking like every dark space tree already made. [Lane D](05-best-walks-through-time.md) found a star-field one. It also runs time the other way: you're one light among many, not where it all arrives.

## The pick: A, with one thing from each of the others

- **The past looks different because it's made differently,** not because it's tinted. That's the user's bar, and it's the only one of the three where the change itself is the show.
- **Its worst risk is the one I tested,** and the still held up.
- **It fits the honesty rules.** Less known means less drawn. Blank paper with "We checked two church books" is accurate mapmaking.
- **From B:** strips on the banks for brothers and sisters. This plugs the river's hole: the main water is your direct line, and siblings live on its banks. A cousin's branch leaves as a side channel in Fisk colors, clearly running somewhere else.
- **From C:** night. After dark, homes of living relatives light up. Save it for a second visit.
- **From Okami:** color seeping back when someone adds what they know.

**What it could get wrong**
- **Landscape isn't geography.** These hills are invented. Say once, early: "This land is made from your family, not from a map." Use real places only at the lowest height.
- **Old isn't always engraved.** The look follows the year, not wealth or country, and hachures are a European habit. If a line leads somewhere with its own map tradition, use that one.
- **Beautiful and unreadable.** Test names on a phone at each height before adding more terrain.

**Build these three first, in order**
1. Strokes on one valley in WebGL, zooming on a real phone. If they shimmer, bake them as tiles per zoom, as Old first did.
2. The five-step change under a moving camera, next to a crossfade.
3. A lopsided real-shaped tree: one side ten generations deep, the other two.

## Dead ends and gaps
- **Refused, so I left them:** shadedrelief.com, loc.gov collection pages, Esri's blog, Criterion, Roger Ebert, Slant, CodePen, Nichibunken's Yoshida database.
- **Imhof's lettering paper** is paywalled. His rules here come through Wikipedia, Ordnance Survey and Red Blob.
- **[Real-Time Panorama Maps](https://diglib.eg.org/handle/10.2312/npar2017a06)** (2017) copies Berann's style live. The PDF download failed twice, so only its summary is known [S]. Worth getting.
- **No Firaxis or Paradox account of the actual shader** turned up. What they show is public, how they coded it isn't.
- **I didn't watch any title sequence or play any game here.** Those lines rest on the linked pages.
- **Not measured:** any phone or TV, any frame rate of ours, any motion.

## What this means for the next step
The look can be decided now. The one open technical question is steady pen strokes under zoom on a phone, and that deserves a day before anyone polishes terrain.
