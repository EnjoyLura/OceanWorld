import * as T from 'three'
import {shoalCode} from './shore.js'
import {common,screenVertex,screen,shader} from './light.js'

const sky=`
const vec3 sunAir=vec3(.268,.501,-.823);
vec3 horizonLight(vec3 ray){
 float warm=pow(SAT(dot(normalize(vec3(ray.x,.0001,ray.z)),normalize(vec3(sunAir.x,0.,sunAir.z)))),5.);
 return mix(vec3(.458,.725,.915),vec3(.717,.868,.987),warm);
}
vec3 skyColor(vec3 v,float blur){
 vec3 ray=normalize(vec3(v.x,max(.00001,v.y)*1.74,v.z));
 vec2 uv=.5+.476*ray.xz*inversesqrt(1.+ray.y);
 // Continuous disc UVs have no longitude branch cut or singular pole.
 vec3 sampleSky=blur>0.?textureLod(uSky,uv,blur).rgb:texture2D(uSky,uv).rgb;
 vec3 raw=pow(sampleSky/0.82353,vec3(2.77778));
 float white=smoothstep(.29,.96,raw.r/max(.001,raw.b));
 vec3 blue=raw*vec3(.153,.55,.947);
 vec3 cloud=raw*vec3(1.13,1.134,1.112);
 vec3 outc=mix(blue,cloud,pow(white,.787));
 vec3 extra=max(vec3(0.),outc-.58);
 outc=(min(outc,vec3(.58))+extra/(1.+extra*.85))*.962;
 outc=mix(horizonLight(v),outc,smoothstep(-.006,.126,v.y));
 float alignment=SAT(dot(v,normalize(sunAir)));
 float disc=blur>0.?0.:1.63*pow(alignment,960.)+6.*smoothstep(.99991,.99997,alignment);
 outc+=vec3(1.2,1.16,1.)*(.196*pow(alignment,58.)+disc);
 return outc;
}
`
// The same four large waves are sampled by the swimmer and the dolphin contacts.
// Cull sub-grid displacements gradually. Optical slopes are evaluated per pixel
// in world coordinates, independently of camera yaw and grid tessellation.
const waveVert=common.split("vec3 tangentNormal")[0]+`
uniform sampler2D uTrail;
uniform vec4 uWake,uCalf;
centroid varying vec3 vPos;
void main(){
 vec2 p=position.xy;
 float radius=max(abs(p.x),abs(p.y));
 // Hold the tessellation still relative to the wake while the camera
 // orbits. A detached photo camera can leave the high-density patch.
 float anchor=step(.5,dot(uCalf.zw,uCalf.zw))*(1.-smoothstep(15.,31.,distance(uEye.xz,uCalf.xy)));
 float extent=9.65+min(25.,max(0.,abs(uEye.y)-5.))*.76*(1.-anchor);
 vec2 offset=p*extent/(1.011-radius);
 float d=length(offset);
 vec2 w=mix(uEye.xz,uCalf.xy,anchor)+offset;
 float h=.24*sin(dot(w,vec2(.29,-.51))+1.95*uT)*(1.-smoothstep(45.,91.,d));
 h+=.135*sin(dot(w,vec2(-.75,-.36))+2.56*uT)*(1.-smoothstep(40.,70.,d));
 h+=.075*sin(dot(w,vec2(1.28,-1.14))+3.34*uT)*(1.-smoothstep(27.,51.,d));
 h+=.038*sin(dot(w,vec2(-2.17,.58))+4.41*uT)*(1.-smoothstep(21.,42.,d));
 h+=.015*sin(dot(w,vec2(3.48,1.9))+5.6*uT)*(1.-smoothstep(12.,24.,d));
 if(uWake.w>0.){
   vec2 uv=.5+(w-uWake.xy)*uWake.z;
   float pitch=(uQuality<.5?.01515:.00641)*extent*1.011/s2(1.011-radius);
   float mip=log2(max(1.,.39*pitch*float(textureSize(uTrail,0).x)*uWake.z));
   h+=uWake.w*(textureLod(uTrail,uv,mip).b-128./255.)/4.35;
 }
 vPos=vec3(w.x,h-min(1.25,.0000017*d*d),w.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}
`
const waveFrag=common+sky+shoalCode+`
uniform vec4 uWake,uCalf,uRipples[6],uVisitors[3],uJets[6];
uniform float uFoaming,uNear,uFar;
uniform sampler2D uSubsea,uSubseaZ,uStrand;
uniform vec2 uScreen;
uniform mat4 uInvProj;
uniform sampler2D uTrail;
centroid varying vec3 vPos;
float bottomDepth(vec2 uv){
 float raw=textureLod(uSubseaZ,uv,0.).r;
 return uNear*uFar/(uFar-raw*(uFar-uNear));
}
vec3 through(vec3 deep,vec3 E,vec3 N,float d){
 if(d>35.)return deep;
 vec2 uv=gl_FragCoord.xy/uScreen;
 float z=1./gl_FragCoord.w;
 // A continuous displacement field at the interface avoids splitting a
 // silhouette where its depth changes sharply against the seabed.
 vec3 ray=refract(-E,N,.7502);
 vec3 bent=mat3(viewMatrix)*(-E*d+ray*min(d*.028,.315));
 vec2 st=.5-.5*bent.xy/bent.z/vec2(uInvProj[0][0],uInvProj[1][1]);
 vec2 offset=st-uv;
 vec2 border=min(uv,1.-uv);
 st=uv+clamp(offset,vec2(-.015),vec2(.015))*smoothstep(.0,.071,min(border.x,border.y));
 float delta=(bottomDepth(st)-z)*d/z;
 if(delta<-.045)return deep;
 float travel=max(.0,delta);
 vec3 scene=textureLod(uSubsea,st,0.).rgb;
 if(dot(uCalf.zw,uCalf.zw)>.5&&travel<12.&&travel>.36){
   // Reproject the submerged receiver towards the light. The calf's
   // penumbra broadens with depth and follows its body, independently of view.
   vec3 receiver=uEye-E*d+mix(-E,ray,.32)*travel;
   vec2 q=receiver.xz-uCalf.xy-receiver.y*uSun.xz/uSun.y;
   float along=dot(q,uCalf.zw);
   float across=abs(q.x*uCalf.w-q.y*uCalf.z);
   float soft=.061*travel;
   float body=length(vec2(along-.29,across)/vec2(2.27+soft,.76+soft));
   float pec=length(vec2(along-.6+.42*across,across)/vec2(.47+soft,1.71+soft));
   float tail=length(vec2(along+1.91+.32*across,across)/vec2(.34+soft,.86+soft));
   float shade=1.-smoothstep(.43,1.34+soft,min(body,min(pec,tail)));
   float cover=shade*smoothstep(.52,1.57,travel)*(1.-smoothstep(3.,11.5,travel));
   scene*=1.-vec3(.69,.6,.49)*cover;
 }
 vec3 trans=exp(-vec3(.188,.102,.091)*travel);
 trans*=.79*(1.-smoothstep(12.,21.,travel))*(1.-smoothstep(19.,35.,d));
 trans*=smoothstep(.015,.33,d)*smoothstep(.017,.31,E.y);
 return mix(deep,scene*vec3(.821,1.073,1.187),trans);
}
vec3 swell(vec2 p,vec2 dir,float rate,float a,float pixelWidth){
 float phase=dot(dir,p)+rate*uT;
 float k=length(dir);
 float f=a*(1.-smoothstep(.54,2.84,pixelWidth*k));
 return f*vec3(dir*cos(phase),k*sin(phase));
}
vec2 chop(vec2 p,float t,float footprint){
 // Short ripples ride the longer swell. Band-limit each octave before it
 // reaches the pixel footprint, particularly on glancing water.
 float m=log2(max(.0001,footprint)*512.);
 vec2 a=textureLod(uWave,p*.025+vec2(.013,-.009)*t,clamp(m-5.32,.82,7.)).xy-.5;
 vec2 b=textureLod(uWave,vec2(p.x-p.y,p.x+p.y)*.065-vec2(.011,.024)*t,clamp(m-3.27,1.08,7.)).xy-.5;
 vec2 c=textureLod(uWave,p*.221+vec2(.041,-.019)*t,clamp(m-1.97,1.32,7.)).xy-.5;
 vec2 r=textureLod(uWave,p*.79+vec2(.082,.047)*t,clamp(m-.32,1.57,7.)).xy-.5;
 return a*.287+vec2(b.x+b.y,b.y-b.x)*.101+c*.079+r*.037;
}
void main(){
 vec3 E=uEye-vPos;float d=max(.0001,length(E));E/=d;
 vec2 p=vPos.xz;
 float foot=d*(2.*uInvProj[1][1]/uScreen.y)*clamp(.53*d/max(.72,abs(uEye.y)),1.,17.);
 // At a wave silhouette one pixel spans more water than on the flat
 // plane. A bounded derivative prevents a single glancing face from ringing.
 float projected=max(length(dFdx(p)),length(dFdy(p)));
 float pixelWidth=max(max(foot,d*.0022),min(.65*projected,3.4*foot));
 vec3 base=swell(p,vec2(.29,-.51),1.95,.24,pixelWidth)
    +swell(p,vec2(-.75,-.36),2.56,.135,pixelWidth)
    +swell(p,vec2(1.28,-1.14),3.34,.075,pixelWidth)
    +swell(p,vec2(-2.17,.58),4.41,.038,pixelWidth)
    +swell(p,vec2(3.48,1.9),5.6,.015,pixelWidth)
    +swell(p,vec2(-4.84,-4.31),7.7,.006,pixelWidth);
 float waves=base.z;
 vec2 detail=chop(p,uT,pixelWidth);
 vec2 slope=base.xy+detail*mix(.68,1.,uAir);
 float wash=0.;
 if(uFoaming>.5&&d<50.){
    float level=log2(max(1.,foot*239.));
    float air=textureLod(uWave,p*.334+vec2(.043,.018)*uT,level).b;
    float bubbles=textureLod(uWave,p*1.16-uT*.024,level+.8).b;
    for(int i=0;i<6;i++){
       vec4 contact=uRipples[i];
       float t=contact.z;
       if(t<0.)continue;
       vec4 jet=uJets[i];
       vec2 axis=normalize(jet.xy);
       vec2 q=p-contact.xy-jet.xy*(.085*min(t,.74)-.029);
       q-=axis*dot(q,axis)*.22;
       float radius=max(.001,length(q));
       float spread=radius+.24*(air-.5)+.071*(bubbles-.5);
       float rim=spread-.155-1.64*t;
       float life=smoothstep(.0,.113,t)*(1.-smoothstep(.38,3.09,t));
       float core=exp(-spread*spread/(.106+.59*t));
       float ring=exp(-abs(rim)*mix(8.1,3.43,smoothstep(.09,1.81,t)));
       float secondary=exp(-abs(rim+.427)*4.8);
       vec2 dir=q/radius;
       slope+=dir*(.178*ring*sin(rim*15.)+.073*secondary*cos(rim*12.))*life;
       float froth=smoothstep(.22,.67,.51*air+.44*bubbles+.21*detail.r);
       wash+=life*(.87*core+.61*ring+.23*secondary)*(.29+froth*.84);
    }
 }
 float wakeFoam=0.;
 if(uWake.w>0.){
    vec2 atlas=.5+(p-uWake.xy)*uWake.z;
    float lod=log2(max(1.,float(textureSize(uTrail,0).x)*uWake.z*foot));
    vec4 trail=textureLod(uTrail,atlas,lod);
    slope+=(trail.rg-128./255.)*(uWake.w/.88);
    wakeFoam=(1.-trail.a)*uWake.w;
 }
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 C;
 if(uAir>.5){
    float nv=SAT(dot(N,E));
    vec3 reflectDir=reflect(-E,N);
    float valid=smoothstep(-.22,.054,reflectDir.y);
    vec3 skyDir=normalize(vec3(reflectDir.x,max(.005,reflectDir.y),reflectDir.z));
    float rough=clamp(3.28+log2(1.+pixelWidth*16.)*.68,3.28,6.1);
    vec3 env=skyColor(skyDir,rough);
    // Smith masking keeps the back faces of rolling waves out of the sky.
    float F=.0215+.9785*pow(1.-nv,4.94);
    F*=mix(.68,.97,valid);
    float sun=SAT(dot(reflectDir,normalize(sunAir)));
    float ridge=smoothstep(.06,.48,waves+.21*detail.y);
    float back=pow(SAT(dot(E.xz,-normalize(sunAir.xz))),4.);
    float thin=SAT(.21+vPos.y*.59+ridge*.34+back*.18);
    vec3 depth=mix(vec3(.0011,.044,.115),vec3(.005,.238,.308),thin);
    depth+=vec3(.001,.073,.085)*SAT(dot(N,sunAir));
    float shore=shoreRadius(p);
    float edge=1.-smoothstep(1.,1.84,shore);
    depth=mix(depth,vec3(.008,.5,.49)+vec3(.145,.168,.076)*(edge*.51+SAT(dot(N,sunAir))*.43),edge);
    env=mix(depth*vec3(.57,.83,.94),env,valid);
    depth=through(depth,E,N,d);
    if(uCoast>.001){
       vec4 proj=uRefMatrix*vec4(p.x,.0,p.y,1.);
       vec2 uv=proj.xy/proj.w*.5+.5;
       uv+=vec2(-slope.x,slope.y)*vec2(.027,.123);
       vec4 reflection=textureLod(uReflection,uv,clamp(1.04+log2(1.+foot*27.)*.66,1.,4.6));
       float limit=smoothstep(.0,.029,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
       env=mix(env,reflection.rgb,reflection.a*limit*step(0.,proj.w)*.955*uCoast);
    }
    C=mix(depth,env,F);
    float broad=1.+min(7.,foot*27.);
    float glitter=13.8*pow(sun,815./broad)/broad+.95*pow(sun,96.)+.154*pow(sun,14.);
    C+=vec3(1.,.985,.875)*glitter*(.205+F);
    float coverMip=log2(max(1.,pixelWidth*512.));
    float foam=textureLod(uWave,p*.21+uT*.022,max(1.05,coverMip-2.1)).b;
    float lace=textureLod(uWave,p*.718-uT*.032,max(1.3,coverMip-.31)).b;
    float crest=smoothstep(.482,.659,waves+detail.y*.15+foam*.137);
    C=mix(C,vec3(.72,.913,.988),crest*smoothstep(.42,.83,foam+.26*lace)*.59);
    if(shore<1.43){
       vec2 dim=vec2(textureSize(uStrand,0));
       vec2 sandUV=.5+(p-vec2(148.,11.))/vec2(100.,132.)*(1.-1./dim);
       float bed=(textureLod(uStrand,sandUV,0.).r-.5)*8.;
       float gap=vPos.y-bed;
       float swash=1.-smoothstep(.03,.48,gap+.23*(foam-.51));
       float backwash=.269+.184*sin(uT*1.52+dot(p,vec2(.19,.17)))+.18*(foam-.5);
       float breaker=1.-smoothstep(.006,.128,abs(gap-backwash));
       float bubbles=smoothstep(.25,.82,foam*.61+.44*lace+.45*crest);
       float surf=SAT(swash*(.32+.62*bubbles)+.56*breaker*bubbles);
       surf*=1.-smoothstep(1.31,1.42,shore);
       C=mix(C,vec3(.89,1.054,1.047),surf);
    }
    if(uFoaming>.5&&d<54.){
       // The sun projects a soft footprint past each leaping animal.
       float occlusion=0.;
       for(int k=0;k<3;k++){
          vec4 dolphin=uVisitors[k];
          vec2 offset=p-dolphin.xz+sunAir.xz*max(0.,dolphin.y-vPos.y)/sunAir.y;
          offset+=detail*.52;
          occlusion+=smoothstep(-.68,.41,dolphin.y)*exp(-dot(offset,offset)*11./(dolphin.w*dolphin.w));
       }
       C*=1.-SAT(occlusion)*.59;
       C=mix(C,vec3(.19,.642,.71),.55*SAT(wash*1.7));
       C=mix(C,vec3(.92,1.16,1.19),SAT(wash)*.94);
    }
    if(wakeFoam>.001){
       // Resolve a thin network of foam filaments on top of the physical
       // displacement. All break-up coordinates drift in metres, never UVs.
       vec2 q=p+detail*.196+vec2(-.047,.022)*uT;
       vec3 cells=textureLod(uWave,q*.91,max(.2,coverMip-.18)).rgb;
       vec3 mist=textureLod(uWave,q*2.37+vec2(.053,.011)*uT,coverMip+1.22).rgb;
       float vein=.42*cells.b+.31*cells.r+.27*mist.g;
       float veil=.16*foam+.18*lace+.44*mist.b+.22*cells.g;
       float hole=smoothstep(.019,.107,abs(vein-.5));
       float net=mix(.64,1.-hole,1.-smoothstep(.007,.031,foot));
       float body=smoothstep(.052,.78,wakeFoam+.24*(veil-.5));
       float froth=smoothstep(.18,.71,veil-.09+.22*net);
       float head=smoothstep(.24,.71,wakeFoam+.37*vein-.183);
       float bubbles=.65*body+.28*froth+.32*net;
       float foamCover=clamp(wakeFoam*(.295+.884*bubbles)+.14*head,0.,.94);
       vec3 foamTint=mix(vec3(.134,.519,.648),vec3(.936,1.135,1.154),SAT(.42*body+.32*net+.49*froth));
       C=mix(C,foamTint,foamCover);
    }
    // Distant wave facets fall below a pixel near the horizon. Converge
    // to the same atmospheric colour as the sky, including its sunward tint.
    vec3 horizon=horizonLight(-E);
    float uniformity=smoothstep(.69,3.23,foot)*smoothstep(31.,106.,d);
    // Even when waves are subpixel the sea retains a blue ground beneath
    // distant land. Keep a band-limited reflection through the last swells.
    vec3 farWater=mix(vec3(.041,.218,.366),horizon,.29+.12*back);
    if(uCoast>.001&&uniformity>0.){
       vec4 ref=uRefMatrix*vec4(p.x,0.,p.y,1.);
       vec2 st=ref.xy/ref.w*.5+.5;
       vec4 coast=textureLod(uReflection,st,2.7);
       float validRef=smoothstep(0.,.024,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
       farWater=mix(farWater,coast.rgb,coast.a*validRef*step(0.,ref.w)*uCoast*.62);
    }
    C=mix(C,farWater,uniformity*.913);
    float haze=1.-exp(-d*.00334)*(1.-smoothstep(147.,547.,d));
    C=mix(C,horizon,haze);
 }else{
    vec3 R=-E;
    float nv=SAT(dot(N,R));
    vec3 refr=refract(R,-N,1.3333);
    float b=smoothstep(.615,.726,nv);
    vec3 T=normalize(refr+vec3(0.,.0001,0.));
    vec3 above=skyColor(T,2.);
    vec3 deep=deepWater(R);
    float brightness=max(0.,dot(R,uSun));
    float g=pow(brightness,24.);
    vec3 sunlight=vec3(.19,.86,.92)*(1.2+.18*nv)+above*vec3(.15,.32,.4);
    sunlight+=vec3(.75,1.14,1.05)*pow(SAT(dot(T,normalize(sunAir))),12.);
    sunlight=mix(sunlight,above,(1.-smoothstep(0.,4.4,d))*.78);
    vec3 reflectWater=vec3(.004,.145,.237)*(.49+.61*SAT(dot(reflect(R,N),uSun)));
    vec3 surface=mix(reflectWater,sunlight,b);
    surface+=g*(.25+.73*pow(nv,12.))*vec3(.77,1.1,1.04);
    vec3 tr=exp(-d*vec3(.096,.073,.065));
    C=mix(deep,surface,tr);
    C+=vec3(.3,.43,.46)*pow(brightness,32.)*exp(-d*.055);
 }
 if(any(greaterThanEqual(floatBitsToUint(abs(C)),uvec3(0x7f800000u))))C=uAir>.5?vec3(.32,.54,.76):vec3(.016,.21,.39);
 gl_FragColor=vec4(clamp(C,0.,32.),1.);
}
`
export function sea(scene,g,segments=312){
 const back=new T.Mesh(new T.PlaneGeometry(2,2),
  shader(g,screenVertex.replace('0.,1.);','1.,1.);'),common+screen+sky+`
    void main(){
      vec3 rd=normalize(worldRay(vUv));
      gl_FragColor=vec4(uAir>.5?skyColor(rd,0.):deepWater(rd),1.);
    }`,{depthWrite:false}))
 back.frustumCulled=false;back.renderOrder=2;scene.add(back)
 const water=new T.Mesh(new T.PlaneGeometry(2,2,segments,segments),shader(g,waveVert,waveFrag,{side:T.DoubleSide}))
 water.renderOrder=1;water.frustumCulled=false
 scene.add(water)
 return water
}
// The density of a bent grid models light focused by the changing slope field.
// Wrap the grid past every edge so the resulting caustic map is seamless.
export function projector(g,size){
 const target=new T.WebGLRenderTarget(size,size,{depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 g.uCaustic.value=target.texture
 const mat=shader(g,`
 uniform sampler2D uWave;
 uniform float uT;
 varying vec2 source;
 void main(){
   vec2 p=position.xy*.66+.5;
   vec2 a=textureLod(uWave,p+vec2(.027,.014)*uT,3.9).xy-.5;
   vec2 b=textureLod(uWave,p.yx+vec2(.008,-.025)*uT,4.35).xy-.5;
   source=p;
   vec2 focal=p+(a+b.yx)*.096;
   gl_Position=vec4(focal*2.-1.,0.,1.);
 }`,`
 varying vec2 source;
 void main(){
   vec2 a=dFdx(source),b=dFdy(source);
   float focus=abs(a.x*b.y-b.x*a.y)*${size}.0*${size}.0;
   gl_FragColor=vec4(vec3(.185*min(4.,focus)),1.);
 }`,{blending:T.AdditiveBlending,depthTest:false,depthWrite:false,side:T.DoubleSide,transparent:true,forceSinglePass:true})
 const grid=new T.Mesh(new T.PlaneGeometry(2,2,180,180),mat)
 grid.frustumCulled=false
 return {target,grid}
}
