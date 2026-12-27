# Design sheet

One look for the whole site: old maps, a family's pictures, and glass to steer by. Every view is one place. The plain pages are the pale haze at the far end of the map, so going from the map to a page feels like climbing into it. If a screen needs something this sheet doesn't have, change the sheet first.

- **Use it:** `app/src/styles/system.css`. Put `dw` on the outside of a screen, and `dw-wall` too when it isn't the map.
- **Older screens:** `design.css` (the `d-` names), `base.css` and `site.css` still style them. Move a screen over whole, and never mix two on one screen.

## The rules that decide the rest

1. **The pictures and the ink are the color.** Everything around them is pale, navy or glass.
2. **Red is the family line and nothing else.** It's never a button, a link or a warning.
3. **People are round, things are flat.** Only a person goes in a circle. A photo or a record keeps its real shape.
4. **You press glass, or an underlined word, or a picture, or a name.** Nothing else looks pressable.
5. **One dark lens on a screen.** It says which of the six views you're in.
6. **One picture per person, everywhere.** The map, the tree, the panel and the lists all use the same file and the same crop.

## Color

| Name | Value | For |
| --- | --- | --- |
| `--dw-wall` | `#e9eef2`, lit from `#f6f9fb` to `#e2e8ed` | Every plain page |
| `--dw-ink` | `#152238` | Names, titles, sentences, choices |
| `--dw-ink-2` | `#3d4963` | Relations, dates, places |
| `--dw-ink-3` | `#4a556d` | Hints, and the "?" where we aren't sure |
| `--dw-line` | `#93a0b1` | Lines to brothers, sisters, husbands and wives |
| `--dw-red` | `#a82e1c` | The family line |
| `--dw-mist` | `#e9eef2` | The page's own top edge, and the bars a phone's browser draws past the page |
| `--dw-lens` | Ink-blue glass, `rgb(22 34 60 / .86)` at the upper left to `rgb(44 60 94 / .8)`, with a thin bright edge from the left, white words | The view that's open |
| `--dw-lens-soft` | `rgb(40 72 112 / .15)`, ink words | The choice you've made inside a view, on glass |
| `--dw-lens-pale` | `#d6dfe7`, ink words | The same tint where there's no glass under it |
| `--dw-deep` | `#1b322d` | The dark edge round words on the sea in Places |
| `--dw-dot` | `#f2c14e`, rim `#7a4a12` | Somebody on a line with no picture |
| Cloth | `#2a5a4b` to `#1f4a3d` to `#173a30` | The name, and nothing else |
| Gilt | `#f4e3b8` to `#d9bd80` | The name, and the thin edge of a round picture |
| `--dw-mark` | The dot's gold at 26% | The row on a record that's about somebody |
| `--dw-fan-1` | `#b3c8d8` | In the fan, everybody through the father's father |
| `--dw-fan-2` | `#c3d3b5` | Everybody through the father's mother |
| `--dw-fan-3` | `#e6d3ac` | Everybody through the mother |
| `--dw-fan-12` | `#bccdc6` | The father, between his parents' two colors |

- The light comes from high on the left. Every bright edge and every shadow agrees with it.
- The map's far end fades to `#eff3f6` over its top 200px.
- Text reads at 4.5 to 1 or better on the wall, on both lenses and on glass at the strength given below.

## Type

| Class | Face and size | For |
| --- | --- | --- |
| `dw-year` | Goudy 120, or 72 on a phone | The one big year that opens a chapter or a moment |
| `dw-person` | Goudy 40 | Whose page this is |
| `dw-part` | Goudy 27 | A part of a page: Pictures, Family |
| `dw-story` | Goudy 22, lines 29 apart | A sentence about somebody |
| `dw-name` | Goudy 21 | A name, and the words on the bar |
| `dw-caption` | Goudy 20, lines 21 apart | A picture's title |
| `dw-fact` | Hanken 17 | Relation and years under a person's name, Find Someone |
| `dw-small` | Hanken 15 | Relation and year |

- **The big year** is in `--dw-ink`, one to a screen, with 18px under it before its title. It's pulled left by .09em, so its 1 lines up with the words below. Never put it over a picture.
- Goudy is Sorts Mill Goudy, and it comes in one weight. Never fake a bold or a slant.
- **Numbers** are always the even kind (`lining-nums`). Goudy's other 1 looks like a capital I, so 1870 reads as I870.
- Nothing goes under 15px. On the map a name is 24 to 38px, by how close the person is.
- Names in the tree are 21px, or 24px for Conor. In a tight row they go to 19 and take two lines.
- Names, buttons and choices use Title Case. So do chapter titles, since a chapter is called by its name on every page ("The Farms Around the Lake"). Sentences and picture titles don't.
- Names wrap onto a second line. Never cut one off, and never let a line, a control or another name touch one.
- No all caps, no wide letter spacing, no small label above a heading.

