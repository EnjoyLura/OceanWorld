import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
process.argv[2]='4253'
await import('./serve.mjs')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu']})
const pg=await browser.newPage({viewport:{width:1552,height:876}})
const errors=[]
pg.on('pageerror',e=>errors.push(e.message))
pg.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))})
let success=false
try{
 await pg.goto('http://127.0.0.1:4253/pelagia/')
 await pg.waitForSelector('body.ready')
 await pg.locator('#start').click()
 await pg.waitForSelector('body[data-mode="free"]')
 await pg.evaluate(()=>{session.active=false})
 // Freeze only the simulation clock, then measure a real browser cursor's
 // displacement in every input mode, without holding any mouse buttons.
 const stats=()=>pg.evaluate(()=>{
   const s=session
   return [s.mode,s.panel?.kind,!!document.pointerLockElement,s.guided?s.wanderX:s.pilot.targetYaw,s.guided?s.wanderY:s.pilot.targetPitch]
 })
 const key=k=>pg.keyboard.press(k)
 const move=(x,y,steps=1)=>pg.mouse.move(x,y,{steps})
 const test=async (expected,mode)=>{
    await move(670,458)
    const a=await stats()
    await move(758,392,12)
    const b=await stats()
    const dx=(b[3]-a[3])/.00355,dy=(b[4]-a[4])/.00355
    console.log(mode,a[0],a[1],a[2],dx.toFixed(3),dy.toFixed(3))
    assert(Math.abs(dx-88*expected)<.02&&Math.abs(dy-66*expected)<.02)
 }
 await test(1,'free')
 await key('m');await test(0,'map');await key('Escape')
 await pg.keyboard.down('Alt');await test(0,'alt');await pg.keyboard.up('Alt')
 await key('p');await test(1,'photo');await key('p')
 await key('v');await test(1,'chase')
 await key('t');await test(1,'cruise')
 await key('Enter');await test(1,'takeover')
 const locked=state=>pg.waitForFunction(state=>!!document.pointerLockElement===state,state,{timeout:3500})
 await pg.mouse.dblclick(720,450)
 await locked(true)
 await key('m')
 await locked(false)
 assert.equal((await stats())[1],'map')
 await key('Escape')
 await key('l')
 await locked(true)
 await test(1,'locked')
 await key('l')
 await locked(false)
 assert.deepEqual(errors,[])
 console.log('PASS mouse motion, lock and menu release')
 success=true
}catch(e){console.error(e,errors.slice(0,3))}
finally{await browser.close();process.exit(success?0:1)}
