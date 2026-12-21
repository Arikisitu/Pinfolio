// Pinfolio Notion controller. Only the options page can establish a connection.
const backupAlarm = "pinfolio-rss";
const session = chrome.storage.session;
let running = null;
const getConnection = async () => (await session.get("notion")).notion;
const reportSync = (state, status, extra = {}) =>
  send(state.tab, {
    jobId: state.id,
    status,
    total: state.total,
    completed: state.completed,
    paused: state.paused,
    ...extra,
  });
const statsLine = (s) =>
  s.added +
  " added · " +
  s.skipped +
  " skipped" +
  (s.errors.length ? " · " + s.errors.length + " unavailable" : "");
async function pushPins(m, tab) {
  const state = {
    tab,
    id: m.jobId,
    paused: false,
    cancel: false,
    total: m.pins.length,
    completed: 0,
  };
  if (running)
    return reportSync(
      state,
      "Another Notion sync is running. Try again when it finishes.",
      { done: true },
    );
  running = state;
  try {
    const config = await getConnection();
    if (!config) {
      await chrome.runtime.openOptionsPage();
      return reportSync(
        state,
        "Connect Notion in settings, then click Sync again.",
        { done: true },
      );
    }
    const check = async () => {
      if (state.paused) await new Promise((r) => (state.wake = r));
      if (state.cancel || !(await getConnection()))
        throw Error("Sync stopped. Existing pages are unchanged.");
    };
    await reportSync(state, "Checking Notion for duplicates…");
    const result = await NS.sync(
      config,
      [{ board: m.board, pins: m.pins }],
      async (s) => {
        state.completed = s.completed;
        await reportSync(
          state,
          "Notion · " + s.completed + " / " + s.total + "\n" + statsLine(s),
        );
      },
      check,
    );
    await reportSync(state, "Notion · " + statsLine(result), {
      done: true,
      errors: result.errors,
    });
  } catch (e) {
    await reportSync(state, e.message, { done: true });
  } finally {
    running = null;
  }
}
function controlSync(m, tab) {
  if (running?.tab !== tab || running.id !== m.jobId) return false;
  running.paused = m.command === "pause";
  if (m.command === "cancel") running.cancel = true;
  if (!running.paused) running.wake?.();
  reportSync(
    running,
    running.cancel
      ? "Stopping sync…"
      : running.paused
        ? "Paused · Notion"
        : "Resuming Notion…",
  );
  return true;
}
// Clear any alarms left by older versions; all syncs are now manual.
async function refreshAlarm() {
  await chrome.alarms.clear(backupAlarm);
}
chrome.runtime.onStartup.addListener(refreshAlarm);
chrome.runtime.onInstalled?.addListener(refreshAlarm);
refreshAlarm().catch(() => {});
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (s.url === chrome.runtime.getURL("setup.html") && m.setting) {
    const task = refreshAlarm().then(() => "Manual sync only.");
    task.then(
      (msg) => reply({ msg }),
      (e) => reply({ error: e.message }),
    );
    return true;
  }
  if (!s.tab || !s.url?.startsWith("https://") || s.frameId !== 0) return;
  if (m.notion === "settings") {
    chrome.runtime.openOptionsPage();
    reply(true);
    return;
  }
  if (m.notion === "sync" && Array.isArray(m.pins) && m.pins.length) {
    pushPins(m, s.tab.id);
    reply(true);
    return;
  }
});
