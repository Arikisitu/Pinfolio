# Pinfolio

**3.0 · Red Lily** — Download Pinterest media in Chrome or Brave and send selected pins to a Notion database you control.

[Download the extension ZIP](https://github.com/Arikisitu/Pinfolio/releases/latest/download/Pinfolio.zip) · [Connect Notion](#connect-notion) · [Privacy](PRIVACY.md)

This unpacked extension runs locally. It has no subscriptions, trial timer, registrations, license checks, daily quotas or paid features. It requires no Pin Kit account or software. Keep the extracted folder to continue using this version. Pinterest and browser updates may affect compatibility.

## Install or upgrade

1. Extract the ZIP to a permanent folder.
2. Open chrome://extensions or brave://extensions. Disable the old Pinfolio and other Pinterest downloaders if they add duplicate controls.
3. Enable Developer mode. Select Load unpacked and choose the folder that directly contains manifest.json.
4. Pin Pinfolio to your toolbar, allow site access on Pinterest and refresh any open Pinterest tabs once. A managed browser may restrict installation.

## Connect Notion

Each user connects their own workspace. No GitHub account, shared credentials or hosted relay is needed. The connection is optional. Workspace admins may restrict creation of internal connections.

1. In the Pinterest picker, click the gear beside **Sync to Notion**, or open **Extension options** from the browser. Only enter secrets on Pinfolio's own extension page.
2. At [Notion connections](https://www.notion.so/my-integrations), create an **internal** connection for your workspace. Give it Read content and Insert content capabilities. Notion may require Update content to add new select options. You can instead pre-create those options.
3. Share just the target database or a dedicated empty parent page with that connection using **••• → Connections** in Notion.
4. Choose **Create a Pins database** and paste the parent page link. If you already use a compatible database, choose **Use an existing Pins database** and paste its database link or data source ID. A dashboard page link is different from a database link.
5. Enter the internal connection secret and allow access to api.notion.com. With a local passphrase of at least 12 characters, the settings are saved encrypted on this device. Unlock after browser restart. Without a passphrase, settings last for this browser session.
6. Return to Pinterest. Open a board, click **Select Pins**, check the selection and the board name in the footer, then click **Sync to Notion**. On a single pin or feed, edit the default Inbox label to categorize it. Start with a single pin to verify your destination. For a gallery in Notion, set card preview to Page cover.

The importer reads existing records and creates missing pages. It never edits or deletes existing Notion pages. Each selection sends pin metadata, a cover reference where available, and a link to the original. Numeric pin IDs also get an official Pinterest embed. Videos use references. No video binaries are uploaded. A carousel gets one page for the pin. Duplicates are matched within each board by pin ID or the same Pinterest CDN image identifier across sizes. Simultaneous imports from another device or external service can still race. A stopped sync keeps pages already inserted. Re-run to pick up missing pins.

**Existing database schema** — Name (title), Pin ID (text), Board (select), Pinterest Link (URL) and Image URL (URL). Optional compatible properties include Board ID and RSS Board (text), Description (text), Type (select), Saved (date), Video reference, Pinterest Widget and Post link added (URL). When available, existing Board ID and RSS Board values are reused. Pinfolio never changes the schema of an existing database.

## Optional 15-minute RSS backup

Open the gear after connecting. Add one public board URL and its exact display name per line. For example, replace the example account and board below with yours.

```text
https://www.pinterest.com/username/board-name/ | Board name
```

Choose **Save backup settings**, then **Check saved boards now**. Clear the list and save to stop. If you reopen encrypted settings, lock and unlock to change the list. Checks run in the browser while unlocked. Sleep or browser scheduling can delay them. A backup imports recent public feed entries, including entries you did not select. RSS cannot recover all historical pins or private boards. Use manual board sync for older pins. Existing third-party RSS jobs run independently.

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
python tests/notion.py
python tests/picker.py
python tests/gallery.py
python tests/quality.py
```

For an optional network test, set PINFOLIO_TEST_PIN to the numeric ID of a public pin with an accessible MP4 and audio. Run python tests/check.py with curl installed. It leaves media in a temporary folder. Run node tests/video.cjs with a local MP4 path for an offline MIME and byte comparison.

Native installation was blocked by the development browser's administrator. Real browser permission prompts, native download handling, Notion writes and signed-in board behavior require testing on your device.

## Bundled software

No build step. Local vendor files are fflate 0.8.4 (umd/index.js), jsPDF 4.2.1 (UMD) and mux.js 6.3.0. License files are in vendor. The service worker handles injection and downloads, detect.js parses metadata, panel.js handles discovery and UI, and engine.html hosts engine.js for blob creation and conversion.
