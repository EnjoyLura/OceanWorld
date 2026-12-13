import * as T from 'three'
import {shader} from './light.js'
import {TAU,random} from './math.js'

// All six contact slots share one small mesh for the water sheets, one for
// filaments, and one set of instanced quads for mist, flying drops and runoff.
const eventCode=`
uniform vec4 uRipples[6],uJets[6];
uniform float uT,uReflected;
uniform sampler2D uWave;
float surface(vec2 p){
 return .24*sin(dot(p,vec2(.29,-.51))+1.95*uT)
       +.135*sin(dot(p,vec2(-.75,-.36))+2.56*uT)
       +.075*sin(dot(p,vec2(1.28,-1.14))+3.34*uT)
       +.038*sin(dot(p,vec2(-2.17,.58))+4.41*uT);
}
float arc(float t,float v){return t*(v-4.905*t);}
`
const sheetV=eventCode+`
attribute vec4 aSeed;
attribute vec4 aForm;
varying vec3 vPos;
varying vec2 vUv;
varying vec4 vLife;
void main(){
 int index=int(aSeed.x);
 vec4 ring=uRipples[index],jet=uJets[index];
 float entry=step(jet.z,0.);
 float t=ring.z-aSeed.w;
 if(t<=.0||t>=1.28){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 axis=normalize(jet.xy),side=vec2(-axis.y,axis.x);
 float tip=uv.y;
 float angle=aSeed.z+uv.x*aForm.x;
 vec2 ray=axis*cos(angle)+side*sin(angle);
 vec2 randomUV=vec2(cos(angle),sin(angle))*.22+vec2(aSeed.y,.371*float(index));
 vec3 pattern=textureLod(uWave,randomUV,2.82).rgb;
 float rim=sin(7.*angle+float(index))*.21+.34*sin(11.*angle+pattern.g*1.42);
 float wind=.73+.27*abs(sin(angle))+.16*cos(angle);
 float speed=(aForm.y+rim+1.15*(pattern.b-.45))*wind*jet.w;
 speed*=1.+entry*.16;
 float wave=arc(t,speed);
 float r=aForm.z*t*(1.-.34*t);
 float spread=.152+(.52+pattern.b)*r*(.63+.55*tip*tip);
 float draft=.086+tip*(.054+(1.-entry)*.123);
 vec2 xz=ring.xy+ray*spread+jet.xy*(t*draft-.04);
 xz+=ray*(.092*sin(3.18*tip)*(pattern.y-.68)+.045*sin(angle*11.+tip*7.));
 float base=surface(xz);
 float lift=mix(base,ring.w,.68)+wave-base;
 float y=base-.19+(lift+.19)*tip;
 y+=.064*sin(tip*3.14)*sin(angle*7.+4.*t);
 vPos=vec3(xz.x,y,xz.y);
 vUv=vec2(angle/6.283185,tip);
 vLife=vec4(t,smoothstep(-.02,.19,wave)*smoothstep(.0,.076,t)*(1.-smoothstep(.39,1.04,t)),pattern.b,aForm.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}
`
const sheetF=`
uniform sampler2D uWave;
uniform float uReflected;
varying vec3 vPos;
varying vec2 vUv;
varying vec4 vLife;
void main(){
 float t=vLife.x,u=vUv.y;
 vec2 q=vec2(fract(vUv.x),u);
 vec2 turn=vec2(cos(6.283185*q.x),sin(6.283185*q.x));
 vec3 surf=texture2D(uWave,turn*.825+.226*u-t*.225,.79).rgb;
 float bubble=texture2D(uWave,turn*1.86+u*.752+t*.26,1.15).b;
 vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos))+vec3(1.e-8));
 vec3 eye=normalize(cameraPosition-vPos);
 float edge=1.-abs(dot(n,eye));
 float curd=.49*surf.b+.28*vLife.z+.23*bubble;
 float web=texture2D(uWave,vec2(vPos.x-vPos.z,vPos.y+.36*vPos.z)*1.37+vec2(.3,-.25)*t,.94).b;
 float holes=smoothstep(.315,.66,curd*.51+web*.49+.18*(1.-u)-t*.18);
 float taper=smoothstep(.0,.21,u)*(1.-smoothstep(.54,1.,u+.31*(web-.31)));
 float film=vLife.y*vLife.w*taper;
 float shine=pow(clamp(abs(dot(n,normalize(vec3(.23,.51,-.82)+eye))),0.,1.),24.);
 float white=clamp(.08+.23*edge+.44*holes+.39*u+.19*shine,0.,1.);
 vec3 col=mix(vec3(.065,.336,.48),vec3(1.01,1.24,1.36),white);
 col+=vec3(.46,.62,.51)*shine;
 gl_FragColor=vec4(col,film*(.079+.64*holes)*mix(1.,.59,uReflected));
}
`
// Each short filament has a ballistic tip. The foot follows the moving sea
// while a thin strip stretches and finally pinches apart into droplets.
const threadV=eventCode+`
attribute vec4 aSeed;
attribute vec4 aForm;
varying vec2 vUv;
varying vec3 vTint;
void main(){
 int i=int(aSeed.x);
 vec4 ring=uRipples[i],jet=uJets[i];
 float t=ring.z-aSeed.w;
 if(t<=0.||t>=1.39){gl_Position=vec4(2.,2.,2.,1.);return;}
 float u=uv.y;
 float entry=step(jet.z,0.);
 float speed=aForm.y*jet.w*(1.+.143*entry);
 float height=arc(t,speed);
 vec2 ray=vec2(cos(aSeed.z),sin(aSeed.z));
 float m=t*(1.-.215*t);
 vec2 delta=ray*aForm.z+jet.xy*(.11+.12*(1.-entry));
 vec2 xz=ring.xy-.032*jet.xy+ray*.19+m*(.42+.58*u)*delta;
 xz+=vec2(-ray.y,ray.x)*.044*sin(u*6.+aSeed.y);
 float sea=surface(xz);
 float top=ring.w+height;
 float y=mix(sea-.06,top,u)+.15*height*sin(3.14159*u);
 float width=aForm.x*(1.-u*.92)*(.76+.22*sin(21.*u+aSeed.y+t*5.));
 vec4 v=viewMatrix*vec4(xz.x,y,xz.y,1.);
 vec3 dv=mat3(viewMatrix)*vec3(delta.x*m,max(.045,top-sea),delta.y*m);
 v.xy+=normalize(vec2(-dv.y,dv.x)+vec2(.00001))*width*uv.x;
 gl_Position=projectionMatrix*v;
 vUv=uv;
 vTint=vec3(smoothstep(.0,.14,height)*smoothstep(.0,.079,t)*(1.-smoothstep(.42,1.1,t)),aForm.w,aSeed.y);
}
`
const threadF=`
uniform sampler2D uWave;
uniform float uReflected;
varying vec2 vUv;
varying vec3 vTint;
void main(){
 float u=vUv.y;
 float noise=texture2D(uWave,vec2(vTint.z+.031*vUv.x,.74*u),1.26).b;
 float clip=smoothstep(.18,.52,noise+.28*(1.-u));
 float alpha=vTint.x*smoothstep(.03,.34,u)*(1.-smoothstep(.79,1.,u));
 alpha*=clip*(1.-smoothstep(.21,.98,abs(vUv.x)));
 vec3 color=mix(vec3(.16,.485,.57),vec3(1.02,1.26,1.36),.12+.61*vTint.y+.23*u);
 gl_FragColor=vec4(color,alpha*.67*mix(1.,.55,uReflected));
}
`
const dropV=eventCode+`
uniform vec2 uScreen;
attribute vec4 aSeed;
attribute vec4 aForm;
varying vec2 vUv;
varying vec4 vDrop;
void main(){
 int i=int(aSeed.x);
 vec4 ring=uRipples[i],jet=uJets[i];
 float t=ring.z-aSeed.w;
 float mode=aSeed.y;
 if(t<0.||t>1.69||mode>1.5&&jet.z<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 ray=vec2(cos(aSeed.z),sin(aSeed.z));
 float entry=step(jet.z,0.);
 float mist=1.-step(.5,mode);
 float shed=step(1.5,mode);
 float up=aForm.y*jet.w*(1.+.17*entry);
 float release=max(0.,aSeed.w-.196)*shed;
 float age=t;
 vec2 direct=jet.xy*(.088+.126*(1.-entry)+.408*shed);
 vec2 speed=ray*aForm.z+direct;
 vec2 source=ring.xy+ray*(.044+.16*aForm.w)+jet.xy*(release-.038);
 float lift=ring.w+release*(jet.z-4.905*release);
 up+=shed*(1.81-6.52*release);
 vec2 xz=source+speed*((1.-exp(-.67*t))/.67);
 float y=lift+arc(age,up);
 float fade=smoothstep(.0,.057,t)*(1.-smoothstep(.46,1.48,t));
 fade*=smoothstep(-.13,.13,y-surface(xz));
 float radius=aForm.x*(1.+mist*age*1.58);
 vec4 eye=viewMatrix*vec4(xz.x,y,xz.y,1.);
 vec3 vel=mat3(viewMatrix)*vec3(speed.x*exp(-.67*t),up-9.81*t,speed.y*exp(-.67*t));
 vec2 screenVelocity=vel.xy+eye.xy*vel.z/max(.17,-eye.z);
 float pixel=max(.00001,-eye.z)/(uScreen.y*projectionMatrix[1][1]);
 vec2 dir=normalize(screenVelocity+vec2(.00001));
 vec2 perp=vec2(-dir.y,dir.x);
 float lengthwise=min(.058,.0056*length(screenVelocity))*(1.-mist);
 float size=max(pixel*1.04,radius);
 eye.xy+=perp*size*position.x+dir*position.y*(size+lengthwise);
 gl_Position=projectionMatrix*eye;
 float alpha=mix(.46+.50*aForm.w,.104,mist)*fade*min(1.,radius/pixel);
 vDrop=vec4(alpha,mist,aForm.w,t);
 vUv=position.xy;
}
`
const dropF=`
uniform float uReflected;
uniform sampler2D uWave;
varying vec2 vUv;
varying vec4 vDrop;
void main(){
 float r=dot(vUv,vUv);
 if(r>1.)discard;
 float a=vDrop.x;
 vec3 c;
 if(vDrop.y>.5){
   float vapor=texture2D(uWave,vUv*.28+vDrop.z-vDrop.w*.053,1.31).b;
   a*=pow(1.-r,1.89)*(.46+1.09*vapor);
   c=vec3(.64,.994,1.08);
 }else{
   float rim=pow(r,1.85);
   float spec=pow(max(0.,1.-length(vUv+vec2(.21,.34))),4.);
   c=mix(vec3(.167,.485,.58),vec3(1.15,1.29,1.4),.21+.62*vDrop.z+.16*rim)+spec*1.73;
   a*=1.-smoothstep(.24,.99,r);
 }
 gl_FragColor=vec4(c,a*mix(1.,.48,uReflected));
}
`

