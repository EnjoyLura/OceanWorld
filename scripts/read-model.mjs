import {readFileSync} from 'node:fs'

export function readModel(path) {
  const b=readFileSync(path), len=b.readUInt32LE(12)
  const gltf=JSON.parse(b.toString('utf8',20,20+len)), base=28+len
  const part=gltf.meshes[0].primitives[0], material=gltf.materials[part.material]
  const view=i=>{const v=gltf.bufferViews[i],o=base+(v.byteOffset||0);return b.subarray(o,o+v.byteLength)}
  const attr=i=>{
    const a=gltf.accessors[i], bytes=view(a.bufferView)
    const Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
    const stride=gltf.bufferViews[a.bufferView].byteStride, size=({SCALAR:1,VEC2:2,VEC3:3}[a.type])
    if(stride){
      const v=new Type(bytes.buffer,bytes.byteOffset,bytes.byteLength/Type.BYTES_PER_ELEMENT)
      return Type.from({length:a.count*size},(_,j)=>v[(Math.floor(j/size)*stride+(a.byteOffset||0))/Type.BYTES_PER_ELEMENT+j%size])
    }
    return new Type(bytes.buffer,bytes.byteOffset+(a.byteOffset||0),a.count*size).slice()
  }
  const map=i=>{const t=gltf.textures[i];return view(gltf.images[t.source??t.extensions.EXT_texture_webp.source].bufferView)}
  const q=part.attributes
  return {pos:attr(q.POSITION),nor:attr(q.NORMAL),uv:attr(q.TEXCOORD_0),idx:Uint32Array.from(attr(part.indices)),
   color:map(material.pbrMetallicRoughness.baseColorTexture.index),normal:map(material.normalTexture.index)}
}
