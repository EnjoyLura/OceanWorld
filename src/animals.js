import * as T from 'three'
import {V3,U,common,inst,shader} from './light.js'
import {center,channel,floorY} from './route.js'
import {PI,TAU,sq,random,noise,smooth,sin,cos,hypot,mix,sqrt,max,min,clamp,abs,atan2} from './math.js'
export const species={
 tang:{title:'蓝刺尾鱼',raw:'parrot',area:0,style:1,size:.43,tip:'它把一抹蓝留在珊瑚之间。认准尾柄上那枚鲜黄的三角。'},
 butterfly:{title:'条纹蝶鱼',raw:'yellow',area:0,style:2,size:.38,tip:'它常结伴在礁石间穿行。黑色斜纹把鱼身分成一束束亮黄。'},
 idol:{title:'镰鱼',raw:'idol',area:1,style:0,size:.41,tip:'长长的白色背鳍像一截飘带，转弯时会在身后画出弧线。'},
 anthias:{title:'金色花鮨',raw:'parrot',area:1,style:3,size:.34,tip:'顺着珊瑚上方的浅流游去，橙色的小鱼会成群掠过身边。'},
 lion:{title:'蓑鲉',raw:'lion',area:7,style:0,size:.62,tip:'在石柱投下的阴影里慢慢找。展开的条纹胸鳍像两把羽扇。'},
 silver:{title:'沙丁鱼',raw:'silver',area:3,style:4,size:.48,tip:'鱼群转身时，鳞片同时反射日光，整条水道仿佛闪过一道银光。'},
 ray:{title:'白点鹰鳐',raw:'ray',area:2,style:5,size:4.5,tip:'深色背部布满浅白斑点。向上望，还能看见翼下掠过的亮光。'},
 manta:{title:'蝠鲼',raw:'manta',area:2,style:6,size:6.3,tip:'头部两侧卷起的头鳍是它的标志。宽大的胸鳍舒展如翼。'},
 jelly:{title:'星灯水母',area:4,style:10,size:1.76,tip:'深水中的微光随伞体一收一放。这是鲸途海域特有的幻想生物。'},
 turtle:{title:'绿海龟',raw:'turtle',area:6,style:7,size:1.84,tip:'它拨动两只前鳍，沿着藻叶间透下来的光慢慢上浮。'},
 dolphin:{title:'宽吻海豚',raw:'dolphin',area:10,style:8,size:2.9,tip:'在泻湖的白沙上方，海豚用短促的哨音呼唤同伴。'},
 shark:{title:'鲸鲨',raw:'shark',area:9,style:9,size:9.8,tip:'庞大身影从断崖外浮现。背上的白色斑点像一幅独特的星图。'},
 whale:{title:'座头鲸',raw:'whale',area:8,style:11,size:14.8,tip:'宽阔的尾鳍上下摆动，长长的胸鳍划过深蓝。鲸歌在海湾里久久回荡。'}
}
const animalV=inst+`
uniform float uT;
#ifdef CALF
uniform float uStroke,uPower,uBend;
#endif
varying vec3 vNormal,vPos,vLocal;
varying vec2 vUv;
varying float vAdv,vHue;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec3 p=position,n=normal;
 vLocal=p;vUv=uv;
 float phi=instanceColor.x;
 float size=instanceColor.y;
 vAdv=instanceColor.z;vHue=size;
 float back=1.-smoothstep(-.96,.32,p.z);
 #if STYLE==5 || STYLE==6
   float q=abs(p.x),wing=smoothstep(.154,.998,q);
   float k=uT*(1.67+size*.45)+phi;
   float t=k-1.64*q+.72*p.z;
   float lift=(.67*sin(t)+.155*sin(t*2.+.94));
   float h=lift*(q-.13)*smoothstep(.135,.35,q);
   float a=sign(p.x)*(.94*lift-.52*q*cos(t))*smoothstep(.12,.49,q);
   p.y+=h+.024*sin(k+1.7);
   p.x*=1.-.19*lift*lift*wing;
   n.xy=turn(a)*n.xy;
   float tail=1.-smoothstep(-.92,-.04,p.z);
   #if STYLE==5
     float thread=1.-smoothstep(-.622,-.271,p.z);
     p.xy=mix(p.xy,vec2(.006,-.013)+(p.xy-vec2(.006,-.013))*vec2(.31,.163),thread);
     p.x+=.094*tail*sin(k+3.23*p.z);
     p.y+=.073*tail*cos(k*.87+3.04*p.z);
     p.z-=.72*tail;
   #else
     p.x+=.054*tail*sin(k+3.4*p.z);
     p.y+=.059*tail*cos(k+2.9*p.z);
   #endif
 #elif STYLE==7
   float stroke=uT*2.39+phi;
   float flipper=smoothstep(.32,.91,abs(p.x))*smoothstep(-.27,.16,p.z);
   float steer=.42*sin(stroke-abs(p.x)*1.6);
   p.y+=flipper*steer;
   p.x*=1.-.26*flipper*abs(steer);
   p.z+=.22*flipper*cos(stroke);
   n.xy=turn(sign(p.x)*flipper*steer*1.84)*n.xy;
   p.x+=back*.038*cos(stroke);
 #elif STYLE==8 || STYLE==11
   #if STYLE==8
    float stroke=uT*3.57+phi;
    float jump=smoothstep(-1.72,.74,instanceMatrix[3].y);
    float amplitude=mix(.22,.042,jump);
    float tailFin=1.-smoothstep(-.901,-.713,p.z);
    p.z-=.24*back*back;
    p.x*=.93+.42*tailFin;
    p.y*=.865+.083*smoothstep(.29,.47,p.y);
    p.y-=.198*jump*back*back;
    n.zy=turn(.19*jump*back)*n.zy;
   #else
    #ifdef CALF
    float stroke=uStroke;
    float amplitude=.102+.165*uPower;
    p.x+=uBend*.193*back*back;
    n.xz=turn(uBend*.37*back)*n.xz;
    p.x*=.918;p.y*=.79;
    float spread=smoothstep(.25,.53,abs(p.x))*smoothstep(-.57,.04,p.z);
    p.x*=1.+.23*spread;
    p.y+=.15*spread;
    p.y+=.054*back;
    #else
    float stroke=uT*1.39+phi;
    float amplitude=.145;
    p.x*=.78;p.y*=.76;
    #endif
    float fin=smoothstep(.24,.56,abs(p.x))*smoothstep(-.65,-.06,p.z);
    p.y+=fin*.13*cos(stroke*.62);
   #endif
   float a=stroke+3.1*p.z;
   p.y+=amplitude*back*sin(a)+.014*cos(stroke);
   p.z+=.048*back*(1.-cos(a*2.));
   n.zy=turn(back*amplitude*(3.1*cos(a)-1.57*sin(a)))*n.zy;
 #else
   #if STYLE==9
    p.x*=.68;p.y*=.68;
    float t=uT*1.45+phi;
    float amp=.234;
   #else
    #if STYLE==1 || STYLE==3
      p.x*=.72;
      p.y*=.87;
    #endif
    float t=uT*(7.8+size*3.3)+phi;
    float amp=.161;
   #endif
   float a=t+p.z*3.4;
   float swing=sin(a);
   p.x+=amp*(back*back+.048)*swing;
   n.zx=turn(amp*back*(3.4*back*cos(a)-2.3*swing))*n.zx;
   p.z+=.047*back*swing*swing;
 #endif
 mat4 m=modelMatrix*instanceMatrix;
 vNormal=normalInst(m,n);
 vPos=(m*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const animalF=common+`
