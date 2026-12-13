import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {bufferBuilder} from './assets.js'
import {common,shader,inst,U,V3} from './light.js'
import {random,abs,PI,TAU,sin,cos,clamp,smooth,fbm,noise,min,max,hypot} from './math.js'
import {radius,islandY,shore} from './shore.js'

// Sunlit materials share a static island shadow map. The sea gets a separate,
// vertically reflected view, then each wave distorts it using its actual slope.
const vs=inst+`
uniform float uT;
#ifdef LEAVES
attribute vec3 aCrown;
varying vec3 vCrown,vAnchor;
#endif
varying vec3 vP,vN,vC;
varying vec2 vUv;
void main(){
 mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m*=instanceMatrix;
 #endif
 vP=(m*vec4(position,1.)).xyz;
 vN=normalInst(m,normal);vUv=uv;
 #ifdef LEAVES
 vC=color*instanceColor;
 vCrown=normalInst(m,aCrown);vAnchor=vP;
 float phase=uT*.93+vP.x*.71+vP.z*.62;
 float gust=.44+.31*cos(.48*uT+vP.x*.12+vP.z*.19);
 float flex=gust*uv.x*uv.x*.74;
 vP+=vec3(.086*sin(1.4*phase)+.129,.122*cos(phase),.08*sin(phase+.3))*flex;
 #elif defined(STONE)
 vC=instanceColor;
 #else
 vC=vec3(1.);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const fs=common+`
uniform sampler2D tRock,tSand,tNormal,tContact;
uniform float uMirror;
uniform vec2 uScreen;
#ifdef LEAVES
varying vec3 vCrown,vAnchor;
#endif
// A tent-filtered shadow at the rest position of each leaf. The wind can
// move the outer edge without flickering across the baked branch shadows.
float coastShadow(vec3 p,vec3 n){
 vec3 uv=(uShadowMat*vec4(p+n*.019,1.)).xyz*.5+.5;
 vec2 edge=abs(uv.xy-.5);
 if(max(edge.x,edge.y)>.49||uv.z<=0.||uv.z>1.)return 1.;
 vec2 cell=uv.xy/uShadowStep-.5;
 vec2 f=fract(cell);
 vec2 anchor=floor(cell)+.5;
 float z=uv.z-.00038-.00039*(1.-max(0.,dot(n,uSun)));
 float total=0.;
 for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
   vec2 o=vec2(i,j);
   vec2 wt=2.-abs(o-f);
   total+=wt.x*wt.y*step(z,textureLod(uShadow,(anchor+o)*uShadowStep,0.).r);
 }
 return total*.0625;
}

