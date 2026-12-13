import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {center,channel,floorY,regions} from './route.js'
import {common,inst,V3,shader,U} from './light.js'
import {random,fbm,noise,TAU,PI,smooth,sat,sq,abs,sin,cos,hypot,min,max,mix,clamp} from './math.js'
import {target,transition} from './transitions.js'
import {align} from './scatter.js'
import {preventGrounding,islandY,radius} from './shore.js'
const stoneV=inst+transition+`
varying vec3 vPos,vNormal,vShade;
void main(){
  mat4 mat=modelMatrix*instanceMatrix;
  vPos=(mat*vec4(shape(),1.)).xyz;
  vNormal=normalInst(mat,shading());
  vShade=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const stoneF=common+`
uniform sampler2D uRock,uRockN;
varying vec3 vPos,vNormal,vShade;
void main(){
 vec3 p=vPos,N=normalize(vNormal);
 vec3 b=N*N;b=b*b;b/=max(.0001,b.x+b.y+b.z);
 vec3 coord=p*vec3(.461,.46,.462);
 vec2 tx=coord.zy*vec2(sign(N.x),1.);
 vec2 ty=coord.xz*vec2(1.,-sign(N.y));
 vec2 tz=coord.xy*vec2(-sign(N.z),1.);
 vec3 col=texture2D(uRock,tx).rgb*b.x+texture2D(uRock,ty).rgb*b.y+texture2D(uRock,tz).rgb*b.z;
 vec3 nx=texture2D(uRockN,tx).rgb;
 vec3 ny=texture2D(uRockN,ty).rgb;
 vec3 nz=texture2D(uRockN,tz).rgb;
 float ao=dot(vec3(nx.b,ny.b,nz.b),b);
 vec3 bump=vec3(0.,nx.y-.5,(nx.x-.5)*sign(N.x))*b.x+
   vec3(ny.x-.5,0.,(.5-ny.y)*sign(N.y))*b.y+
   vec3((.5-nz.x)*sign(N.z),nz.y-.5,0.)*b.z;
 // Full-resolution tangent channels preserve the rock relief with a
 // slightly gentler slope than the old chroma-subsampled normal map.
 N=normalize(N+2.24*bump);
 float moss=texture2D(uWave,p.xz*.078+p.y*.043).b;
 float stains=texture2D(uWave,p.zy*.253+p.x*.17).b;
 float tiny=texture2D(uRock,(p.zx+p.y)*1.78).b;
 col=col*vShade*mix(vec3(.71,.75,.86),vec3(1.14,1.3,1.15),moss);
 vec3 algae=mix(vec3(.16,.26,.139),vec3(.56,.44,.22),stains);
 float coat=smoothstep(.53,.891,.55*moss+.26*stains+.34*N.y+.34*(tiny-.36));
 col=mix(col,algae*(.43+1.32*tiny),coat*.74);
 // Irregular patches of coralline algae on shaded, vertical faces.
 float crust=texture2D(uWave,(p.xy*.7+p.yz*.19+vec2(.3,p.z)*.56)).b;
 float life=smoothstep(.53,.74,.47*stains+.46*crust+.29*tiny);
 vec3 patina=mix(vec3(.462,.19,.26),vec3(.65,.43,.19),smoothstep(.26,.71,moss));
 col=mix(col,patina*(.35+1.63*tiny),life*(.33+.37*ao));
 col*=.52+tiny*1.12;
 vec3 c=lit(lin(col),N,p,.12+ao*.88,.088,.013)*vec3(.945,.871,.866);
 gl_FragColor=vec4(fogged(c,p),1.);
}`
const bedV=`
varying vec3 vPos,vNormal;
void main(){
 vPos=(modelMatrix*vec4(position,1.)).xyz;
 vNormal=normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`
const bedF=common+`
uniform sampler2D uSand,uSandN,uRock;
varying vec3 vPos,vNormal;
void main(){
 vec3 p=vPos;
 vec2 uv=p.xz*.285;
 float n1=texture2D(uWave,uv*.27).b;
 float n2=texture2D(uWave,uv*.053).b;
 float d=length(uEye-p);
 float ridge=(p.z*.77+p.x*.18+sin(p.x*1.46+p.z*.25)*.116+n1*.86+n2*2.6)*TAU;
 float f=(1.-smoothstep(.55,.9,n2));
 float bands=.53*sin(ridge)+.32*sin(2.*ridge)+.15*cos(3.*ridge);
 vec3 albedo=texture2D(uSand,uv).rgb;
 vec3 s=texture2D(uSandN,uv).rgb;
 vec3 N=normalize(vNormal);
 vec3 normal=normalize(N+vec3(s.r-.5,0.,s.g-.5)*1.73+vec3(.035,0.,.157)*bands*f);
 vec3 dark=texture2D(uRock,uv*1.8).rgb;
 vec3 col=albedo*vec3(1.2,1.14,1.02)*(.94+.17*bands*f);
 float rock=smoothstep(.51,.81,n1*.54+n2*.49+(1.-N.y)*.95);
 col=mix(col,dark*vec3(.76,.88,.8),rock*.89);
 float lane=(1.-smoothstep(9.,25.,abs(p.x)))*smoothstep(-99.,-75.,p.z)*(1.-smoothstep(12.,38.,p.z));
 col*=mix(1.,.64,smoothstep(23.,55.,-p.y))*(1.-lane*.26);
 vec3 l=lit(lin(col),normal,p,.51+s.b*.49,.09,0.);
 gl_FragColor=vec4(fogged(l,p),1.);
}`
function makeBed(o){
 const {g,assets}=o
 const mat=shader({...g,uSand:U(assets.sand),uSandN:U(assets['sand-n']),uRock:U(assets.rock)},bedV,bedF)
 const tiles=new Map(),N=32
 function tile(x,z){
   const cuts=o.quality!==0&&abs(x)<2&&z>=-4&&z<=0?80:32
   const geo=new T.PlaneGeometry(N,N,cuts,cuts).rotateX(-PI/2).translate((x+.5)*N,0,(z+.5)*N)
   const p=geo.attributes.position
   for(let i=0;i<p.count;i++){const px=p.getX(i),pz=p.getZ(i)
      let y=floorY(px,pz)
      if(cuts>32&&(Number.isInteger(px/N)||Number.isInteger(pz/N))){
        if(Number.isInteger(px/N))y=mix(floorY(px,Math.floor(pz)),floorY(px,Math.ceil(pz)),pz-Math.floor(pz))
        else y=mix(floorY(Math.floor(px),pz),floorY(Math.ceil(px),pz),px-Math.floor(px))
      }
      p.setY(i,y)
   }
   geo.computeVertexNormals()
   const mesh=new T.Mesh(geo,mat);mesh.layers.set(4);mesh.layers.enable(1);o.scene.add(mesh)
   return mesh
 }
 let prev=null
 return {update(){
  const p=o.cam.position
  const x=Math.floor(p.x/N),z=Math.floor(p.z/N),key=x+512*z+100000*Number(o.quality===0)
  if(key===prev)return
  prev=key
  for(const [id,m] of tiles)m.visible=false
  const reach=4
  for(let i=x-reach;i<=x+reach;i++)for(let j=z-reach;j<=z+reach;j++){
    const id=i+512*j+100000*Number(o.quality===0)
    if(!tiles.has(id))tiles.set(id,tile(i,j))
    tiles.get(id).visible=true
  }
 }}
}
function displacement(x,y,z,k){
 const ax=abs(x),ay=abs(y),az=abs(z)
 const a=.29*noise(x*1.76+k*7,y*1.61,z*1.87)
 const b=fbm(x*3.4,y*4.4+k*9,z*3.89,4,.53)*.143
 const r=.909/(Math.pow(ax**3.34+ay**3.34+az**3.34,.299))
 return clamp(r+a+b,.70,1.38)
}
// Preserve the original deterministic colony sites independently of the
// renderer's topology. Refining a rock should never reseed the whole garden.
function growthSites(seed){
 const raw=new T.IcosahedronGeometry(1,16)
 raw.deleteAttribute('uv');raw.deleteAttribute('normal')
 const surface=mergeVertices(raw),p=surface.attributes.position
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=displacement(x,y,z,seed)
   p.setXYZ(i,x*d,y*d,z*d)
 }
 surface.computeVertexNormals()
 return surface.attributes
}
// Subdivide the same icosahedron at every resolution. New edge vertices
// move from the midpoint of their parents to the displaced reef surface.
function rockLevels(seed){
 const base=new T.IcosahedronGeometry(1,1)
 base.deleteAttribute('uv');base.deleteAttribute('normal')
 const coarse=mergeVertices(base)
 let index=Array.from(coarse.index.array)
 const points=Array.from(coarse.attributes.position.array)
 for(let i=0;i<points.length;i+=3){
   const d=displacement(points[i],points[i+1],points[i+2],seed)
   points[i]*=d;points[i+1]*=d;points[i+2]*=d
 }
 function geometry(){
   const mesh=new T.BufferGeometry()
   mesh.setIndex(index)
   mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
   mesh.computeVertexNormals()
   return mesh
 }
 const levels=[target(geometry())]
 for(let level=1;level<=3;level++){
   const prev=levels[0].attributes.normal.array
   const a=Array.from(points),n=Array.from(prev)
   const edges=new Map(),next=[]
   const dir=V3(),other=V3()
   function split(i,j){
     const k=min(i,j)*65536+max(i,j)
     if(edges.has(k))return edges.get(k)
     const id=points.length/3
     edges.set(k,id)
     dir.fromArray(points,3*i).normalize().add(other.fromArray(points,3*j).normalize()).normalize()
     dir.multiplyScalar(displacement(dir.x,dir.y,dir.z,seed))
     points.push(dir.x,dir.y,dir.z)
     for(let h=0;h<3;h++){
        a.push((points[3*i+h]+points[3*j+h])*.5)
        n.push((prev[3*i+h]+prev[3*j+h])*.5)
     }
     return id
   }
   for(let f=0;f<index.length;f+=3){
     const i=index[f],j=index[f+1],k=index[f+2]
     const x=split(i,j),y=split(j,k),z=split(k,i)
     next.push(i,x,z,x,j,y,z,y,k,x,y,z)
   }
   index=next
   levels.unshift(target(geometry(),a,n))
 }
 return levels
}
export class Collisions{
 constructor(){
  this.rocks=[];this.blocks=[]
  this.grid=new Map()
 }
 add(rock){
   this.rocks.push(rock)
   const {p,sz}=rock
   const r=max(sz.x,sz.y,sz.z)*1.42+1
   for(let i=Math.floor((p.x-r)/10);i<=Math.floor((p.x+r)/10);i++)
   for(let j=Math.floor((p.z-r)/10);j<=Math.floor((p.z+r)/10);j++){
     let k=i+512*j
     if(!this.grid.has(k))this.grid.set(k,[])
     this.grid.get(k).push(rock)
   }
 }
 box(x,y,z,hx,hy,hz){this.blocks.push(new T.Box3(V3(x-hx,y-hy,z-hz),V3(x+hx,y+hy,z+hz)))}
 resolve(p,margin=.56,velocity=null){
  const local=V3(),dir=V3(),delta=V3()
  const rocks=this.grid.get(Math.floor(p.x/10)+512*Math.floor(p.z/10))||[]
  const slide=n=>{if(velocity&&velocity.dot(n)<0)velocity.addScaledVector(n,-velocity.dot(n))}
  for(let step=0;step<3;step++){
    let hit=preventGrounding(p,margin,velocity)
    const f=floorY(p.x,p.z)+margin+.21
    if(p.y<f){p.y=f;hit=true;if(velocity)velocity.y=max(0,velocity.y)}
    for(const r of rocks){
      local.subVectors(p,r.p).applyQuaternion(r.inv).divide(r.sz)
      const len=local.length()
      if(len>1.42+margin/r.min)continue
      dir.copy(local).normalize()
      const bound=displacement(dir.x,dir.y,dir.z,r.seed)
      const inv=delta.copy(dir).divide(r.sz).length()
      const clearance=(len-bound)/max(.0001,inv)
      if(clearance>=margin)continue
      delta.normalize().applyQuaternion(r.rot)
      p.addScaledVector(delta,margin-clearance+.025)
      slide(delta);hit=true
    }
    for(const box of this.blocks){
      box.clampPoint(p,local)
      delta.subVectors(p,local)
      const d=delta.length()
      if(d>=margin)continue
      if(d>.0001)delta.normalize()
      else {box.getCenter(local);delta.subVectors(p,local).normalize()}
      p.addScaledVector(delta,margin-d+.02);slide(delta);hit=true
    }
    if(!hit)break
  }
  return p
 }
}
export function terrain(o,field,garden){
 const {g,assets}=o
 const rng=random(29011),sites=[]
 const body=shader({...g,uRock:U(assets.rock),uRockN:U(assets['rock-n'])},stoneV,stoneF)
 const solids=new Collisions()
 const rocks=Array.from({length:7},(_,k)=>{
   const seed=k+.259
   sites.push(growthSites(seed))
   return field.batch(rockLevels(seed),body,{radius:1.42,lod:[9,22,47],far:112,rock:true})
 })
 const place=(x,y,z,sx,sy,sz,options={})=>{
    const k=rng.int(0,6),p=V3(x,y,z),size=V3(sx,sy,sz)
    const rot=new T.Quaternion().setFromEuler(new T.Euler(rng(-.16,.16),rng(-.29,.29),rng(-.16,.16),'YXZ'))
    const shade=rng(.69,1.13)
    rocks[k].add(p,rot,size,[shade*rng(.76,1.17),shade*rng(.91,1.08),shade*rng(.91,1.1)])
    if(max(sx,sy,sz)>.54&&options.collide!==false)solids.add({p,rot,inv:rot.clone().invert(),sz:size,min:min(sx,sy,sz),seed:k+.259})
    if(!options.grow||y< -48)return
    const {position:v,normal:n}=sites[k]
    for(let j=0;j<options.grow;j++){
      const idx=rng.int(0,v.count-1)
      const axis=V3().fromBufferAttribute(n,idx).divide(size).normalize().applyQuaternion(rot)
      const off=V3().fromBufferAttribute(v,idx).multiply(size).applyQuaternion(rot)
      const at=off.clone().add(p)
      if(axis.y<-.37||at.y>-.8||at.y<floorY(at.x,at.z)-.15||at.y< -48)continue
      if(options.side&&off.x*options.side>0&&off.y<sy*.46)continue
      if(!options.side&&axis.y<-.04)continue
      garden.plant(at,axis,options.factor??1,options.theme||0)
    }
 }
 const boulder=(x,z,s,amount=12,theme=0)=>{
   const y=floorY(x,z)
   place(x,y+s*.12,z,s,rng(.5,1.18)*s,s*rng(.71,1.27),{grow:amount,theme})
 }
 // Interlocking buttresses. The canyon has breaks so swimmers can leave through side channels.
 for(const side of [-1,1]){
   for(let s=-19;s<87;s+=rng(3.15,5.3)){
    if((side>0&&s>26&&s<31)||(side<0&&s>14&&s<20)||(side>0&&s>70&&s<75))continue
    const path=center(-s)
    const edge=channel(s)+rng(-.55,.44)
    const height=clamp(11.8+2.45*sin(s*.243+side*2)+rng(-2,2),7.6,14.7)
    const bottom=floorY(path+side*edge,-s)-1.0
    const core=path+side*(edge+3.66)
    place(core,bottom+height*.39,-s,4.05,height*.62,4.05,{grow:52,side})
    place(core+side*.6,min(-5.6,bottom+height*.82),-s+rng(-.92,.92),rng(2.35,4.6),rng(2.3,4.3),rng(2.4,4.3),{grow:45,side})
    for(let j=0;j<10;j++){
     const h=rng(),radius=rng(.82,2.4),pz=-s+rng(-2.73,2.73)
     const px=path+side*(edge+radius*.48+1.02*h+rng(-.92,.72))
     const py=min(-3.32,bottom+.6+h*(height-.52))
     place(px,py,pz,radius,radius*rng(.6,1.23),radius*rng(.76,1.55),{grow:Math.ceil(radius*10),side,factor:rng(.75,1.21)})
    }
    for(let j=0;j<9;j++){
      const t=rng(.14,1.1)
      boulder(path+side*(edge*t*.64+edge*.27),-s+rng(-3,3),t*t*rng(.24,1.5)+.099,Math.ceil(t*10))
    }
   }
 }
 function arch(x,z,span,under,depth=1,factor=1){
   for(let i=0;i<17;i++){
     const theta=i/16*PI
     const px=x+cos(theta)*span,py=under-5.2*factor+sin(theta)*5.2*factor
     place(px,py,z+rng(-.42,.42)*depth,rng(1.52,2.53)*factor,rng(1.57,2.48)*factor,2.33*depth,{grow:18})
     if(i%2===0)place(px,py+.7,z+rng(1.43,2.29)*depth,1.4*factor,1.5*factor,1.16*depth,{grow:12})
   }
   for(const side of [-1,1]){
      const px=x+side*span
      const f=floorY(px,z)
      const h=max(2,(under-f)*.52)
      place(px,f+h*.66,z,2.25*factor,h,3.66*depth,{grow:35,side})
   }
 }
 arch(-1.75,-65,5.68,-5.8,1.24)
 arch(-60,-64,8.1,-10,1.35,1.32)
 arch(98,-191,11,-13,2.12,2.5)
 // Gravel at the foot of the walls and occasional shells on the rippled sand.
 for(let i=0;i<2100;i++){
    const z=rng(-88,14),x=center(z)+rng.pick([-1,1])*rng()**.56*5.4
    const sz=rng(.024,.165)
    place(x,floorY(x,z)+sz*.17,z,sz*1.1,sz*.59,sz*.83,{collide:false})
    if(i%33===0)garden.floor(x,z)
 }
 // Outcrops, sea stacks and sheltered shallows between the named regions.
 for(let i=0;i<520;i++){
    const x=rng(-220,220),z=rng(-342,152)
    if(abs(x)<22&&z<24&&z>-223)continue
    if(hypot(x-88,z+67)<30||hypot(x+103,z+161)<41||hypot(x-99,z+177)<23)continue
    if(regions.slice(0,11).some(r=>hypot(x-r.to[0],z-r.to[2])<13))continue
    const s=rng(1.1,6.6)
    boulder(x,z,s,Math.round(s*6))
    for(let j=0;j<rng.int(2,5);j++)boulder(x+rng(-s,s),z+rng(-s,s),s*rng(.18,.63),8)
 }
 for(const [cx,cz,num,rad,theme] of [[69,32,51,24,2],[-82,-36,40,26,1],[88,-67,32,25,2],[-8,7,37,31,0],[99,-177,29,32,1]]){
    for(let i=0;i<num;i++){
      const a=rng(0,TAU),s=rng(1,4),r=rng(rad*.72,rad*1.37)
      const x=cx+cos(a)*r,z=cz+sin(a)*r
      if(abs(x)<14&&z<20||regions.slice(0,11).some(t=>hypot(x-t.to[0],z-t.to[2])<7))continue
      boulder(x,z,s,Math.ceil(s*13),theme)
      boulder(x+rng(-3,3),z+rng(-3,3),s*.62,14,theme)
    }
 }
 for(let i=0;i<24;i++){
   const a=i*2.3999,r=rng(25,58)
   const x=99+sin(a)*r,z=-177+cos(a)*r
   const h=-floorY(x,z),top=rng(-30,-7.2)
   if(h+top<2||abs(x-99)<9)continue
   const radius=rng(2.2,6.9)
   place(x,(top-h)/2,z,radius,(h+top)*.51,radius*1.17,{grow:24})
   for(let j=0;j<5;j++){
    place(x+rng(-.5,.5)*radius,top-rng(0,7),z+rng(-.5,.5)*radius,radius*.69,radius*.83,radius*.75,{grow:18})
   }
 }
 // Sample the exposed faces from inside the passage. Layer short polyps and
 // rubble around larger colonies, rather than burying them in adjacent boulders.
 const growth=random(38133)
 for(let side of [-1,1]){
  const candidates=solids.rocks.filter(a=>abs(a.p.x)<16&&a.p.x*side>-3&&a.p.z<12&&a.p.z>-96)
  const dir=V3(),at=V3()
  for(let i=0;i<1370;i++){
   let z=growth(-86,8),y=growth(-17.9,-5.9)
   const cx=center(z)
   const px=cx+side*1.5
   let surface=12,chosen
   for(const rock of candidates){
     const maxDist=1.4*max(rock.sz.x,rock.sz.y,rock.sz.z)
     if(abs(z-rock.p.z)>maxDist||abs(y-rock.p.y)>maxDist)continue
     const x=(rock.p.x-px)*side
     if(x-maxDist>surface)continue
     for(let d=max(.18,x-maxDist);d<min(x+maxDist,surface);d+=.134){
       at.set(px+side*d,y,z)
       dir.subVectors(at,rock.p).applyQuaternion(rock.inv).divide(rock.sz)
       const len=dir.length()
       if(len>1.38)continue
       dir.normalize()
       if(len<displacement(dir.x,dir.y,dir.z,rock.seed)){
         surface=d;chosen=rock;break
       }
     }
   }
   if(!chosen||surface>7.1||surface<.51)continue
   at.set(px+side*(surface-.045),y,z)
   if(y<floorY(at.x,z))continue
   const axis=V3(-side,growth(.15,.74),growth(-.52,.52)).normalize()
   const sz=growth(.38,1.24)
   const clump=growth(.15,.42)*sz
   place(at.x,at.y-.14*sz,at.z,clump*.84,clump,clump*1.4,{collide:false})
   if(growth()>.18)garden.plant(at.clone().addScaledVector(axis,.114*sz),axis,sz)
   if(growth()>.45)garden.plant(at.clone().add(V3(0,-.17*sz,clump*.77)),axis,sz*.61)
  }
 }
 // Narrow shelves at the inside of each bend catch the current. Build out these
 // faces with clusters of differently sized colonies in the gaps between fans.
 const extra=random(45132)
 for(const [side,z0,z1,n] of [[-1,-21,-13,154],[1,-34,-26,134],[-1,-50,-32,166],[1,-58,-47,122],[-1,-70,-57,92],[1,-80,-68,112],[-1,-82,-72,98],[1,-16,3,118]]){
    const candidates=solids.rocks.filter(s=>abs(s.p.x)<15&&s.p.z>z0-9&&s.p.z<z1+9)
    const at=V3(),a=V3()
    for(let i=0;i<n;i++){
       const z=extra(z0,z1),y=extra(-18,-8.2),x=center(z)
       let near=8
       for(const r of candidates){
         const rad=1.42*max(r.sz.x,r.sz.y,r.sz.z)
         if(abs(r.p.y-y)>rad||abs(r.p.z-z)>rad||(r.p.x-x)*side+rad<1)continue
         for(let d=max(.01,(r.p.x-x)*side-rad);d<near;d+=.125){
           at.set(x+d*side,y,z)
           a.subVectors(at,r.p).applyQuaternion(r.inv).divide(r.sz)
           const len=a.length()
           if(len>1.38)continue
           a.normalize()
           if(len<=displacement(a.x,a.y,a.z,r.seed)){near=d;break}
         }
       }
       if(near>=7.92||near<1.77)continue
       at.set(x+side*(near-.023),y,z)
       if(y<floorY(at.x,z))continue
       const axis=V3(-side,extra(.17,.84),extra(-.59,.52)).normalize()
       const s=extra(.18,.49)
       place(at.x,at.y-s*.48,at.z,s*.84,s*.92,s*1.52,{collide:false})
       garden.plant(at.clone().addScaledVector(axis,s*.28),axis,s*2.29)
       for(let j=0;j<2;j++){
         const v=at.clone().add(V3(-side*s*.4,-s*.35,(j?1:-1)*s*.97))
         garden.plant(v,axis,s*extra(.62,1.45))
       }
    }
 }
 // Only place colonies on the submerged reef outside the breaking surf.
 const fringing=random(101328)
 for(let i=0;i<1824;i++){
    const x=fringing(104,193),z=fringing(-48,69),r=radius(x,z)
    if(r<1.157||r>1.68)continue
    const y=islandY(x,z)
    if(y<floorY(x,z)-.5||y>-2.3)continue
    const s=fringing(.54,2.4)
    place(x,y,z,s,s*fringing(.61,1.19),s*fringing(.81,1.25),{grow:Math.round(s*16),theme:fringing()<.4?2:0})
 }
 o.parts.push(makeBed(o))
 return {solids,body,place,boulder,arch}
}
