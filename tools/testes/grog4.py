import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':360,'height':300})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.add_style_tag(content='#game *:not(canvas){visibility:hidden!important}')
        await A.evaluate("()=>{D.P.x=14;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;D.RIG.tp=true;window.CAMHOOK=c=>{const h=D.RIG.hip;c.position.set(h.x+.2,h.y+1.0,h.z+1.5);c.lookAt(h.x,h.y,h.z)};window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t)}}}")
        await A.evaluate("()=>{SIM(30);D.act('KeyX');D.keys.KeyW=true;SIM(20)}")
        for i in range(6):
            await A.evaluate("()=>SIM(8)");await A.screenshot(path=f'gd{i}.png')
            print(await A.evaluate("()=>{const R=D.RIG,d=R.dd;return [R.st,+R.fw.y.toFixed(2),d?+(R.up.x*d.x+R.up.z*d.z).toFixed(2):null,+R.hip.y.toFixed(2)]}"))
        print(errs[:3]);await b.close()
asyncio.run(main())
