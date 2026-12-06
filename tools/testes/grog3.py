import asyncio,sys
from playwright.async_api import async_playwright
async def main(f):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':360,'height':300})).new_page()
        await A.goto('file:///home/claude/t/'+f);await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.add_style_tag(content='#game *:not(canvas){visibility:hidden!important}')
        await A.evaluate("()=>{D.P.x=14;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;D.RIG.tp=true;window.CAMHOOK=c=>{const h=D.RIG.hip;c.position.set(h.x+.3,h.y+.8,h.z+1.6);c.lookAt(h.x,h.y+.1,h.z)};window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};window.SIM=n=>{const S=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);const R=D.RIG,iq=R.Q.clone().invert();S.push([7,8,9,10].map(i=>R.ps[i].x.clone().sub(R.hip).applyQuaternion(iq)))}let v=0;for(let j=0;j<4;j++){const m=new THREE.Vector3();S.forEach(s=>m.add(s[j]));m.divideScalar(S.length);S.forEach(s=>v+=s[j].distanceToSquared(m))}return Math.sqrt(v/S.length/4)}}")
        await A.evaluate("()=>{SIM(30);D.act('KeyX');D.keys.KeyW=true;SIM(30)}")
        print(f,'limb motion m/s',round(await A.evaluate("()=>SIM(40)"),2))
        for i in range(3):
            await A.evaluate("()=>SIM(5)");await A.screenshot(path=f'gk{i}.png')
        await b.close()
for f in sys.argv[1:]:asyncio.run(main(f))