## Space

Steps: 4, 8, 12, 18, 26, 36, 48, 80.

- Controls sit 26px from the top and 26px from the bottom. The left and right margins are 32px, for the years too, so they line up under Find Someone.
- Inside a panel, 36px on every side. Between parts of a page, 48.
- Rows in a panel are 39px apart on a computer and at least 44px on a phone.
- Space separates things. No lines between rows, no boxes around groups, no cards inside panels.

## Glass

Small controls and side panels are glass, on the map and on plain pages alike.

| | Fill | Shape |
| --- | --- | --- |
| A control | White at 66% at the top and 62% at the foot, over a 9px blur with colors at 1.4. The left end is lighter, where the light lands | Fully round ends |
| Something you read from: a panel, open search and its results | `rgb(252 253 251)`, solid. At .985, dark words behind it still show | 28px corners |

- **You see through a control.** The map, a picture or the Fan's lines show softly behind the words. It's the same glass on every view, so a bar that stays put while the page changes doesn't change with it.
- **Edge:** a hair of ink all round, white where the light lands from high left, and shade along the far edge. That shade is what gives it a thickness. A soft pale band runs just inside the rim. Keep it soft: a second hard bright line looks like molded plastic.
- **Shadow:** `1px 2px 3px rgb(20 35 55 / .2), 4px 9px 18px -1px rgb(20 35 55 / .24)`. Down and to the right only. All round, it turns into a gray outline.
- **The dark lens** is a darker piece of the same glass, in the ink's own blue, with its own thin light edge. Green belongs to the name's cloth.
- **Words:** at worst, ink on glass is 5.5 to 1 over black, ink on a picker's chosen one is 4.7, and white on the lens is 6.4 over white. `tests/glass.test.ts` works both out from the colors.
- **Solid white** when somebody has asked for less transparency or more contrast.
- **The blur** is only on glass that stays still. Nothing that moves across the map has one.
- **Pictures** go on under the bar, where the glass shows them, and are gone at the page's own edge. **Words** are gone by the bar's top edge and clear 72px above that, covered by the wall, or by the sheet's own color inside a sheet. At the top they're gone by 80px down, so none show beside the controls.
- At most six pieces of glass on a computer and four on a phone. Keep them where names don't go.

## Finding your way

- **The name** is top left in every view, at 32 across and 26 down.
- **The six views** are one bar in the bottom middle, 54px tall: Overview, Tree, Artifacts, Places, Timeline, Story. The chosen word sits under the dark lens. It never moves: things people press shouldn't slide away. It's glass over the Fan too: the lines run under it, blurred.
- **A view's own choices** (Tree or Fan) are the same bar, 46px tall with a pale lens, in the top middle. They stay put too, since a panel starts below them.
- **Find Someone** is top right, 48px tall, with a magnifying glass. It opens into a 500px field that keeps the same right edge. Results open below it. Enter opens the first match. When nothing matches, the nearest people come under "Close to That Name", with none picked, and Enter waits until somebody moves to one.
- **The years** run down the right edge in one glass strip, 85px wide with 44px steps, one a century and one for today (All on Places). The words are Goudy 19. The chosen one sits on a pale lens with 12px or more on each side of the word, and the lens is 5px in from the glass all the way round, so the glass has 27px corners and the lens has 22. They're one style (`dw-years`), the map's too, where the lens slides with the map and says the year it's at. They run the way the page runs: on the map up is further back, so 1400 is at the top. Artifacts is the one that runs newest first, page and strip both, so it opens on the family's faces. They go away while a panel is open.

## The name

`app/src/art/the-deweys-case.svg` is a green cloth map case with the name in gilt and the edge of a folded map showing. It's 196 by 47, and the map's edge adds 4. On a phone it's 144 wide, or 130 on one 360 wide.

- The weave is a small picture inside that file, three times the size, and the shadow is a plain box shadow. As live effects they made the first press slower. The weave's drawing is `the-deweys-cloth.svg`: change it there, then run `node tools/site/cloth.mjs`. The private-data check allows that one file by its exact contents, so a new picture needs Conor's yes and a new number there.
- It looks the same over the map and on a plain page. No dark box behind it, and no place or date inside it.
- **Pointed at:** one edge of the map slips out, 42px.
- **Pressed:** you go home at once. As you go, the map comes out in four folds, showing the old map of where you were, then folds away.

## Round pictures

A flat photo in a thin gilt edge, with light painted over it. Never bend, stretch or recolor the photo.

| Where | Across |
| --- | --- |
| On the map | 110 to 174 |
| A person's page | 112, or 92 on a phone |
| In the tree | 60 to 90 |
| In a list, at the right end of the row | 34 to 40 |
| In Everyone, to the left of the name | 40 |

