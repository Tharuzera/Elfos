import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':160,'height':100})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=20;D.P.z=21.5;D.P.yaw=0;D.P.bodyYaw=0;D.G.min=20*60;D.NET.roster=[{id:'host',name:'eu'},{id:'zz',name:'Zé'}];window.fk={t:'st',x:20,z:20.2,w:-1,y:0,p:0,b:0,c:0,mv:0,r:0,k:0,h:0,hu:0,pk:0,d:0,l:0,n:0,s:0,v:0,rg:0,rd:0};D.onState('zz',fk);window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{const L={};for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;if(k%6==0)D.onState('zz',Object.assign({},fk));cb(window._t);L[D.ELF.look]=(L[D.ELF.look]||0)+1}return L}}")
        for i in range(8):
            r=await A.evaluate("()=>SIM(300)");print((i+1)*5,'s',r)
        await A.evaluate("()=>{fk.x=20.6}");print('moved',await A.evaluate("()=>SIM(120)"))
        print(errs[:3]);await b.close()
asyncio.run(main())
