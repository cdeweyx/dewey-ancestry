# Taking stock of the tree

Scripts that count what's in the family tree, on this Mac, without showing who's in it. Python only, nothing to install.

| Command | What it does |
|---|---|
| `python3 stock.py copy <file.rmtree>` | Copies the RootsMagic file and its media folder into the private data folder, and compares every file. Stops if RootsMagic has it open |
| `python3 stock.py places-list` | Downloads a public list of towns (GeoNames), so places get matched here and never looked up online |
| `python3 stock.py report <copy folder, or a .ged file>` | Prints the counts, the parent-link check, who has a photo, and the old one-town check, which the plan no longer uses |
| `python3 stock.py me <copy folder>` | For Conor, in Terminal: pick yourself, if the report starts from the wrong person. It shows names, so it won't run from an agent |
| `python3 test_stock.py` | Tests, on the made-up Merrows |

**What keeps names out of the output**
- `guard.say` prints numbers, words from this code, and place names copied from the public list. Anything else stops the script.
- Errors print a line number and never the message.
- The original is only read. The copy opens read-only.
- Results stay out of git and pull requests.

**What the numbers can't tell you**
- The parent-link check says which records are attached to both people. It doesn't prove a link. Somebody has to read the page.
- Family photos and record scans get sorted by title and by what they're attached to, so that split is a good guess.
- Someone counts as living unless there's a death, burial or probate fact, or their dates (or their children's) put them past 110.
- A town that exists in two regions isn't placed when its region has an old name. Add old names to `old-regions.json` beside the public town list, like `{"XX|old region": "region today"}`.
- Maps are a separate step. `maps.json` beside the copies holds which places have maps good enough to land on.