- **Edge:** gilt, 1.3% of the width, at least 1.25px.
- **Light:** one soft curve high on the left, a slightly darker rim, and a glow inside the bottom edge.
- **Shadow:** below and to the right, in the picture's own dark color.
- **Under 50px** it keeps only the edge and the shadow.
- **Every face in a set is the same size,** even when its photo is small and soft. A smaller circle would say that person matters less. The half-its-pixels rule is for prints, not faces.
- **Somebody with no picture** is their name, at the same size as everybody's, with a 12px dot where a line has to end. No empty circle, gray head or initials, and no room kept for one: the name starts at the left edge. Everyone is the one exception, since its faces stand in the space between the columns.
- **When we aren't sure of something,** a small "?" goes right after the words, and pressing it opens a bubble with the reason, in one or two sentences. It's 17px in `--dw-ink-3` with 44px to press, and it never starts a line by itself. On a picture it's 22px, on the lower right corner. A press outside, Escape or a second press closes the bubble. A screen reader hears "Why we aren't sure". It's only where the data has an `unsure`, which is rare: something of middling doubt is left out, and nothing about anybody living has one. A thing that's one big button (a name in a list, a card in the Tree, a print on the wall) has no mark, so its page does. The pieces are `Unsure` and `Words` in `ui/unsure.tsx`.

## Prints

Photos and records everywhere, panels included: the real shape, square corners, a 5px white edge and one shadow (`dw-print`). They hang straight, never tilted. Rows share a left and a right edge. The title is under the print in Goudy and its year is in Hanken below. When the words beside a print already say its title, leave the title off. Photos stand about 300px tall and strips of handwriting about 120.

**The Artifacts wall on a computer** is one kind of row, from the left edge to the right edge, all the way down. That holds on Everything, Photos and Records.

- **A row** is one to six columns, 20px apart. A column holds one picture, or two or three at one width. Tall pictures stand alone, unless they're small. Every column in a row comes to the same height, so the row fills the wall.
- **Only what has a year hangs here.** A guessed one hangs in its place and says "About 1900". One without a year is on the page of whoever is in it.
- **The years run down the wall.** A row can hold them in any order, and nothing in it is more than 8 years newer than what's above. The first row is the one exception: it's the newest few, a face first, and its stones and records last.
- **Small scans stay sharp,** since no picture passes half its own pixels. One that would stand under 240px tall may go 1.5 times past that, and a strip may go 1.2 times past its full pixels. What the finds list says about a width always wins.
- **Every print has the same 5px edge,** on a phone too. A row is never taller than its smallest scan can stand, so a small one hangs beside others that fit. White inside a frame is a hole, just like a gap between two prints.
- **No holes.** Rows are chosen together, not one at a time, and a few pictures trade places when that fills a row better. They aim for 300px, or 115 when a row is all strips. A strip is best at 54px tall or more. A row that almost reaches the edge opens each gap by up to 8px. Only the last row may stop short, or a small one with nothing near its year that fits beside it.
- **Under the bar** the pictures go on and their words don't, on every screen: a title is gone by the bar's top edge and clear 72px above it. With somebody's page beside the wall, it's gone by that page's bottom edge.
- **Whole Page** is only there when there's more to see. A picture that shows 85% of its page has no button.
- **A phone held sideways** has the same wall with lower rows, 185px or so.
- **An open picture's card and a person's page are the same 500px,** so the picture never moves or gets covered when one takes the other's place.

Never draw a print wider than half its own pixels. A small photo stays small: on a phone, photos under 700 pixels wide go two to a row. A strip that can't reach 120px tall is shown at the height it can, beside others like it.

**Two exceptions.** One is the small scans on the Artifacts wall, above. The other is the Timeline on a computer, where a print can be as wide as its own full pixels. Look at each one in a browser, and shrink any that look soft.

**Two columns** hold both of those pages on a computer (`Columns` and `Print` in `ui/columns.tsx`). The year, the title and the people hold still on the left, 112px in. Pictures and words go by on the right, 492px in and 700 wide. A print fills the 700 or takes half of it, and a scan shows only the part its words are about. Phones don't use this.

**The row that matters** on a record gets a pale gold band behind the ink (`dw-mark`). It never covers the handwriting.

## A person's page

On a computer it's a panel 500px wide, 32px from the right, starting 88px down so search is never covered. It's only as tall as what it holds. It stops 16px above the bar, and longer than that it scrolls inside. Its last words fade into its own color and are gone 12px above its edge, and by that edge the view's words behind it are gone too, so nothing half faded shows under a page. Its name fades at the top edge as soon as it's pushed up there. Once the name has scrolled off, it stays at the top at 27px, and the page fades out under it. No headings: space does that job.

