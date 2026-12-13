// Render the in-engine landscape previews in a single photographic strip.
import {chromium} from 'playwright-core'
import sharp from 'sharp'
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
execFileSync(process.execPath,['scripts/build.mjs','--dev'],{stdio:'inherit'})
process.argv[2]='4210'
await import('./serve.mjs')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu']})
const pg=await browser.newPage({viewport:{width:1280,height:720}})
pg.on('pageerror',console.warn)
try{
 await pg.goto('http://127.0.0.1:4210/pelagia/?qa=1')
 await pg.waitForFunction(()=>window.ready)
 const frames=[[1.6],[11.7],[24.1],[33.25],[41.43],[57.4],[0,6],[1,7],[0,8],[0,9],[4.7,10],[1,11]]
 const w=608,h=342,layers=[]
 for(const [i,frame] of frames.entries()){
    const uri=await pg.evaluate(([t,n])=>{
      window.run(t,n??null,true,false)
      return document.querySelector('#sea').toDataURL('image/png')
    },frame)
    const input=await sharp(Buffer.from(uri.split(',')[1],'base64')).resize(w,h).png().toBuffer()
    layers.push({input,top:h*i,left:0})
 }
 const strip=await sharp({create:{width:w,height:h*frames.length,channels:3,background:'black'}}).composite(layers).webp({quality:83}).toBuffer()
 writeFileSync('assets/places.webp',strip)
 console.log(frames.length,'photographs',strip.length,'bytes')
 await browser.close();process.exit(0)
}catch(e){console.error(e);await browser.close();process.exit(1)}
