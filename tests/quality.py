"""Offline Chromium test. Simulates a Pinterest board and the worker message relay."""
import tempfile, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    tmp=Path(folder)
    for name,size in [('preview','320x180'),('full','1920x1080')]:
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=c=red:s='+size+':d=0.4','-c:v','libx264',str(tmp/(name+'.mp4'))],check=True)
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
    page=browser.new_page(color_scheme='dark')
    def route(r):
        url=r.request.url
        if '/pin/123/' in url:
            r.fulfill(content_type='text/html',body="""<script type="application/json">{"pins":{"123":{"videos":{"video_list":{"v4":{"url":"https://v.pinimg.com/missing.mp4","width":3840},"v1":{"url":"https://v.pinimg.com/full.mp4","width":128}}}},"456":{"videos":{"url":"https://v.pinimg.com/unrelated.mp4"}}}}</script>""")
        elif url.endswith('/missing.mp4'):r.fulfill(status=404)
        elif url.endswith('.mp4'):r.fulfill(path=tmp/url.split('/')[-1],headers={'access-control-allow-origin':'*'})
        else:r.fulfill(content_type='text/html',body='<h1>Red lilies</h1><a href="/pin/123/"><video></video></a>')
    page.route('https://**/*',route)
    page.goto('https://www.pinterest.com/user/board/')
    page.evaluate("""()=>{
      window.callbacks=[]
      chrome.storage={local:{get:async()=>({})}}
      chrome.runtime={id:'test',onMessage:{addListener:f=>callbacks.push(f)},sendMessage:m=>new Promise(r=>callbacks.forEach(f=>f(m,{},r)))}
    }""")
    for f in ['detect.js','panel.js','engine.js']:page.add_script_tag(path=root/f)
    assert len(page.evaluate("chrome.runtime.sendMessage({lookup:'123'})"))==2
    for sources in [[],[{'url':'https://v.pinimg.com/preview.mp4','width':4096}]]:
        result=page.evaluate("""async sources=>(await media({id:'123',video:true,sources},1)).resolution""",sources)
        print(result)
        assert result=='1920 × 1080'
    page.evaluate("chrome.runtime.sendMessage({toggle:true})")
    page.screenshot(path='/tmp/dark.png')
    browser.close()