1. The name on the left, then the relation, then the years. The picture is on the right, 112 across, under the ×. A name breaks only between its words, and one with a word too long for the room is set smaller.
2. The story. When the page has a picture of the paper it came from, **Record** follows the last word, underlined, and opens it. It's weight 400 in `--dw-ink-3`. Every source on the page is under **How We Know**, which is there once, at the end, beside See on the Map: what the page says about them, then each part of their life with a title, then each step of the red line. **Record** and **How We Know** are the only words for it. A chapter they're in is its title alone, since a chapter's years next to somebody's name read as theirs.
3. The family: parents, brothers and sisters, a 14px gap, then husband or wife and children. The relation sits right after the name in quiet Hanken, and the picture is at the right end if there is one.
4. Prints that fill the width, two records side by side, then All 8 Pictures. A record is cut close around their row, twice as wide as it's tall, with the gold band on that row. A phone gets a few lines the full width of the page. On a phone the prints are one row a thumb pushes along, all one height (112 to 148px), so a short one never leaves a gap under it. A small scan goes up to 1.5 times past half its own pixels there, and in the row on a computer. A long line of a record shows its start there. The cut has to show what the title names, and the year belongs to the title, after a comma. The gold band covers every line the title is about. A record already joined from separate lines is never cut across its gaps. It shows the lines the caption is about, each the full width with 5px of white between, and the band is on the line of whoever's page it is.
5. The years of their life.
6. The red line of names from them to Conor, whole all the way down, the same as in every view. It never has a "?" on it. When we aren't sure of somebody's parent, the "?" is beside that parent in the family on the child's own page, and nowhere else. The line moves up under the family when there's no story, so a page with little on it still says how they belong.
7. How We Know, Go Down to the town and See on the Map, in one row. The sources open under it.

## Everyone

The whole family in columns, in the same frame as every view. It starts with Conor and any brothers and sisters, then parents, then grandparents, and so on back. Each generation has its own line first, then the people beside them, under "Their Families". Headings are in title case, like every other ("2nd Great-Grandparents"). Whoever married in comes right after the person they married. Conor's parents stand together and say "Father" and "Mother" before their years, and whoever married one of them comes after both. When the line under a name says somebody else's, the years go first ("Born 1973, married to Amos Merrow"), or they'd read as that person's. A name in the line under a name is never split across two lines. `app/src/data/generations.ts` does the sorting.

On a computer:

- **A name has its line under it,** never beside it, so every row is the same shape: 57px from one to the next.
- **Whoever has a picture gets a 40px round face,** 12px to the left of the name and centered on its two lines. Every name in a column starts at the same place, face or not, so the space with no face in it reads as the space between columns.
- **The columns:** the generation is 250 wide. The faces start 8px after it, and the names 52px after that. There are up to three columns, 8px apart, none narrower than 289px with its face.
- **When a page or search opens, the list makes room.** It ends 24px before the panel and goes to as many columns as fit: two at 1440, one at 1280. The generations and the first column stay where they are across the screen. The name that was pressed stays at the same height, still underlined, so nobody loses their place. Closing it puts the list back.

On a phone, and wherever there isn't room for both, the generation goes over its names. The rows are the same shape, and a face stands at the right end of its row, as in every list on a phone, so all the names line up with the generation.

## On a phone

The same pieces, sized for a thumb. Margins are 16px for glass and 20px for words.

- **The row:** 52px tall, 16px in from the sides, in the same place in every view: Map, Tree, Artifacts, Story, 20px words with about 10px either side, under the same dark lens. When large text makes the four words wider than the bar, they go in two rows of two: 104px tall, 26px corners, a 47px lens. Search is its own 52px glass circle, 10px to the right. Both step aside only while somebody types.
- **A view's two choices:** top right, 44px tall, 18px words, pale lens.
- **The name:** the same cloth case at 144 wide, 16px from the left, level with the choices. The cloth is solid, so it reads over a map or a photo with nothing behind it. What you press is 44px tall.
- **Under the clock:** the map and any photo at the top fade into the wall over their first 120px, counted from below the clock's own space. A page's words are gone by 62px below that space and clear by 102px, in eased steps (1, .97, .86, .6, .22, 0). With somebody's page open they're covered the same way, in the dimmed wall's color.
- **The page's edges:** Safari and Chrome color what's above a page with one flat color. So every view fades into `--dw-mist` at the very top, and the page has no edge there. The same color is the body's background and the page's `theme-color`. The mist is under the glass, so the bars stand in it. Behind an open sheet it's only 36px deep. A picture on the dark ink has no mist, and the bars go dark with it. At the bottom there's no mist. In Safari on an iPhone the page is `--sink` (200px) longer than the window, so views and sheets go on behind Safari's own bar. Everything is still laid out for the window, and the page never scrolls. Anything new that reaches the window's bottom edge goes on by `--sink` too. `app/src/styles/under.css` says why.
- **Where a page starts:** `--dw-page-top`, 88px below the clock's space, the same in every view.
- **The card:** 12px above the row and as wide as the row and search together. 96px tall, 26px corners, solid. A 64px round picture, the name at 25px, then the relation and the years at 15px. The whole card is one thing to press.
- **A person's sheet:** full width, 28px top corners, the same glass, over the view darkened with 34% ink. A 92px round picture, the name at 31px, and a 44px glass circle with the × at the top right. Family rows are 44px.
- **The picture row,** for Places and the Timeline alike: a 106 by 84 print, 18px of space, the title at 22px and the facts under it at 15px. Rows are 102px apart, with no lines between them.
- **The first picture** on Places runs edge to edge with no white edge, about 356px tall. The title under it is 34px. One with faces in it starts under the controls. One without runs to the top.
- **Back to Conor** is a glass pill 44px tall, 12px above the row, in the middle: Conor's 34px picture, then the words at 20px. It shows once Conor has scrolled out of the tree.
- **At 360 wide** the row's words are 19px with 8px either side, the name is 130px wide, and a view's two choices are 17px with 7px either side.

