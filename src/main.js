import {SilverCurrent} from './shoal.js'
import {Medusae} from './medusae.js'
import {Rider,drift} from './drift.js'
import {kelp} from './kelp.js'
import {ruins} from './ruins.js'
import {Fauna} from './animals.js'
import {Garden} from './corals.js'
import {terrain} from './terrain.js'
import {Scatter} from './scatter.js'
import {Ocean} from './engine.js'
import {Island} from './island.js'
import {Seabirds} from './seabirds.js'
import {cruise,podCruise,regions,homePose} from './route.js'
import {loadAssets} from './assets.js'
import {fluke} from './icons.js'
import {Session} from './session.js'

const splash=document.getElementById('loading')
const message=document.getElementById('message')
function phase(t,word){
  document.getElementById('progress').style.transform='scaleX('+t+')'
  message.textContent=word+'　'+Math.round(t*100)+'%'
}
const next=()=>new Promise(ok=>requestAnimationFrame(ok))
async function boot(){
 document.getElementById('symbol').innerHTML=fluke
 const canvas=document.getElementById('sea')
 if(!window.WebGL2RenderingContext||!canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'}))throw Error('webgl')
 const a=await loadAssets(f=>phase(.02+f*.59,'潜入海洋'))
 phase(.64,'构筑珊瑚礁')
 await next()
 const app=new Ocean(canvas,a)
 const field=new Scatter(app)
 const garden=new Garden(app,field)
 const reef=terrain(app,field,garden)
 kelp(app,field,garden)
 ruins(app,field,garden,reef)
 app.reef=reef
 const island=new Island(app)
 app.parts.push(field,new Seabirds(app))
 phase(.78,'唤醒鱼群')
 await next()
 app.fauna=new Fauna(app)
 app.parts.push(app.fauna,island)
 app.parts.push(new SilverCurrent(app))
 app.parts.push(new Medusae(app))
 drift(app)
 app.rider=new Rider(app)
 app.rider.enabled=false
 app.parts.push(app.rider)
 if(__DEV__){
   window.game=app
   if(new URLSearchParams(location.search).has('qa')){
     window.run=(time,pose=null,cut=true,showHead=true)=>{
       const v=pose==='home'?homePose(time):pose==='pod'?podCruise(time):Array.isArray(pose)?pose:typeof pose==='number'?regions[pose].to:cruise(time)
       app.rider.enabled=showHead&&pose!=='home'&&pose!=='pod'
       app.setView(v);app.render(time,1/60,cut)
       return [app.cam.position.toArray(),app.renderer.info.render.calls,app.renderer.info.render.triangles]
     }
     window.film=async opts=>(await import('./film.js')).capture(opts)
     window.preview=async()=>{
       const track=new (await import('./showcase.js')).Showcase(app)
       return window.showcase=t=>track.frame(t)
     }
     window.run(56);splash.remove();window.ready=true
     return
   }
 }
 phase(.86,'点亮海底')
 await next()
 const session=new Session(app)
 if(__DEV__)window.session=session
 phase(.98,'聆听鲸歌')
 await next()
 await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1440))])
 phase(1,'准备就绪')
 document.body.classList.add('ready')
 splash.addEventListener('transitionend',e=>{if(e.target===splash)splash.remove()})
 setTimeout(()=>splash.remove(),1600)
 function step(t){
   session.frame(t)
   requestAnimationFrame(step)
 }
 requestAnimationFrame(step)
}
boot().catch(e=>{
 console.error(e)
 splash.classList.add('failed')
 message.textContent=e.message==='webgl'?'请在支持 WebGL 2 的浏览器中开启硬件加速后重试。':'海域载入失败，请重新打开游戏。'
 const btn=document.createElement('button')
 btn.className='act';btn.textContent='重新载入'
 btn.addEventListener('click',()=>location.reload())
 splash.append(btn)
})
