<p align="center">
  <img src="app/src/art/the-deweys.svg#gh-light-mode-only" width="320" alt="The Deweys">
  <img src="docs/readme/wordmark-dark.svg#gh-dark-mode-only" width="320" alt="The Deweys">
</p>

<p align="center">Trace a family tree through photos and maps.</p>

<p align="center">
  <a href="#try-the-sample">Try the sample</a> ·
  <a href="#start-your-tree">Start your tree</a> ·
  <a href="#preview">Preview</a>
</p>

<p align="center">
  <img src="docs/readme/fan-light.svg#gh-light-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
  <img src="docs/readme/fan-dark.svg#gh-dark-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
</p>

<p align="center"><em>The Merrows are a made-up family.</em></p>

## Try the sample

On the repository page, choose **Code** → **Download ZIP** and unzip it. Open the folder in a coding agent that can run commands on your computer. Paste this into chat.

```text
Run the README sample for me
with Node 24. Use only the
made-up Merrows. Give me the
local link and a way to stop.
```

Open the link. In **Tree**, switch to **Fan** and pick Walter Merrow to see how he’s related to Wren. In **Artifacts**, open **Two people on a bench**. Pick either name to visit that person’s page.

<details>
<summary>Sample commands for your agent</summary>

Use Node.js 24 and npm from the project folder. The sample uses a drawing in place of historical maps.

```sh
npm ci
npm run build
node server/server.mjs --site build/sample --port 0 --stay
```

Give the reader the printed localhost address. Stop the server with Ctrl+C when they’re done.

</details>

## Start your tree

Pick one of the prompts below. Choose what your agent sees. A cloud agent may send your messages and files to its provider. Even family ties can identify someone. Keep living people’s details private, including your own.

Use aliases or invented answers in chat. You can include yourself when you fill in real details offline. Use a trusted local editor and a folder outside the project that doesn’t sync. You don’t need to paste records or upload anything to us.

### Talk it through

```text
Follow the README interview.
Ask one question at a time.
Ask who this is for, where I
fit and who to start with.
Use aliases. Help me connect
a few people, check the ties
and start a private preview.
Don’t read my file or page.
```

Try a made-up answer like “It’s for my kids. I’m Alex. Start with my dad, Sam. His mom is also Sam.” Check that your agent keeps the two Sams separate.

Save your agent’s example as plain text in your private folder. Use `.json` as the file extension. Fill in real details offline. Leave unknown parents out.

### Use a tree you already have

```text
Follow the README for GEDCOM.
Ask who this is for, where I
fit and who to start with.
Guide me through export and
start the preview. I’ll pick
the file. Don’t read my file,
page or logs.
```

1. **Export a copy.** Open the tree in the program where you keep it. Look for **Export** in the File menu or tree settings. Choose **GEDCOM**, a text format for family trees.
2. **Choose what to include.** If you can, select just the branch you want and exclude private notes and living people.
3. **Check the format.** Choose UTF-8 and GEDCOM 5.5.1 or 7.0. Save the `.ged` copy in your private folder.

The preview reads basic names, parent links, birth and death years and places. Photos, notes and sources won’t come along.

## Preview

1. **Open the local link** your agent gives you. It starts with `http://127.0.0.1`. Choose one `.json` or `.ged` file yourself. Confirm you’re comfortable showing everyone in it, including living people.
2. **Choose who’s who.** Pick yourself under **You** or leave it unset if you’re missing. Under **Start with**, choose the person to center. That can be you. Check each ID against the relatives shown, especially when names match.
3. **Check the tree.** Follow a familiar parent link in **Tree**. Review any warnings. If someone’s missing or connected to the wrong person, correct your local copy or export again. Reload and choose the corrected file.

Keep your file. Reloading clears the preview. Ask your agent to stop the server when you’re done.

<details>
<summary>Instructions for your agent</summary>

Use the sample setup first. Never read the private file or inspect the reader’s page. Don’t send or log personal information without explicit consent. Keep family data out of Git. Don’t publish or enable network sharing.

- **Interview.** Ask about one parent or child at a time. Use aliases. If the reader wants to answer offline, give them the example below to edit privately.
- **Check.** Give each person a distinct ID, even when names match. Read the example ties back in plain words. Ask for corrections before preparing the text. Leave unknown parents out. Never guess a role or merge people by name.
- **Save.** Give the reader editable JSON with aliases. For an existing tree, skip JSON and guide them through export.
- **Preview.** Run `node tools/local/preview.mjs`. Give the reader the printed loopback address and let them choose the file privately. Help with corrections using invented examples. Stop with Ctrl+C.

In the made-up interview above, choose Alex (`a`) under **You**. Choose Sam (`b`) under **Start with**. The other Sam (`c`) is Alex’s grandmother.

```json
{
  "people": [
    {
      "id": "a",
      "name": "Alex Merrow",
      "parents": ["b"]
    },
    {
      "id": "b",
      "name": "Sam Merrow",
      "parents": ["c"]
    },
    {
      "id": "c",
      "name": "Sam Merrow"
    }
  ]
}
```

Use up to two parent IDs per person. Optional fields include `born` and `died` (whole years), `bornPlace` and `diedPlace` (text) and `living` (true or false).

</details>

<details>
<summary>Maintaining the private site</summary>

Keep the family tree, photos and records outside this repository. Run `npm run setup` to install the pre-commit check. On a fresh clone, it flags files such as photos and genealogy exports. It can’t spot real names without the private data, so review text and commit messages yourself.

Run `npm test` to check the app, builds, server and privacy rules.

</details>