## The tree

- The line from Conor back is red, and it pales as it goes back. Brothers, sisters, husbands and wives are on `--dw-line`, 1.5px.
- When somebody's picked, only their line to Conor is red, at 3px.
- **The line is always whole.** It never breaks, whatever a step rests on. The Story draws no lines.
- **Back of the great-grandparents** the first screen shows bare branches, with no dots and no names. They're the shape of the family, not people to press one by one. The branches over somebody are one thing to press, at least 44px across, and they stay over that person, never over a neighbor. No faces among them: they'd be too small to know.
- **A parent nobody knows** isn't drawn: no word, no dot and no gap. The parent we know stands right over their child, and the line starts under that parent's name. The map does the same.
- **When a page opens** the tree and the fan keep their size and slide left. How far:
  - **At least** until these are 24px clear of the panel: whoever's picked, everybody on the red line and the whole red edge, Conor's parents and sister in the tree, and his grandparents in the fan.
  - **Then further,** so more names are clear. The tree stops when its first name is 20px from the left of the screen, and bare branches may run off there. The fan stops when its first slice is.
  - **Nobody is cut in half.** A name or picture the panel's edge would still cross fades out in 150ms. Lines and slices run on under the panel. A line to somebody who faded goes with them if it would stop short of the panel, so no line points at nothing.
- Names that sit side by side keep 24px between them. Where they can't, both go to two lines.

### Moving up the tree

Press the branches over somebody and the tree moves up to them. It's the same drawing, not another view, and every name on it can be read.

- **Whoever it is** stands at the bottom middle, at 28px with their relation. Under them, the red line runs down to Conor past each face and name.
- **Above them** are rows of parents, up to four. A row that would pass 12 names isn't started. Names get smaller by the row: 22, 21, 20, 19, on two lines, with the year somebody was born under them in Hanken 15. Faces go 74, 62, 54, 48 across, with the name on one line where it fits. No year or name ever sits on a line.
- **A couple** is joined by one line, and the line to their child drops from its middle. Each end stops 7px from the word it points at, the first name, even when the last name under it is wider. Two couples side by side keep 40px between them.
- **Over the last row** are bare branches again, thicker the more people are on them. Pressing them moves up again, so the oldest people are a few presses away. Pointing at them darkens them and the name under them together.
- **Going back:** the last name on the line says Back to Conor, underlined. Pressing anybody else on it moves the tree down to them. Tree in the bar goes back to the start too.
- **Pressing a name** opens their page and the tree stays where it is. If there are branches over that name, it moves up to them as well, so nobody has to find out that branches can be pressed. Their way down to Conor turns red at 3px, and everything else goes to `--dw-line`, with names and years at 80%, so the years can still be read.
- **Closing the page:** on a computer the tree goes back to where it was before. On a phone it keeps the line of whoever was open last, and they're in sight. If they're on the screen already, nothing moves. If they aren't, the tree goes to them behind the page, where nobody sees it, and they end up clear of the name at the top and the bar and Back to Conor at the bottom. When the page doesn't cover the tree, it glides there as the page closes, or is simply there with less motion. Somebody the tree doesn't draw, like a cousin, leaves it where it is.
- **The line to Conor** has 38px faces, 46px apart. With more than four people on it, 28px faces, 33px apart. More than seven fold in the middle ("5 More").
- **Somebody whose name is lost** is what we do know ("Wife of Walter Merrow"), in Hanken.
- **Two people with the same short name** on one screen get their full names.

## The fan

