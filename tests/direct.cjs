/* Offline integration tests: run the production NS.connect() and NS.sync()
 * through a fake Notion blocks endpoint. No credentials or network access. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = "0123456789abcdef0123456789abcdef";
const text = content => [{type:"text", text:{content}}];
const heading = (id, title, is_toggleable=false) => ({id,type:"heading_3",heading_3:{rich_text:text(title),is_toggleable}});
const toggle = (id, title) => ({id,type:"toggle",toggle:{rich_text:text(title)}});
const image = n => ({id:String(n),cover:"https://i.pinimg.com/originals/00/00/00/"+n.toString(16).padStart(32,"0")+".jpg"});
const video = n => ({id:String(n),video:true});
const kind = blocks => blocks.map(b=>b.type);
const name = b => b[b.type]?.rich_text?.[0]?.text?.content;

function fixture(initial = new Map([[root, []]]), options = {}) {
  let id = 0, ticks = 0, uploads = 0;
  const calls = [], progress = [], vault = {};
  const now = class extends Date { static now() {return (ticks += 1000);} };
  async function fetch(url, req) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, "https://api.notion.com");
    assert.equal(req.headers["Notion-Version"],"2025-09-03");
    const body = req.body ? JSON.parse(req.body) : undefined;
    calls.push({path:parsed.pathname,method:req.method,body});
    const reply = (v, status=200) => new Response(JSON.stringify(v), {status});
    if (parsed.pathname === "/v1/pages/"+root) return reply({id:root,object:"page"});
    const match = parsed.pathname.match(/^\/v1\/blocks\/([^/]+)\/children$/);
    assert.ok(match, "direct mode only touches the connected page's block endpoints");
    const key = match[1];
    assert.ok(initial.has(key), "no browsing child pages or databases");
    const siblings = initial.get(key);
    if (req.method === "GET") {
      const cursor = Number(parsed.searchParams.get("start_cursor") || 0);
      const max = options.pageSize || 100;
      return reply({results:siblings.slice(cursor,cursor+max),has_more:cursor+max<siblings.length,next_cursor:String(cursor+max)});
    }
    assert.equal(req.method,"PATCH");
    if (options.forbidWrite) return reply({message:"Forbidden"},403);
    let at = siblings.length;
    if (body.after) {
      const i = siblings.findIndex(b=>b.id===body.after);
      assert.notEqual(i,-1,"anchor must be an existing child of the same parent");
      at = i + 1;
    }
    const results = body.children.map(b=>{
      const block = JSON.parse(JSON.stringify({...b,id:"generated-"+(++id)}));
      if (block.type === "toggle") initial.set(block.id,[]);
      if (block.type === "video") block.video = {type:"file",file:{url:"https://www.notion.so/notion-hosted-mp4"}};
      return block;
    });
    siblings.splice(at,0,...results);
    return reply({results});
  }
  const vmc = vm.createContext({fetch,URL,AbortSignal,Date:now,setTimeout,chrome:{storage:{local:{
    get: async k=>structuredClone({[k]:vault[k]}),
    set: async changes=>Object.assign(vault,structuredClone(changes)),
  }}}});
  const api = vm.runInContext(readFileSync(path.join(__dirname,"../notion.js"),"utf8")+"\nNS",vmc);
  const setup = () => api.connect("test-token", "https://www.notion.so/Any-Page-"+root, "direct");
  const sync = async (pins, board="Wallpapers") => api.sync(await setup(),[{board,pins}],
     s=>progress.push({...s}),async()=>{},async()=>{uploads++; return "mock-upload-"+uploads;});
  return {sync,calls,progress,initial,uploads:()=>uploads};
}

(async()=>{
  const blank=fixture();
  const items=Array.from({length:14},(_,i)=>image(i+1));
  let result=await blank.sync(items);
  assert.equal(result.added,14);
  assert.equal(result.errors.length,0);
  assert.equal(blank.progress.length,14);
  assert.equal(name(blank.initial.get(root)[0]),"Wallpapers");
  assert.deepEqual(kind(blank.initial.get(root)),["heading_3",...Array(14).fill("image")]);
  assert.equal(blank.initial.get(root)[0].heading_3.is_toggleable,false);
  assert.equal(blank.calls.find(c=>c.method==="PATCH").body.children.length,2);
  result=await blank.sync([image(1),{...image(2),id:"30",cover:image(2).cover.replace("/originals/","/736x/")}]);
  assert.equal(result.skipped,2);
  assert.equal(blank.initial.get(root).length,15);

  const mixed=fixture(new Map([[root,[
    {id:"copy",type:"paragraph"}, heading("wall","◌ Wallpapers"),
    {id:"cover",type:"image",image:{external:{url:image(9).cover}}},
    {id:"linked",type:"child_database"}, heading("other","Photos"),
    {id:"other-image",type:"image",image:{external:{url:image(8).cover}}}
  ]]]),{pageSize:2});
  result=await mixed.sync([image(9),image(8),video(55)]);
  assert.equal(result.added,2);
  assert.equal(result.skipped,1);
  assert.equal(result.errors.length,0);
  const list=mixed.initial.get(root);
  assert.deepEqual(list.map(b=>b.id),["copy","wall","cover","generated-1","linked","other","other-image","generated-2","generated-3"]);
  assert.equal(name(list[7]),"Video Pinterest");
  assert.equal(list[8].type,"video");
  assert.equal(mixed.uploads(),1);
  result=await mixed.sync([video(55)],"Unrelated Board");
  assert.equal(result.skipped,1);
  assert.equal(mixed.uploads(),1);
  assert.ok(!mixed.calls.some(c=>c.path.includes("database") || c.path.includes("/linked")));
  assert.equal(mixed.calls.find(c=>c.method==="PATCH").body.after,"cover");

  const column=fixture(new Map([[root,[{id:"columns",type:"column_list"}]],
    ["columns",[{id:"col",type:"column"}]], ["col",[heading("travel","旅の写真"),{id:"keep",type:"paragraph"}]]]));
  result=await column.sync([image(71)],"旅の写真");
  assert.equal(result.added,1);
  assert.deepEqual(column.initial.get("col").map(b=>b.id),["travel","generated-1","keep"]);
  assert.equal(column.calls.find(c=>c.method==="PATCH").path,"/v1/blocks/col/children");

  const legacyItems=Array.from({length:12},(_,i)=>({id:"old"+i,type:"image",image:{external:{url:image(i+1).cover}}}));
  const legacy=fixture(new Map([[root,[toggle("cat","Wallpapers")]],["cat",legacyItems]]));
  result=await legacy.sync([image(7),image(78),image(79)]);
  assert.equal(result.skipped,1);
  assert.equal(result.added,2);
  assert.equal(name(legacyItems[12]),"Read more");
  assert.deepEqual(kind(legacy.initial.get(legacyItems[12].id)),["image","image"]);
  assert.equal((await legacy.sync([image(78)])).skipped,1);

  const bad=fixture();
  result=await bad.sync([{id:"1",cover:"https://example.test/private.jpg"}],"Nothing should be created");
  assert.equal(result.errors.length,1);
  assert.equal(bad.initial.get(root).length,0);
  assert.ok(!bad.calls.some(c=>c.method==="PATCH"));

  const duplicate=fixture(new Map([[root,[heading("one","Wallpapers"),heading("two","Wallpapers")]]]));
  result=await duplicate.sync([image(79)]);
  assert.equal(result.errors.length,1);
  assert.match(result.errors[0].message,/unique heading/);
  assert.ok(!duplicate.calls.some(c=>c.method==="PATCH"));

  const denied=fixture(undefined,{forbidWrite:true});
  result=await denied.sync([image(99)]);
  assert.equal(result.errors.length,1);
  assert.equal(result.added,0);
  assert.equal(denied.initial.get(root).length,0);

  console.log("Pinfolio direct: blank page, native placement, 14 images, photos/videos, repeat sync, columns, legacy pagination, and safe errors passed.");
})().catch(err=>{console.error(err); process.exitCode=1;});
