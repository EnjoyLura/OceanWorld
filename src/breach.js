import {V3} from './light.js'
import {splashes} from './spray.js'
import {waterY} from './route.js'
import {radius} from './shore.js'
import {PI,cos,sin,smooth} from './math.js'

// One transverse pass just ahead of the caller, then a wider return arc.
// The links into the dive are tangent to the airborne parabola at sea level.
const turn=6.74
export const passage=13.5
const pod=[
 {delay:2.04,reach:0,high:2.24,beam:16.2,size:2.99},
 {delay:2.48,reach:3.85,high:2.66,beam:18.1,size:3.19},
 {delay:2.84,reach:1.68,high:1.94,beam:15.2,size:2.54}
]
export function leapTrack(origin,yaw,range,i,t,out=V3()){
 const d=pod[i],a=(t-d.delay)*PI/turn
 const second=t>d.delay+turn*.5
 const local=t-d.delay-(second?turn:0)
 const f=range+d.reach+(1-cos(a))*4.8
 const u=d.beam*sin(a)+.28-i*.28
 const h=d.high*(second?.91:1)-4.905*local*local
 const y=h>=0?h:3.1*Math.tanh(h/3.1)
 return out.set(origin.x+f*sin(yaw)+u*cos(yaw),y,origin.z-f*cos(yaw)+u*sin(yaw))
}
function safe(origin,yaw,r){
 const p=V3()
 if(Math.hypot(origin.x-148,origin.z-11)>83)return true
 for(let i=0;i<3;i++){
   for(let n=0;n<=64;n++){
     leapTrack(origin,yaw,r,i,passage*n/64,p)
     if(radius(p.x,p.z)<1.35)return false
   }
 }
 return true
}
export class Dolphins{
 constructor(o,sound){
   this.o=o;this.sound=sound
   this.start=-100;this.elapsed=100
   this.origin=V3();this.p=V3();this.dir=V3();this.tmp=V3()
   this.rings=o.g.uRipples.value
   this.impacts=[]
   this.spray=splashes(o)
 }
 get active(){return this.elapsed<passage}
 stop(){
   this.start=-100;this.elapsed=100
   this.spray.visible=false
   this.o.g.uFoaming.value=0
 }
 call(pilot,time){
   if(this.active)return false
   this.origin.copy(pilot.pos)
   this.yaw=pilot.yaw
   this.range=[10.85,8.25,13.5].find(r=>safe(this.origin,this.yaw,r))
   if(!this.range)return false
   this.start=time;this.elapsed=0
   this.impacts.length=0
   // Intersect the moving surface instead of firing the spray on a fixed timer.
   for(let pass=0;pass<2;pass++)for(let i=0;i<3;i++){
     const peak=pod[i].delay+turn*pass
     for(const s of [-1,1]){
       let inside=0,outside=1.05
       const v=V3()
       for(let k=0;k<12;k++){
          const d=(inside+outside)/2,t=peak+d*s
          leapTrack(this.origin,this.yaw,this.range,i,t,v)
          if(v.y>waterY(v.x,v.z,time+t))inside=d
          else outside=d
       }
       const at=peak+s*inside
       leapTrack(this.origin,this.yaw,this.range,i,at,v)
       const velocity=leapTrack(this.origin,this.yaw,this.range,i,at+.008)
         .sub(leapTrack(this.origin,this.yaw,this.range,i,at-.008)).multiplyScalar(62.5)
       this.impacts.push({at,atPoint:v,velocity,scale:pod[i].size/2.99,played:false,slot:i*2+(s===1?1:0)})
     }
   }
   this.sound.event('call')
   return true
 }
 update(time){
   if(!this.active)return
   const t=this.elapsed=time-this.start
   if(t>=passage||t<0){this.stop();return}
   const o=this.o
   for(let i=0;i<3;i++){
     const d=pod[i],p=this.p,dir=this.dir
     const track=(t,out)=>leapTrack(this.origin,this.yaw,this.range,i,t,out)
     track(t,p)
     track(t+.016,dir).sub(track(t-.016,this.tmp)).normalize()
     p.y-=smooth(10.55,13.5,t)*4.15+(1.-smooth(0,.86,t))*2.9
     o.g.uVisitors.value[i].set(p.x,p.y,p.z,d.size)
     const bank=sin(3.6*t+i*1.24)*.182
     o.fauna.show('dolphin',p,dir,d.size,bank,i*1.64,.44+i*.19,time)
   }
   this.rings.forEach(r=>r.z=-10)
   let foaming=false
   for(const event of this.impacts){
     const age=t-event.at,v=event.atPoint
     if(age<-.139||age>2.96)continue
     const {velocity:u,slot,scale}=event
     this.rings[slot].set(v.x,v.z,age+.139,v.y)
     o.g.uJets.value[slot].set(u.x,u.z,u.y,scale)
     foaming=true
     if(age>-.064&&!event.played){
       event.played=true
       const volume=(1.-smooth(8,49,o.cam.position.distanceTo(v)))*(o.lastAir?.17:.075)
       this.sound.source('splash','effects',volume,1.14+.053*event.slot)
     }
   }
   this.spray.visible=foaming&&o.lastAir
   o.g.uFoaming.value=this.spray.visible?1:0
 }
}
