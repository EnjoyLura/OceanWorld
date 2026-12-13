// Rebuild the same 512x512 normal and noise tile in Node and offline browsers.
// Self-contained so this exact generator can run in a temporary Web Worker.
export function wavePixels(){
  let seed=0x1758a0
  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  const N=512,L=N*N
  const a=new Float32Array(L),b=new Float32Array(L),c=new Float32Array(L),perlin=new Float32Array(L)
  for(let i=0;i<L;i++)perlin[i]=rand()*2-1
  const smooth=v=>v*v*(3-2*v)
  const mix=(x,y,t)=>x+(y-x)*t
  for(let m=3;m<=8;m++){
   const d=2**m,s=2**(3-m)
   const V=(x,y)=>perlin[(x%d)+(y%d)*d+11]
   for(let j=0;j<N;j++){
     const y=j*d/N,jy=y|0,v=smooth(y-jy)
     for(let i=0;i<N;i++){
      const x=i*d/N,ix=x|0,u=smooth(x-ix)
      c[i+j*N]+=mix(mix(V(ix,jy),V(ix+1,jy),u),mix(V(ix,jy+1),V(ix+1,jy+1),u),v)*s
     }
   }
  }
  const TAU=2*Math.PI
  const wave=Float32Array.from({length:N},(_,i)=>Math.sin(TAU*i/N))
  for(let n=0;n<600;n++){
   const r=3*Math.pow(53,n/600)
   const angle=(rand()+rand()-1)*Math.PI*1.2+.33
   const ix=Math.round(r*Math.cos(angle)),iy=Math.round(r*Math.sin(angle)),phase=rand()*N|0
   const amp=.11*(.7+.6*rand())*Math.pow(r,-.185)
   const kx=ix/r*amp,ky=iy/r*amp
   for(let j=0;j<N;j++)for(let i=0,t=phase+j*iy;i<N;i++,t+=ix){
     const w=wave[t&(N-1)]
     a[j*N+i]+=kx*w
     b[j*N+i]+=ky*w
   }
  }
  const bytes=new Uint8ClampedArray(L*4)
  const encode=v=>Math.round(127.5+v*46)
  for(let i=0;i<L;i++){
    bytes[i*4]=encode(a[i])
    bytes[i*4+1]=encode(b[i])
    bytes[i*4+2]=encode(c[i]*1.75)
    bytes[i*4+3]=255
  }
  return bytes
}
