import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await b.new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)));A.on('console',lambda m:errs.append('c:'+m.text) if m.type=='error' else None)
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(2500);print(errs[:5]);await b.close()
asyncio.run(main())
