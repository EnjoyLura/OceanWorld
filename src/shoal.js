import * as T from 'three'
import {common,U,V3,shader} from './light.js'
import {random,TAU,smooth} from './math.js'
const shoalV=`
uniform float uT;
uniform vec3 uEye;
uniform vec4 uPulse;
attribute vec4 iSeed;
attribute vec4 iDrift;
varying vec3 vNormal,vPos;
varying vec2 vUv;
varying float vGlitter,vTail;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 path(float a,float latitude,float z,float time){
 float r=4.98+(1.88+sin(z*.56+time*.83)*.37)*latitude;
 r+=.435*sin(3.*a+.27*z-time*.78)+.32*cos(a*5.+time*.52+z*.25);
 r+=.49*sin(.62*z+.43*time)+.009*z*z;
 r+=smoothstep(2.,9.,z)*(.38+.54*sin(1.83*a+time*.463));
 vec2 xy=r*vec2(cos(a),sin(a));
 xy.x+=.66*cos(.36*z-time*.44);
 xy.y+=.43*sin(.49*z+time*.62)+.52*cos(a*2.+time*.29+z*.15);
 vec3 p=vec3(xy,z);
 p.yz=rot(-.187+.062*sin(time*.27))*p.yz;
 p.xz=rot(.196+.085*cos(time*.21))*p.xz;
 return vec3(4.23,-23.56,-150.15)+p;
}
void main(){
 float t=uT;
 float a=iSeed.x+t*(.318+iDrift.y*.073)+.15*sin(t*.62+iDrift.z);
 float rad=iSeed.y+.13*sin(1.43*t+iSeed.w*6.2);
 float z=iSeed.z*9.36+.8*sin(a*2.+.73*t+iSeed.w*2.)+iDrift.w;
 vec3 mid=path(a,rad,z,t);
 vec3 f=normalize(path(a+.045,rad+.005*cos(t+iSeed.w*5.),z+.072*sin(a+iSeed.w*8.),t)-mid);
 vec3 eye=mid-uEye;
 float d=length(eye);
 float avoid=1.-smoothstep(.15,2.14,d);
 vec3 delta=eye/max(.001,d);
 mid+=delta*(avoid*1.49);
 f=normalize(f+delta*avoid*.88);
 vec3 side=normalize(cross(vec3(.07,.08,1.),f));
 vec3 up=normalize(cross(f,side));
 float b=iDrift.x*.66+sin(a*2.+z*.171+t*.83)*.63+.39*sin(2.4*t+iSeed.x*1.45);
 mat3 basis=mat3(side*cos(b)+up*sin(b),-side*sin(b)+up*cos(b),f);
 vec3 body=position;
 float tail=1.-smoothstep(-1.,.2,body.z);
 body.x+=.174*tail*tail*sin(11.*t+iSeed.x*37.+body.z*3.);
 body.y*=.725;
 vTail=1.-smoothstep(-.89,-.72,body.z);
 vPos=mid+basis*body*(.188+.071*iSeed.w)*(1.-smoothstep(62.,101.,d));
 vNormal=normalize(basis*normal);
 vUv=uv;
 vGlitter=.5+.5*sin(t*4.+iDrift.z+z*.46);
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const shoalF=common+`
uniform sampler2D uFish;
varying vec3 vNormal,vPos;
varying vec2 vUv;
varying float vGlitter,vTail;
void main(){
 vec3 n=normalize(vNormal);
 if(!gl_FrontFacing)n=-n;
 vec3 V=normalize(uEye-vPos);
 vec3 skin=texture2D(uFish,vUv).rgb;
 float spec=pow(SAT(dot(reflect(-uSun,n),V)),5.);
 float f=SAT(dot(uSun,n)*.5+.5);
 float a=SAT(dot(n,V));
 vec3 body=lin(skin)*vec3(.43,.89,1.18)*(.39+1.02*f)*(.52+.87*vGlitter);
 body+=vec3(.074,.208,.32)*pow(1.-a,2.)+vec3(.42,.92,1.46)*spec;
 body+=lin(skin)*vec3(.152,.205,.241)*a;
 body=mix(body,vec3(.79,.89,.21)*(.21+.62*f+.53*vGlitter),vTail*.75);
 gl_FragColor=vec4(fogged(body,vPos),1.);
}`
export class SilverCurrent {
 constructor(o){
   this.o=o
   const a=o.assets.silver,g=new T.InstancedBufferGeometry(),m=a.geo[2]
   g.index=m.index
   for(const k of ['position','uv','normal'])g.setAttribute(k,m.getAttribute(k))
   const rng=random(2382),v=[],u=[]
   for(let i=0;i<10240;i++){
     const theta=rng(0,TAU)
     const radius=Math.sqrt(rng())
     v.push(rng(0,TAU),radius*Math.cos(theta),radius*Math.sin(theta),rng())
     u.push(rng(-1,1),rng(-.65,.65),rng(0,TAU),rng.bell()*.87)
   }
   g.setAttribute('iSeed',new T.InstancedBufferAttribute(new Float32Array(v),4))
   g.setAttribute('iDrift',new T.InstancedBufferAttribute(new Float32Array(u),4))
   this.m=new T.Mesh(g,shader({...o.g,uFish:U(a.map)},shoalV,shoalF,{side:T.DoubleSide}))
   this.mid=V3(4.23,-23.56,-150.15)
   this.m.frustumCulled=true
   g.boundingSphere=new T.Sphere(this.mid,21)
   o.scene.add(this.m)
 }
 update(){
   const p=this.o.cam.position,d=p.distanceTo(this.mid)
   this.m.visible=d<122&&!this.o.lastAir
   this.m.geometry.instanceCount=Math.ceil([3600,6780,10240][this.o.quality]*(1.-.84*smooth(39,98,d)))
   if(d<33){
     const q=p.clone().sub(this.mid);q.z=0
     if(q.lengthSq()<.02)q.x=1
     q.setLength(5.2)
     q.add(this.mid)
     q.z=this.mid.z+Math.max(-5,Math.min(5,p.z-this.mid.z))
     for(let i=0;i<8;i++){
       const pos=this.mid.clone()
       pos.x+=Math.cos(i*Math.PI/4)*5.3;pos.y+=Math.sin(i*Math.PI/4)*5.3
       pos.z=q.z
       this.o.fauna.seen.push({id:'silver',p:pos,d:pos.distanceTo(this.o.listener||p),size:2.8})
     }
   }
 }
}
