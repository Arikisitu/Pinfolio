const $ = id => document.getElementById(id);
const enc = new TextEncoder(), bytes = n => crypto.getRandomValues(new Uint8Array(n));
const origin = "https://api.notion.com/*";
let registry, stored, editKey, editSalt, adding=false, found=null;
let busy=false, discoveryGeneration=0;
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

const tag = salt=>Array.from(salt).join(",");
async function decryptVault(pass,vault) {
  try {
    const salt=new Uint8Array(vault.salt);
    const key=await derive(pass,salt);
    const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(vault.iv)},key,new Uint8Array(vault.data));
    const source=JSON.parse(new TextDecoder().decode(plain));
    const state=PFProfiles.decode(source);
    if (!state.active) throw Error("No saved destination");
    return {key,salt,state};
  } catch { throw Error("Could not unlock saved destinations. Check your passphrase."); }
}
async function protection() {
  const current=(await chrome.storage.local.get("pfVault")).pfVault;
  const pass=$("password").value;
  if (current) {
    if (editKey && editSalt && tag(editSalt)===tag(current.salt)) return {key:editKey,salt:editSalt};
    if (!pass) throw Error("Enter your local passphrase to update saved destinations.");
    return decryptVault(pass,current);
  }
  if (pass && pass.length<12) throw Error("Use at least 12 characters, or leave the passphrase blank.");
  if (!pass) return {};
  const salt=bytes(16);
  return {key:await derive(pass,salt),salt};
}
async function persist(next,key,salt) {
  if (key) {
    const iv=bytes(12);
    const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(next)));
    await chrome.storage.local.set({pfVault:{iv:[...iv],salt:[...salt],data:[...new Uint8Array(data)]}});
    editKey=key; editSalt=salt;
  }
  return PFProfiles.write(next);
}
function bind(id,task) {
  $(id).onclick=async()=>{
    if(busy)return;
    busy=true; $(id).disabled=true; $("status").textContent="";
    try { const message=await task(); if(message) $("status").textContent=message; }
    catch(e){ $("status").textContent=e.message; }
    finally{ busy=false; $(id).disabled=false; updateDiscoveryButtons(); }
  };
}
function resetDiscovery(){
  discoveryGeneration++; found=null; $("discovery").hidden=true; $("discoverResults").replaceChildren();
  updateDiscoveryButtons();
}
function updateDiscoveryButtons(){
  const row=found?.items?.[Number($("discoverResults").value)];
  $("saveDiscovered").disabled=busy||!row?.sourceId||$("discoverResults").value==="";
  $("saveCategory").disabled=busy||!row?.directName||$("discoverResults").value==="";
}
async function render(){
  registry=await PFProfiles.read();
  stored=(await chrome.storage.local.get("pfVault")).pfVault;
  const active=PFProfiles.find(registry), locked=!active&&!!stored;
  $("unlock").hidden=!locked;
  $("setup").hidden=locked || (!!active&&!adding);
  $("connected").hidden=!active;
  $("lock").hidden=!stored;
  $("cancelAdd").hidden=!active;
  $("heading").textContent=active?"Saved Notion destinations":stored?"Unlock your destinations":"Connect your Notion workspace";
  $("intro").textContent=active
    ? (stored?"Saved encrypted on this device. Pick a destination here or in the Pinterest picker.":"Available for this browser session only. Pick a destination here or in Pinterest.")
    : "Downloads work without a Notion connection.";
  $("secretHint").textContent=active?"Leave blank to reuse the active destination's integration secret.":"Paste the internal Notion connection secret here only.";
  $("passHint").textContent=stored?"Use your existing local passphrase when prompted to change saved destinations.":"Leave blank for this session only, or create a private passphrase (12+ characters) to save destinations encrypted on this device.";
  $("destination").textContent=active?"Active: "+active.name:"";
  $("saved").replaceChildren(...PFProfiles.summary(registry).destinations.map(p=>new Option(p.label+" · "+(p.mode==="direct"?"Direct page":p.media||"Pins database"),p.id)));
  $("saved").value=registry.active;
  $("mode").onchange();
}
async function permission(){
  if (!(await chrome.permissions.request({origins:[origin]}))) throw Error("Allow api.notion.com to enable sync.");
}
function token() {
  const value=$("secret").value.trim() || PFProfiles.find(registry)?.token;
  if(!value) throw Error("Enter your Notion integration secret.");
  return value;
}
$("mode").onchange=()=>{
  const mode=$("mode").value;
  $("targetLabel").textContent=mode==="existing"?"Database link or data source ID":mode==="new"?"Parent page link":"Notion page link";
  $("hint").textContent=mode==="existing"?"Use the actual Pins database source, not a view link.":mode==="new"?"Creates a compatible Pins database inside the shared page.":"Paste an editable Notion page link. Pinfolio creates missing category headings.";
  $("connect").textContent=mode==="existing"?"Add database":mode==="new"?"Create database & add":"Add page";
  $("discover").hidden=mode!=="direct";
};
for(const id of ["target","secret"]) $(id).oninput=resetDiscovery;
$("mode").addEventListener("change",resetDiscovery);
$("discoverResults").onchange=updateDiscoveryButtons;
$("saved").onchange=async()=>{
  try{ await PFProfiles.choose($("saved").value); await render(); }
  catch(e){$("status").textContent=e.message;}
};
bind("addDestination",async()=>{adding=true;await render();$("target").focus();});
bind("cancelAdd",async()=>{adding=false;$("secret").value="";$("password").value="";resetDiscovery();await render();});
async function addConnected(build) {
  await permission();
  const {key,salt}=await protection();
  const config=await build();
  const current=await PFProfiles.read();
  const next=PFProfiles.insert(current,config,$("profileLabel").value);
  await persist(next,key,salt);
  $("target").value="";$("secret").value="";$("password").value="";$("profileLabel").value="";
  resetDiscovery();adding=false;await render();
  return "Destination added. Choose it in the Pinterest picker before syncing.";
}
bind("connect",()=>addConnected(()=>NS.connect(token(),$("target").value,$("mode").value)));
bind("discover",async()=>{
  const generation=++discoveryGeneration, link=$("target").value.trim(), secret=token();
  await permission();
  $("status").textContent="Looking for inline databases and gallery tabs on this page…";
  const result=await NS.discover(secret,link);
  if(generation!==discoveryGeneration)return "";
  found={...result,link};
  const options=found.items.map((i,index)=>new Option(
    (i.kind==="gallery"?"Gallery · "+i.name+" · "+i.databaseName:"Database · "+i.name)+
    (i.reason?"  —  "+i.reason:"  —  Compatible schema"),String(index)));
  $("discoverResults").replaceChildren(new Option("Select a discovered database or gallery",""),...options);
  $("discovery").hidden=false;
  return result.items.length+" destination options from "+result.pageName+"."+
    (result.truncated?" Showing up to 30.":"")+
    (result.partial?" Some tabs were unavailable from this integration.":"")+
    (!result.items.length?" You can still add the page directly.":"");
});
function selectedDiscovery() {
  if(!found || found.link!==$("target").value.trim() || $("discoverResults").value==="") throw Error("Discover and select a destination first.");
  return found.items[Number($("discoverResults").value)];
}
bind("saveDiscovered",()=>addConnected(async()=>{
  const item=selectedDiscovery();
  if(!item?.sourceId) throw Error("This gallery does not have a writable Pins source with a supported filter.");
  const config=await NS.connect(token(),item.sourceId,"existing");
  if(!item.viewId)return {...config,name:item.name};
  const view={...config,name:item.name+" · "+item.databaseName,viewId:item.viewId,viewBoard:item.board,viewMedia:item.media};
  await NS.validateView(view);
  return view;
}));
bind("saveCategory",()=>addConnected(async()=>{
  const item=selectedDiscovery();
  if(!item?.directName) throw Error("Choose a named gallery tab first.");
  const config=await NS.connect(token(),found.link,"direct");
  return {...config,boardHint:item.directName,name:item.directName+" · "+config.name};
}));
bind("open",async()=>{
  await permission();
  const {key,salt,state}=await decryptVault($("key").value,stored);
  // Preserve the existing encrypted profile until an explicit save migrates it.
  editKey=key;editSalt=salt;
  await PFProfiles.write(state);
  $("key").value="";await render();return "Destinations unlocked.";
});
async function clear(forget){
  if(forget&&!confirm("Forget all saved Notion destinations on this device? Your Notion pages stay intact."))return "";
  await chrome.storage.session.remove([PFProfiles.key,"notion","backupStatus"]);
  editKey=null;editSalt=null;adding=false;
  $("password").value="";$("secret").value="";
  resetDiscovery();
  if(forget){
    await chrome.storage.local.remove("pfVault");
    await chrome.permissions.remove({origins:[origin]});
  }
  await render();
  return forget?"Saved destinations forgotten.":"Destinations locked.";
}
for(const id of ["disconnect","forget","lock"]) bind(id,()=>clear(id!=="lock"));
render();
