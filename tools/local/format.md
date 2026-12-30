# Local tree guide

[Start in the README](../../README.md#build-your-own-tree) to pick a prompt. These instructions are for the agent helping you. You’ll choose the file and use the preview yourself.

## Setup

1. Check that the open folder contains both `package.json` and `tools/local/preview.mjs`. If either is missing, stop. Help the reader unzip the [project](https://github.com/cdeweyx/dewey-ancestry/archive/refs/heads/main.zip) and open the folder containing both. Don’t search elsewhere.
2. Run `node --version` and `npm --version`. If Node is missing or older than 24, or npm is missing, help the reader install [Node.js](https://nodejs.org/en/download) with npm, reopen the project and check again.
3. From the project root, run `npm ci` once on a fresh copy. It installs the dependencies. If it fails, resolve the setup error before continuing. Skip the sample build.
4. Follow only the path the reader chose. Never request records, private paths or screenshots. Don’t read the saved file, browser or logs. Don’t commit, share or publish anything.

## Interview

Ask one question at a time. Wait for each answer.

1. **Check privacy first.** Default to invented people and relationships. Explain that family ties can identify people even if you change their names. Use real answers only if the reader confirms they trust their fully offline agent and want to proceed.
2. **Pick a starting point.** In the example, ask who the tree’s for, who the reader will play (they can be absent) and whose ancestors they want to see first. If they’re stuck, offer “Let’s start with Alex and add one parent.” One person is enough.
3. **Add a relative.** Ask for one parent or child of someone already in the tree. Ask whether to add another or finish. Give each person a distinct ID. Ask before reusing an ID for a repeated name. Leave unknowns out. Never guess relationships, dates or living status.
4. **Confirm the tree.** Read back each child and their parents by name and ID. Repeat the choices for **You** and **Start with** separately. Ask what to change. After each correction, read it back again. Wait for explicit confirmation.
5. **Give the reader one complete JSON block.** Use the format below. Check that each parent ID exists, nobody is their own ancestor and no child has more than two parents. Don’t put the two preview choices in the file.
6. **Help them save it.** Ask which editor they use. Guide them through pasting only the JSON into a plain text file and saving it as `tree.json` in UTF-8 outside the project and shared or synced folders. Check for an extra `.txt` extension with them. For private edits, explain how to change names and parent IDs offline. Have them check every link and remove any invented entries before using their tree. Wait until they’re ready, then [start the preview](#preview).

### JSON example

Alex (`a`) chooses their dad Sam (`b`) under **Start with**. His mother also goes by Sam (`c`). The IDs keep them separate.

```json
{
  "people": [
    { "id": "a", "name": "Alex", "parents": ["b"] },
    { "id": "b", "name": "Sam", "parents": ["c"] },
    { "id": "c", "name": "Sam" }
  ]
}
```

To add a second parent offline, insert `{ "id": "d", "name": "Lee" },` on its own line just above Alex. Change Alex’s `"parents": ["b"]` to `"parents": ["b", "d"]`. Keep Sam’s ID in the list. To rename Lee, edit only the name. Leave the ID alone.

Each person needs a unique, case-sensitive `id` (1 to 64 ASCII letters, digits, underscores or hyphens) and a `name`. Optional fields are `parents` (up to two IDs), `born` and `died` (integer years from 1000 through this year), `bornPlace` and `diedPlace` (text), and `living` (true or false). Names and places allow up to 200 characters. A death year or place means deceased. A missing death doesn't imply living. If you start with the [practice file](merrows.json), remove the `"madeUp": true,` line from your own copy.

## Existing tree

Skip the interview. Leave identity and starting person to the reader in the browser. Ask whether the reader already has a `.ged` copy. If so, go straight to [Preview](#preview). Otherwise, ask which program they use. Guide them to **Export** in the File menu or tree settings. Choose GEDCOM, UTF-8, version 5.5.1 or 7.0, uncompressed. Export just the branch they need if possible. Exclude private notes and anyone they don’t have permission to show. Have them save the copy outside the project and shared or synced folders. Keep the original.

If the viewer rejects the file, help with the type of error using invented examples. Never ask for the file or the text of a private record. Try exporting a smaller branch. Don’t turn estimated dates into exact dates to make an import work.

### Format limits

- Include HEAD, GEDC with VERS 5.5.1 or 7.0 (including 7.0.x), and TRLR. For 5.5.1 include CHAR UTF-8. If GEDC includes FORM it must be LINEAGE-LINKED.
- Each INDI needs an ID and one NAME. The viewer removes surname slashes. BIRT and DEAT accept Y or a DATE or PLAC. Use an exact year, month and year, or day, month and year with the standard three-letter month. The preview keeps the year and place. It rejects estimates and ranges on birth and death dates.
- FAM records supply the links. Use one or two adults (HUSB or WIFE) and CHIL for each child, or two adults with no children. The viewer shows parents and a neutral family link between paired adults. It doesn't infer gender, marriage or biological parenthood. Optional FAMC and FAMS pointers must agree with the family. A child can belong to one parent family.
- The preview skips header metadata. It omits notes and marriage details, including dates and ranges on MARR, with a warning. It warns about omitted detail such as months, days, name parts, sex, occupation, residence, burial, sources and media. It never follows file references. It rejects unsupported fields on people and families, adoption or other qualified links, multiple names, repeated IDs, missing people and cycles. If a relationship doesn't fit, keep the original and make a smaller copy with just the links you can represent accurately.

Both formats accept up to 2 MiB of UTF-8, 1 to 2,000 people, 64 generations and 4,096 ancestor positions per starting person, counting repeated paths. The tree draws the starting person's ancestry. On narrow screens, siblings who don’t share every parent shown stay on the person’s page. The starting person’s page also lists family links to other adults. Find Someone and Everyone include people outside that branch. Places lists labels as supplied. Timeline shows dated births and deaths. The file doesn't supply maps, artifacts or an authored story.

## Preview

Run this from the project root with no file argument. Leave the command running.

```sh
node tools/local/preview.mjs
```

Give the reader the printed `http://127.0.0.1` address and point them to [Open your tree](../../README.md#open-your-tree). Wait while they use the chooser privately. The server only serves the viewer. Reloading clears the tree from that tab. Once the reader closes all preview windows and tells you they’re done, stop the command with Ctrl+C.

<details>
<summary>Optional practice files</summary>

To practice both choices without selecting a file, run `node tools/local/preview.mjs --demo` from the project root. This loads a [local example](merrows.json). Choose I1 for yourself and I2 to start. Compare I2 and I4 by their children. Stop with Ctrl+C before starting the regular preview.

To practice file selection, save the [example GEDCOM](merrows.ged.txt) as a plain text `.ged` file and use the regular preview.

</details>

## Maintenance

Keep personal data out of Git. On a Git clone, `npm run setup` installs the pre-commit check. It flags files such as photos and genealogy exports. On a fresh clone it can’t recognize private names, so review text and commit messages yourself.

`npm run build` writes the sample site to `build/sample`. Run `npm run test:sample` for sample checks and `npm test` for the full suite. See [Licensing](../../LICENSING.md) before reusing material.

Run `node --test tools/local/tree.test.ts`, `node_modules/.bin/tsc -p tools/local` and `node tools/local/browser.mjs` with the project's existing Chromium. These checks use fictional examples only.
