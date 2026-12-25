# Dewey Ancestry

A private family-history site: the family from above. Forward is back in time, left to right is west to east, and you zoom into a place, a person, and the ink on a record. Stage: Conor approved `docs/plan.md` and the direction (daytime, over old maps, with the real family), and the build is on. It runs from Conor's Mac only. Hosting behind a password comes later, and only on Conor's yes. A night look is still open, and nothing waits on it.

- **Family data never goes in git.** It lives in `~/Documents/development/projects.nosync/dewey-ancestry-data`. Ask before sending any name, date, place, photo or record to a search, a model or any other service.
- **Reading the tree:** use `tools/stock`, on the read-only copy in that folder. It prints counts, towns and years only, and those results stay out of git too.
- **No scraping or signing in to Ancestry.** `docs/research/02-ancestry-export.md` has the allowed routes.
- **Truth labels, in words:** On record, Probably, Family story, We don't know. Pictures: Photo, Record, From the time, Drawing. A caption says only what the picture or page shows.
- **No invented faces, voices or quotes,** and no stranger's face or profile for a relative. Never distort a real person's picture.
- **Samples use the made-up Merrows,** labeled as made up.
- Research is in `docs/research`. `00-lanes.md` says what each report had to answer.
- **Work is tracked in Linear:** team Dewey Ancestry (ANC), project Dewey Ancestry. A PR that finishes an issue says `Fixes ANC-n`. One that doesn't keeps the key out of its title and branch, since merging closes the issue. Nothing about a real relative goes in Linear.
- **The six views:** the map is the first. `docs/views.md` has the rules for building one of the others, all inside its own folder in `app/src/views`.
- **Design:** `DESIGN.md` has the type, colors, spacing and pieces, and `app/src/styles/design.css` is the same thing in code. New screens use only those.
