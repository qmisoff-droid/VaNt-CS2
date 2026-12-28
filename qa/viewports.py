from playwright.sync_api import sync_playwright
import os
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER'),args=['--no-sandbox'])
 p=b.new_page()
 import time
 for w,h in [(1280,720),(1366,768),(1920,1080),(2560,1440),(3440,1440)]:
  for factor in (1,1.25,1.5):
   p=b.new_page(viewport=dict(width=round(w/factor),height=round(h/factor)),device_scale_factor=factor)
   p.on('pageerror',lambda e: print(e))
   start=time.perf_counter()
   p.goto(Path("portable/VANT-Preview.html").resolve().as_uri())
   p.get_by_text('Пропустить').click()
   print(w,factor,round(1000*(time.perf_counter()-start)),flush=True)
   for i in range(10):
    p.locator('aside button').nth(i).evaluate('e=>e.click()')
    p.wait_for_timeout(55)
    d=p.evaluate("()=>{let m=document.querySelector('main');return [m.scrollWidth-m.clientWidth,document.body.scrollWidth-innerWidth,document.body.scrollHeight-innerHeight]}")
    if max(d)>1: print('overflow',i,d,flush=True)
   p.close()
