# Design sheet

One look for the whole site: a family's printed history, laid beside a map. The names carry the character and everything else stays quiet. If a screen needs something this sheet doesn't have, change the sheet first.

- **See it:** `npx vite`, then `/design.html`. It shows every piece on paper and on dark, with made-up people.
- **Use it:** `app/src/styles/design.css`. Put `d-paper` or `d-dark` on the outside of a screen, then use the names below. The same names work on both grounds.
- **Older screens:** `base.css` and `site.css` still style them. Move a screen over whole. Don't mix the two on one screen.

## Type

| Face | Job | Never |
| --- | --- | --- |
| **Bodoni Moda**, sturdy cut | The site's name, and headings of 1.35rem and up | Small text, buttons, years |
| **Besley** | People's names, and anything you read as a sentence | Buttons, labels |
| **Hanken Grotesk** | Years, places, relations, labels, buttons, search | Names |

There are six sizes, and 1rem is 17px. Nothing goes under 15px.

| Class | Size | For |
| --- | --- | --- |
| `d-title` | 40 to 60px | One per screen: whose page this is |
| `d-head` | 31px | A generation, or a part of a page |
| `d-sub` | 23px | A smaller part: Parents, Children |
| `d-read` | 20px | A person's story |
| `d-name` | 17px | A name in a list, on a card, in a panel |
| `d-small`, `d-year` | 15px | Everything else |

- A name is always `d-name` or bigger, and always the darkest thing in its row.
- Years read as a range, "1938 to 2018", and line up down the page (`<Years>`): born under born, died under died. "to" and "about" are in the quiet color.
- One year on its own says which it is ("born 1863"). Somebody with no years gets nothing.
- When nobody knows a name, print the relation instead ("Grandfather"), in the quiet color and a lighter weight. Never "Name not known".
- No all caps, no wide letter spacing, no small label above a heading, no dots between facts.
- Names wrap onto a second line. Never cut one off.

## Color

| Name | On paper | On dark | For |
| --- | --- | --- | --- |
| `--ground` | `#fafbfa` | `rgb(22 33 38 / .97)` | The page, or a panel over the map |
| `--text` | `#16211f` | `#f6f9f8` | Names, headings, sentences |
| `--text-2` | `#4b5653` | `#c3cdca` | Years, places, relations |
| `--text-3` | `#626c69` | `#a3b0ad` | "about", labels, hints in a field |
| `--tone`, `--tone-2` | `#eef2f0`, `#e3e9e6` | white at 8%, 14% | A row under the mouse, then pressed or picked |
| `--rule` | 16% ink | 16% white | The few lines there are |
| `--branch` | `#87918d` | `#7f8d8a` | Lines that join people |
| `--mark` | `#a82e1c` | `#ff8a70` | The one line from you to somebody, and nothing else |

- **The red means the family line.** It marks the thread on the map, and in the tree the one line from you to whoever is picked. Every other line is `--branch`. It's never a button, a link or a warning.
- Every text color reads at 4.5 to 1 or better on its ground and on `--tone`. On `--tone-2`, use `--text` and `--text-2`.
- Paper is cool and nearly white. No cream, no paper texture.

## Space

Eight steps: `--s-1` 4px, `--s-2` 9, `--s-3` 13, `--s-4` 17, `--s-5` 26, `--s-6` 38, `--s-7` 51, `--s-8` 85.

- Inside a row, 1 to 3. Between a heading and its list, 3 or 4. Between parts of a page, 7 or 8.
- Space separates things. Use a line only where something scrolls under something else, or under a search field. Never use a line and a gap for the same job, and never put lines between rows.
- Text lines up on one left edge. A row's tone runs 13px past that edge, so the words don't move.

## Corners and shadows

- Rows 6px, buttons 8px, panels 14px. Photos and records are prints, so their corners are square.
- Only a panel over the map has a shadow (`d-panel`), and it falls down and to the right, as the light does on the maps. Nothing on paper has one.
- No rounded pills, no outlined boxes, no cards inside panels, no initials in circles. Someone with no picture has no picture.
- In a list, a face is a small square print beside the name (`<Print>`), only where there's a real one. Everybody's name still starts on the same edge.

## Pieces

- **Button, `d-btn`.** Filled. One per screen at most, for the thing most people came to do.
- **Text button, `d-text`.** Every other choice. Underlined, no box, no icon and no arrow. Wrap its words in a `span`.
- **Link, `d-link`.** Inside a sentence. Same color as the sentence, with a thin underline that darkens under the mouse.
- **Row, `d-row`.** The whole row is the button. It changes tone and nothing moves.
- **Search, `d-field`.** One line underneath, no box and no magnifying glass.
- **Focus.** A 2px ring in the text color. Add `d-onmap` to a control that sits straight on the map, and its ring gets a dark edge too.
- **Touch.** Anything you press is at least 44px tall on a phone.
- **Motion.** Tone changes take 140ms. Move something only when it helps a person keep their place, and turn it off when they've asked for less motion.

## The name

`app/src/art/the-deweys.svg` is the drawn name, and `the-deweys-small.svg` is the same drawing with heavier thin strokes for under 200px wide. Both take their color from the text around them. In the app, use `<Wordmark title={…} />` (add `small` for the corner). Leave at least the height of its D clear on every side, and don't put a line through it, a shadow under it or a box around it.

## Words

- Say the thing and stop. If the screen already shows it, cut the words.
- Never explain the map, the controls or how the site works.
- Buttons say where you're going: Start here, Find someone.
- The four labels are exactly On record, Probably, Family story, We don't know.
- Don't print a count on every heading.

## The plain views

Every view that opens beside the map starts from this, whichever ones they turn out to be. The tree lines and faces below are for a view that draws the family.

- **Background:** plain paper, `#fafbfa`, edge to edge. No map, texture, gradient or panel behind it.
- **Lines:** `--branch`, 1.5px, the same for everybody at every depth. The picked person's line back to you is `--mark` at 2.5px. Lines never touch a name.
- **Names:** Besley 500 at 17px. The person in the middle is 23px at weight 560. Years and relations are Hanken at 15px.
- **Nothing shrinks below 15px.** When there isn't room, show fewer people, not smaller ones. Someone too far out to read is a line with no name until you move closer.
- **Faces:** where a line ends in a face, it's a circle with no ring or shadow, 44px, or 72px for the person in the middle. In lists it's the small square print. Somebody with no photo is just their name, on the same line as everybody else.
- **Somebody missing** is the relation in the quiet color ("Grandfather"), with their line drawn like any other.
- **Behind a panel:** put `on-paper` on `<html>` while a plain view is up, so an open panel dims it lightly. The map keeps the darker one.
- **Along the top:** the small name on the left, everything else on the right as plain words. No bar, boxes or icons.

## On the map

Lines, people and places on the map follow the type and color above: names in Besley, years in Hanken, the family line in `--mark`. The exact widths and sizes come from the tree-over-the-map work and get added here.
