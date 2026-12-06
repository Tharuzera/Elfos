import asyncio,sys
from playwright.async_api import async_playwright
async def main(f):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page()
        await A.goto('file:///home/claude/t/'+f);await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=10;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};const q=new THREE.Quaternion(),q0=new THREE.Quaternion();window.SIM=n=>{const T=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);D.ELF.head.getWorldQuaternion(q);T.push(k?q.angleTo(q0)*57.3:0);q0.copy(q)}return T}}")
        await A.evaluate("()=>SIM(60)")
        for keys in (['KeyW'],['KeyW','ShiftLeft']):
            await A.evaluate("(k)=>{D.keys.KeyW=true;D.keys.ShiftLeft=k.includes('ShiftLeft')}",keys);await A.evaluate("()=>SIM(70)")
            await A.evaluate("()=>{D.keys.KeyW=false;D.keys.ShiftLeft=false}");T=await A.evaluate("()=>SIM(90)")
            # total head rotation travelled after stopping (deg) and how many direction reversals (wobble)
            print(f,keys,'head rotation after stop: total',round(sum(T),1),'deg, peak/frame',round(max(T),2))
        await b.close()
for f in sys.argv[1:]:asyncio.run(main(f))
