// Session registry shared by trusted extension pages and its service worker.
// At rest this complete registry lives only in the existing encrypted vault.
const PFProfiles = (() => {
  const key = "notionProfiles";
  const text = (s, n=140) => typeof s === "string" ? s.trim().slice(0,n) : "";
  const uuid = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
  const validProfileId = id => id==="legacy" || uuid.test(id || "");
  function adapt(config, profileId, userLabel) {
    if (!validProfileId(profileId) || !config || !uuid.test(config.id || "") ||
        typeof config.token!=="string" || !config.token || /\s/.test(config.token)) return null;
    const mode = config.mode==="direct" ? "direct" : "database";
    const viewId = mode==="database" && uuid.test(config.viewId || "") ? config.viewId : "";
    const viewBoard = viewId && text(config.viewBoard, 140);
    if (viewId && (!viewBoard || viewBoard !== config.viewBoard || !["","Image","Video"].includes(config.viewMedia))) return null;
    const boardHint = mode==="direct" ? text(config.boardHint,95) : "";
    return {profileId, id:config.id, token:config.token, mode,
      name:text(userLabel)||text(config.name)|| (mode==="direct"?"Notion page":"Pins database"),
      viewId, viewBoard:viewBoard || "", viewMedia:viewId ? config.viewMedia : "",
      boardHint};
  }
  function decode(raw) {
    if (raw?.v===2 && Array.isArray(raw.destinations)) {
      const seen=new Set();
      const destinations=raw.destinations.slice(0,60).map(x=>adapt(x,x.profileId)).filter(x=>{
        if (!x || seen.has(x.profileId)) return false;
        seen.add(x.profileId); return true;
      });
      return {v:2,destinations,active:seen.has(raw.active)?raw.active:destinations[0]?.profileId||""};
    }
    const legacy=adapt(raw,"legacy");
    return {v:2,destinations:legacy?[legacy]:[],active:legacy?.profileId||""};
  }
  async function read() {
    const data=await chrome.storage.session.get([key,"notion"]);
    return decode(data[key] ?? data.notion);
  }
  async function write(data) {
    const normalized=decode(data);
    await chrome.storage.session.set({[key]:normalized});
    return normalized;
  }
  const find = (state,id=state.active) => state.destinations.find(d=>d.profileId===id);
  async function choose(id) {
    const state=await read();
    if (!find(state,id)) throw Error("That destination is no longer unlocked. Open Notion settings.");
    return write({...state,active:id});
  }
  function insert(state, config, name, makeId=()=>crypto.randomUUID()) {
    const profile=adapt(config, makeId(), name);
    if (!profile) throw Error("Notion returned an invalid saved destination.");
    if (state.destinations.length>=60) throw Error("This browser already has 60 saved destinations.");
    return {...state,destinations:[...state.destinations,profile],active:profile.profileId};
  }
  function summary(state) {
    return {active:state.active,destinations:state.destinations.map((d,index)=>({
      id:d.profileId, label:d.name + (state.destinations.some((other,i)=>i!==index&&other.name===d.name)
          ? " ("+(index+1)+")" : ""),
      mode:d.mode, board:d.viewBoard || d.boardHint, media:d.viewMedia,
    }))};
  }
  return {key,decode,read,write,find,choose,insert,summary};
})();
