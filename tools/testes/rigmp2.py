import asyncio
from playwright.async_api import async_playwright
Q="()=>{const R=D.RIG;const r=[...D.remotes.values()][0];return [R.st,R.others.length,R.reach.map(v=>+v.toFixed(2)),+R.impMax.toFixed(2),D.P.x.toFixed(2),r&&r.rig?[r.rig.st,r.rig.on,r.rig.others.length]:null]}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':900,'height':520})).new_page()
        B=await (await b.new_context(viewport={'width':900,'height':520})).new_page()
        errs=[]
        for n,pg in (('A',A),('B',B)):pg.on('pageerror',lambda e,n=n:errs.append(n+':'+str(e)))
        for pg in (A,B):await pg.goto('file:///home/claude/t/mp.html')
        await A.wait_for_timeout(1500)
        await A.click('#mhost');await A.wait_for_timeout(1500);code=await A.evaluate("()=>D.NET.code")
        await B.fill('#mcode',code);await B.click('#mjoin')
        for i in range(30):
            await B.wait_for_timeout(500)
            if await B.evaluate('()=>D.NET.on'):break
        await A.click('#lstart');await A.wait_for_timeout(2500)
        await A.evaluate("()=>{D.P.x=20;D.P.z=21;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2}");await B.evaluate("()=>{D.P.x=21.4;D.P.z=21;D.P.yaw=Math.PI/2;D.P.bodyYaw=Math.PI/2}")
        await A.wait_for_timeout(1500)
        await B.keyboard.down('KeyW')
        for i in range(8):
            await B.wait_for_timeout(250)
            print(i,'A',await A.evaluate(Q),'B',await B.evaluate(Q))
        await A.keyboard.press('F4');await A.wait_for_timeout(200);await A.evaluate("()=>{D.P.yaw=-Math.PI/2+1.3}");await A.wait_for_timeout(400);await A.screenshot(path='mpA.png')
        await B.keyboard.up('KeyW')
        await A.keyboard.press('KeyX');await B.wait_for_timeout(1500)
        print('B sees A',await B.evaluate("()=>[...D.remotes.values()].map(r=>[r.rig.st,r.rig.tilt.toFixed(2)])"))
        await B.keyboard.press('F4');await B.wait_for_timeout(300);await B.screenshot(path='mpB.png')
        print(errs[:6]);await b.close()
asyncio.run(main())
