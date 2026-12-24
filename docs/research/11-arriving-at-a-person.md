# 11. Arriving at a person

Researched 2026-12-24. The question: what happens when you land on one person, and what makes people keep going and bring their parents?

**How to read the marks**
- **[V]** I opened the page, paper or code and read the passage. Some pages came through a reader tool that shortens text, so re-copy a quote before printing it.
- **[S]** Search summary only. **[I]** My inference or design call. **[U]** Unverified.
- I played no games, visited no museums and opened no browser. Descriptions rest on the linked page. Timings come from code or a maker's talk.
- Examples use the made-up Merrows.

## The short answer

1. **Landing should feel like being handed something.** The picture you tapped travels to you and never blinks out. The room dims behind it. Words come after the picture.
2. **The strongest beat after that is about the visitor.** "Your great-grandmother. You were both alive for six years." It needs only dates and parent links, so it works for nearly everyone in the tree [I].
3. **Don't greet people with a big question.** In a study of [834 museum groups](https://tidal.northwestern.edu/media/files/pubs/pn4758-robertsA.pdf), large questions got more taps, then less curious talk and only one or two screens explored [V].
4. **Give no goal and no score.** An explicit goal [reduced exploring](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf) in a 254-person game study [V].
5. **Hide real things behind real dates.** The best museum table I found has about [200 hidden moments](https://www.museumsassociation.org/museums-journal/reviews/2009/11/16074-2/) that take over the whole table when someone opens the right day [V].
6. **The evidence gap:** I found no controlled study of how relatives react to "you were both alive in 1961" or "she was your age here". Test those two first.

---

## 1. The best "arrive at one thing" moments

| # | Where | What comes forward, and how | Background and order | Numbers |
|---|---|---|---|---|
| 1 | **Pokemon Cards CSS**, a fan-made web demo | The tapped card flies to the center and grows. The first time, it also spins once all the way round. Then it tilts under your pointer | Only one card is active. The others go back to their places | Grows to at most [1.75x, or 90% of the window](https://github.com/simeydotme/pokemon-cards-css/blob/main/src/lib/components/Card.svelte). First spin 360 degrees, tilt settles after 1,000 ms, then 100 ms on later opens. Moves on a soft spring (0.033, 0.45), tilts on a quicker one (0.066, 0.25) [V, code] |
| 2 | **Pokemon TCG Pocket**, immersive cards | You [go past the card's border](https://nerdist.com/article/pokemon-trading-card-game-pocket-hands-on-impressions/) on a short guided tour of the world in the picture, with its own music | The frame drops away, the scene plays, you return | Only 3 of 200+ cards in the first set do it [V]. The makers' aim: feel you've [leapt into](https://dena.com/intl/news/4735/) the illustration [V] |
| 3 | **Churchill Lifeline table**, London | Press and hold a year folder, then a month, then a day. A month opens to the [sound of a filing drawer](https://www.dandad.org/awards/professional/2006/digital-media/15440/churchill-museum-lifeline/) | On certain dates the whole table reacts. Everyone else sees it too | 17 m long, 26 people at once, 3,000+ items, 200 animations, 13 projectors [V] |
| 4 | **Android container transform** | The small card becomes the page. It's one object that changes size | A shade falls over everything else. The new content fades in early on the way in. On the way back the old content returns late | Shade is [32% black](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/transition/MaterialContainerTransform.java). In: fade during the first 25%, shape until 75%. Back: fade from 60% to 90% [V, code] |
| 5 | **Flutter open container** | Same idea | Shade arrives in the first fifth, new content in the second fifth, and the rest is just movement | [300 ms](https://github.com/flutter/packages/blob/main/packages/animations/lib/src/open_container.dart), shade about 54% black [V, code] |
| 6 | **PhotoSwipe**, web photo viewer | The thumbnail itself grows into the full photo and shrinks back into its slot | Background fades at the same time as the zoom | [333 ms](https://github.com/dimsemenov/PhotoSwipe/blob/master/src/js/photoswipe.js) each way, curve (.4, 0, .22, 1) [V, code] |
| 7 | **medium-zoom**, web photo viewer | Same, with nothing else on screen | Plain overlay | [300 ms](https://unpkg.com/medium-zoom/dist/style.css). Turns itself off for people who've asked for less motion [V, code] |
| 8 | **Apple Music's Now Playing** | The small bar becomes the full page. Swipe it away and it goes back where it came from | Things leave [along the path](https://developer.apple.com/videos/play/wwdc2018/803/) they arrived on. You can change your mind halfway | A tap gets no bounce (100% damping). A swipe gets a little (80%), because your hand gave it speed [V] |
| 9 | **OpenSeadragon**, the zoom viewer many archives use | You sink into a scan and it glides to a stop, sharpening as it goes | Controls fade away when you leave them alone | Glide takes [1.2 s](https://github.com/openseadragon/openseadragon/blob/master/src/openseadragon.js). Controls wait 2 s, then fade over 1.5 s. A click doubles the size [V, code] |
| 10 | **Google model-viewer**, 3D objects | If you don't touch it, the object sways to show it can be turned | Object alone on a plain ground | Hint after [3 s](https://github.com/google/model-viewer/blob/master/packages/model-viewer/src/features/controls.ts), hint lasts 5 s [V, code] |
| 11 | **Smithsonian Voyager** | A tour [moves the camera](https://smithsonian.github.io/dpo-voyager/story/tours-task) from one detail to the next. You can grab it at any point | Notes appear and hide at each step | A step takes [1 second](https://github.com/Smithsonian/dpo-voyager/blob/master/source/client/components/CVTours.ts) by default, easing out [V, code; tour description S] |
| 12 | **Below the Surface**, Amsterdam | Scroll from 2005 back [100,000 years](https://www.q42.nl/en/work/below-the-surface-amsterdam) through real finds, then zoom into one | The finds are the timeline. You can lay out your own display case and publish it | About 700,000 finds dug up [V], roughly 19,000 online [S]. The makers call it "very addictive" [V, their own words] |
| 13 | **The Room**, puzzle game | You stand still and the box is the world. Fingers push and pull its parts directly | The makers [zoomed in on the box](https://www.pocketgamer.com/the-room/behind-the-touchscreen-the-room/) and cut the room to almost nothing | No timings published [V] |
| 14 | **Unpacking**, puzzle game | You lift each belonging out of a box and have to decide where it goes. "[Through handling items](https://www.gamedeveloper.com/gdc2022/gdc-2022-unpacking-a-narrative-through-1-000-household-items) players are forced to consider each one" | You never see the person. The things tell you | About 1,000 items [V]. Sounds were recorded for items [on each surface](https://www.gamedeveloper.com/design/intimacy-from-the-inanimate-in-house-moving-puzzler-unpacking) [V] |

**What the good ones share**
- **One object, never two.** The thing you tapped is the thing you get. Nothing fades out and gets replaced.
- **Quick when you're browsing, slower when it matters.** Viewers sit near 300 ms. The special first open takes about a second, once.
- **The dimming comes early and the words come late.**
- **A rare big one.** Three cards in 200, or 200 dates in a life of days. If every arrival is grand, none is.
- **Back is the same trip in reverse.**

### A timing recipe for our landing [I, built from the numbers above]

| Time | First visit to this person | Coming back, or browsing fast |
|---|---|---|
| 0 ms | The picture answers the finger at once | Same |
| 0 to 150 | Everything else starts to dim, to roughly 40 to 50% | Same |
| 0 to 700 | The picture travels from where it sat and comes to rest, no bounce | 300 to 350 ms |
| 700 to 1,100 | Nothing. The face has the screen to itself | Skip |
| 1,100 | Name and years. Then one line: who they are to you | Straight away |
| 1,700 | Truth label and what the picture shows | Straight away |
| 2,200 | The ways on: the back, the records, the people beside them | Straight away |
| 5 s idle | One small lift of the picture's corner, once | Never |

- A tap at any point finishes the whole sequence. Nobody waits.
- With less movement switched on, it's a cross-fade with the same order.
- The usability advice is [100 to 500 ms](https://www.nngroup.com/articles/animation-duration/) for most motion [V]. We go past it once per person, on purpose.
- **Truth rule:** move the photo as a flat card. Don't add depth, warp or a sway to a face.
- **No photo:** the same landing with the record that proves them. The page comes forward, and their own line on it is lit. Don't use a gray head-and-shoulders outline [I].

---

## 2. What makes people keep exploring

| Idea | Best evidence | How strong | What it means for us |
|---|---|---|---|
| **Half-knowing beats not knowing** | Curiosity peaks when you're [moderately sure](https://doi.org/10.1007/s00426-023-01841-9). Shown in 2009, repeated in two new experiments in 2023 [V, abstract] | **Strong**, for trivia questions | Give enough to guess with. "She crossed alone at 17" beats "Unknown woman" |
| **Things that matter work even when you know little** | Same 2023 study: for information people call important, curiosity stays high at [low confidence](https://doi.org/10.1007/s00426-023-01841-9) [V, abstract] | Medium | Your own family counts as important, so distant people can work if the link to you is stated first [I] |
| **People pay to close a gap** | They spent [tokens or waiting time](https://pubmed.ncbi.nlm.nih.gov/19619181/) on answers, and remembered surprising ones better 1 to 2 weeks later [V, abstract] | Medium. A later study found only a [small boost](https://doi.org/10.3758/s13423-019-01598-6) to learning from curiosity itself [V, abstract] | Fine for pull. Don't claim it teaches |
| **An odd thing in view** | Out-of-place objects drew players [whatever their experience](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf). Other lures worked better on gamers [V] | **Strong for us**: 254 people, a controlled test, one game | One thing in the scene that doesn't fit: a medal in a kitchen drawer |
| **A high place to look from** | Lookouts were visited by many and held people [longest](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf) [V] | Same study | The view from above keeps earning. Let each person be a small lookout onto others |
| **Fog** | Hidden areas were visited [least](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf). Players read them as walls. One exception, a patch of ground fog, was very popular [V] | Same study | Don't blur or lock people to tease. A gap must look like a door |
| **Empty rewards** | Players commented that there was [nothing to find](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf) at one kind of spot, and may have stopped bothering [V] | Same study, the authors' guess | Every lure pays out with something real, even a small thing |
| **No goal** | A stated goal [cut exploring](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf). Being a curious person made no difference [V] | Same study | No checklists on entry. And it isn't only for the family historian |
| **One thing leads to the next** | Nintendo's early map of evenly spaced towers made testers feel [guided](https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399). Placing sights of different pull, partly hiding each other, spread them out: hill, then bridge, then tower [V, translated talk notes] | Medium: maker's account with player heat maps | From any person you can glimpse two or three others, of different sizes, and never all of them |
| **Know the normal first** | The Outer Wilds makers opened with a crash landing and it "[super didn't work](https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system)", because everything was already new. Small moments of curiosity took perhaps thousands of hours of testing [V] | Medium: maker's account | Start near, with people they knew. The strange find comes on the third or fourth stop |
| **Unfinished business** | A 2025 pooling of studies found people do [go back to](https://doi.org/10.1057/s41599-025-05000-w) interrupted tasks, and found no memory advantage for them [V, abstract] | **Strong** for resuming. The famous "you remember unfinished things" claim failed | Hold their place. "You were halfway along the crossing" |
| **Collecting** | Museum visitors with a collecting pen saved a [median of 11](https://labs.cooperhewitt.org/2015/100-days/) things, yet only about 25% ever looked at them again [V] | Medium: one museum, large numbers | A keepsake shelf is fun in the moment. It won't bring people back by itself |
| **Traces of others** | The Souls games' summoning came from strangers who [pushed a stuck car](https://gamesradar.com/elden-ring-and-dark-souls-summoning-system-was-inspired-by-miyazakis-car-breaking-down) up a snowy hill and vanished [V, quoting an interview]. The baby-name chart drew [millions of visits](https://bewitched.com/namevoyager.html), many from people with no interest in babies [V]. Its maker credits [people talking](https://doi.org/10.1109/tvcg.2006.65) around it [V, abstract] | Weak to medium: makers' accounts | "Aunt Jo stopped here" is worth more than any badge [I] |
| **Slowness** | A chest that printed 4 or 5 old photos a month at random was lived with for [14 months](https://www.dourish.com/classes/infx161f14/readings/Odom-DesigningForSlowness-CHI2014.pdf) in three homes. People went from frustration to acceptance, with new interest in their own pictures [V, abstract] | Weak: three homes | One thing arriving now and then beats a feed |

**The finding I didn't expect.** The [834-group](https://tidal.northwestern.edu/media/files/pubs/pn4758-robertsA.pdf) museum study tested big provocative questions against a plain menu of objects and a movable timeline [V].
- More groups touched the screen: 42.7% with questions, 40.2% with the timeline, 32% with the plain menu.
- Time spent was the same in all three.
- With questions, people talked less about meaning and showed less curiosity aloud, and usually opened one or two stories. The plain menu moved them quickly from object to object.
- **So:** lead with the thing, let people move sideways easily, and put the open question at the end of a visit.

---

## 3. Handling real old things on a screen

| Act | Best shipped example I found | How it's made | What to take |
|---|---|---|---|
| **Turning a photo over** | None as an interaction. Museums publish backs as [separate pictures](https://digital.library.cornell.edu/catalog/ss:34584212) [S]. Te Papa's curator makes the case: the back holds the [studio, address and notes](https://blog.tepapa.govt.nz/2017/04/07/the-stories-found-behind-the-photograph/), and digital photos have no back at all [V]. In games it's a staple: Skyrim hides a door code on the [underside of a claw](https://www.tvtropes.org/pmwiki/pmwiki.php/Main/Spinventory) [S] | Two scans and a flat card turned in the browser | **An open gap, and nearly free.** Scan every back, even blank ones |
| **A loupe** | The [1848 Cincinnati panorama](https://www.npr.org/sections/krulwich/2010/09/20/129990964/once-in-a-lifetime-river-tour-starts-here-unfortunately-everybody-s-dead). NPR walks you to two people with a bucket by the river, and admits nobody knows who they are [V]. The library's version adds [yellow markers](https://1848.chpl.org) [S, site refused my tool] | Plates photographed through a microscope, then a tiled zoom viewer | Don't hand over a magnifier and leave. Send people to one spot, then let go |
| **Unfolding a letter** | [Unlocking History](https://news.mit.edu/2021/researchers-virtually-open-sealed-historic-letters-0302): a sealed 1697 letter opened by computer, unread until then [V] | Dental X-ray scans plus a flattening program, with [open code](https://github.com/UnlockingHistory/virtual-unfolding) [V] | Fold ours along its real creases. Two or three folds, one tap, about a second [I]. Never add creases it doesn't have |
| **Following handwriting** | [Transkribus](https://www.transkribus.org/editor): "Click a line to see it on the image" [V]. Van Gogh Museum let visitors [mark a passage](https://www.q42.nl/en/work/van-gogh-highlights) and say what it made them feel. Chosen lines were projected onto streets [V] | Each line of the scan has a box tied to its typed words | Typed line appears directly under the written one. A person checks every reading |
| **Old map over today** | National Library of Scotland: [side by side, spyglass or 3D](https://data.nls.uk/tools/maps-and-tools/) [S]. [Allmaps](https://github.com/allmaps/allmaps) does it for any library's scanned map, and has a small app that shows [where you're standing](https://github.com/allmaps/allmaps/blob/main/apps/here/README.md) on the old sheet [V] | Old map pinned to real coordinates. A [swipe bar](https://github.com/mapbox/mapbox-gl-compare) is off the shelf [V] | One house, one swipe. `06-techniques.md` has the build |
| **Playing a voice** | [The Waste Land](https://electricliterature.com/those-are-pearls-that-were-his-ipad-a-review-of-the-waste-land-app/) for iPad: tap any line and the reading starts there, switch readers without losing your place, flip to the marked-up manuscript [V]. For archives, [OHMS](https://www.oralhistoryonline.org/) jumps from a word to that moment in an interview [V] | Every line has a start time. That's all it takes | Play the breath before the first word. Light the line being spoken. Loop nothing |

**Why bother with hands**
- Touching a thing makes it feel more yours, and so does [imagining touching it](https://doi.org/10.1086/598614) [V, abstract]. That study was about shopping, so carry it over with care.
- Hearing someone explain a view made them seem [more thoughtful](https://doi.org/10.1177/0956797617713798) than reading the same words [V, abstract]. The effect was tested on people you disagree with.
- Talking by voice built [stronger bonds](https://doi.org/10.1037/xge0000962) than text, with no more awkwardness, though people expected otherwise [V, abstract]. That's live talk. A recording is my stretch.

---

## 4. Showing how two people are connected

| Way | Example | Why it lands or doesn't |
|---|---|---|
| **A chain of lives you can touch** | Magnason works out that a child can know people across [262 years](https://kottke.org/21/07/the-handshake-of-generations), from great-grandmother to great-granddaughter: "You can touch 262 years with your bare hands" [V, excerpt] | The best idea in this lane. It turns a number into hands |
| **Two lives that shouldn't overlap** | President John Tyler's grandson was born in 1928 and [died in 2025](https://en.wikipedia.org/wiki/Harrison_Ruffin_Tyler) [V]. Alger Hiss called such links [the Great Span](https://kottke.org/12/01/human-wormholes-and-the-great-span) [V] | You feel it at once because it breaks your sense of time |
| **Lives laid side by side** | [Horizontal History](https://waitbutwhy.com/2016/01/horizontal-history.html): bars of famous lives. Darwin, Dickens and Lincoln were in their primes together [V] | Great for a chart lover. For a relative, show two bars, never fifty [I] |
| **The path chart** | FamilySearch's [View My Relationship](https://familysearch.org/en/help/helpcenter/article/what-is-view-my-relationship-in-family-tree) shows each person between you and them, with "My Grandmother" at the top [S] | Correct and dry. Shows [only the shortest path](https://community.familysearch.org/en/discussion/comment/392127) [S] |
| **Same age, side by side** | [Age Matched](https://apps.apple.com/us/app/age-matched/id6746491239) lines up siblings' photos at the same age with a half-month slider [V, app listing] | Proves the idea for living children. I found nobody doing it across generations |
| **Generations in one frame** | [Generation Portraits](https://wellcomecollection.org/stories/generation-portraits): four or five generations of a family photographed together since 2004 [V] | Faces do the work with no words. Use only real photos, never a blend |

**What studies say about how families respond**
- **A tiny link is enough to move people.** Being told they shared a birthday with a student in a subject made people [try longer](https://doi.org/10.1037/a0025731) at it, across four experiments on small links [V, abstract]. Strangers, not ancestors.
- **"Thinking about ancestors makes you smarter"** comes from [one 2011 paper](https://doi.org/10.1002/ejsp.778) with four studies [V, abstract]. I found no independent repeat, and a critic notes the comparison was [thinking about shopping](https://bigthink.com/guest-thinkers/study-to-improve-your-score-try-a-little-pre-test-ancestor-worship/) [S]. Don't use it.
- **The feelings aren't all warm.** Nearly two-thirds of [775 family historians](https://doi.org/10.3390/genealogy7020026) had felt strong anger, shock or sadness at a finding [V, abstract]. Betrayal, cruelty and tragedy were the triggers.
- **The field is thin.** A 2023 review found [26 usable studies](https://doi.org/10.3390/genealogy8010003) on what family history does to amateurs [V, abstract]. None that I saw tests a way of showing a link.
- **People do like being told.** More than 660,000 people looked at [6.6 million relationships](https://www.familysearch.org/en/newsroom/rootstech-2025-recap) at a 2025 genealogy event [S, the organizer's own figure].

**Words that work** [I, all need testing on relatives]
- "Your mother's mother's mother" before "great-grandmother". People can walk it in their heads.
- "You were both alive for six years." Say "alive at the same time", never "she held you", unless a photo or a person says so.
- "She was your age here." If the birth year is shaky: "About your age."
- Cousin words ("second cousin once removed") only on request.

---

## 5. Family tradition as an interaction

| What families do | Digital or public piece that worked | Why it isn't corny |
|---|---|---|
| **Height marks on a door frame** | Roman Ondak's [Measuring the Universe](https://mymodernmet.com/measuring-the-universe-roman-ondak): each visitor's height, first name and date marked on a gallery wall. Thousands of marks became a dark band around the room [V] | You do the real act, once. The picture is made of everybody |
| **Recipes** | [Venba](https://news.xbox.com/en-us/2023/07/19/venba-interview/): cook from [a damaged family recipe book](https://www.shacknews.com/article/134708/venba-preview-gdc-2023), working out missing steps from what's left. Her mother's secret step has been smudged out, and hers don't come out as fluffy [V] | The gap in the page is the story. Nobody explains it to you |
| **Quilts** | The [AIDS Quilt table](https://www.neh.gov/humanities/2012/septemberoctober/curio/quilty-table) let people see the whole quilt at once, then go panel by panel, among 91,000 names [V] | Each square was made by somebody who loved the person. It's a memorial, so take the zoom and not the look |
| **Naming** | [NameVoyager](https://bewitched.com/namevoyager.html): type a name and watch it swell and fade across a century, letter by letter [V] | You start with yourself, and then argue about it with whoever's next to you |
| **Getting the photos out** | [Photobox](https://www.dourish.com/classes/infx161f14/readings/Odom-DesigningForSlowness-CHI2014.pdf), the chest that prints a few at random. Its cousin [Chronoscope](https://doi.org/10.1145/3544548.3581012) lets you turn through your photos by time, and set off reflection on life stories in four homes over three months [V, abstracts] | It's a thing in the house that acts rarely |
| **Bible pages, toasts, holiday films** | I found no piece that turned these into a good interaction. Online [altars](https://artsandculture.google.com/story/honoring-our-ancestors-uslatinomuseum/CAVBjUNS7L8iIA?hl=en) exist [S], but I couldn't confirm one that relatives add to | Open ground |

- **Why tradition matters, with evidence:** in three studies of 1,098 people, families with a holiday ritual [enjoyed the day more](https://doi.org/10.1086/688495). Doing a ritual alone didn't help [V, abstract]. It's mostly a link, not proof of cause.
- **An older review** of 32 papers ties rituals to child adjustment and happier marriages, and calls the [methods uneven](https://pubmed.ncbi.nlm.nih.gov/12561283/) [V, abstract].
- **The test for corny** [I]: does the visitor do the real act, on the real thing, with the wear left on? A fake wooden frame with a sticker on it fails. A scan of the real door frame with one new pencil line passes.
- **Door frames didn't make the 12.** Most people have no recorded heights. If the family has a real frame, photograph it with a ruler this month. If someone has a 1942 draft card, it gives an approximate height (`03-a-life-from-a-name.md`), so one mark at true scale is possible.

---

## The 12 strongest interactions for us, ranked [I]

**Thin** means it works for one photo and two records, or less. **Rich** means it needs a full file. Every one needs a plain tap or button. Dragging is an extra, never the only way (`07-truth-and-family.md`).

### 1. The photo comes to you. THIN
- **Steps:** Tap a small picture. It travels to you and the family dims behind it. A beat with only the face. Then name and years, then who they are to you, then the label. Tap the edge and it flies back to its own place.
- **Needs:** one good scan, or one record page if there's no photo.
- **Risk:** slow by the tenth person. Play the full version once per person and the short one after.

### 2. Your line back to them. THIN
- **Steps:** Tap "your great-great-grandmother". The page draws one strand of real people from you to her, each with a small picture or a name. Lives sit as bars side by side, and the years two people shared light up. It ends on one sentence: "You never met. Your grandfather knew her for eleven years."
- **Needs:** parent links and dates. Nothing else.
- **Risk:** a wrong parent makes the whole line false, so an unproven link shows as "Probably", in words. "Knew" needs a source. Otherwise "were both alive". Ask before showing living people.

### 3. Turn it over. THIN
- **Steps:** Tap the corner. The photo turns like a card in about half a second. There's the back: a name in pencil, a studio stamp, a year. Tap the pencil line and the typed words appear under it. If the back names someone, that name is a door to them.
- **Needs:** a scan of the back. If there isn't one: "We haven't seen the back. Who has this photo?"
- **Risk:** backs are often wrong or blank. The label says who wrote it, if known. Never make up a back.

### 4. A finger along their line. THIN
- **Steps:** Open the census page or ship's list whole, a wall of ink. The rest dims and one line stays bright. Tap across it: "Rose, daughter, 9, at school." Each written word gets its typed one beneath. Then the light spreads up and down to the family and the neighbors.
- **Needs:** one record image we're allowed to show, and a person to check the reading.
- **Risk:** misread handwriting, and records we can't republish. When we can't show the page, type out the line and link to it.

### 5. "She was your age here." THIN, if the photo has a date
- **Steps:** The first time, the site asks for your birth year and keeps it on your device. Later, a picture stops you: "She was 34 here. So are you." Tap and she sits beside the family's own pictures of people at 34: your mother, your grandfather.
- **Needs:** a dated photo and a birth date. One photo gives the line. Five or more give the row.
- **Risk:** guessed photo dates. Say "about". Don't do it near an early death: "She was your age when she died" is a shock nobody asked for.

### 6. One odd thing is a door. THIN
- **Steps:** You notice something in the picture or on the page that doesn't fit: a boarder with another surname, a hat from the wrong decade. Tap it. It comes forward with one true sentence, then opens onto the next person or place.
- **Needs:** one detail per person, picked by somebody who looked. A census page gives you the boarder for free.
- **Risk:** a hunt for hot spots. One or two per person, visible without a pulsing dot. Every one leads somewhere real.

### 7. A name handed down. THIN
- **Steps:** Tap the middle name. Everyone else who carried it lights up across the family. Step through them, each in their own handwriting where we have a signature. It ends with whoever has it now.
- **Needs:** names. Signatures from draft cards, licenses and letters make it sing.
- **Risk:** a shared common name isn't a tribute. Say "the same name", and say "named after" only when somebody told us.

### 8. The day that takes over. THIN, a few per branch
- **Steps:** You open an ordinary date. This once, the whole screen answers: rain across everything, because the station recorded 1.16 inches that day. It lasts four seconds, with a line saying where we know it from. Nobody announces that there are others.
- **Needs:** one exact date and place, then the free weather and newspaper sources in `03-a-life-from-a-name.md`.
- **Risk:** it becomes decoration. Keep to about one in twenty people. Never on a death without warning. Label it: "The rain is on record. The picture of it is ours."

### 9. Somebody was here before you. THIN
- **Steps:** At the end of a person, a small note: "Jo stopped here on Sunday. She says the dog was called Biscuit." Under it, one question we truly can't answer: "Whose car is this?" Tap to answer by voice, or send it to your mother.
- **Needs:** two or three relatives willing to leave a note, and the one-link-per-person setup in `07-truth-and-family.md`.
- **Risk:** feeling watched. Only people who say yes appear, and only by notes they chose to leave. An empty notes box looks sad, so hide it until there's one. This is the piece most likely to bring parents in.

### 10. Hear them. RICH
- **Steps:** A photo with a small "Hear him" button. Tap. The room noise comes first, then the voice. Each line lights as it's said. Tap any line to jump there. The picture stays perfectly still.
- **Needs:** a real recording: voicemail, cassette, home video sound, or an interview with a living relative about them.
- **Risk:** it can floor someone. Never autoplay, always say whose voice it is. If a relative is reading the words, say so first. No made or cleaned-up voices.

### 11. Same doorstep, then and now. THIN, if there's an address
- **Steps:** The street as drawn in 1905, with their building bright. Slide, or press "Today", and the same corner is a parking lot. Then "Take me there" for whoever wants to go and stand on it.
- **Needs:** one address from a census, draft card or directory, an old map that covers it, and a present-day picture.
- **Risk:** street numbers changed in many towns, and farms often have no detailed map. Don't show a living relative's current home.

### 12. Cook it from her card. RICH
- **Steps:** Her recipe card, stains and all. Step through it and each step lights her own handwriting. Where it says "bake till done", a gap: "She never wrote how long. Marian says 40 minutes." Make it, and your photo joins the ones underneath, with the year.
- **Needs:** one real card or a cookbook page with notes, and one relative who's eaten it.
- **Risk:** turning into a recipe site. One dish per branch. It's the only one here that leaves the screen, which is the point.

**Count:** ten of the twelve work for a thin file. Start with 1, 2 and 3, since one photo (front and back) and correct dates cover all three.

## Five to avoid

1. **Progress bars, badges, "12 of 340 ancestors found".** Goals [reduce exploring](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf) [V], and relatives aren't a set to complete.
2. **A big question on arrival** ("What was Rose hiding?"). It gets the tap and [narrows the visit](https://tidal.northwestern.edu/media/files/pubs/pn4758-robertsA.pdf) [V]. It also promises a secret we may not have.
3. **Locked, blurred or fogged people** to tease. In the study players read hidden places as walls, and here blur already means "we're not sure" to some people (`07-truth-and-family.md`).
4. **Faces that sway, blink, or gain depth when you arrive.** It breaks the truth rules, and the still photo is stronger.
5. **Fake old things:** paper texture on a typed fact, invented creases, a drawn-on back, a made-up signature. Once one is found, people doubt the real ones [I].

## Dead ends, so nobody re-runs them

- **No museum flip viewer** for photo backs turned up. That doesn't prove there isn't one.
- **Refused or blocked, left alone:** Eurogamer's Miyazaki interview, FamilySearch pages, the ACM library, the 1848 panorama site, MDPI pages (I read abstracts through OpenAlex), Who Was Alive on neal.fun (503 error).
- **Tomb Raider, Gone Home and Obra Dinn:** no maker's account of the object viewing or its timing.
- **Apple's TV image guidance** wouldn't load, so I left its parallax numbers out.
- **No study found** of closeness to ancestors by generation, or of family reactions to same-age and overlap facts.
- **Didn't open:** NYT's close-reading pieces on manuscripts. Worth a human look for the finger-along-a-line idea.

## What this means for the next step

- **Prototype three things on the made-up Merrows:** the landing, the line back to you, and the turn. Use one person with one photo and two records, since that's the hard case.
- **Show it to three relatives of different ages** and ask one thing: "Tell me who she is to you." If they can't answer in five seconds, the line back needs work, not the motion.
- **Change the scanning list now:** backs of every photo, blank ones too. Signatures. Any recipe card, door frame or tape.
- **Data to add to each person:** photo date with how sure we are, one odd detail, and whether a relative knew them.
- **Decision for Conor:** whether the site may ask visitors for a birth year and keep it on their device. Number 5 and the best part of number 2 depend on it.
