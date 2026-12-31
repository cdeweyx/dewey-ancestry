# Local tree guide

[Start in the README](../../README.md#build-your-own-tree) to pick a prompt. If you already have a `tree.json` from here or a `.ged` copy, go from [Setup](#setup) to [Preview](#preview). Skip the interview and export. You’ll choose the file yourself.

## Setup

These instructions are for the agent. Never request records, private paths or screenshots. Don’t search the computer, read personal files, inspect the browser or logs, or commit, share or publish anything.

Run commands on the reader’s computer. If you can only run them in the cloud, stop and help the reader open the unzipped project locally.

1. Check that the open folder contains both `package.json` and `tools/local/preview.mjs`. If either is missing, stop. Help the reader unzip the [project](https://github.com/cdeweyx/dewey-ancestry/archive/refs/heads/main.zip) and open the folder containing both. Don’t search elsewhere.
2. Run `node --version` and `npm --version`. If Node is missing or older than 24, or npm is missing, help the reader install [Node.js](https://nodejs.org/en/download) with npm, reopen the project and check again.
3. From the project root, run `npm ci` once on a fresh copy. It installs the dependencies. If it fails, resolve the setup error before continuing. Skip the sample build.
4. For a new tree, follow the [interview](#interview). For an [existing tree](#existing-tree), ask only which format they have if they haven’t said.

## Interview

Ask one question at a time. Wait for each answer.

1. **Check privacy first.** Default to invented people and relationships. Explain that family ties can identify people even if you change their names. Use real answers only if the reader confirms they trust their fully offline agent and want to proceed.
2. **Identify the reader.** Ask who the tree’s for. Then ask who represents them under **You**. Confirm the person by name and ID or accept **I’m not in this file**. If they’re stuck, offer Alex (`a`) as an example. If they’re absent, ask for one person to add.
3. **Add relatives.** Give each person a unique ID and keep it through corrections. Ask for a parent or child of someone already listed. If a name repeats, distinguish each person by ID and relationship. Ask whether they mean an existing person or someone new. Never guess a link, date or living status. Offer to add another relative or finish. One person is enough.
4. **Choose the view.** Once everyone has an ID, ask whose ancestors to show under **Start with**. It can be the reader or someone else. With no known parents, the tree may show only that person.
5. **Confirm the tree.** Read back each child and their parents by name and ID. Repeat **You** and **Start with** separately. Ask what to change. Read back any corrections and wait for explicit confirmation.
6. **Give the reader one complete JSON block.** Use the format below. Check that each parent ID exists, nobody is their own ancestor and no child has more than two parents. Don’t put the two preview choices in the file.
7. **Help them save it.** Ask which editor they use. Guide them through pasting only the JSON into a plain text file and saving it as `tree.json` in UTF-8 outside the project and shared or synced folders. Check for an extra `.txt` extension with them. For private edits, explain how to change names and parent IDs offline. Have them check every link and remove any invented entries before using their tree. Wait until they’re ready, then [start the preview](#preview).

### JSON example

In this made-up example, Alex (`a`) has a dad named Sam (`b`) and a grandmother named Sam (`c`).

```json
{
  "people": [{
    "id": "a",
    "name": "Alex",
    "parents": ["b"]
  }, {
    "id": "b",
    "name": "Sam",
    "parents": ["c"]
  }, {
    "id": "c",
    "name": "Sam",
    "born": 1940,
    "bornPlace":
      "Merrow Harbor"
  }]
}
```

Check the links before you open the tree. Choose Alex (`a`) under **You** and look for **Parents · Sam (b)**. Choose grandma Sam (`c`) under **Start with** and look for **Children · Sam (b)**. Her tree shows only her because the file lists no parents for her. Switch **Start with** to Alex to see all three generations.

When you edit your copy offline, use `born` for an exact birth year and `bornPlace` for the place. Here, **Timeline** shows grandma Sam’s birth in 1940 and **Places** lists Merrow Harbor. Leave out either field if you don’t know it.

Use the IDs in your own file. Give each new person a fresh ID.

- **Correct a parent.** If Alex’s entry lists grandma Sam (`c`) as a parent, change only Alex’s `"parents": ["c"]` to `"parents": ["b"]`. Leave dad Sam’s `"parents": ["c"]` alone.
- **Add a second parent.** Insert `{ "id": "d", "name": "Lee" },` just before Alex’s opening `{`. Change Alex’s list to `"parents": ["b", "d"]` to keep both parents.
- **Rename someone.** Edit only their `name`. Keep their ID.

Each person needs a unique, case-sensitive `id` (1 to 64 ASCII letters, digits, underscores or hyphens) and a `name`. Optional fields are `parents` (up to two IDs), `born` and `died` (integer years from 1000 through this year), `bornPlace` and `diedPlace` (text), and `living` (true or false). Names and places allow up to 200 characters. A death year or place means deceased. A missing death doesn’t imply living. If you start with the [practice file](merrows.json), remove the `"madeUp": true,` line from your own copy.

## Existing tree

Skip the interview. The reader picks **You** and **Start with** in the browser.

- **Saved `tree.json` from this viewer or a `.ged` copy.** Go straight to [Preview](#preview). Skip export.
- **Tree in another program only.** Ask which program they use. Guide them to **Export** in the File menu or tree settings. Choose GEDCOM, UTF-8, version 5.5.1 or 7.0, uncompressed. Export just the branch they need if possible. Exclude private notes and anyone they don’t have permission to show. Have them save the copy outside the project and shared or synced folders. Keep the original.

Use invented examples to explain errors. Never ask for the file or the text of a private record.

- **The file won’t open.** An estimate or range for a birth or death blocks the import. Even if the message asks for an exact year, never guess one. Keep the original. Export a copy without the uncertain date or a branch that leaves it out. If that leaves an empty birth or death event, exclude that event from the copy too. Then select the new file.
- **The preview lists omissions.** The reader can continue. The viewer keeps birth and death years but skips months and days. It leaves out notes, sources, media and marriage details, including marriage date ranges. The original stays intact.

### Format limits

**Both formats** accept up to 2 MiB of UTF-8, 1 to 2,000 people, 64 generations and 4,096 ancestor positions per starting person, counting repeated paths.

**GEDCOM** files must be uncompressed.

- Include HEAD, GEDC with VERS 5.5.1 or 7.0 (including 7.0.x), and TRLR. For 5.5.1 include CHAR UTF-8. If GEDC includes FORM it must be LINEAGE-LINKED.
- Each INDI needs an ID and one NAME. The viewer removes surname slashes. BIRT and DEAT accept Y or a DATE or PLAC. Use an exact year, month and year, or day, month and year with the standard three-letter month. The preview keeps the year and place.
- FAM records supply the links. Use one or two adults (HUSB or WIFE) and CHIL for each child, or two adults with no children. The viewer shows parents and a neutral family link between paired adults. It doesn’t infer gender, marriage or biological parenthood. Optional FAMC and FAMS pointers must agree with the family. A child can belong to one parent family.
- The preview skips header metadata and warns about other omissions such as name parts, sex, occupation, residence and burial. It never follows file references. It rejects unsupported fields on people and families, adoption or other qualified links, multiple names, repeated IDs, missing people and cycles. If a relationship doesn’t fit, keep the original and make a smaller copy with just the links you can represent accurately.

### What you’ll see

The tree draws the starting person’s ancestry. On narrow screens, siblings who don’t share every parent shown stay on the person’s page. The starting person’s page also lists family links to other adults. Find Someone and Everyone include people outside that branch. Places lists labels as supplied. Timeline shows dated births and deaths. The file doesn’t supply maps, artifacts or an authored story.

## Preview

Run this from the project root with no file argument. Leave the command running.

```sh
node tools/local/preview.mjs
```

Give the reader the printed `http://127.0.0.1` address and point them to [Open your tree](../../README.md#open-your-tree). Wait while they use the chooser privately. The server only serves the viewer. Reloading clears the tree from that tab. Once the reader closes all preview windows and tells you they’re done, stop the command with Ctrl+C.

<details>
<summary>Optional practice files</summary>

Run `node tools/local/preview.mjs --demo` to load the [made-up Merrows](merrows.json) in the local viewer. Stop with Ctrl+C before starting the regular preview.

To practice file selection, save the [example GEDCOM](merrows.ged.txt) as a plain text `.ged` file and use the regular preview.

</details>

## Maintenance

Run these commands from the project root after `npm ci`. The [local preview](#preview) needs neither build.

- **Illustrated demo.** `npm run build:demo` runs `node demo/build.mjs` and writes the site to `.context/tmp/winterfell/`.
- **Sample sites.** `npm run build` writes `build/sample` and `build/sample-film`. Run `npm run test:sample:browser` with Playwright’s Chromium and WebKit.
- **Tests.** `npm run test:sample` works from a ZIP. In a Git clone, `npm test` also checks for private files. `npm run setup` installs that check before commits. It uses configured local data when present. Without it, the check can flag photos and genealogy exports but can’t recognize private names. Review text and commit messages yourself.
- **Local viewer.** Run `node --test tools/local/tree.test.ts` and `node_modules/.bin/tsc -p tools/local`. For browser checks, run `node tools/local/browser.mjs` with Playwright’s Chromium.

### Develop with sample data

Vite expects a different port by default. On macOS or Linux, run `npm run build`, then start the sample server.

```sh
node server/server.mjs --site build/sample --port 0 --stay
```

In another terminal at the project root, replace `PORT` with the number the sample server printed. Keep `127.0.0.1` because the server listens on IPv4.

```sh
DEWEY_SITE=http://127.0.0.1:PORT npm run dev -- --host 127.0.0.1
```

Open the address Vite prints. When you’re done, press Ctrl+C in Vite’s terminal first, then in the sample server’s terminal.

See [Licensing](../../LICENSING.md) before reusing material.