varying vec3 vP,vN,vC;
varying vec2 vUv;
void main(){
 vec3 P=vP,N=normalize(vN),c;
 if(uMirror>.5&&P.y<.01)discard;
 vec3 Y=vec3(.0,1.,.0);
 vec3 V=normalize(uEye-P);
 float d=length(uEye-P);
 float shade;
 float spec=0.;
 float trans=0.;
 #ifdef LEAVES
   float s=smoothstep(.04,.2,vUv.x);
   float farLeaf=smoothstep(.009,.062,d/uScreen.y);
   vec3 crown=normalize(vCrown);
   if(dot(N,crown)<0.)N=-N;
   N=normalize(mix(N,crown,s*(.28+.65*farLeaf)));
   shade=coastShadow(vAnchor,crown);
   shade=mix(shade,.38+.36*shade,s*farLeaf*.71);
   vec3 veins=texture2D(uWave,vP.zx*.31+vP.y*.273,.92).rgb;
   c=lin(vC)*(1.+(.5-veins.b)*.315*(1.-farLeaf));
   if(s<.05){
      // Horizontal leaf scars and fibrous bark. Contrast falls away as
      // neighbouring ridges project to less than a pixel.
      vec2 barkUV=vec2(P.x-P.z*.974,P.y+.062*P.x);
      vec3 bark=texture2D(tRock,barkUV*vec2(1.87,.73),.53).rgb;
      float seam=smoothstep(.72,1.,vUv.y+.089*(veins.g-.5));
      float band=1.-smoothstep(.06,.61,fwidth(vUv.y));
      c*=mix(vec3(1.),.36+1.62*bark,1.-farLeaf*.54);
      c*=1.-.315*band*seam;
      c*=vec3(.89,.946,1.106);
      c*=.57+.43*smoothstep(.19,2.31,P.y);
   }else{
      float rib=1.-smoothstep(.008,.113,abs(vUv.y));
      c*=1.+(.194*rib+.35*(veins.b-.5))*(1.-farLeaf);
   }
   trans=s*.22*pow(SAT(dot(-V,uSun)),2.)*SAT(-dot(N,uSun));
   spec=.053*s*pow(SAT(dot(normalize(V+uSun),N)),14.)*(1.-.87*farLeaf);
 #else
   shade=coastShadow(P,N);
   vec2 uv=vec2(P.x-P.z*.53+P.y*.395,P.z+P.x*.18+P.y*.87);
   vec3 grain=texture2D(tRock,uv*.36).rgb;
   vec3 detail=texture2D(tNormal,uv*.52).rgb;
   float a=texture2D(uWave,P.xz*.038+P.y*.07).b;
   vec3 n0=N;
   N=normalize(N+vec3(detail.r-.5,detail.b-.77,detail.g-.5)*1.76);
   vec3 rock=lin(grain*(.45+.68*detail.b));
   vec3 sand=lin(texture2D(tSand,(P.xz+P.y*vec2(.51,-.7))*.42).rgb*vec3(1.43,1.33,1.204));
   #ifdef STONE
     float moss=smoothstep(.33,.91,.35*n0.y+.66*a)*smoothstep(1.1,2.9,P.y);
     c=mix(rock,vec3(.047,.16,.019)*(.39+.79*detail.b),moss)*vC;
     c*=mix(.46,1.,smoothstep(-.28,.94,P.y));
   #else
     float slope=smoothstep(.31,.72,n0.y);
     // Sand gives way to a darker limestone shelf below low tide. Vary the
     // boundary with exposed faces and pockets of sand between outcrops.
     float tide=smoothstep(.02,2.98,-P.y+1.12*(.5-a)+.74*(.5-detail.b));
     float pocket=texture2D(uWave,P.xz*.113+P.y*.082).b;
     vec3 gravel=mix(rock*.73,sand*.59,smoothstep(.36,.86,.65*pocket+.39*grain.g));
     sand=mix(sand,gravel,tide);
     slope=mix(slope,smoothstep(.12,.9,n0.y+.35*(pocket-.5)),tide);
     float herb=smoothstep(.88,2.68,P.y+a*1.48-.54);
     c=mix(rock,mix(sand,vec3(.035,.116,.013)*(.46+1.31*a)*(.27+.9*detail.b),herb),slope);
     c*=.69+.31*smoothstep(.05,.51,P.y+.23*a);
     float foot=texture2D(tContact,(P.xz-vec2(148.,11.))/92.+.5).r;
     c=mix(c,c*vec3(.68,.792,.52),smoothstep(.42,.79,1.-foot)*a);
     c*=mix(.28,1.,foot);
   #endif
 #endif
 float nl=SAT(dot(N,uSun));
 vec3 direct=vec3(1.34,1.22,1.01)*shade;
 vec3 ambient=mix(vec3(.16,.185,.162),vec3(.32,.47,.64),.5+.5*N.y);
 vec3 surface=c*(ambient+direct*(.12+nl+trans))+direct*spec;
 #ifdef LEAVES
 float treetop=smoothstep(1.2,7.5,P.y);
 surface+=c*vec3(.45,.41,.157)*(.54+.77*treetop);
 surface*=mix(vec3(1.),vec3(1.16,1.02,.938),treetop);
 surface+=lin(vC)*max(0.,dot(N,normalize(vec3(-.68,.51,.34))))*vec3(.52,.49,.27);
 if(s>.05)surface*=vec3(.943,.881,1.044)*(.74+.26*smoothstep(.73,4.6,P.y));
 #endif
 float sub=1.-smoothstep(-1.4,.12,P.y);
 surface=mix(surface,surface*vec3(.13,.63,.76),sub);
 vec3 atmosphere=mix(vec3(.31,.623,.892),vec3(.617,.813,.92),SAT(dot(-V,uSun)));
 vec3 col=mix(surface,atmosphere,1.-exp(-d*.00112));
 if(uAir<.5){
   col=fogged(mix(surface,lit(c,N,P,.924,.22,.04),sub),P);
 }
 gl_FragColor=vec4(col,1.);
}`

function shoreline(uniform){
 const n=228,m=264
 // Store the same heights used by the mesh. The sea needs the beach
 // elevation even if a passing animal is closer in the depth buffer.
 const heights=new Uint8Array((n+1)*(m+1))
 const geo=new T.PlaneGeometry(100,132,n,m).rotateX(-PI/2).translate(shore.x,0,shore.z)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i)
   const y=islandY(x,z)
   pos.setY(i,y)
   heights[i]=Math.round(255*clamp(.5+y*.125,0,1))
 }
 const map=new T.DataTexture(heights,n+1,m+1,T.RedFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 uniform.value=map
 geo.computeVertexNormals()
 return geo
}
function outcrop(seed){
 const g=new T.IcosahedronGeometry(1,8)
 g.deleteAttribute('uv');g.deleteAttribute('normal')
 const geo=mergeVertices(g)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const w=1./Math.pow(x**4+y**4+z**4,.25)
    const sc=.928*w*(1.+fbm(x*2.94+seed*7,y*3.38,z*2.96,4)*.19)
    y*=sc
    p.setXYZ(i,x*sc-.05*y,y+.025*sin(22*y+x*3),z*sc+x*.08)
 }
 geo.computeVertexNormals()
 return geo
}
function tube(b,start,end,r,s=t=>1,stages=6,shade=[.4,.29,.21]){
 const dir=end.clone().sub(start).normalize()
 let tangent=dir.clone().cross(V3(.38,-.23,.86)).normalize()
 const bi=dir.clone().cross(tangent)
 const offset=b.pos.length/3
 for(let i=0;i<=1;i++){
   for(let j=0;j<stages;j++){
      const a=TAU*j/stages
      const p=(i?end:start).clone().addScaledVector(tangent,r*cos(a)*s(i)).addScaledVector(bi,r*sin(a)*s(i))
      b.add(p.x,p.y,p.z,0,i,shade)
      if(i)b.quad(offset+j,offset+(j+1)%stages,offset+stages+(j+1)%stages,offset+stages+j)
   }
 }
}
function palm(seed){
 const rng=random(seed),b=bufferBuilder(),guide=[]
 const curve=rng(.6,1.89)
 const pole=t=>V3(t*curve+.56*sin(PI*t),6.13*t-.13,.5*t*t+.23*sin(t*4.77))
 for(let i=0;i<31;i++){
   const t=i/31
   const c=rng(.941,1.062)
   tube(b,pole(t-.003),pole(t+.033),.144-.049*t+.062*Math.exp(-t*13),q=>1.042-.098*q,11,[.392*c,.338*c,.267*c])
 }
 const crown=pole(1)
 const leafCount=23
 for(let j=0;j<leafCount;j++){
    const az=j*2.39999+rng(-.32,.32),r=j/leafCount
    const axis=V3(sin(az),0,cos(az))
    const tangent=V3(-axis.z,0,axis.x)
    const L=(1.47+1.43*r)*rng(.81,1.18)
    const y=1.8-2.24*r+rng(-.48,.36),sag=.021+rng(.41,1.088)
    const w=rng(.34,.48)*L/2
    const at=f=>crown.clone().addScaledVector(axis,L*f).add(V3(0,f*y+sag*sin(3.56*f),0)).addScaledVector(tangent,.26*sin(f*3.3))
    const c=rng(.86,1.115)
    const tint=j>18&&j%2===0?[.349,.274,.136]:[.201*c,.369*c,.081*c]
    for(let i=0;i<8;i++){
       tube(b,at(i/8),at((i+1)/8),.04-.0037*i,q=>1.-.1*q,4,[.283,.354,.109])
    }
    // Interlocking leaflet bases keep the frond silhouette continuous in
    // the distance. Each side retains distinct tapered blades near the beach.
    const count=26
    for(let i=0;i<count;i++){
      const v=(i+.31+.166*sin(i*12.74+az*34.3))/count
      const off=(.34+.66*sin(PI*v))*(.94-.72*v**4)
      for(const side of [-1,1]){
        const stem=at(v)
        const thick=off*w*rng(.882,1.119)
        const tip=stem.clone().addScaledVector(axis,(.576+v*.61)*thick).addScaledVector(tangent,side*thick)
        tip.y-=thick*rng(.457,.796)
        const tintScale=rng(.917,1.085)*(.679+.424*v)
        const leaf=tint.map(k=>k*tintScale)
        const base=b.pos.length/3
        const down=(y+3.56*sag*cos(3.56*v))/L
        const normal=V3(-down*axis.x,1.,-down*axis.z).addScaledVector(tangent,side*.38).normalize()
        for(let h=0;h<=2;h++){
           const q=h/2
           const p=stem.clone().lerp(tip,q)
           p.y+=.092*sin(PI*q)
           const width=L/count*(.691-.121*q-.481*q**5)*rng(.906,1.11)
           for(const sign of [-1,1]){
             const t=p.clone().addScaledVector(axis,width*sign)
             let idx=b.add(t.x,t.y+sign*.007,t.z,.46+v*.33+q*.205,sign,leaf)
             guide[idx]=normal
           }
           if(h)b.quad(base+2*h-2,base+2*h-1,base+2*h+1,base+2*h)
        }
      }
    }
 }
 return canopy(b,guide)
}
function canopy(b,guide){
 const g=b.done()
 const soft=g.attributes.normal.clone()
 for(let i=0;i<guide.length;i++){
    const v=guide[i]
    if(v)soft.setXYZ(i,v.x,v.y,v.z)
 }
 g.setAttribute('aCrown',soft)
 return g
}
function grove(seed){
  const b=bufferBuilder(),rng=random(seed),guide=[]
  const color=rng.pick([[.205,.414,.119],[.264,.436,.063],[.26,.38,.118],[.096,.33,.133],[.255,.405,.052]])
  const body=new T.IcosahedronGeometry(.86,3).attributes.position
  for(let i=0;i<body.count;i++){
     const v=V3().fromBufferAttribute(body,i),q=1+.21*noise(v.x*3+seed,v.y*3,v.z*3)
     v.multiplyScalar(q)
     const k=b.add(v.x,v.y*.83+.22,v.z,.26,0,color.map(c=>c*(.635+.22*v.y)))
     guide[k]=v.clone().normalize()
     if(i%3===2)b.idx.push(i-2,i-1,i)
  }
  for(let j=0;j<280;j++){
     const az=rng(0,TAU),h=rng(-.55,.993)
     const f=Math.sqrt(1-h*h)
     const t=V3(cos(az)*f,h*.86,sin(az)*f)
     const origin=t.clone().multiplyScalar(.79+.174*noise(t.x*3+seed,t.y*3,t.z*3))
     origin.y+=.19
     const a=az+rng(-1.,1.),leaf=V3(cos(a),h*.73+rng(-.41,.23),sin(a)).normalize()
     const normal=V3(-sin(a),rng(-.74,.74),cos(a)).normalize()
     const l=rng(.19,.46),w=l*rng(.178,.53)
     const sunny=(.83+.184*h)*rng(.89,1.14)
     const col=color.map(k=>k*sunny)
     const n=t.clone().multiplyScalar(.84).add(V3(0,.49,0)).normalize()
     const first=b.pos.length/3
     for(const [v,u] of [[0,0],[.39,-1],[.46,0],[.39,1],[1,0]]){
       const p=origin.clone().addScaledVector(leaf,v*l).addScaledVector(normal,u*w)
       p.y+=sin(v*3.2)*.08+.023*Math.abs(u)
       const id=b.add(p.x,p.y,p.z,.24+v*.38,u,col.map(k=>k*(.74+.285*v)))
       guide[id]=n
     }
     b.quad(first,first+1,first+2,first+3)
     b.quad(first+2,first+1,first+4,first+3)
  }
  return canopy(b,guide)
}

// Contact shading is baked in world space at island construction time.
// Palm roots, shrubs and beach stones keep their grounding in every view.
function beachContacts(){
 const n=512,data=new Uint8Array(n*n).fill(255)
 const texture=new T.DataTexture(data,n,n,T.RedFormat)
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true;texture.needsUpdate=true
 function stamp(x,z,radius,strength){
    const cx=n*(.5+(x-148)/92),cz=n*(.5+(z-11)/92)
    const size=radius*n/92,inv=1/(size*size)
    for(let i=max(0,Math.floor(cx-size));i<=min(n-1,cx+size);i++){
       for(let j=max(0,Math.floor(cz-size));j<=min(n-1,cz+size);j++){
          const d=((i+.5-cx)**2+(j+.5-cz)**2)*inv
          if(d>=1)continue
          data[i+j*n]*=1.-strength*(1.-d)**2
       }
    }
 }
 return {texture,stamp}
}
export class Island {
 constructor(o){
   this.o=o
   const g=o.g
   this.group=new T.Group()
   o.scene.add(this.group)
   const size=o.strong?3072:2048
   this.shadow=new T.WebGLRenderTarget(size,size)
   this.shadow.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
   this.g={...g,tSand:U(o.assets.sand),tRock:U(o.assets.rock),tNormal:U(o.assets['rock-n']),
     uSun:U(V3(.268,.501,-.823).normalize()),uMirror:U(0),
     uShadow:U(this.shadow.depthTexture),uShadowStep:U(1/size),uShadowMat:U(new T.Matrix4())}
   this.refCam=new T.PerspectiveCamera(60,1,.066,725);this.refCam.layers.set(2);this.refCam.layers.enable(3)
   this.ref=new T.WebGLRenderTarget(768,432,{depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   g.uReflection.value=this.ref.texture
   this.refPoint=V3()
   this.built=false
 }
 build(){
    this.built=true
    const rng=random(23021),g=this.g,contact=beachContacts()
    g.tContact=U(contact.texture)
    const ground=shader(g,vs,fs,{side:T.DoubleSide})
    const foliage=shader(g,vs,fs,{side:T.DoubleSide,vertexColors:true,defines:{LEAVES:1}})
    const stone=shader(g,vs,fs,{defines:{STONE:1}})
    const put=m=>{m.layers.enable(2);if(m.material!==foliage)m.layers.enable(4);this.group.add(m)}
    put(new T.Mesh(shoreline(g.uStrand),ground))
    const obj=new T.Object3D()
    const set=(geo,mat,count,palmTree=false)=>{
      const m=new T.InstancedMesh(geo,mat,count)
      m.count=0
      put(m)
      return (x,y,z,w,h,d,angle,colorVal,tilt=0)=>{
         if(m.count>=count)return
         contact.stamp(x,z,palmTree?w*.74:w*1.4,palmTree?.9:mat===stone?.86:.79)
         obj.rotation.set(0,angle,tilt,'YXZ');obj.position.set(x,y,z);obj.scale.set(w,h,d)
         obj.updateMatrix()
         m.setMatrixAt(m.count,obj.matrix)
         m.setColorAt(m.count++,new T.Color(colorVal,colorVal,colorVal))
      }
    }
    const stones=Array.from({length:4},(_,i)=>set(outcrop(i+37),stone,128))
    const crowns=Array.from({length:5},(_,i)=>set(grove(462+i*71),foliage,230))
    const trees=Array.from({length:3},(_,i)=>set(palm(3521+i*49),foliage,54,true))
    const tree=(x,z,s)=>{
       rng.pick(trees)(x,islandY(x,z)-.19,z,s,s*rng(.8,1.29),s,rng(0,TAU),rng(.866,1.2),rng(-.31,.324))
    }
    // Volcanic outcrops in the high ground. Smaller basalt cobbles line parts of the shore.
    for(let i=0;i<66;i++){
       const x=rng(139,162),z=rng(-9,23),s=rng(1.4,4.4)
       const y=islandY(x,z)
       if(y<1.7)continue
       const h=s*rng(.69,2.18)
       rng.pick(stones)(x,y-1.3,z,s,h,s*rng(.77,1.2),rng(0,PI),rng(.55,.96),rng(-.3,.3))
       if(h>3.7){
          const w=.52*s
          rng.pick(crowns)(x,y+h-1.68,z,w,w*.68,w,rng(0,TAU),rng(1.,1.45))
       }
    }
    for(let i=0;i<71;i++){
       const x=rng(119,174),z=rng(-24,49)
       if(radius(x,z)>.985||radius(x,z)<.73)continue
       const s=rng(.28,1.25)
       for(let k=0;k<7;k++){
         const px=x+rng(-2,2),pz=z+rng(-2,2),y=islandY(px,pz)
         if(y<-.22)continue
         const w=s*rng(.28,1)
         rng.pick(stones)(px,y,pz,w,w*rng(.56,1.26),w*rng(.75,1.2),rng(0,PI),rng(.68,1.24))
       }
    }
    for(let i=0;i<1510;i++){
       const x=rng(121,173),z=rng(-21,44),r=radius(x,z)
       if(r>.82||r<.08)continue
       const y=islandY(x,z)
       if(y<.93)continue
       const w=rng(.61,2.12)*(.42+.69*smooth(.85,.58,r))
       rng.pick(crowns)(x,y+w*.42,z,w,w*rng(.87,1.48),w,rng(0,PI),rng(.76,1.36))
    }
    for(let i=0;i<427;i++){
       const x=rng(119,175),z=rng(-25,48),r=radius(x,z)
       if(r>.87||r<.64||islandY(x,z)<.65)continue
       tree(x,z,rng(.71,1.68))
    }
    // Bake contact shadows in island space. Movement of underwater shadows never affects these.
    const c=new T.OrthographicCamera(-43,43,43,-43,1,198)
    c.layers.set(2)
    const look=V3(148,2,11)
    c.position.copy(look).addScaledVector(g.uSun.value,91)
    c.lookAt(look);c.updateMatrixWorld()
    g.uShadowMat.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    const r=this.o.renderer
    r.setRenderTarget(this.shadow)
    this.o.scene.overrideMaterial=this.o.shadowMaterial
    r.render(this.o.scene,c)
    this.o.scene.overrideMaterial=null
    r.setRenderTarget(null)
 }
 update(){
    const o=this.o,g=o.g,p=o.cam.position
    const d=hypot(p.x-148,p.z-11)
    this.group.visible=o.lastAir||d<178
    g.uCoast.value=0
    const direction=o.cam.getWorldDirection(this.refPoint)
    const forward=(148-p.x)*direction.x+(11-p.z)*direction.z
    if(this.group.visible&&!this.built)this.build()
    const reflectedCoast=this.group.visible&&d<=310&&forward>=-74
    if(!o.lastAir||o.quality===0||!reflectedCoast&&g.uFoaming.value===0)return
    const cam=this.refCam
    cam.position.copy(p);cam.position.y=-p.y
    cam.up.set(0,-1,0).applyQuaternion(o.cam.quaternion);cam.up.y*=-1
    direction.y=-direction.y
    cam.lookAt(direction.add(cam.position))
    cam.aspect=o.cam.aspect;cam.fov=o.cam.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    g.uRefMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const r=o.renderer,q=o.quality
    const width=Math.min(o.width,q===2?1360:768)
    this.ref.setSize(width,Math.min(1728,Math.round(width/cam.aspect)))
    this.g.uMirror.value=g.uReflected.value=1
    r.setRenderTarget(this.ref);r.setClearColor(0,0)
    r.render(o.scene,cam)
    this.g.uMirror.value=g.uReflected.value=0;g.uCoast.value=g.uFoaming.value?1:smooth(310,184,d)
 }
}
