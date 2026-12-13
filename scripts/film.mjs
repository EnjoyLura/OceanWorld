// Run after a development build and scripts/mix-film.py. Only the game's own
// renderer supplies pixels. No capture software or access to the desktop is needed.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {existsSync,mkdirSync,renameSync,rmSync} from 'node:fs'
import {dirname} from 'node:path'
const arg=(key,fallback)=>process.argv.find(v=>v.startsWith('--'+key+'='))?.split('=')[1]??fallback
const reel=process.argv.includes('--reel')
const length=reel?32:60,audio=reel?'work/showcase.wav':'work/soundtrack.wav'
const width=+arg('width',reel?1920:3840),height=width*9/16
const fps=+arg('fps',60),samples=+arg('samples',8)
const start=+arg('start',0),duration=+arg('duration',length-start),frames=Math.round(duration*fps)
const out=arg('out',start||duration!==length?'work/preview.mp4':reel?'outputs/Pelagia-water.mp4':'outputs/Pelagia.mp4')
const preset=arg('preset','fast'),crf=String(arg('crf',17)),port=Number(arg('port',4230))
const shutter=Number(arg('shutter',.43))
if(width%32||width<320||width>7680||!(frames>0&&start>=0&&start+duration<=length&&fps>0&&fps<=120))throw Error('Check capture dimensions and time range')
if(!existsSync(audio))throw Error('Run python scripts/mix-film.py'+(reel?' --reel':'')+' first.')
// Publish only after the final frame and encoder flush have succeeded.
mkdirSync('work',{recursive:true})
mkdirSync(dirname(out),{recursive:true})
const pending='work/capture-'+randomBytes(12).toString('hex')+'.mp4'
const origin='http://127.0.0.1:'+port
const key='/'+randomBytes(24).toString('hex')
let received=0,aborted=false
const now=()=>performance.now()*.001
const t0=now()
const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
 '-hide_banner','-v','error','-y','-f','rawvideo','-s:v',width+'x'+height,'-pix_fmt','rgba','-r',String(fps),'-i','pipe:0',
 '-ss',String(start),'-t',String(frames/fps),'-i',audio,
 '-map','0:v:0','-map','1:a:0','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
 '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
 '-c:v','libx264','-preset',preset,'-crf',crf,'-threads','10','-x264-params','aq-mode=3:aq-strength=0.82:keyint='+fps*2+':min-keyint=15',
 '-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-metadata','title=鲸途 · PELAGIA',pending
],{windowsHide:true,stdio:['pipe','ignore','inherit']})
encoder.stdin.on('error',e=>{aborted=true;console.error(e.message)})
const closed=new Promise((resolve)=>{
 encoder.once('error',e=>{console.error(e.message);aborted=true;resolve(-1)})
 encoder.once('close',code=>{if(code!==0)aborted=true;resolve(code)})
})
const sink=new WebSocketServer({
 host:'127.0.0.1',port:0,perMessageDeflate:false,path:key,maxPayload:4*width*height,
 verifyClient:({origin:from})=>from===origin
})
sink.on('connection',socket=>{
 let busy=false
 socket.on('error',e=>{console.error(e.message);aborted=true})
 socket.on('message',(data,binary)=>{
   if(aborted||!binary||busy||data.length!==width*height*4||received>=frames){socket.terminate();return}
   busy=true
   encoder.stdin.write(data,e=>{
     if(e||aborted){socket.terminate();return}
     received++
     if(received===1||received%120===0||received===frames){
       const elapsed=now()-t0
       console.log(received+'/'+frames,'t='+((received-1)/fps+start).toFixed(3),'s',elapsed.toFixed(1),'s elapsed,',(received/elapsed).toFixed(2),'fps')
     }
     busy=false
     socket.send(String(received-1))
   })
 })
})
let browser,ok=false
try{
 if(!sink.address())await once(sink,'listening')
 const receiver='ws://127.0.0.1:'+sink.address().port+key
 process.argv[2]=String(port)
 await import('./serve.mjs')
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-gpu-vsync','--disable-frame-rate-limit']})
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
 page.on('console',m=>{
   if(m.type()==='error'){console.error(m.text().slice(0,700));aborted=true}
   if(m.type()==='warning'&&!m.text().includes('GL Driver Message'))console.warn(m.text().slice(0,500))
 })
 page.on('pageerror',e=>{console.error(e.message);aborted=true})
 await page.goto(origin+'/pelagia/?qa=1')
 await page.waitForFunction(()=>window.ready,null,{timeout:30000})
 if(aborted)throw Error('Failed to start renderer or encoder')
 await page.evaluate(cfg=>window.film(cfg),{width,height,fps,frames,start,samples,receiver,shutter,reel})
 encoder.stdin.end()
 const status=await closed
 if(status!==0||aborted||received!==frames)throw Error('Incomplete encode')
 renameSync(pending,out)
 ok=true
 console.log('Completed',out,(now()-t0).toFixed(1),'s')
}catch(e){console.error(e)}
finally{
 await browser?.close()
 sink.close()
 if(!ok){
   encoder.kill()
   await closed
   rmSync(pending,{force:true})
 }
 process.exit(ok?0:1)
}
