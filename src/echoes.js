import * as T from 'three'
import {V3,U,common,shader} from './light.js'
import {PI,TAU,random,smooth,sin,cos,clamp,abs} from './math.js'
import {regions} from './route.js'

// Seven notes of the title theme. Any order is valid.
export const echoes=[
 {region:0,name:'初鸣',pos:[1.56,-12.85,-17.6],line:'第一声从石隙里传来。小鲸记住了这片珊瑚的颜色。'},
 {region:2,name:'乘流',pos:[2.1,-9.8,-105],line:'鹰鳐迎着太阳滑翔，在水面下投出一双翅膀。'},
 {region:4,name:'星灯',pos:[-2.26,-28.2,-186],line:'水母亮起的时候，深海也有自己的星空。'},
 {region:9,name:'星图',pos:[99,-19.82,-174.8],line:'鲸鲨背上的星点慢慢游远，海流送来熟悉的低音。'},
 {region:7,name:'潮钟',pos:[88,-19.36,-68],line:'沉没的石环里，古老的潮声还在一圈圈回荡。'},
 {region:10,name:'逐浪',pos:[68.5,-4.43,31],line:'海豚跃入白沙上方的光里。这一次，小鲸听见了回答。'},
 {region:6,name:'归途',pos:[-84.46,-11.42,-35.8],line:'海藻朝同一个方向弯下腰。沿着歌声去找鲸群吧。'}
]
export const echoIndex=i=>echoes.findIndex(e=>e.region===i)
export function nearestEcho(p,record){
 let min=Infinity,index=-1
 echoes.forEach((e,i)=>{
   if(record.notes.includes(i))return
   const [x,y,z]=e.pos
   const d=Math.hypot(p.x-x,p.y-y,p.z-z)
   if(d<min){min=d;index=i}
 })
 return [index,min]
}
const orbVertex=`
varying vec3 vN,vPos;varying vec2 vUv;
void main(){
 vN=normalize(mat3(modelMatrix)*normal);
 vPos=(modelMatrix*vec4(position,1.)).xyz;
 vUv=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const orbFragment=common+`
uniform float uNearness;
varying vec3 vN,vPos;varying vec2 vUv;
void main(){
 vec3 view=normalize(uEye-vPos);
 float fres=1.-SAT(abs(dot(view,normalize(vN))));
 float pearl=pow(SAT(dot(view,vN)),6.);
 float hue=texture2D(uWave,vec2(vUv.x,vUv.y*.268)+uT*.027).b;
 vec3 gold=mix(vec3(2.24,.92,.15),vec3(.43,1.36,1.56),smoothstep(.24,.82,hue));
 vec3 c=gold*(.35+.81*pearl+fres*fres)*uNearness;
 c+=vec3(1.28,.99,.67)*pow(pearl,4.);
 gl_FragColor=vec4(fogged(c,vPos),.96);
}`
const spiralV=`
uniform float uT,uNearness;
uniform vec2 uScreen;
attribute vec4 seed;
varying vec2 vFog;
void main(){
 float phase=uT*1.7+seed.x*25.+seed.y*3.;
 float theta=seed.y*6.2832+uT*.52;
 float radius=seed.w<.5?.39+seed.z*.074:.25+seed.z*.61;
 vec3 p;
 if(seed.w<.5){
   p=vec3(radius*cos(theta),.19*sin(2.*theta+uT*.57)+seed.x*.035,radius*sin(theta));
 }else{
   float age=fract(seed.x+uT*.14);
   p=vec3(radius*cos(theta),age*2.-1.,radius*sin(theta))*(.65+.21*sin(phase));
 }
 vec4 q=modelViewMatrix*vec4(p,1.);
 float dist=-q.z;
 gl_PointSize=clamp(uScreen.y*(.021+seed.z*.017)/max(.1,dist),1.,34.);
 gl_Position=projectionMatrix*q;
 vFog=vec2((.58+.42*cos(phase))*uNearness*(1.-smoothstep(13.,41.,dist)),seed.z);
}`
const spiralF=`
varying vec2 vFog;
void main(){
 float d=length(gl_PointCoord-.5);
 float gain=exp(-d*d*19.)*(1.-smoothstep(.31,.5,d));
 gl_FragColor=vec4(mix(vec3(1.3,.52,.064),vec3(1.36,1.2,.56),vFog.y)*vFog.x*gain,1.);
}`
export class EchoLights{
 constructor(o){
   this.o=o
   this.collected=new Set()
   this.active=false;this.burst=-1;this.at=-20
   const rng=random(5853),points=new T.BufferGeometry()
   const seed=[]
   for(let i=0;i<296;i++)seed.push(rng(),rng(),rng(),i<149?0:1)
   points.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(296*3),3))
   points.setAttribute('seed',new T.Float32BufferAttribute(seed,4))
   const pearl=new T.SphereGeometry(.232,32,16)
   this.orbs=echoes.map(e=>{
     const u={...o.g,uNearness:U(1)}
     const m=new T.Mesh(pearl,shader(u,orbVertex,orbFragment))
     const dust=new T.Points(points,shader(u,spiralV,spiralF,{transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
     dust.renderOrder=6
     dust.frustumCulled=false
     m.add(dust)
     o.scene.add(m)
     m.position.fromArray(e.pos)
     return m
   })
 }
 animate(n){this.burst=n;this.at=this.o.time}
 update(t){
   const eye=this.o.cam.position
   this.orbs.forEach((m,i)=>{
     let elapsed=t-this.at,burst=this.burst===i&&elapsed>=0&&elapsed<1.43
     const d=m.position.distanceTo(eye)
     m.visible=this.active&&d<43&&(!this.collected.has(i)||burst)
     if(!m.visible)return
     m.position.y=echoes[i].pos[1]+sin(t*1.76+i)*.143
     m.rotation.y=t*.54
     const k=burst?Math.max(.009,1.-elapsed*1.08):1.
     const pulse=.98+.067*cos(3.11*t)
     m.scale.setScalar(k*(d>15?1.34:1.11)*pulse)
     m.children[0].scale.setScalar(burst?(1.+elapsed*3.27)/k:1)
     m.material.uniforms.uNearness.value=burst?2.53*(1.-smooth(.19,1.27,elapsed)):smooth(43,21,d)*1.07
   })
 }
}
