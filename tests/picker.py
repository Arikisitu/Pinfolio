"""Offline Chromium picker and queue tests. Extension messaging and file writes are simulated."""
from playwright.sync_api import sync_playwright
from io import BytesIO, StringIO
from zipfile import ZipFile
from PIL import Image
from pathlib import Path
import csv, base64, json, subprocess, tempfile
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    tmp=Path(tmp)
    for i in range(10,101,10):
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i',f'color=c=0x{i:02x}1023:s=320x180:d=0.2','-c:v','libx264',str(tmp/f'{i}.mp4')],check=True)
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':1420,'height':900})
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        name=r.request.url.split('/')[-1]
        if 'i.pinimg.com' in r.request.url:
            data=BytesIO()
            Image.new('RGB',(96,132),(int(name.split('.')[0])*2,15,66)).save(data,'JPEG')
            r.fulfill(body=data.getvalue(),content_type='image/jpeg',headers={'Access-Control-Allow-Origin':'*'})
        elif 'v.pinimg.com' in r.request.url:
            r.fulfill(path=tmp/name,headers={'Access-Control-Allow-Origin':'*'})
        else:
            r.fulfill(body="""<style>main{display:grid;grid-template-columns:repeat(8,1fr);gap:12px}img{width:100%}</style>
            <div data-test-id="search-box-container"></div><header data-test-id="board-header"><h1>Night sky</h1>102 Pins<button data-test-id="board-share-button">Share</button></header>
            <main></main><script>
            let n=0;function more(){for(let j=0;j<26&&n<102;j++){
              const a=document.createElement('a');a.href='/pin/'+(++n)+'/';a.dataset.testId='pin';
              a.innerHTML='<img alt="=untrusted, caption" src="https://i.pinimg.com/originals/'+n+'.jpg">'+(n%10?'':'<video preload="none" hidden src="https://v.pinimg.com/'+n+'.mp4"></video>')
              document.querySelector('main').append(a)
            }}
            more();window.addEventListener("scroll",()=>{if(scrollY+innerHeight>document.documentElement.scrollHeight-100)more()})
            </script>""",content_type='text/html')
    page.route('https://**/*',route)
    page.goto('https://in.pinterest.com/test/night-sky/')
    page.evaluate("""()=>{
      const attach=Element.prototype.attachShadow
      Element.prototype.attachShadow=function(){return attach.call(this,{mode:'open'})}
      window.listeners=[];window.saved=[];window.results=[];window.cancelSave=false
      chrome.storage={local:{get:async()=>({}),set:()=>{}}}
      chrome.runtime={id:'test',onMessage:{addListener:f=>listeners.push(f)},sendMessage:async m=>{
        if(m.notion==='sync'){
          window.notionPayload=m
          listeners.forEach(f=>f({jobId:m.jobId,done:true,status:'Mock sync complete'},{},()=>{}))
          return true
        }
        if(m.lookup){await new Promise(r=>setTimeout(r,100));return m.gallery?[]:[{url:'https://v.pinimg.com/'+m.lookup+'.mp4'}]}
        if(m.filename){
          if(cancelSave)return {error:"USER_CANCELED"}
          const blob=await (await fetch(m.url)).blob()
          const data=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob)})
          saved.push([m.filename,data]);return true
        }
        if(m.done)results.push(m)
        if(m.job||m.command){m.engine=true;m.tab=1}
        listeners.forEach(f=>f(m,{},()=>{}))
      }}
    }""")
    for script in ['vendor/index.js','vendor/jspdf.umd.min.js','detect.js','engine.js','panel.js']:
        page.add_script_tag(path=root/script)
    def finish():
        page.wait_for_function('results.length>0')
        result=page.evaluate('results.shift()')
        assert not result.get('errors'),result
        return result
    def saved():
        return {k:base64.b64decode(v.split(',')[1]) for k,v in page.evaluate('saved.splice(0)')}
    page.locator('[data-pf-action=board] button').last.click()
    page.wait_for_function("document.querySelector('#pinfolio-root').shadowRoot.querySelector('#load').textContent.startsWith('102 pins')")
    assert page.evaluate("scrollY")==0
    assert page.locator('nav button').all_inner_texts()==['All (102)','Photos (92)','Videos (10)']
    page.locator('nav button').last.click()
    assert page.locator('.tile').count()==10
    page.locator('#none').click()
    assert page.locator('#zip').is_disabled()
    page.locator('#all').click()
    page.locator('.tile').first.click()
    assert page.locator('#total').inner_text()=='9 / 10 pins selected'
    page.locator('#notion').click()
    payload=page.evaluate('window.notionPayload')
    assert len(payload['pins'])==9 and payload['board']=='Night sky'
    assert all(x['video'] and 'token' not in x for x in payload['pins'])
    page.locator('#dismiss').click()
    page.locator('.tile').first.hover()
    page.locator('.tools [title=Preview]').first.click()
    assert page.locator('#lightbox').is_visible()
    page.keyboard.press('Escape')
    page.locator('#include').check()
    page.locator('#zip').click()
    page.locator('#pause').click()
    page.wait_for_function("document.querySelector('#pinfolio-root').shadowRoot.querySelector('#pause').textContent==='Resume'")
    page.wait_for_timeout(350)
    assert not saved()
    page.locator('#pause').click()
    print(finish())
    with ZipFile(BytesIO(saved()['Pinfolio/Night sky/Night sky.zip'])) as z:
        assert z.testzip() is None
        rows=json.loads(z.read('Night sky/pins.json'))['pins']
        assert len(rows)==9 and all(x['video'] for x in rows)
        data=list(csv.reader(StringIO(z.read('Night sky/pins.csv').decode('utf-8-sig'))))
        assert len(data)==10 and data[1][2].startswith("'=")
        assert len([x for x in z.namelist() if x.endswith('.mp4')])==9
        for row in rows:
            name=row['id']+'.mp4'
            assert z.read('Night sky/'+name)==(tmp/name).read_bytes()
    page.locator('#dismiss').click()
    page.locator('#none').click()
    page.locator('.tile').first.click()
    page.locator('#pdf').click()
    print(finish())
    report=saved()
    assert report["Pinfolio/Night sky/Night sky.pdf"].startswith(b"%PDF")
    assert b"/Subtype /Image" in report["Pinfolio/Night sky/Night sky.pdf"]
    assert "Pinfolio/Night sky/pins.csv" in report
    page.locator('#dismiss').click()
    page.locator('nav button').nth(1).click()
    page.locator('#zip').click()
    page.locator('#cancel').click()
    assert finish()['cancelled'] and not saved()
    page.locator('#dismiss').click()
    page.locator('#include').uncheck()
    page.locator('#none').click()
    page.locator('.tile').first.click()
    page.evaluate('window.cancelSave=true')
    page.locator('#save').click()
    assert finish()['cancelled']
    assert page.locator('#errors').inner_text()==''
    page.locator('#dismiss').click()
    page.mouse.click(5,5)
    assert not page.locator('aside').is_visible()
    page.evaluate('window.cancelSave=false')
    page.locator('[data-pf-action=board] button').nth(1).click()
    assert page.locator('#total').inner_text()=='102 / 102 pins selected'
    page.locator('#cancel').click()
    assert finish()['cancelled']
    assert not errors, errors
    print('102 pins loaded, controls, metadata, pause/resume, ZIP, cancel, browser cancellation passed')
    browser.close()
