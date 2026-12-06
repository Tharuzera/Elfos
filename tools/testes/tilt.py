import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=10;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{const T=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);T.push(D.RIG.tilt*57.3)}return T}}")
        await A.wait_for_timeout(200);await A.evaluate("()=>SIM(60)")
        for keys in [['KeyW'],['KeyD'],['KeyW','KeyD'],['KeyW','ShiftLeft'],['KeyW','KeyA','ShiftLeft']]:
            await A.evaluate("(k)=>{for(const x of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft'])D.keys[x]=k.includes(x)}",keys)
            T=await A.evaluate("()=>SIM(120)");T=T[30:]
            print(keys,'tilt mean',round(sum(T)/len(T),1),'max',round(max(T),1))
        await A.evaluate("()=>{for(const x in D.keys)D.keys[x]=false;let y=0;window.TT=[];for(let k=0;k<90;k++){D.P.yaw+=.04;TT.push(...SIM(1))}}")
        T=await A.evaluate("()=>TT");print('turning tilt max',round(max(T),1))
        print(errs);await b.close()
asyncio.run(main())
