import * as T from 'three'
import {animalMaterial,species} from './animals.js'
import {U,V3} from './light.js'
import {DEG,clamp,damp,smooth,sin,cos,min,max,abs,ang} from './math.js'
import {Wake} from './wake.js'
import {waterY} from './route.js'

// A flexible chase boom shortens as it approaches rock or the sea bed.
// A separate pose lets the tail finish each stroke as the swimmer turns.
export class Follow {
 constructor(o){
    this.o=o;this.wake=new Wake(o)
    const mat=animalMaterial(o,species.whale)
    mat.defines.CALF=1
    Object.assign(mat.uniforms,{uStroke:U(0),uPower:U(0),uBend:U(0)})
    const m=this.calf=new T.InstancedMesh(o.assets.whale.geo[0],mat,1)
    m.instanceColor=new T.InstancedBufferAttribute(new Float32Array([0,.6,0]),3)
    m.frustumCulled=false;m.visible=false;m.layers.enable(4)
    o.scene.add(m)
    this.dir=V3();this.up=V3()
    this.sample=V3();this.corrected=V3();this.camera=V3()
    this.pivot=V3();this.model=new T.Object3D()
    this.arm=0;this.phase=0;this.init=false
 }
 disable(){
    this.calf.visible=false;this.init=false;this.wake.clear()
    this.o.g.uCalf.value.set(0,0,0,0)
 }
 view(g,dt){
    const pose=g.pose,o=g.o,p=g.pilot,pos=p.pos,model=this.model
    const immediate=!this.init||g.cut
    this.init=true
    const w=waterY(pos.x,pos.z,g.now)
    const air=p.surface&&pos.y>w-.08
    const horizontal=Math.min(1,Math.hypot(p.v.x,p.v.z)/5)
    this.pivot.copy(pos)
    this.pivot.y=air?w-.18:Math.min(w-.38,pos.y)
    const heading=p.yaw
    const pitch=air?clamp(p.pitch,-.925,.71):p.pitch
    // On the surface free look orbits the resting calf. Only actual swimming
    // changes its water heading, so turning the camera cannot spin the wake.
    const course=Math.atan2(p.v.x,-p.v.z)
    const bodyYaw=air?(horizontal>.046?course:immediate?heading:this.yaw):
        heading+clamp(ang(course-heading),-.75,.75)*horizontal*.72
    const tilt=Math.atan2(p.v.y,(Math.hypot(p.v.x,p.v.z)+.002))
    const boatPitch=air?Math.atan2(waterY(pos.x+1.34*sin(bodyYaw),pos.z-1.34*cos(bodyYaw),g.now)-waterY(pos.x-1.34*sin(bodyYaw),pos.z+1.34*cos(bodyYaw),g.now),3.72):0
    const bodyPitch=air?boatPitch:p.pitch+clamp(tilt-p.pitch,-.89,.89)*smooth(.52,4.2,p.speed)*.72
    if(immediate){this.yaw=bodyYaw;this.pitch=bodyPitch;this.bank=0;this.power=0}
    this.yaw+=ang(bodyYaw-this.yaw)*(1.-Math.exp(-7.42*dt))
    this.pitch=damp(this.pitch,bodyPitch,5.8,dt)
    const bend=clamp(ang(this.yaw-(air?bodyYaw:heading))*1.7,-1,1)
    this.bank=damp(this.bank,bend*.32-(air?0:p.roll*.89),5.3,dt)
    this.power=damp(this.power,smooth(0,10,p.speed),6,dt)
    this.phase+=dt*(1.65+3.7*this.power)
    const params=this.calf.material.uniforms
    params.uStroke.value=this.phase
    params.uPower.value=this.power
    params.uBend.value=bend
    const length=air?6.85:5.98+1.03*p.surge
    const boom=length*(1.+.22*smooth(1.2,.49,o.cam.aspect))
    this.dir.set(sin(heading)*cos(pitch),sin(pitch),-cos(heading)*cos(pitch))
    this.up.set(-sin(heading)*sin(pitch),cos(pitch),cos(heading)*sin(pitch))
    const aim=this.camera.copy(this.pivot).addScaledVector(this.dir,-boom)
    aim.addScaledVector(this.up,air?2.75:2.5)
    const shift=.856*cos(pitch)
    aim.x+=cos(heading)*shift
    aim.z+=sin(heading)*shift
    const wave=waterY(aim.x,aim.z,g.now)
    if(air)aim.y=clamp(aim.y,1.18+wave*.46,7.6)
    else aim.y=Math.min(aim.y,wave-.42)
    const lengthMax=this.pivot.distanceTo(aim)
    let safe=lengthMax
    const s=this.sample,c=this.corrected
    for(let d=.41;d<lengthMax+.354;d+=.355){
       s.lerpVectors(this.pivot,aim,min(1,d/lengthMax))
       c.copy(s)
       o.reef.solids.resolve(c,.36)
       if(c.distanceToSquared(s)>.00005){safe=Math.max(0,d-.472);break}
    }
    this.arm=immediate?safe:min(safe,damp(this.arm,safe,3.71,dt))
    this.calf.visible=this.arm>2.82
    if(air)this.wake.update(this.pivot,dt,g.now,immediate)
    else this.wake.clear()
    if(air&&this.calf.visible)o.g.uCalf.value.set(pos.x,pos.z,sin(this.yaw),-cos(this.yaw))
    else o.g.uCalf.value.set(0,0,0,0)
    if(!this.calf.visible)return pose
    this.camera.lerpVectors(this.pivot,aim,this.arm/lengthMax)
    model.position.copy(this.pivot)
    model.rotation.set(-this.pitch,Math.PI-this.yaw,-this.bank,'YXZ')
    model.scale.setScalar(2.31)
    model.updateMatrix()
    this.calf.setMatrixAt(0,model.matrix);this.calf.instanceMatrix.needsUpdate=true
    const target=this.sample.copy(this.pivot).sub(this.camera)
    const focus=Math.atan2(target.y,Math.hypot(target.x,target.z))/DEG
    const yAngle=air?clamp(focus+10.6+p.pitch/DEG*.23,-79,38):focus+8.5
    return [...this.camera.toArray(),pose[3]-Math.atan2(shift,Math.hypot(target.x,target.z))*.87/DEG,yAngle,pose[5]*.48,pose[6]]
 }
}
