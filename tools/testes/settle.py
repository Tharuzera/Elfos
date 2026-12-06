import asyncio
from playwright.async_api import async_playwright
Q="()=>{const R=D.RIG,o=[];for(let i=0;i<2;i++){const h=R.ps[i].x,f=R.ps[9+i].x;o.push(+(Math.atan2(Math.hypot(f.x-h.x,f.z-h.z),h.y-f.y)*57.3).toFixed(1))}return [o,R.stepN,+(R.idleT||0).toFixed(1)]}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page()
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=10;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t)}}}")
        await A.evaluate("()=>{SIM(60);D.keys.KeyW=true;D.keys.KeyD=true;SIM(50);D.keys.KeyW=false;D.keys.KeyD=false;}")
        for t in [.2,1,2,2.4,2.8,3.5,4]:
            await A.evaluate("(t)=>SIM(Math.round(t*60))",t if t==.2 else .4 if t>2 else .8);print(t,await A.evaluate(Q))
        await b.close()
asyncio.run(main())
