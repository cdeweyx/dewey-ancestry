# Getting the tree out of Ancestry

Lane A. Every page was read on 2026-12-24, without logging in anywhere. Dates in brackets are the page's own "updated" date.

**How to read the marks**
- **[V]** I opened the official page and the text says this.
- **[V-forum]** I opened a forum thread. It's a real report, not a promise.
- **[S]** I only saw it in search results.
- **[U]** Unverified. Usually it sits behind a login.

## The answer

- **First: Dad exports a GEDCOM.** It's free, only the tree's owner can make it, and it holds the people, dates and places. It has no photos. It doesn't depend on any other app, so it's the part we can count on.
- **Then, for the photos: Dad makes you an Editor, and you download the whole tree with the free RootsMagic Essentials app.** RootsMagic lists "the trees you own and the trees shared with you as an Editor", then [downloads the tree and its photos](https://www.rootsmagic.com/ancestry/download-tree). Dad sends one link. You do the rest on your Mac. [V]
- **Fallback: save the photos and stories by hand.** Use it if RootsMagic can't see the tree, freezes, or misses photos.
- **The one real unknown is record images.** Census pages and certificates probably need a paid Ancestry membership on the account that downloads them. Family photos may come down without one. Run the free download first, count what's missing, then decide whether to pay.
- **Don't point an AI browser agent at Ancestry.** Section 8 has the wording. Feeding AI the files you exported is a different act.

## Why the old link failed

Ancestry's sharing page says "[Each person needs their own link](https://help.ancestry.com/hc/en-us/articles/53954890064787-Sharing-a-Family-Tree)." [V] (2026-12-18) That fits the "already used" message.

- Ancestry's help doesn't say whether an unused link expires. [U]
- If you or someone else accepted the old link, the tree may already be in that account. Look under Trees, then Create & Manage Trees, then **Trees Shared with Me**.
- If it's there, Dad doesn't need a new link. He only needs to change your role.

## All the routes side by side

| Route | You get | You lose | Cost | Who does it, and effort | Main risk |
|---|---|---|---|---|---|
| **RootsMagic as Editor (pick for photos)** | People, facts, notes, sources, photos and other media, on your Mac | Comments, stickies, DNA. Maybe record images | Free. Perhaps one month of Ancestry | Dad: one link. You: install and download | Media download had bugs in mid-2026. An Editor can change the real tree |
| **Owner's GEDCOM (safety copy)** | People, dates, places, relationships, facts | All photos, media and stories | Free | Dad only, a few clicks on the website | Low |
| **Family Tree Maker 2024** | People, facts, notes, sources, most media | Comments, photo tags, web links, albums, some stories | $80 | Safest with Dad's sign-in | Nothing official says it works for a shared tree |
| **Save items by hand** | Original photos, uploaded stories, record images you can open | Links between a photo and its person, unless you write them down | Free, or a membership for records | Anyone who can view. One item at a time | Slow, and easy to miss some |
| **Account data download** | Billing, device and message history, plus a GEDCOM per tree you own | Uploaded photos aren't listed | Free | Dad, for his own trees | Wasted effort. It adds nothing to the GEDCOM |
| **Print or PDF** | Facts pages, LifeStory pages, tree sections | Structure and full-size images | Free. Some reports need Pro Tools | One person or one screen at a time | Poor input for a website |
| **Screenshots read by AI** | Whatever is on screen | Hidden sources, exact links, image quality | Free | You, page by page | Misread names and dates |
| **FamilySearch start** | Shared public tree for ancestors who have died | Dad's own work, photos and stories | Free | You | Other people's mistakes |
| **Scraper or AI browser agent** | Unclear | Possibly Dad's account | Not worth pricing | Nobody | Breaks the terms as I read them |

## 1. Dad exports a GEDCOM

**Who can do it**
- "[Only the owner of a family tree can export and download the tree](https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees). You don't need a membership to upload or download your tree." [V] (2026-11-16)
- So a guest, contributor or editor can't export on Ancestry's site.

**Exact clicks, from that page** [V]
1. Click the **Trees** tab and select a tree.
2. In the toolbar on the left, click **More (three dots)**, then **Tree Settings**.
3. On the right, under **Manage your tree**, click **Export tree**. If it already says **Download your GEDCOM file**, skip to step 5.
4. Click **Export**. The button spins and says "Generating a GEDCOM file."
5. Click **Download Your GEDCOM File**. It arrives inside a Zip file.

If it's still generating after ten minutes, Ancestry says to refresh the page and click again.

**The phone app**
- Ancestry's app article lists [what Tree Settings can do in the app](https://help.ancestry.com/hc/en-us/articles/53933348349459-Managing-a-Tree-in-the-Ancestry-App): rename, privacy, home person, invite, delete. Export isn't on the list. [V] (2026-11-16)
- No page says outright that the app can't export. Treat it as website only. [U]
- That app screen also holds **Delete Tree**, which is permanent. Keep Dad off it.

**What's in the file**

| Item | In the GEDCOM? | Basis |
|---|---|---|
| People, relationships, dates, places, facts | Yes | "[all of the facts and information for a tree](https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees)" [V] |
| Photos, scans, audio | No | "photos, media, and similar items are not included" [V] |
| Pointers to the media | Yes, if made after November 2022 | The file holds "[information about where your media files are saved on Ancestry](https://help.ancestry.com/hc/en-us/articles/53933352542867-Uploading-and-Downloading-Trees)". They help on re-upload to Ancestry. They aren't the pictures [V] |
| Record images | No | They're media [V by the same line] |
| Stories | No | Stories are [handled as uploaded media](https://help.ancestry.com/hc/en-us/articles/53933347909651-Uploading-Media-Photos-Stories-Audio-and-Documents). My reading; no page names stories in the GEDCOM article [U] |
| Sources and citations | Probably, as text | MacKiev's older article says notes and sources are "[usually retained](https://support.mackiev.com/889069-Uploading-and-Downloading-GEDCOM-Files-on-Ancestry)". Ancestry's own page doesn't say [U] |
| Notes | Probably | Same article. Check the real file [U] |
| Comments and stickies | Not mentioned | Stickies are [visible only to the person who wrote them](https://help.ancestry.com/hc/en-us/articles/53933288106259-Notes-Stickies-and-Comments-in-Family-Trees) [V]. Whether they export is [U] |
| DNA | No, it's separate | DNA is [its own download](https://help.ancestry.com/hc/en-us/articles/53933330503187-Requesting-a-Download-of-Your-Account-Data) [V] |

When the file arrives, count the `INDI`, `SOUR`, `NOTE` and `OBJE` lines. That settles the probables.

## 2. Roles, invites and ownership

There are [three roles](https://help.ancestry.com/hc/en-us/articles/53954890064787-Sharing-a-Family-Tree) plus the owner. I found no co-owner role in Ancestry's help. [V] (2026-12-18)

| Role | Ancestry's words | Living people | Private notes | Export on Ancestry | RootsMagic |
|---|---|---|---|---|---|
| Guest | "can view and add comments" | Not automatically | No | No | No |
| Contributor | "can view and add comments, photos, and stories. They can't edit or remove existing tree content" | Not automatically | No | No | No |
| Editor | "can automatically view living people, remove and edit existing content, and add people, records, comments, photos, and stories" | Yes | [Yes](https://help.ancestry.com/hc/en-us/articles/53933288106259-Notes-Stickies-and-Comments-in-Family-Trees) | No | [Yes](https://www.rootsmagic.com/ancestry/download-tree) |
| Owner | Everything, including settings and invites | Yes | Yes | Yes | Yes |

- **Living people:** Dad can also let a guest [see living people without making them an editor](https://help.ancestry.com/hc/en-us/articles/53933332126227-Living-People-in-Family-Trees). Everyone else sees "Private." [V] (2026-07-30)
- **Changing a role:** "[You can change or revoke the level of access you grant to your tree at any time](https://help.ancestry.com/hc/en-us/articles/53954890064787-Sharing-a-Family-Tree)." On the website it's Tree Settings, the **Invitations** tab, edit the role, **Save Changes**. [V]
- **What you need:** a free Ancestry account. An invited person [can view the tree without a membership](https://help.ancestry.com/hc/en-us/articles/53933331416467-Free-Registered-Guest-Accounts). [V] (2026-12-10)
- **What a free account can't see:** most record images and transcriptions, "[including those already attached to your family trees](https://help.ancestry.com/hc/en-us/articles/53933331416467-Free-Registered-Guest-Accounts)". [V]
- **Moving ownership:** "[It's not currently possible to transfer ownership](https://help.ancestry.com/hc/en-us/articles/53933332330259-Transferring-Ownership-of-an-Ancestry-Family-Tree)." [V] (2026-11-16)
- **Copying the tree:** Dad can export the GEDCOM and you can [upload it to your own account](https://help.ancestry.com/hc/en-us/articles/53933314587411-Moving-Trees-Between-Accounts). One Ancestry page says it relinks media that's still available. [The ownership page](https://help.ancestry.com/hc/en-us/articles/53933332330259-Transferring-Ownership-of-an-Ancestry-Family-Tree) says you must add all media by hand. The two disagree, so don't count on it. [V that they conflict]
- **Copying people without Dad:** [one person at a time](https://help.ancestry.com/hc/en-us/articles/53933287663635-Copying-People-from-Trees), deceased only, without sources. Not practical. [V] (2026-10-12)

## 3. The two apps that connect to Ancestry

### RootsMagic 12

- **Price:** Essentials is free with no time limit. The full version is [$39.95, on sale at $29.95](https://www.rootsmagic.com/rootsmagic/buy) [V], and the sale [runs through January 3](https://blog.rootsmagic.com/?p=4122) [V, from the blog feed's title]. You don't need the full version.
- **Version:** the newest entry in the [update history](https://community.rootsmagic.com/t/rootsmagic-update-history/6700) is 12.1.3, dated 4 November 2026. [V]
- **Mac:** yes, [macOS 12 through 27](https://www.rootsmagic.com/rootsmagic/buy), on [Apple silicon and Intel](https://www.rootsmagic.com/rootsmagic/essentials). [V]
- **Who signs in:** you, with your own Ancestry account, on Ancestry's page in your browser. [V]
- **Shared trees:** "[Yes, if it was shared with you as an Editor](https://www.rootsmagic.com/ancestry/download-tree)." The [version 12 manual](https://help.rootsmagic.com/RM12/ancestry-treeshare.html) says the same. [V]
- **Media:** "[Yes. RootsMagic downloads the tree's media along with the people in it](https://www.rootsmagic.com/ancestry/download-tree)." [V]
- **Afterwards:** it can export its own GEDCOM. Media lands in [one folder with names that mean little](https://community.rootsmagic.com/t/15974). [V-forum]

**Does it need a paid membership?** The sources conflict, and no current official page settles it.
- RootsMagic staff said in February 2023: "[If you don't have an Ancestry subscription it won't download the media](https://community.rootsmagic.com/t/6368)." [V-forum]
- A user with a lapsed membership reported in December 2023 that [their photos and about a thousand source images came down anyway](https://community.rootsmagic.com/t/9512). [V-forum]
- MacKiev says of its own app that source images need "[a subscription to Ancestry.com that covers the database the images are coming from](https://support.mackiev.com/150943-Downloading-Source-Images-in-FTM-2010-2024)." [V]
- My read: plan on needing a membership for record images, and hope the family photos come free.

### Family Tree Maker 2024

- **Price:** [$80 for the download](https://www.mackiev.com/store_us.html?productTab=ftmbutton), $90 with a DVD, $100 with a USB drive, plus $5.95 shipping on those two. [V]
- **Version and Mac:** 25.0.2, "[Fully compatible](https://support.mackiev.com/599647-macOS-Golden-Gate-Compatibility-for-Family-Tree-Maker)" with macOS 27. It [needs macOS 11 or later](https://www.mackiev.com/ftm/). [V]
- **Sync name:** TreeSync was [retired in March 2017 and replaced by FamilySync](https://help.ancestry.com/hc/en-us/articles/53933287541139-Family-Tree-Maker-FAQ). [V]
- **Shared trees:** the download window shows "[a list of the trees in your Ancestry account](https://support.mackiev.com/660111-Downloading-a-tree-from-Ancestry-to-FTM-2017-for-Mac--)". Nothing I found says whether trees shared with you appear. [U]
- **Media:** record images are an option called **Download Ancestry Citation Media**. They need the subscription quoted above. [V]
- **What it leaves behind:** [comments, military pages, DNA results, photo tags, web links, stories and albums](https://support.mackiev.com/444769-Whats-Not-Synced-with-FamilySync-in-FTM-2024). The same page says a document typed on Ancestry does come down, as an .htm file. [V]
- **Watch out:** its download window has a **Delete Tree** button that deletes the online tree for good. [V]
- **Verdict:** it costs $80 and doesn't promise shared trees. RootsMagic is free and does.

### What changed in 2026

- **New Ancestry connection:** Ancestry [turned off the old one on 5 May 2026](https://community.rootsmagic.com/t/15740). RootsMagic needed 11.2.0 or later from that day, so ignore older guides. [V]
- **Photo downloads broke, then got fixes:** users reported [no media at all in June](https://community.rootsmagic.com/t/15879). RootsMagic [fixed media transfer on 20 June and freezing on 21 July](https://community.rootsmagic.com/t/rootsmagic-update-history/6700). [V]
- **It worked for an editor after the fix:** one user got all the media on 24 June "[as JUST an EDITOR of someone else's tree](https://community.rootsmagic.com/t/15845)." They didn't say whether they paid for Ancestry. [V-forum]
- **Some trouble lingered:** another user found [177 items missing in August](https://community.rootsmagic.com/t/15845). Count your files. [V-forum]
- **Apple silicon Macs froze:** users reported it in June and July 2026, one on an M4 Pro. The 21 July update claims a fix. I found no Mac reports after it, either way, so treat the photo download as a try, not a promise. [V-forum]
- **Family Tree Maker:** I found no 2026 outage notice for it on MacKiev's support pages. A forum user said it [kept working through June](https://community.rootsmagic.com/t/15889). [V-forum]
- **Ancestry's owner:** Blackstone was [weighing a sale or listing in September 2025](https://www.bnnbloomberg.ca/business/2025/09/25/blackstone-weighs-options-for-ancestrycom-including-sale-or-ipo-reuters-sources-say/). I found no completed deal. [S] It's one more reason to keep your own copy.

## 4. Photos, records and stories by hand

- **Photos and documents:** open the item and use the **download icon** in the media toolbar. Ancestry gives this step for [media in another person's tree, including trees you're invited to](https://help.ancestry.com/hc/en-us/articles/53933315029523-Saving-Media-from-Another-Family-Tree). [V] (2026-07-30)
- **Limit on saving between trees:** "[Media from other family trees is saved one item at a time](https://help.ancestry.com/hc/en-us/articles/53933315029523-Saving-Media-from-Another-Family-Tree)." [V]
- **Bulk download:** I found no official button for tree photos. The [data page](https://help.ancestry.com/hc/en-us/articles/53933330503187-Requesting-a-Download-of-Your-Account-Data) offers bulk ZIP files only for iMemories, Ancestry's paid digitizing service. If Dad ever sent in a box of photos or tapes, that's a real shortcut. [V]
- **Record images:** open the image, then the tools icon, then [Download or Print](https://help.ancestry.com/hc/en-us/articles/53933324634003-Viewing-Downloading-and-Printing-Record-Images). You need a membership that includes that record. [V] (2026-07-30)
- **Stories that were uploaded as files:** Media Gallery, **Stories** tab, click the name and [it downloads](https://help.ancestry.com/hc/en-us/articles/53933332771475-Adding-Stories-to-a-Tree). [V] (2026-11-16)
- **Stories typed into Ancestry:** the same page says only uploaded ones can be downloaded, "not entered manually". Copy and paste them, or check for .htm files in the RootsMagic media folder, where [another user saw them](https://community.rootsmagic.com/t/15845). [V, V-forum]
- **App stories (slideshows):** the app has a [Download choice](https://help.ancestry.com/hc/en-us/articles/53933316694291-Stories-in-the-Ancestry-App). The format isn't stated. [V]
- **Audio:** website Media Gallery, open the clip, [Download](https://help.ancestry.com/hc/en-us/articles/53070432273299-Audio-in-the-Ancestry-App). [V]
- **Printing the tree:** "[Printing an entire tree at once isn't currently available](https://help.ancestry.com/hc/en-us/articles/53933288216083-Printing-a-Family-Tree)." Only what's on screen prints. [V] (2026-07-30)
- **Printing a person:** the [Facts page](https://help.ancestry.com/hc/en-us/articles/53933301583891-Printing-a-Facts-Page) and [LifeStory](https://help.ancestry.com/hc/en-us/articles/53933348936467-Editing-or-Printing-a-LifeStory) print one person at a time. On a Mac you can save any print as a PDF. [V]
- **Bigger reports:** Pro Tools has [downloadable reports of 2 to 7 generations](https://help.ancestry.com/hc/en-us/articles/53933269892627-Charts-and-Reports-in-Ancestry-Pro-Tools), for trees you own or can edit. It's a paid add-on. [V]

**What a membership costs**
- U.S. Discovery is [$24.99 a month](https://www.ancestry.com/c/offers/us-discovery-subscription). World Explorer starts at $39.99 and All Access at $59.99. [V]
- U.S. Discovery covers U.S. records, so immigrant records from abroad may need World Explorer.
- **Preserve My Tree** is a cheaper plan for records on trees you own. It [doesn't cover trees shared with you](https://help.ancestry.com/hc/en-us/articles/53933287962387-Preserve-My-Tree-Membership), and it's a test that not everyone sees. It could suit Dad if his membership lapsed. It won't help you. [V]

## 5. "Request your data"

- **Account file:** [billing, device data, contact with Ancestry, and messages](https://help.ancestry.com/hc/en-us/articles/53933330503187-Requesting-a-Download-of-Your-Account-Data), as CSV files. It can take up to 30 days. [V] (2026-11-17)
- **Tree file:** a GEDCOM of each tree he owns, the same kind as in section 1. [V]
- **Uploaded photos:** not listed anywhere on the page. [V that they aren't listed]
- **What you'd get:** your own account data only. "[You can't download family trees hosted on someone else's account and shared with you](https://help.ancestry.com/hc/en-us/articles/53933330503187-Requesting-a-Download-of-Your-Account-Data)." [V]
- **Verdict:** skip it.

## 6. Screenshots read by AI

- **Good for:** a few typed stories, comments, or one odd page the exports miss.
- **Bad for:** the whole tree. You lose source links and image quality, and every name and date needs checking.
- **Terms:** ordinary viewing by a person is what the service is for. Screenshots taken at bulk scale run into the same clause as a robot, because it says "manual" too. Section 8 quotes it.
- **Better input:** the GEDCOM, the RootsMagic file and the media folder. They're structured, so AI has much less to misread.

## 7. Starting free, without Ancestry

- **FamilySearch's own export has ended.** The page still describes an eight-generation download, then says "[GEDCOM export is no longer supported using this resource](https://www.familysearch.org/innovate/export)." It points to partner apps. [V]
- **RootsMagic Essentials does it for free.** It [downloads chosen generations from FamilySearch](https://www.rootsmagic.com/familysearch/download-tree) and exports a GEDCOM. You need a free FamilySearch account. [V]
- **It's one shared public tree.** Anyone can edit it, so treat it as leads. Living people are [visible only to the person who entered them](https://familysearch.org/en/help/helpcenter/article/living-and-confidential-people-in-family-tree). [S, the page blocked me]
- **Terms:** use is personal and noncommercial, with no bulk download tools. "[You may not post content from this site on another website or on a computer network without our permission](https://www.familysearch.org/en/legal/terms)." [V, read through a page reader] That touches even a private site if it's hosted, so link to FamilySearch images or get the originals from an archive.
- **WikiTree:** it has [an export page](https://web.archive.org/web/20261106172006/https://www.wikitree.com/wiki/Help:Exporting_a_GEDCOM). Profiles of people born over 150 years ago [must be open to all](https://web.archive.org/web/20261217015502/https://www.wikitree.com/wiki/Help:Privacy). [V, Wayback copies from November and December 2026] It only helps if your lines are already there. Don't upload the family's tree to it for this project.

## 8. What Ancestry's terms say about robots and AI

From the [Terms and Conditions](https://www.ancestry.com/c/legal/termsandconditions), effective 12 May 2026. [V]

You agree:

> "Not to access, acquire, copy, or monitor any portion of the Services by any manual, automated, or programmatic method that exceeds the intended standard human use of the Services; or to use any data or content from the Services to train, develop, or fine-tune any machine learning model, algorithm, or artificial intelligence system"

> "Not to circumvent, disable, or otherwise interfere with security-related features of the Services, including by allowing unauthorized third parties to access Services using your credentials"

> "Not to resell the Services or resell, reproduce, or publish any content or information found on the Services, except as explicitly described in these Terms"

On records and other Ancestry content (section 2.2), you agree:

> "To download Ancestry Content only in connection with your family or your professional family history research or where expressly permitted by Ancestry"

> "Not to use significant portions of Ancestry Content outside the Services, or in a manner inconsistent with your subscription"

> "To contact us to obtain written permission to use more than a small number of photos and documents that are Public Domain Content."

On the family's own uploads:

> "Ancestry does not claim any ownership rights to Your Content, control how you choose to share Your Content within the Services, or limit how you share Your Content outside of Ancestry's Services."

If you break them:

> "We reserve the right to limit, suspend, or terminate your access to the Services if you breach these Terms"

**What that means, in plain words (my reading, not legal advice)**

- **AI browser agents:** people on X are doing it, and the terms don't allow it in any useful form. An agent clicking through a tree to copy it is an automated method beyond standard human use. Handing it your sign-in may also count as letting an unauthorized third party use your credentials. The terms never use the words "browser agent", so a tiny use is a grey area. Copying a tree isn't.
- **What's at stake:** the account doing it can be suspended. If that's Dad's, his work is what's at risk.
- **RootsMagic is different.** It uses [the connection Ancestry provides](https://community.rootsmagic.com/t/15740), and [Ancestry's own help page](https://help.ancestry.com/hc/en-us/articles/53933332279699-RootsMagic-Software) describes it moving people, notes, citations and photos. [V]
- **AI on your exported files:** the AI clause bans using Ancestry data to "train, develop, or fine-tune" a model. Having AI read your files to help build a page isn't training. Use a tool setting that doesn't train on your files.
- **Record images on the site:** use a few, not hundreds. For the rest, show the facts with a citation and a link, or get a copy from the archive that holds the original.
- **Family photos and stories you or Dad uploaded:** yours to use. Photos saved from a stranger's tree aren't, so ask them.

## The pick, step by step

### What Dad does

This needs a computer with a browser, not the phone app. The words come from Ancestry's help pages. I couldn't sign in to check them against his screen.

**Part 1: invite Conor**
1. Go to ancestry.com and sign in.
2. Click **Trees** at the top and pick the family tree.
3. On the left side, click **More** (the three dots), then **Invite**.
4. Choose **Invite link**.
5. In the **Role** menu, pick **Editor**.
6. Click **Copy link** and send it to Conor. Make it a new link, just for him.

**Part 2: save a copy of the tree**
1. In the same tree, click **More** (the three dots), then **Tree Settings**.
2. On the right, click **Export tree**, then **Export**.
3. Wait for it to stop spinning. It can take a few minutes.
4. Click **Download Your GEDCOM File**.
5. Email that file to Conor. It's in the Downloads folder.

**If you've already joined the tree:** Dad skips Part 1. He opens **Tree Settings**, clicks the **Invitations** tab, changes your role to **Editor**, and clicks **Save Changes**.

### What you do

1. Open Dad's link and accept it with your own Ancestry account. A free one works.
2. Wait for Dad's GEDCOM before you touch anything. It's the "before" copy.
3. Install [RootsMagic Essentials](https://www.rootsmagic.com/rootsmagic/essentials), version 12 or later.
4. Go to **File**, **Create a New RootsMagic file**, **Download from an Online Tree**, **Ancestry**.
5. Name the file and save it outside iCloud. A user says RootsMagic support [advised against iCloud folders](https://community.rootsmagic.com/t/16495). [V-forum]
6. Sign in on the Ancestry page that opens, pick the tree, and click **Download Ancestry Tree**.
7. Keep the Mac awake until the photos finish.
8. Compare the people count with Dad's GEDCOM. Compare the media count with the tree's Media Gallery.
9. If only record images are missing, take one month of Ancestry on your account and download again into a new file. Then cancel.
10. Ask Dad to set you back to Guest or Contributor.

**Two safety rules**
- Never edit the tree on Ancestry while you're an Editor. Your changes are real changes to Dad's tree.
- Stay on free Essentials. Two-way sync [comes only with the full version](https://www.rootsmagic.com/ancestry), so you can't push changes by accident. [V]

**If the photos don't come**
- Install the latest update first.
- Then try the staff fix from June: [delete the `.DT11` files](https://community.rootsmagic.com/t/15845) in `RootsMagic/AMT` in your user folder, restart, and download into a new file. [V-forum]
- One user fixed it by [switching away from OpenDNS](https://community.rootsmagic.com/t/15889). [V-forum]

### The fallback

1. Dad does Part 2 only. You have the tree.
2. You save photos and uploaded stories one at a time from the Media Gallery. Any role that can view should do. The help page confirms the download icon for trees you're invited to. Whether a Guest sees it is [U].
3. Name each file with the person as you go, because the GEDCOM won't connect them for you.
4. Start with the people who'll appear first on the site, not the whole gallery.
5. Dad's own albums and shoeboxes are better than Ancestry's copies. Scan those when you're together.

## Text to send Dad

> Hey Dad! I'm working on something fun with our family history and I'd love to use the tree you've built. That old invite link has already been used, so could you send me a new one? On a computer, open the tree on Ancestry, click the three dots on the left, then Invite, then Invite link. Pick "Editor" for my role and text me the link. Editor lets me save a copy with the photos. I won't change anything in your tree. If it's a pain, call me and we'll do it together. Love you!

Send this once he's done the first part:

> Got it, thank you! One more when you have a minute. Same three dots, then Tree Settings, then Export tree. When it's done, click Download and email me the file. That way we've both got a backup of all your work.

## What I couldn't verify

- Whether a free account in the Editor role gets family photos, record images, both or neither through RootsMagic 12. Only a real download will tell.
- Whether an unused invite link expires.
- Whether Ancestry's screens match the help pages today.
- Whether the app has any hidden export.
- Exactly which notes, sources and stories land in the GEDCOM.
- Whether Family Tree Maker lists trees shared with you.
- Whether Dad has a paid membership now, and whether the tree is his. If someone else owns it, only that person can invite you as Editor or export.

## Dead ends, so nobody repeats them

- **support.rootsmagic.com and FamilySearch's help articles** block automated reading. Use help.rootsmagic.com, the RootsMagic forum and the main familysearch.org pages.
- **wikitree.com** returns empty pages. The Wayback Machine has recent copies.
- **The Legal Genealogist's May 2026 post on Ancestry's AI terms** blocked me, and the archived copy was empty. The terms themselves are quoted above.
- **MacKiev's FAQs, sync guides and download guides** say nothing about trees shared with you. Ask their live chat if it ever matters.
- **FamilySearch's export button** is retired, though search results still describe it as working.

## What this means for the build

- **Plan for two inputs:** Dad's GEDCOM for the tree, and the RootsMagic file with its media folder for photos and notes.
- **Don't block on record images.** Build on facts and family photos, and treat records as something that may arrive later.
- **Hide living people by default.** An Editor's download includes them, and Ancestry was hiding them for a reason.
- **Keep the raw export out of git.** It'll hold living relatives' details.
- **The next gate is Dad's reply.** Nothing else here can move until he sends the link.
