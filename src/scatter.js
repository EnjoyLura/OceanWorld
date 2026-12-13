import * as T from 'three'
import {max,min,sq,smooth,clamp} from './math.js'
import {V3} from './light.js'

const identity=new T.Quaternion()
const up=V3(0,1,0),q=new T.Quaternion()
const scratch=new T.Matrix4(),sc=V3()
export function align(y,angle=0){
 return new T.Quaternion().setFromUnitVectors(up,y).multiply(q.setFromAxisAngle(up,angle))
}
class Batch {
 constructor(field,geometry,material,options={}){
  this.field=field
  this.geo=Array.isArray(geometry)?geometry:[geometry]
  this.material=material
  this.color=options.color??true
  this.cast=options.cast??true
  this.rock=!!options.rock
  this.far=options.far??55
  this.lod=options.lod??[7,21]
  this.radius=options.radius??1.2
  this.morph=!!this.geo[0].attributes.aParent
  const list=()=>({count:0,items:[],mesh:null,cap:0})
  this.draws=this.geo.map(list)
  this.casters=this.cast?list():null
  this.shadowLevel=Math.min(this.rock?1:2,this.geo.length-1)
 }
 mesh(draw,level,shadow=false){
   const {scene}=this.field.o
   if(draw.count>draw.cap){
     draw.cap=Math.max(12,Math.ceil(draw.count*1.6))
     if(draw.mesh){
       scene.remove(draw.mesh)
       draw.mesh.dispose()
       if(draw.blend)draw.mesh.geometry.dispose()
     }
     const geometry=this.geo[level]
     if(this.morph&&!shadow){
       draw.blend=new T.InstancedBufferAttribute(new Float32Array(2*draw.cap),2).setUsage(T.DynamicDrawUsage)
       geometry.setAttribute('aBlend',draw.blend)
     }
     const mesh=draw.mesh=new T.InstancedMesh(geometry,this.material,draw.cap)
     if(this.color&&!shadow)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*draw.cap),3)
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
     mesh.layers.set(shadow?1:4)
     mesh.frustumCulled=false
     scene.add(mesh)
   }
   const mesh=draw.mesh
   if(mesh){
     mesh.count=draw.count;mesh.visible=draw.count>0
     if(mesh.visible){
       const m=mesh.instanceMatrix.array,c=mesh.instanceColor?.array
       for(let i=0;i<draw.count;i++){
         let entry=draw.items[i]
         m.set(entry.m,i*16)
         if(draw.blend)draw.blend.setXY(i,entry.blend,entry.fade)
         if(c){c[3*i]=entry.r;c[3*i+1]=entry.g;c[3*i+2]=entry.b}
       }
       if(draw.blend){
          draw.blend.clearUpdateRanges();draw.blend.addUpdateRange(0,mesh.count*2)
          draw.blend.needsUpdate=true
       }
       mesh.instanceMatrix.clearUpdateRanges()
       mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
       mesh.instanceMatrix.needsUpdate=true
       if(c){mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,mesh.count*3);mesh.instanceColor.needsUpdate=true}
     }
   }
 }
 add(p,rot=identity,size=1,c=[1,1,1]){
  if(typeof size==='number')size=sc.setScalar(size)
  const m=new Float32Array(scratch.compose(p,rot,size).elements)
  const scale=max(size.x,size.y,size.z)
  const radius=scale*this.radius
  // Keep monuments, kelp and reef walls to the optical horizon. Only the
  // smallest props recede into their substrate, over a wide distance interval.
  const range=this.morph?min(this.far,45+66*radius):this.far
  this.field.insert({x:p.x,y:p.y,z:p.z,m,r:c[0],g:c[1],b:c[2],scale,batch:this,radius,range,blend:0,fade:1})
 }
}
export class Scatter {
 constructor(o){
  this.o=o;this.grid=new Map();this.batches=[]
  this.frustum=new T.Frustum()
  this.mat=new T.Matrix4()
  this.sphere=new T.Sphere()
  this.prev=V3(1000,0,0)
  this.dir=V3()
  this.face=V3()
 }
 batch(geo,mat,options){
   const b=new Batch(this,geo,mat,options)
   this.batches.push(b)
   return b
 }
 insert(s){
   const ix=Math.floor(s.x/20),iz=Math.floor(s.z/20),key=ix+512*iz
   if(!this.grid.has(key))this.grid.set(key,{x:ix*20+10,z:iz*20+10,items:[],far:0})
   const cell=this.grid.get(key)
   cell.items.push(s)
   cell.far=max(cell.far,s.range+s.radius)
 }
 update(){
  const {cam,quality}=this.o,p=cam.position
  cam.getWorldDirection(this.face)
  const tier=quality===0&&this.o.scale<.8?-1:quality
  const resize=this.wasAir!==this.o.lastAir||cam.fov!==this.fov||cam.aspect!==this.aspect||this.lastQuality!==tier
  const shadowRefresh=this.o.lastShadow.distanceToSquared(p)>=5.6||this.lastQuality!==tier
  if(!resize&&!shadowRefresh&&this.prev.distanceToSquared(p)<.0001&&this.dir.dot(this.face)>.999993)return
  this.prev.copy(p);this.dir.copy(this.face);this.lastQuality=tier
  this.wasAir=this.o.lastAir
  this.fov=cam.fov;this.aspect=cam.aspect
  this.frustum.setFromProjectionMatrix(this.mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const k=[.28,.43,.72,1][tier+1]*clamp(.637/Math.tan(this.fov*Math.PI/360),.84,2.4)
  const sphere=this.sphere
  for(const b of this.batches){
    for(const d of b.draws)d.count=0
    if(shadowRefresh&&b.cast)b.casters.count=0
  }
  for(const cell of this.grid.values()){
   if(sq(cell.x-p.x)+sq(cell.z-p.z)>sq(cell.far+16))continue
   for(const s of cell.items){
     const b=s.batch
     const d2=sq(s.x-p.x)+sq(s.z-p.z)+sq(s.y-p.y)
     if(d2>sq(s.range+s.radius))continue
     // Shadow geometry is independent of the view direction and detail tiers.
     if(shadowRefresh&&b.cast&&d2<sq(43+s.radius)&&s.radius>(tier<1?.58:.15)){
       const a=b.casters
       a.items[a.count++]=s
     }
     if(this.wasAir&&d2>sq(39+s.radius))continue
     sphere.center.set(s.x,s.y,s.z)
     sphere.radius=s.radius+.28
     if(!this.frustum.intersectsSphere(sphere))continue
     const d=max(0,Math.sqrt(d2)-s.radius)
     const mul=k*clamp(.15+s.scale*.87,.19,2.24)
     const t=d/mul
     const lod=b.lod
     let level=0
     while(level+1<b.draws.length&&t>=lod[level])level++
     if(b.morph){
       const stop=lod[level]
       s.blend=level+1===b.draws.length?0:smooth(level?lod[level-1]*1.06:stop*.53,stop,t)
       s.fade=s.range>=110?1:1-smooth(s.range*.72,s.range,d)
       if(s.fade<.002)continue
     }
     const draw=b.draws[level]
     draw.items[draw.count++]=s
   }
  }
  for(const b of this.batches){
    b.draws.forEach((d,i)=>b.mesh(d,i))
    if(shadowRefresh&&b.cast)b.mesh(b.casters,b.shadowLevel,true)
  }
 }
}
