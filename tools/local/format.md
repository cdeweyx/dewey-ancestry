# Open a local tree

Use Node 24 or later and the project's existing dependencies. From the project root, an agent can run either command and give you the address it prints.

- `node tools/local/preview.mjs --demo` opens the [made-up Merrows](merrows.json). Choose I1 for yourself and I1 to start. I2 and I4 share a name. Check their children to tell them apart.
- `node tools/local/preview.mjs` opens a file chooser. Only you should use that window. The command takes no file path or name.

Open the printed address in a private window on this computer. Use a local copy outside the checkout and shared or synced folders. Keep the original. Don't give your agent private details, paths, screenshots or access to this window. Anyone looking at the screen can see everyone, including living people. Only proceed with permission.

Choose one file in the browser. Your browser reads it on this device. The loopback server serves only the viewer and its assets. It never receives the file. There's no publishing, phone access, file download or saved site. Close the private window when you're done and stop the command with Ctrl+C.

Pick yourself under **You**, or choose **I’m not in this file**. Picking yourself marks you as living for this preview. **Start with** sets the person at the root of the drawing. Pick yourself again or choose someone else. Check the IDs and family links before opening. Names can repeat. The relationship labels refer to the starting person.

To make a correction, edit your copy, reload and select it again. Reloading clears this tab's tree. Close any other tabs showing older copies. The viewer never changes the original.

## Interview or editable copy

An agent can ask which alias is yours, who to start with and which people are parents of each child. Use only aliases and details you're comfortable sharing with that agent. Have it give you JSON to save as a local `.json` file. Fill in private details yourself. Omit anything you don't know.

```json
{
  "people": [
    { "id": "a", "name": "Alex", "parents": ["b"] },
    { "id": "b", "name": "Sam" }
  ]
}
```

Each person needs a unique, case-sensitive `id` (1 to 64 ASCII letters, digits, underscores or hyphens) and a `name`. Optional fields are `parents` (up to two IDs), `born` and `died` (integer years from 1000 through this year), `bornPlace` and `diedPlace` (text), and `living` (true or false). Names and places allow up to 200 characters. A death year or place means deceased. A missing death doesn't imply living. The example file marks fiction with `"madeUp": true`. Leave that field out of your own copy.

## Existing tree

Select an uncompressed UTF-8 `.ged` export. For practice, save a copy of the [made-up GEDCOM](merrows.ged.txt) outside the project with a `.ged` extension.

- Include HEAD, GEDC with VERS 5.5.1 or 7.0 (including 7.0.x), and TRLR. For 5.5.1 include CHAR UTF-8. If GEDC includes FORM it must be LINEAGE-LINKED.
- Each INDI needs an ID and one NAME. The viewer removes surname slashes. BIRT and DEAT accept Y or a DATE or PLAC. Use an exact year, month and year, or day, month and year with the standard three-letter month. The preview keeps the year and place. It rejects estimates and ranges on birth and death dates.
- FAM records supply the links. Use one or two adults (HUSB or WIFE) and CHIL for each child, or two adults with no children. The viewer shows parents and a neutral family link between paired adults. It doesn't infer gender, marriage or biological parenthood. Optional FAMC and FAMS pointers must agree with the family. A child can belong to one parent family.
- The preview skips header metadata. It omits notes and marriage details, including dates and ranges on MARR, with a warning. It warns about omitted detail such as months, days, name parts, sex, occupation, residence, burial, sources and media. It never follows file references. It rejects unsupported fields on people and families, adoption or other qualified links, multiple names, repeated IDs, missing people and cycles. If a relationship doesn't fit, keep the original and make a smaller copy with just the links you can represent accurately.

Both formats accept up to 2 MiB of UTF-8, 1 to 2,000 people, 64 generations and 4,096 ancestor positions per starting person, counting repeated paths. The tree draws the starting person's ancestry. On narrow screens, siblings who don’t share every parent shown stay on the person’s page. The starting person’s page also lists family links to other adults. Find Someone and Everyone include people outside that branch. Places lists labels as supplied. Timeline shows dated births and deaths. The file doesn't supply maps, artifacts or an authored story.

## Check the examples

Run `node --test tools/local/tree.test.ts`, `node_modules/.bin/tsc -p tools/local` and `node tools/local/browser.mjs` with the project's existing Chromium. These checks use fictional examples only.
