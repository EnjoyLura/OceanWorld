import * as T from 'three'
import {common,U,shader,V3} from './light.js'
import {random,TAU,sin,cos,smooth,mix,max,sq,PI} from './math.js'
import {bufferBuilder} from './assets.js'
const pointV=`
uniform float uT,uAir,uSwim,uBreach;
uniform vec2 uScreen;
uniform vec3 uEye;
attribute vec4 aKind;
varying vec4 vEffect;
varying float vShine;
void main(){
 vec3 p=position;
 float s=aKind.y,t=uT;
 float k=aKind.x;
 float alpha=1.;
 float sz=aKind.z;
 if(k<.5){
   p+=vec3(.29*sin(.56*t+7.*s),t*(.032+s*.064),.29*cos(.74*t+6.1*s));
   p=uEye+mod(p-uEye+14.,28.)-14.;
   float d=length(p-uEye);
   alpha=(1.-smoothstep(6.,10.,d))*smoothstep(.72,2.1,d)*(.095+s*.245);
   alpha*=1.-uAir;
   sz*=1.+.06*sin(1.6*t+s*43.);
 }else if(k<1.5){
   float f=fract(s+uT*aKind.w);
   p.y+=f*31.;
   p.x+=sin(7.1*f+37.*s)*.53+.19*sin(2.7*uT+s*53.);
   p.z+=cos(4.5*f+47.*s)*.41;
   alpha=smoothstep(0.,.09,f)*(1.-smoothstep(.84,1.,f))*(1.-uAir);
   alpha*=1.-smoothstep(15.,27.,length(p-uEye));
   sz*=.6+.65*f;
 }else{
   float phase=2.5-uBreach;
   float age=(phase-s*.32)*.86;
   vec3 delta=vec3(p.x*age*1.17,p.y*age-.5*10.2*age*age,-p.z*mix(.62,1.,age));
   vec3 viewP=delta+vec3(.23*s-.12,-.57,0.);
   p=uEye+viewP*mat3(viewMatrix);
   alpha=uAir*smoothstep(.0,.09,age)*(1.-smoothstep(.57,1.44,age));
   sz*=.78+.37*age;
 }
 float d=length(uEye-p);
 vec4 v=viewMatrix*vec4(p,1.);
 float rad=sz*projectionMatrix[1][1]*uScreen.y/max(.09,-v.z);
 vShine=.77+.24*sin(s*742.+uT*1.8);
 alpha*=smoothstep(.29,1.,rad)*smoothstep(.05,.49,d);
 alpha*=1.-smoothstep(-.34,.05,p.y)*step(k,1.5);
 gl_PointSize=clamp(rad,.94,k<.5?3.8:158.);
 gl_Position=projectionMatrix*v;
 if(alpha<.009)gl_Position=vec4(2.,2.,2.,1.);
 vEffect=vec4(k,alpha,d,s);
}`
const pointF=`
varying vec4 vEffect;
varying float vShine;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;
 float r=length(uv);
 if(r>=1.)discard;
 float alpha=vEffect.y;
 vec3 col;
 if(vEffect.x<.5){
    alpha*=exp(-r*r*3.4)*.52;
    col=vec3(.59,.86,.96)*vShine;
 }else{
    vec3 n=vec3(uv,sqrt(1.-r*r));
    float a=pow(1.-n.z,2.);
    float spec=pow(max(0.,dot(n,normalize(vec3(-.32,-.54,.78)))),23.);
    float edge=smoothstep(.42,.96,r);
    float light=smoothstep(.46,.93,uv.y);
    float haze=1.-smoothstep(.07,.94,r);
    col=mix(vec3(.018,.11,.175),vec3(.53,.842,.96),light*.88);
    col+=vec3(.61,.88,1.)*a+spec*vec3(2.8,3.,3.1);
    alpha*=(.18+haze*.17+spec*.9+edge*.53+light*.29)*(1.-smoothstep(.91,1.,r));
    alpha*=.83;
 }
 gl_FragColor=vec4(col,min(.99,alpha));
}`
export function drift(o){
 const v=[],data=[],rng=random(93408)
 const point=(x,y,z,k,r,a=0)=>{v.push(x,y,z);data.push(k,rng(),r,a)}
 for(let i=0;i<336;i++)point(rng(-14,14),rng(-14,14),rng(-14,14),0,rng(.003,.0115))
 for(const [x,y,z] of [[-2,-26,-17],[3,-28,-40],[-4,-24,-57],[2.1,-31,-76],[-1.35,-35,-98],
    [3,-41,-128],[1.4,-42,-136],[-.8,-43,-155],[-7.4,-47,-186],[2,-43,-194],[-3,-25,-206],
    [9.3,-31,-215],[-85,-27,-44],[84,-32,-73],[97,-42,-168],[-103,-41,-165],[63,-23,31]]){
   for(let i=0;i<29;i++)point(x+rng.bell()*.69,y,z+rng.bell()*.7,1,.009+.102*rng()**3,rng(.018,.046))
 }
 for(let i=0;i<164;i++)point(rng(-3,3),rng(2.7,7.1),rng(1.15,5.86),2,rng(.004,.029))
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('aKind',new T.Float32BufferAttribute(data,4))
 const points=new T.Points(geo,shader(o.g,pointV,pointF,{transparent:true,depthWrite:false}))
 points.frustumCulled=false;points.renderOrder=9
 o.scene.add(points)
}
// Humpback rostrum, with raised, irregular rows of tubercles modelled in the surface.
function snout(){
 const b=bufferBuilder(),rng=random(17718)
 const Ny=114,Nx=144
 const knobs=[]
 for(const row of [-1,0,1]){
   for(let i=0;i<10;i++){
     const v=.07+.095*i+rng(-.027,.027)
     knobs.push([(row*.62+rng(-.06,.06)),v,rng(.034,.061)])
   }
 }
 for(let j=0;j<=Ny;j++){
   const v=j/Ny
   const width=1.168*Math.sqrt(1-v**13)*(.97+.025*cos(v*5))
   for(let i=0;i<=Nx;i++){
     const u=i/Nx*2-1
     const x=u*width,z=-.57-v*1.3
     let y=-.886+.017*cos(v*3.8)-.131*u*u-.29*smooth(.94,1,v)
     y+=.013*cos(u*11)*sin(2.4*v)+.0016*cos(19*u+35*v+u*u*9.)
     let relief=0
     for(const k of knobs){
       const dist=(sq((u-k[0])*width)+sq((v-k[1])*1.19))/sq(k[2])
       relief+=k[2]*Math.exp(-2.7*dist)
     }
     y+=relief*.59
     const n=b.add(x,y,z,u,v,[relief*15,0,0])
     if(j&&i)b.quad(n-Nx-2,n-Nx-1,n,n-1)
   }
 }
 return b.done()
}
const headV=`
uniform float uT,uSwim,uChin;
varying vec3 vN,vView,vSurf;
varying vec2 vUv;
varying float vRelief;
void main(){
 vec3 p=position;
 vSurf=p;vUv=uv;vRelief=color.r;
 p.y*=uChin+.019*sin(uT*1.63)+.026*uSwim*sin(2.75*uT);
 p.y*=1.565/projectionMatrix[1][1];
 p.x+=.028*sin(uT*1.36);
 p.x*=1.-.23*clamp((projectionMatrix[0][0]/projectionMatrix[1][1]-.86),0.,1.);
 vN=normalize(normal*mat3(viewMatrix));
 vView=p*mat3(viewMatrix);
 gl_Position=projectionMatrix*vec4(p,1.);
 gl_Position.z=(gl_Position.z+gl_Position.w)*.092-gl_Position.w*.34;
}`
const headF=common+`
uniform sampler2D tSkin;
varying vec3 vN,vView,vSurf;
varying vec2 vUv;
varying float vRelief;
void main(){
 vec3 n=normalize(vN),eye=-normalize(vView);
 vec2 uv=vSurf.xz;
 vec3 bump=texture2D(uWave,uv*vec2(.77,.291)).xyz-.5;
 vec3 grain=texture2D(tSkin,uv*vec2(1.03,.59)).rgb;
 float spot=texture2D(uWave,uv*vec2(.69,1.27)).b;
 n=normalize(n+bump*.159+(grain-.5)*.119);
 float facing=SAT(dot(eye,n));
 float rim=pow(1.-facing,3.);
 float light=pow(SAT(dot(reflect(-eye,n),uSun)),20.);
 float fleck=smoothstep(.245,.49,grain.b*(.42+spot*.58)+.288*vRelief);
 float stripe=sin(vSurf.x*23.+.5*sin(vSurf.z*5.));
 vec3 c=vec3(.003,.008,.021)+vec3(.005,.014,.019)*max(0.,dot(uSun,n));
 c+=vec3(.019,.048,.084)*rim+vec3(.053,.123,.2)*light;
 c+=vec3(.15,.192,.212)*fleck;
 c*=.69+.29*caustic(vView+uEye);
 c*=.62+grain.g*1.09+.17*stripe;
 c*=mix(1.,.54,smoothstep(.06,.27,vRelief));
 c*=mix(1.,.32,uTrench);
 gl_FragColor=vec4(c,1.);
}`
export class Rider {
 constructor(o){
   this.o=o
   this.m=new T.Mesh(snout(),shader({...o.g,tSkin:U(o.assets.rock),uChin:U(1)},headV,headF,{vertexColors:true,side:T.FrontSide,depthWrite:true}))
   this.m.renderOrder=11
   this.m.frustumCulled=false
   this.enabled=true
   o.scene.add(this.m)
 }
 update(){
   const o=this.o
   this.m.visible=this.enabled&&!o.lastAir
   if(!this.m.visible)return
   const pitch=o.cam.rotation.x
   this.m.material.uniforms.uChin.value=1.087-.153*smooth(-.058,.775,pitch)+.23*smooth(-16,-23,o.cam.position.y)*(1.-smooth(.16,.79,pitch))
 }
}
