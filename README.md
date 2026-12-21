<p align="center"><img src="128.png" alt="Pinfolio extension logo" width="88"></p>

<h1 align="center">Pinfolio</h1>

<p align="center">Save Pinterest photos and videos. Send selected media to Notion from Chrome or Brave.</p>

**Red Lily • Source build • Manual sync**

[Download this source build](https://github.com/Arikisitu/Pinfolio/archive/refs/heads/main.zip) · [Install](#1-download-and-install) · [Notion setup](#2-create-the-notion-integration) · [Privacy](PRIVACY.md)

**3.3.0:** Save and switch multiple Notion destinations, discover inline databases and gallery tabs, and still import into ordinary Notion pages. It creates category headings only when needed; no pre-made toggle, gallery or database is required.

This unpacked extension runs locally. It has no subscriptions, trial timer, registrations, license checks, daily quotas or paid features. It requires no Pin Kit account or software. Keep the extracted folder to continue using this version. Pinterest and browser updates may affect compatibility.

## Step-by-step setup (Windows, Chrome or Brave)

### 1. Download and install
1. Click the ZIP link above and save the archive.
2. Right-click the ZIP in File Explorer → **Extract All**. Keep the folder somewhere permanent (not a temporary downloads folder).
3. Open the extracted folder and locate **manifest.json**. Choose the folder containing that file, not its parent.
4. In Chrome, enter `chrome://extensions` in the address bar (Brave: `brave://extensions`).
5. Turn on **Developer mode** in the top-right corner. Disable any previous Pinfolio copies to avoid duplicate controls. Keep the old folder until the new version is tested.
6. Click **Load unpacked**, select the extracted extension folder and click **Select Folder**.
7. Check the extension card shows **Pinfolio** (**3.3.0** or newer). Click the puzzle-piece icon, then the pin next to Pinfolio to keep it on the toolbar.
8. Open Pinterest, sign in normally, and refresh the page. If prompted, give Pinfolio site access. Click its toolbar icon to open the picker.
9. To update an existing unpacked installation in place, back up its folder, extract the new files into that folder and use the extension card's **Reload** button; refresh Pinterest. Loading into a separate directory may require reconnecting Notion.

### Save and switch destinations

1. Open the gear beside **Sync to Notion** and unlock if prompted. Choose **Add destination**. You can reuse the active destination's integration secret by leaving the secret field blank, or type a different integration secret.
2. For a normal page choose **Direct media in a single Notion page**, paste that page's link, and choose **Add page**. For an existing Pins database choose **Use an existing Pins database** and paste the source link or ID. Enter an optional custom label to tell similar names apart.
3. Back in the Pinterest picker, choose the saved **Notion destination** before clicking **Sync to Notion**. A running batch stays with the destination you chose at the start. Switching does not disconnect any other saved destination.
4. An optional private passphrase stores the complete destination list encrypted on this device. With no passphrase, it lasts for the browser session. The older single saved connection still works after unlocking; the catalog is migrated the next time you explicitly add a destination. The picker switch applies in the current session.

### Discover a page's inline databases and gallery tabs

1. Paste the parent page's link in Direct mode and click **Find inline databases & gallery tabs**. The integration must be connected to that page and any sources it should read. Pinfolio checks the page and its columns and displays up to 30 database/gallery entries; it never opens child pages or changes existing views.
2. Select a discovered item. **Add database/gallery destination** adds a compatible Pins source. A gallery must have an exact **Board** filter, optionally with **Type = Image** or **Type = Video**. Pinfolio uses the source's validated schema and the precise Board value, and checks for gallery filter or source changes before syncing. The first write still requires the integration's Insert permission.
3. For a navigation-only gallery, **Use tab name as direct category** saves the tab title as a category on this same parent page. Pinfolio adds native media blocks there, not gallery cards. It never writes to an incompatible navigation database. If Notion doesn't expose a tab, you can still add the parent page directly or enter the exact compatible Pins source manually.

### Direct single-page mode (no gallery setup)

1. Open the actual **Notion page** where you want the media. A blank page or a page with existing content is fine. Add your internal integration using **••• → Connections**; the integration needs Read and Insert content access.
2. In the Pinfolio picker, open the gear beside **Sync to Notion**. Choose **Direct media in a single Notion page**. Paste the actual page link (not a gallery view or database link), enter the integration secret in the extension, and click **Connect page**. Allow api.notion.com when prompted.
3. Select one photo on Pinterest. Set the picker’s board name to your category, for example **Wallpapers**, and choose **Sync to Notion**. Pinfolio uses a unique matching ordinary heading or existing category toggle; if absent, it creates a plain heading with the first successful import. If multiple headings match, give your category a unique name. Videos go under **Video Pinterest**; select **Photos** if you don't want to import videos.
4. Open the Notion page and check that the media is directly below its category heading. Plain-heading sections have no fixed item limit and no dropdowns. Existing category toggles keep their previous nested **Read more** behavior. For a video, first test one short, accessible MP4 that fits your workspace's file limit.
5. Repeat the same selection to check duplicate handling. Photos are matched by the image URL / Pinterest image identifier in the section. Video duplicate detection uses an available upload filename or a local block-ID index, so it is not guaranteed across devices or concurrent imports.

Direct mode appends native image and video blocks only. It does not modify, move or delete existing blocks and cannot fill cards in a linked gallery or database. To create gallery records instead, choose **Use an existing Pins database** and connect the underlying compatible data source as described below.

### 2. Create the Notion integration
1. Sign in to Notion and open [My integrations](https://www.notion.so/my-integrations).
2. Choose **New integration** (or use your existing internal Pinfolio integration). Name it Pinfolio.
3. Choose the correct workspace and **Internal** connection type.
4. Under **Capabilities**, enable **Read content**, **Insert content**, and **Update content**. These permit duplicate checks, file uploads and new board select options. No user information permission is necessary for this workflow.
5. Save the configuration. Open **Configuration** and copy the internal integration secret using **Show/Copy**. Do not paste the secret into GitHub, chat, Pinterest, or screenshots.

### 3. Share and connect a database
1. Open the actual Pins database in Notion, not its dashboard or a filtered board page. Click **••• → Connections → Connect to**, select your integration and confirm. If you have no database yet, share an empty parent page instead.
2. For an existing database, verify the required properties below and add **Type** (Select: Image, Video, Pin) and **Preview** (Files & media) to support separate image and video galleries.
3. Copy the database link via **Share → Copy link** or copy its data source ID. If the link refers to a filtered view, use the source database ID instead.
4. Return to Pinterest. Click Pinfolio, then the gear beside **Sync to Notion**. Alternatively open extension details → **Extension options**.
5. In **Destination**, choose **Use an existing Pins database** for an existing workspace, or **Create a Pins database inside a page** if starting fresh.
6. Enter the source database link/ID (existing) or the shared parent page link (new).
7. Paste the **Internal connection secret** into its password field.
8. Set **Local passphrase** to a private phrase of at least 12 characters for encrypted storage, or leave blank for session-only use. Pinfolio never shares the passphrase.
9. Click **Connect database** (existing) or **Create database & connect** (new), and choose **Allow** when Chrome asks for api.notion.com access. Verify the options page shows **Notion connected**.
10. After restarting Chrome, use the gear → enter your passphrase → **Unlock**. If you forgot the passphrase, use **Forget connection** and reconnect; existing Notion records are preserved.

### 4. Set up separate media views (optional)
Use a single canonical Pins data source. In the dashboard, create linked views of that source, not separate databases. A photo board view filters **Board = exact board name** AND **Type = Image**. A separate video view filters **Type = Video** across all boards. For image-led galleries, use **Preview** or **Page cover** as card preview, **Small** cards, **Contain** for full images, and hide other card properties. A thumbnail on a video card is only a poster; open the record to play the real uploaded video. Notion's own gallery options determine the number of cards initially displayed.

### 5. First sync (one photo, one video)
1. Open a Pinterest board you have permission to save. Click **Select Pins** or the Pinfolio toolbar icon. Wait for discovery to finish.
2. Choose **Photos**, then **Unselect all** and select one photo. Check the board name at the bottom matches the intended Notion category.
3. Click **Sync to Notion** and wait for the added/skipped/unavailable summary. Confirm that the new photo appears in its Notion board view.
4. Repeat with **Videos**, selecting one short accessible MP4. Wait for **Downloading MP4** and **Uploading MP4**. Open the resulting Notion record and play the native video. It should contain an actual uploaded video block, not a Pinterest embed.
5. Repeat the same selection: the duplicate should be skipped. Then try a larger batch. Failed video imports create no placeholder; reattempt after refreshing the pin or choosing compatible media.
6. Uploads respect the workspace file-size limit (free plans generally restrict files to 5 MB). Compatible smaller MP4 renditions may be selected. Files above 20 MiB use multipart upload when the workspace permits. Pinfolio does not re-encode videos or bypass protected streams.

### 6. Troubleshooting
- **Cannot connect:** check integration workspace, permission capabilities, and the source database's connection sharing.
- **Missing destination:** verify the actual data source ID, not a dashboard or view ID.
- **Empty gallery after successful insert:** check the board name and Type filters, and Preview or cover setting.
- **Video unavailable:** open the original pin, refresh, confirm that video is playable and permitted, then retry. If no compatible MP4 fits the Notion limit, sync reports failure.
- **Duplicate:** records previously imported as links/embeds are not automatically converted. Review any legacy record before removing it or reimporting.
- **Old RSS sync:** browser RSS scheduling was removed; disable independent old scheduled GitHub jobs if present.
- **Cannot install:** check Developer mode, select the folder containing manifest.json and review any extension error. Managed browsers may prohibit unpacked extensions.

In database mode, the importer reads existing records and creates missing pages without editing or deleting those pages. Each selection sends pin metadata, a cover reference where available, and a link to the original. Numeric image pin IDs also get an official Pinterest embed. For selected videos the extension downloads a playable MP4, uploads the bytes directly to Notion, and creates a native video block plus the original link. It tries compatible renditions within the workspace's file-size limit; unavailable or oversized videos are reported as failures, never saved as placeholders. Existing rows are not retroactively converted. Preview uses the poster where the database has a compatible Preview files property. A carousel gets one page for the pin. Duplicates are matched within each board by pin ID or the same Pinterest CDN image identifier across sizes. Simultaneous imports from another device or external service can still race. A stopped sync keeps pages already inserted. Re-run to pick up missing pins.

**Existing database schema** — Name (title), Pin ID (text), Board (select), Pinterest Link (URL) and Image URL (URL). Optional compatible properties include Board ID and RSS Board (text), Description (text), Type (select), Saved (date), Video reference, Pinterest Widget and Post link added (URL). When available, existing Board ID and RSS Board values are reused. Pinfolio never changes the schema of an existing database.

## Manual sync only

Browser RSS scheduling was removed. Disable any independent legacy jobs separately.

## Download a board or section

- Open a board. Choose **Select Pins** beside the board controls or click the Pinfolio toolbar icon. **Download ZIP** and **Download PDF** are shortcuts for the entire collected board. Button placement depends on Pinterest's current layout. The toolbar remains available if inline buttons are missing.
- Pinfolio scrolls the board to collect lazy-loaded cards, then returns to the starting position. Compare the footer count with Pinterest's displayed total. **Stop loading** keeps the pins found so far. If the collection is partial, you can export that subset or close the picker, scroll further and reopen it. On a feed or search page, the picker uses pins seen as you browse.
- **All**, **Photos** and **Videos** select the entire matching group when you change filters. Click cards to toggle individual pins. Use **Unselect all** to start with an empty selection. Hover to preview, open the original pin or download it directly.
- **Save files** writes individual files. **Download as .zip** bundles media. **Download as .pdf** creates a visual reference document. Videos have a link and, when available, a poster. GIFs are stills in PDF. Use ZIP or separate files for playback.
- **Include metadata** adds pins.json and pins.csv inside ZIPs or as separate files for PDF and individual exports. **Metadata** saves only the two lists. **Copy link** copies the current page address.
- Pause takes effect between requests or processing steps. Resume continues the batch. Cancel stops further work and requests cancellation of an active browser download. Files already saved remain in Downloads. Keep the Pinterest tab open. Escape closes previews or the picker. Closing the picker leaves a running export active.
- To save a single pin, hover and click the red arrow or use the red download button beside Save where available. The theme switch cycles through automatic, light and dark appearance.

Files go into Pinfolio and a board or pin folder under Downloads. Browser prompts and OS naming rules apply. Identical media bytes are skipped within a batch. Metadata records all selected pin IDs, including duplicate media and failed downloads. Separate runs can save copies. ZIPs continue in numbered parts when a part would exceed 768 MiB or reach the classic ZIP entry boundary. Browser memory, file size, disk space and network conditions still matter.

## Multi-image pins

Open an image carousel and click Download all images or ZIP. Detected slides are numbered in order. Board saves also check pin pages for extra slides. This may take longer. Only accessible slides exposed by supported page layouts are included. Mixed video and image stories use the video path. Compare the detected count with the Pinterest preview strip.

If the browser changes the first image extension, Pinfolio packages that image and the remaining images into one images ZIP. Extract it to recover the correctly named files. A misnamed file may remain in Downloads. Choose ZIP directly to avoid separate file prompts.

## Sources and privacy

The content script reads the current session's visible page and pin metadata. The theme preference and optional encrypted Notion settings can persist locally. For carousel and video discovery, the current Pinterest tab requests the pin page on its own origin using the existing browser session. Pinfolio never reads cookies. Public video fallback reads www.pinterest.com/pin/<id>/ without credentials. Media requests are restricted to HTTPS pinimg.com subdomains without credentials. No cookie-reading permission or Pinfolio server. See [privacy and permissions](PRIVACY.md) for the optional Notion and RSS data flows. Use only media you have permission to save.

The engine compares available video renditions by measured pixel count, using declared dimensions if measurement times out and file size as a tie breaker. This can download several renditions temporarily. Single video saves show measured resolution when available. Full HD depends on the source. There is no upscaling. Original image paths are preferred when available. The decoder verifies image dimensions before saving the original bytes. Direct MP4, WebM, JPEG, PNG, WebP and GIF are recognized by signature. HLS supports finished, clear streams with combined audio/video in compatible MPEG-TS (local mux.js transmuxing) or fragmented MP4 with an initialization map. No separate audio renditions, encryption, DRM, live streams, byte ranges or discontinuities. Audio is preserved when present. Browser codec support varies. A completed download confirms a file write, not successful decoding.

The site can change its markup. Cards without video indicators may look like images. Open the individual pin to improve detection. Private, expired, redirected, blob-only and third-party sources may fail. Boards may include recommendations. Very large exports depend on memory because archives, PDFs and individual videos are assembled locally. Board discovery depends on the cards and links that Pinterest renders, and can include suggested pins when the page does not label them.

## Optional metadata handoff

Metadata exports JSON and CSV with a board name and pins keyed logically by unique pin ID, including original URL, available cover, video flag and available source URLs. Treat this file as private. Source URLs may expire. This file export works independently of Sync to Notion.

## Verification

Linux tests use Node.js 22+, Python 3, Playwright, Pillow, /usr/bin/chromium and FFmpeg. The browser harness simulates extension APIs. The Notion tests use synthetic records and intercepted API requests.

```sh
node tests/worker.cjs
node tests/direct.cjs
node tests/destinations.cjs
python tests/notion.py
python tests/picker.py
python tests/gallery.py
python tests/quality.py
```

For an optional network test, set PINFOLIO_TEST_PIN to the numeric ID of a public pin with an accessible MP4 and audio. Run python tests/check.py with curl installed. It leaves media in a temporary folder. Run node tests/video.cjs with a local MP4 path for an offline MIME and byte comparison.

Native installation was blocked by the development browser's administrator. Real browser permission prompts, native download handling, Notion writes and signed-in board behavior require testing on your device.

## Bundled software

No build step. Local vendor files are fflate 0.8.4 (umd/index.js), jsPDF 4.2.1 (UMD) and mux.js 6.3.0. License files are in vendor. The service worker handles injection and downloads, detect.js parses metadata, panel.js handles discovery and UI, and engine.html hosts engine.js for blob creation and conversion.
