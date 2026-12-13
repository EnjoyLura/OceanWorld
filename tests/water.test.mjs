import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {PlaneGeometry} from 'three'
import {pack,unpack} from '../scripts/codec.mjs'
import {KeelTrack} from '../src/wake.js'
import {gridTransition,detailTransition} from '../src/transitions.js'
import {Swimmer} from '../src/swimmer.js'
import {defaults} from '../src/progress.js'
import {DEG} from '../src/math.js'

const close=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const still={forward:0,side:0,lift:0,fast:false,pan:0,tilt:0}

test('All bit alignments of the game archive round-trip without raw HTML markup',()=>{
 for(const n of [...Array.from({length:65},(_,i)=>i),1023,8191,16384,131073]){
    const bytes=randomBytes(n),text=Buffer.from(pack(bytes)).toString('ascii')
    assert(!/[<>&\s]/.test(text))
    assert.equal(text.length,Math.ceil(8*n/13)*2)
    assert.deepEqual(Buffer.from(unpack(text,n)),bytes)
 }
 for(const invalid of ['<x','x&','x>','a ','xx','~~','x字'])assert.throws(()=>unpack(invalid,1))
 assert.throws(()=>unpack('!!',2))
 assert.throws(()=>unpack('!',1))
})
test('Bobbing and turning at rest never create a trail',()=>{
 const swimmer=new Swimmer(),track=new KeelTrack()
 swimmer.place([8,1.4,-216,0,0])
 for(let i=0;i<480;i++){
   swimmer.step({...still,pan:1,tilt:Math.sin(i/27)},1/60,i/60,defaults)
   track.advance(swimmer.pos.x,swimmer.pos.z,1/60)
   assert.equal(track.strength,0)
 }
 assert.equal(track.distance,0)
 assert.equal(track.points.length,1)
 assert(swimmer.yaw>12)
})
test('The trail depends on distance, with consistent energy and shape across frame rates',()=>{
 for(const fps of [15,24,30,60,90,144]){
   const t=new KeelTrack()
   for(let i=0;i<=5*fps;i++)t.advance(12+6.6*i/fps,35-8.8*i/fps,1/fps)
   close(t.distance,55)
   close(t.strength,1)
   assert(t.points.length<=84)
   for(const d of [-1.8,0,.07,.3,.9,6.43,15.7]){
     const {x,z}=t.at(d,{})
     close(x,45-.6*d);close(z,-9+.8*d)
   }
   t.advance(t.x,t.z,0)
   close(t.strength,1)
   t.advance(t.x,t.z,1/fps)
   assert.equal(t.strength,0)
 }
})
test('The wake follows a curved route and clears on a cut or discontinuity',()=>{
 const w=new KeelTrack()
 for(let i=0;i<=480;i++)w.advance(15*Math.sin(i/180),15*Math.cos(i/180),1/60)
 for(const d of [.04,1,5,8,14]){
   const p=w.at(d,{})
   close(p.x,15*Math.sin(480/180-d/15),.001)
   close(p.z,15*Math.cos(480/180-d/15),.001)
 }
 assert(w.strength>.7)
 w.advance(-160,40,1/60)
 assert.equal(w.distance,0);assert.equal(w.strength,0)
 w.advance(-160,40.17,1/60)
 assert(w.strength>0)
 w.advance(-160,40.32,1/60,true)
 assert.equal(w.strength,0)
})
test('The surface chase camera allows looking down at the wake and deliberate dives',()=>{
 const p=new Swimmer()
 const opts={...defaults,follow:true}
 p.place([8,1.45,-216,0,-36])
 for(let i=0;i<80;i++)p.step({...still,forward:1},1/60,i/60,opts)
 assert(p.surface);close(p.pitch,-36*DEG)
 p.step({...still,lift:-1},1/60,2,opts)
 assert(!p.surface)
 p.place([8,1.45,-216,0,-62])
 p.step({...still,forward:1},1/60,2,opts)
 assert(!p.surface)
})
test('Fine geometry converges to the next coarser surface and preserves the coarsest mesh',()=>{
 for(const convert of [gridTransition,detailTransition]){
    const meshes=[8,4,2].map(n=>{
      const plane=new PlaneGeometry(4,4,n,n)
      plane.userData.grids=[[0,n+1,n,false]]
      if(n===8)plane.translate(0,0,1)
      return plane
    })
    convert(meshes)
    for(const mesh of meshes){
      const {position,aParent,aParentN}=mesh.attributes
      assert.equal(aParent.count,position.count)
      for(let i=0;i<position.count;i++){
        close(aParent.getX(i),position.getX(i))
        close(aParent.getY(i),position.getY(i))
        close(aParent.getZ(i),0)
        close(aParentN.getZ(i),1)
      }
    }
    assert.equal(meshes[2].attributes.aParent,meshes[2].attributes.position)
 }
})
test('Photo mode keeps its lens stable over the wake, with intentional ascent and dive',()=>{
 const p=new Swimmer()
 p.place([8,5.7,-216,146,-32],.36)
 const step=(input,n=120)=>{for(let i=0;i<n;i++)p.step({...still,...input},1/60,10,defaults,true)}
 step({pan:1})
 close(p.pos.x,8);close(p.pos.y,5.7);close(p.pos.z,-216)
 step({lift:1,fast:true})
 close(p.pos.y,15)
 step({lift:-1,fast:true},182)
 assert(p.pos.y<0)
 step({},120)
 const stationary=p.pos.y
 step({pan:-1})
 close(p.pos.y,stationary)
})
