// Development-only offline camera. Only the resolved, lossless frame leaves the GPU.
import {Exposure} from './resolve.js'
import {Showcase} from './showcase.js'
export async function capture({width,height,fps,frames,start,samples,receiver,shutter,reel=false}){
 const g=window.game,gl=g.renderer.getContext()
 g.quality=2;g.aa=false
 g.setSize(width,height,1)
 const exposure=new Exposure(g,samples)
 const showcase=reel?new Showcase(g):null
 const frame=(t,cut)=>showcase?showcase.frame(t):window.run(t,null,cut)
 const data=new Uint8Array(width*height*4)
 const ws=new WebSocket(receiver)
 try{
   await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=()=>fail(Error('Capture socket unavailable'))})
   if(start>0){
     const t0=Math.max(0,start-3)
     for(let t=t0;t<start;t+=.1)frame(t,t===t0)
   }
   for(let i=0;i<frames;i++){
     exposure.frame(s=>{
       const time=start+(i+shutter*(s+.5)/samples)/fps
       frame(time,i===0&&s===0&&start===0)
     })
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
     const status=gl.getError()
     if(status!==gl.NO_ERROR||gl.isContextLost())throw Error('GPU status '+status+' during capture at frame '+i+' (lost: '+gl.isContextLost()+')')
     await new Promise((ok,fail)=>{
       ws.onmessage=e=>Number(e.data)===i?ok():fail(Error('Incorrect frame order'))
       ws.onclose=ws.onerror=()=>fail(Error('Encoder disconnected at frame '+i))
       ws.send(data)
     })
   }
 }finally{
   ws.close()
   exposure.dispose()
 }
}
