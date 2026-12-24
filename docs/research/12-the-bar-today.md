# The bar today: interactive web work, 2025 and 2026

Checked 2026-12-24. Question: where is the bar for interactive web work, what can a browser do now that it couldn't two years ago, and what would it take to stand beside the best?

**Marks**
- **[V]** I opened the page, release note, bug or data file and read it. Long pages were read through a tool that pulls out answers, so check a quote before publishing it.
- **[S]** Search summary only.
- **[I]** My inference or arithmetic.
- **[U]** Unverified.

**The big limit: I didn't open a browser.** What each piece looks and feels like comes from its maker's or a reviewer's account. I didn't steer any of them. Their frame rates are the makers' own numbers unless I say otherwise. Someone should spend an hour on a real phone with the five at the end.

## The short answer

- **The bar is a small, finished world that opens fast and answers your hand.** The best are 6 to 20 MB, run on phones, and hold one look all the way through.
- **3D by itself doesn't impress anyone now.** One tracker says [57 of 389](https://threejsresources.com/state-of-threejs) changes in a recent three.js release credit an AI agent [V], and flight sims and driving games are common solo projects [S].
- **I found nothing that joins a steerable overview to real people and real evidence.** That's our opening [I].
- **The hard evidence on older people is blunt.** In a 30-person study, people aged 70 to 93 liked the 3D museum's looks best, and [only 3 could follow](https://ceur-ws.org/Vol-1352/paper2.pdf) the guide through it [V].
- **Keep the classic WebGL renderer** from report 06. New browser features should be extras, never the floor.

## 1. The 20 strongest

