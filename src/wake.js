import * as T from 'three'
import {U,shader} from './light.js'
import {smooth,clamp,damp,max,min,hypot} from './math.js'

// Record keel positions at equal distances travelled. The eye, camera boom,
// vertical swell and the animation of the flukes never enter this calculation.
const spacing=.215,reach=15.8,extent=38
export class KeelTrack{
 constructor(){this.reset()}
 reset(x,z){
   this.x=x;this.z=z;this.distance=0;this.power=0;this.speed=0
   this.dx=0;this.dz=-1;this.gate=0
   if(!this.points)this.points=[]
   if(x==null)this.points.length=0
   else{
     const first=this.points[0]??{s:0}
     first.x=x;first.z=z;first.s=0
     this.points.length=1;this.points[0]=first
   }
 }
 advance(x,z,dt,cut=false){
   if(cut||this.x==null){this.reset(x,z);return}
   if(dt<=0)return
   const dx=x-this.x,dz=z-this.z,ds=hypot(dx,dz)
   const speed=ds/dt
   if(speed<.17||speed>15.2||ds>2.2){
     this.reset(x,z)
     return
   }
   const pts=this.points
   let s=pts[pts.length-1].s+spacing
   const end=this.distance+ds
   for(;s<=end;s+=spacing){
     const k=(s-this.distance)/ds
     pts.push({x:this.x+dx*k,z:this.z+dz*k,s})
   }
   while(pts.length>2&&pts[1].s<end-reach-1.5)pts.shift()
   this.distance=end;this.x=x;this.z=z
   // Use a short baseline for the bow instead of a one-frame derivative.
   const prev=pts[Math.max(0,pts.length-3)]
   const length=hypot(x-prev.x,z-prev.z)
   this.dx=length>.001?(x-prev.x)/length:dx/ds
   this.dz=length>.001?(z-prev.z)/length:dz/ds
   this.speed=damp(this.speed,speed,7,dt)
   const energy=smooth(.2,4.5,speed)*(.73+.27*smooth(4.,11.,speed))
   this.power=damp(this.power,energy,10,dt)
   this.gate=smooth(.17,.88,speed)
 }
 // Arc coordinate s is positive behind the swimmer. Tangents averaged over
 // nearby knots let the two arms turn independently of the live camera.
 at(s,out){
   const pts=this.points
   const target=this.distance-s
   const k=clamp(Math.floor((target-pts[0].s)/spacing+.000001),0,pts.length-1)
   const a=pts[k],b=pts[k+1]
   if(s<0){out.x=this.x-this.dx*s;out.z=this.z-this.dz*s}
   else if(!b){
     const u=clamp(s/max(.000001,this.distance-a.s),0,1)
     out.x=this.x+(a.x-this.x)*u;out.z=this.z+(a.z-this.z)*u
   }else{
     const u=clamp((target-a.s)/spacing,0,1)
     out.x=a.x+(b.x-a.x)*u;out.z=a.z+(b.z-a.z)*u
   }
   return out
 }
 get strength(){return this.power*this.gate*smooth(.015,1.25,this.distance)}
}

// Draw a metre-scaled ribbon into a small top-down displacement map. Its origin
// is snapped to world texels. It is sampled by the sea itself, so the wake can
// never float above a trough, disappear behind a wave, or fight the sea depth.
const vert=`
 uniform vec4 uWake;
 varying vec2 vWater,vMeter;
 void main(){
   vMeter=uv;
   vWater=position.xz;
   gl_Position=vec4((vWater-uWake.xy)*uWake.z*2.,0.,1.);
 }
`
const frag=`
 uniform sampler2D uWave;
 uniform float uStep,uSpan,uFlow,uTime;
 varying vec2 vWater,vMeter;
 float bell(float z){return exp(-z*z);}
 void main(){
   float s=vMeter.x;
   float x=abs(vMeter.y);
   float aft=max(0.,s);
   float bow=smoothstep(-1.72,-.34,s);
   float tail=1.-smoothstep(uSpan*.61,uSpan,s);
   float gate=bow*tail;
   // The stationary-phase angles have two solutions inside the Kelvin
   // wedge. The small root produces the long transverse waves, the other
   // gives short oblique crests. They meet at atan(1 / sqrt(8)).
   float track=s+2.04;
   float arm=.35355339*track;
   vec3 fold=texture2D(uWave,vWater*.113+vec2(.015,-.009)*uTime,1.14).rgb-.5;
   float edge=x-arm+fold.b*(.18+.038*aft)+fold.r*.041+.031*sin(2.8*s+vMeter.y);
   float rel=clamp(.35355339+edge/track,.135,.35355338);
   float D=sqrt(max(.0,1.-8.*rel*rel));
   float a=2.*rel/(1.+D),b=(1.+D)/max(.001,4.*rel);
   float k=4.48-.56*uFlow;
   float phase=k*track+fold.r*.36+.34*sin(.42*uTime);
   float trans=phase*(1.-a*rel)*sqrt(1.+a*a);
   float diverge=phase*(1.-b*rel)*sqrt(1.+b*b);
   float lobe=smoothstep(.152,.306,rel)*(1.-smoothstep(-.12,.103,edge));
   float rim=.083+.014*aft;
   float line=bell(edge/(rim*1.46));
   float behind=smoothstep(0.,2.,s)*(1.-smoothstep(-.7,-.01,edge));
   float ripple=cos(diverge)*lobe;
   float crossSea=cos(trans+.31)*behind;
   float energy=gate*(1.-.62*smoothstep(2.8,16.,s));
   float height=.047*line-.036*bell((edge+.224)/(.21+.011*aft));
   height+=.039*ripple+.026*crossSea;
   height*=energy*(.89+.11*uFlow);
   vec2 slope=vec2(dFdx(height),dFdy(height))/uStep;

   // Entrained bubbles peel off the leading crest. Broad modulations are
   // anchored in the sea, the fine skin of foam is resolved by the water pass.
   vec3 fine=texture2D(uWave,vec2(s*.24-uTime*.073,vMeter.y*.75)+fold.gb*.18,.48).rgb;
   float crest=bell((edge+.018+.086*(fine.r-.5))/(rim*(.69+.26*fine.g)));
   float peak=pow(max(.0,ripple),2.9);
   float lace=smoothstep(.24,.76,.63*fine.b+.37*fold.x);
   float strand=crest*(.62+.185*lace)*(.82+.18*peak);
   float inside=bell((edge+.205-.136*(fine.b-.5))/(.164+.045*aft));
   float spur=bell((edge+.18+.066*aft+.058*sin(aft*3.)+.27*fold.g)/(.066+.008*aft));
   strand+=inside*(.065+.111*lace)*(1.-smoothstep(2.,9.,aft));
   strand+=spur*(.099+.247*lace);
   strand+=peak*(.067+.224*lace)*smoothstep(-1.47,-.4,edge)*smoothstep(.0,.68,aft);
   float middle=smoothstep(.36,2.5,s)*(1.-smoothstep(3.,11.,s));
   float jet=bell((vMeter.y+.076*sin(3.4*s-uTime*.87)+.36*fold.b)/(.37+.064*aft));
   strand+=middle*jet*(.039+.086*lace+.036*crossSea);
   float foam=energy*strand*(1.-.38*smoothstep(2.1,12.,s));
   gl_FragColor=vec4(vec3(128./255.)+vec3(slope*.88,height*4.35),1.-clamp(foam,0.,1.));
 }
`

