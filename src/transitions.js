import * as T from 'three'

// One transition per instance. Each detailed mesh carries its next coarser
// surface as a second position stream. Both ends meet without screen-door noise.
export const transition=`
attribute vec2 aBlend;
attribute vec3 aParent,aParentN;
vec3 shape(){return mix(position,aParent,aBlend.x)*aBlend.y;}
vec3 shading(){return mix(normal,aParentN,aBlend.x);}
`
export function target(g,position,normal){
  g.setAttribute('aParent',position?new T.Float32BufferAttribute(position,3):g.attributes.position)
  g.setAttribute('aParentN',normal?new T.Float32BufferAttribute(normal,3):g.attributes.normal)
  return g
}

// Transfer positions and normals from the actual triangles of the next mesh.
// The grid can be a ring (stalk, table coral) or an open blade of sea grass.
export function gridTransition(levels){
 for(const [i,mesh] of levels.entries()){
   const parent=levels[i+1]
   if(!parent){target(mesh);break}
   const count=mesh.attributes.position.count
   const p=new Float32Array(count*3),n=new Float32Array(count*3)
   const P=parent.attributes.position.array,N=parent.attributes.normal.array
   const src=mesh.attributes.position.array
   for(const [k,patch] of mesh.userData.grids.entries()){
     const [offset,width,steps,wrap]=patch
     const coarse=parent.userData.grids[k]
     for(let row=0;row<=steps;row++)for(let col=0;col<width;col++){
       const j=3*(offset+row*width+col)
       if(!coarse){
          // Extra blades narrow into the same centre line on both sides.
          for(let c=0;c<3;c++){
            p[j+c]=(src[j+c]+src[j+(col?-3:3)+c])*.5
            n[j+c]=mesh.attributes.normal.array[j+c]
          }
          continue
       }
       const [start,cols,rows]=coarse
       const y=row/steps*rows,x=wrap?col/width*cols:col/(width-1)*(cols-1)
       const iy=Math.min(rows-1,Math.floor(y)),ix=Math.floor(x)
       const u=x-ix,v=y-iy
       const a=3*(start+iy*cols+ix)
       const b=a+3*((ix+1)%cols-ix)
       const d=a+cols*3,c=b+cols*3
       const side=u>v?b:d
       const w0=1-Math.max(u,v),w1=Math.abs(u-v),w2=Math.min(u,v)
       for(let h=0;h<3;h++){
         p[j+h]=w0*P[a+h]+w1*P[side+h]+w2*P[c+h]
         n[j+h]=w0*N[a+h]+w1*N[side+h]+w2*N[c+h]
       }
     }
   }
   target(mesh,p,n)
 }
 for(const mesh of levels)delete mesh.userData.grids
 return levels
}

// The scanned specimens have no regular grid. A small bounding-volume tree
// keeps projection onto the nearest face a one-time, local operation.
function indexSurface(geo){
 const pos=geo.attributes.position,nor=geo.attributes.normal,index=geo.index.array
 const v=i=>new T.Vector3().fromBufferAttribute(pos,i)
 const faces=[]
 for(let i=0;i<index.length;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2]
   const tri=new T.Triangle(v(a),v(b),v(c))
   if(tri.getArea()<1e-9)continue
   faces.push({tri,mid:tri.getMidpoint(new T.Vector3()),a,b,c})
 }
 function branch(faces){
   const box=new T.Box3()
   for(const {tri} of faces)box.expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
   if(faces.length<=8)return {box,faces}
   const d=box.getSize(new T.Vector3())
   const axis=d.x>d.y&&d.x>d.z?'x':d.y>d.z?'y':'z'
   faces.sort((a,b)=>a.mid[axis]-b.mid[axis])
   const i=faces.length>>1
   return {box,l:branch(faces.slice(0,i)),r:branch(faces.slice(i))}
 }
 const root=branch(faces)
 const x=new T.Vector3(),y=new T.Vector3(),q=new T.Vector3(),w=new T.Vector3()
 let best,hit
 function visit(node){
   if(node.faces){
     for(const f of node.faces){
       const d=f.tri.closestPointToPoint(x,y).distanceToSquared(x)
       if(d<best){best=d;hit=f;q.copy(y)}
     }
     return
   }
   const {l,r}=node,dl=l.box.clampPoint(x,y).distanceToSquared(x),dr=r.box.clampPoint(x,y).distanceToSquared(x)
   if(dl<dr){
     if(dl<best)visit(l)
     if(dr<best)visit(r)
   }else{
     if(dr<best)visit(r)
     if(dl<best)visit(l)
   }
 }
 return mesh=>{
   const {position,normal}=mesh.attributes
   const P=new Float32Array(position.array),N=new Float32Array(normal.array)
   for(let i=0;i<position.count;i++){
     x.fromBufferAttribute(position,i)
     best=Infinity;hit=null;visit(root)
     if(!hit||!hit.tri.getBarycoord(q,w))continue
     q.toArray(P,3*i)
     const {a,b,c}=hit
     y.fromBufferAttribute(nor,a).multiplyScalar(w.x)
       .addScaledVector(q.fromBufferAttribute(nor,b),w.y)
       .addScaledVector(q.fromBufferAttribute(nor,c),w.z)
     if(y.dot(x.fromBufferAttribute(normal,i))>.2)y.normalize().toArray(N,3*i)
   }
   return target(mesh,P,N)
 }
}
export function detailTransition(levels){
 return levels.map((mesh,i)=>i+1===levels.length?target(mesh):indexSurface(levels[i+1])(mesh))
}
