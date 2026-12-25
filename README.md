# Dewey Ancestry

A private family-history site: the family from above. You fly forward to go back in time over old maps, find a person, land where they lived, and zoom to the ink on their records.

The real family never goes in this repo. It lives in a data folder on one Mac (`dewey-ancestry-data`), and the build reads it from there. Everything here runs on the Merrows, a made-up family.

## Run it

```sh
npm install
npm run setup          # runs the privacy check before each commit in this copy
npm run build          # the made-up family, into build/sample
npm start              # opens it at http://localhost:4317
```

**Before a merge:** run `npm ci`, `npm run build` and `npm test` on the Mac, and write the result in the PR. GitHub doesn't run them by itself.

**What the privacy check covers:** on the Mac with the data folder, it looks for the family's full names and for copies of their photos and pages. Anywhere else it can't see those, so it only checks for kinds of files that don't belong here. It doesn't catch a surname alone, a place, a date or a commit message, so read those yourself.

| Command | What it does |
|---|---|
| `npm run build:family` | Builds the real family into the data folder, and makes `Dewey Ancestry.app` there to double-click |
| `npm run build:hosted` | The same, without anything marked "this Mac only". See `docs/hosting.md` |
| `npm test` | The family logic, the builds, the server, the password and the privacy check |
| `npm run test:browser` | A whole visit in Chromium and Safari's engine |

## Where things are

- `app/` is the site: Preact and TypeScript, built with Vite. `app/src/data` is the family logic, `app/src/ui` is what you see.
- `app/src/flight/types.ts` is what the site needs from the view from above. The real flight and the landing are dropped into the data folder's `parts/`, and `plain.ts` stands in when there isn't one.
- `tools/site/pack.mjs` puts a site together. `verify.mjs` checks it before it replaces the last one.
- `server/` runs it on this Mac, lets a phone in with a password, and can put the whole site behind a password later.
- `tools/stock` takes stock of the tree without printing names.
- `docs/` has the plan and the research.
