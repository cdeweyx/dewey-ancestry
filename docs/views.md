# The six views, and how to add one

The map is the first view, called Overview, and it's where everybody lands. Five simpler views sit beside it: **Tree, Artifacts, Places, Timeline and Story**, in that order everywhere. The Story was called Summary, so its folder, classes and address still are (`summary`, `su-`, `#/summary`). The frame around them is built, and each one can be built by somebody else at the same time. The map's source code is in the data folder, not in git: `flight/source`, with its next change waiting in `flight/next-time`.

## What the frame does, so a view doesn't have to

- **Addresses:** `#/tree`, `#/timeline/1880`, `#/places/oslo?person=p60`. The first word is the view, what follows is the view's own, and `?person=` is whose page is open over it. Back, forward and a copied link all work.
- **Loading:** a view's code and styles are fetched the first time somebody opens it. If they can't be fetched, or the view stops with a mistake, that view says so and the rest keeps working.
- **The map:** it's put away while a view covers it. It comes back exactly where it was.
- **Getting around:** a view never draws its own way to the others. Switching back returns to where you were in that view, scrolled to the same spot. Addresses are the same on every size.
  - **A computer** has the name at the top left, Find Someone at the top right and the six names along the bottom. They take the first 88px and the last 98px. Start your page at `var(--dw-page-top)`, which adds the clock's space on a phone. The Tree's two choices are in the top middle. None of them moves when a page opens. The page stops 16px above the bar.
  - **A phone** has the name at the top left and one row at the bottom, the same everywhere: Map, Tree, Artifacts, Story and a round search. The row steps aside only while somebody types in Find Someone. The lit word's two choices sit at the top right:

    | Word | Choices | Addresses |
    |---|---|---|
    | Map | Family, Places | `#/`, `#/places` |
    | Tree | Tree, Fan | `#/tree`, `#/tree/fan` |
    | Artifacts | Photos, Records | `#/artifacts`, `#/artifacts/records` |
    | Story | Story, Timeline | `#/summary`, `#/timeline` |

  - Only what's switched on shows. When one of a pair is ready, there's no choice to make, so none shows.
  - **Pressing the lit word** goes back to how the view opens. The frame closes the page, clears `path` and scrolls to the top. `start` goes up by one, so put back anything else you keep, like a filter or a zoom.
  - On a computer the Artifacts view has three choices of its own, so the frame draws no Photos and Records there.
  - **Something that covers the whole page** (a picture opened up, the Story at full screen) gets `data-cover` on its element while it's there. The name, the six names, the choices and Find Someone hide, and a phone keeps its row.
  - **A sheet of your own** on a phone: call `setSheet(true)` when it opens and `setSheet(false)` when it closes. The name and the two choices dim with the page behind it and can't be pressed, and the row stays bright on top of the sheet. The page behind is yours to dim, with `dw-dim`. A person's page does all of this itself. Inside a sheet, the words are gone by the row's top edge: lay the sheet's own color over its end with `mask-image: var(--under-bar)`.
  - The room the row takes is `var(--row, 0px)`. The frame already leaves it at the end of a view that scrolls. A view that fills the screen, or pins something to the bottom, leaves it itself. On a phone, leave the first 64px free under the clock, for the name and the choice: `calc(64px + env(safe-area-inset-top))`.
- **Finding something besides a person:** `offer(rows)` gives Find Someone your view's own rows (a place, say), each with a name, a few words under it and what a press does. Up to two show above the people, once what's typed starts a word in the name. Call `offer(null)` on the way out.
- **A person's page, a picture, Find Someone:** they open over any view and close back to it. `inset` says how many pixels an open page or an open search takes at the right (a computer) or the bottom (a phone), so your view can slide out from under it. It's zero when neither is open, and on a phone when the page covers most of the screen.
- **Opening a picture:** `openPicture(list, i)`, with the pictures of your view in its own order, since the arrows go through them. It opens the way Artifacts does, whichever view it's in, and closes back to the same spot. Put `data-pic={pic.id}` on the button that shows it, and it grows out of there.
- **Who's being looked for:** `lit` is everybody who matches what's typed in Find Someone. Keep them bright and fade the rest back a little. It's `null` when nobody is being looked for.
- **What to call somebody:** `../../data/words.ts` has the words, so every view says the same thing. `nameFor(f, p)` is their name, or what we do know ("Wife of Amos Merrow"). `kin(f, p)` is who they are to Conor at the top of their own page and in a sentence ("Conor’s 8th great-grandfather"), `kinWord(f, p)` is the same thing everywhere else ("8th great-grandfather"), and `kinLine` adds the side. Never write those yourself.
- **The page itself** is `ui/person.tsx`, which belongs to one chat. Ask there for a change.

## Your view

Everything is in `app/src/views/<your view>/`. You edit nothing outside it.

