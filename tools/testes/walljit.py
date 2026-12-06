import asyncio,sys
from playwright.async_api import async_playwright
async def main(f):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page()
        await A.goto('file:///home/claude/t/'+f);await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=13;D.P.z=13.6;D.P.yaw=0;D.P.bodyYaw=0;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1};const q=new THREE.Quaternion(),q0=new THREE.Quaternion(),c0=new THREE.Vector3();window.SIM=n=>{const T=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);D.ELF.head.getWorldQuaternion(q);const hq=k?q.angleTo(q0)*57.3:0;const cm=k?D.cam.position.distanceTo(c0)*1000:0;T.push([hq,cm]);q0.copy(q);c0.copy(D.cam.position)}return T}}")
        await A.evaluate("()=>SIM(40)")
        for name,keys in (('parede (W)',['KeyW']),('parede+lado (W+A)',['KeyW','KeyA']),('parado encostado',[])):
            await A.evaluate("(k)=>{for(const x of ['KeyW','KeyA','KeyD'])D.keys[x]=k.includes(x)}",keys);await A.evaluate("()=>SIM(60)")
            T=await A.evaluate("()=>SIM(90)")
            # jitter = frame-to-frame change of the change (2nd difference) of head rotation
            h=[t[0] for t in T];j=sum(abs(h[i]-h[i-1]) for i in range(2,len(h)))/len(h)
            print(f,name,'cabeça giro médio/quadro %.2f°'%(sum(h)/len(h)),'tremor %.3f'%j,'câmera mm/quadro %.2f'%(sum(t[1] for t in T)/len(T)))
        await b.close()
for f in sys.argv[1:]:asyncio.run(main(f))
