// Run the continuous cameras in real time after npm run dev. The bonus
// chapter is unlocked in this isolated browser context for cinematic QA only.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {echoes} from '../src/echoes.js'
const port=Number(process.argv[2]||4256)
const out='work/journey/'
mkdirSync(out,{recursive:true})
process.argv[2]=String(port)
await import('./serve.mjs')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const issues=[]
page.on('pageerror',e=>issues.push(e.message))
page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,560))})
const shot=async n=>page.screenshot({path:out+n+'.jpg',type:'jpeg',quality:91})
let ok=false
try{
 await page.addInitScript(n=>localStorage.setItem('pelagia-journey-v1',JSON.stringify({notes:Array.from({length:n},(_,i)=>i)})),echoes.length)
 await page.goto('http://127.0.0.1:'+port+'/pelagia/')
 await page.waitForFunction(()=>window.session&&document.body.classList.contains('ready'))
 await page.waitForTimeout(1300)
 for(const [mode,length] of [['tour',60],['pod',32]]){
    if(mode==='tour')await page.click('#cruise')
    else{
      await page.click('#notes')
      await page.click('.melody [data-do="pod"]')
    }
    await page.waitForSelector('body[data-mode="'+mode+'"]')
    const started=performance.now()
    await page.evaluate(()=>{
      const s=window.session
      const mark=window.mark={positions:[],breach:[],invalid:false,steps:[],air:false}
      let lastTime=performance.now(),sample=-5
      function frame(t){
        if(!s.guided)return
        const diff=t-lastTime
        if(diff>0)mark.steps.push(diff)
        lastTime=t
        if(!s.pose.every(Number.isFinite))mark.invalid=true
        if(s.o.lastAir!==mark.air){mark.breach.push(s.t);mark.air=s.o.lastAir}
        if(s.t-sample>=4.9){
           mark.positions.push([s.t,...s.pose.slice(0,3)].map(v=>Math.round(v*10)/10))
           sample=s.t
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    for(const moment of mode==='tour'?[4.5,11,23.86,32.5,41.5,49,55.8,59]:[7,20,30]){
      await page.waitForFunction(t=>window.session.t>=t||!window.session.guided,moment,{timeout:32000})
      await shot(mode+'-'+moment)
    }
    await page.waitForSelector('body[data-mode="free"]',{timeout:12000})
    const wall=(performance.now()-started)/1000
    const m=await page.evaluate(()=>{
      const {steps,...rest}=window.mark
      steps.sort((a,b)=>a-b)
      const p=u=>Math.round(steps[Math.floor(u*steps.length)]*10)/10
      return {...rest,frames:steps.length,median:p(.5),p95:p(.95),p99:p(.99),quality:game.quality,finalDepth:session.pilot.pos.y,decoded:Object.keys(session.sound.buffers).sort(),playing:session.sound.ctx?.state}
    })
    console.log(mode,wall.toFixed(2)+' seconds',JSON.stringify(m))
    assert(Math.abs(wall-length)<3)
    assert.equal(m.invalid,false)
    assert.equal(m.breach.length,mode==='tour'?1:0)
    assert.equal(m.decoded.length,6)
    assert.equal(m.playing,'running')
    if(mode==='tour'){
      assert(m.breach[0]>53.5&&m.breach[0]<53.9)
      assert(m.finalDepth>0)
      await page.keyboard.down('c')
      await page.waitForTimeout(950)
      await page.keyboard.up('c')
      assert(await page.evaluate(()=>session.pilot.pos.y<0))
    }
 }
 assert.deepEqual(issues,[])
 console.log('PASS real-time cameras and handover')
 ok=true
}catch(e){console.error(e,issues);await shot('failure').catch(()=>{})}
finally{await browser.close();process.exit(ok?0:1)}
