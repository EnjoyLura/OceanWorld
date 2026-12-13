import * as T from 'three'
import {common,screenVertex,screen,shader,U} from './light.js'

const base=common+screen+`
uniform sampler2D tDepth,tScene,tLight,tBloom,tSmall,tTiny;
uniform float uFocus,uAperture,uPhotoFX;
float viewDepth(vec2 q){return linearZ(textureLod(tDepth,q,0.).r);}
vec3 positionAt(vec2 q){return viewRay(q)*viewDepth(q);}
`
const volume=base+`
float shadowAt(vec3 p){
 vec3 v=(uShadowMat*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(v.x-.5),abs(v.y-.5))>.491||v.z>1.||v.z<0.)return 1.;
 return mix(1.,step(v.z-.0009,textureLod(uShadow,v.xy,0.).r),uShadowMix);
}
vec3 beams(vec3 viewDir,float dist){
 if(uAir>.5)return vec3(0.);
 vec3 rd=normalize(viewDir);
 float L=min(61.,dist*length(viewDir));
 float dotS=SAT(dot(rd,uSun));
 float inc=L/float(STEPS);
 // Trapezoid centres, with a small, fixed interleave. Prefilter each shaft
 // over the actual integration length to keep long rays out of the noise floor.
 float offset=.5+.17*(fract(dot(floor(gl_FragCoord.xy),vec2(.25,.5)))-.375);
 float footprint=log2(max(1.,inc*length(waterUV(rd))*1.65));
 vec3 stepD=rd*inc;
 vec3 at=uEye+stepD*offset;
 float sum=0.;
 for(int i=0;i<STEPS;++i){
   vec2 crossP=waterUV(at);
   float spread=max(.0,-at.y)*.017+footprint;
   float w=texture2DLodEXT(uWave,crossP*.019+vec2(.004,-.002)*uT,1.84+spread).b;
   float w2=texture2DLodEXT(uWave,crossP.yx*.042-vec2(.008,.002)*uT,2.34+spread).b;
   float lit=pow(max(.0,w*.86+w2*.59-.677),2.)*4.2;
   float ripple=texture2DLodEXT(uCaustic,crossP*.069,2.8+spread).r;
   float l=max(0.,lit+.13*ripple-.026);
   float d=(float(i)+offset)*inc;
   sum+=l*shadowAt(at)*exp(min(0.,(at.y+8.)*.042)-d*.056);
   at+=stepD;
 }
 vec3 tint=mix(vec3(.16,.68,.78),vec3(.21,.5,.88),uTrench*.82);
 tint=mix(tint,vec3(.56,.99,.77),uKelps*.46);
 vec2 rays=rd.xy+rd.z*vec2(.156,.84);
 float B=atan(rays.x,rays.y);
 float plume=textureLod(uWave,vec2(B/PI-.002*uT+.01*uEye.x,.35+uT*.002+rd.y*.035),2.3).b;
 float aperture=smoothstep(.28,.91,plume)*smoothstep(.05,.6,rd.y)*(1.-pow(dotS,42.));
 return tint*sum*inc*(1.+2.66*aperture)*(.018+.141*pow(dotS,4.)+.043*max(0.,rd.y));
}
float ao(vec2 uv,float dz){
 if(dz>47.||uAir>.5||uQuality<.5)return 1.;
 vec3 p=viewRay(uv)*dz;
 vec2 st=uPixel*1.5;
 vec3 a1=positionAt(uv+vec2(st.x,0.))-p;
 vec3 a2=p-positionAt(uv-vec2(st.x,0.));
 vec3 b1=positionAt(uv+vec2(0.,st.y))-p;
 vec3 b2=p-positionAt(uv-vec2(0.,st.y));
 vec3 n=normalize(cross(abs(a1.z)<abs(a2.z)?a1:a2,abs(b1.z)<abs(b2.z)?b1:b2));
 float angle=fract(dot(floor(gl_FragCoord.xy),vec2(.25,.5)))*TAU;
 vec2 dir=vec2(sin(angle),cos(angle));
 float total=0.;
 float radius=min(.16,.58/max(dz,.2));
 for(int i=0;i<16;i++){
   float t=(float(i)+.42)/16.;
   vec2 dv=(dir*vec2(uScreen.y/uScreen.x,1.))*(.022+t*t)*radius;
   vec3 r=positionAt(uv+dv)-p;
   float len=max(.0001,length(r));
   total+=max(0.,dot(n,r)/len-.105)*(1.-smoothstep(.18,1.12,len));
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return 1.-min(.61,total*.15)*(1.-smoothstep(18.,47.,dz));
}
void main(){
 float z=viewDepth(vUv);
 vec3 v=beams(worldRay(vUv),z);
 gl_FragColor=vec4(v,ao(vUv,z));
}
`
const blur=`
uniform sampler2D tInput;
uniform vec2 uPixel;
uniform float uThreshold;
varying vec2 vUv;
void main(){
 vec3 outc=vec3(0.);float total=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec3 rgb=texture2D(tInput,vUv+uPixel*vec2(float(i),float(j))*1.55).rgb;
   if(any(greaterThanEqual(floatBitsToUint(abs(rgb)),uvec3(0x7f800000u))))rgb=vec3(0.);
   float l=max(rgb.r,max(rgb.g,rgb.b)),weight=1./(1.+.59*float(i*i+j*j));
   if(uThreshold>.0){weight/=1.+.28*l;rgb*=smoothstep(uThreshold*.5,uThreshold*1.6,l);}
   total+=weight;outc+=rgb*weight;
 }
 gl_FragColor=vec4(outc/max(.001,total),1.);
}
`
const finish=base+`
vec3 aa(vec2 uv){
 vec3 c=texture2D(tScene,uv).rgb;
 if(uQuality<.1)return c;
 vec3 C=vec3(.30,.56,.14);
 vec2 t=uPixel;
 float l1=dot(C,texture2D(tScene,uv+t*vec2(-1.,-1.)).rgb);
 float l2=dot(C,texture2D(tScene,uv+t*vec2(1.,-1.)).rgb);
 float l3=dot(C,texture2D(tScene,uv+t*vec2(-1.,1.)).rgb);
 float l4=dot(C,texture2D(tScene,uv+t*vec2(1.,1.)).rgb);
 float l=dot(c,C);
 float lo=min(l,min(min(l1,l2),min(l3,l4)));
 float hi=max(l,max(max(l1,l2),max(l3,l4)));
 if(hi-lo<max(.008,.15*hi))return c;
 vec2 d=vec2(l3+l4-l1-l2,l1+l3-l2-l4);
 float r=max(.003,(l1+l2+l3+l4)*.03125);
 d=clamp(d/(min(abs(d.x),abs(d.y))+r),vec2(-5.),vec2(5.))*t;
 vec3 a=.5*(texture2D(tScene,uv+d/6.).rgb+texture2D(tScene,uv-d/6.).rgb);
 vec3 b=.5*a+.25*(texture2D(tScene,uv+d*.5).rgb+texture2D(tScene,uv-d*.5).rgb);
 float lum=dot(b,C);
 return mix(c,(lum<lo||lum>hi)?a:b,.74);
}
vec3 drop(vec2 p,float t,float scale){
 p*=scale;
 vec2 cell=floor(p);
 vec2 delta=fract(p)-.5;
 float n=hash(cell);
 float age=t-max(0.,n-.72)*.76;
 delta-=vec2(hash(cell+1.6)-.5,hash(cell+3.7)-.5)*.61;
 delta.y+=age*age*(.28+.68*n);
 float r=.024+.086*pow(n,3.);
 delta.y*=.78;
 float dist=length(delta)/r;
 float m=1.-smoothstep(.75,1.,dist);
 m*=smoothstep(.16,.76,n)*(1.-smoothstep(.7,2.1,age));
 return vec3(delta*m/r,m*pow(SAT(1.-length(delta/r-vec2(-.28,.54))*2.),3.));
}
vec3 film(vec3 c){
 c=max(c,vec3(.0));
 vec3 low=c*1.08;
 vec3 hi=1.-.45*exp(-(c-.509)*2.4);
 return sqrt(mix(low,hi,smoothstep(vec3(.48),vec3(.56),c)));
}
void main(){
 vec2 uv=vUv;
 vec2 center=vUv-.5;
 float vignette=dot(center,center);
 vec2 asp=vec2(uScreen.x/uScreen.y,1.);
 float glint=0.;
 if(uBreach>0.&&uAir>.5){
    float t=2.5-uBreach;
    vec2 p=uv*asp;
    vec3 a=drop(p,t,7.9)+drop(p+183.,t*.93,15.4)+drop(p+753.,t*1.13,22.);
    uv-=a.xy*.012/asp;
    glint=a.z*1.6;
    vec2 slope=texture2D(uWave,vec2(p.x,p.y+t*.65)*.16).rg-.5;
    uv+=slope*.146*exp(-t*5.7);
 }
 if(uAir<.5){
   if(uPulse.w>0.){
     float k=abs(length(center*asp)-uPulse.w*.058);
     uv+=center*.014*exp(-k*40.);
   }
 }
 uv=clamp(uv,vec2(.0001),vec2(.9999));
 vec3 color=aa(uv);
 if(uAperture>.01){
   float z=viewDepth(uv);
   float blurRadius=min(1.,abs(1.-uFocus/max(.2,z))*.86)*uAperture;
   vec2 dir=vec2(0.,1.);
   for(int i=0;i<24;i++){
      float r=sqrt((float(i)+1.)/24.);
      color+=textureLod(tScene,uv+r*dir/asp*blurRadius*.014,0.).rgb;
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   }
   color/=25.;
 }
 vec4 vol=texture2D(tLight,uv)*.34;
 vec2 offset=uPixel*vec2(1.55,1.55);
 vol+=.165*(texture2D(tLight,uv+offset)+texture2D(tLight,uv-offset)+texture2D(tLight,uv+vec2(offset.x,-offset.y))+texture2D(tLight,uv+vec2(-offset.x,offset.y)));
 color=color*vol.a+vol.rgb;
 vec3 bloom=texture2D(tBloom,uv).rgb*.20+texture2D(tSmall,uv).rgb*.29+texture2D(tTiny,uv).rgb*.51;
 color+=bloom*mix(.175,.082,uAir)+glint;
 color*=uExposure*(1.-.66*vignette);
 color+=max(0.,.295-abs(2.35-uBreach))*.64;
 color=film(color);
 float lum=dot(color,vec3(.23,.64,.13));
 color=mix(vec3(lum),color,1.085);
 color=color*1.045-.015;
 if(uPhotoFX>.5&&uPhotoFX<1.5)color=color*vec3(1.09,1.,.89)+vec3(.025,.005,0.);
 if(uPhotoFX>1.5&&uPhotoFX<2.5)color=mix(vec3(lum),color*vec3(1.,1.1,1.15),1.24);
 if(uPhotoFX>2.5)color=vec3(lum*1.12-.04);
 gl_FragColor=vec4(color,1.);
}
`
export class Finish {
 constructor(g,hdr){
   this.g=g
   this.hdr=hdr
   const type=hdr?T.HalfFloatType:T.UnsignedByteType
   const target=(depth=false)=>new T.WebGLRenderTarget(4,4,{type,depthBuffer:depth})
   this.scene=target(true)
   this.scene.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
   this.blooms=[target(),target(),target()]
   this.light=target()
   this.cam=new T.Camera()
   this.quad=new T.Mesh(new T.PlaneGeometry(2,2))
   this.quad.frustumCulled=false
   const post={...g,tScene:U(this.scene.texture),tDepth:U(this.scene.depthTexture),tLight:U(this.light.texture),
    tBloom:U(this.blooms[0].texture),tSmall:U(this.blooms[1].texture),tTiny:U(this.blooms[2].texture),
    uFocus:U(6),uAperture:U(0),uPhotoFX:U(0)}
   const frame={depthTest:false,depthWrite:false}
   this.vols=[12,22,36].map(steps=>shader(post,screenVertex,volume,{...frame,defines:{STEPS:steps}}))
   this.blur=shader({tInput:U(null),uPixel:U(new T.Vector2()),uThreshold:U(0)},screenVertex,blur,frame)
   this.finish=shader(post,screenVertex,finish,frame)
   this.params=post
 }
 set(w,h,q,msaa){
   const target=this.scene,samples=msaa?4:0
   if(samples!==target.samples){target.dispose();target.samples=samples}
   target.setSize(w,h)
   const k=q===0?3:2
   this.light.setSize(Math.ceil(w/k),Math.ceil(h/k))
   this.blooms.forEach((b,i)=>b.setSize(Math.max(1,w>>(i+2)),Math.max(1,h>>(i+2))))
   this.g.uScreen.value.set(w,h)
   this.g.uPixel.value.set(1/w,1/h)
   this.vol=this.vols[q]
 }
 draw(renderer){
   const draw=(rt,mat)=>{
     renderer.setRenderTarget(rt)
     this.quad.material=mat
     renderer.render(this.quad,this.cam)
   }
   draw(this.light,this.vol)
   const u=this.blur.uniforms
   let prev=this.scene
   for(const t of this.blooms){
     u.tInput.value=prev.texture
     u.uPixel.value.set(1/prev.width,1/prev.height)
     u.uThreshold.value=prev===this.scene?.77:0
     draw(t,this.blur)
     prev=t
   }
   draw(this.output||null,this.finish)
 }
}
