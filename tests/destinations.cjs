/* Offline: production Notion discovery, registry, settings vault and sync worker. */
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {webcrypto} = require("node:crypto");
const path=require("node:path"),vm=require("node:vm");
const src=n=>readFileSync(path.join(__dirname,"..",n),"utf8");
const uuid=n=>n.toString(16).padStart(32,"0"), num=s=>parseInt(s.replaceAll("-","").slice(-8),16);
const root=uuid(1), other=uuid(2), pins=uuid(20), nav=uuid(21), gallery=uuid(31);
const photo=n=>({id:String(n),cover:"https://i.pinimg.com/originals/a/b/c/"+n.toString(16).padStart(32,"0")+".jpg"});
const video=n=>({id:String(n),video:true});
const props = {
 Name:{type:"title"}, "Pin ID":{type:"rich_text"}, Board:{type:"select",id:"board%253A",select:{options:[{name:"Travel"}]}},
 "Pinterest Link":{type:"url"}, "Image URL":{type:"url"}, Type:{type:"select",select:{options:[{name:"Image"},{name:"Video"}]}}
};
function make(){
 const mem={}, saved={}, reports=[], calls=[], dbRows=[], listeners=[];
 const block=(type,id)=>({type,id:uuid(id),[type]:type==="child_database"?{title:id===10?"Board gallery":"Photos DB"}:{}});
 const paths=new Map([
 [1,[block("column_list",3),block("child_page",8)]],[2,[]],[3,[block("column",4)]],
 [4,[block("child_database",10),block("child_database",11),block("child_database",12)]],
 ]);
 const viewRows={
 [uuid(30)]:{name:"Inspiration Nav",type:"gallery",parent:{database_id:uuid(10)},data_source_id:nav,filter:{property:"Name",title:{equals:"Travel"}}},
 [gallery]:{name:"Travel Photos",type:"gallery",parent:{database_id:uuid(11)},data_source_id:pins,filter:{and:[{property:"board%3A",select:{equals:"Travel"}},{property:"Type",select:{equals:"Image"}}]}},
 [uuid(32)]:{name:"Complex Filter",type:"gallery",parent:{database_id:uuid(11)},data_source_id:pins,filter:{or:[{property:"Board",select:{equals:"Travel"}},{property:"Type",select:{equals:"Image"}}]}},
 };
 let tick=0, serial=200, uploadCount=0, waitPatch=null, didPatch=null, maxList=false;
 const storage=which=>({
  get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,structuredClone(which[k])])),
  set:async o=>Object.assign(which,structuredClone(o)),
  remove:async keys=>(Array.isArray(keys)?keys:[keys]).forEach(k=>delete which[k]),
 });
 const chrome={
  storage:{session:storage(mem),local:storage(saved)},
  permissions:{request:async()=>true,remove:async()=>true},
  alarms:{clear:async()=>true},
  runtime:{onStartup:{addListener:()=>{}},onInstalled:{addListener:()=>{}},onMessage:{addListener:f=>listeners.push(f)},
   getManifest:()=>({content_scripts:[{matches:["https://*.pinterest.com/*"]}]}),
   openOptionsPage:async()=>reports.push({settings:true}),
   sendMessage:async m=>m.notionUpload ? {id:"fake-upload-"+(++uploadCount)}:true},
 };
 const json=(o,status=200)=>new Response(JSON.stringify(o),{status});
 async function fetch(url,q){
  const u=new URL(url), key=u.pathname.split("/").at(-1), b=q.body?JSON.parse(q.body):null;
  assert.equal(u.origin,"https://api.notion.com");
  const wantsViews=u.pathname.includes("/views");
  assert.equal(q.headers["Notion-Version"],wantsViews?"2026-03-11":"2025-09-03");
  calls.push({path:u.pathname,search:u.search,method:q.method,body:b});
  if(u.pathname==="/v1/views"){
   assert.ok(u.searchParams.get("database_id")&&!u.searchParams.has("data_source_id"));
   const db=num(u.searchParams.get("database_id"));
   if(db===12)return json({message:"view not accessible"},403);
   const k=db===10?[uuid(30)]:[gallery,uuid(32)];
   const i=Number(u.searchParams.get("start_cursor")||0);
   const ids=maxList && db===10?Array.from({length:38},(_,j)=>uuid(500+j)):k;
   return json({results:ids.slice(i,i+1).map(id=>({object:"view",id})),has_more:i+1<ids.length,next_cursor:String(i+1)});
  }
  if(u.pathname.startsWith("/v1/views/")){
   const v=viewRows[key] || (maxList?{name:"View "+num(key),type:"gallery",parent:{database_id:uuid(10)},data_source_id:nav,filter:null}:null);
   return v?json({...v,id:key}):json({},404);
  }
  if(u.pathname.startsWith("/v1/databases/")){
   const db=num(key);
   if(db===12)return json({},404);
   const data_sources=[{id:db===10?nav:pins}];
   return json({id:key,is_inline:true,title:[{plain_text:db===10?"Board gallery":"Pins"}],data_sources});
  }
  if(u.pathname.startsWith("/v1/data_sources/") && key!=="query")
   return json({id:key,title:[{plain_text:"Pins"}],properties:key===pins?props:{Name:{type:"title"}}});
  if(u.pathname.endsWith("/query")) return json({results:dbRows,has_more:false});
  if(u.pathname==="/v1/pages" && q.method==="POST"){
   const row={id:uuid(++serial),properties:b.properties};
   dbRows.push(row);
   return json(row);
  }
  if(u.pathname.startsWith("/v1/pages/"))return json({id:key,object:"page",properties:{title:{type:"title",title:[{plain_text:num(key)===1?"Page One":"Page Two"}]}}});
  if(u.pathname.endsWith("/children")){
   const pid=num(u.pathname.split("/")[3]), arr=paths.get(pid);
   assert.ok(arr,"must not traverse separate child pages: "+pid);
   if(q.method==="GET")return json({results:arr,has_more:false});
   if (waitPatch) { const pending=waitPatch;waitPatch=null;didPatch();await pending; }
   const items=b.children.map(v=>({...v,id:uuid(++serial)}));
   const at=b.after?arr.findIndex(t=>t.id===b.after)+1:arr.length;
   arr.splice(at,0,...items);return json({results:items});
  }
  throw Error("Unexpected mock path "+u.pathname);
 }
 const ctx=vm.createContext({URL,Date:class extends Date{static now(){return tick+=1000;}},Response,AbortSignal,fetch,chrome,
  setTimeout,TextEncoder,TextDecoder,crypto:webcrypto,structuredClone,
  ensureEngine:async()=>{},send:async(tab,m)=>reports.push({tab,...m})});
 const ns=vm.runInContext(src("notion.js")+"\nNS",ctx);
 const registry=vm.runInContext(src("profiles.js")+"\nPFProfiles",ctx);
 vm.runInContext(src("sync-worker.js"),ctx);
 const pinterest={tab:{id:3},url:"https://www.pinterest.com/some-board/",frameId:0};
 const listener=listeners.at(-1);
 async function handle(m,s=pinterest){
  return new Promise(resolve=>{const a=listener(m,s,resolve); if(a!==true&&!["sync","settings"].includes(m.notion))resolve(undefined);});
 }
 const push=(m)=>vm.runInContext("pushPins",ctx)(m,3);
 return {ns,registry,ctx,mem,saved,reports,calls,paths,viewRows,handle,push,dbRows,
    uploadCount:()=>uploadCount,
    expand:()=>maxList=true,
    pausePatch(){
      let resume;waitPatch=new Promise(r=>resume=r);
      return {reached:new Promise(r=>didPatch=r),resume};
    }};
}
const plain=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 const f=make();
 const out=await f.ns.discover("offline-secret",root);
 assert.equal(out.pageName,"Page One");
 assert.equal(out.items.find(i=>i.name==="Inspiration Nav").sourceId,"");
 assert.equal(out.items.find(i=>i.name==="Inspiration Nav").directName,"Inspiration Nav");
 assert.equal(out.items.find(i=>i.name==="Travel Photos").sourceId,pins);
 assert.equal(out.items.find(i=>i.name==="Travel Photos").board,"Travel");
 assert.equal(out.items.find(i=>i.name==="Travel Photos").media,"Image");
 assert.equal(out.items.find(i=>i.name==="Complex Filter").sourceId,"");
 assert.equal(out.partial,true);
 assert.ok(!f.calls.some(c=>/blocks\/0{31}8\//.test(c.path)||c.method!=="GET"));
 const limited=make();limited.expand();
 const capped=await limited.ns.discover("offline-secret",root,100);
 assert.equal(capped.items.length,30);
 assert.equal(capped.truncated,true);
 assert.equal(limited.calls.filter(c=>c.path.startsWith("/v1/views/")).length,29);

 f.mem.notion={token:"offline-secret",id:root,mode:"direct",name:"Legacy"};
 let p=await f.registry.read();assert.equal(p.active,"legacy");assert.equal(f.registry.find(p).id,root);
 p=await f.registry.write(f.registry.insert(p,{token:"offline-second",id:other,mode:"direct",name:"Page Two"}));
 const second=p.active;
 p=await f.registry.write(f.registry.insert(p,{token:"offline-secret",id:pins,name:"Travel Photos",
     viewId:gallery,viewBoard:"Travel",viewMedia:"Image"}));
 const view=p.active;
 const publicResult=await f.handle({notion:"destinations"});
 assert.equal(publicResult.destinations.length,3);
 const serialized=JSON.stringify(publicResult);
 for(const str of ["offline-secret","offline-second",root,pins,gallery,"data_source","token","url"])assert.ok(!serialized.includes(str),"do not send account data to picker");
 assert.equal(await f.handle({notion:"destinations"},{url:"https://notpinterest.example/",tab:{id:2},frameId:0}),undefined);
 assert.equal((await f.handle({notion:"choose",destination:"made-up"})).error.includes("unlocked"),true);
 await f.handle({notion:"choose",destination:"legacy"});

 // Freeze the batch destination; changing choice during its first write does not move the rest.
 const gap=f.pausePatch();
 const sending=f.push({jobId:"freeze",destination:"legacy",board:"Landscapes",pins:[photo(71),photo(72)]});
 await gap.reached;
 await f.handle({notion:"choose",destination:second});
 gap.resume(); await sending;
 assert.deepEqual(f.paths.get(1).slice(-3).map(b=>b.type),["heading_3","image","image"]);
 assert.equal(f.paths.get(2).length,0);
 await f.push({jobId:"switch",destination:second,board:"Other",pins:[photo(93),video(94)]});
 assert.deepEqual(f.paths.get(2).map(b=>b.type),["heading_3","image","heading_3","video"]);
 assert.equal(f.paths.get(2)[2].heading_3.rich_text[0].text.content,"Video Pinterest");
 assert.equal(f.uploadCount(),1);
 await f.push({jobId:"repeat",destination:second,board:"Other",pins:[photo(93),video(94)]});
 assert.equal(f.paths.get(2).length,4);
 assert.equal(f.uploadCount(),1);

 // Exact gallery route, stale-filter rejection, and do not route mixed video to an image-only tab.
 await f.push({jobId:"gallery",destination:view,board:"Ignore picker board for fixed gallery",pins:[photo(51)]});
 assert.equal(f.dbRows.length,1);
 assert.equal(f.dbRows[0].properties.Board.select.name,"Travel");
 await f.push({jobId:"wrong-gallery-media",destination:view,board:"Travel",pins:[video(94)]});
 assert.equal(f.dbRows.length,1);assert.equal(f.uploadCount(),1);
 f.viewRows[gallery].filter={property:"Board",select:{equals:"Different"}};
 await f.push({jobId:"changed-gallery",destination:view,pins:[photo(52)]});
 assert.equal(f.dbRows.length,1);
 assert.match(f.reports.at(-1).status,/filter changed/);

 // Locking clears both session representations; outdated picker ID may not fall through.
 delete f.mem.notion;delete f.mem.notionProfiles;
 assert.deepEqual(plain(await f.handle({notion:"destinations"})),{active:"",destinations:[]});
 await f.push({jobId:"locked",destination:second,pins:[photo(105)]});
 assert.match(f.reports.at(-1).status,/not unlocked/);
 assert.equal(f.paths.get(2).length,4);

 // Exercise the actual settings-page unlock and save of a v1 vault using WebCrypto.
 const o=make(), nodes=new Map();
 class Field {
  constructor(){this.value="";this.hidden=false;this.disabled=false;this.textContent="";this.children=[];}
  replaceChildren(...values){this.children=values;}
  focus(){}
  addEventListener(){}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Field());return nodes.get(id);};
 Object.assign(o.ctx,{document:{getElementById:get},Option:class{constructor(text,value){this.textContent=text;this.value=value;}},confirm:()=>true});
 get("mode").value="direct";
 const pass="fixture passphrase (offline only)";
 const salt=new Uint8Array(16),iv=new Uint8Array(12),enc=new TextEncoder();
 const raw=await webcrypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveKey"]);
 const oldKey=await webcrypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:600000,salt},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
 const old=await webcrypto.subtle.encrypt({name:"AES-GCM",iv},oldKey,enc.encode(JSON.stringify({id:root,mode:"direct",name:"Private label",token:"offline-vault-secret"})));
 o.saved.pfVault={salt:[...salt],iv:[...iv],data:[...new Uint8Array(old)]};
 vm.runInContext(src("setup.js"),o.ctx);await new Promise(setImmediate);
 assert.equal(get("connected").hidden,true);
 get("key").value=pass;await get("open").onclick();
 assert.equal((await o.registry.read()).destinations.length,1);
 assert.deepEqual(o.saved.pfVault.iv,[...iv],"unlock does not overwrite prior vault");
 await get("addDestination").onclick();
 get("target").value=other;get("secret").value="offline-new-vault-secret";
 await get("connect").onclick();
 assert.equal((await o.registry.read()).destinations.length,2);
 assert.ok(!JSON.stringify(o.saved).includes("offline-new")&&!JSON.stringify(o.saved).includes("Private label"));
 const decrypted=await webcrypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(o.saved.pfVault.iv)},oldKey,new Uint8Array(o.saved.pfVault.data));
 assert.equal(JSON.parse(new TextDecoder().decode(decrypted)).destinations.length,2);
 console.log("Pinfolio destinations: page-local discovery, 30-entry cap, safe gallery routing, migration, vault, switching, dedup, and permissions passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
