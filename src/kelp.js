import * as T from 'three'
import {V3,common,U,inst,shader} from './light.js'
import {TAU,PI,random,max,min,cos,sin,smooth,hypot,mix} from './math.js'
import {bufferBuilder} from './assets.js'
import {floorY} from './route.js'
import {gridTransition,transition} from './transitions.js'
import {align} from './scatter.js'
const KelpVertex=inst+transition+`
uniform float uT;
varying vec3 vPos,vN,vTint;
varying vec2 vUv;
void main(){
  mat4 m=instanceMatrix;
  vec3 p=shape();
  float h=max(0.,p.y);
  float t=m[3].x*.47+m[3].z*.58+uT*.71;
  float phi=h*1.38-t;
  vUv=uv;
  float weight=smoothstep(0.,4.,h);
  float leaf=.084*sin(phi*2.46+vUv.y*5.)*vUv.y;
  p.x+=weight*(.049*h*sin(phi*.35)+leaf+.086*sin(phi));
  p.z+=weight*(.035*h*cos(phi*.49)+.065*sin(t*1.65)+leaf*.5);
  vPos=(m*vec4(p,1.)).xyz;
  vN=normalInst(m,shading());
  vTint=color*instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const KelpFragment=common+`
varying vec3 vPos,vN,vTint;
varying vec2 vUv;
void main(){
 vec3 N=normalize(vN);
 if(!gl_FrontFacing)N=-N;
 float vertical=smoothstep(.0,1.,vUv.y);
 float center=abs(vUv.x-.5);
 float rib=1.-smoothstep(.01,.074,center);
 float stria=.076*sin(vUv.x*64.+3.*sin(vUv.y*12.))*(1.-smoothstep(.02,.07,fwidth(vUv.x)));
 float spots=texture2D(uWave,vec2(vUv.x*.09,vUv.y*.26)).b;
 vec3 col=vTint*(.82+.41*spots+stria+.21*rib+.22*vertical);
 col*=mix(vec3(.76,.92,.81),vec3(1.46,1.12,.87),smoothstep(-15.,-4.,vPos.y));
 float transmit=pow(max(.0,dot(normalize(vPos-uEye),uSun)),4.);
 vec3 c=lit(lin(col),N,vPos,.91,.28,.33);
 c+=lin(col)*(.33+1.03*transmit)*(.71+caustic(vPos)*.23);
 gl_FragColor=vec4(fogged(c,vPos),1.);
}`
function blade(seed,lod){
 const rng=random(seed)
 const b=bufferBuilder(),steps=[56,28,14,14][lod],segments=[6,3,3,3][lod],H=11.25
 const grids=[[0,segments,steps,true]]
 const d=rng(.15,.43)
 const axis=h=>V3(.14*h+sin(.95*h+seed)*d,sin(h)*.21+h,cos(.81*h+seed)*d+.023*h)
 for(let i=0;i<=steps;i++){
   const h=i/steps*H
   const v=axis(h)
   for(let j=0;j<segments;j++){
     const a=TAU*j/segments,r=.022*(1.75-h*.065)
     b.add(v.x+cos(a)*r,v.y-.24,v.z+sin(a)*r,.48,i/steps,[.28,.268,.156])
     if(i){
       const first=i*segments,A=first+j,B=first+(j+1)%segments
       b.quad(A-segments,A,B,B-segments)
     }
   }
 }
 for(let i=0;i<78;i++){
   const h=(.05+.939*i/78)*H
   const p=axis(h)
   const a=i*2.39996+seed+rng(-.26,.26)
   const w=rng(.078,.19),size=rng(.71,1.64),lift=rng(.27,.89),curl=rng(.35,.95),shade=rng(.54,1.16)
   const M=[16,8,4,2][lod]
   grids.push([b.pos.length/3,2,M,false])
   for(let j=0;j<=M;j++){
     const u=j/M
     const az=a+u*curl+.12*sin(u*5+a)
     const bend=size*u*(.61+.31*sin(PI*u*.8))
     const y=p.y+size*(lift*u+.16*sin(u*4.9)+.04*cos(u*9+a))
     const width=w*(.051+.96*(max(.0,sin(PI*u))**.61))*(.88+.192*cos(32*u+a))
     const turn=u*5.03+a
     const x=p.x+cos(az)*bend,z=p.z+sin(az)*bend
     const dx=width*sin(az)*(.7+.42*cos(turn)),dz=-width*cos(az)*(.7+.42*cos(turn)),dy=width*sin(turn)
     const l=shade*(.63+.37*u)
     const c=[l*.346,l*.53,l*.18]
     const k=b.add(x-dx,y-dy,z-dz,0,u,c)
     b.add(x+dx,y+dy,z+dz,1,u,c)
     if(j)b.quad(k-2,k-1,k+1,k)
   }
 }
 const g=b.done();g.userData.grids=grids;return g
}
export function kelp(o,field,garden){
 const material=shader(o.g,KelpVertex,KelpFragment,{side:T.DoubleSide,vertexColors:true})
 const stalks=Array.from({length:4},(_,i)=>field.batch(gridTransition([0,1,2,3].map(l=>blade(1457+i*830,l))),material,{far:112,radius:13,lod:[7,20,41]}))
 const rng=random(75568)
 const add=(x,z,H)=>{
   let y=floorY(x,z)
   const length=min(-y-1,H)
   const angle=rng(0,TAU)
   const col=rng.pick([[1.08,.92,.64],[.82,.96,.83],[1.41,1.09,.66],[.64,.83,.82],[1.14,1.05,.76]])
   rng.pick(stalks).add(V3(x,y-.11,z),align(V3(0,1,0),angle),V3(rng(.69,1.04),length/11.25,rng(.72,1.1)),col)
 }
 for(let i=0;i<123;i++){
   const r=rng(4.2,28),a=i*2.397
   const x=-82+sin(a)*r,z=-36+cos(a)*r
   if(Math.abs(x-(-89+(-23-z)*.31))<4.31&&z>-43)continue
   const L=rng(6.7,16)
   for(let k=0;k<rng.int(2,5);k++)add(x+rng(-1.3,1.3),z+rng(-1.3,1.3),L*rng(.59,1.2))
   for(let k=0;k<21;k++){
     const px=x+rng.bell()*1.75,pz=z+rng.bell()*1.75
     const at=V3(px,floorY(px,pz),pz)
     if(k%7)garden.drop(rng()<.4?'fern':'grass',at,align(V3(0,1,0),rng(0,TAU)),rng(.42,1.48),[rng(.17,.32),rng(.46,.64),rng(.18,.28)])
     else garden.floor(px,pz)
   }
 }
 for(let i=0;i<650;i++){
   const x=rng(44,94),z=rng(11,53)
   if(hypot(x-68,z-33)>18||i%3===1)garden.drop('grass',V3(x,floorY(x,z),z),align(V3(0,1,0),rng(0,TAU)),rng(.21,.91),[.13,.58,.47])
   if(i%3===0)garden.floor(x,z)
 }
}
