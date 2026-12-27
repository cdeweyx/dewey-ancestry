# Checks before a copy goes up

`docs/hosting.md` has the whole list and the order. `zsh host/before-upload.sh` runs the ones that look at one folder. This page is about the one that looks at two.

## `pair.py`: the hosted copy against the Mac copy

`python3 -I host/pair.py <hosted copy> <mac copy> <data folder>`

Both copies are built from the same code and data, so they should say the same things. Every folder for an upload has the two side by side, `hosted` and `mac`. The check lists every difference and stops on any that isn't in the table below.

| Where | What may differ |
|---|---|
| Only in the Mac copy | The held pictures, in every size and face, and a few small notices in the records part |
| Only in the hosted copy | Some empty files named `hosted-ok`, and the bare fact that somebody married where the record of it stays home |
| Different in each | The setting that says which copy it is |

- **Which pictures and people those are** is in the data folder, in `site-content/pair-allowed.json`, and never in git. If that list is missing, empty or can't be read, the check stops. It never reads as nothing to compare.
- **A held picture in the hosted copy comes first,** as `BREACH`. It looks for the picture's id in every file, and for the picture itself under any name, whether or not a page asks for it.
- **It doesn't look at what a picture shows.** A held picture saved again at another size is `check-folder.mjs`'s job.

**After any change to `pair.py`, run it again with the two copies swapped.** If the swapped pair comes out clean, the check is broken.

`tests/pair.test.ts` does that with a made-up pair on every `npm test`.
