import {max,min,clamp,smooth,fbm,noise,hypot,sin,cos} from './math.js'

// A sheltered crescent on the eastern edge of the lagoon.
// The CPU terrain, collision surface, bathymetric map and surf use this contour.
export const shore={x:148,z:11,extent:57}
export function radius(x,z){
  x-=148;z-=11
  const a=x*.919-z*.394,b=x*.394+z*.919
  return hypot((a+.0071*b*b+2.1*sin(b*.174))/21,b/34)+.037*sin(.341*x+.225*z)+.024*sin(.53*x-.12*z)
}
export function islandY(x,z){
 const r=radius(x,z)
 if(r>1.98)return -39
 const n=fbm(x*.104,z*.104,0,4)
 const v=fbm(x*.06+.52,z*.058,.12,3)
 let h=.135+(1.-r)*4.7 +n*.32
 h+=smooth(.88,.64,r)*(.42+1.86*v)
 h+=smooth(.846,.31,r)*(4.3+n*2.14)
 h+=smooth(1.,.1,Math.hypot(x-159,z-4)/17)*(9.42+5.*v)
 const shelf=smooth(1.01,1.74,r)**1.41
 h-=shelf*(22.7+n*6.19+v*4.2)
 if(r>1.035){
   const ribs=fbm(x*.235,z*.215,.331,3)
   h+=smooth(1.035,1.49,r)*(ribs*2.94+noise(x*.74,z*.74,.32)*.72)
 }
 h-=smooth(1.55,1.98,r)*14.
 return h
}
export function preventGrounding(p,margin,v){
 if(Math.abs(p.x-148)>51||Math.abs(p.z-11)>68)return false
 const y=islandY(p.x,p.z)+margin+.25
 if(p.y>-.76&&y>-.09){
    let dx=radius(p.x+.09,p.z)-radius(p.x-.09,p.z)
    let dz=radius(p.x,p.z+.09)-radius(p.x,p.z-.09)
    let k=1./max(.00001,hypot(dx,dz));dx*=k;dz*=k
    const step=clamp((y+.09)*.55,.082,1.1)
    p.x+=dx*step;p.z+=dz*step
    if(v){
      const into=min(0,dx*v.x+dz*v.z)
      v.x-=dx*into;v.z-=dz*into
    }
    return true
 }
 if(p.y<y&&p.y<=-.76){
    if(y>-.76){
      const dx=radius(p.x+.04,p.z)-radius(p.x-.04,p.z)
      const dz=radius(p.x,p.z+.04)-radius(p.x,p.z-.04)
      const k=.34/max(.0001,hypot(dx,dz))
      p.x+=dx*k;p.z+=dz*k
    }else p.y=y
    if(v)v.y=max(0,v.y)
    return true
 }
 return false
}
export const shoalCode=`
uniform sampler2D uReflection;
uniform mat4 uRefMatrix;
uniform float uCoast;
float shoreRadius(vec2 q){
 float x=q.x-148.,z=q.y-11.;
 float a=x*.919-z*.394,b=x*.394+z*.919;
 return length(vec2((a+.0071*b*b+2.1*sin(b*.174))/21.,b/34.))+.037*sin(.341*x+.225*z)+.024*sin(.53*x-.12*z);
}
`
