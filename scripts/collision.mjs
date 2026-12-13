import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {regions,cruise,podCruise} from '../src/route.js'
import {echoes} from '../src/echoes.js'
process.argv[2]='4244'
await import('./serve.mjs')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu']})
const pg=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
let ok=false
pg.on('pageerror',e=>errors.push(e.message))
try{
 await pg.goto('http://127.0.0.1:4244/pelagia/?qa=1')
 await pg.waitForFunction(()=>window.ready)
 const paths={}
 for(const [k,len,fn] of [['tour',60,cruise],['pod',32,podCruise]]){
   paths[k]=Array.from({length:len*60+1},(_,i)=>fn(i/60).slice(0,3))
 }
 paths.entry=regions.map(r=>r.to.slice(0,3));paths.echo=echoes.map(e=>e.pos)
 for(const e of echoes){
   const a=regions[e.region].to
   paths['to-'+e.name]=Array.from({length:91},(_,i)=>e.pos.map((v,j)=>a[j]+(v-a[j])*i/90))
 }
 const stats=await pg.evaluate(paths=>{
  const r=game.reef.solids
  const hits=[]
  const v=game.cam.position.clone(),p=v.clone()
  let top=[]
  for(const rck of r.rocks){
    if(rck.p.y+rck.sz.y>.0)top.push([rck.p.x,rck.p.y,rck.p.z,rck.sz.y].map(n=>Math.round(n*10)*.1))
  }
  for(const [k,poses] of Object.entries(paths)){
   const s={k,max:0,num:0}
   for(const [i,vec] of poses.entries()){
     v.fromArray(vec);p.copy(v)
     r.resolve(p,.62)
     const diff=p.distanceTo(v)
     if(diff>.001){
       if(diff>s.max){s.max=diff;s.i=i;s.hit=vec.map(d=>+d.toFixed(3))}
       s.num++
       if(!s.first)s.first=i
       s.last=i
     }
   }
   hits.push(s)
  }
  return {num:r.rocks.length,peaks:top.length,air:top.slice(0,9),hits}
 },paths)
 assert.deepEqual(stats.hits.filter(s=>s.num!==0),[],'Path conflicts with a solid')
 assert.deepEqual(errors,[])
 console.log('PASS',stats.num,'solids checked against',stats.hits.length,'sets of camera paths, spawn points and approaches')
 ok=true
}finally{await browser.close();process.exit(ok?0:1)}
