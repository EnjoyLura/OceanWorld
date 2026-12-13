// Development-only second camera track. The moving calf uses exactly the
// live pilot, chase camera, keel history and ocean. No sprites or recorded video.
import {cruise} from './route.js'
import {DEG,sin,cos,smooth,mix,atan2,ang} from './math.js'
import {Dolphins} from './breach.js'
import {Swimmer} from './swimmer.js'
import {Follow} from './follow.js'
import {defaults} from './progress.js'

export const shot={jumpStart:26.5,callTime:10,callPose:[98,1.4,39,58,6],ascent:10,surfaceTime:51.6}

export class Showcase{
 constructor(o){
   this.o=o
   this.follow=new Follow(o)
   this.pilot=new Swimmer(o.reef.solids)
   this.prefs={...defaults,follow:true,tilt:true}
   this.dolphins=o.fauna.visitors=new Dolphins(o,{event(){},source(){}})
   this.section=-1;this.last=0
   o.rider.enabled=false
 }
 ride(u){
   const pilot=this.pilot
   if(this.cut){
     pilot.place([63,1.45,-85,148,-10])
     pilot.bob=0
     this.cursor=0;this.now=5
     this.pose=pilot.pose(this.prefs)
     this.chase=this.follow.view(this,0)
     this.cut=false
   }
   while(this.cursor<u){
     const dt=Math.min(1/90,u-this.cursor)
     const a=this.cursor+=dt
     const target=atan2(148-pilot.pos.x,pilot.pos.z-11)
     const direction=(148-10*smooth(0,1.3,a)+16*smooth(1.9,4.6,a)-45*smooth(4.98,7.21,a)+21*smooth(7.4,9.2,a))*DEG
     pilot.targetYaw=direction+ang(target-direction)*smooth(9.12,11.5,a)
     pilot.targetPitch=(-10-8*smooth(1.2,3.6,a)+14*smooth(8.65,11.3,a))*DEG
     this.now=5+a
     const forward=Number(a>.9&&a<9.46)
     pilot.step({side:0,lift:0,pan:0,tilt:0,forward,fast:a>2.11},dt,this.now,this.prefs)
     this.pose=pilot.pose(this.prefs)
     this.chase=this.follow.view(this,dt)
   }
   const f=this.follow
   const blend=smooth(3.45,6.58,u)*(1.-smooth(7.34,10.47,u))
   if(blend===0)return this.chase
   // A short crane move exposes both arms of the wake during the turn.
   const yaw=f.yaw+(-28+42*smooth(4.5,8.6,u))*DEG
   const x=f.pivot.x-9.5*sin(yaw),z=f.pivot.z+9.5*cos(yaw)
   const camera=[x,13.1,z,yaw/DEG,-64.7,1.05*sin(u),58]
   return camera.map((value,i)=>mix(this.chase[i],value,blend))
 }
 frame(t){
   const o=this.o
   const id=t<5.5?0:t<shot.ascent?1:t<15?2:t<shot.jumpStart?3:4
   const cut=id!==this.section||t<this.last
   const dt=cut?0:Math.min(.1,t-this.last)
   this.last=t;this.section=id
   let pose,time
   if(cut){
     this.follow.disable();this.dolphins.stop()
     this.cut=true
     o.listener=null
   }
   if(id===0){
     time=t+9.6
     pose=cruise(time)
   }else if(id===1){
     const u=t-5.5
     time=.17+u
     pose=[-89+.47*u,-11.43+.085*u,-22.63-.55*u,18+2.4*u,1.6+.48*u,-.51*cos(u*.74),62]
   }else if(id===2){
     time=t-shot.ascent+shot.surfaceTime
     pose=cruise(time)
   }else if(id===3){
     pose=this.ride(t-15)
     time=this.now
     o.listener=this.pilot.pos
   }else{
     const u=t-shot.jumpStart
     if(cut){
       this.pilot.place(shot.callPose)
       if(!this.dolphins.call(this.pilot,shot.callTime))throw Error('No open water for the leap')
     }
     const slide=.48*(u-2.41),drift=.41*u-.83
     time=shot.callTime+u
     pose=[98+.53*slide+.848*drift,1.56+.14*sin(time*1.81),39+.848*slide-.53*drift,58-.82*slide,4.1+.66*cos(u),-.65*sin(.89*u),60]
   }
   o.setView(pose)
   o.render(time,dt,cut)
 }
}
