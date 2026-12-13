import {test} from 'node:test'
import assert from 'node:assert/strict'
import {V3} from '../src/light.js'
import {Swimmer} from '../src/swimmer.js'
import {Collisions} from '../src/terrain.js'
import {regions,zoneAt,floorY,waterY,cruise,podCruise,LIMIT} from '../src/route.js'
import {islandY,preventGrounding} from '../src/shore.js'
import {sanitize,defaults} from '../src/progress.js'
import {echoes,nearestEcho} from '../src/echoes.js'
import {random} from '../src/math.js'
const keys={forward:0,side:0,lift:0,fast:false,pan:0,tilt:0}
function advance(p,controls,duration,t0=0,step=1/60){
  const input={...keys,...controls}
  for(let i=1;i<=Math.round(duration/step);i++)p.step(input,step,t0+step*i,defaults)
}
test('Every map destination opens in its advertised region',()=>{
 assert.equal(regions.length,12)
 regions.forEach((r,i)=>{
    const v=V3().fromArray(r.to)
    assert.equal(zoneAt(v),i,r.name)
    assert(v.y>floorY(v.x,v.z)+.85,r.name)
    assert(v.y>islandY(v.x,v.z),r.name)
 })
})
test('The two guided routes stay finite, continuous, within their bounds, and clear of the seabed',()=>{
 for(const [clip,len] of [[cruise,60],[podCruise,32]]){
    let prev,breaches=0,lastAir=false
    for(let i=0;i<=len*120;i++){
      const p=clip(i/120)
      const [x,y,z,yaw,pitch,roll,fov]=p
      assert(p.every(Number.isFinite))
      assert(Math.abs(x)<LIMIT.x&&Math.abs(z+84)<LIMIT.r)
      assert(Math.abs(pitch)<88&&Math.abs(roll)<10&&fov>45&&fov<90)
      assert(y>floorY(x,z)+1)
      if(prev){
        assert(V3().fromArray(p).distanceTo(V3().fromArray(prev))<.12)
        assert(Math.abs(pitch-prev[4])<.69)
        assert(Math.abs(yaw-prev[3])<.47)
      }
      const air=waterY(x,z,i/120)<y
      if(!lastAir&&air)breaches++
      lastAir=air
      prev=p
    }
    assert.equal(breaches,clip===cruise?1:0)
 }
})
test('Responsive swim, inertia, ascent, diving, and level clamping',()=>{
 const a=new Swimmer(new Collisions())
 a.place(regions[0].to)
 advance(a,{forward:1},2)
 assert(a.pos.z< -9)
 const p=a.pos.clone()
 advance(a,{},1,2)
 assert(a.pos.z<p.z&&a.pos.z>p.z-1.5)
 advance(a,{lift:1,fast:true},3,3)
 assert(a.surface&&a.pos.y>.7)
 advance(a,{lift:-1},2,6)
 assert(!a.surface&&a.pos.y< -6)
 advance(a,{lift:-1,fast:true},15,8)
 assert(a.pos.y>floorY(a.pos.x,a.pos.z)+.58)
 a.place([0,-5,-346,0,0])
 advance(a,{forward:1,fast:true},2)
 assert(a.edge&&a.pos.z>=-347)
})
test('Normal approach reaches every echo using the camera heading of its map landing',()=>{
 const w=new Swimmer(new Collisions())
 const r=sanitize(null)
 for(const [i,e] of echoes.entries()){
   w.place(regions[e.region].to)
   let found=false
   for(let k=0;k<60*7;k++){
     w.step({...keys,forward:1},1/60,k/60,defaults)
     const [target,d]=nearestEcho(w.pos,r)
     if(target===i&&d<6.25){found=true;r.notes.push(i);break}
   }
   assert.ok(found,e.name)
 }
 assert.deepEqual(nearestEcho(w.pos,r),[-1,Infinity])
})
test('A fresh swim cannot pass through the island shore, even at low frame rates',()=>{
 const a=new Swimmer(new Collisions())
 for(const dt of [1/120,1/30,.11]){
   a.place(regions[11].to)
   advance(a,{forward:1,fast:true},8,0,dt)
   assert(a.surface)
   assert(islandY(a.pos.x,a.pos.z)<-.36)
   assert(a.pos.y<2.5)
 }
})
test('Invalid or partially corrupt progress is isolated and bounded',()=>{
 const obj={notes:[0,9,0,-1,5,NaN],log:['idol','idol','missing','__proto__'],visited:['1',12,-3,11],prefs:{look:2222,head:0,music:-18,quality:'unknown'},complete:true,last:[0,0,100000,0,0]}
 const v=sanitize(obj)
 assert.deepEqual(v.notes,[0,5])
 assert.deepEqual(v.log,['idol'])
 assert.deepEqual(v.visited,[11])
 assert.equal(v.last,null)
 assert.deepEqual({...v.prefs},{...defaults,music:0,look:210})
 assert.equal(v.complete,false)
 assert.deepEqual(sanitize(v),v)
 const valid={...sanitize(null),last:regions[4].to,log:['ray','jelly'],notes:[6,2,3,0,1,4,5],complete:true}
 assert.deepEqual(sanitize(JSON.parse(JSON.stringify(valid))),valid)
})
test('Frame-rate changes do not multiply diagonal speed',()=>{
 const y=[]
 for(const dt of [1/120,1/45,.1]){
    const s=new Swimmer(null)
    s.place([0,-14,0,0,0])
    advance(s,{forward:1,side:1},2,0,dt)
    assert(Math.abs(s.v.length()-5.42)<.003)
    y.push(s.pos.z)
 }
 assert(Math.max(...y)-Math.min(...y)<.29)
})
test('Seeded reef locations repeat across launches',()=>{
 const a=random(921),b=random(921)
 for(let i=0;i<5000;i++)assert.equal(a(),b())
})

test('A surface call brings three dolphins through the moving ocean in both directions',async()=>{
 const {leapTrack,passage}=await import('../src/breach.js')
 const origin=V3(8,1.2,-216)
 for(const i of [0,1,2]){
   for(const yaw of [0,.7,4.3]){
     let last=leapTrack(origin,yaw,10.85,i,0),crossings=0
     let wasAir=false
     for(let n=1;n<=passage*120;n++){
        const t=n/120
        const p=leapTrack(origin,yaw,10.85,i,t)
        assert(p.distanceTo(last)<.122)
        const air=p.y>waterY(p.x,p.z,t+42)
        if(wasAir!==air)crossings++
        last=p;wasAir=air
     }
     assert.equal(crossings,4)
     assert.equal(wasAir,false)
   }
 }
})
