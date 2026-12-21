// Pinfolio Notion controller. Only the options page can establish a connection.
const backupAlarm = "pinfolio-rss";
let running = null;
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
    const registry=await PFProfiles.read();
    if (!m.destination) {
      if (!registry.active) await chrome.runtime.openOptionsPage();
      return reportSync(state,"Choose a saved Notion destination before syncing.",{done:true});
    }
    const config=PFProfiles.find(registry,m.destination);
    if (!config) return reportSync(state,"That Notion destination is not unlocked or no longer exists.",{done:true});
    const board=config.viewBoard || config.boardHint || NS.boardName(m.board);
    if(config.viewMedia && m.pins.some(p=>p.video?(config.viewMedia!=="Video"):(config.viewMedia!=="Image")))
      return reportSync(state,"This gallery filters for "+(config.viewMedia==="Video"?"videos":"photos")+". Adjust your selection first.",{done:true});
    const check = async () => {
      if (state.paused) await new Promise((r) => (state.wake = r));
      if (state.cancel || !PFProfiles.find(await PFProfiles.read(),config.profileId))
        throw Error("Sync stopped. Existing pages are unchanged.");
    };
    await reportSync(state, "Checking " + config.name + " for duplicates…");
    const result = await NS.sync(
      config,
      [{ board, pins: m.pins }],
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
async function refreshAlarm() { await chrome.alarms.clear(backupAlarm); }
chrome.runtime.onStartup.addListener(refreshAlarm);
chrome.runtime.onInstalled.addListener(refreshAlarm);
refreshAlarm().catch(()=>{});
function isPinterestMainFrame(sender) {
  if (!sender.tab || sender.frameId !== 0) return false;
  try {
    const url=new URL(sender.url);
    if (url.protocol!=="https:")return false;
    const patterns=chrome.runtime.getManifest().content_scripts.flatMap(c=>c.matches);
    return patterns.some(pattern=>{
      const suffix=pattern.match(/^https:\/\/\*\.([^/]+)\/\*$/)?.[1];
      return suffix && (url.hostname===suffix || url.hostname.endsWith("."+suffix));
    });
  } catch { return false; }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(!isPinterestMainFrame(s))return;
  if(m.notion==="settings"){
    chrome.runtime.openOptionsPage();
    reply(true);return;
  }
  if(m.notion==="destinations"){
    PFProfiles.read().then(state=>reply(PFProfiles.summary(state)),()=>reply({active:"",destinations:[]}));
    return true;
  }
  if(m.notion==="choose"){
    PFProfiles.choose(m.destination).then(state=>reply(PFProfiles.summary(state)),e=>reply({error:e.message}));
    return true;
  }
  if(m.notion==="sync" && Array.isArray(m.pins) && m.pins.length){
    pushPins(m,s.tab.id);
    reply(true);return;
  }
});