- **On a computer** it's half a wheel, opening upward from the bar, with Conor's 108px picture at the bottom middle. Each ring is one generation further back, and the rings get thinner as they go. **On a phone** it's the whole wheel with Conor in the center.
- **Three colors, one for each side we know,** at about the same width each. A side nobody knows gets no slice, no word and no gap. Each ring back is a little paler.
- **Names are always level,** never turned to follow the ring. On a computer the first four rings are all named, each ring at one size and never bigger than the ring inside it: 19px, then 16 in the fourth. A name keeps 8px clear of its slice's edges. Further back nobody is, so a bare slice never looks like a mistake. Parents and grandparents have their pictures. If a name in the first four rings doesn't fit, make the ring thicker. Never drop it.
- **Pointing at somebody,** or pressing them, puts a gold dot on their slice and a card beside it: the name at 25px, and the relation and years. The slices from them to Conor keep their full color, with one red edge around all of them together. Everybody else pales, names and faces both. Past the seventh ring the slices are slivers, so the edge gives way to one 3px red line out to the dot.
- **The card** stays 18 to 60px from the dot. It may cover pale slices with no names on them. It never covers a picture, a name or the red edge, and it goes further than 60px only when that's the way to miss a name.
- **Coming closer** (a pinch or the wheel) keeps the same proportions: the gold rim stays 1.3% of the picture, and a name stays 9 to 14px under it. The card stands 20px to the right of the picture. Nobody is shown in part. As soon as somebody's picture or name would go above 80px down, or come within 16px of the bar, the picture and the name fade out together in 150ms.
- **Red is only that edge.** Never fill a slice with it.

- **On a phone** only the three grandparents are named, inside their slices. Everybody else's name comes up on the card when they're pressed. The red edge gives way to the 3px line after the fifth ring, not the seventh.

## The Timeline

It's one long page on two columns, `dw-columns`: `Columns` and `Print` in `ui/columns.tsx`.

- **The left column** starts 112px in. It holds the big year at 72px and the title at 27px. It stays put while that moment's pictures go by, so nobody loses the year. Where names there have to wrap, people stand further apart than the lines of one name.
- **The right column** starts 492px in and is 700px wide. A picture comes first, then the sentence at 22px on 30px lines, 620px wide at most. Nothing goes under a picture, since the title and the sentence already say what it is.
- **Pictures come in two widths,** the whole column or half of it, and share its left edge, so the page has a steady right edge too. Nothing is taller than 400px. They can reach their own full pixels here, and no further.
- **A record is cut to the lines the story is about,** at whole lines of writing, with the gold band on the one that matters. A thin strip gets a few lines around it. Leave at least 10px of paper beside the words, and stop before the next column's rule. If the page has the very lines the story tells, show those, not the ones that only name the person. If a tear or a seam runs through the page, cut above it. The whole page opens when it's pressed. The band goes on only when some of the lines aren't theirs: a list that's all family has none. What the page says is typed out under it only when it's in handwriting.
- **The people in a moment** sit under its title with a 34px picture right after a name that has one, so the names line up. A name has no years beside it unless two people in that same moment share it. There's 92px between one moment and the next.
- **The years** are down the right edge as in every view, 32px in, oldest at the top.
- **On a phone** the columns stack: the year, the title, the picture, the sentence.

## A picture open

It opens over the page you were on, which blurs by 7px under ink at 90%, so nothing shows through. Over the live map it's the same ink with no blur (`dw-over`).

- **One frame for everything,** so nothing jumps as somebody steps through. The picture is on the left, in an 844 by 716 space that starts 32px in and 88px down, with its top level with the words. The words are where a person's page would be: 500px wide, 88px down, 32px from the right.
- **A photo** is as large as that space and its own pixels allow.
- **A record** fills that space with the part of its real page around the family's lines, and the gold band (34% here) on those lines. It ends between two lines of the page, never halfway through one, when there's white to end in. A thin strip on its own is hard to read and leaves the screen empty.
- **The words,** in order: the title at 27px, the year and place, the sentence, the people in it, then Whole Page (for a record) and How We Know, both underlined.
- **The arrows** are 44px glass circles, side by side at the bottom middle of the screen, where the bar was. They stay there whatever's open, so somebody can keep pressing one. With a person's page over the picture, pressing one closes that page and goes to the next picture.
- **The ×** is 44px to press and sits at the top right of what it closes. Over a picture or a phone's sheet it has its own glass circle. On a computer's panel and in open search it's bare, since that's already glass.

## Places

The same painted land and sea as the Overview, seen from straight above, still and a little quieter.

