import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':360,'height':300})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.add_style_tag(content='#game *:not(canvas){visibility:hidden!important}')
        await A.evaluate("()=>{D.P.x=14;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.P.stam=100;D.G.min=20*60;D.RIG.tp=true;const m=D.addMon('res',-1,10,21.5);m.mode='idle';window.MM=m;window.CAMHOOK=c=>{const h=D.RIG.hip;c.position.set(h.x+.2,h.y+.45,h.z+2);c.lookAt(h.x,h.y+.35,h.z);MM.x=D.P.x-4;MM.z=21.5};window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t)}}}")
        await A.evaluate("()=>{SIM(30);D.keys.KeyW=true;D.keys.ShiftLeft=true;SIM(40)}")
        for i in range(8):
            await A.evaluate("()=>{SIM(4);D.P.stam=100}");await A.screenshot(path=f'pn{i}.png')
        print(await A.evaluate("()=>[D.P.panic,D.ELF.pn,D.RIG.st]"))
        await A.evaluate("()=>{D.keys.ShiftLeft=false;SIM(60)}");await A.screenshot(path='pn_walk.png')
        print(errs[:3]);await b.close()
asyncio.run(main())
