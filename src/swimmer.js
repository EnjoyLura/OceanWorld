import {V3} from './light.js'
import {DEG,ang,clamp,damp,smooth,abs,mix,sin,cos,max,min,hypot} from './math.js'
import {waterY,floorY,LIMIT} from './route.js'
export class Swimmer{
 constructor(solids){
   this.collision=solids
   this.pos=V3()
   this.v=V3()
   this.want=V3()
   this.last=V3()
   this.surge=0
   this.speed=0
   this.roll=0
   this.bob=0
   this.edge=false
 }
 place([x,y,z,yaw=0,pitch=0],clearance=.59){
   this.pos.set(x,y,z)
   this.yaw=this.targetYaw=yaw*DEG
   this.pitch=this.targetPitch=clamp(pitch,-87,87)*DEG
   this.surface=y>=-.06
   this.v.set(0,0,0)
   this.surge=0;this.speed=0;this.roll=0
   this.collision?.resolve(this.pos,clearance)
 }
 look(dx,dy){
   this.targetYaw+=dx
   this.targetPitch=clamp(this.targetPitch+dy,-1.531,1.531)
 }
 state(){return [...this.pos.toArray(),this.yaw/DEG,this.pitch/DEG]}
 step(input,dt,t,opts,photo=false){
   const p=this.pos
   this.last.copy(p)
   const {side,forward,lift,fast,pan,tilt}=input
   this.look(pan*dt*1.63*opts.look/100,tilt*dt*1.4*opts.look/100*(opts.invert?-1:1))
   const delta=ang(this.targetYaw-this.yaw)
   this.yaw+=delta*(1-Math.exp(-21*dt));this.pitch=damp(this.pitch,this.targetPitch,21,dt)
   this.roll=damp(this.roll,clamp(-side*.038-delta*.145,-.083,.083),6.5,dt)
   const cy=cos(this.yaw),sy=sin(this.yaw),cp=cos(this.pitch),sp=sin(this.pitch)
   // A photo starts at the actual lens position. Buoyancy and surface
   // snapping only belong to the live swimmer, never to the frozen camera.
   if(photo||this.surface&&(lift<-.1||sp*forward<(opts.follow?-.779:-.258)&&lift<=0))this.surface=false
   const maxSpeed=photo?(fast?5.5:2.38):fast?11.4:5.42
   const f=this.surface||abs(lift)>.2&&abs(forward)<.05?1:cp
   this.want.set(cy*side+sy*forward*f,lift+(this.surface?0:sp*forward),sy*side-cy*forward*f)
   this.want.clampLength(0,1).multiplyScalar(maxSpeed)
   this.v.lerp(this.want,1-Math.exp(-(photo?10.7:4.83)*dt))
   if(this.v.lengthSq()<.000002)this.v.set(0,0,0)
   const steps=Math.max(1,Math.ceil(dt/.018))
   this.edge=false
   for(let i=0;i<steps;i++){
      const h=dt/steps
      p.addScaledVector(this.v,h)
      const wave=waterY(p.x,p.z,t)
      if(!photo&&!this.surface&&this.want.y>.13&&p.y>-.41+wave*.42)this.surface=true
      if(photo){
        if(p.y>15){p.y=15;this.v.y=Math.min(0,this.v.y)}
      }else if(this.surface){
        const level=1.34+wave*.58
        p.y=damp(p.y,level,4.44,h)
        this.v.y=Math.min(0,this.v.y)
        p.y=min(level+.41,p.y)
      }else if(this.want.y<-.09&&p.y>-.57){
        p.y-=h*max(.0,3.4+this.v.y)
      }else if(this.want.y<.13&&p.y>-.57){
        p.y=damp(p.y,-.87,5.1,h)
      }
      p.x=clamp(p.x,-LIMIT.x,LIMIT.x);p.z=clamp(p.z,-84-LIMIT.r,-84+LIMIT.r)
      if(abs(p.x)>LIMIT.x-2||abs(p.z+84)>LIMIT.r-2)this.edge=true
      this.collision?.resolve(p,photo?.38:.62,this.v)
   }
   this.speed=this.v.length()
   this.surge=damp(this.surge,fast?smooth(4.2,10.,this.speed):0,4,dt)
   this.bob+=dt*(1.12+this.speed*.28)
   return p.distanceTo(this.last)
 }
 pose(prefs,photo=false){
   const v=this.state()
   if(!photo&&prefs.tilt){
     v[1]+=sin(this.bob)*(.032+.044*min(1,this.speed*.125))
     v[4]+=.26*cos(this.bob)
   }
   return [...v,photo||!prefs.tilt?0:this.roll/DEG+sin(this.bob*.61)*.263,65+this.surge*7.]
 }
}
