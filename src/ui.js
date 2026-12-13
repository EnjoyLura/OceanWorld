import {regions,zoneAt} from './route.js'
import {V3} from './light.js'
import {DEG,clamp,sin,cos,abs,max,min,atan2,ang} from './math.js'
import {echoes} from './echoes.js'
import {icon,clock} from './icons.js'
import {Menus} from './menus.js'
import {markup} from './hud.js'

const $=id=>document.getElementById(id)
const all=s=>document.querySelectorAll(s)
function updateText(el,s){
 if(el.textContent!==s)el.textContent=s
}
function show(el,yes){if(el.hidden===yes)el.hidden=!yes}
function animate(el,name='appear'){
 el.classList.remove(name);void el.offsetWidth;el.classList.add(name)
}

export class UI {
 constructor(game){
   this.g=game
   document.body.insertAdjacentHTML('beforeend',markup)
   this.root=$('ui')
   this.menus=new Menus(this)
   this.preview=new Image()
   this.preview.decoding='async'
   this.preview.fetchPriority='low'
   this.preview.src=window.PELAGIA.files['places.webp']
   this.preview.decode?.().catch(()=>{})
   this.info=$('announcement');this.toast=$('notification');this.chapter=$('chapter')
   this.arrow=$('destination');this.label=$('wpLabel')
   this.projected=V3()
   this.heading=$('bearing').getContext('2d')
   this.timeouts=new Map()
   if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch')
   document.addEventListener('fullscreenchange',()=>this.icons())
   document.addEventListener('click',e=>this.click(e))
   document.addEventListener('input',e=>this.change(e))
   document.addEventListener('keydown',e=>{
     if(e.code!=='Tab'||!game.panel)return
     const els=Array.from($('modal').querySelectorAll('button,input')).filter(el=>!!el.offsetWidth)
     const i=els.indexOf(document.activeElement)
     if(i===-1||e.shiftKey&&i===0||!e.shiftKey&&i===els.length-1){
       e.preventDefault();els[e.shiftKey?els.length-1:0]?.focus()
     }
   })
   document.addEventListener('pointerdown',e=>{
     if(!game.hud&&e.pointerType==='touch'&&e.target===game.o.canvas)game.action('hide')
   })
   document.addEventListener('change',e=>{
     if(e.target.type!=='range')return
     if(e.target.id==='seek')game.finishSeek()
     e.target.blur()
   })
   const seek=$('seek')
   seek.addEventListener('pointerdown',()=>{game.scrubbing=true;game.touch()})
   for(const event of ['pointerup','pointercancel','blur'])seek.addEventListener(event,()=>{game.finishSeek();seek.blur()})
   addEventListener('blur',()=>game.finishSeek())
 }
 click(e){
   const g=this.g
   if(e.target===$('modal')){g.action('back');return}
   const el=e.target.closest('button')
   if(!el||el.disabled)return
   if(e.detail)el.blur()
   const {do:key,n,quality,fx}=el.dataset
   if(key!=='sound'&&key!=='back')g.sound.start()
   if(quality){
     g.setPref('quality',quality);this.menus.stats()
     all('[data-quality]').forEach(q=>q.setAttribute('aria-pressed',q===el))
     return
   }
   if(fx!=null&&g.photo){g.photo.fx=Number(fx);this.syncPhoto(g.photo);return}
   if(['map','pause','settings','help','atlas','credits'].includes(key)&&n==null)g.sound.event('open')
   if(key==='tone'){g.sound.event('note',Number(n));return}
   if(key==='compose'){
     const grid=document.querySelector('.thirds')
     grid.hidden=!grid.hidden;el.classList.toggle('on',!grid.hidden);return
   }
   if(key==='adjust'){const m=document.querySelector('.camera-menu');m.hidden=!m.hidden;el.classList.toggle('on',!m.hidden);return}
   if(key==='clearPhoto'&&g.photo){
     Object.assign(g.photo,{exposure:100,fov:g.photo.hold.camera[6]||65,aperture:0,focus:7,roll:0,fx:0})
     this.syncPhoto(g.photo);return
   }
   if(key)g.action(key,n)
 }
 change(e){
   const el=e.target
   const {photo,pref}=el.dataset,g=this.g
   if(el.id==='seek')g.seek(el.value,true)
   else if(photo&&g.photo){g.photo[photo]=Number(el.value);this.syncPhoto(g.photo)}
   else if(pref){
      const value=el.type==='checkbox'?el.checked!==el.hasAttribute('data-invert'):+el.value
      if(el.type==='range')el.nextElementSibling.textContent=value+'%'
      g.sound.start()
      g.setPref(pref,value)
   }
 }
 icons(){
   const g=this.g
   for(const [key,glyph,label] of [['sound',g.prefs.mute?'mute':'sound',g.prefs.mute?'开启声音':'静音'],['full',document.fullscreenElement?'shrink':'full',document.fullscreenElement?'退出全屏':'全屏']]){
     for(const el of all('button[data-do="'+key+'"]')){
       el.innerHTML=icon(glyph)
       el.ariaLabel=label;el.dataset.hint=label+' · '+(key==='sound'?'K':'F')
     }
   }
   show($('reticle'),g.prefs.reticle)
 }
 open(kind,selection){this.menus.open(kind,selection)}
 close(){this.menus.close()}
 panelTick(ts){this.menus.tick(ts)}
 mode(){
   const g=this.g
   document.body.dataset.mode=g.mode
   this.updateHUD()
   if(g.mode==='home')updateText($('start').firstElementChild,g.record.last?'继续探索':'自由探索')
   if(g.mode==='photo'){
      const hide=innerWidth<850||innerHeight<540
      document.querySelector('.photo-mode .camera-menu').hidden=hide
      document.querySelector('[data-do="adjust"]').classList.toggle('on',!hide)
      this.syncPhoto(g.photo)
   }
   if(g.guided){
      updateText($('film-title'),g.mode==='tour'?'沉浸巡游':'鲸群伴游')
      const tMax=g.mode==='tour'?60:32
      $('seek').max=tMax
      $('duration').textContent=clock(tMax)
      show($('ticks'),g.mode==='tour')
      this.tourButtons()
   }
   this.icons()
 }
 tourButtons(){
   const el=$('hold')
   el.innerHTML=icon(this.g.tourPaused?'play':'pause')
   el.ariaLabel=this.g.tourPaused?'继续巡游':'暂停巡游'
 }
 updateHUD(){
   document.body.classList.toggle('clean',!this.g.hud)
   if(!this.g.hud)this.clearNotes()
 }
 hideIn(el,seconds){
   clearTimeout(this.timeouts.get(el))
   animate(el)
   if(seconds>0)this.timeouts.set(el,setTimeout(()=>el.classList.remove('appear'),seconds*1000))
 }
 clearNotes(){
   for(const [el,id] of this.timeouts){clearTimeout(id);el.classList.remove('appear')}
   this.timeouts.clear()
 }
 notice(str,seconds=3.2){
   this.info.textContent=str;this.hideIn(this.info,seconds)
 }
 note(str){
   this.toast.textContent=str;this.hideIn(this.toast,2.65)
 }
 teach(){
   this.hideIn($('tutorial'),7.7)
 }
 enterWater(){animate($('transition'),'dive')}
 flash(){animate($('shutter'),'flash')}
 discovered(names){
   this.toast.innerHTML=icon('atlas',19)+'<span>新记录　'+names.slice(0,3).join(' · ')+(names.length>3?' 等 '+names.length+' 种':'')+'</span>'
   this.hideIn(this.toast,3.2)
 }
 collect(index){
   const e=echoes[index]
   this.chapter.innerHTML=`<small>${icon('note',18)}　回声　${this.g.record.notes.length} / 7</small><strong>${e.name}</strong><span>${e.line}</span>`
   this.hideIn(this.chapter,3.67)
 }
 discoverRegion(z){
   const area=regions[z]
   this.chapter.innerHTML=`<small>${area.en}</small><strong>${area.name}</strong>`
   this.hideIn(this.chapter,2.9)
 }
 zone(z){
   updateText($('where'),regions[z]?.name||'远海')
 }
 resize(){
   const el=this.heading.canvas
   const scale=Math.max(1,Math.min(innerWidth/1980,innerHeight/1110,2.5))
   document.documentElement.style.setProperty('--ui-scale',scale.toFixed(4))
   // Track and compass coordinates belong to the scaled HUD, not the GL buffer.
   const w=this.width=this.root.clientWidth||innerWidth,h=this.height=this.root.clientHeight||innerHeight
   const ratio=Math.min((devicePixelRatio||1)*innerWidth/w,2)
   this.ratio=ratio
   this.cw=clamp(w*.25,166,348)
   el.width=this.cw*ratio;el.height=34*ratio
   this.lastYaw=-5000
 }
 bearing(yaw){
   if(abs(yaw-this.lastYaw)<.058)return
   this.lastYaw=yaw
   const ctx=this.heading,w=this.cw,scale=w/100
   ctx.setTransform(this.ratio,0,0,this.ratio,0,0)
   ctx.clearRect(0,0,w,34)
   ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='12px Pelagia, Georgia, serif'
   const base=Math.round(yaw/5)
   for(let i=base-11;i<=base+11;i++){
     const x=w/2+(i*5-yaw)*scale
     const a=Math.round(x)+.5
     ctx.globalAlpha=(1.-Math.pow(clamp(abs(2*x/w-1),0,1),2))*(i%9===0?.98:i%3===0?.86:.54)
     ctx.fillRect(a,i%9===0?16:i%3===0?19:22,1,i%9===0?11:i%3===0?8:5)
     if(i%9===0)ctx.fillText(['N','NE','E','SE','S','SW','W','NW'][(i/9%8+8)%8],a,8)
   }
 }
 track(){
   const g=this.g,wp=g.waypoint,el=this.arrow
   if(!wp){show(el,false);return}
   const eye=g.o.cam.position
   const [x,y,z]=wp.pos
   const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
   const pos=g.pilot.pos,d=Math.hypot(x-pos.x,y-pos.y,z-pos.z)
   if(d<2.1){show(el,false);return}
   const w=this.width,h=this.height
   const p=this.projected.set(x,y,z).applyMatrix4(g.o.cam.matrixWorldInverse)
   const bearing=atan2(p.x,-p.z)
   const marginY=Math.min(125,h*.275)
   const maxX=w*.5-Math.min(82,w*.198)
   const maxY=h*.5-marginY
   let X,Y
   if(p.z>-.05){X=Math.sign(bearing||1)*maxX*3;Y=-p.y/max(.1,p.length())*maxY*2}
   else{p.applyMatrix4(g.o.cam.projectionMatrix);X=w*.5*p.x;Y=-h*.5*p.y}
   const k=max(abs(X)/maxX,abs(Y)/maxY)
   const off=k>1
   if(off){X/=k;Y/=k}
   const close=d<=6.25&&wp.note!=null&&!g.o.lastAir
   el.style.transform='translate3d('+Math.round(w/2+X)+'px,'+Math.round(h/2+Y)+'px,0)'
   el.classList.toggle('off',off)
   if(off)el.style.setProperty('--angle',(atan2(Y,X)+Math.PI/2)+'rad')
   el.classList.toggle('near',close)
   el.classList.toggle('custom',!wp.auto)
   updateText(this.label,close?'发出声呐':wp.name+'　'+Math.round(d)+' m')
   show(el,true)
 }
 tick(){
   const g=this.g
   if(!g.hud)return
   if(g.guided){
      updateText($('elapsed'),clock(g.t))
      const seek=$('seek')
      if(!g.scrubbing)seek.value=g.t
      seek.style.setProperty('--progress',Math.min(100,100*g.t/seek.max)+'%')
      return
   }
   if(!g.free)return
   this.zone(g.o.lastAir?(g.zone===11?11:5):g.zone===5?-1:g.zone)
   updateText($('depth'),Math.max(0,-g.pose[1]).toFixed(1)+' m')
   updateText($('notes'),g.record.notes.length+' / 7')
   const near=g.near>=0
   updateText($('listen'),g.o.lastAir?(g.dolphins.active?'海豚伴游':'呼唤海豚'):near?'收集回声':'声呐')
   $('listen').parentElement.classList.toggle('near',near)
   $('listen').parentElement.classList.toggle('cool',g.o.lastAir?g.dolphins.active:g.now-g.pulseAt<1.55&&!near)
   updateText($('run').querySelector('span'),g.auto?'停止前游':'自动前游')
   $('run').classList.toggle('on',g.auto)
   show($('unpin'),!!g.target)
   this.bearing(g.pose[3])
   this.track()
 }
 syncPhoto(p){
   for(const el of all('[data-photo]')){
      const value=p[el.dataset.photo]
      el.value=Math.round(value*10)/10
      el.nextElementSibling.textContent=el.value+el.dataset.unit
   }
   for(const el of all('[data-fx]'))el.setAttribute('aria-pressed',Number(el.dataset.fx)===p.fx)
 }
}