| File | What it is |
|---|---|
| `index.tsx` | The view, as the default export. It gets `ViewProps` from `../view.ts`, and that's all it needs from the app |
| `ready.ts` | `false` until it's finished. `true` puts it in the switcher for everybody. Fan and Records have a switch of their own beside it: `export const parts = ['fan']` in the Tree's, `['records']` in the Artifacts' |
| Anything else | Your own parts and styles. Bring styles in from `index.tsx` |

If it needs files made ahead of time, put them in `parts/views/<your view>/` in the data folder, and they arrive as `base`. `VIEWS` in `tools/site/folders.mjs` lists each file and every field it may have, and the build stops on anything else, so add yours there. A picture goes in only when one of those files asks for it. They go in the hosted copy only with a `hosted-ok` file beside them, and it has to be empty. They're packed once the view is on, and a build stops if a view that's on takes `base` and its folder isn't there. For a private look before that, add `--every-view`.

**To show part of a scan, let the site cut it.** Anything in those files with a `picture` and a `look` (a computer's part), `phone` (a phone's parts) or `small` (a row's) gets `cuts` beside them: small files with only that ink, so nobody downloads a whole page to see a strip. `tools/site/cuts.mjs` makes them from pictures already in that copy, and checks each one's ink against its picture before a build replaces the old one. `ui/columns.tsx` and `ui/picture-row.tsx` show them.

## Rules

`tests/views.test.ts` checks the first four.

1. **Bring in only** your own folder, `../view.ts`, `../../data/`, `../../ui/`, `../../motion.ts` and Preact. Never another view, and no new package.
2. **Start every selector with `.v-<your view>`,** and every animation's name with `<your view>-`.
3. **Colors come from `system.css`,** through its variables. So do type, spacing and pieces: `DESIGN.md` has them.
4. **No real names, dates or pictures** in the code. Everything comes from `f`.
5. **Put the `heading` ref on your one `h1`,** with `tabIndex={-1}`. It gets the focus when the view opens.
6. **Check `path`.** Anybody can type an address, so one that means nothing shows the view as it opens.
7. **Go through `setPath`** for a place somebody would go Back to. Use `'replace'` for a small change, like a filter, and `'close'` for an X, with the path of what's under it. Never call `history.back()`: somebody may have been opened in between. `closeTo` in `route.ts` finds the way back.
8. **Pictures load as they come into sight:** the `Picture` piece in `ui/bits.tsx` does that. A picture's `cut`, `max` and `whole` are rules about how it may be shown, so keep to them. One marked `whole` is never trimmed, at any size: where the shape is fixed, use `object-fit: contain` and leave space around it. It never has a face. `node tests/whole.mjs` looks for a trimmed one in every view.
9. **Clean up when it closes:** listeners, timers, frames, observers. A view is taken away when you leave it.
10. **Design the phone on its own.** `small` says it's one. `still` says to leave out motion.
11. **Say what we know, and nothing about how sure we are.** Where the data has an `unsure`, put `<Words text unsure />` or `<Unsure why />` from `ui/unsure.tsx` on it. `tools/site/unsure.mjs` lists every place one can go, and stops the build on one anywhere else, on one about somebody living, and on a leftover `doubt`. `node tests/plain.mjs` reads every page for the old words.

If you need something changed outside your folder, ask the chat that owns the frame.

## Seeing it

On this Mac, add `?views` before the `#`: `http://localhost:4322/?views#/tree`. That shows every view, ready or not. It does nothing anywhere else. `&plain=timeline` puts a plain page of names in that view's place, which is what the frame's own tests use.

Start your class names with a few letters of your own (`su-` in the Story). The site's own styles use plain names like `page`, and they reach into every view. `tests/class-names.test.ts` fails when one is used twice.

- `npm test` runs the rules above.
- `node tests/views.mjs` opens every view in a real browser, on the made-up family. Give it an address, `webkit` and `390x844xt` for another build, engine or size.

## The Story as a film

When the data folder has `stories/finished/film/film.json`, the Story is a film: one screen held still, and everything on it drawn from how far the page has been scrolled. Without that file it's the steps below, so the two can be switched by adding or taking away one file. The Merrows' film is `samples/film.mjs`, and `npm run build` makes it in `build/sample-film`.

- **A film is a list of shots,** and a shot has one to ten lines. `app/src/views/summary/film.ts` says what's in one. The kinds are `window` (the drawn room and hills), `sea`, `map`, `photo`, `paper` (a record, with a light and a yellow mark that go to the line being read) and `type` (names set large).
- **`tools/site/film.mjs` stops a build** when a line has over 22 words or 140 letters, a dash or a hedge, a name opens a page nobody has, a mark leaves its page, or a picture doesn't say what's in it. A picture in the finds list follows that list's rules. Any other needs `online`, a few words on why it may go on the hosted site.
- **Three things a film can ask for:** a photo with last names can open to the whole picture once they've gone (`opens`, in its shot's last line), a road on the map can be drawn a leg at a time and rest at each place (`over`), and a page's button can say what it opens (`press`).
- **Nothing is moved against the scroll.** The stage is held by the browser, and words fade where they stand.
- **A phone never opens the live map for it.** That stopped the page for half a second. It gets two pictures of the map that turn into each other, with the lines drawn over both. A computer flies the real map, and has the same pictures until that's ready. They're `stills`, each with a `-small` one for a phone, and they're taken again when the map's look changes.
- **On a phone the words come first,** and a picture gets the room left over the longest line of its shot.
- **In a window under about 560px tall** (a phone on its side, a small computer window) the words are smaller, in a wider column, and a page as wide as the screen stands beside them. A computer's window as narrow as a phone is laid out like one. No words go under a button at any size: `tests/film.mjs` reads every line at six small ones.
- **Drawn things say so in Credits,** and never claim to be one real building or skyline.
- **`host/check-views.mjs` checks the film in a copy that's about to go up,** with `host/check-film.mjs`: it says what our `film.json` says, shot by shot, and every picture has its own yes. Which pictures may only be shown whole comes from `site-content/picture-rules.json` in the data folder, the same file the build reads. If that list is missing, the check stops. A picture that isn't in the finds list needs a line in `site-content/film-pictures.json`, for that exact file, since the film can't give its own pictures permission. The ones we made share one line there (`made`), which still names each exact file. A picture that may only be shown whole can't be moved in on, trimmed or marked either. And `host/check-look.mjs` makes each picture again from ours and compares them: by light and dark, or byte for byte for a picture of the map.
- **To test it:** `node tests/film.mjs`, and again with `build/sample-film webkit`.

