import * as T from 'three'
import {screenVertex,shader,U} from './light.js'

// Rotated coverage pattern for a still or a timed exposure. The post-processor
// encodes with square root gamma. Average squared values to preserve the sun,
// scale glints and the thin, bright filaments on the edges of jellyfish.
const taps={
 1:[[0,0]],
 2:[[-.25,-.25],[.25,.25]],
 4:[[.125,.375],[-.375,.125],[.375,-.125],[-.125,-.375]],
 8:[[-.4375,.0625],[.3125,.1875],[-.0625,-.1875],[.0625,.4375],
    [-.3125,-.3125],[.1875,-.4375],[-.1875,.3125],[.4375,-.0625]]
}

export class Exposure{
 constructor(o,samples){
   if(!o.hdr||!taps[samples])throw Error('Exposure requires floating-point render targets and 1, 2, 4 or 8 samples.')
   this.o=o
   this.taps=taps[samples]
   const opts={depthTest:false,depthWrite:false}
   const body='uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;'
   this.src=new T.WebGLRenderTarget(o.width,o.height,{depthBuffer:false})
   this.mix=new T.WebGLRenderTarget(o.width,o.height,{depthBuffer:false,type:T.HalfFloatType})
   this.add=shader({t:U(this.src.texture)},screenVertex,body+'gl_FragColor=vec4(c*c,1.);}',{...opts,transparent:true,blending:T.AdditiveBlending})
   this.finish=shader({t:U(this.mix.texture)},screenVertex,body+'gl_FragColor=vec4(sqrt(c/'+samples+'.0),1.);}',opts)
 }
 frame(render){
   const {o}=this,{renderer:r,width,height,post,cam}=o
   const draw=(target,mat)=>{
     r.setRenderTarget(target)
     post.quad.material=mat
     r.render(post.quad,post.cam)
   }
   post.output=this.src
   try{
     for(const [i,[x,y]] of this.taps.entries()){
        cam.setViewOffset(width,height,x,y,width,height)
        render(i)
        r.autoClear=i===0
        draw(this.mix,this.add)
        r.autoClear=true
     }
     draw(null,this.finish)
   }finally{
     post.output=null
     post.quad.material=post.finish
     r.autoClear=true
     cam.clearViewOffset()
   }
 }
 dispose(){
   for(const item of [this.src,this.mix,this.add,this.finish])item.dispose()
 }
}
