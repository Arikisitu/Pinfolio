const $ = (id) => document.getElementById(id);
const enc = new TextEncoder();
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
let config, stored, unlockedKey;
const origin = "https://api.notion.com/*";
async function derive(password, salt) {
  const raw = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function persist(c, key, salt) {
  if (key) {
    const iv = bytes(12);
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      enc.encode(JSON.stringify(c)),
    );
    await chrome.storage.local.set({
      pfVault: {
        iv: [...iv],
        salt: [...salt],
        data: [...new Uint8Array(data)],
      },
    });
    // The nonextractable key stays in this options page only.
    unlockedKey = key;
  }
  await chrome.storage.session.set({ notion: c });
  await chrome.runtime.sendMessage({ setting: "schedule" });
  await render();
}
async function render() {
  config = (await chrome.storage.session.get("notion")).notion;
  stored = (await chrome.storage.local.get("pfVault")).pfVault;
  $("unlock").hidden = !!config || !stored;
  $("setup").hidden = !!config || !!stored;
  $("connected").hidden = !config;
  $("lock").hidden = !stored;
  $("heading").textContent = config
    ? "Notion connected"
    : stored
      ? "Welcome back"
      : "Connect your Notion workspace";
  $("intro").textContent = config
    ? stored
      ? "Encrypted on this device."
      : "Connected for this browser session only."
    : stored
      ? "Unlock to resume syncing."
      : "Save selected pins with board names, covers and links. Downloads work without a connection.";
  if (config) {
    $("destination").textContent = config.name;
  }
  $("secret").value = $("password").value = $("key").value = "";
}
function bind(id, fn) {
  $(id).onclick = async () => {
    const b = $(id);
    b.disabled = true;
    $("status").textContent = "Working…";
    try {
      $("status").textContent = (await fn()) || "";
    } catch (e) {
      $("status").textContent = e.message;
    } finally {
      b.disabled = false;
    }
  };
}
async function permission() {
  if (!(await chrome.permissions.request({ origins: [origin] })))
    throw Error("Allow api.notion.com to enable sync.");
}
$("mode").onchange = () => {
  const existing = $("mode").value === "existing";
  const direct = $("mode").value === "direct";
  $("targetLabel").textContent = existing
    ? "Database link or data source ID"
    : direct ? "Pinterest page link" : "Parent page link";
  $("hint").textContent = existing
    ? "Requires Name (title), Board (select), Pin ID (text), Pinterest Link (URL) and Image URL (URL)."
    : direct ? "Paste an editable Notion page link. Pinfolio creates missing category headings." : "Choose a page shared with the connection.";
  $("connect").textContent = existing
    ? "Connect database"
    : direct ? "Connect page" : "Create database & connect";
};
bind("connect", async () => {
  const pass = $("password").value;
  if (pass && pass.length < 12)
    throw Error("Use at least 12 characters, or leave the passphrase blank.");
  await permission();
  const secret = $("secret").value.trim();
  const c = await NS.connect(secret, $("target").value, $("mode").value);
  const salt = bytes(16);
  await persist(
    { ...c, feeds: [] },
    pass ? await derive(pass, salt) : null,
    salt,
  );
  $("target").value = "";
  return "Connected. Return to Pinterest to sync your selection.";
});
bind("open", async () => {
  await permission();
  const salt = new Uint8Array(stored.salt);
  const key = await derive($("key").value, salt);
  let c;
  try {
    c = JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(stored.iv) },
          key,
          new Uint8Array(stored.data),
        ),
      ),
    );
  } catch {
    throw Error("Could not unlock. Check your passphrase.");
  }
  await persist({ ...c, feeds: [] }, key, salt);
  return "Sync is ready.";
});
async function clear(forget) {
  if (
    forget &&
    !confirm(
      "Forget the connection and backup list on this device? Your Notion pages will stay intact.",
    )
  )
    return;
  await chrome.storage.session.remove(["notion", "backupStatus"]);
  await chrome.runtime.sendMessage({ setting: "schedule" });
  unlockedKey = null;
  if (forget) {
    await chrome.storage.local.remove("pfVault");
    await chrome.permissions.remove({ origins: [origin] });
  }
  await render();
}
for (const id of ["disconnect", "forget", "lock"])
  bind(id, () => clear(id !== "lock"));
render();
