const send = (tab, msg) => chrome.tabs.sendMessage(tab, msg).catch(() => {});
chrome.action.onClicked.addListener(async (tab) => {
  try {
    if (!(await send(tab.id, { toggle: true }))) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["detect.js", "panel.js"],
      });
      if (!(await send(tab.id, { toggle: true }))) throw Error();
    }
    chrome.action.setBadgeText({ tabId: tab.id, text: "" });
  } catch {
    chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    chrome.action.setTitle({
      tabId: tab.id,
      title: "Open Pinterest and allow Pinfolio site access",
    });
  }
});
let opening;
async function ensureEngine() {
  if (!(await chrome.offscreen.hasDocument())) {
    opening ??= chrome.offscreen
      .createDocument({
        url: "engine.html",
        reasons: ["BLOBS", "DOM_PARSER"],
        justification: "Process public pin metadata and build local downloads",
      })
      .finally(() => (opening = null));
    await opening;
  }
}
async function run(m, t) {
  await ensureEngine();
  if (!(await chrome.runtime.sendMessage({ ...m, tab: t, engine: true })))
    throw Error("Download engine unavailable");
}
const writes = new Map();
const pendingNames = new Map();
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  const filename = pendingNames.get(item.url);
  if (filename) suggest({ filename, conflictAction: "uniquify" });
  else suggest();
});
async function save(m) {
  pendingNames.set(m.url, m.filename);
  try {
    const id = await chrome.downloads.download({
      url: m.url,
      filename: m.filename,
      saveAs: false,
      conflictAction: "uniquify",
    });
    writes.set(m.jobId, { id, tab: m.tab });
    for (;;) {
      const [item] = await chrome.downloads.search({ id });
      if (item?.state === "complete") {
        const ext = m.filename.split(".").pop().toLowerCase();
        if (
          [
            "mp4",
            "webm",
            "png",
            "jpg",
            "webp",
            "gif",
            "avif",
            "zip",
            "pdf",
          ].includes(ext) &&
          !item.filename.toLowerCase().endsWith("." + ext)
        ) {
          if (["jpg", "png", "gif", "webp", "avif"].includes(ext))
            return { renamed: true };
          throw Error(
            "Browser changed the file extension. Rename the saved file to end in ." +
              ext,
          );
        }
        return true;
      }
      if (item?.state !== "in_progress")
        throw Error(item?.error || "Download cancelled");
      await new Promise((r) => setTimeout(r, 400));
    }
  } finally {
    writes.delete(m.jobId);
    pendingNames.delete(m.url);
  }
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m.command && s.tab && ["pause", "resume", "cancel"].includes(m.command)) {
    const tab = s.tab.id;
    if (controlSync(m, tab)) {
      reply(true);
      return;
    }
    const active = writes.get(m.jobId);
    if (active && active.tab === tab && m.command === "cancel")
      chrome.downloads.cancel(active.id).catch(() => {});
    chrome.runtime
      .sendMessage({ engine: true, tab, command: m.command, jobId: m.jobId })
      .then(reply, () => reply(false));
    return true;
  }
  if (m.job && s.tab) {
    run(m, s.tab.id).catch((e) =>
      send(s.tab.id, { status: e.message, done: true }),
    );
    return;
  }
  if (s.url !== chrome.runtime.getURL("engine.html")) return;
  if (m.lookup) {
    send(m.tab, { lookup: m.lookup, gallery: m.gallery }).then((x) =>
      reply(x || []),
    );
    return true;
  }
  if (m.status) send(m.tab, m);
  if (m.filename) {
    save(m).then(reply, (e) => reply({ error: e.message }));
    return true;
  }
});

importScripts("notion.js", "profiles.js", "sync-worker.js");
