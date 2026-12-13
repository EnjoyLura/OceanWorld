import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {V3,shader,common,U,inst} from './light.js'
import {bufferBuilder} from './assets.js'
import {align} from './scatter.js'
import {floorY} from './route.js'
import {random,noise,TAU,PI,sin,cos,max,min,clamp} from './math.js'
const templeV=inst+`
varying vec3 vPos,vLocal,vN,vTint;
void main(){
 mat4 m=instanceMatrix;
 vN=normalInst(m,normal);
 vPos=(m*vec4(position,1.)).xyz;
 vTint=instanceColor;vLocal=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const templeF=common+`
uniform sampler2D tStone,tGrain;
varying vec3 vPos,vLocal,vN,vTint;
void main(){
 vec3 N=normalize(vN),P=vPos;
 if(!gl_FrontFacing)N*=-1.;
 vec2 uv=vec2(P.x+P.z*.7+.19*P.y,P.y+.31*P.z-.28*P.x);
 vec3 relief=texture2D(tStone,uv*.41).rgb;
 vec3 grain=texture2D(tGrain,uv*.52).rgb;
 float stains=texture2D(uWave,uv*.085).b;
 float bloomMoss=smoothstep(.48,.77,stains*.82+grain.b*.28+N.y*.15);
 vec3 tint=mix(vTint,vec3(.31,.373,.209),bloomMoss*.91);
 vec3 albedo=tint*(.49+relief*.85+.34*grain.g);
 N=normalize(N+vec3(grain.xy-.5,relief.r-.46)*1.6);
 vec3 c=lit(lin(albedo),N,P,.67+grain.b*.33,.25,.076);
 gl_FragColor=vec4(fogged(c,P),1.);
}`
const sigilF=common+`
varying vec3 vPos,vLocal,vN,vTint;
void main(){
 vec3 V=normalize(uEye-vPos);
 float rim=1.-SAT(dot(normalize(vN),V));
 float shimmer=sin(uT*1.7+vPos.x*.71+vPos.y*.69);
 vec3 c=vTint*(.61+.3*shimmer+.4*rim);
 c+=vec3(.09,.22,.26)*caustic(vPos);
 gl_FragColor=vec4(fogged(c,vPos),1.);
}`
function pillarGeom(seed,broken=false){
 const rng=random(seed)
 const b=bufferBuilder()
 const profile=[[0,1.13],[.04,1.13],[.058,1.04],[.07,.975],[.089,1.047],[.096,.914],[.109,.88]]
 for(let i=0;i<16;i++)profile.push([.12+i*.047,.835-.007*i])
 profile.push([.847,.774],[.857,.831],[.869,.874],[.873,.846],[.889,.837],[.904,.928],[.927,1.136],[.967,1.172],[.986,1.17],[1,1.13])
 const rows=profile.length,n=80
 for(let i=0;i<rows;i++){
   const [h,r]=profile[i]
   for(let j=0;j<n;j++){
      const t=TAU*j/n
      const edge=(i>=6&&i<24)?.064*(.5+.5*cos(t*16)):0
      const erosion=noise(1.83*cos(t),seed+h*9,sin(t)*1.77)*.036+noise(6*cos(t),h*11,6*sin(t))*.028
      const radius=(r-edge+erosion)*.937
      const rise=broken&&h>.72?(h-.72)*(.56*cos(t)+.28*noise(seed+4*cos(t),3*sin(t))+rng(-.032,.032)):0
      const y=broken?h*.78+rise:h
      b.add(radius*cos(t),y,radius*sin(t),j/n,h)
      if(i){
       let A=i*n+j,B=i*n+(j+1)%n
       b.quad(A-n,A,B,B-n)
      }
   }
 }
 for(let i=1;i<n-1;i++) {
   const o=(rows-1)*n
   b.idx.push(0,i,i+1,o,o+i+1,o+i)
 }
 return b.done()
}
export function ruins(o,field,garden,reef){
 const {solids}=reef
 const rng=random(322846)
 const mat=shader({...o.g,tStone:U(o.assets.rock),tGrain:U(o.assets['rock-n'])},templeV,templeF,{side:T.DoubleSide})
 const bright=shader(o.g,templeV,sigilF)
 const shape=(g,m=mat)=>field.batch(g,m,{far:112,radius:1.43,cast:m===mat})
 const pillar=shape(pillarGeom(1)),half=shape(pillarGeom(336,true))
 const ashlar=shape(new RoundedBoxGeometry(1,1,1,2,.065))
 const disk=shape(new T.CylinderGeometry(1,1,1,64))
 const torus=shape(new T.TorusGeometry(1,.008,6,128),bright)
 const jewel=shape(new T.OctahedronGeometry(1),bright)
 const prism=shape(new T.CylinderGeometry(1,.68,1,5))
 const W=V3(0,1,0),axis=V3(0,0,1)
 const ivory=[.661,.593,.476],gold=[1.21,.679,.21],aqua=[.09,.995,1.32]
 const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
 const brick=(x,y,z,w,h,d,q=rot(),collide=true,tint=ivory)=>{
    ashlar.add(V3(x,y,z),q,V3(w,h,d),tint)
    if(collide)solids.box(x,y,z,w*.5,h*.5,d*.5)
 }
 const col=(x,z,h,broken=false,base=-25.46,r=1)=>{
   let y=base
   brick(x,y+.34,z,2.35*r,.88,2.35*r,rot(0,rng(-.067,.065),0))
   y+=.73
   const parts=broken?half:pillar
   parts.add(V3(x,y,z),rot(0,rng(0,TAU),0),V3(r,h,r),ivory)
   solids.box(x,y+h*(broken?.389:.5),z,.716*r,h*(broken?.389:.5),.716*r)
   if(!broken){
     brick(x,y+h+.15,z,2.34*r,.49,2.34*r)
     const count=7
     for(let i=0;i<count;i++){
       const a=i/count*TAU
       garden.plant(V3(x+cos(a),y+h+.35,z+sin(a)),W,rng(.53,1.23))
     }
   }
   for(let i=0;i<30;i++){
     const a=rng(0,TAU),n=V3(cos(a),.34,sin(a)).normalize(),w=rng()
     const at=V3(x+.706*r*n.x,y+.81+w*w*h*(broken?.54:.768),z+.706*r*n.z)
     if(rng()<.18)garden.plant(at,n,rng(.38,.76))
   }
   for(let i=0;i<9;i++)garden.plant(V3(x+rng(-1.04,1.04),y-.04,z+rng(-1.04,1.04)),W,rng(.49,1.13))
 }
 const cx=88,cz=-68,Y=-19.36
 for(const s of [-1,1]){
   for(let i=0;i<6;i++){
      let z=-51.45-i*5.72,x=cx+s*5.87
      const intact=s===1?i!==1&&i!==5:i!==3
      col(x,z,intact?10.77:rng(3.1,7.9),!intact)
      if((s===-1&&(i===0||i===1||i===4))||(s===1&&(i===2||i===3))){
        brick(x,-13.32,z-2.86,1.97,.85,6.62)
        brick(x,-12.81,z-2.86,2.27,.26,6.78)
        for(let j=0;j<6;j++)garden.plant(V3(x+rng(-.67,.74),-12.71,z-rng(.22,5.77)),W,1)
      }
   }
   for(let i=0;i<7;i++){
     const z=-53-i*4.52,x=cx+s*rng(10,16)
     col(x,z,rng(4,14),i%3!==0)
     for(let j=0;j<6;j++)reef.boulder(x+rng(-4,4),z+rng(-3,3),rng(.61,2.2),17)
   }
 }
 // A submerged solar calendar. Radial monoliths are separate, collidable wedges.
 for(let i=0;i<5;i++){
    let radius=6.68-i*.57,base=-25.31+i*.313
    disk.add(V3(cx,base,cz),rot(),V3(radius,.44,radius),ivory)
    solids.box(cx,base,cz,radius*.77,.22,radius*.77)
 }
 for(let j=0;j<30;j++){
    let a=j*TAU/30,r=4.08,h=1.02
    const x=cx+r*sin(a),y=Y+r*cos(a)
    const q=rot(0,0,-a)
    brick(x,y,cz,.854,h,1.19,q,false,[.51,.53,.457])
    solids.box(x,y,cz,.43,.46,.63)
    brick(cx+4.57*sin(a),Y+4.57*cos(a),cz,.957,.17,1.39,q,false)
    brick(cx+3.62*sin(a),Y+3.62*cos(a),cz,.714,.19,1.43,q,false)
    jewel.add(V3(x,y,cz+.62),q,V3(.084,j%5===0?.29:.15,.062),j%5===0?aqua:gold)
    if(j%2===0)garden.plant(V3(cx+4.61*sin(a),Y+4.61*cos(a),cz+.17),V3(sin(a),cos(a)+.5,.21).normalize(),rng(.39,1.07))
 }
 for(let s of [-1,1])for(const r of [3.47,4.39])torus.add(V3(cx,Y,cz+s*.69),rot(),r,r>4?gold:aqua)
 for(let i=0;i<19;i++){
   const a=i*TAU/19,x=cx+5.22*sin(a),z=cz+5.22*cos(a)
   garden.plant(V3(x,-24.53,z),W,rng(.44,1.5))
 }
 for(let i=0;i<104;i++){
   const x=rng(67,109),z=rng(-87,-48),y=floorY(x,z)
   if(Math.abs(x-88)<4.6)continue
   brick(x,y+rng(-.22,.14),z,rng(.54,2.27),rng(.36,1.07),rng(.69,2.13),rot(rng(-.26,.26),rng(0,PI),rng(-.3,.3)),false,[.544,.518,.434])
   if(i%2===0)garden.plant(V3(x,y+.267,z),W,.72)
 }
 for(let i=0;i<6;i++)for(let j=-2;j<=2;j++){
   const x=cx+1.36*j,z=-51-i*1.93
   brick(x,-25.21+rng(-.073,.078),z,1.32,.20,1.86,rot(rng(-.07,.07),rng(-.05,.05),rng(-.06,.06)),false)
 }
 for(let j=0;j<5;j++)col(75+j*6,-87,rng(7.42,15.3),j%2===1)
}
