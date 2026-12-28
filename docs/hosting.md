# Hosting

The hosted copy is at `ancestry.conordewey.com`, behind one shared password. The Mac copy keeps working on its own and doesn't need it.

It sits at the root of its own address, so the app's addresses stay relative (`base: './'` in the Vite config). `conordewey.com/projects/dewey-ancestry` only forwards to it, and that forward belongs to the Personal Website project.

## How the password works

A small program on Cloudflare (`host/src/worker.js`) runs before every file. Without the password a visitor gets the sign-in page or a plain refusal, and no page, script, picture or data file of the family's.

Two files open without it: `share.jpg` and `apple-touch-icon.png`, in `host/src/open`. They're what a chat app shows when somebody shares the link, they're part of the door itself, and they hold nothing about the family. Like every picture they stay out of git, so in a new copy of the repo run `node host/make-placeholder.mjs` first, which draws plain ones. `node host/check-open.mjs` checks them. The real ones live in the data folder's `door/`. So does the finished password page, since it has pictures inside it. `host/src/sign-in.html` is a plain stand-in with the same form. `zsh host/before-upload.sh` puts them in `host/src/open` and stops if either is missing or a plain one, and so does `host.mjs release`, so a plain one can't go online. For the same reason the front page answers 200 when signed out, with the sign-in page. Every other address answers 401.

- **A visit lasts 30 days.** After that, or when the password changes, every file but the front page answers 401. The app then reloads itself, which brings the sign-in page (`app/src/door.ts`). Signing out in one tab closes the others, one that's still loading too (the top of `app/public/first.js`). Only a page a hosted build marked `data-hosted` does that, and `host/check-folder.mjs` stops one without the mark.
- **Guessing is slow.** Five wrong tries from one address, then a wait that grows from 1 minute to 60. Everyone new shares 20 wrong tries an hour. A device that has signed in before has its own count, so a stranger can't lock the family out.
- **The password is never in git or at Cloudflare.** It's in `~/.config/dewey-ancestry` on this Mac. Cloudflare gets a fingerprint of it.

## What goes up

Only the folder `npm run build:hosted` makes, which is `site/hosted` in the data folder. It holds everything Conor has said yes to, living people included.

- **Pictures, records and sections** go up only when they're marked `"where": "hosted too"`. Anything with a `hosting` field stays home, whatever its mark says.
- **The maps, landings, record prints and the stills of the Overview** go up only when their folder has a `hosted-ok` file. A print cut from a held-back record stays out with it.
- **The held-back list** is `site-content/held-back.json` in the data folder.

`tools/site/verify.mjs` stops the build if something held back got in, `tools/site/shown.mjs` stops it if a note to ourselves would show on a page, and `host/check-folder.mjs` looks again by file, by look and by name.

The names, dates and places of everyone in the family file are in the hosted copy, living people included.

## Putting a new version up

The upload routine, its scripts and the history of every upload are in `hosting/README.md` in the data folder (`~/Documents/development/projects.nosync/dewey-ancestry-data`), not in git. Read it before an upload. The steps below are the short version.

1. `python3 -I site-content/mark-hosted.py`, in the data folder. New pictures start as "this Mac only", and this marks the ones that may go up.
2. When the family file, the map or a face has changed: `npm run stills`, with no other browser open. It takes the stills of the Overview again and puts them in `site/stills/opening/overview` in the data folder. Look at them, then add an empty `hosted-ok` file there. The build stops if any of the three has changed since they were taken.
3. `npm run build:hosted`. It copies the finished stories into the Timeline's folder first. Build the Mac's copy from the same code and data, and hand them over in one folder: `hosted` and, beside it, `mac`. Hosting's check compares the two with `host/pair.py`, and stops when the Mac's is missing.
4. It stops if a view that's on is missing its files, or the stills of the Overview or their `hosted-ok` mark are missing. There has to be a still for every kind of screen in `tools/still/kinds.mjs`, taken at the sizes it lists.
5. `node host/check-folder.mjs <built site> <data folder>`. It must print no line that starts with WRONG. `zsh host/before-upload.sh` runs it with the checks of the views' files and the whole record pages. `host/check-strips.py` looks for pieces of held-back pages, and `host/pair.py` compares the copy with the Mac's (`host/README.md`).
6. Open the build in a browser, at computer and phone sizes.
7. `cd host && node host.mjs release <built site>`

To try the door on this Mac first: `zsh host/local.sh <built site>`, then `node host/test.mjs http://localhost:8799 <password file>` and `node host/sweep.mjs <built site> http://localhost:8799 <password file>`. The test password is `~/.config/dewey-ancestry/test-password`.

To look at the real address the way a person would: `node host/visit.mjs chromium|webkit computer|phone [slow]`. Its pictures go in `.context/tmp/look/online`, since they show the real family. `/sign-out` ends the visit on that device and clears what its browser kept. The page itself is never kept, so Back can't show it again: `node host/back.mjs chromium|webkit` checks that.

**A first visit** has a limit, in `tools/site/first-visit.mjs`: the pack stops when what a phone or a computer loads before anybody presses anything goes over it. `node tests/first-visit.mjs <built site>` times it on a slow phone.

## Undoing it

Run these from `host/`:

- **Back one version:** `node host.mjs back`
- **Offline, and on again:** `node host.mjs off`, then `node host.mjs on`
- **What's live:** `node host.mjs status`
- **A new password:** put it in `~/.config/dewey-ancestry/site-password`, run `node host.mjs password`, then release again. Everyone signs in again.

## Credits

An open picture shows its source under How We Know, linked to its page. A Creative Commons picture also names its license and links to it, and one that allows no changes is only ever shown whole. Norwegian records say "through Digitalarkivet". The fonts' license is in `app/public/fonts/OFL.txt` and goes up with them.

## Cost

Nothing, on Cloudflare's free plan. If that changes, it's Conor's decision before anything is bought. To stay free, each request has to take under 10 ms of computing, so the password check is a fast keyed one and the server never unpacks, resizes or rewrites a file.

## Running the private copies

Use these commands on the Mac with the separate data folder. The sample doesn’t need them.

- **Local copy.** `npm run build:family` builds the site and creates `Dewey Ancestry.app` in the data folder. Double-click the app to read offline. It closes the server after the last window closes.
- **Preview.** `npm run build:next` puts a candidate beside the working copy so you can check it before replacing anything.
- **Hosted copy.** `npm run build:hosted` includes only the pictures and records approved for the web. It doesn’t upload the build.

The map source lives under `flight/source` in the separate data folder. Check `flight/next-time` for pending work. The private build loads the flight and landing from `parts`. The sample uses `app/src/flight/plain.ts`.

With the data folder present, the privacy check also compares full names and file contents against the family’s records. It can miss surnames, places and dates. Review the text and commit message before sharing anything.
