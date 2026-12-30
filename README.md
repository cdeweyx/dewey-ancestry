<p align="center">
  <img src="app/src/art/the-deweys.svg#gh-light-mode-only" width="320" alt="The Deweys">
  <img src="docs/readme/wordmark-dark.svg#gh-dark-mode-only" width="320" alt="The Deweys">
</p>

<p align="center">Trace a family tree through photos and maps.</p>

<p align="center">
  <strong><a href="https://ancestry-demo.conordewey.com/">Try the demo</a></strong> · TV spoilers<br>
  Explore an unofficial <em>Game of Thrones</em> family tree and read the illustrated story. No setup needed.
</p>

<p align="center">
  <a href="#set-up-once">Set up once</a> ·
  <a href="#start-your-tree">Start your tree</a> ·
  <a href="#preview">Preview</a>
</p>

<p align="center">
  <img src="docs/readme/fan-light.svg#gh-light-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
  <img src="docs/readme/fan-dark.svg#gh-dark-mode-only" width="100%" alt="The fictional Merrow family tree highlights Walter, Wren’s grandparent, beside a picture of two people on a bench by the water.">
</p>

<p align="center"><em>The Merrows are a made-up family.</em></p>

## Set up once

Choose **Code** → **Download ZIP** and unzip the project. Open the folder in a coding agent that can run commands on your computer. Paste this into chat.

```text
Help me set up this project
with Node 24. Run npm ci once.
Offer me the made-up sample
tour in the README. Stop it
before we start my tree.
```

<details>
<summary>Optional full tour of the Merrows, including Artifacts</summary>

Ask your agent to run these commands from the project folder and give you the printed link.

```sh
npm run build
node server/server.mjs --site build/sample --port 0 --stay
```

In **Tree**, switch to **Fan** and pick Walter Merrow to see how he’s related to Wren. In **Artifacts**, open **Two people on a bench** and pick either name. The sample uses a drawing in place of historical maps.

Close the tab and ask your agent to stop the sample with Ctrl+C before moving on.

</details>

## Start your tree

A cloud agent may send your chat and files it reads to its provider. Even with aliases, family ties can identify someone.

- **Cloud or unsure?** Practice with invented people and relationships. Fill in real details offline with a trusted text editor.
- **Trusted offline agent?** You can use real answers if you’re comfortable with what the agent can read and retain.

Keep living people’s details private. You can include yourself locally. Save your copy outside the project in a folder that’s neither shared nor synced. Don’t paste records or give your agent the file, its path, screenshots or access to the preview.

### Talk it through

```text
Follow the README interview.
Check my privacy choice first.
Ask one question at a time.
Read the relationships back.
Once I confirm, give me one
complete JSON block. Walk me
through saving and opening it.
```

For practice, try “It’s for my kids. I’m Alex. Open on my dad, Sam. His mom is also Sam.” Check that your agent keeps the two Sams separate.

### Use an existing tree

Already have an uncompressed UTF-8 GEDCOM 5.5.1 or 7.0 file (`.ged`)? Skip the export guide.

The preview supports a [subset of GEDCOM](tools/local/format.md#existing-tree) and up to 2,000 people. Estimated birth or death dates can prevent a file from opening.

```text
Follow the README GEDCOM path.
Use placeholders. Help me
export only if needed, then
start the local preview.
I’ll choose the file myself.
Don’t read my file or page.
```

<details>
<summary>How to export a GEDCOM</summary>

1. In your family tree program, look for **Export** in the File menu or tree settings. Choose **GEDCOM**, a text format for family trees.
2. If possible, select just the branch you want and exclude private notes and living people.
3. Choose UTF-8 and version 5.5.1 or 7.0. Save the `.ged` copy outside the project in a folder that doesn’t sync.

The preview reads names, parent links, birth and death years and places. It skips photos, notes and sources. It can’t read estimated birth or death dates or multiple names for one person. Keep your original. If needed, export a smaller branch.

</details>

## Preview

<details>
<summary>Practice with a fictional file</summary>

The full tour above includes **Artifacts**. To practice choosing **You** and **Start with**, ask your agent to run `node tools/local/preview.mjs --demo`. It skips file selection and opens a small fictional tree.

To try the file picker too, stop the demo. Save a copy of the [fictional GEDCOM](tools/local/merrows.ged.txt) outside the project with a `.ged` extension. Ask your agent to run `node tools/local/preview.mjs` and follow the steps below.

</details>

Your browser reads the file on this computer. The preview doesn’t upload or save it. Anyone looking at your screen can see everyone in the tree, so stop screen sharing.

1. **Open the link** starting with `http://127.0.0.1` in a private window. Check the box only if you have permission to show everyone, including living people. Choose one `.json` or `.ged` file (up to 2 MiB).
2. **Identify yourself.** Picking yourself under **You** marks you as living in this preview. If you’re missing, perhaps because you excluded living people, choose **I’m not in this file**.
3. **Choose the starting person** under **Start with**. That can be you. The tree shows relationships from their perspective. Review any warnings and check the IDs against the relatives shown, especially when names match. Select **Open tree**.

**Tree** shows the starting person and their ancestors. To see everyone else, choose **Find Someone** → **See Everyone**. In JSON, `parents` links each child to their parents. The preview doesn’t infer who’s the mother or father.

Check a familiar relationship. To fix a mistake, edit your copy or export again. Reload to clear this tab and pick the corrected file. When you’re done, close all preview windows and ask your agent to stop the server.

<details>
<summary>Instructions for your agent</summary>

Never inspect the private file, browser or logs. Don’t send or log personal information without explicit consent. Keep family data out of Git. Don’t publish or enable sharing.

- **Both paths.** Confirm the privacy choice first. Use invented examples in a cloud chat. Ask who the tree is for, then “Who are you in this tree?” and “Who should it open on?” Accept placeholders or let the reader answer privately. Have them confirm both choices locally by ID and relationship.
- **Interview.** Start with a few people. Ask “Who’s one of their parents or children?” Follow up on a year or place if they know it. Give each person a unique ID. Leave unknown parents out. Read the relationships back, distinguish namesakes by ID and ask what to correct. Wait for confirmation.
- **Save.** Return one complete JSON block. Ask which text editor they use. Walk them through creating a plain text document, pasting only the block’s contents and saving as `tree.json` outside the project in a folder that doesn’t sync. Have them check for an extra `.txt` extension. After practice, show how to replace invented details offline and recheck each relationship.
- **GEDCOM.** Skip the family interview and JSON steps. Offer export help only if needed. Leave file selection and identity checks to the reader.
- **Preview.** Stop the sample first. Run `node tools/local/preview.mjs` with no arguments. Give the reader the printed link. Stop with Ctrl+C after they close the window.

In the made-up interview, Alex (`a`) chooses Sam (`b`) as the starting person. Sam (`c`) is Alex’s grandmother.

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

Use up to two parent IDs per person. Leave out unknowns. See the [file guide](tools/local/format.md) for optional fields, limits and practice files.

</details>

<details>
<summary>Maintaining the private site</summary>

Keep the family tree, photos and records outside this repository. Run `npm run setup` to install the pre-commit check. On a fresh clone, it flags files such as photos and genealogy exports. It can’t spot real names without the private data, so review text and commit messages yourself.

Run `npm run test:sample` for the fictional sample checks. Run `npm test` for the full suite.

</details>

[Licensing](LICENSING.md)
