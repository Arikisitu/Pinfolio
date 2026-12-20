"""Offline carousel, board, image MIME and renamed-file recovery tests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
from zipfile import ZipFile
import json, base64
root=Path(__file__).resolve().parents[1]
slides=[]
files={}
for i in range(8):
    src=f'https://i.pinimg.com/75x/{i}.jpg'
    slides.append({'blocks':[{'image':{'url':src,'width':75}}]})
    for size,w,h in [('75x',75,42),('originals',1920,1080)]:
        b=BytesIO()
        Image.new('RGB',(w,h),(20*i,100,50)).save(b,'JPEG')
        files[src.replace('75x',size)]=b.getvalue()
payload={'pins':{'123':{'storyPinData':{'pages':slides}},'456':{'storyPinData':{'pages':slides*2}}}}
strip='<main><div data-test-id="pin-closeup"><div data-test-id="carousel">'+''.join(f'<button><img src="https://i.pinimg.com/75x/{i}.jpg"></button>' for i in range(8))+'</div></div></main>'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
    page=browser.new_page()
    def route(r):
        if r.request.url in files:
            r.fulfill(body=files[r.request.url],content_type='image/jpeg',headers={'Access-Control-Allow-Origin':'*'})
        else:r.fulfill(body=strip,content_type='text/html')
    page.route('https://**/*',route)
    page.goto('https://www.pinterest.com/pin/123/')
    page.evaluate("""()=>{
      const attach=Element.prototype.attachShadow
      Element.prototype.attachShadow=function(){return attach.call(this,{mode:'open'})}
      window.listeners=[];window.saved=[];window.results=[]
      chrome.storage={local:{get:async()=>({})}}
      chrome.runtime={id:'test',onMessage:{addListener:f=>listeners.push(f)},sendMessage:async m=>{
        if(m.filename){
          const blob=await (await fetch(m.url)).blob()
          if(window.rename&&m.filename.endsWith('.jpg'))return {renamed:true}
          const data=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob)})
          saved.push([m.filename.split('/').pop(),data]);return true
        }
        if(m.done)results.push(m)
        if(m.job)m.engine=true
        listeners.forEach(f=>f(m,{},()=>{}))
      }}
    }""")
    for script in ['vendor/index.js','detect.js','engine.js','panel.js']:
        page.add_script_tag(path=root/script)
    assert page.evaluate("PFgallery(document).length")==8
    assert page.evaluate("""s=>PFdetect(new DOMParser().parseFromString('<script type="application/json">'+s+'</script>',"text/html"),'123').slides.length""",json.dumps(payload))==8
    page.evaluate('chrome.runtime.sendMessage({toggle:true})')
    assert page.locator('#save').inner_text()=='Download all 8 images'
    def save(selector):
        page.locator(selector).click()
        page.wait_for_function('results.length>0')
        result=page.evaluate('results.shift()')
        assert not result['errors'],result
        return {k:base64.b64decode(v.split(',')[1]) for k,v in page.evaluate('saved.splice(0)')}
    expected={f'123-{i+1:02}.jpg':files[f'https://i.pinimg.com/originals/{i}.jpg'] for i in range(8)}
    direct=save('#save')
    assert direct==expected
    assert all(Image.open(BytesIO(b)).size==(1920,1080) for b in direct.values())
    archive=save('#zip')
    with ZipFile(BytesIO(next(iter(archive.values())))) as z:
        assert {Path(n).name:z.read(n) for n in z.namelist()}==expected
    page.evaluate('window.rename=true')
    recovery=save('#save')
    assert len(recovery)==1
    with ZipFile(BytesIO(next(iter(recovery.values())))) as z:
        assert {n:z.read(n) for n in z.namelist()}==expected
    assert page.evaluate("""async()=>{const send=chrome.runtime.sendMessage
      chrome.runtime.sendMessage=m=>m.gallery?Promise.resolve(PFgallery(document)):send(m)
      const batch=await expand({id:'123',video:false},1)
      return batch.map(x=>x.slide)}""")==list(range(1,9))
    print('8 ordered Full HD JPEGs, ZIP and .txt recovery verified')
    browser.close()
