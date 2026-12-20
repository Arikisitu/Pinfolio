"""Offline integration tests with an isolated browser, mock Notion and fake extension APIs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
source='0'*32
api='https://api.notion.com/v1/'
writes=[]
permissions=[]
errors=[]
calls=[]
def respond(r,body,status=200):
    r.fulfill(status=status,json=body,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization,Notion-Version,Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'})
def route(r):
    req=r.request
    url=req.url
    if url.startswith('https://extension.test/'):
        f=root/url.split('/')[-1]
        if f.is_file():r.fulfill(path=f)
        else:r.abort()
        return
    if req.method=='OPTIONS':
        respond(r,{})
        return
    if not url.startswith(api):
        errors.append('Unexpected host '+url);r.abort();return
    assert req.headers['authorization']=='Bearer mock-only'
    assert req.headers['notion-version']=='2025-09-03'
    path=url[len(api):]
    calls.append(path)
    if path=='databases':
        assert req.post_data_json['initial_data_source']['properties']['Board']=={'select':{'options':[]}}
        respond(r,{'data_sources':[{'id':source}]})
    elif path=='data_sources/'+source:
        schema={'Name':'title','Pin ID':'rich_text','Board':'select','Pinterest Link':'url','Image URL':'url','Saved':'date','Board ID':'rich_text','RSS Board':'rich_text','Pinterest Widget':'url','Post link added':'url'}
        respond(r,{'id':source,'title':[{'plain_text':'Pins'}],'properties':{k:{'type':v} for k,v in schema.items()}})
    elif path.endswith('/query'):
        if req.post_data_json.get('start_cursor'):
            p={'Board':{'select':{'name':'Garden'}},'Pin ID':{'rich_text':[{'plain_text':'10'}]},'Board ID':{'rich_text':[{'plain_text':'900'}]},'Image URL':{'url':'https://i.pinimg.com/236x/'+'a'*32+'.jpg'}}
            respond(r,{'results':[{'properties':p}]+writes,'has_more':False})
        else:respond(r,{'results':[],'has_more':True,'next_cursor':'next'})
    elif path=='pages':
        assert req.method=='POST'
        writes.append(req.post_data_json)
        respond(r,{'id':'created'})
    else:
        errors.append(path);r.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=b.new_page(viewport={'width':1080,'height':1020})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',route)
    page.add_init_script('''window.store={};window.listeners=[];window.signals=[];
      const area=key=>({get:async k=>({[k]:store[key+k]}),set:async obj=>{for(const k in obj)store[key+k]=obj[k]},remove:async ks=>{for(const k of [ks].flat())delete store[key+k]}})
      chrome.permissions={request:async()=>true,remove:async()=>true}
      chrome.storage={local:area('local'),session:area('session'),onChanged:{addListener(){}}}
      chrome.alarms={create:async(n,v)=>window.period=v.periodInMinutes,clear:async()=>window.period=null,onAlarm:{addListener(){}}}
      window.send=async(tab,m)=>signals.push(m)
      chrome.runtime={getURL:x=>'https://extension.test/'+x,onStartup:{addListener(){}},onMessage:{addListener:f=>listeners.push(f)},sendMessage:m=>new Promise(resolve=>{
       for(const f of listeners)if(f(m,{url:location.href},resolve))return
       resolve()
      })};
      ''')
    page.goto('https://extension.test/setup.html')
    page.add_script_tag(path=root/'sync-worker.js')
    page.add_script_tag(path=root/'rss.js')
    page.screenshot(path='/tmp/pf-setup.png',full_page=True)
    page.fill('#target','https://www.notion.so/Test-'+source+'?v=someview')
    page.fill('#secret','mock-only')
    page.fill('#password','test passphrase 123')
    page.click('#connect')
    page.wait_for_selector('#connected')
    assert page.evaluate("!JSON.stringify(store.localpfVault).includes('mock-only')")
    page.fill('#feeds','https://www.pinterest.com/owner/garden/ | Garden')
    page.click('#save')
    page.wait_for_function('window.period===15')
    page.click('#lock')
    page.wait_for_selector('#unlock')
    assert page.evaluate("!store.sessionnotion && !window.period")
    page.fill('#key','test passphrase 123')
    page.click('#open')
    page.wait_for_selector('#connected')
    assert page.evaluate("store.sessionnotion.token==='mock-only' && period===15")
    page.evaluate("""async()=>{await NS.connect('mock-only','00000000000000000000000000000000','existing')}""")
    page.evaluate("""async()=>{
      const pins=[{id:"10"},{id:"11",cover:'https://i.pinimg.com/originals/'+'a'.repeat(32)+'.jpg'},{id:"12",video:true,cover:"https://i.pinimg.com/736x/cover.jpg",description:"Photo essay"},{id:"12"}]
      await pushPins({board:"garden",pins,jobId:"a"},7)
      await pushPins({board:"garden",pins,jobId:"b"},7)
    }""")
    assert len(writes)==1
    assert writes[0]['properties']['Board ID']['rich_text'][0]['text']['content']=='900'
    assert writes[0]['cover']['external']['url'].endswith('/cover.jpg')
    assert '1 added · 3 skipped' in page.evaluate("signals.filter(s=>s.done)[0].status")
    assert '0 added · 4 skipped' in page.evaluate("signals.at(-1).status")
    assert all('mock-only' not in json.dumps(x) for x in writes)
    result=page.evaluate("""()=>{
      const xml='<rss><channel><link>https://www.pinterest.com/owner/garden/</link><item><link>https://www.pinterest.com/pin/123/</link><description><![CDATA[<img src="https://i.pinimg.com/236x/cover.jpg"> Flow]]></description></item></channel></rss>'
      return [parseBoardFeed(xml,'/owner/garden'),parseBoardFeed(xml,'/owner/other')]
    }""")
    assert result[0]['pins'][0]['id']=='123' and result[1] is None
    assert page.evaluate("""()=>parseBoardFeed('<rss><channel><link>https://www.pinterest.com/user/board/</link><item><link>https://in.pinterest.com/pin/e1_0123456789abcdefghij/</link></item></channel></rss>','/user/board').pins[0].id""")=='e1_0123456789abcdefghij'
    auto=page.evaluate("""async()=>{
      window.ensureEngine=async()=>{}
      const fetcher=fetch
      window.fetch=async (u,o)=>{if(u==="https://www.pinterest.com/owner/garden.rss"&&o.credentials==="omit")return new Response('<rss><channel><link>https://www.pinterest.com/owner/garden/</link><item><link>https://in.pinterest.com/pin/e1_0123456789abcdefghij/</link></item></channel></rss>')
      return fetcher(u,o)}
      return [await backup(),await backup()]
    }""")
    assert '1 added' in auto[0] and '1 skipped' in auto[1],auto
    assert not any(x['type']=='embed' for x in writes[-1]['children'])
    page.on("dialog",lambda d:d.accept())
    page.click('#disconnect')
    page.wait_for_selector('#setup')
    assert page.evaluate('!store.sessionnotion && !store.localpfVault && !window.period')
    assert not errors,errors
    print('Connection, encrypted storage, 15-minute alarm, board isolation, pagination, creation, deduplication and disconnect passed.')
    b.close()
