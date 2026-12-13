// Prepare compact, deterministic game assets from the original CC0 sources.
// Re-run with "node scripts/prepare.mjs" after placing source files in work/incoming.
import { readModel } from './read-model.mjs'
import sharp from 'sharp'
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs'
import {MeshoptEncoder as enc, MeshoptSimplifier as sim} from 'meshoptimizer'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
const input='work/incoming/', output='assets/'
mkdirSync(output,{recursive:true})
await Promise.all([enc.ready,sim.ready])
const files={
 whale:['humpback-whale',15500,1024],
 dolphin:['bottlenose-dolphin',8000,640],
 turtle:['green-sea-turtle',10000,768],
 ray:['spotted-eagle-ray',9200,896],
 manta:['giant-manta-ray',8000,768],
 shark:['whale-shark',12000,1024],
 idol:['moorish-idol',2800,512],
 yellow:['longnose-butterflyfish',2400,512],
 parrot:['parrotfish',2800,512],
 silver:['sardine-fish',1700,448],
 lion:['lionfish',5000,512],
 brain:['brain-coral',2600,512],
 star:['orange-starfish',1200,384],
 sponge:['tube-sponge',2700,512],
 clam:['giant-clam',2600,512],
 sprig:['staghorn-coral-specimen',5400,512],
}
const asBytes=v=>new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
async function creature(key, [name,tris,width]) {
 const {pos,nor,uv,idx,color,normal}=readModel(input+name+'.glb')
 const items=[],index={}
 const add=(n,v)=>{index[n]=[items.reduce((s,b)=>s+b.length,0),v.length];items.push(v)}
 add('albedo',await sharp(color).removeAlpha().resize(width,width).webp({quality:88,effort:5}).toBuffer())
 if(width>600||key==='brain')add('normal',await sharp(normal).resize(Math.min(640,width),Math.min(640,width)).webp({quality:83}).toBuffer())
 // Original models face +Z. Straighten the whale's posed back and the dolphin's arched tail.
 for(let i=0;i<pos.length;i+=3){
   const z=pos[i+2]
   if(key==='whale'){
     pos[i+1]-=.39*z+.08
     nor[i+2]+=.39*nor[i+1]
   }
   if(key==='dolphin'){
     pos[i+1]+= .42*Math.pow(z-.26,2)-.23
     nor[i+2]-=.84*(z-.26)*nor[i+1]
   }
   if(key==='sprig')pos[i+1]-=.5
 }
 for(const [lod,count] of [tris,Math.min(1600,Math.round(tris*.28)),Math.min(340,Math.round(tris*.095))].entries()){
   const [inds]=sim.simplifyWithAttributes(idx,pos,3,uv,2,[.035,.035],null,count*3,.35,['Permissive','RegularizeLight'])
   const [rem,n]=enc.reorderMesh(inds,true,true)
   const v=new Int16Array(n*8)
   for(let i=0;i<rem.length;i++){
     if(rem[i]===0xffffffff)continue
     let j=rem[i]*8
     const inv=1/(Math.hypot(...nor.subarray(i*3,i*3+3))||1)
     for(let m=0;m<3;m++){
       v[j+m]=Math.max(-32766,Math.min(32766,Math.round(pos[i*3+m]*24576)))
       v[j+3+m]=Math.round(nor[i*3+m]*inv*2047)
     }
     v[j+6]=Math.round(uv[2*i]*24576)
     v[j+7]=Math.round(uv[2*i+1]*24576)
   }
   add('v'+lod,enc.encodeVertexBuffer(asBytes(v),n,16))
   add('i'+lod,enc.encodeIndexBuffer(asBytes(inds),inds.length,4))
   index['size'+lod]=[n,inds.length]
 }
 const header=Buffer.from(JSON.stringify(index))
 const len=Buffer.alloc(4)
 len.writeUInt32LE(header.length)
 const out=Buffer.concat([len,header,...items])
 write(output+key+'.reef',out)
 console.log(key,out.length,[0,1,2].map(l=>index['size'+l][1]/3))
}
function image(rgb,w,h=w){return sharp(rgb,{raw:{width:w,height:h,channels:3}})}
async function sky(){
 const buf=read(input+'sky.hdr')
 const {data,width:w,height:h}=new HDRLoader().setDataType(FloatType).parse(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 // Store just the upper hemisphere on a padded Lambert azimuthal disc.
 // Longitude wraps only here, in the asset baker. Runtime UVs are continuous
 // across the entire sky, including the zenith and its reflection at sea.
 const dim=2848,rgb=Buffer.alloc(dim*dim*3)
 const lat=h/2-1,mask=w-1
 if(w&(w-1))throw Error('Use a power-of-two panorama')
 const lerp=(a,b,t)=>a+t*(b-a)
 const top=[0,0,0]
 for(let x=0;x<w;x++)for(let c=0;c<3;c++)top[c]+=data[4*(x+w)+c]/w
 for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
    const x=((i+.5)/dim-.5)/.476,z=((j+.5)/dim-.5)/.476
    const y=Math.max(0,1-x*x-z*z)
    const u=(Math.atan2(x,-z)/(2*Math.PI)+.54425)*w-.5
    const v=Math.max(0,Math.acos(y)*h/Math.PI-.5)
    const a=Math.floor(u),b=Math.min(lat,Math.floor(v)),d=Math.min(lat,b+1)
    const A=(a&mask)+b*w,B=((a+1)&mask)+b*w,C=(a&mask)+d*w,D=((a+1)&mask)+d*w
    const strength=Math.min(1,v/10)
    for(let c=0;c<3;c++){
       const sample=lerp(lerp(data[4*A+c],data[4*B+c],u-a),lerp(data[4*C+c],data[4*D+c],u-a),v-b)
       const val=lerp(top[c],sample,strength*strength*(3-2*strength))
       rgb[3*(j*dim+i)+c]=Math.min(255,Math.round(210*Math.pow(Math.max(0,val),.36)))
    }
 }
 await image(rgb,dim).avif({quality:90,effort:7,chromaSubsampling:'4:4:4'}).toFile(output+'sky.avif')
}
async function land(type,w){
 const [col,ao,normal]=await Promise.all(['Diffuse','AO','nor_gl'].map(s=>sharp(input+type+'-'+s+'.jpg').resize(w,w).removeAlpha().toColourspace('srgb').raw().toBuffer()))
 for(let i=0;i<col.length;i+=3){
   for(let k=0;k<3;k++) col[i+k]=Math.min(255,Math.round((.48+.52*ao[i]/255)*col[i+k]*({sand:[1.45,1.56,1.66],rock:[1.28,1.33,1.31]}[type][k])))
   normal[i+2]=ao[i]
 }
 // The normal field stores direction in two colour channels. Keep them
 // at full spatial resolution, from the original source rather than WebP.
 await image(col,w).avif({quality:79,effort:6,chromaSubsampling:'4:4:4'}).toFile(output+type+'.avif')
 await image(normal,w).avif({quality:65,effort:6,chromaSubsampling:'4:4:4'}).toFile(output+type+'-n.avif')
}
if(!process.argv[2]||process.argv.includes('sky'))await sky()
if(!process.argv[2]||process.argv.includes('sand'))await land('sand',1024)
if(!process.argv[2]||process.argv.includes('rock'))await land('rock',1536)
for(let [k,item] of Object.entries(files))if(!process.argv[2]||process.argv.includes(k))await creature(k,item)
