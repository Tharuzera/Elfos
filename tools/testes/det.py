import asyncio
from playwright.async_api import async_playwright
SCRIPT=[(30,[]),(80,['KeyW']),(60,['KeyW','ShiftLeft']),(40,['KeyD']),(30,['KeyW','KeyD','ShiftLeft']),(20,['Space','KeyW']),(40,['KeyA']),(5,['KeyX']),(150,[]),(60,['KeyS','ShiftLeft']),(60,[])]
async def run(nosim):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("(ns)=>{Math.random=(()=>{let a=7;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();D.RIG.noSim=ns;D.P.x=13;D.P.z=14.3;D.P.yaw=0;D.P.bodyYaw=0;D.P.stam=100;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{const T=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);T.push([D.P.x,D.P.z,D.RIG.st])}return T}}",nosim)
        await A.wait_for_timeout(100)
        out=[]
        for n,keys in SCRIPT:
            await A.evaluate("(k)=>{for(const x of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft'])D.keys[x]=k.includes(x);if(k.includes('Space'))D.act('Space');if(k.includes('KeyX'))D.act('KeyX')}",keys)
            out+=await A.evaluate("(n)=>SIM(n)",n)
        await b.close();return out,errs
async def main():
    a,e1=await run(False);b,e2=await run(True)
    diff=max(max(abs(x[0]-y[0]),abs(x[1]-y[1])) for x,y in zip(a,b));sts=sum(1 for x,y in zip(a,b) if x[2]!=y[2])
    print('frames',len(a),'max pos diff',diff,'state mismatches',sts,'states seen',sorted(set(x[2] for x in a)),'end',a[-1][:2],e1,e2)
asyncio.run(main())
