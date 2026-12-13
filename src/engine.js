import * as T from 'three'
import {globals,V3} from './light.js'
import {sea,projector} from './sea.js'
import {Finish} from './post.js'
import {DEG,smooth,clamp,abs,hypot} from './math.js'
import {waterY} from './route.js'
export class Ocean {
 constructor(canvas,assets){
   this.canvas=canvas
   this.renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',stencil:false,antialias:false,depth:true,preserveDrawingBuffer:false})
   const r=this.renderer
   r.setClearColor(new T.Color(0,0,0),1)
   r.info.autoReset=false
   const gl=r.getContext()
   this.maxTextureSize=Math.min(r.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
   this.hdr=!!r.extensions.get('EXT_color_buffer_float')
   const debug=gl.getExtension('WEBGL_debug_renderer_info')
   const adapter=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):''
   this.strong=/radeon rx|nvidia|geforce/i.test(adapter)
   this.software=/swiftshader|llvmpipe|software|microsoft basic|warp/i.test(adapter)
   this.assets=assets
   this.scene=new T.Scene()
   this.cam=new T.PerspectiveCamera(65,1,.054,1400)
   this.cam.rotation.order='YXZ'
   this.frustum=new T.Frustum();this.bounds=new T.Sphere();this.projection=new T.Matrix4()
   const g=this.g=globals(assets)
   g.uNear.value=this.cam.near;g.uFar.value=this.cam.far
   this.water=sea(this.scene,g)
   this.post=new Finish(g,this.hdr)
   this.caustic=projector(g,512)
   // Layer 4 is the world below the interface. It is drawn directly on
   // dives, and into a separate colour/depth pair for the view from above.
   const sub=this.subsea=new T.WebGLRenderTarget(4,4,{type:this.hdr?T.HalfFloatType:T.UnsignedByteType})
   sub.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
   this.highSea=this.water.geometry
   this.highGrid=this.caustic.grid.geometry
   this.lowSea=new T.PlaneGeometry(2,2,132,132)
   this.lowGrid=new T.PlaneGeometry(2,2,84,84)
   this.shadowScene()
   this.parts=[]
   this.quality=this.strong?2:1
   this.aa=this.strong
   this.scale=1
   this.time=0
   this.frame=0
   this.lastAir=false
   this.breachAt=-30
   this.setSize(innerWidth,innerHeight)
 }
 shadowScene(){
   const size=2048
   const c=this.sunCam=new T.OrthographicCamera(-34,34,34,-34,.5,192)
   c.layers.set(1)
   this.sunDepth=new T.WebGLRenderTarget(size,size)
   this.sunDepth.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
   this.g.uShadow.value=this.sunDepth.depthTexture
   this.shadowMaterial=new T.MeshDepthMaterial({side:T.DoubleSide})
   this.shadowMaterial.colorWrite=false
   this.lastShadow=V3(0,80,0)
 }
 shadows(){
   const c=this.sunCam,pos=this.cam.position,g=this.g,r=this.renderer
   const s=this.quality===0?1024:this.quality===1?2048:3072
   if(this.sunDepth.width!==s){this.sunDepth.setSize(s,s);g.uShadowStep.value=1/s;this.lastShadow.y=90}
   if(pos.distanceToSquared(this.lastShadow)<5.6)return
   this.lastShadow.copy(pos)
   const aim=pos.clone().round()
   c.position.copy(aim).addScaledVector(g.uSun.value,91)
   c.lookAt(aim)
   // Snap in light space so even a narrow sea fan casts a steady shadow as the camera travels.
   c.updateMatrixWorld()
   const step=68/s
   const origin=V3().applyMatrix4(c.matrixWorldInverse)
   c.translateX(origin.x-Math.round(origin.x/step)*step)
   c.translateY(origin.y-Math.round(origin.y/step)*step)
   c.updateMatrixWorld()
   g.uShadowMat.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
   r.setRenderTarget(this.sunDepth)
   this.scene.overrideMaterial=this.shadowMaterial
   r.render(this.scene,c)
   this.scene.overrideMaterial=null
 }
 setSize(w,h,ratio=null){
   const aspect=w/Math.max(1,h)
   const pixels=[1140000,2340000,this.strong?8294400:4400000][this.quality]
   const budget=Math.min(devicePixelRatio,2,Math.sqrt(pixels/Math.max(1,w*h)))*this.scale
   const pixelRatio=Math.min(ratio??budget,this.maxTextureSize/Math.max(w,h,1))
   this.width=Math.max(2,Math.round(w*pixelRatio));this.height=Math.max(2,Math.round(h*pixelRatio))
   this.renderer.setSize(this.width,this.height,false)
   this.cam.aspect=aspect
   this.g.uQuality.value=this.quality
   this.water.geometry=this.quality===0?this.lowSea:this.highSea
   this.caustic.grid.geometry=this.quality===0?this.lowGrid:this.highGrid
   this.post.set(this.width,this.height,this.quality,this.quality===2&&this.aa&&this.width*this.height<=(this.strong?8388608:4700000))
   const fraction=Math.min(1,[680,1080,2112][this.quality]/Math.max(this.width,this.height))
   this.subsea.setSize(Math.max(2,Math.round(this.width*fraction)),Math.max(2,Math.round(this.height*fraction)))
   // A depth attachment can otherwise be sampled at its old size by an
   // underwater frame before the first refraction pass following a resize.
   this.g.uSubsea.value=this.g.uSubseaZ.value=null
 }
 setView([x,y,z,yaw,pitch,roll=0,fov=65]){
   const c=this.cam
   c.position.set(x,y,z)
   c.rotation.set(pitch*DEG,-yaw*DEG,roll*DEG,'YXZ')
   c.fov=fov+Math.max(0,1.3-c.aspect)*15
   c.updateProjectionMatrix()
   c.updateMatrixWorld()
   this.g.uView.value.copy(c.matrixWorld)
   this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
   this.g.uInvProj.value.copy(c.projectionMatrixInverse)
   this.g.uEye.value.copy(c.position)
 }
 inView(position,radius){
   this.bounds.center.copy(position);this.bounds.radius=radius
   return this.frustum.intersectsSphere(this.bounds)
 }
 render(t,dt=0,cut=false){
   const g=this.g,p=this.cam.position,r=this.renderer
   this.time=t;this.frame++
   const air=p.y>waterY(p.x,p.z,t)
   if(cut){this.breachAt=-30;this.lastShadow.y=99}
   else if(air&&!this.lastAir)this.breachAt=t
   this.lastAir=air
   g.uT.value=t
   g.uAir.value=Number(air)
   g.uBreach.value=clamp(2.5-t+this.breachAt,0,2.5)
   g.uKelps.value=smooth(54,16,hypot(p.x+82,p.z+36))
   g.uTrench.value=smooth(-104,-165,p.z)*smooth(-11,-26,p.y)
   for(const part of this.parts)part.update?.(t,dt)
   r.info.reset()
   this.shadows()
   r.setRenderTarget(this.caustic.target)
   r.render(this.caustic.grid,this.cam)
   const c=this.cam
   if(air){
      c.layers.set(4)
      g.uAir.value=0
      r.setRenderTarget(this.subsea)
      r.render(this.scene,c)
      g.uSubsea.value=this.subsea.texture
      g.uSubseaZ.value=this.subsea.depthTexture
      g.uAir.value=1
   }else{
      g.uSubsea.value=g.uSubseaZ.value=null
   }
   c.layers.set(0)
   if(!air)c.layers.enable(4)
   r.setRenderTarget(this.post.scene)
   r.render(this.scene,this.cam)
   this.post.draw(r)
 }
}
