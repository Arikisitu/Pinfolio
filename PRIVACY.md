# Privacy and permissions

Pinfolio runs in your browser. It has no analytics, advertising, payment system, hosted backend or shared Notion credentials. GitHub hosts the code and downloads. Your sync data does not pass through GitHub.

- **Pinterest website access and scripting** let Pinfolio detect pins, show the picker and reconnect after extension reloads. It reads visible content and metadata in supported Pinterest tabs. For selected media it may request the pin page through your existing Pinterest session. It cannot read your password or export authentication cookies through the Chrome cookies API. Public feed and media requests omit credentials.
- **Downloads and offscreen documents** save files and process media, archives, PDFs and feed XML locally. Downloads remain on your computer until you remove them.
- **Notion is optional.** Connecting requests api.notion.com access. Your internal connection secret is sent only to Notion for its API. The extension reads the selected database to find duplicate pins. Selected pin titles, descriptions, board labels, IDs, links, cover URLs and media types can be written to that database. Notion can fetch external images and Pinterest widgets. Review the database sharing settings before importing private material.
- **Storage** holds your appearance preference. The active Notion connection and backup state use trusted browser session storage. A passphrase enables an encrypted local copy of the connection, destination and feed list using Web Crypto AES-GCM and PBKDF2. The passphrase is not sent to a server or saved. Forgetting it requires reconnecting. Never paste secrets into GitHub issues, a public file or a chat.
- **Alarms** schedule optional checks for explicitly saved public board feeds. Their recent items go to Notion even if you did not manually select them. Browser sleep, unavailable feeds and service limits can delay or prevent updates.
- **Disconnect & forget** clears the connection and feed settings on this device. Previously created Notion pages and downloaded files remain. Revoke the connection in Notion to invalidate its secret. Uninstalling clears extension storage.

Only download or share material you have permission to use. Pinfolio is independent of Pinterest and Notion.
