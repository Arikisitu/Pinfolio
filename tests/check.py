from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,subprocess,zipfile,json,time,os
root=Path(__file__).resolve().parents[1]
tmp=Path(tempfile.mkdtemp())
def curl(url,file):
 subprocess.run(['curl','-fsSL',url,'-o',str(file)],check=True)
pid=os.environ['PINFOLIO_TEST_PIN']
assert pid.isdigit()
url=f'https://in.pinterest.com/pin/{pid}/'
curl(url,tmp/'pin.html')
with sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context(str(tmp/'profile'),executable_path='/usr/bin/chromium',headless=True,downloads_path=tmp)
 page=ctx.pages[0]
 ctx.on('weberror',lambda e:print('ERROR',e.error))
 page.on('console',lambda m: print(m.text[:150]) if m.type=='error' else None)
 def route(r):
  u=r.request.url
  if 'fixture.pinimg.com' in u:r.fulfill(path=tmp/u.split('/')[-1]);return
  if u==url:r.fulfill(content_type="text/html",body="<main><video></video></main>")
  elif 'pinimg.com' in u and '.mp4' in u:
   curl(u,tmp/'movie.mp4');r.fulfill(path=tmp/'movie.mp4',content_type='video/mp4')
  elif 'pinimg.com' in u:r.fulfill(path=root/('48.png' if 'two' in u else '128.png'),content_type='image/png')
  elif '/tester/' in u:r.fulfill(content_type='text/html',body='<h1>Garden</h1>'+''.join(f'<a href="/pin/{i}/"><img src="https://i.pinimg.com/originals/{n}.png"></a>' for i,n in enumerate(['one','two','three'],1)))
  else:r.abort()
 ctx.route('**/*',route)
 page.expose_function('capture',lambda name,data: (tmp/Path(name).name).write_bytes(bytes(data)))
 page.add_init_script("""window.listeners=[];window.results=[];window.api={runtime:{id:'test',onMessage:{addListener:f=>listeners.push(f)},sendMessage:async m=>{
 if(m.filename){await capture(m.filename,Array.from(new Uint8Array(await (await fetch(m.url)).arrayBuffer())));return true}
 if(m.job)m.engine=true;if(m.done)results.push(m)
 listeners.forEach(f=>f(m,{},()=>{}))}},storage:{local:{get:async()=>({}),set:()=>{}}}}
 window.chrome.runtime=api.runtime;window.chrome.storage=api.storage;
 const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(){return attach.call(this,{mode:'open'})}""")
 page.goto('https://www.pinterest.com/tester/garden/')
 for script in ['vendor/index.js','vendor/mux.min.js','vendor/jspdf.umd.min.js','detect.js','engine.js','panel.js']:
  page.add_script_tag(path=root/script)
 def toggle():page.evaluate('chrome.runtime.sendMessage({toggle:true})')
 def save(selector):
  page.locator(selector).click()
  page.wait_for_function('results.length>0',timeout=12000)
  result=page.evaluate('results.shift()');print(result);assert not result['errors']
 page.locator('a img').first.hover()
 save('#one')
 assert (tmp/'one.png').read_bytes()==(root/'128.png').read_bytes()
 toggle();page.screenshot(path='/tmp/view.png')
 save('#zip')
 with zipfile.ZipFile(tmp/'Garden.zip') as z:assert len(z.namelist())==2 and z.testzip()==None
 save('#pdf')
 assert (tmp/'Garden.pdf').read_bytes().startswith(b'%PDF')
 page.keyboard.press('Escape');assert not page.locator('aside').is_visible()
 page.evaluate("""history.pushState({},'', '/tester/garden/roses/'); document.querySelector('h1').textContent='Roses'""")
 toggle();save('#save')
 page.evaluate("""for(let i=4;i<=1000;i++){const a=document.querySelector('a').cloneNode(true);a.href='/pin/'+i+'/';document.body.append(a)}""")
 page.wait_for_function("document.querySelector('#pinfolio-root').shadowRoot.querySelector('small').textContent.startsWith('1000 pins')")
 print('1000 pins collected')
 page.evaluate("id=>window.testId=id",pid)
 sources=page.evaluate("html=>PFdetect(new DOMParser().parseFromString(html,'text/html'),window.testId)",(tmp/'pin.html').read_text())
 print(sources['sources'][:3])
 assert any('.mp4' in x['url'] for x in sources['sources'])
 page.evaluate("""s=>processJob({tab:1,job:'Save',pins:[{...s,id:window.testId,link:location.href}],board:'Example'})""",sources)
 print(page.evaluate('results'))
 movie=next(x for x in tmp.glob('*.mp4') if x.name!='movie.mp4')
 subprocess.run(['ffmpeg','-v','error','-i',str(movie),'-map','0:v','-map','0:a','-f','null','-'],check=True)
 print('AV decoded',tmp)
 subprocess.run(['ffmpeg','-v','error','-i',str(movie),'-c','copy','-f','hls','-hls_time','2',str(tmp/'test.m3u8')],check=True)
 page.evaluate("""async()=>capture('converted.mp4',Array.from(await hls('https://fixture.pinimg.com/test.m3u8')))""")
 subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(tmp/'converted.mp4'),'-map','0:v','-map','0:a','-f','null','-'],check=True)
 assert page.evaluate("""async()=>{try{await media({video:true,sources:[{url:'https://i.pinimg.com/fake.webm'}]});return false}catch(e){return e.message.includes('match')}}""")
 print('HLS decoded and false video rejected')
