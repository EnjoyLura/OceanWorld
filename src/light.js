import * as T from 'three'
export const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const U=value=>({value})
export function globals(assets){
 return {
  uT:U(0),uStrand:U(null),uCalf:U(new T.Vector4(0,0,0,0)),uWake:U(new T.Vector4(0,0,0,0)),uTrail:U(null),uSubsea:U(null),uSubseaZ:U(null),uReflection:U(null),uCoast:U(0),uRefMatrix:U(new T.Matrix4()),uAir:U(0),uScale:U(1),uWave:U(assets.waves),uSky:U(assets.sky),uCaustic:U(null),
  uSun:U(V3(.17,.853,-.495).normalize()),uSide:U(V3(.0,0,0)),
  uShadow:U(null),uShadowMat:U(new T.Matrix4()),uShadowStep:U(1/2048),uShadowMix:U(1),
  uReflected:U(0),uVisitors:U(Array.from({length:3},()=>new T.Vector4(0,-8,0,1))),uFoaming:U(0),uJets:U(Array.from({length:6},()=>new T.Vector4())),uRipples:U(Array.from({length:6},()=>new T.Vector4(0,0,-10,0))),
  uPulse:U(new T.Vector4(0,0,0,-100)),uKelps:U(0),uTrench:U(0),
  uView:U(new T.Matrix4()),uInvProj:U(new T.Matrix4()),uEye:U(V3()),
  uScreen:U(new T.Vector2()),uPixel:U(new T.Vector2()),uNear:U(.05),uFar:U(1200),
  uBreach:U(0),uExposure:U(1),uSwim:U(0),uQuality:U(1),uGlow:U(0)
 }
}
export const common=`
uniform float uT,uAir,uShadowStep,uShadowMix,uKelps,uTrench,uBreach,uQuality,uSwim,uGlow;
uniform vec3 uSun,uEye;
uniform vec4 uPulse;
uniform mat4 uShadowMat;
uniform sampler2D uShadow,uWave,uCaustic,uSky;
#define PI 3.14159265359
#define TAU 6.28318530718
#define SAT(a) clamp(a,0.,1.)
float s2(float x){return x*x;}
vec3 lin(vec3 c){return c*c;}
float sqrLen(vec2 v){return dot(v,v);}
float hash(vec2 co){
 vec3 p=fract(vec3(co.xyx)*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
vec2 waterUV(vec3 p){return p.xz-p.y*uSun.xz/uSun.y;}
float shadowSoft(vec3 p,vec3 n){
 if(uShadowMix<.01)return 1.;
 vec3 w=(uShadowMat*vec4(p+n*.021,1.)).xyz*.5+.5;
 vec2 offset=abs(w.xy-.5);
 float mask=1.-smoothstep(.41,.495,max(offset.x,offset.y));
 if(mask<.001||w.z>1.||w.z<0.)return 1.;
 float d=w.z-.00034-.00046*(1.-max(0.,dot(n,uSun)));
 // Integrate a quadratic footprint over adjacent shadow texels. As the
 // swimmer crosses a boundary, weights transfer without a quarter-step flash.
 vec2 grid=w.xy/uShadowStep;
 vec2 base=floor(grid)+.5;
 vec2 f=grid-base;
 vec2 a=.5*(.5-f)*(.5-f),b=.75-f*f,c=.5*(.5+f)*(.5+f);
 vec3 x=vec3(a.x,b.x,c.x),y=vec3(a.y,b.y,c.y);
 float s=0.;
 for(int j=0;j<3;j++)for(int i=0;i<3;i++){
   float z=textureLod(uShadow,(base+vec2(i-1,j-1))*uShadowStep,0.).r;
   s+=step(d,z)*x[i]*y[j];
 }
 return mix(1.,s,mask*uShadowMix);
}
float caustic(vec3 p){
 vec2 uv=waterUV(p)*.106;
 float l=texture2D(uCaustic,uv).r;
 float b=texture2D(uCaustic,vec2(.4,-.53)+uv.yx*vec2(.74,-.74)).r;
 return min(2.8,l*3.4+b*1.95);
}
vec3 deepWater(vec3 rd){
 float y=rd.y;
 float dep=max(0.,-uEye.y);
 float deep=SAT((dep-12.)*.032+uTrench*.42);
 vec3 horizon=mix(vec3(.00045,.089,.181),vec3(.00004,.0045,.036),deep);
 vec3 zenith=mix(vec3(.014,.395,.55),vec3(.0004,.05,.217),deep);
 vec3 nadir=mix(vec3(.00045,.023,.068),vec3(.00014,.0015,.014),deep);
 float vertical=pow(max(0.,y),.85);
 vec3 fog=mix(mix(horizon,nadir,smoothstep(0.,.8,-y)),zenith,vertical);
 fog+=vec3(.143,.318,.36)*pow(max(0.,dot(rd,uSun)),10.)*(1.-deep*.74);
 fog+=vec3(.42,.55,.48)*pow(max(0.,dot(rd,uSun)),52.)*(1.-deep*.79);
 fog*=1.+.32*(1.-smoothstep(1.,13.,dep));
 fog=mix(fog,fog*vec3(2.,1.18,.68),uKelps);
 return fog*mix(vec3(1.),vec3(.76,.77,1.13),uTrench)*mix(1.,.49,smoothstep(39.,77.,dep));
}
vec3 attenuation(float d){
 // Clear near field, with a longer transition into the blue at the limit of vision.
 float path=max(0.,d-.55)*mix(.48,1.,smoothstep(2.,21.,d));
 float haze=mix(.94,1.09,uKelps)+.13*uTrench+.55*smoothstep(44.,112.,d);
 return exp(-vec3(.047,.032,.0275)*path*haze)*(1.-smoothstep(86.,110.,d));
}
vec3 fogged(vec3 color,vec3 p){
 vec3 v=p-uEye;float d=max(.001,length(v));vec3 rd=v/d;
 vec3 fog=deepWater(rd);
 vec3 transmit=attenuation(d);
 vec3 f=mix(fog,color,transmit);
 if(uPulse.w>-.1){
   float k=length(p-uPulse.xyz)-uPulse.w;
   float mask=exp(-abs(k)*1.65)+.13*exp(-abs(k+1.8)*.29);
   f+=vec3(.06,.62,.58)*mask*(1.-smoothstep(22.,39.,uPulse.w));
 }
 return f;
}
vec3 lit(vec3 c,vec3 n,vec3 p,float ao,float shine,float scatter){
 vec3 V=normalize(uEye-p);
 float dep=max(0.,-p.y);
 float d=length(uEye-p);
 float nl=dot(n,uSun);
 float direct=SAT((nl+scatter)/(1.+scatter));
 float sky=n.y*.5+.5;
 float shadow=shadowSoft(p,n);
 float deep=SAT((dep-12.)*.027+uTrench*.26);
 float a=exp(-max(0.,dep-10.)*.029);
 float caustics=caustic(p);
 float cLight=mix(.56,1.,1.-deep)*(.58+caustics*.95);
 vec3 blue=mix(vec3(.439,.66,.731),vec3(.095,.29,.5),deep);
 vec3 ambient=blue*(.34+.63*sky)*ao;
 vec3 sunColor=mix(vec3(1.32,1.48,1.37),vec3(.38,.91,1.16),deep);
 sunColor*=mix(vec3(1.),vec3(1.1,1.03,.78),uKelps);
 float l=shadow*cLight*direct*mix(.6,1.,ao);
 float rim=pow(1.-SAT(dot(n,V)),3.);
 float spec=pow(SAT(dot(n,normalize(V+uSun))),26.);
 vec3 res=c*(ambient+sunColor*l)*a;
 res+=sunColor*(spec*.65*l+rim*(.06+.17*direct)*(.5+.5*shadow))*shine*a;
 res+=c*vec3(.6,.78,.84)*scatter*(.45+.35*rim)*ao;
 // A soft, short-range reflection lights small animals and restores warm coral pigments.
 res+=c*vec3(.58,.456,.355)*exp(-d*.102)*ao*(.48+.52*SAT(dot(n,V)));
 res+=c*(.08+.62*uGlow)*vec3(.74,.99,1.)*exp(-d*.071);
 return res;
}
vec3 tangentNormal(vec3 N,vec3 p,vec2 uv,vec3 m){
 vec3 q0=dFdx(p),q1=dFdy(p);vec2 st0=dFdx(uv),st1=dFdy(uv);
 vec3 q1perp=cross(q1,N),q0perp=cross(N,q0);
 vec3 T=q1perp*st0.x+q0perp*st1.x;
 vec3 B=q1perp*st0.y+q0perp*st1.y;
 float scale=inversesqrt(max(1e-18,max(dot(T,T),dot(B,B))));
 return normalize(N*m.z+(T*m.x+B*m.y)*scale);
}
`
export const inst=`
vec3 normalInst(mat4 mat,vec3 n){
 mat3 m=mat3(mat);
 return normalize(m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
}
`
export const screenVertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const screen=`
uniform mat4 uView,uInvProj;
uniform vec2 uScreen,uPixel;
uniform float uNear,uFar,uExposure;
varying vec2 vUv;
float linearZ(float z){return uNear*uFar/(uFar-z*(uFar-uNear));}
vec3 viewRay(vec2 uv){return (uInvProj*vec4(uv*2.-1.,.5,1.)).xyz;}
vec3 worldRay(vec2 uv){return mat3(uView)*viewRay(uv);}
`
export function shader(uniforms,vert,frag,options={}){
 return new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,...options})
}
