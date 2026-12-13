import * as T from 'three'
import {MeshoptDecoder as decoder} from 'meshoptimizer/decoder'
const files=window.PELAGIA.files
export const models='whale dolphin turtle ray manta shark idol yellow parrot silver lion brain star sponge clam sprig'.split(' ')
const maps=['rock.avif','rock-n.avif','sand.avif','sand-n.avif','sky.avif','waves.png']
async function bytes(name){
 const url=files[name]
 const res=await fetch(url)
 if(!res.ok)throw Error(name+' '+res.status)
 return new Uint8Array(await res.arrayBuffer())
}
async function loadMap(blob, wrap=true, flip=false){
 const bmp=await createImageBitmap(blob,{imageOrientation:flip?'flipY':'none',colorSpaceConversion:'none',premultiplyAlpha:'none'})
 const tex=new T.Texture(bmp)
 tex.wrapS=wrap?T.RepeatWrapping:T.ClampToEdgeWrapping
 tex.wrapT=wrap?T.RepeatWrapping:T.ClampToEdgeWrapping
 tex.flipY=false
 tex.anisotropy=4
 tex.needsUpdate=true
 return tex
}
async function loadModel(id){
 const buf=await bytes(id+'.reef')
 const n=new DataView(buf.buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(buf.subarray(4,4+n)))
 const part=k=>buf.subarray(4+n+head[k][0],4+n+head[k][0]+head[k][1])
 const tex=k=>loadMap(new Blob([part(k)],{type:'image/webp'}))
 const maps=Promise.all([tex('albedo'),head.normal?tex('normal'):null])
 await decoder.ready
 const geo=[0,1,2].map(lod=>{
   const [num,len]=head['size'+lod]
   const raw=new Int16Array(num*8),idx=new Uint16Array(len)
   decoder.decodeVertexBuffer(new Uint8Array(raw.buffer),num,16,part('v'+lod))
   decoder.decodeIndexBuffer(new Uint8Array(idx.buffer),len,2,part('i'+lod))
   const pos=new Float32Array(num*3),nor=new Float32Array(num*3),uv=new Float32Array(num*2)
   for(let i=0;i<num;i++){
    for(let j=0;j<3;j++){
      pos[i*3+j]=raw[i*8+j]/24576
      nor[i*3+j]=raw[i*8+3+j]/2047
    }
    uv[i*2]=raw[i*8+6]/24576
    uv[i*2+1]=raw[i*8+7]/24576
   }
   return geometry(pos,idx,uv,nor)
 })
 const [map,normal]=await maps
 return {id,geo,map,normal}
}
export function geometry(pos,idx,uv,nor,color){
 const g=new T.BufferGeometry()
 if(idx)g.setIndex(Array.isArray(idx)?idx:new T.BufferAttribute(idx,1))
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(nor)g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
 else g.computeVertexNormals()
 if(color)g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 return g
}
export function bufferBuilder(){
 const pos=[],idx=[],uv=[],nor=[],color=[]
 return {pos,idx,uv,nor,color,add(x,y,z,u,v,c){
   pos.push(x,y,z);uv.push(u,v);if(c)color.push(...c)
   return pos.length/3-1
 },quad(a,b,c,d){idx.push(a,b,c,c,d,a)},done(){
  return geometry(pos,idx,uv,nor.length?nor:null,color.length?color:null)
 }}
}
export async function loadAssets(progress){
 const a={}
 let count=0
 const update=()=>progress(++count/(models.length+maps.length))
 const jobs=[...maps.map(name=>async()=>{
   const source=files[name] instanceof ImageData?files[name]:new Blob([await bytes(name)],{type:'image/'+name.split('.').pop()})
   a[name.split('.')[0]]=await loadMap(source,name!=='sky.avif')
 }),...models.map(name=>async()=>{a[name]=await loadModel(name)})]
 async function worker(){
   while(jobs.length){await jobs.shift()();update()}
 }
 await Promise.all(Array.from({length:8},worker))
 return a
}
