# Dewey Ancestry

A private family-history site: the family from above. You fly forward to go back in time over old maps, find a person, land where they lived, and zoom to the ink on their records.

The real family never goes in this repo. It lives in a data folder on one Mac (`dewey-ancestry-data`), and the build reads it from there. Everything here runs on the Merrows, a made-up family.

## Open the real one

- **Anywhere:** [ancestry.conordewey.com](https://ancestry.conordewey.com), with the family's password. A visit lasts 30 days. Sign Out is at the end of the Everyone page.
- **On the Mac with the data folder:** double-click `Dewey Ancestry.app` in that folder. It needs no password or internet connection, and it stops by itself after the last window closes.

The two copies come from the same code. The online one leaves out every picture and record that isn't marked to go online. `docs/hosting.md` has how to put up a new version, go back to the last one, take the site offline and change the password.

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
| `npm run build:next` | Builds the real family beside the copy in use, so it can be checked first |
| `npm run build:hosted` | Builds the online copy, with only what's marked to go online. It doesn't upload anything |
| `npm test` | The family logic, the builds, the server, the password and the privacy check |
| `npm run test:browser` | A whole visit, the views, a slow first visit, a page that can't open, and signing out with two tabs open, in Chromium. Each file in it also runs in Safari's engine |

## Where things are

- `app/` is the site: Preact and TypeScript, built with Vite. `app/src/data` is the family logic, `app/src/ui` is what you see.
- `app/src/flight/types.ts` is what the site needs from the view from above. The real flight and the landing are dropped into the data folder's `parts/`, and `plain.ts` stands in when there isn't one.
- **The map's own source code** isn't in git. It's in `flight/source` in the data folder (`~/Documents/development/projects.nosync/dewey-ancestry-data`). The next change to it is waiting in `flight/next-time`, with a note on what it still needs.
- `tools/site/pack.mjs` puts a site together. `verify.mjs` checks it before it replaces the last one.
- `server/` runs it on this Mac. It can also let a phone on the same Wi-Fi in, with a new password each time.
- `host/` is the online copy's password page, and the scripts that check, upload and undo a version.
- `tools/stock` takes stock of the tree without printing names.
- `docs/` has the plan and the research.