- **The land** runs off the screen or fades into the haze. It never ends in a square edge.
- **America and Europe** are closer together than they are. A soft band of the same haze lies where the ocean was cut, with no hard line in it, and it's gone before the bar. Nothing on the map says so.
- **Twelve places** are round pictures, picked for how much they matter to the family and not only by count. Each has a real picture, and it's wider the more people lived there: 6.1 times the square root of the count, and never under 26 or over 78, from the middle to the edge. The same rule in every century, so a size always means the same number. The name is under it, or beside it where a ship's line is in the way, with the count in Hanken 15.
- **Every other place** is a small gold dot with its name at 17px. When a name would touch something, it moves to another side of its dot. If no side is free, the dot goes too, until you're closer. A place with fewer than five people waits until you're closer or pick its century, so the first look stays calm. A mouse finds one that waits by coming within 22px of it (9px when something else is there): its dot and name come up over whatever's under them, the name on `--dw-wall-light`. The nearest one wins. One past the window's left edge says its name there, with a small arrow, as near as it can to level with where it is, however few people it has.
- **The crossings** are red with a pale casing, and they stay on water. One ends in a dot only if a record says where it landed. The rest fade away before the haze, never a cut end.
- **Pressing a ship** opens that ship: its name, its way and year, a picture of its list or the ship when the family has one, its people, then All the Crossings. Closing one opened from there goes back there. Its line stays full and the other ships drop to 35%.
- **With a person's page open,** the places they lived and their ships stay full, and everything else drops to 35%, the same as a search. A faded place or name the page would cut goes whole. The map moves until everywhere they lived and every ship they came on shows beside the page, with 16px to spare. It zooms out only when moving isn't enough.
- **The years** down the right pick a century: the circles go to that century's counts, a place with nobody leaves, and so do the other ships.
- **A place open** is the same map, closer. A town is a gold dot. A place known only by its district says "Around", over a soft patch of gold with no edge. The biggest town gets its dot and name first, and a smaller one that would touch either waits until you're closer. A bigger dot means more people, and no count goes on it: people who lived in two towns count in both, so the numbers wouldn't add up to the place's.
- **Its page,** in the same order on a computer and a phone: the name, the country and years, one picture edge to edge with its caption, the closest people, All 40 People, the chapter, Where They Went, then Next.
- **A place's picture** is often of the place, not of the family. Its caption says where and when, and nothing else.
- **The phone's list** ends its picture rows with The Crossings: a real ship, whole, and "Ships" with the years, the same line its page starts with. A place where only one person lived has them on a line of their own under it, with who they are to Conor ("Amos Merrow, great-grandfather"), so a place and a name never read as one.
- **People we can't put on the map** are one underlined line at the bottom left ("4 People Not on the Map"). It opens their names.

## The Story

Its files and addresses still say `summary`.

One step to a screen, and nothing on it that isn't the step. The largest thing is always places, names, faces or what somebody said, in Goudy, straight on the page. There are no cards and no columns.

- **It opens on places,** before anybody's name. East is on the right and west on the left, so every move goes right to left. An ocean is a wide empty gap. The place a family gets to is the largest and in ink. The ones before it are smaller and in slate, with the year beside each in Goudy 18 (25 on a computer). Two places on the same ground stand one right on top of the other.
- **A place whose turn hasn't come** waits at the edge, the same as a name does, and so does one a family has reached. They're small and in slate, across the ocean on the right and already here on the left, and none of them changes sides. They're there to be seen, so a screen reader doesn't hear them on every step.
- **The places give way to the names.** The last place of each family goes to where its name will stand and shrinks to the small line under it, and the name comes in above. No place crosses another on the way.

- **The three names** are the same three things all the way down. The one a step is about is the largest: about 100px on a phone, and an eighth of the width on a computer. The others wait at the edges, small (about 24px and 43px), in the same ink. They stand closer as the story goes on, and names that have come together wait together.
- **Somebody beside one of the three** is a little smaller and in slate (`--dw-ink-3`), so nobody takes them for one of the three.
- **The words** come under the picture or the names: one line at 28px and a few sentences at 20px on a phone, up to 38px and 26px on a computer. Where it's from is one quiet line at 15px. A step we aren't sure of has the "?" after its last sentence.
- **Two people who marry** are two round pictures, slightly overlapping, each with its own name right under it. The one of the three they come from is over them.
- **An old school print stays small** (about 100px on a phone, 140px on a computer), since its dots show when it's large.
- **The two steps about people with no last names** have only words, larger, with the page to themselves. No names, no pictures, and nothing moves.
- **The last step** is one photo, whole, with the three names large and stepped: beside it on a computer, above it on a phone.
- **Going on:** scroll, swipe, the arrow keys, or the round glass button. It's at the right on a computer, and at the bottom on a phone and on a tablet held upright, where the words reach the right edge. A thin ring on it fills as the story goes, and that's all that says how far along it is. The names start to move with the first touch.
- **With a person's page open** on a computer, the step fits itself to the room that's left.
- **Full Screen** is the same page for a whole room, with Back, "3 of 17", Next and Leave in one glass bar at the bottom. A press anywhere goes on. On a computer its button is in the top row on every step, beside Find Someone, and it opens on the step somebody is on. With little room, or large text, the button is only its picture.
- **A picture that didn’t come** keeps its frame and says "The picture didn’t open." in it. It comes by itself when the connection is back.
- **A phone held sideways** has the names on the left and the words beside them, never smaller than 15px. Next is at the right edge, and whoever's waiting is in the corners beside the bars. A strip along the bottom belongs to the bar, or to Full Screen's buttons, and no words go under it. A screen too short for that scrolls like any page.