export class Wake{
 constructor(o){
   this.o=o;this.track=new KeelTrack()
   this.a={};this.b={};this.p={}
   const geo=new T.BufferGeometry()
   this.pos=new T.BufferAttribute(new Float32Array(216*3),3).setUsage(T.DynamicDrawUsage)
   this.uv=new T.BufferAttribute(new Float32Array(216*2),2).setUsage(T.DynamicDrawUsage)
   geo.setAttribute('position',this.pos);geo.setAttribute('uv',this.uv)
   const index=[]
   for(let i=0;i<107;i++){
     const j=i*2
     index.push(j,j+1,j+2,j+2,j+1,j+3)
   }
   geo.setIndex(index)
   this.map=new T.WebGLRenderTarget(4,4,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   const uniforms=this.uniforms={uWave:o.g.uWave,uWake:o.g.uWake,uStep:U(0),uSpan:U(0),uFlow:U(0),uTime:U(0)}
   this.mesh=new T.Mesh(geo,shader(uniforms,vert,frag,{depthTest:false,depthWrite:false,side:T.DoubleSide}))
   this.mesh.frustumCulled=false
   this.cam=new T.Camera()
   this.clearColor=new T.Color().setScalar(128/255)
   this.restore=new T.Color()
 }
 clear(){
   if(this.track.x!=null)this.track.reset()
   this.o.g.uWake.value.w=0
 }
 update(pos,dt,t,reset=false){
   const {track,o,map,uniforms,mesh}=this
   track.advance(pos.x,pos.z,dt,reset)
   const u=o.g.uWake.value
   if(track.strength<.001){u.w=0;return}
   if(!dt)return
   const dim=o.quality===0?512:o.quality===1?768:1024
   const step=extent/dim
   map.setSize(dim,dim)
   u.set(Math.round(pos.x/step)*step,Math.round(pos.z/step)*step,1/extent,track.strength)
   let span=min(reach,track.distance,4.8+track.speed*1.73)
   // End a fold at a sharp reversal instead of drawing a twisted strip.
   for(let s=.98;s<span;s+=.29){
      const a=track.at(s,this.a),b=track.at(s-1,this.b)
      if(hypot(a.x-b.x,a.z-b.z)<.72||hypot(a.x-pos.x,a.z-pos.z)<.55*s){
        span=s;break
      }
   }
   const rows=Math.ceil((span+1.86)/.18)+1
   for(let i=0;i<rows;i++){
     const s=span-(span+1.86)*i/(rows-1)
     const p=track.at(s,this.p)
     const a=track.at(min(track.distance,s+.72),this.a),b=track.at(s-.72,this.b)
     const dx=b.x-a.x,dz=b.z-a.z
     const half=1.78+.39*max(0,s)
     const scale=half/max(.00001,hypot(dx,dz))
     this.pos.setXYZ(2*i,p.x-dz*scale,0,p.z+dx*scale)
     this.pos.setXYZ(2*i+1,p.x+dz*scale,0,p.z-dx*scale)
     this.uv.setXY(2*i,s,half);this.uv.setXY(2*i+1,s,-half)
   }
   this.pos.needsUpdate=true;this.uv.needsUpdate=true
   mesh.geometry.setDrawRange(0,(rows-1)*6)
   uniforms.uStep.value=step;uniforms.uSpan.value=span
   uniforms.uFlow.value=clamp(track.speed/11.,0,1);uniforms.uTime.value=t
   const r=o.renderer,prev=r.getRenderTarget(),alpha=r.getClearAlpha()
   r.getClearColor(this.restore)
   r.setRenderTarget(map);r.setClearColor(this.clearColor,1)
   r.render(mesh,this.cam)
   o.g.uTrail.value=map.texture
   r.setRenderTarget(prev);r.setClearColor(this.restore,alpha)
 }
}
