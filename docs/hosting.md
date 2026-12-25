# Hosting, when Conor says so

Nothing goes up until Conor says yes. Today the site runs from Conor's Mac only, and this page is the list for later.

## How the password works

The server checks the password before it sends anything: no page, script, picture or data file goes out first. It's in `server/hosted.mjs`, and `tests/site.test.ts` checks it. The host needs to run Node 24 or newer and serve over https. A host that only stores files won't do, because it can't check a password first.

## What would be uploaded

Only the folder that `npm run build:hosted` makes, plus `server/`. That build leaves out every picture, record and section marked "this Mac only", and stops if one gets in. Today that's all of them. A find that has a `hosting` field (about 40 do, from sites whose rules turn away automated requests or couldn't be read) stays out even if it's marked for hosting, until Conor decides on it and the field comes off. The picture files are left out too, not hidden. It also leaves out the flight and the landings until each has a file named `hosted-ok` in its folder.

The names, dates and places of everyone in the family file **are** in that folder, living people included.

## Steps

1. Conor picks the host and the password, and says yes to putting the family's names on it.
2. Check the rights for each picture, map and record. Mark the ones that can go up: `"where": "hosted too"` in the lists, and `hosted-ok` for the flight and the landings.
3. Run `npm run build:hosted`, then open the result on this Mac and look at what's in it.
4. Make the password's fingerprint with `node server/hosted.mjs --hash`, and give it to the host as the secret `DEWEY_PASSWORD_HASH`. The password itself isn't stored anywhere.
5. Start it with `node server/hosted.mjs --site <the build> --port <the host's port>`.
6. From a phone that isn't on home Wi-Fi, check that a page, a picture and `data/site.json` all ask for the password.

## Rights still to check

- **Family photos, and scans that came through Ancestry.** Ancestry's terms limit sharing its copies, even when the record itself is public.
- **Gravestone photos** taken by other people. Two say to ask first.
- **The 1900 ship photo** can be shared with credit, unchanged, and not for business.
- **The old maps.** Most are out of copyright, and some libraries ask for a credit line.

## Cost

A small always-on server is usually a few dollars a month, plus a yearly fee for a web address if Conor wants one. Check current prices when choosing.
