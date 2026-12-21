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
      async (pin) => {
        await ensureEngine();
        await reportSync(state, "Downloading MP4 · " + (state.completed + 1) + " / " + state.total);
        const result = await chrome.runtime.sendMessage({ notionUpload: true, tab, jobId: state.id, pin, token: config.token, completed: state.completed, total: state.total });
        if (!result?.id) throw Error(result?.error || "MP4 upload engine unavailable");
        return result.id;
      },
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
  chrome.runtime.sendMessage({ notionUploadControl: m.command, jobId: m.jobId }).catch(() => {});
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
async function refreshAlarm() {
  const c = await getConnection();
  if (c?.feeds?.length)
    await chrome.alarms.create(backupAlarm, { periodInMinutes: 15 });
  else await chrome.alarms.clear(backupAlarm);
}
async function readFeed(feed) {
  const path = new URL(feed.url).pathname.replace(/\/$/, "");
  if (!/^\/[\w.-]+\/[^/]+$/.test(path)) throw Error("Invalid board path");
  const res = await fetch("https://www.pinterest.com" + path + ".rss", {
    credentials: "omit",
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  if (!res.ok) throw Error("Feed returned HTTP " + res.status);
  await ensureEngine();
  const parsed = await chrome.runtime.sendMessage({
    parseFeed: true,
    xml: await res.text(),
    path,
  });
  if (!parsed?.pins) throw Error("Feed unavailable or board did not match");
  return { board: feed.board || parsed.title, pins: parsed.pins };
}
async function backup() {
  if (running) return "A sync is already running.";
  running = { backup: true };
  let status;
  try {
    const c = await getConnection();
    if (!c?.feeds?.length) {
      await refreshAlarm();
      return "Unlock Notion and choose boards first.";
    }
    const batches = [],
      failed = [];
    for (const feed of c.feeds) {
      try {
        batches.push(await readFeed(feed));
      } catch {
        failed.push(feed.board);
      }
    }
    const result = batches.some((x) => x.pins.length)
      ? await NS.sync(
          c,
          batches,
          () => {},
          async () => {
            if ((await getConnection())?.id !== c.id)
              throw Error("Connection changed. Backup stopped.");
          },
        )
      : null;
    status =
      (result ? statsLine(result) : "No recent pins") +
      (failed.length ? " · Unavailable feeds: " + failed.join(", ") : "");
  } catch (e) {
    status = e.message;
  } finally {
    running = null;
  }
  await session.set({
    backupStatus: new Date().toLocaleString() + " · " + status,
  });
  return status;
}
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === backupAlarm) backup();
});
chrome.runtime.onStartup.addListener(refreshAlarm);
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (s.url === chrome.runtime.getURL("setup.html") && m.setting) {
    const task = m.setting === "run" ? backup() : refreshAlarm();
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
