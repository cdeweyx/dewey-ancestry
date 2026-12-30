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

<p align="center">Follow Sansa Stark across a custom map of Westeros and read her story in the unofficial <em>Game of Thrones</em> demo.</p>

## Build your own tree

[Download the ZIP](https://github.com/cdeweyx/dewey-ancestry/archive/refs/heads/main.zip) and unzip it. Open the folder containing `package.json` in a coding agent that runs commands on your computer. A cloud-only workspace’s preview link won’t work here.

Keep private files outside the project in a folder that’s neither shared nor synced. Your agent may send chats and files to a cloud service.

Pick one prompt and paste it into your agent’s chat.

[Start from scratch](#start-from-scratch) · [Use an existing tree](#use-an-existing-tree)

### Start from scratch

Your agent asks about one person at a time, then helps you save a new JSON file (`tree.json`).

Family ties alone can identify people. Unless you’re using a trusted offline agent, invent names and relationships, then [add real details](tools/local/format.md#json-example) offline.

```text
Help me build a family tree from scratch. Run commands on this computer.
Check for tools/local/preview.mjs here. If it’s missing, help me open the
right project folder. Don’t search my computer. Read tools/local/format.md
and follow its setup and interview steps. Start with invented examples.
Ask one question at a time and wait for me to confirm the relationships
before giving me JSON. Help me save it, then start the local preview.
Give me the link and wait. Don’t open my file, browser or logs or publish anything.
```

### Use an existing tree

Already have a `.ged`? Use a copy. Otherwise, your agent can help you export a GEDCOM file. Keep your original.

Use uncompressed UTF-8, version 5.5.1 or 7.0, with one name per person. The [limits](tools/local/format.md#format-limits) are 2 MiB and 2,000 people.

Estimates and ranges for births or deaths block the import. Never guess a year. Export a copy without that date or a branch that leaves it out. Select the new file to retry.

```text
Help me open an existing family tree on this computer. Guide me one step at a time.
Check for tools/local/preview.mjs here. If it’s missing, help me open the
right project folder. Don’t search my computer. Read tools/local/format.md
and follow its setup and GEDCOM steps. Ask if I already have a .ged copy.
Skip the interview. Help me export only if needed, then start the local preview.
Give me the link and wait. I’ll choose the file myself. Don’t ask for private
details or paths, open my file, browser or logs, or publish anything.
```

### Open your tree

Open the `http://127.0.0.1` link your agent gives you in a private browser window on the same computer. Stop screen sharing. The preview doesn’t save a copy.

1. **Choose your file.** Check the box only if you have permission to show everyone, including living people. Pick your `.json` or `.ged` copy (up to 2 MiB and 2,000 people).
2. Under **You**, pick yourself. This marks you as living in the preview. If you’re missing, pick **I’m not in this file**.
3. Under **Start with**, choose whose ancestors you want to see. Relationships reflect that person’s perspective. With no parents listed, you may see only that person.
4. **Check the IDs and relatives under both choices.** A wrong link can open without a warning. Read any messages, then click **Open tree**.

For other relatives, choose **Find Someone → See Everyone**. Open a person to see the family links below their name.

To fix a relationship, edit your copy or export a new one. Reload and select the updated file. When you’re done, close all preview windows and ask your agent to stop the server.

[File guide](tools/local/format.md) · [Maintenance](tools/local/format.md#maintenance) · [Licensing](LICENSING.md)
