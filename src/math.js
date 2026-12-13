export const {sin,cos,sqrt,min,max,abs,pow,atan2,hypot,exp,floor,PI}=Math
export const TAU=PI*2, DEG=PI/180
export const sat=x=>min(1,max(0,x))
export const clamp=(x,lo,hi)=>min(hi,max(lo,x))
export const mix=(x,y,t)=>x+(y-x)*t
export const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export const damp=(v,target,rate,dt)=>mix(v,target,1-exp(-rate*dt))
export const ang=(v)=>atan2(sin(v),cos(v))
export const sq=x=>x*x
export function random(seed=19789){
   const rng=(a=0,b=1)=>{
     seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
     return mix(a,b,(seed>>>0)/4294967296)
   }
   rng.pick=arr=>arr[floor(rng()*arr.length)]
   rng.int=(a,b)=>floor(rng(a,b+1))
   rng.bell=()=>2*(rng()+rng()+rng()-1.5)
   return rng
}
const gen=random(10590), values=Float32Array.from({length:65536},()=>gen(-1,1))
const n=(x,y,z=0)=>values[(x*1039+y*3767+z*73)&65535]
export function noise(x,y,z=0){
 const i=floor(x),j=floor(y),k=floor(z),a=smooth(0,1,x-i),b=smooth(0,1,y-j)
 const row=l=>mix(mix(n(i,j,l),n(i+1,j,l),a),mix(n(i,j+1,l),n(i+1,j+1,l),a),b)
 if(k===z)return row(k)
 return mix(row(k),row(k+1),smooth(0,1,z-k))
}
export function fbm(x,y,z=0,octaves=4,gain=.5){
 let sum=0,a=1
 for(let i=0;i<octaves;i++){
   sum+=noise(x,y,z)*a
   const xx=x*.73-y*1.88
   y=x*1.88+y*.73+75;x=xx-5;z=z*2.013+34;a*=gain
 }
 return sum
}
// Hermite interpolation for shots specified in absolute seconds. Preserve speed
// at joins and clamp tangent reversals to keep the path inside narrow arches.
export function spline(keys,time){
 let i=1
 while(i<keys.length-1&&keys[i][0]<time)i++
 const b=keys[i-1], c=keys[i], a=keys[max(0,i-2)], d=keys[min(keys.length-1,i+1)]
 const dt=c[0]-b[0],t=sat((time-b[0])/dt),s=1-t
 return b.slice(1).map((v,k)=>{
   k++
   let m=dt*(c[k]-a[k])/(c[0]-a[0]),n=dt*(d[k]-b[k])/(d[0]-b[0])
   if((v-a[k])*(c[k]-v)<0)m=0
   if((c[k]-v)*(d[k]-c[k])<0)n=0
   return mix(v,c[k],t*t*(3-2*t))+t*s*(s*m-t*n)
 })
}
