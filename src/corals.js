import * as T from 'three'
import {inst,shader,V3,U,common} from './light.js'
import {bufferBuilder} from './assets.js'
import {transition,target,gridTransition,detailTransition} from './transitions.js'
import {align} from './scatter.js'
import {floorY} from './route.js'
import {random,smooth,clamp,max,min,sin,cos,PI,TAU,sqrt,noise,abs,mix} from './math.js'
const plantV=inst+transition+`
uniform float uT;
varying vec3 vPos,vNormal,vColor,vLocal;
varying vec2 vUv;
void main(){
 mat4 m=modelMatrix*instanceMatrix;
 vec3 p=shape();
 #ifdef CURRENT
 float phase=uT*1.53+m[3].x*1.03+m[3].z;
 p.x+=p.y*p.y*sin(phase+p.z*2.7+p.y*1.3)*.072;
 p.z+=p.y*p.y*cos(phase*.61+p.x*3.)*.095;
 #endif
 vPos=(m*vec4(p,1.)).xyz;
 vNormal=normalInst(m,shading());
 vColor=instanceColor;
 #ifdef USE_COLOR
 vColor*=color;
 #endif
 vUv=uv;
 vLocal=shape();
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const plantF=common+`
uniform sampler2D tAlbedo,tRelief;
varying vec3 vPos,vNormal,vColor,vLocal;
varying vec2 vUv;
void main(){
 vec3 N=normalize(vNormal);
 vec3 c=vColor;
 if(!gl_FrontFacing)N*=-1.;
 float ao=mix(.53,1.,smoothstep(-.18,.62,vLocal.y));
 float s=.204;
 #ifdef NATURAL
 c*=texture2D(tAlbedo,vUv).rgb;
 ao=mix(.63,1.,smoothstep(-.84,.44,vLocal.y));
 #ifdef DETAIL
 N=tangentNormal(N,vPos,vUv,texture2D(tRelief,vUv).xyz*2.-1.);
 #endif
 #else
 vec2 grain=(vLocal.xz+vec2(.61,-1.3)*vLocal.y);
 vec3 detail=texture2D(uWave,grain*.82).xyz;
 vec3 holes=texture2D(tRelief,grain*1.36).rgb;
 c*=.74+.44*detail.b+.49*(holes.b-.77);
 N=normalize(N+vec3(holes.xy-.5,detail.r-.5)*.53);
 float fleck=texture2D(uWave,grain*3.).b;
 c*=.95+.18*fleck;
 c+=smoothstep(.69,.84,fleck)*vec3(.135,.135,.128);
 #if defined(POLYP) || defined(PLATE)
 // Small corallites sit in staggered rows. Fade their contrast before sampling below a pixel.
 if(uQuality>.5){
   vec2 polypUV=(vLocal.xy+vLocal.z*vec2(-.78,.51))*vec2(72.,82.);
   float fade=1.-smoothstep(.21,.74,length(fwidth(polypUV)));
   polypUV.x+=.47*step(1.,mod(floor(polypUV.y),2.));
   vec2 cell=floor(polypUV);
   vec2 bud=fract(polypUV)-.5+.24*vec2(hash(cell)-.5,hash(cell+43.)-.5);
   float d=length(bud),fresh=hash(cell+33.);
   float lip=smoothstep(.05,.16,d)*(1.-smoothstep(.175,.34,d));
   float inside=1.-smoothstep(.0,.175,d);
   c*=1.+fade*(lip*.32-.36*inside);
   c+=vec3(.27,.21,.18)*lip*fade*fresh;
   N=normalize(N+vec3(bud*lip,0.)*fade);
 }
 #endif
 #ifdef PLATE
 float rim=smoothstep(.934,.99,vUv.x);
 float lines=sin(96.*vUv.x+3.*detail.b+sin(23.*vUv.y))*(1.-smoothstep(.009,.046,fwidth(vUv.x)));
 c=mix(c*(.97+.092*lines),vec3(1.02,.91,.72),rim*.84);
 s=.16;
 #endif
 #endif
 vec3 radiance=lit(lin(c),N,vPos,ao,.135,s);
 float edge=pow(1.-SAT(dot(N,normalize(uEye-vPos))),2.6);
 radiance+=lin(c)*(.052+.17*edge)*(.55+.45*ao);
 radiance*=.78+.14*ao;
 gl_FragColor=vec4(fogged(radiance,vPos),1.);
}`
// Connected rings with a stable frame. Rounded tips keep the branches from
// reading as cones, even in close-up or against the sun.
function limb(b,start,end,r1,r2,count,shade,tip,flat=.97,vanish=false){
 let dir=end.clone().sub(start),len=dir.length()
 dir.normalize()
 const right=V3(0,0,1)
 if(abs(dir.z)>.93)right.set(1,0,0)
 right.cross(dir).normalize()
 const bin=dir.clone().cross(right)
 const index=b.pos.length/3
 const steps=tip?3:2
 for(let j=0;j<steps;j++){
   const radius=j===0?r1:j===1?r2:r2*.57
   const u=j===0?0:j===1?1:1+r2*.79/len
   const p=start.clone().lerp(end,u)
   const l=shade+(j===2?.39:j===1?.09:0)
   let color=[l,l*(j===2?1.1:1),l]
   for(let i=0;i<count;i++){
     const a=i*TAU/count
     const radial=right.clone().multiplyScalar(cos(a)).addScaledVector(bin,sin(a)*flat)
     const v=p.clone().addScaledVector(radial,radius)
     b.add(v.x,v.y,v.z,i/count,u,color)
     // Collapse each extra twig to its attachment, and every odd vertex of
     // a six-sided ring to the chord of the corresponding three-sided ring.
     const join=count===6&&i%2?.5:1
     const scale=count===6?1.12:1
     if(vanish)b.dest.push(start.x,start.y,start.z)
     else{
       const a=p.clone().addScaledVector(radial,radius*join*scale)
       if(j===2)a.copy(end).addScaledVector(radial,r2*join*scale)
       b.dest.push(a.x,a.y,a.z)
     }
     const next=radial.clone().normalize().multiplyScalar(join)
     b.destN.push(next.x,next.y,next.z)
     if(j===2)radial.addScaledVector(dir,1.7)
     radial.normalize();b.nor.push(radial.x,radial.y,radial.z)
     if(j){
      const k=index+count*j, A=k+i,B=k+(i+1)%count
      b.quad(A-count,B-count,B,A)
     }
   }
 }
 if(tip){
   let top=index+count*2
   for(let j=1;j<count-1;j++)b.idx.push(top,top+j,top+j+1)
 }
}
function antlers(seed,type,level){
 const rng=random(seed),b=bufferBuilder()
 const fan=type===1,soft=type===2
 const full=level===0
 b.dest=[];b.destN=[]
 const trunk=V3(0,-.15,0),crown=V3(0,.12,0)
 const count=full?6:3,scale=full?1:1.12
 limb(b,trunk,crown,.092*scale,.061*scale,count,.61,false)
 function grow(p,v,r,stage){
   const width=stage===0?r*.84:r*.72
   const end=p.clone().add(v)
   const last=stage===0
   const floor=l=>Math.min(fan?2:1,Math.max(0,l-1))
   if(stage>=floor(level)){
     const ring=full&&stage>0?6:3,adjust=stage>0?scale:1
     limb(b,p,end,r*adjust,width*adjust,ring,.57+end.y*.47,last&&full,fan?.69:1.,stage<floor(level+1))
     if(fan&&stage===0&&full){
        for(let k=-1;k<=1;k++){
          const curl=Math.sin(57*end.x+24*end.y+k*7)
          const small=v.clone().applyAxisAngle(V3(0,0,1),k*.61+curl*.24).multiplyScalar(.51+curl*.19)
          const g=end.clone().add(small)
          limb(b,end,g,width*.93,width*.48,3,.95+curl*.094,false,1,true)
          const sprout=small.clone().applyAxisAngle(V3(0,0,1),.62*curl-.45*k).multiplyScalar(.59)
          limb(b,g,g.clone().add(sprout),width*.56,width*.32,3,1.02,false,1,true)
        }
     }
     if(!fan&&stage>0&&full){
        for(let j=0;j<4;j++){
         const angle=(j*2.4+end.x*32)
         const stem=p.clone().lerp(end,.25+j*.2)
         const tip=stem.clone().add(V3(.82*cos(angle),.95,.82*sin(angle)).multiplyScalar(r*1.72))
         limb(b,stem,tip,r*.45,r*.34,4,1.03,true,1,true)
        }
     }
   }
   if(last)return
   const num=fan?2:stage>1?3:2
   for(let i=0;i<num;i++){
     const a=(i/num)*TAU+.8*stage+rng(-.67,.67)
     const n=v.clone().normalize()
     if(fan){
       const theta=(i===0?-1:1)*rng(.28,.66)
       const nx=n.x*cos(theta)-n.y*sin(theta),ny=n.y*cos(theta)+n.x*sin(theta)
       n.set(nx,max(ny,.0)+.18,rng(-.18,.18))
     }else{
       n.add(V3(cos(a)*rng(.71,1.34),rng(.06,.68),sin(a)*rng(.71,1.34)))
       n.y=max(.29,n.y)
     }
     n.normalize().multiplyScalar(v.length()*rng(.67,.9))
     grow(end.clone().addScaledVector(v,-rng(.02,.29)),n,width,stage-1)
   }
 }
 const N=fan?9:soft?10:7
 for(let i=0;i<N;i++){
   const a=i*2.4,theta=(i/(N-1)-.5)*2.76
   const ratio=.28+.73*i/N
   const dir=(fan?V3(sin(theta),cos(theta)+.19,rng(-.31,.31)):V3(cos(a)*ratio,rng(.3,1.24),sin(a)*ratio))
   dir.normalize().multiplyScalar(fan?rng(.225,.32):rng(.215,.378))
   grow(crown.clone().addScaledVector(V3(0,1,0),rng(-.046,.018)),dir,fan?.026:soft?.037:.053,fan?4:2)
 }
 return target(b.done(),b.dest,b.destN)
}
function plate(seed,lod){
 const rng=random(seed), b=bufferBuilder()
 const N=[64,32,16,8][lod],steps=[8,4,2,2][lod],grids=[]
 const count=rng.int(3,5)
 for(let i=0;i<count;i++){
   const rad=rng(.43,.80)*(1-i/count*.34),x=rng(-.26,.26),z=rng(-.27,.25),rise=i*.111
   const offset=b.pos.length/3
   grids.push([offset,N,steps,true])
   for(let r=0;r<=steps;r++){
     const u=r/steps
     for(let j=0;j<N;j++){
       const a=TAU*j/N
       const s=rad*u*(1+.15*sin(3*a+seed)+.072*sin(7*a+i)+.044*cos(17*a-2*i))
       const y=rise+(u-.6)*.107+u*(.046*sin(a*2+rise*15)+.019*sin(a*9))+.14*u**4
       const shade=.64+.39*u+sin(a*19)*.075
       b.add(x*u+cos(a)*s,y,z*u+sin(a)*s,u,a/TAU,[shade,shade,shade])
       if(r){
         const k=offset+N*r,A=k+j,B=k+(j+1)%N
         b.quad(A-N,B-N,B,A)
       }
     }
   }
 }
 const mesh=b.done()
 mesh.userData.grids=grids
 return mesh
}
function grass(seed,lod,long=false){
 const rng=random(seed),b=bufferBuilder()
 const count=[36,24,16,12][lod]
 const steps=[12,6,3,2][lod],grids=[]
 for(let i=0;i<count;i++){
   const x=rng(-.31,.31),z=rng(-.31,.31),y=rng(.39,1.18)
   const a=rng(0,TAU),bend=rng(-.5,.47),w=long?rng(.035,.078):rng(.012,.032)
   grids.push([b.pos.length/3,2,steps,false])
   for(let j=0;j<=steps;j++){
     let v=j/steps,width=w*(.36+.76*sin(PI*(.04+v*.92)))*(1-.81*v**6)
     let X=x+v*x*.95+sin(v*3+.83)*bend*v,Z=z+v*z*.94+.13*v*sin(a+v*3.4)
     let shade=.38+.81*v
     let idx=b.add(X-width*cos(a+v),v*y-.09,Z-width*sin(a+v),0,v,[shade*.93,shade,shade*.89])
     b.add(X+width*cos(a+v),v*y-.09,Z+width*sin(a+v),1,v,[shade,shade*1.03,shade])
     if(j)b.quad(idx-2,idx-1,idx+1,idx)
   }
 }
 const mesh=b.done()
 mesh.userData.grids=grids
 return mesh
}
const palettes={
 horn:[[1.02,.73,.065],[1.02,.82,.265],[.94,.54,.17],[.95,.605,.53],[.985,.28,.238],[.86,.495,.835],[.71,.51,.93],[.435,.71,.98],[.94,.81,.77]],
 fan:[[.905,.158,.086],[1.02,.255,.149],[.966,.316,.232],[.92,.26,.34],[.985,.461,.38],[.654,.256,.722]],
 soft:[[.584,.22,.96],[.776,.443,.893],[.99,.607,.728],[.713,.358,.94],[.984,.493,.347],[.476,.391,.885],[.932,.818,.981]],
 plate:[[.477,.546,.345],[.458,.612,.514],[.632,.474,.296],[.594,.4,.53],[.733,.605,.389],[.515,.714,.733]],
 grass:[[.16,.49,.26],[.25,.437,.187],[.5,.49,.202],[.12,.47,.33],[.49,.572,.263]]
}
const up=V3(0,1,0)
export class Garden {
 constructor(o,field){
   const {g,assets}=o
   this.r=random(96678)
   function mat(defines,model){
     return shader({...g,tAlbedo:U(model?.map||assets.rock),tRelief:U(model?.normal||assets['rock-n'])},plantV,plantF,
        {side:T.DoubleSide,vertexColors:!model,defines})
   }
   const tips=mat({POLYP:1}),plates=mat({PLATE:1}),sway=mat({CURRENT:1,POLYP:1}),grassMat=mat({CURRENT:1})
   this.batches={}
   const variant=(key,n,body,fn,opts)=>{
     this.batches[key]=Array.from({length:n},(_,i)=>{
       const count=key==='horn'||key==='soft'?3:4
       const levels=Array.from({length:count},(_,l)=>fn(930+i*2741,l))
       if(levels[0].userData.grids)gridTransition(levels)
       return field.batch(levels,body,opts)
     })
   }
   variant('horn',3,tips,(seed,l)=>antlers(seed,0,l),{lod:[8.5,27],far:84})
   variant('soft',2,sway,(seed,l)=>antlers(seed,2,l),{lod:[8.5,27],far:84})
   variant('fan',3,sway,(seed,l)=>antlers(seed,1,l),{lod:[10,27,49],far:100})
   variant('plate',2,plates,plate,{lod:[9,22,44],far:89})
   variant('grass',2,grassMat,(seed,l)=>grass(seed,l),{lod:[6,16,30],far:70,cast:false})
   variant('fern',2,grassMat,(seed,l)=>grass(seed,l,true),{lod:[6.5,17,35],far:77,cast:false})
   for(const k of ['sponge','brain','star','sprig','clam']){
     const model=assets[k]
     this.batches[k]=[field.batch(detailTransition(model.geo),mat(model.normal?{NATURAL:1,DETAIL:1}:{NATURAL:1},model),{lod:[9,25],far:86})]
   }
 }
 drop(k,p,rot,size,col){
    this.r.pick(this.batches[k]).add(p,rot,size,col)
 }
 plant(p,axis,size=1,theme=0){
    const r=this.r
    let k=r.pick(['horn','horn','horn','fan','fan','soft','soft','soft','plate','sprig','sprig','sponge','brain','fern','grass','grass'])
    if(theme===1&&r()<.46)k='fern'
    if(theme===2&&r()<.51)k=r.pick(['horn','grass','grass','plate'])
    if(axis.y<.25&&r()<.29)k='plate'
    const a=r(0,TAU)
    let scale=clamp(size*r(.3,1.06),.21,1.44)
    let col=palettes[k]?r.pick(palettes[k]):[1,1,1]
    let normal=axis.clone().lerp(up,.37).normalize()
    let s=1
    switch(k){
     case 'fan':
       scale*=1.5
       normal=axis.clone().lerp(up,.48).normalize()
       break
     case 'plate':
       scale*=1.39;normal=axis.clone().lerp(up,.79).normalize();break
     case 'horn':scale*=1.19;break
     case 'brain':
       scale*=.618
       col=r.pick([[.9,1.08,.88],[1.19,.82,.72],[.96,.98,.71],[1.14,.65,.46]])
       s=.71;break
     case 'sprig':
       scale*=.97
       col=r.pick([[1.89,1.05,.76],[.96,.63,1.85],[1.48,.54,.91],[1.79,1.53,.56],[1.05,.75,1.91],[1.44,1.18,1.11]])
       break
     case 'fern':case 'grass':
       scale*=k==='fern'?.91:.62;col=r.pick(palettes.grass);break
     case 'sponge':
       scale*=.49;col=r.pick([[1.4,.451,.28],[1.29,.82,.48],[1.,.77,1.],[.63,.73,.93]])
       p=p.clone().addScaledVector(axis,.38*scale)
       break
    }
    const at=p.clone().addScaledVector(axis,k==='brain'?-.06*scale:-.035)
    const q=align(normal,a)
    this.drop(k,at,q,V3(scale,r(.83,1.15)*scale*s,scale*r(.76,1.05)),col)
    if(!['fan','plate','grass','sprig'].includes(k)&&r()<.29){
      const v=V3(r(-.47,.47),0,r(-.47,.47)).applyQuaternion(q)
      this.drop(k,at.clone().addScaledVector(v,scale),align(normal,a+1.9),scale*r(.35,.68),col)
    }
 }
 floor(x,z){
    const r=this.r,star=r()<.67
    const n=V3(floorY(x-.1,z)-floorY(x+.1,z),.2,floorY(x,z-.1)-floorY(x,z+.1)).normalize()
    const p=V3(x,floorY(x,z),z)
    const q=align(n,r(0,TAU))
    if(star){
      q.multiply(new T.Quaternion().setFromAxisAngle(V3(1,0,0),-PI/2))
      this.drop('star',p.addScaledVector(n,.048),q,r(.128,.28),[1.22,.9,.77])
    }else{
      this.drop('clam',p.addScaledVector(n,.086),q,r(.175,.36),[.96,.9,.85])
    }
 }
}