Every live link answered on 2026-12-24 except Size of Life, whose site refused my request, so it's judged from reviews. Paperlab's link goes to its code. The demo is [here](https://paperlab.nawwara.studio).

### Worlds you steer

| # | Piece and maker | What you do and see | The one technique | Case study or source |
|---|---|---|---|---|
| 1 | [Messenger](https://messenger.abeto.co/), Abeto, 2025 | Walk a tiny round planet delivering mail while other players wave | The world curves away, so there's never much to draw. [5.7 MB to start](https://webgpu.com/showcase/messenger/), 17.5 MB at most [V] | [Short interview](https://www.commarts.com/webpicks/messenger) [V]. No source. [Developer Site of the Year](https://www.awwwards.com/annual-awards/winners) [V] |
| 2 | [Bruno's portfolio](https://bruno-simon.com/), Bruno Simon | Drive a toy truck through a small world with weather, seasons and night | One texture holds all the scene's colors, and [78,400 grass blades](https://www.awwwards.com/brunos-portfolio-case-study.html) are one triangle each [V] | Case study, and [MIT source](https://github.com/brunosimon/folio-2025) [V] |
| 3 | [Shopify skate park](https://bfcm.shopify.com/skate), 6 people, 2026 | Skate with strangers under a globe of live orders. The game lands your tricks for you | One shader draws most surfaces, so there are few textures. [Under 20 MB](https://browsergaming.com/games/shopify-bfcm-skate/) [V, secondary] | [Showcase page](https://webgpu.com/showcase/threejs-skate-park-shopify-bfcm-2026/) [V]. The maker's thread was closed to me |
| 4 | [False Earth](https://false-earth.mingjyunhung.com/), Ming Jyun Hung, 2026 | Walk an astronaut through endless grass that parts around you | The graphics chip decides what to draw, and [about 80%](https://tympanus.net/codrops/2026/04/21/false-earth-from-webgl-limits-to-a-webgpu-driven-world/) of blades are skipped [V] | Case study and MIT source [V] |
| 5 | [Icare](https://www.icare-game.world/), WithLore, 2026 | Explore dream worlds as Icarus and return lost tools | Splat scenes [stream in by detail](https://www.worldlabs.ai/case-studies/icare). Three people, about two months [V] | Vendor case study. No phone numbers |
| 6 | [The Spark](https://spark.ethanchiu.io), Ethan Chiu, 2026 | Watch or play a short film with a jet, a storm and an ink world | The next world [loads and warms up](https://tympanus.net/codrops/2026/12/22/the-spark/) while this one plays [V] | Case study, no source |

### Flying over something huge

| # | Piece and maker | What you do and see | The one technique | Case study or source |
|---|---|---|---|---|
| 7 | [All books, by ISBN](https://phiresky.github.io/isbn-visualization/), phiresky, 2025 | Start above two billion slots and dive until you're reading spines on a shelf | Each level of zoom shows a different kind of thing, and the shelf [fades in](https://github.com/phiresky/blog/blob/master/posts/2025/visualizing-all-books-in-isbn-space.md) between two levels [V] | Full write-up and source [V] |
| 8 | [Isometric NYC](https://isometric.nyc/), Andy Coenen, 2026 | Drag and zoom a pixel-art New York | [About 40,000 tiles](https://cannoneyed.com/projects/isometric-nyc) in an ordinary deep-zoom viewer [V] | Write-up and MIT source [V] |
| 9 | [California Relief Maps](https://californiareliefmaps.com/), Peekabui, 2026 | A flat old survey sheet whose land rises. Tilt it, and turn the sun | [The margins stay flat](https://californiareliefmaps.com/) while the land lifts, so it's still a sheet of paper [V] | None |
| 10 | [Europa Clipper](https://journeytoeuropa.com/), Jack Carroll, 2026 | Follow a spacecraft from bolt to planets | [Solid line flown, dashed line planned](https://webgpu.com/showcase/europa-clipper-the-long-way-there/), and line widths fixed in screen pixels [V] | Showcase page only |

### Real pictures and real people

| # | Piece and maker | What you do and see | The one technique | Case study or source |
|---|---|---|---|---|
| 11 | [197 Historias](https://www.197historiasilustradas.com/), ++hellohello, 2026 | Drag a field of portraits, open one, read and hear a life | The grid is plain HTML that wraps, so it stays readable. [90% of samples](https://tympanus.net/codrops/2026/12/21/197-historias-ilustradas/) near 59 frames a second or better while dragging [V] | Case study [V]. Report 05 has a hands-on read |
| 12 | [Size of Life](https://neal.fun/size-of-life/), Neal Agarwal, 2025 | Step from DNA up to a forest, one painted creature at a time | [60+ hand paintings](https://laughingsquid.com/size-of-life/) over five months, and a cello score that [grows with the size](https://waxy.org/2025/12/neal-funs-size-of-life/) [V] | None found |
| 13 | [Tracing Art](https://www.getty.edu/tracingart/), Getty and Resn, 2025 | Follow a painting from owner to owner | [Hundreds of artworks](https://www.awwwards.com/tracing-art.html) form a sphere, then single works get told [V] | Short case study |
| 14 | [The Talking Museum](https://artsandculture.google.com/experiment/the-talking-museum/XAHyUTtHIxB_tw), Google and Lex Fefegha, 2026 | Turn an object in your hands and ask it questions | [190+ scanned objects](https://blog.google/company-news/outreach-and-initiatives/arts-culture/the-talking-museum-museum-memory/) with hotspots [V]. An AI answers, which we shouldn't copy | None |

### One look, or one object, held all the way

| # | Piece and maker | What you do and see | The one technique | Case study or source |
|---|---|---|---|---|
| 15 | [What the Rain Saw](https://whattherainsaw.byholm.co/), Canberk Polat, 2026 | Move through a city stopped at 21:47:03, painted in oils as you watch | Brushstrokes [stick to the scene](https://tympanus.net/codrops/2026/12/02/what-the-rain-saw/) and carry over from the last frame, so paint doesn't crawl [V] | Detailed case study |
| 16 | [Zero](https://why.zero.university/), Bunq Labs, 2026 | Draw a zero to get in. Press and hold to break glass | [Over 1 GB to under 10 MB](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/) [V] | The best performance write-up here |
| 17 | [Renaissance Edition](https://www.shopify.com/editions/winter2026), Shopify, Dec 2025 | Scroll through paintings with depth | Layered paintings moved by an animation tool [the designers held](https://rgd.ca/hiring-designers/award-winners/2026-in-house-award-winners/the-renaissance-edition) [V] | Award entry. 70% of visits were phones |
| 18 | [Oryzo](https://oryzo.ai), Lusion, 2026 | A joke product page for a cork coaster on a desk that looks filmed | Splats for the props only, [78,233 on desktop](https://blog.lusion.co/oryzo-bts-part-2-7-3d-design-and-motion-graphics) and 44,683 on phones [V] | Three-part making-of |
| 19 | [Paperlab](https://github.com/NourMtir0722/Paperlab), Noor Mtir, 2026 | Peel, fold, roll and burn a sheet of paper | The sheet [bends without stretching](https://tympanus.net/codrops/2026/10/18/real-folds-real-fire/), so it reads as paper [V] | Case study. Apache 2.0 [V]. **We could use this** |
| 20 | [Songs of Hyrule](https://ocarina.thibaut-lefrancois.com/), Thibaut Lefrançois, 2026 | Play an ocarina that leans and bounces with each note | One press gets [sound, movement and progress](https://gamedevjs.com/articles/songs-of-hyrule-threejs-game-polish/) at once [V] | [Case study](https://tympanus.net/codrops/2026/10/27/songs-of-hyrule-from-a-fans-idea-to-a-three-js-mini-game-in-a-few-days/). Built in about three days |

**Just missed**
- [Daiki Fujita](https://tympanus.net/codrops/2026/12/09/daiki-fujita-portfolio-2026/): one site with a calm way and a dream way to read it. That's a good model for relatives and gamers sharing a site [V].
- [Kartboard](https://webgpu.com/showcase/kartboard-racer/): a quick test at startup picks the quality level [V].
- [Emotion Agency](https://tympanus.net/codrops/2026/12/18/emotion-agency/): every page is a place in one world, and the loader shows once a visit [V].
- [Cleared by Fire](https://peabodyawards.com/award-profile/cleared-by-fire/), The New Yorker: rebuilds conflicting accounts in 3D and won a Peabody [V]. A contributor [dates it 2024](https://sonnycirasuolo.com/work/cleared-by-fire), so it's outside the window. Worth a look for how it handles accounts that disagree.
- The [2025 Site of the Year](https://www.awwwards.com/annual-awards/winners) was Lando Norris [V]. It's a marketing site, so I left it out. I found no 2026 winner yet [S].

## 2. What changed in the browser

Versions come from [MDN's data](https://unpkg.com/@mdn/browser-compat-data/data.json), dated 2026-12-17 [V]. Current then: Chrome 159, Safari 27.3, Firefox 162.

| Feature | Chrome | Safari, Mac and iPhone | Firefox | Safe for a mixed family? | What it opens for us |
|---|---|---|---|---|---|
| WebGPU | Desktop 113, Android 121 | 26 | Windows 141, Apple Silicon 145 to 147. No Linux, Intel Mac or Android | **Extra only** | Far more grass, dust or names moving at once |
| Page to page transitions | 126 | 18.2 | 162 | **Yes.** Missing means a plain page change | A photo grows from the tree into its page, with no 3D |
| Same-page transitions | 111 | 18 | 144 | **Yes** | The same, inside one page |
| Scroll-driven animation | 115 | 26 | 159 | **Yes, as decoration** | A timeline that moves with the finger, no library |
| HTML in canvas | 157 | No | No | **No** | Real, selectable text on a 3D object |
| AVIF pictures | 85 | 16.4 (iPhone 16.1) | 93 | **Yes** | Small photo files |
| JPEG XL pictures | 155 | 17, no animation | 158 | **Not alone.** Missing in Edge and Samsung | Keeping scans as smaller masters |

**WebGPU**
- **Reach:** [86.7% full](https://caniuse.com/webgpu), 88.5% with partial [V]. One tracker puts [WebGL 2 at 97.3%](https://threejsresources.com/state-of-threejs) [V].
- **This settles a question in report 06.** Can I Use still lists Firefox as off. MDN's data names the exact versions and bug numbers where it turned on, so I trust MDN [I]. It's on for Windows and Apple Silicon.
- **Safari was rough.** A flicker bug wasn't fixed until [Safari 26.4](https://bugs.webkit.org/show_bug.cgi?id=301627) in March 2026 [V].

**three.js and its new shader language (TSL)**
- **It's real now.** The skate park, Kartboard and The Spark all ship on it.
- **It's still moving.** A tracker says the WebGPU side changed in [every release since r181](https://threejsresources.com/state-of-threejs) [V].
- **A bad iPhone bug was fixed this month.** Preparing a 650-object scene took [93 seconds on an iPhone](https://github.com/mrdoob/three.js/issues/35932), against 2.3 with a workaround [V]. The older-browser path in the same renderer took 86. The fix is tagged for r188, out [December 21](https://github.com/mrdoob/three.js/releases) [V].
- **It falls back to WebGL 2** [by itself](https://threejs.org/docs/pages/WebGPURenderer.html) [V], but old-style custom shaders reportedly don't carry over [S].
- **Our call:** stay on the classic renderer, pinned. Nothing in the plan needs a million particles. Look again in mid-2027 [I].

**Gaussian splats**
- three.js got its own splat loader in [r186](https://github.com/mrdoob/three.js/releases/tag/r186), September 2026 [V]. One object no longer needs a second library.
- Spark streams big scenes: a rough [64,000-splat version](https://worldlabs.ai/blog/spark-2.0) shows first, then detail fills in. Ten million splats still run 200 to 250 MB [V].
- **Safe?** One small object under about 80,000 splats, yes, going by Oryzo [I]. A whole house, only as an extra.
- **The lesson from Oryzo:** Lusion tried 900,000 splats for the whole scene and [still saw flaws](https://blog.lusion.co/oryzo-bts-part-2-7-3d-design-and-motion-graphics) in flat wood and fine lines [V]. Use splats for lumpy things and photos for flat ones. A Bible is a splat. A letter is a picture.

**HTML in canvas**
- On by default since [Chrome 157](https://developer.chrome.com/blog/html-in-canvas) [V]. WebKit marked it ["support"](https://github.com/WebKit/standards-positions/issues/630) on December 7 [V], but hasn't shipped it. [Mozilla's position](https://github.com/mozilla/standards-positions/issues/1076) is still open [V].
- **Our call:** iPhones don't have it, so don't design around it. Lay ordinary HTML text over the canvas.

**Page transitions, one catch:** MDN says Samsung's browser has them since 28. [Can I Use](https://caniuse.com/cross-document-view-transitions) says it doesn't [V]. It fails softly either way.

**Very large pictures**
- **Tiles, not one big file.** [OpenSeadragon 6](https://github.com/openseadragon/openseadragon/releases) now uses the graphics chip where it's safe, recovers when the phone drops it, reads AVIF, and fixed touch jumps [V]. Isometric NYC runs on it.
- **Tiles work from a plain folder.** The ISBN site is [only static files](https://github.com/phiresky/blog/blob/master/posts/2025/visualizing-all-books-in-isbn-space.md), at about 100 KB a tile [V]. That suits a private site with no server.
- **On the graphics chip, file size isn't memory.** A 2048-pixel square costs [about 16 MB](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/) however small the download was [V]. The KTX2 format stays compressed there.
- **Our sum:** 1,000 photos at 128 pixels fit on four 2048 sheets. That's 64 MB plain, or roughly 8 to 16 MB in KTX2 [I]. The whole family from above fits on an old phone.

## 3. How the makers work

**Tuning feel**
- **Pick a number, then halve it.** Zero's glass snaps color back in about 200 ms. At 400 ms it ["felt noticeably less impactful"](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/) [V].
- **Time sound to the frame.** Zero's shatter plays on the [first frame drawn broken](https://bunqlabs.com/insights/codrops-case-study-zero-engineering), not on a timer [V].
- **One tempo.** Emotion Agency runs nearly every move at [0.618 seconds](https://tympanus.net/codrops/2026/12/18/emotion-agency/) [V].
- **Zoom is felt as a ratio, not a distance.** A photo map measured its old zoom doing [62% of the change](https://github.com/KlaraGraff/moments-photo-memory/pull/194) in the last 15% of the time. The fix gives each doubling an equal share, rises out on long hops, and lasts 0.6 to 1.6 seconds [V].
- **Let people interrupt.** The standard zoom path [isn't smooth](https://arxiv.org/pdf/1801.09358) if you change your mind midway, and a 2018 paper gives one that is [V].
- **Tune live, then get friends in.** Songs of Hyrule was adjusted [by ear and by eye](https://tympanus.net/codrops/2026/10/27/songs-of-hyrule-from-a-fans-idea-to-a-three-js-mini-game-in-a-few-days/) in a debug panel, then tried by about ten friends [V].
- **Expect many passes.** The skate level took [over 300 versions](https://browsergaming.com/games/shopify-bfcm-skate/) [V, secondary]. One engineer spent [400 hours](https://shopify.engineering/2025-bfcm-live-globe) on Shopify's 2025 pinball table [V].

**Loading without a bar**
- **Give them something to do.** Zero asks you to draw a circle. [Chasing the Moment](https://tympanus.net/codrops/2026/10/12/chasing-the-moment/) hands you a paper ticket that curls as it loads and asks "with sound or without" [V]. That also gets the tap that phones need before sound.
- **Reuse what you've loaded.** 197 Historias fetches portraits during its intro, at the [same sizes](https://tympanus.net/codrops/2026/12/21/197-historias-ilustradas/) the grid needs [V].
- **Blurred first, sharp later.** It also stops fetching sharp pictures once you pass two a second [V].
- **Feed the graphics chip slowly.** Zero cuts big pictures into 256-pixel squares and [sends one a frame](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/), since one big upload can freeze for 50 ms [V].
- **Prepare shaders early.** On Emotion Agency that cut one wait from [1,555 ms to 1.5](https://tympanus.net/codrops/2026/12/18/emotion-agency/) [V].
- **Never go blank.** Messenger is small, and some players still sat on a [white screen](https://news.ycombinator.com/item?id=45396441) with no word of what was happening [S].

**Staying at 60**
- **Budget first.** "Performance was a decision [made in the first week](https://bunqlabs.com/insights/codrops-case-study-zero-engineering), not a fix at the end" [V]. Sixty frames a second is 16 ms each.
- **Step down on a rule.** Zero drops quality when frames average [over 22 ms](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/) and raises it under 12. The Rain Saw [never goes back up](https://tympanus.net/codrops/2026/12/02/what-the-rain-saw/), because people notice the change. I'd copy the second [I].
- **Lower sharpness before smooth edges.** Jagged edges are ["the most visible loss"](https://tympanus.net/codrops/2026/12/18/emotion-agency/) [V].
- **Bake the light.** Shopify's pinball table is [mostly baked](https://shopify.engineering/2025-bfcm-live-globe), and doing the physics flat cut that step from 2 ms to 0.2 [V].

**Phones**
- **Test on a bad one all along.** Zero used a four-year-old budget Android, reported at [50 to 60 frames](https://bunqlabs.com/insights/codrops-case-study-zero-engineering) [V]. The skate team kept [several phones plugged in](https://browsergaming.com/games/shopify-bfcm-skate/) [V, secondary].
- **Cut the decoration, keep the story.** The Rain Saw goes from 40,000 drops to 12,000 and holds the brushstrokes still [V].
- **Release what you leave.** Each case study on Emotion Agency left [about 20 MB](https://tympanus.net/codrops/2026/12/18/emotion-agency/) behind until phones reloaded the page [V].
- **Weak chips quit.** The Rain Saw's first version [lost the picture](https://tympanus.net/codrops/2026/12/02/what-the-rain-saw/) seconds in on one cheap phone [V]. We need a plain version to land on.
- **Awards don't mean fast.** Outside tests put Oryzo's main picture at [48 seconds](https://dappasol.com/guides/3d-website-examples/) on a simulated phone, and Messenger's at [28](https://www.topwebsiteagencies.com/blog/3d-website-examples) [S]. We can beat award winners on speed.

## 4. What now reads as AI-made or template-made

The best source is Anthropic's own [design instructions](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) for Claude, which list its habits [V]. Most other lists come from people selling a fix, so I kept what several agree on.

| Habit | Who says so | Our risk |
|---|---|---|
| Warm cream page, high-contrast serif, terracotta accent | Anthropic, [Falia](https://falia.co/en/insights/web-design/spot-ai-built-website/) [V] | **Highest.** It's where every heritage site drifts |
| Near-black with one bright accent | Anthropic, Falia [V] | High. It's also the star-field family tree from report 05 |
| Newspaper look with hairlines and square corners | Anthropic, Falia [V] | High for a records page |
| Small spaced capitals above every heading, "A · B · C" lines, arrows on links, tiny monospace labels | Anthropic [V] | High on captions |
| One italic or colored word in a headline | Anthropic [V] | Medium |
| 01 / 02 / 03 on things that aren't a sequence | Anthropic [V] | Medium. Generations are a real sequence |
| Identical rounded cards, one soft shadow | Anthropic, [a designer's linter](https://dev.to/polydraft/every-vibe-coded-site-looks-the-same-i-wrote-a-linter-for-the-default-look-2g0p) [V] | Medium for people |
| Purple gradients, glow, frosted glass | [Živilė Ma](https://aimadethis.substack.com/p/why-all-vibecoded-designs-look-the), Falia [V] | Low |
| Everything fades up as you scroll | Anthropic, [MotionKit](https://motionkit.io/blog/web-animation-trends-2026) [V] | High |
| Hijacked scroll and fake loading screens | MotionKit [V] | High |
| Fluid effects, slow loads, too many effects, dense text | Jurors at the [three.js conference](https://muz.li/blog/threejs-conf-paris-2026/) [V] | Medium |

- **What experts say to do instead:** a speaker at that conference said immersive work needs ["better staging"](https://tympanus.net/codrops/2026/09/10/inside-the-first-three-js-conference-in-paris/), not more spectacle [V]. Another said real-time 3D ["doesn't have to look like 3D"](https://muz.li/blog/threejs-conf-paris-2026/) [V].
- **My additions, no source:** floating low-poly islands, particles that gather into a face, and a slow drift through fog with piano [I].
- **The way out:** take color and type from the family's own things. A real letterhead, a mill's ledger or a kitchen wall gives a palette no model would pick [I].

## 5. Who struggles, and with what

| Who | What happened | Source |
|---|---|---|
| 30 people aged 70 to 93, most new to technology | **Guided, nothing to press:** 25 could name what they saw. **Turning pages to keep up:** 14 of 30 managed. **Moving in 3D:** 3 of 30. They still ranked 3D the best looking. None wanted to visit alone | [Museum study](https://ceur-ws.org/Vol-1352/paper2.pdf) [V]. Older, and some were frail |
| 6 people aged 60 to 70 in a headset museum | 5 asked things like "Where am I?" One wanted to say what she was after and be led there | [Workshop](https://arxiv.org/pdf/2410.15092) [V] |
| People new to 3D games, older ones above all | Got puzzled moving a figure, sometimes couldn't finish, and preferred automatic movement | [2014 study](https://www.jucs.org/jucs_20_7/first_person_locomotion_in.html) [S] |
| 20 older and 20 younger adults | Touch suited older people: 35% faster than a mouse, with errors at 0.75% against 4.18%. A pinch took 1.88 s against 1.13 | [Touch study](https://faculty.washington.edu/wobbrock/pubs/chi-13.04.pdf) [V] |
| Older people who'd never used a tablet | Tap worked 78% of the time, drag 45%, pinch 24% | [Tablet study](https://link.springer.com/chapter/10.1007/978-3-319-67744-6_8) [S]. The page wouldn't load |
| Ordinary players of Messenger | At least six reported motion sickness. Many blamed a camera they couldn't control. Others got stuck in corners or never worked out how to deliver | [Discussion](https://news.ycombinator.com/item?id=45396441), 2,131 points [V] |
| Ordinary people on scroll-hijacked pages | Got lost, left or refreshed. Worse on phones. A fixed menu helped | [NN/g, 2023](https://www.nngroup.com/articles/scrolljacking-101/) [V] |

- **Messenger's lesson cuts both ways.** Its makers [automated the camera](https://www.commarts.com/webpicks/messenger) to help non-gamers [V], and that camera drew the most complaints. Automatic is right when the site picks the destination. It's wrong when it fights a person who's steering [I].
- **Gap:** I found no 2025 or 2026 study of older people using a 3D website, a zooming family tree or a web map. Our own relatives are the test.

**So for us [I]**
1. **A tap does everything.** Pinch and drag are shortcuts, never the only way.
2. **"Take me there" is the main control.** Tap a person or pick a name, and the site flies you.
3. **A guided walk needs no hands,** and works with a grandchild holding the phone.
4. **"You are here" and "Back to everyone" stay on screen,** in words.
5. **The camera never turns by itself while someone is dragging.**

## The five that set the bar

1. **Messenger: a whole world that feels finished.** It does complete better than the rest. Shaders, controls and camera were built by hand, it starts at about 6 MB, and one player ran it on a four-year-old cheap Android. It falls down on the camera.
2. **All books, by ISBN: from everything to one thing.** It does scale better than the rest. The view changes meaning as you dive, from countries to publishers to a shelf to a barcode, and it's a folder of files with no server. It's closest to our flight over the family. Nothing in it moves you.
3. **197 Historias: people first.** It does dignity better than the rest. Its rule is that every interaction ["should bring you closer to a person"](https://tympanus.net/codrops/2026/12/21/197-historias-ilustradas/). You come back to the exact spot you left. Nobody in the grid is related to anyone, though.
4. **What the Rain Saw: one look, held.** It does atmosphere better than the rest. A single stopped second, painted, with a look that survives the camera moving. One person made it. You only scroll.
5. **Shopify's skate park: it feels good in the hand.** It does response better than the rest. The game sees where you'll land and helps you, and phones were tested the whole way through. It's about nothing.

## Ten techniques to use

1. **Change what you see at each height,** not just its size: the whole family, a branch, a household, a person, a photo, the handwriting. Fade between levels. (ISBN)
2. **Equal time for each doubling of zoom,** 0.6 to 1.6 seconds, rising out on long hops, and stoppable at any point. (Photo map)
3. **Small faces on a few shared sheets, tiles for big scans.** Blurred first, sharp when you stop. (Zero, 197, OpenSeadragon)
4. **Load the next place during this one,** and let go of the last. (The Spark, Emotion Agency)
5. **Open on something to touch** that hides the loading and turns the sound on. (Zero, Chasing the Moment)
6. **Paper that behaves like paper.** Letters unfold and photos peel off the page. Try Paperlab before writing our own.
7. **Old maps that lift off a flat sheet** while the margins stay down. (California Relief Maps)
8. **Solid line for proven, dashed for likely,** at a fixed width at every zoom. (Europa Clipper)
9. **One press, three answers:** something moves, something sounds, something's remembered. (Songs of Hyrule)
10. **Step quality down once, never up,** and end at a plain page of photos with browser transitions. (What the Rain Saw)

**Build the first test around 1, 2 and 3.** If diving from everyone to one face isn't lovely on an old phone, the rest won't save it.

## What would make ours stand out

Most pieces above are either a beautiful world about nothing much, or a careful record you look through and leave. **Ours can be a world you steer where everything in it is true.** Plainly:

- **One unbroken dive** from the whole family to the ink of a signature, with no page change and no loading screen. I didn't find anyone who's done that with real people.
- **The closer you get, the more real it gets.** Most worlds fall apart up close. Ours ends in an actual scan with an actual name on it.
- **What we don't know is part of the view.** Gaps are places you can see from above, not errors.
- **It knows who's visiting.** Start from yourself and fly to how you're related. No studio can copy that, because it only works for one family.
- **Real voices when you land.**
- **The oldest relative can finish it.** The study above says that's rare. A gorgeous 3D place an 85-year-old gets through alone would beat everything on this list.

**Don't compete on particles, grass or physics.** Six-person teams spend months there. Compete on the dive, the paper, the voices and the truth.

## Dead ends

- **Refused, left alone:** Size of Life's own page, The New Yorker's reader page, ResearchGate's phone study of splats at heritage sites, ACM's article on age and touch, X threads.
- **Wouldn't load:** Springer's tablet study (twice), the full 2014 movement study, a 2026 paper called "Simplicity Gone Wrong" on hidden controls and older adults. Worth a try by hand.
- **Empty searches:** a 2026 photo archive you fly through on the web, an award-winning box of letters or desk drawer, a designer's essay on tired 3D effects, a making-of for Messenger's loading or camera. The [Awards for data design](https://datavisualizationsociety.org/iib-awards/) are paused until 2027 [S].
- **One source to distrust:** the three.js tracker says there's no built-in splat renderer. The r186 release notes show there is.

## What this means for the next step

- **Update report 06 in three places:** Firefox has WebGPU on for Windows and Apple Silicon, three.js now has its own splats, and JPEG XL is back in Chrome and Firefox. The renderer pick doesn't change.
- **Design should open the five above on a phone** before drawing, since I read about them and didn't play them.
- **First prototype:** 1,000 made-up Merrow faces from above, down to one letter you can unfold, on the oldest phone in the house. Pass if it holds 30 frames a second or better, and an older person gets there and back by tapping.
