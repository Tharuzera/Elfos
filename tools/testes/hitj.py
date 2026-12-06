import asyncio,sys
from playwright.async_api import async_playwright
async def main(f):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':360,'height':300})).new_page()
        await A.goto('file:///home/claude/t/'+f);await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.add_style_tag(content='#game *:not(canvas){visibility:hidden!important}')
        await A.evaluate("()=>{D.P.x=14;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;D.RIG.tp=true;window.CAMHOOK=c=>{const h=D.RIG.hip;c.position.set(h.x+.2,h.y+1.0,h.z+1.6);c.lookAt(h.x,h.y,h.z)};window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};const q=new THREE.Quaternion(),q0=new THREE.Quaternion(),q1=new THREE.Quaternion();window.SIM=n=>{const A=[],L=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);D.ELF.body.getWorldQuaternion(q);A.push(k?q.angleTo(q0)*57.3:0);q0.copy(q);const R=D.RIG,iq=R.Q.clone().invert();L.push([7,8,9,10].map(i=>R.ps[i].x.clone().sub(R.hip).applyQuaternion(iq)))}return [A,L]}}")
        await A.evaluate("()=>{SIM(40);D.applyHurt(20,'res',D.P.x+.6,D.P.z,performance.now()/1000)}")
        [A_,L]=await A.evaluate("()=>SIM(70)")
        jit=sum(abs(A_[i]-A_[i-1]) for i in range(2,len(A_)))/len(A_)
        import math
        amp=0
        for j in range(4):
            m=[sum(l[j][c] if isinstance(l[j],list) else l[j][['x','y','z'][c]] for l in L)/len(L) for c in range(3)]
            amp+=sum(sum(((l[j][['x','y','z'][c]])-m[c])**2 for c in range(3)) for l in L)/len(L)
        print(f,'tronco tremor %.2f°/quadro²'%jit,'membros abrindo/fechando rms %.3f m'%math.sqrt(amp/4))
        for i in range(3):
            await A.evaluate("()=>SIM(10)");await A.screenshot(path=f'h{i}_{f[:2]}.png')
        await b.close()
for f in sys.argv[1:]:asyncio.run(main(f))
