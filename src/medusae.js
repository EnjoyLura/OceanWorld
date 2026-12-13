import * as T from 'three'
import {shader,common,V3,U} from './light.js'
import {bufferBuilder} from './assets.js'
import {PI,TAU,sin,cos,random,mix,smooth,abs,max,sq} from './math.js'

function umbrella(near){
 const b=bufferBuilder(),segments=near?112:56,rings=near?28:14
 for(let i=0;i<=rings;i++){
   const v=i/rings,theta=v*1.79
   for(let j=0;j<=segments;j++){
     const u=j/segments,a=TAU*u
     const r=sin(theta)*(.926+.014*sin(a*12+.25)+.018*sin(a*6-1.3)*v)
     const lip=v**6
     const y=.167+.75*cos(theta)+lip*(.042*cos(12*a)+.015*sin(24*a))
     const id=b.add(cos(a)*r,y,sin(a)*r,u,v,[0,0,0])
     if(i&&j)b.quad(id-segments-2,id-segments-1,id,id-1)
   }
 }
 const rng=random(46897)
 for(let i=0;i<51;i++){
   const oral=i<4,theta=TAU*i/47+(oral?i*1.476:0)
   const length=oral?rng(.53,1.03):rng(.68,1.9)
   const r=oral?.164:rng(.696,.846)
   const loops=near?24:12
   const shift=rng(0,TAU)
   for(let j=0;j<=loops;j++){
     const v=j/loops
     const y=(oral?.24:.087)-v*length
     const dist=r-v*(.038+.06*sin(v*7+shift))+.028*sin(v*11+theta)
     const w=(oral?.079+.042*sin(shift+v*41):.007+.0031*sin(shift+v*9))*(1.-v*.85)
     const a=theta+sin(v*6+shift)*.047
     const base=dist*cos(a),z=dist*sin(a)
     const angle=oral?v*11+theta:theta+1.33
     const start=b.add(base+w*cos(angle),y,z+w*sin(angle),0,v,[oral?2:1,shift,length])
     b.add(base-w*cos(angle),y,z-w*sin(angle),1,v,[oral?2:1,shift,length])
     if(j)b.quad(start-2,start-1,start+1,start)
   }
 }
 return b.done()
}
const vert=`
uniform float uT;
varying vec2 vUv;
varying vec3 vPos,vNormal,vTag,vTint;
varying float vBeat;
void main(){
 vec3 p=position;
 mat4 m=instanceMatrix;
 float t=uT*(1.74+.23*fract(m[3].z))+m[3].x*.73+m[3].z*.34;
 float beat=sin(t);
 float tail=clamp(-p.y,0.,2.);
 float pulse=.936+.11*sin(t-.65*p.y+tail*2.15);
 p.xz*=pulse;
 p.y*=1.-.134*beat;
 if(color.x>.5){
   p.x+=tail*(.13*sin(t*.83+tail*2.8)+.088*sin(color.y+tail*6.-t));
   p.z+=tail*.089*cos(t*.65+uv.y*5.5+color.y);
   p.x+=tail*.12;
 }
 vNormal=normalize(mat3(m)*normal+vec3(0.,.000001,0.));
 vPos=(m*vec4(p,1.)).xyz;
 vUv=uv;vTag=color;vTint=instanceColor;
 vBeat=beat;
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}
`
const frag=common+`
varying vec2 vUv;
varying vec3 vPos,vNormal,vTag,vTint;
varying float vBeat;
void main(){
 vec3 v=uEye-vPos;
 float d=length(v);
 v/=max(.001,d);
 vec3 N=normalize(vNormal);
 float facing=SAT(abs(dot(N,v)));
 float rim=pow(1.-facing,2.55);
 float a=vUv.x*TAU;
 float t=vUv.y;
 float emission;
 vec3 tint=vTint;
 if(vTag.x<.5){
   float lining=sin(12.*a-.68*t+.26*sin(PI*t));
   float ribs=pow(max(0.,1.-abs(lining)),11.)*smoothstep(0.,.36,t);
   float vein=.34*pow(max(0.,cos(36.*a+.68*sin(11.*t))),9.)*t*t;
   float lip=pow(t,13.)*(.67+.26*sin(a*24.)+.13*cos(9.*a+uT));
   vec2 xy=vec2(cos(a),sin(a))*t;
   vec2 point=abs(xy)-vec2(.144);
   float loop=abs(length(point*vec2(1.,.94))-.1);
   float heart=.093*exp(-loop*105.);
   float glitter=texture2D(uWave,vec2(a,t)*vec2(.32,.63)+uT*.018).b;
   float micro=.093*smoothstep(.46,.88,glitter)*smoothstep(.54,.95,t);
   emission=.02+.043*(1.-t)+rim*.40+ribs*.159+lip*1.12+vein*.34+heart+micro;
   emission*=.78+.31*glitter;
   tint=mix(tint,tint+vec3(.26,.32,.37),.28*rim+.44*lip+ribs*.097);
 }else{
   float edge=sin(vUv.x*PI);
   emission=(vTag.x>1.5?.128:.27)*(1.-smoothstep(.08,1.,t))*edge;
   emission*=.68+.27*cos(uT+t*9.+vTag.y);
 }
 float pulseBoost=1.+.091*vBeat;
 float fade=exp(-.059*max(0.,d-3.3))*(1.-smoothstep(40.,64.,d))*smoothstep(.05,.98,d);
 float wave=exp(-abs(uPulse.w-d)*.85);
 vec3 rgb=tint*emission*pulseBoost*(1.+wave*.68)*fade;
 gl_FragColor=vec4(clamp(rgb,0.,5.),1.);
}`
export class Medusae{
 constructor(o){
   this.o=o
   this.people=[]
   const m=shader(o.g,vert,frag,{side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,forceSinglePass:true})
   this.batches=[true,false].map(hi=>{
     const mesh=new T.InstancedMesh(umbrella(hi),m,180)
     mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(180*3),3)
     mesh.frustumCulled=false;mesh.renderOrder=4
     o.scene.add(mesh)
     return mesh
   })
   const rng=random(225146)
   const tints=[[.074,.736,1.62],[.16,.37,1.12],[1.18,.095,.589],[.147,.56,1.31],[.839,.13,.988]]
   const add=(x,y,z,r,k)=>this.people.push({x,y,z,r,tint:tints[k],phase:rng(0,TAU),speed:rng(.39,.79)})
   for(let i=0;i<126;i++){
      const x=rng(-23,21),y=rng(-43.6,-15.2),z=rng(-208,-169.5)
      if(abs(x+2)<5.5&&abs(y+29)<4.2)continue
      add(x,y,z,rng(.45,1.49),rng.pick([0,0,1,1,2,2,3,3,4]))
   }
   for(const [x,y,z,r,k] of [[-5.7,-27.8,-174.1,1.05,2],[3.1,-26.4,-176,.87,0],[1.9,-31.7,-175.1,1.28,1],
     [-4.87,-31.8,-178.1,1.24,0],[-7.24,-27.2,-181.3,1.45,1],[1.97,-27.35,-181.62,1.35,2],
     [-6.6,-28.2,-185.8,1.72,0],[-4.79,-26.2,-186.95,1.18,1],[-.33,-31.81,-185.21,.92,3],[1.68,-33.4,-182,.74,2],
     [-.07,-29.02,-188.67,1.22,2],[-2.9,-25.35,-191.25,1.1,0],[-7.14,-29.9,-195.37,1.3,2],[-1.13,-26.19,-197.8,1.53,1],
     [-6,-23.71,-203,1.22,0],[3.38,-23.1,-207,.87,2]])add(x,y,z,r,k)
   this.dummy=new T.Object3D()
 }
 update(t){
   const p=this.o.cam.position,obj=this.dummy
   for(const b of this.batches)b.count=0
   if(sq(p.x)+sq(p.z+189)<sq(100))for(const j of this.people){
     const a=j.phase+t*j.speed
     const b=sin(1.75*t+j.phase)
     obj.position.set(j.x+.47*sin(a*.63),j.y+1.05*sin(a*.44)+.18*b,j.z+.63*cos(.38*a))
     const d=p.distanceTo(obj.position)
     if(d>68)continue
     if(d<22)this.o.fauna.seen.push({id:'jelly',p:obj.position.clone(),d:this.o.listener?obj.position.distanceTo(this.o.listener):d,size:j.r*1.8})
     if(!this.o.inView(obj.position,j.r*3.45))continue
     obj.rotation.set(.172*cos(.63*a),a*.195,.20*sin(a*.43))
     obj.scale.setScalar(j.r)
     obj.updateMatrix()
     const mesh=this.batches[d<18*j.r&&this.o.quality>0?0:1]
     mesh.setMatrixAt(mesh.count,obj.matrix)
     mesh.instanceColor.setXYZ(mesh.count++,...j.tint)
   }
   for(const b of this.batches){b.visible=b.count>0;b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true}
 }
}