uniform sampler2D tSkin,tDetail;
uniform float uReflected;
varying vec3 vNormal,vPos,vLocal;
varying vec2 vUv;
varying float vAdv,vHue;
float ellipse(vec2 a,vec2 b,vec2 scale){
 return length((a-b)/scale);
}
void main(){
 vec3 p=vLocal;
 vec3 N=normalize(vNormal);
 if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(uEye-vPos);
 vec3 c=texture2D(tSkin,vUv).rgb;
 float gleam=.39;
 float scatter=.17;
 vec3 baseSkin=c;
 #ifdef DETAIL
 vec3 nm=texture2D(tDetail,vUv).xyz*2.-1.;
 N=tangentNormal(N,vPos,vUv,normalize(mix(vec3(0.,0.,1.),nm,.65)));
 #endif
 #if STYLE==1
   vec3 azure=mix(vec3(.018,.108,.76),vec3(.075,.46,1.18),smoothstep(-.33,.11,p.y));
   float a=ellipse(p.zy,vec2(.06,.22),vec2(.64,.16));
   float b=ellipse(p.zy,vec2(.22,.128),vec2(.27,.12));
   float band=1.-smoothstep(.90,1.,a);
   band*=smoothstep(.83,1.,b);
   float black=max(band,1.-smoothstep(.081,.125,abs(.51*p.z-p.y+.293)+.41*max(.0,p.z+.11)));
   black=max(black,smoothstep(.385,.457,abs(p.y)));
   float yellow=1.-smoothstep(-.565,-.54,p.z-abs(p.y)*1.4);
   c=mix(azure,vec3(.012,.025,.112),black);
   c=mix(c,vec3(.98,.92,.02),yellow*(1.-smoothstep(.23,.325,abs(p.y))));
   float eye=length(p.zy-vec2(.632,.14));
   c=mix(c,vec3(.084,.084,.056),1.-smoothstep(.048,.058,eye));
   c+=vec3(.94)*(1.-smoothstep(0.,.02,length(p.zy-vec2(.648,.15))));
 #elif STYLE==2
   // Resolve the diagonal stripes by their footprint. A distant fish
   // keeps its mean colour even when a stripe is narrower than a pixel.
   float phase=(p.z+p.y*.57)*17.2+.89*p.y*p.y;
   float width=fwidth(phase);
   float band=min(1.12,.035+.48*width);
   float coverage=1.-smoothstep(.4325-band,.4325+band,cos(phase));
   float unresolved=smoothstep(1.67,4.36,width);
   coverage=mix(coverage,.642,unresolved);
   vec3 body=mix(vec3(.94,1.,1.),vec3(1.04,1.0,.031),SAT(smoothstep(.16,.48,p.y)+.54*smoothstep(.29,.55,-p.z)));
   float mask=coverage*smoothstep(-.63,-.38,p.z)*(1.-smoothstep(.39,.58,p.z));
   mask*=smoothstep(-.62,-.35,p.y);
   c=sqrt(mix(lin(body),lin(vec3(.018,.031,.053)),mask));
   c=mix(c,texture2D(tSkin,vUv).rgb,smoothstep(.34,.6,p.z));
 #elif STYLE==3
   vec3 orange=mix(vec3(1.,.797,.54),vec3(1.05,.374,.071),smoothstep(-.42,.12,p.y));
   float lightness=dot(c,vec3(.25,.53,.22));
   c=orange*(.5+lightness*.96);
   float eye=length(p.zy-vec2(.622,.128));
   c=mix(c,vec3(.083,.043,.011),1.-smoothstep(.05,.065,eye));
   c+=.58*(1.-smoothstep(.0,.021,length(p.zy-vec2(.64,.14))));
   c+=.29*smoothstep(.32,.52,abs(p.y));
 #elif STYLE==4
   c=mix(c,vec3(.86,.96,1.),.23);
   c=mix(c,vec3(1.17,1.08,.38),1.-smoothstep(-.814,-.67,p.z));
   gleam=1.24;
 #elif STYLE==5 || STYLE==6
   scatter=.13;
   gleam=.21;
   float belly=1.-smoothstep(-.62,-.07,N.y);
   #if STYLE==5
     vec2 pp=p.xz*vec2(21.,17.);
     vec2 cell=floor(pp),q=fract(pp)-.5;
     float D=length(q-.38*(vec2(hash(cell),hash(cell.yx+11.4))-.5));
     float dots=mix(.049,1.-smoothstep(.089,.169,D),1.-smoothstep(.16,.46,length(fwidth(pp))))*smoothstep(.17,.92,hash(cell+37.));
     c+=dots*.86*smoothstep(-.058,.05,p.y)*smoothstep(-.71,-.16,p.z);
     c=mix(c,vec3(.052,.1,.174),.18);
   #endif
   float line=sin(81.*(p.z+.78*p.x*p.x));
   float gill=smoothstep(.27,.29,p.z)*(1.-smoothstep(.675,.696,p.z))*(1.-smoothstep(.175,.245,abs(p.x)))*smoothstep(.015,.064,abs(p.x));
   c*=1.-.71*belly*gill*smoothstep(.66,.96,line);
   c*=mix(vec3(.42,.59,.69),vec3(.89,1.,1.08),1.-smoothstep(.31,1.,length(p.xy*vec2(1.1,1.4))));
   c*=.86+.14*texture2D(uWave,p.xz*2.23).b;
 #elif STYLE==9
   vec2 pp=vec2(17.*p.x+6.4*p.y,24.*p.z);
   vec2 cell=floor(pp),q=fract(pp)-.5;
   float D=length(q-.42*(vec2(hash(cell),hash(cell+414.))-.5));
   float dots=mix(.024,1.-smoothstep(.062,.113,D),1.-smoothstep(.12,.33,length(fwidth(pp))))*smoothstep(.21,.6,hash(cell+3.));
   c+=dots*.57*smoothstep(-.09,0.,p.y);
   scatter=.11;gleam=.13;
 #elif STYLE==11
   float marks=texture2D(uWave,p.xz*2.39+p.y).r;
   c+=max(0.,marks-.69)*.4;
   scatter=.12;gleam=.19;
 #endif
 #if STYLE==1 || STYLE==3 || STYLE==2
   float sub=1.-smoothstep(.012,.049,length(fwidth(p.zy)));
   float scales=.94+sub*(.045*cos(p.y*116.+sin(65.*p.z))+.051*sin(87.*p.z+.4*sin(111.*p.y)));
   float stripe=.61+.87*dot(baseSkin,vec3(.24,.45,.31));
   c*=mix(1.,stripe,.51)*mix(1.,scales,1.-smoothstep(1.3,4.,length(uEye-vPos)));
   c=mix(c,c*vec3(.91,.93,1.01)*.73,smoothstep(.03,.49,p.y));
   c*=.896;
 #endif
 vec3 albedo=lin(c)*(.82+.27*vHue);
 vec3 light=lit(albedo,N,vPos,.93,gleam,scatter);
 #if STYLE==5 || STYLE==6
   float weight=pow(1.-SAT(dot(N,V)),2.);
   light*=mix(vec3(.53,.6,.7),vec3(.77,1.03,1.19),SAT(N.y*.66+.44));
   light+=vec3(.003,.028,.041)*weight;
   light*=1.-.68*smoothstep(.57,1.,weight);
   #if STYLE==5
   light+=vec3(.33,.49,.62)*dots*smoothstep(-.033,.005,p.y)*smoothstep(-.54,-.07,p.z);
   #endif
 #elif STYLE==4
   float flash=pow(SAT(dot(V,reflect(normalize(vec3(.17,-.42,-.83)),N))),8.);
   light+=vec3(.34,.55,.83)*(.136+flash*1.27)*(1.-.49*smoothstep(8.,36.,length(uEye-vPos)));
 #elif STYLE==11 || STYLE==9
   light*=mix(vec3(.37,.51,.63),vec3(.76,.97,1.06),SAT(N.y*.66+.44));
   light+=vec3(.035,.122,.163)*pow(1.-SAT(dot(N,V)),3.);
 #else
   light+=albedo*vec3(.13,.19,.22);
   light*=vec3(.83,.88,.92);
 #endif
 light+=vec3(.09,.89,.97)*vAdv*(.23+pow(1.-SAT(dot(N,V)),3.1));
 #if STYLE==8
   if(uAir>.5){
     if(uReflected>.5&&vPos.y<.025)discard;
     vec3 R=reflect(-V,N),sunD=normalize(vec3(.268,.501,-.823));
     float rim=pow(1.-SAT(dot(V,N)),3.);
     light=albedo*vec3(.82,.915,.975)*(.53+1.08*SAT(dot(N,sunD)));
     vec3 skyRay=normalize(vec3(R.x,max(.001,R.y)*1.74,R.z));
     vec2 coord=.5+.476*skyRay.xz*inversesqrt(1.+skyRay.y);
     vec3 clouds=textureLod(uSky,coord,3.92).rgb;
     vec3 env=mix(vec3(.016,.166,.215),lin(clouds)*vec3(.684,.851,1.14),smoothstep(-.18,.23,R.y));
     light+=vec3(.018,.028,.047)+env*(.176+.6*rim);
     light+=vec3(1.96,2.1,2.23)*pow(SAT(dot(R,sunD)),98.)+vec3(.15,.28,.33)*rim;
     gl_FragColor=vec4(mix(light,vec3(.41,.686,.874),1.-exp(-.003*length(vPos-uEye))),1.);
     return;
   }
 #endif
 #ifdef CALF
 vec3 specks=texture2D(uWave,p.xz*vec2(.89,1.12)+p.y*.69).rgb;
 light*=.77+specks.b*.41;
 light+=albedo*vec3(.036,.116,.151)+pow(1.-SAT(dot(N,V)),3.)*vec3(.022,.074,.094);
 light+=smoothstep(.68,.82,specks.b)*smoothstep(.31,.66,specks.r)*vec3(.176,.213,.22);
 light+=vec3(.064,.156,.208)*pow(SAT(dot(reflect(-V,N),uSun)),12.);
 if(uAir>.5){
   float fres=pow(1.-SAT(dot(N,V)),3.);
   vec3 sun=normalize(vec3(.268,.501,-.823));
   vec3 wetN=normalize(N+(specks-.5)*.046);
   vec3 R=reflect(-V,wetN);
   vec3 base=albedo*(.65+.69*SAT(dot(N,sun)))*(.73+.53*specks.b);
   base+=vec3(.061,.074,.079)*smoothstep(.664,.87,specks.b)*(.5+.48*specks.r);
   // Environment reflected by a thin wet film, with the same continuous
   // sky disc as the surrounding sea.
   vec3 ray=normalize(vec3(R.x,max(.0001,R.y)*1.74,R.z));
   vec2 skyUV=.5+.476*ray.xz*inversesqrt(1.+ray.y);
   vec3 sky=textureLod(uSky,skyUV,4.25).rgb;
   vec3 env=mix(vec3(.014,.125,.174),pow(sky,vec3(2.48))*vec3(.64,.82,1.08),smoothstep(-.17,.31,R.y));
   light=base+vec3(.012,.028,.041)+env*(.17+.54*fres);
   light+=vec3(1.38,1.27,1.11)*pow(SAT(dot(R,sun)),122.);
   gl_FragColor=vec4(light,1.);
   return;
 }
 #endif
 gl_FragColor=vec4(fogged(light,vPos),1.);
}`
export function animalMaterial(o,spec){
 const m=o.assets[spec.raw]
 return shader({...o.g,tSkin:U(m.map),tDetail:U(m.normal)},animalV,animalF,
 {defines:{STYLE:spec.style,...m.normal?{DETAIL:1}:{}},side:T.DoubleSide})
}
const up=V3(0,1,0),roll=new T.Matrix4(),mat=new T.Matrix4(),front=V3(),right=V3(),above=V3(),scale=V3()
function orient(f,p,s,bank){
 front.copy(f).normalize()
 right.crossVectors(up,front).normalize()
 above.crossVectors(front,right)
 return mat.makeBasis(right,above,front).multiply(roll.makeRotationZ(bank)).scale(scale.setScalar(s)).setPosition(p)
}
export class Fauna{
 constructor(o){
  this.o=o;this.groups={};this.loops=[];this.shoals=[];this.seen=[]
  this.highlights={}
  this.r=random(174898)
  for(const [id,spec] of Object.entries(species)){
   if(!spec.raw)continue
   const capacity=spec.size>=1.3?68:id==='silver'?1350:780
   const mesh=animalMaterial(o,spec)
   this.groups[id]=o.assets[spec.raw].geo.map(geo=>{
     const m=new T.InstancedMesh(geo,mesh,capacity)
     m.instanceMatrix.setUsage(T.DynamicDrawUsage)
     m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
     m.layers.set(4)
     if(id==='dolphin'){m.layers.enable(0);m.layers.enable(3)}
     m.frustumCulled=false;m.count=0;o.scene.add(m)
     return m
   })
  }
  this.populate()
 }
 school(id,x,y,z,rx,rz,dy,n,speed=1,seed=0,length=0,tilt=0){
   const rng=this.r,phi=seed||rng(0,TAU)
   let fish=Array.from({length:n},(_,i)=>({
     phi:phi+rng.bell()*.51,off:rng.bell()*.63,dx:rng.bell()*.24,dz:rng.bell()*.46,
     t:rng()*TAU,hue:rng(),size:(length||species[id].size)*rng(.69,1.32)
   }))
   this.shoals.push({id,x,y,z,rx,rz,dy,speed,fish,tilt})
 }
 orbit(id,x,y,z,rx,rz,dy,phase,speed,size,tilt=0,bank=0){
   this.loops.push({id,x,y,z,rx,rz,dy,phase,speed,size:size||species[id].size,tilt,bank,hue:this.r()})
 }
 populate(){
  const rng=this.r
  for(let i=0;i<39;i++){
    const z=-i*2.62+10,x=center(z),y=rng(-15.41,-9.1)
    const id=['butterfly','tang','anthias','idol','tang','butterfly','anthias','tang'][i%8]
    this.school(id,x,y,z,min(2.65,channel(-z)*.51),rng(1.33,3.8),.52,rng.int(6,13),rng(.25,.46)*rng.pick([-1,1]))
    if(i%4===0)this.school('silver',x,rng(-10.5,-5.8),z,4.8,4.1,.65,rng.int(14,28),.33,0,.61)
  }
  this.school('tang',1.2,-11.55,-6.2,2.6,1.7,.5,7,.32,.34,.57)
  this.school('butterfly',1.65,-12.91,-5.62,2.4,1.13,.65,6,-.41,-.46,.49)
  this.school('anthias',-1.19,-12.3,-49.9,2.12,1.3,.53,6,.39,.7,.425)
  this.school('tang',-.63,-12.28,-50.3,1.72,1.76,.51,8,.42,1.2,.46)
  for(let i=0;i<4;i++){
   this.school('silver',2,-8.4-i*2.04,-92-i*6,11,6,1.15,32,.21,1.3*i,.55)
  }
  for(let i=0;i<6;i++)this.school(rng.pick(['tang','anthias','butterfly']),rng(-5,5),rng(-17.23,-12),-88-rng(1,6),5,5,1,15,.28)
  const saveRandom=this.r
  this.r=random(77171)
  this.school('silver',.72,-10.17,-17.1,3.64,4.22,.96,23,.315,-.15,.63)
  this.school('silver',.24,-9.71,-30.6,4.13,3.87,1.16,20,-.271,-1.34,.62)
  this.school('silver',1.71,-13.26,-111.4,9.1,3.62,1.17,14,.197,-1.67,.53)
  this.school('butterfly',1.3,-13.79,-16.3,2.13,1.4,.32,7,-.36,1.7,.52)
  this.r=saveRandom
  // The rays intersect the camera's path in stages, crossing above and banking out to sea.
  for(const [id,x,y,z,rx,rz,dy,k,v,len,roll] of [
    ['ray',-.14,-10.48,-105.35,11,6.5,.73,PI,.171,4.18,.59],
    ['ray',7.4,-6.66,-117.3,8,6.4,.91,.32,-.179,4.68,-1.04],
    ['ray',-13.55,-4.27,-113.29,10.9,5.4,1.44,2.43,.19,4.7,.28],
    ['manta',-4,-6.79,-108,11,8.8,1.24,.26,-.162,5.46,-.28],
    ['ray',-1,-8,-105,10,7,1.5,4.73,-.148,4.37,.7],
    ['ray',6,-12.,-118,13,6,1.9,2.45,.144,4.7,-1.23],
    ['manta',6,-7.3,-126,11,8,1.23,.24,-.134,4.9,-1.],
    ['ray',-2.9,-6.2,-101,11,6.2,1.5,5.58,-.17,4.5,.29],
    ['ray',-4.84,-8.3,-123,12,6.2,.92,3.86,-.154,4.29,-.5]
  ])this.orbit(id,x,y,z,rx,rz,dy,k-24*v,v,len,0,roll)
  for(let i=0;i<5;i++){
    this.orbit('turtle',-82+rng(-9,6),-10.2+rng(-2.4,2.5),-35+i*1.8,6+rng(3,8),9,rng(.8,3),i*1.9,.105,rng(1.36,2.2),0,.22)
    this.orbit('dolphin',69,-4.4+i*.23,32-i*1.46,14.1+i,5.72+i*.87,1.08+i*.37,2.24+i*.388,.263,rng(2.5,3.21),-.48,.16)
    this.orbit('lion',88+rng(-5.3,5.3),-22+rng(-1,2),-55-i*5,rng(2.1,4.2),3,.67,i*.8,.22,rng(.57,.87))
  }
  this.orbit('turtle',-85.45,-11.25,-31.7,3.55,2.87,.97,-.47,.175,2.11,-.24,.29)
  this.orbit('whale',-105,-17.3,-159,15,11,2.4,.19,.139,15.4,.15,.14)
  this.orbit('whale',-105,-12.6,-162,17,10,2.01,-.78,.139,8.4,.15,.14)
  this.orbit('whale',-104,-26.2,-173,24,15,4.,2.02,.093,17,.64,.27)
  this.orbit('shark',99,-17.7,-178,16,10.1,2.3,-.04,.106,11.6,.26,.18)
  this.orbit('shark',94,-28,-183,14,16,3,2.8,-.128,9.32,.34,.19)
  for(const [x,y,z] of [[-82,-12,-36],[88,-21,-67],[69,-6,32],[104,-24,-174],[-105,-23,-159]]){
    for(let i=0;i<13;i++){
      const a=i*2.399,r=rng(4,19)
      const id=y< -22?'silver':rng.pick(['silver','tang','butterfly','idol','anthias'])
      this.school(id,x+sin(a)*r,y+rng(-1,3),z+cos(a)*r,5.68,4.1,.9,rng.int(7,19),rng(.13,.36),0,id==='silver'?.62:0)
    }
  }
  for(let i=0;i<330;i++){
   const x=rng(-183,183),z=rng(-294,124)
   if(abs(x)<25&&z<15||hypot(x-88,z+67)<28)continue
   const y=floorY(x,z)
   if(y<-32&&i%5===0){
     this.orbit(rng.pick(['manta','ray','dolphin']),x,rng(-22,-10),z,11,12,3,rng(0,TAU),.14)
   }
   this.school(y<-29?'silver':rng.pick(['silver','butterfly','idol','tang']),x,clamp(y+rng(5,11),-38,-6),z,6,5,1.2,rng.int(6,15),.26)
  }
  for(let i=0;i<36;i++){
    const a=i/36*TAU
    const x=147+cos(a)*39,z=11+sin(a)*53
    this.school(rng.pick(['tang','butterfly','silver','idol','anthias']),x,rng(-7,-3),z,4.2,3,1.15,rng.int(6,17),rng(.18,.5))
  }
  this.orbit('turtle',106,-3.46,21,6.3,14.6,.96,.73,.138,1.8,.19,.14)
  this.orbit('turtle',183,-4.77,24,6.3,10,.79,.22,.155,1.65,.34,.2)
 }
 show(id,p,dir,size,bank,phase,hue,t){
   const o=this.o,cam=o.cam.position,d=p.distanceTo(cam)
   const reach=min(112,55+size*24)
   if(d>reach)return
   const audible=o.listener?p.distanceTo(o.listener):d
   if(audible<max(24,size*3.4))this.seen.push({id,p:p.clone(),d:audible,size})
   if(!o.inView(p,size*.99+.15))return
   const k=d/size/(o.quality===0?(o.scale<.8?.36:.52):o.quality===1?.8:1)
   const lod=k<(size>1.4?7:11)?0:k<24?1:2
   const mesh=this.groups[id][lod],i=mesh.count
   if(i>=mesh.instanceMatrix.count)return
   const fade=reach>=110?1:1.-smooth(reach*.71,reach,d)
   if(fade<=.005)return
   mesh.setMatrixAt(i,orient(dir,p,size*.523*fade,bank))
   const pulse=o.g.uPulse.value
   const shine=(1-smooth(5,23,abs(d-pulse.w)))*(1-smooth(24,36,pulse.w))
   mesh.instanceColor.setXYZ(i,phase,hue,max(shine*.35,this.highlights[id]||0))
   mesh.count++
 }
 update(t){
   const cam=this.o.cam.position
   const p=V3(),dir=V3(),v=V3()
   this.seen.length=0
   for(const group of Object.values(this.groups))for(const mesh of group)mesh.count=0
   for(const f of this.loops){
     if(sq(f.x-cam.x)+sq(f.z-cam.z)>sq(114+f.rx+f.rz))continue
     const a=t*f.speed+f.phase,c=cos(a),s=sin(a),u=cos(f.tilt),w=sin(f.tilt)
     p.set(f.x+u*f.rx*s-w*f.rz*c,f.y+f.dy*sin(1.97*a+f.hue*2.),f.z+u*f.rz*c+w*f.rx*s)
     dir.set(u*f.rx*c+w*f.rz*s,1.97*f.dy*cos(1.97*a+f.hue*2.),-u*f.rz*s+w*f.rx*c).multiplyScalar(Math.sign(f.speed))
     if(f.id==='dolphin')p.y=min(-.77,p.y)
     const roll=f.bank*(.91+.38*cos(a*2))+.09*sin(t+f.phase)
     this.show(f.id,p,dir,f.size,roll,f.hue*TAU,f.hue,t)
   }
   for(const f of this.shoals){
     if(sq(f.x-cam.x)+sq(f.z-cam.z)+sq(f.y-cam.y)>sq(82+f.rx+f.rz))continue
     for(const fish of f.fish){
        const a=t*f.speed+fish.phi,c=cos(a),s=sin(a)
        const bob=t*.86+fish.t
        p.set(f.x+(f.rx+fish.dx)*s+fish.dx,f.y+f.dy*sin(a*2+fish.t)+fish.off+.19*sin(bob),f.z+f.rz*c+fish.dz)
        dir.set(f.rx*c*f.speed,2*f.dy*cos(a*2+fish.t)*f.speed+.155*cos(bob),-f.rz*s*f.speed)
        v.subVectors(p,cam)
        const d=v.length()
        if(d<2.68){
          if(d<.003)v.set(0,1,0)
          const dodge=1-smooth(.03,2.68,d)
          v.normalize()
          p.addScaledVector(v,.91*dodge);dir.addScaledVector(v,dodge*2.2)
        }
        this.show(f.id,p,dir,fish.size,sin(bob*.75)*.12-f.speed*.16,fish.t,fish.hue,t)
     }
   }
   this.visitors?.update(t)
   for(const group of Object.values(this.groups))for(const m of group){
     m.visible=m.count>0
     if(!m.visible)continue
     m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true
   }
 }
}
