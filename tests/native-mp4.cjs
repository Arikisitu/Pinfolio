const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const id = '12345678-1234-1234-1234-123456789012';
const file = p => fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const requests = [], schema = {id:'db', properties:Object.fromEntries(Object.entries({Name:'title','Pin ID':'rich_text',Board:'select','Pinterest Link':'url','Image URL':'url',Type:'select',Preview:'files'}).map(([k,type])=>[k,{type}]))};
const ctx = vm.createContext({URL, Date, setTimeout:fn=>fn(), AbortSignal, fetch:async(url,opt)=>{
 requests.push({url,body:opt.body&&JSON.parse(opt.body)});
 const json = url.endsWith('/query')?{results:[],has_more:false}:url.endsWith('/pages')?{id:'page'}:schema;
 return {ok:true,json:async()=>json};
}});
vm.runInContext(file('notion.js')+';globalThis.ns=NS;',ctx);
const pin={id:'123',video:true,cover:'https://i.pinimg.com/736x/a.jpg'};
(async()=>{
 let calls=0;
 const result=await ctx.ns.sync({id:'db',token:'mock'},[{board:'Test',pins:[pin,pin,{...pin,id:'456'}]}],()=>{},async()=>{},async(p)=>{calls++;if(p.id==='456')throw Error('Oversize');return id;});
 assert.equal(result.added,1);assert.equal(result.skipped,1);assert.equal(result.errors.length,1);assert.equal(calls,2);
 let page=requests.find(x=>x.url.endsWith('/pages')).body;
 assert.equal(page.children[0].type,'video');
 assert.equal(page.children[0].video.file_upload.id,id);
 assert.equal(page.properties.Type.select.name,'Video');
 assert.equal(page.properties.Preview.files[0].external.url,pin.cover);
 assert(!page.children.some(x=>x.type==='embed'));
 const uploadRequests=[];
 const off=vm.createContext({FormData,Blob,AbortSignal,AbortController,Number,Math, setTimeout, setInterval,clearInterval,chrome:{runtime:{onMessage:{addListener(){}}}},bestVideo:async(p,t,task,opts)=>{assert.equal(opts.maxBytes,5242880);assert(opts.mp4Only);return{data:new Uint8Array([1,2,3,4])}},fetch:async(url,opt)=>{
 uploadRequests.push({url,opt});const json=url.endsWith('/users/me')?{bot:{workspace_limits:{max_file_upload_size_in_bytes:5242880}}}:url.endsWith('/send')?{status:'uploaded'}:{id};return{ok:true,json:async()=>json};
 }});
 vm.runInContext(file('notion-upload.js')+';globalThis.upload=uploadNotionVideo;',off);
 const got=await off.upload({token:'mock',pin,tab:1},{abort:new AbortController(),check:async()=>{},report:async()=>{}});
 assert.equal(got,id);
 const req=uploadRequests.find(x=>x.url.endsWith('/send'));
 assert(req.opt.body instanceof FormData);
 assert.equal(req.opt.body.get('file').type,'video/mp4');
 assert.equal(req.opt.body.get('file').name,'pinterest-123.mp4');
 assert.equal(req.opt.body.get('file').size,4);
 assert.equal(req.opt.headers['Content-Type'],undefined);
 console.log('PASS: MP4 byte upload, native block, duplicate skip, failure without placeholder, video gallery type and preview');
})().catch(e=>{console.error(e);process.exitCode=1});
