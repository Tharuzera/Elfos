import asyncio
from playwright.async_api import async_playwright
SIM="""(n)=>{const out=[];for(let k=0;k<n;k++){window._t+=1000/60;const cb=window._cb;window._cb=null;cb(window._t);
 const R=D.RIG,o=[];for(let i=0;i<2;i++){const h=R.ps[i].x,f=R.ps[9+i].x,v=R.rvs,sp=Math.hypot(v.x,v.z)||1,dx=f.x-h.x,dz=f.z-h.z;
 o.push(+(Math.atan2((dx*v.x+dz*v.z)/sp,h.y-f.y)*57.3).toFixed(0),R.ft[i].sw?1:0,+f.x.toFixed(3))}out.push(o)}return out}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':240,'height':140})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        await A.evaluate("()=>{D.P.x=10;D.P.z=21.5;D.P.yaw=-Math.PI/2;D.P.bodyYaw=-Math.PI/2;D.G.min=20*60;window._t=performance.now()+100;window.requestAnimationFrame=cb=>{window._cb=cb;return 1}}")
        await A.wait_for_timeout(300)
        await A.evaluate(SIM,60)
        for mode in ['walk','run']:
            await A.evaluate("(m)=>{D.keys.KeyW=true;D.keys.ShiftLeft=m==='run'}",mode)
            r=await A.evaluate(SIM,90)
            r=r[30:]
            ang=[x[0] for x in r]+[x[3] for x in r]
            # slide during stance: foot x change while sw==0 across consecutive frames
            sl=[abs(r[i][2]-r[i-1][2]) for i in range(1,len(r)) if r[i][1]==0 and r[i-1][1]==0]+[abs(r[i][5]-r[i-1][5]) for i in range(1,len(r)) if r[i][4]==0 and r[i-1][4]==0]
            steps=sum(1 for i in range(1,len(r)) if r[i][1]==1 and r[i-1][1]==0)
            print(mode,'leg angle mean',round(sum(ang)/len(ang),1),'min',min(ang),'max',max(ang),'stance slide mm/frame avg',round(1000*sum(sl)/len(sl),1),'steps foot0 /s',steps/1.0)
            print(' sample',[x[0] for x in r[:24]])
        print('ERR',errs);await b.close()
asyncio.run(main())
