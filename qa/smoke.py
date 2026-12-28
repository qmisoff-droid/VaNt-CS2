from playwright.sync_api import sync_playwright
import os
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER'),args=['--no-sandbox'])
 p=b.new_page()
 p.on('pageerror',lambda e: print(e))
 p.goto(Path("portable/VANT-Preview.html").resolve().as_uri())
 p.set_default_timeout(6000)
 p.get_by_text("Пропустить").click()
 def nav(i):
  p.locator('aside button').nth(i).click()
  p.wait_for_timeout(300)
 def btn(s):p.get_by_role('button',name=s,exact=True).first.click()
 nav(1);btn('Создать');p.locator('dialog input').fill('Test');btn('Сохранить')
 nav(2);btn('Q');p.get_by_role('button',name='slot8').first.click();btn('Сохранить')
 nav(1);assert 'slot8' in p.locator('textarea').input_value()
 p.reload();nav(1);assert 'slot8' in p.locator('textarea').input_value()
 print('profile persisted')
 nav(6);board=p.locator('.board');board.click(position={'x':90,'y':85});btn('T');board.click(position={'x':300,'y':150});btn('Стрелка')
 box=board.bounding_box()
 p.mouse.move(box['x']+120,box['y']+100);p.mouse.down();p.mouse.move(box['x']+270,box['y']+140);p.mouse.up()
 btn('Undo');btn('Redo')
 with p.expect_download() as dl:btn('PNG')
 dl.value.save_as('export-test.png')
 print('PNG ok')
 nav(4);p.locator('.quick button').first.click();btn('Пауза');btn('Продолжить');btn('Прервать');print('timer ok')
 nav(9);btn('Русский');btn('English');nav(0);assert p.locator('h1').inner_text()=='Game center'; print('EN ok')
