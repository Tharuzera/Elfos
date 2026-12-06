import asyncio
from playwright.async_api import async_playwright
PEN="""()=>{const R=D.RIG;let worst=0,who='';for(const p of R.ps){const r=p.r,C=.5;for(let a=Math.floor((p.x.x-r)/C);a<=Math.floor((p.x.x+r)/C);a++)for(let b=Math.floor((p.x.z-r)/C);b<=Math.floor((p.x.z+r)/C);b++){const top=D.cellTop(a,b);if(top<0)continue;
 const cx=Math.max(a*C,Math.min(p.x.x,(a+1)*C)),cy=Math.max(0,Math.min(p.x.y,top)),cz=Math.max(b*C,Math.min(p.x.z,(b+1)*C)),d=Math.hypot(p.x.x-cx,p.x.y-cy,p.x.z-cz),pen=r-d;if(pen>worst){worst=pen;who=p.n}}}
 return [R.st,+worst.toFixed(3),who,+D.P.x.toFixed(2),+D.P.z.toFixed(2),+(D.P.where)]}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        A=await (await b.new_context(viewport={'width':900,'height':520})).new_page();errs=[];A.on('pageerror',lambda e:errs.append(str(e)))
        await A.goto('file:///home/claude/t/sp.html');await A.wait_for_timeout(1500);await A.click('#msolo');await A.wait_for_timeout(800)
        # find a spot inside house 0 next to low furniture
        spot=await A.evaluate("""()=>{const I=D.interiors[0];const C=.5;for(let a=0;a<400;a++)for(let b=0;b<400;b++){const t=D.T(a,b);if(t!==2)continue;const h=D.cellTop(a,b);if(h>.6||h<.3)continue;
          for(const[dx,dz,yaw]of[[0,1,0],[0,-1,Math.PI],[1,0,Math.PI/2],[-1,0,-Math.PI/2]]){const x=(a+.5+dx*1.3)*C,z=(b+.5+dz*1.3)*C;if(!D.blocked(x,z,.3,{3:1}))return{x,z,yaw,a,b,h}}}return null}""")
        print('spot',spot)
        # which area? find interior containing it
        await A.evaluate("(s)=>{D.P.where=0;D.P.x=s.x;D.P.z=s.z;D.P.yaw=s.yaw;D.P.bodyYaw=s.yaw;D.P.pitch=-.3}",spot)
        await A.wait_for_timeout(800);print(await A.evaluate(PEN))
        worst=0
        for rep in range(3):
            await A.keyboard.press('KeyX')
            for i in range(14):
                await A.wait_for_timeout(200);r=await A.evaluate(PEN);worst=max(worst,r[1])
            print(rep,r)
            # run into furniture
            await A.evaluate("(s)=>{D.P.x=s.x;D.P.z=s.z;D.P.yaw=s.yaw+Math.PI;D.P.bodyYaw=s.yaw+Math.PI}",spot);await A.wait_for_timeout(300)
        await A.keyboard.press('F4');await A.keyboard.press('F3');await A.wait_for_timeout(300);await A.screenshot(path='house.png')
        print('worst penetration',worst,'ERR',errs[:4]);await b.close()
asyncio.run(main())
