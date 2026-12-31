<p align="center">
  <a href="https://ancestry-demo.conordewey.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/readme/family-tree-dark.svg">
      <img src="docs/readme/family-tree-light.svg" width="100%" alt="Family Tree. Two parents and their three children above a river valley.">
    </picture>
  </a>
</p>

<p align="center">
  See how your family fits together. Explore places and trace births and deaths over time.<br>
  The preview reads your file on your computer and never uploads it.
</p>

<p align="center">
  <strong><a href="https://ancestry-demo.conordewey.com/">Try the demo</a></strong> ·
  <a href="#build-your-own-tree">Build your own tree</a>
</p>

## Build your own tree

[Download the ZIP](https://github.com/cdeweyx/dewey-ancestry/archive/refs/heads/main.zip) and unzip it. Open the folder containing `package.json` in a coding agent that runs commands on your computer. A cloud-only agent can’t start the local preview.

Your agent may send chats and files to a cloud service. Keep your tree outside the project in a folder you don’t share or sync. Never paste the file or its path into chat.

Pick a prompt and paste it into your agent’s chat.

- **Saved `tree.json` from here or a `.ged` file?** Use the [existing tree prompt](#use-an-existing-tree) to go straight to preview. If the preview’s running, [open your tree](#open-your-tree).
- **Tree in another program?** Use the [existing tree prompt](#use-an-existing-tree) to export a copy.
- **No file yet?** [Start from scratch](#start-from-scratch).

### Start from scratch

Your agent asks one question at a time and helps you save `tree.json`. Even family ties can identify people. Unless you trust a fully offline agent, invent names and relationships, then [edit your copy](tools/local/format.md#json-example) offline.

```text
Keep my tree private.
Don’t search my files,
open my tree, browser or
logs, or publish anything.

Follow the setup and
interview steps in
tools/local/format.md
on this computer. Stop if
the guide is missing.

Use made-up examples and
confirm links before you
give me JSON. Help me
save it, then start the
preview, send me the link
and wait.
```

### Use an existing tree

Keep your original and open a copy. The preview accepts up to 2 MiB and 2,000 people in either format.

```text
Keep my tree private.
Don’t search my files,
ask for private details
or paths, open my tree,
browser or logs, or
publish anything.

Follow the setup steps in
tools/local/format.md
on this computer. Stop if
the guide is missing.

Skip the interview. With
tree.json from here or a
.ged, go straight to
preview. Otherwise help
me export a GEDCOM copy.
Send me the local link
and wait while I choose.
```

If you need to export, check the [GEDCOM limits](tools/local/format.md#format-limits). Estimates and ranges for births or deaths block the import. Leave uncertain dates out of the copy. Never guess a year.

### Open your tree

Stop screen sharing. Open the full link starting with `http://127.0.0.1:` in a private browser window on the same computer. The preview doesn’t save a copy.

1. **Choose your file.** Check the box only if you have permission to show everyone, including living people. Pick your `.json` or `.ged` copy.
2. Under **You**, pick yourself. This marks you as living in the preview. If you’re missing, pick **I’m not in this file**.
3. Under **Start with**, choose whose ancestors you want to see. Relationships reflect that person’s perspective. With no parents listed, you may see only that person.
4. **Check the IDs and relatives under both choices.** Two people can share a name. A wrong link can open without a warning. Read any messages, then click **Open tree**.

For other relatives, choose **Find Someone → See Everyone**. Open a person to see the family links below their name.

To fix a relationship, edit your copy or export a new one. Reload and select the updated file. When you’re done, close all preview windows and ask your agent to stop the server.

[File guide](tools/local/format.md) · [Maintenance](tools/local/format.md#maintenance) · [Licensing](LICENSING.md)
