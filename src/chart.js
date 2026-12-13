import {floorY,regions,cruise} from './route.js'
import {clamp,smooth,cos,sin,TAU,random} from './math.js'
import {echoIndex} from './echoes.js'
import {icon} from './icons.js'
import {islandY} from './shore.js'
const point=(x,z)=>[(x+169)/338,(z+256)/337]
const offset=(x,z)=>{
  const [a,b]=point(x,z)
  return 'left:'+clamp(a*100,2.5,97.5)+'%;top:'+clamp(b*100,3,97)+'%'
}
let background
function bake(){
  const el=document.createElement('canvas')
  const ctx=el.getContext('2d')
  const n=el.width=el.height=660
  const color=ctx.createImageData(n,n),data=color.data
  const rng=random(342)
  const heights=new Float32Array(n*n)
  for(let j=0,a=0;j<n;j++){
    const z=j/n*337-256
    for(let i=0;i<n;i++,a++){
      const x=i/n*338-169
      // Low-pass seabed relief with labelled bathymetric contours.
      heights[a]=-Math.max(floorY(x,z),x>92&&z>-58?islandY(x,z):-150)
    }
  }
  for(let j=0,a=0;j<n;j++)for(let i=0;i<n;i++,a++){
    const h=heights[a],s=smooth(80,8,h),hill=clamp(((heights[a-n]??h)+(heights[a-1]??h)-2*h)*.74,-1,1)
    const t=Math.abs(h/5-Math.round(h/5))
    const contour=smooth(.053,.012,t)*(.54+.41*s)
    const c=(.52+.48*hill)*s*s
    const light=rng(-1.63,1.63)
    data[a*4]=5+7*s+9*c+contour*36+light
    data[a*4+1]=24+36*s+33*c+contour*38+light
    data[a*4+2]=40+33*s+27*c+contour*36+light
    if(h<1.5){const green=smooth(0,-3,h);data[a*4]=136-71*green+light;data[a*4+1]=151-35*green+light;data[a*4+2]=119-32*green+light}
    data[a*4+3]=255
  }
  ctx.putImageData(color,0,0)
  ctx.strokeStyle='#b8f0e922';ctx.lineWidth=1
  ctx.fillStyle='#c6f6ea55'
  for(let i=0;i<=n;i+=n/10){
    ctx.fillRect(i,0,.45,n);ctx.fillRect(0,i,n,.45)
    for(let j=0;j<=n;j+=n/10){ctx.fillRect(i-1,j-1,2,2)}
  }
  ctx.beginPath()
  for(let i=1;i<6;i++){
    const r=i*n/10
    ctx.moveTo(n*.5+r,.5*n)
    ctx.arc(n*.5,.5*n,r,0,TAU)
  }
  ctx.stroke()
  ctx.setLineDash([3.5,6])
  ctx.strokeStyle='#f4dfafcc';ctx.lineWidth=2
  ctx.beginPath()
  for(let i=0;i<=60;i+=.5){
    const [x,y,z]=cruise(i)
    const [u,v]=point(x,z)
    ctx.lineTo(n*u,n*v)
  }
  ctx.stroke()
  return el
}
export function drawChart(slot,g,selected){
  const r=g.record
  if(!background)background=bake()
  slot.appendChild(background)
  let content=`<span class="north">N<svg width="20" height="32" viewBox="0 0 20 32"><path d="M10 0 19 29 10 23 1 29Z" fill="none" stroke="currentColor"/><path d="M10 0 10 23 1 29Z" fill="currentColor"/></svg></span>`
  for(let i=0;i<regions.length;i++){
    const {pos:[x,y,z],name}=regions[i]
    const recorded=r.visited.includes(i),hasSong=echoIndex(i)>=0&&!r.notes.includes(echoIndex(i))
    const left=[1,4,7,9,10,11].includes(i)
    content+=`<button data-do="map" data-n="${i}" class="spot ${left?'left':''} ${recorded?'visited':''} ${i===selected?'picked':''}" style="${offset(x,z)}" aria-label="${name}" aria-pressed="${i===selected}"><i></i><span>${name}${hasSong?icon('note',14):''}</span></button>`
  }
  const canLocate=g.mode!=='home'||r.last
  const pose=g.mode==='home'?r.last:g.pose
  if(canLocate){
    const [x,y,z,yaw]=pose
    const [u,v]=point(x,z)
    content+=`<div class="here" style="${offset(x,z)};transform:translate(-50%,-50%) rotate(${yaw}deg)" aria-label="当前位置"><svg width="27" height="27" viewBox="-14 -14 28 28"><path d="M0 -11 -7 9 0 5 7 9Z" fill="#abffef" stroke="#073341" stroke-width="1.5"/></svg></div>`
    if(u<0||v<0||u>1||v>1)content+=`<div class="offchart">当前位置在海图范围外</div>`
  }
  slot.insertAdjacentHTML('beforeend',content)
}
