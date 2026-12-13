import * as T from 'three'
import {U, V3, shader} from './light.js'
import {Medusae} from './medusae.js'
import {clamp, sin, cos, DEG} from './math.js'

// Keep the live ocean frozen while an individual animal is examined.
export class FieldGuide {
  constructor(o){
    this.o=o
    this.scene=new T.Scene()
    this.meshes={}
    this.cam=new T.PerspectiveCamera(34,1,.08,28)
    this.cam.position.z=4
    this.r=new T.WebGLRenderer({antialias:true,alpha:true})
    this.r.setClearColor(0,0)
    this.canvas=this.r.domElement
    this.canvas.ariaLabel='拖动旋转生物，滚轮缩放'
    this.transform=new T.Object3D()
    const el=this.canvas
    el.onpointerdown=e=>{
      this.drag=e.pointerId;this.x=e.clientX;this.y=e.clientY;el.setPointerCapture(e.pointerId)
    }
    el.onpointermove=e=>{
      if(e.pointerId!==this.drag)return
      this.yaw+=(e.clientX-this.x)*.014
      this.tilt=clamp(this.tilt+(e.clientY-this.y)*.013,-1.5,1.5)
      this.x=e.clientX;this.y=e.clientY
    }
    el.onlostpointercapture=()=>{this.drag=null}
    el.onwheel=e=>{
      e.preventDefault()
      this.zoom=clamp(this.zoom-e.deltaY*.0013,.64,1.8)
    }
    el.ondblclick=()=>this.orient()
  }
  orient(){
    this.yaw=this.flat?-.5:-1.12
    this.tilt=this.flat?.71:this.id==='turtle'?.34:this.id==='whale'?-.18:.129
    this.zoom=1
  }
  build(id){
    const jelly=id==='jelly'
    const src=jelly?this.o.parts.find(k=>k instanceof Medusae).batches[0]:this.o.fauna.groups[id][0]
    const m=src.material
    const uniforms={...m.uniforms,uEye:U(this.cam.position),uShadowMix:U(0),uShadow:U(null),
      uSun:U(V3(-.485,.78,.393).normalize()),uT:U(0),uCaustic:U(null),
      uKelps:U(0),uTrench:U(0),uGlow:U(.16),uPulse:U(new T.Vector4(0,0,0,-100))}
    const frag=jelly
      ?m.fragmentShader.replace('vec4(clamp(rgb,0.,5.),1.)','vec4(sqrt(max(vec3(0.),rgb))*.66,clamp(emission,0.,.64))')
      :m.fragmentShader.replace('vec4(fogged(light,vPos),1.)','vec4(sqrt(max(vec3(0.),light*1.24)),1.)')
    const mat=shader(uniforms,m.vertexShader,frag,{side:T.DoubleSide,defines:{...m.defines},vertexColors:jelly,
      depthWrite:!jelly,transparent:jelly,forceSinglePass:true,blending:jelly?T.AdditiveBlending:T.NormalBlending,
      premultipliedAlpha:jelly})
    const mesh=new T.InstancedMesh(src.geometry,mat,1)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(jelly?[.55,.39,1.91]:[.3,.63,0]),3)
    mesh.frustumCulled=false
    this.scene.add(mesh)
    return mesh
  }
  show(id,slot){
    if(this.mesh)this.mesh.visible=false
    this.id=id
    this.flat=['ray','manta'].includes(id)
    this.orient()
    this.mesh=this.meshes[id]??=this.build(id)
    this.mesh.visible=true
    this.slot=slot
    slot.append(this.canvas)
    this.last=0;this.draw(performance.now())
  }
  draw(ts){
    if(!this.canvas.isConnected||ts-this.last<23)return
    this.last=ts
    const w=this.slot.clientWidth,h=this.slot.clientHeight,ratio=Math.min(2,Math.max(1.35,devicePixelRatio*this.slot.getBoundingClientRect().width/Math.max(w,1)))
    if(!w||!h)return
    const W=Math.floor(w*ratio),H=Math.floor(h*ratio)
    if(this.canvas.width!==W||this.canvas.height!==H){
      this.r.setSize(W,H,false)
      this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
    }
    const t=ts*.001
    const obj=this.transform,id=this.id
    const jelly=id==='jelly'
    const k=jelly?.74:this.flat?.98:id==='turtle'?.9:id==='whale'?1.48:['shark','dolphin','silver'].includes(id)?1.63:['idol','lion'].includes(id)?1.09:1.29
    const d=Math.min(k,this.cam.aspect*(jelly?.83:.91))
    obj.position.set(0,(jelly?.29:id==='whale'||id==='turtle'?.097:0)+.043*sin(t*.95),0)
    obj.rotation.set(this.tilt+.042*cos(t*.58),this.yaw+.12*sin(t*.42),.018*sin(t*1.55),'XYZ')
    obj.scale.setScalar(this.zoom*d)
    obj.updateMatrix()
    const mesh=this.mesh
    mesh.setMatrixAt(0,obj.matrix);mesh.instanceMatrix.needsUpdate=true
    mesh.material.uniforms.uT.value=t*.71
    this.r.render(this.scene,this.cam)
  }
}