## Motion

Things move to show where they came from. Nothing plays by itself, and nothing fades in on scroll, except in the Story, where the names cross the page as it's scrolled and one step's words are gone before the next one's come.

| What | How | With less motion |
| --- | --- | --- |
| Press | Scale to .96, 150ms | No scale |
| The Story goes to the next step | The three names, or the places before them, slide from where they were to where they are next, with the finger, or in 950ms after a wheel, a key or a button. A new place comes in from the east. The step where places become names takes 1.8 seconds | Each step is just there |
| The lens moves to another word | Spring .43 / .76, or 360ms `--dw-ease` | It's just there |
| Glass opens: search, a panel | Grows from what you pressed, spring .41 / .81, or 460ms | Fades, 150ms |
| Glass closes | Back the way it came, spring .35 / .95, or 260ms | Fades, 150ms |
| The tree moves up or down | Whoever was pressed travels to the bottom middle and the rows follow, 600ms `--dw-ease`. People on both screens move, the rest fade in 200ms | Fades, 150ms |
| Faces arrive in the tree | 34ms apart, from Conor outward, spring .57 / .73, first time only | All at once |
| A press on the map or fan, on a phone | The card rises 12px from the row, 260ms. Another face swaps the words, 150ms | Fades, 150ms |
| The card becomes a sheet | 460ms, and the face travels to its new spot | Fades, 150ms |
| A sheet closes | It follows the finger. Past a third of its height, or on a flick, 260ms | Fades, 150ms |
| Back to Conor | Scrolls home in 600ms, however far | Jumps |
| A thumb over the fan, or the box on a record | The path, the card and the ink follow at once, with no easing | The same |
| A picture opens | It grows from its place, spring .46 / 1, over the page you were on, darkened | Fades |
| Changing views | The bar, the name and search hold still. The page changes under them, 260ms | Fades, 150ms |
| The password page's cover opens onto the Overview, on the way in only | Shut until the Overview's still is here, then swings on its spine, 600ms. Gone within 1.5 seconds of pressing Open, or it doesn't play | The site is just there |
| The name, pointed at | The map slips out, 260ms | The gilt brightens |
| The name, pressed | Four folds, 60ms apart, all done in 900ms. Never holds up going home | The gilt brightens |

A spring is written as response, then damping. Curve: `--dw-ease`, `cubic-bezier(.22, 1, .36, 1)`. Anything can be interrupted and turned around partway.

## Words

- The whole family opens this site, so nobody in it is "you" or "your". It's "Conor", "Conor's grandmother" and "From Christoffer to Conor". `app/src/data/words.ts` has that wording, and every view uses it.
- A relation is the same however far back. At the top of somebody's own page and in a sentence it's "Conor's 3rd great-grandmother" (`kin` in `words.ts`). On a card, in a list, in search, in the Tree and in a row it's "3rd great-grandmother" (`kinWord`).
- From 2nd great-grandparents back, the line under a name on their own page says which side: "2nd great-grandmother on Conor's mother's side" (`kinLine`).
- Say the thing and stop. If the screen already shows it, cut the words.
- Never explain the map, the controls or how the site works.
- Nothing says how sure we are in words: no Probably, On record, Family story or We don't know, on the screen or read out. No picture says where it isn't from. The research keeps its labels in the data folder, and the build leaves them there.
- Licenses that ask for a credit get it on one page, Credits, from the foot of Everyone.
- Years read "1938 to 2018". One year alone says which it is ("born 1863"). Somebody with no years gets nothing.
- Don't print a count on every heading.

## Touch and focus

- Anything you press is at least 44px tall, even when it looks smaller.
- Focus is a 2px ink ring with a white one outside it, so it shows on the map too.
- With the keyboard on the map itself, the same ring stands alone in the middle of the screen, 28px across. It's never a frame round the window.
- Nothing is behind the bar: down at a town its buttons and notes end 16px above it, and Tab in a list never leaves a name under it.
- Try Again never loads the page while there's no connection. The message stays, with the keyboard still on Try Again. Over a darkened page its words are white.
- Hover never carries anything you can't get another way.
