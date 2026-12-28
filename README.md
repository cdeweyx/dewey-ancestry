<p align="center">
  <img src="app/src/art/the-deweys.svg#gh-light-mode-only" width="320" alt="The Deweys">
  <img src="docs/readme/wordmark-dark.svg#gh-dark-mode-only" width="320" alt="The Deweys">
</p>

<p align="center">Trace a family tree through photos and maps.</p>

<p align="center">
  <a href="#explore">Explore</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#privacy">Privacy</a>
</p>

<p align="center">
  <img src="docs/readme/fan-light.svg#gh-light-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
  <img src="docs/readme/fan-dark.svg#gh-dark-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
</p>

<p align="center"><em>The Merrows are a made-up family.</em></p>

## Explore

The family’s history unfolds over old maps. Fly forward to travel back in time. Pick a person to see where they lived, then zoom in to read the handwriting on a record.

In the sample, you can follow one person from the tree to a picture.

1. Open **Tree**, switch to **Fan** and pick Walter Merrow. You’ll see how he’s related to Wren.
2. Open **Artifacts** and choose **Two people on a bench**. The caption lists both people in the picture.
3. Select either name to open that person’s profile and meet their relatives.

## Run locally

Use Node.js 24 or later. Run these commands from the repository root.

```sh
npm ci
npm run build
node server/server.mjs --site build/sample
```

Open the address the server prints. The sample uses a simple drawing in place of the private site’s historical maps. On a Mac, `npm start` runs the same server and opens your browser.

Run `npm test` to check the app, builds, server and privacy rules.

## Privacy

The site is private. The family keeps its tree, photos and records outside this repository.

Run `npm run setup` to install the pre-commit check. On a fresh clone, it flags files such as photos and genealogy exports. It can’t spot real names without the private data, so review text and commit messages yourself.
