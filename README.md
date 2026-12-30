<p align="center">
  <a href="https://ancestry-demo.conordewey.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/readme/family-tree-dark.svg">
      <img src="docs/readme/family-tree-light.svg" width="100%" alt="Family Tree. Two parents and their three children above a river valley.">
    </picture>
  </a>
</p>

<p align="center">
  <strong><a href="https://ancestry-demo.conordewey.com/">Try the demo</a></strong> ·
  <a href="#build-your-own-tree">Build your own tree</a>
</p>

<p align="center">Follow Sansa Stark through the family tree, map and illustrated story in this unofficial <em>Game of Thrones</em> demo.</p>

## Build your own tree

[Download the ZIP](https://github.com/cdeweyx/dewey-ancestry/archive/refs/heads/main.zip) and unzip it. Open the folder containing `package.json` in a coding agent that can run commands on your computer. Copy the prompt for [starting from scratch](#start-from-scratch) or [an existing tree](#use-an-existing-tree) into chat. Your agent handles setup.

Keep private files outside the project in a folder that’s neither shared nor synced. Even an agent running on your computer might send chat and files to a cloud service. Family ties alone can identify people.

### Start from scratch

Your agent will ask about one person at a time and give you text to save as a file. Use invented people and relationships in a cloud chat or if you’re unsure. You’ll [edit the file](tools/local/format.md#json-example) yourself offline. Only use real answers with an offline agent you trust.

```text
Help me build a family tree from scratch. Take me through one step at a time.
Check for tools/local/preview.mjs here. If it’s missing, help me open the
right project folder. Don’t search my computer. Read tools/local/format.md
and follow its setup and interview steps. Start with invented examples.
Ask one question at a time and wait for me to confirm the relationships
before giving me JSON. Help me save it, then start the local preview.
Give me the link and wait. Don’t open my file, browser or logs or publish anything.
```

### Use an existing tree

Have a GEDCOM file (`.ged`)? Keep the original and use a copy. If your tree’s in another app, this prompt will walk you through exporting it.

Export an uncompressed UTF-8 `.ged` file (5.5.1 or 7.0, up to 2 MiB and 2,000 people). Each person needs one name. Birth and death dates can’t include estimates or ranges. If the file won’t open, check the [format limits](tools/local/format.md#format-limits) and try a smaller branch.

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

Open the `http://127.0.0.1` link your agent gives you in a private browser window on the same computer. Stop screen sharing. The browser reads your file locally and never uploads or saves it.

1. **Choose your file.** Check the box only if you have permission to show everyone, including living people. Pick your `.json` or `.ged` copy (up to 2 MiB and 2,000 people).
2. Under **You**, pick yourself. This marks you as living in the preview. If you’re missing, pick **I’m not in this file**.
3. Under **Start with**, pick yourself or someone else. If you pick your dad, you’ll see his ancestors and relationships from his perspective. Check the IDs and relatives when names repeat. Review any warnings and click **Open tree**.

To find someone outside that branch, choose **Find Someone → See Everyone**. Your file supplies the tree, places and timeline. The preview won’t generate the demo’s artwork, map or story.

To fix a relationship, edit your copy or export again, then reload and choose the file again. When you’re done, close all preview windows and ask your agent to stop the server.

[File guide](tools/local/format.md) · [Maintenance](tools/local/format.md#maintenance) · [Licensing](LICENSING.md)
