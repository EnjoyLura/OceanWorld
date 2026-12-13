import * as T from 'three'
import {bufferBuilder} from './assets.js'
import {common,inst,V3,shader} from './light.js'
import {random,PI,TAU,sin,cos,abs,smooth,hypot} from './math.js'

function tern(){
 const b=bufferBuilder(),white=[.96,.969,.964],smoke=[.27,.312,.348],tip=[.051,.07,.077]
 // A long, narrow wing changing in camber out to the primary feathers.
 for(const side of [-1,1]){
   for(let i=0;i<=19;i++){
     const v=i/19
     const x=side*(.042+.816*v),z=.069+.078*sin(.94*PI*v)-.16*v**3
     const width=(.118+.014*sin(v*PI))*(1.-.918*v**3.9)
     const shade=i>14?i>16?tip:smoke:white
     for(let j=0;j<=4;j++){
        const u=j/4
        const p=b.add(x,.03+.135*sin(v*PI)-.091*v+.034*sin(u*PI),z+width*(1.-2.*u),v,u,shade)
        if(i&&j)b.quad(p-6,p-5,p,p-1)
     }
   }
   const h=b.add(.015*side,0,-.101,0,0,smoke)
   b.add(.17*side,.017,-.481,0,0,white)
   b.add(.021*side,.048,-.312,0,0,white)
   b.idx.push(h,h+1,h+2)
 }
 const profiles=[[-.325,.014,.02],[-.19,.069,.029],[.04,.104,.048],[.158,.079,.065],[.224,.077,.077],[.265,.047,.07],[.292,.023,.063],[.417,.003,.038]]
 for(let i=0;i<profiles.length;i++){
   const [z,r,h]=profiles[i]
   for(let j=0;j<=9;j++){
      const a=j*TAU/9
      const c=i>5?[.97,.54,.14]:i>2&&sin(a)>.04?tip:white
      const k=b.add(r*cos(a),h+r*sin(a),z,0,0,c)
      if(i&&j)b.quad(k-11,k-10,k,k-1)
   }
 }
 return b.done()
}
const vertex=inst+`
uniform float uT;
varying vec3 vP,vN,vC;
void main(){
 vec3 p=position;float v=uv.x;
 float t=uT*(6.17+instanceColor.y)+instanceColor.x;
 float beat=sin(t-1.29*v);
 float pulse=smoothstep(-.17,.53,cos(.134*t));
 float theta=.187+sin(t*.32)*.069+beat*.78*pulse;
 p.y+=v*(.58*sin(theta)-.088*v*.56);
 p.x*=mix(1.,cos(theta),smoothstep(.03,.55,v)*.75);
 vP=(instanceMatrix*vec4(p,1.)).xyz;
 vC=color;
 vN=normalInst(instanceMatrix,normal);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const frag=common+`
varying vec3 vP,vN,vC;
void main(){
 vec3 n=normalize(vN);
 if(!gl_FrontFacing)n*=-1.;
 float d=length(uEye-vP);
 float s=SAT(dot(n,vec3(.268,.501,-.823)));
 vec3 c=lin(vC)*(vec3(.295,.359,.443)*(.85+n.y*.41)+s*vec3(1.,.99,.875));
 gl_FragColor=vec4(mix(c,vec3(.39,.69,.95),1.-exp(-d*.0031)),1.);
}`
export class Seabirds{
 constructor(o){
   this.o=o
   const m=this.m=new T.InstancedMesh(tern(),shader(o.g,vertex,frag,{vertexColors:true,side:T.DoubleSide}),51)
   m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*51),3)
   m.frustumCulled=false
   this.object=new T.Object3D()
   o.scene.add(m)
   const rng=random(772390)
   this.flocks=[]
   for(const [x,z,r,n] of [[-6,-279,37,6],[122,41,27,10],[155,-6,26,8],[-93,-146,35,7],[26,-28,29,6],[-134,84,41,9]]){
     const phase=rng(0,TAU),speed=rng(.086,.132)
     for(let j=0;j<n;j++){
       this.flocks.push({x:x+rng(-2.8,2.8),y:rng(5.3,14.2)+(x>120?5:0),z:z+rng(-5,5),r:r+rng(-6,4),
         t:phase+rng(-.47,.59),speed:speed*rng(.97,1.036),shade:rng(.83,1.24),pitch:rng(),flap:rng(0,TAU)})
     }
   }
 }
 update(t){
   const m=this.m,o=this.o,obj=this.object
   m.visible=o.lastAir
   if(!m.visible)return
   m.count=0
   for(const b of this.flocks){
     const a=b.t+t*b.speed
     const x=b.x+b.r*cos(a),z=b.z+b.r*sin(a)
     const y=b.y+1.34*sin(2.91*a+b.pitch*TAU)+.22*sin(t*.68+b.pitch*TAU)
     if(hypot(x-o.cam.position.x,z-o.cam.position.z)>174)continue
     obj.position.set(x,y,z)
     obj.rotation.set(-.107*cos(a*2.91+b.pitch*TAU),-a,.27+.35*sin(t*.72+b.pitch*TAU),'YXZ')
     obj.scale.setScalar(b.shade)
     obj.updateMatrix()
     m.setMatrixAt(m.count,obj.matrix);m.instanceColor.setXYZ(m.count++,b.flap,b.pitch,1.)
   }
   m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true
 }
}