## The Story's steps

The Story is one story in seventeen steps, one to a screen. The first five are the places the family comes from, and the way west from each. Then three people start far apart, and each marriage and child brings their names closer, until all three are in one house. How close the names stand is the story, so somebody who reads no words still sees it. It isn't a family tree: no lines between people, and no generations.

The Story has no folder of its own files. `tools/site/story.mjs` makes its words and pictures fresh each time a copy of the site is made.

- **The words** come from `stories/finished/steps.json` in the data folder, and nowhere else. The Merrows' are in `samples/steps.json`. A step has a `kind` (`places`, `names`, `quote`, `plain`, `faces`, `name and face` or `photo`), its largest words in `big`, a line in `bold`, a few sentences in `words`, and a source. `unsure` says why we aren't sure of it, and puts a "?" after its words.
- **A step of `places`** has the places in `big`, oldest first, a year or `null` for each in `years`, and in `leads_to` whichever of the three names they lead to. How they're drawn comes from that. No years at all is four places apart from each other. More than two is a way west, a place at a time. Two with a year on the first is an ocean between them, and two without is the same ground. The last place of the last step that leads to one name is where that name will stand. `towns.ts` has how they move.
- **`together`** says which of the three names are with each other by that step. It's `null` when the step is about people nobody can connect to a name, and then the names leave the page.
- **The lines of a record** are in `stories/finished/steps-looks.json`, by the step's old number (the `places` steps have none) or its own word: the `find`, and for each line its part of the picture (left, top, width, height) and its `alt`. `of` is the start of the file's own hash, so when a file is replaced the build stops until somebody looks again.
- **What stops a build:** a picture that isn't in this copy (so one that stays on this Mac stops the hosted copy), a face with no round picture, a line cut from a picture that may only be shown whole or from a record the step isn't about, a name we can't match to one person, a step we aren't sure of that doesn't say so, and anything the words may not say.
- **The names move** in `drift.ts`. Every step has its real names in their places. Between two steps those are hidden, and one set over the page slides from the first places to the next, as far as the page has been scrolled. Everything else on a step holds still and fades, and the browser holds it (`position: sticky`). Never move something back against the scroll in code: an iPhone tells the page about a scroll a frame late, so it shakes. `node tests/steady.mjs` scrolls like a finger and catches that. On a short screen the words get a little smaller on every step, and a step's names and pictures only as much as that step needs. When that isn't enough (large text, a phone on its side), and with less motion, each step is still.
- **The address** has each step's own word in it (`#/summary/joseph-and-ida`), so steps can be added in front and a link still opens the right one. `tools/site/story.mjs` makes the word from the step's largest words, or takes the step's own `at`. It changes in place, so Back leaves the story. It changes once a step is there. So whatever's pressed during a slide (the menu, Find Someone, Full Screen, a name) puts the step there first, and only then does what it does. A number still opens the step it opened when an address was a number, and a year from the old Summary opens the first step.
- **Full Screen** is the same page with nothing else on it.