function strips(segments,rows,open){
 const geo=new T.InstancedBufferGeometry(),p=[],uv=[],idx=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
    const x=(open?i/segments*2-1:i/segments),y=j/rows
    const id=p.length/3
    p.push(x,y,0);uv.push(x,y)
    if(i&&j)idx.push(id-segments-2,id-segments-1,id,id,id-1,id-segments-2)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx)
 return geo
}

export function splashes(o){
 const group=new T.Group(),rng=random(62741)
 const build=(geo,vs,fs,order,fill)=>{
   const seed=[],form=[]
   const add=(slot,type,a,delay,width,lift,spread,shade)=>{
     seed.push(slot,type,a,delay);form.push(width,lift,spread,shade)
   }
   for(let i=0;i<6;i++)fill(i,add)
   geo.setAttribute('aSeed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
   geo.setAttribute('aForm',new T.InstancedBufferAttribute(new Float32Array(form),4))
   geo.instanceCount=seed.length/4
   const mesh=new T.Mesh(geo,shader(o.g,vs,fs,{transparent:true,forceSinglePass:true,side:T.DoubleSide,depthWrite:false}))
   mesh.frustumCulled=false;mesh.renderOrder=order;mesh.layers.enable(3)
   group.add(mesh)
 }
 build(strips(138,12,false),sheetV,sheetF,6,(i,add)=>{
    add(i,0,0,0,TAU,4.18,2.18,.92)
    add(i,.49,1.32,.092,TAU,3.33,3.18,.61)
    add(i,.65,2.31,.158,TAU,4.86,1.03,.82)
 })
 build(strips(1,11,true),threadV,threadF,7,(i,add)=>{
   for(let j=0;j<74;j++)
     add(i,rng(0,9),j*2.4,rng(.008,.26),rng(.019,.091),rng(2.76,5.85),rng(.46,3.37),rng())
 })
 const quad=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 build(quad,dropV,dropF,8,(i,add)=>{
   for(let j=0;j<78;j++)add(i,0,rng(0,TAU),rng(.03,.32),rng(.107,.325),rng(1.95,4.86),rng(.86,3.27),rng())
   for(let j=0;j<1950;j++){
     const angle=rng(0,TAU),spread=rng(.57,4.17)
     add(i,1,angle,rng(0,.292),.0032+.022*rng()**3,5.69-spread*.56+rng(-1.42,1.35),spread,rng())
   }
   if(i%2===0)for(let j=0;j<550;j++)
     add(i,2,rng(0,TAU),rng(.161,.523),rng(.003,.0126),rng(2.42,4.43),rng(.11,1.35),rng())
 })
 group.visible=false
 o.scene.add(group)
 return group
}
