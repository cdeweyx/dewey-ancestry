# Dewey Ancestry

A private family-history site: the family from above. Forward is back in time, left to right is west to east, and you zoom into a place, a person, and the ink on a record. Stage: Conor approved `docs/plan.md` and the direction (daytime, over old maps, with the real family), and the build is on. The site is hosted at `ancestry.conordewey.com`, behind a password, at $0. Anything that costs money needs Conor's yes. A night look is still open, and nothing waits on it.

- **Family data never goes in git.** It lives in `~/Documents/development/projects.nosync/dewey-ancestry-data`. Ask before sending any name, date, place, photo or record to a search, a model or any other service.
- **A pull request's title, description and comments carry no counts, no names, no places and nothing from the family file.**
- **Living people show the same as everyone else,** on the hosted site too. The one limit: never search for them online. Use only the family's own tree and what Conor tells us.
- **Views:** Overview (the live map) is the main one. The others are Tree, Artifacts, Places, Timeline and Story, in that order (Story is `summary` in code and addresses). Find someone is a glass search control. The plain list stays.
- **Reading the tree:** use `tools/stock`, on the read-only copy in that folder. It prints counts, towns and years only, and those results stay out of git too.
- **No scraping or signing in to Ancestry.** `docs/research/02-ancestry-export.md` has the allowed routes.
- **No truth labels on the site.** On record, Probably, Family story and We don't know are research notes, and the build leaves them in the data folder. Something we truly aren't sure of has an `unsure`: one plain sentence, shown by a "?" (`docs/views.md`). Never on anybody living. A paper to press is a "Record". A caption says only what the picture or page shows.
- **No invented faces, voices or quotes,** and no stranger's face or profile for a relative. Never distort a real person's picture.
- **Samples use the made-up Merrows,** labeled as made up.
- Research is in `docs/research`. `00-lanes.md` says what each report had to answer.
- **Work is tracked in Linear:** team Dewey Ancestry (ANC), project Dewey Ancestry. A PR that finishes an issue says `Fixes ANC-n`. One that doesn't keeps the key out of its title and branch, since merging closes the issue. Nothing about a real relative goes in Linear.
- **Before a merge:** run `npm ci`, `npm run build` and `npm test` on the Mac, and write the result in the PR. GitHub doesn't run them by itself.
- **The six views:** the map is the first. `docs/views.md` has the rules for building one of the others, all inside its own folder in `app/src/views`.
- **Design:** `DESIGN.md` has the look, and `app/src/styles/system.css` is the same thing in code. New screens use only those. `app/src/styles/design.css` is the older look and goes when the last screen has moved.
