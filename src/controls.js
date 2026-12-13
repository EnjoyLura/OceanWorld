import {clamp,abs,hypot} from './math.js'

const MOTION=new Set(['KeyW','KeyA','KeyS','KeyD','Space','KeyC','KeyQ','ControlLeft','ControlRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])
const ACTIONS={Escape:'back',KeyE:'ping',KeyM:'map',KeyJ:'atlas',KeyP:'photo',KeyF:'full',KeyH:'hide',KeyR:'auto',KeyV:'head',KeyK:'sound',KeyT:'tour',KeyL:'lock',KeyX:'waypoint',KeyB:'tourHold'}
const dead=n=>abs(n)<.16?0:(n-Math.sign(n)*.16)/.84
export class Input{
 constructor(game){
   this.game=game
   this.down=new Set()
   this.pointers=new Map()
   this.stick={x:0,y:0}
   this.previousButtons=[]
   this.surface=game.o.canvas
   const ui=game.ui
   const press=(ev,release=false)=>{
     if(ev.ctrlKey||ev.metaKey||ev.altKey){
       if(!['ControlLeft','ControlRight'].includes(ev.code))return
     }
     const id=ev.code
     if(ev.target.matches?.('input,select,textarea')&&!['Escape','KeyH','KeyP'].includes(id))return
     if((id==='Space'||id==='Enter')&&ev.target?.tagName==='BUTTON'&&document.activeElement===ev.target){
       if(game.panel||game.mode==='home')return
       ev.target.blur()
     }
     if(MOTION.has(id)||ACTIONS[id]||id==='Enter'||id==='Space'||id==='Tab'&&!game.panel&&game.mode!=='home')ev.preventDefault()
     if(release){this.down.delete(id);return}
     if(ev.repeat)return
     if(game.mode==='home'&&!game.panel&&(id==='Enter'||id==='Space')){game.action('play');return}
     if(game.mode==='photo'&&(id==='Enter'||id==='KeyE')){game.action('capture');return}
     if(game.panel&&id!=='Escape'&&id!=='KeyF'&&id!=='KeyM'&&id!=='KeyJ'&&id!=='KeyK')return
     if(MOTION.has(id)&&game.mode!=='home'){
       if(game.guided)game.takeOver()
       if(id==='KeyS'||id==='KeyW')game.auto=false
       game.touch()
     }
     this.down.add(id)
     if(ACTIONS[id])game.action(ACTIONS[id])
     if(id==='Tab'&&!game.panel&&game.mode!=='home')game.action('atlas')
     if(id==='Enter'&&game.guided)game.takeOver()
   }
   addEventListener('keydown',ev=>press(ev))
   addEventListener('keyup',ev=>{this.down.delete(ev.code)})
   addEventListener('blur',()=>this.clear())
   document.addEventListener('pointerlockchange',()=>{
      document.body.classList.toggle('locked',document.pointerLockElement===this.surface)
      this.pointers.clear();this.hover=null
      if(!document.pointerLockElement)game.touch()
   })
   // The browser can rebase clientX/Y after changing windows, UI or pointer lock.
   // Use relative mouse movement while locked, and track positions over the actual
   // viewport otherwise. Never apply pointer-move and mouse-move for one event.
   this.surface.addEventListener('pointerleave',e=>{
     if(e.pointerType==='mouse')this.hover=null
   })
   document.addEventListener('mousemove',e=>{
     if(document.pointerLockElement===this.surface&&!e.altKey)this.look(e.movementX,e.movementY)
   })
   this.surface.addEventListener('contextmenu',e=>e.preventDefault())
   this.surface.addEventListener('dblclick',e=>{
     // dblclick is a MouseEvent in several browsers and may omit pointerType.
     if(this.lastPointer==='mouse'&&!e.sourceCapabilities?.firesTouchEvents&&game.mode!=='home'&&!game.panel&&!game.guided)this.lock()
   })
   this.surface.addEventListener('wheel',e=>{
      if(game.mode==='photo'){
        e.preventDefault()
        game.photo.fov=clamp(game.photo.fov+Math.sign(e.deltaY)*3,23,94)
        ui.syncPhoto(game.photo)
        game.touch()
      }
   },{passive:false})
   document.addEventListener('pointerdown',e=>{
     this.lastPointer=e.pointerType
     if(!e.isPrimary&&e.pointerType==='mouse')return
     if(e.pointerType==='touch')document.body.classList.add('touch')
     if(game.panel||game.mode==='home')return
     if(e.target!==this.surface&&!e.target.closest('[data-hold]')&&!e.target.closest('#stick'))return
     if(e.button===2){game.action('ping');return}
     game.touch()
     const hold=e.target.closest('[data-hold]')?.dataset.hold
     const stick=e.target.closest('#stick')
     let kind=hold?'hold':stick?'stick':'look'
     if(game.guided&&kind!=='look')game.takeOver()
     if(kind==='look'&&e.pointerType==='mouse'){
        this.hover={x:e.clientX,y:e.clientY}
        return
     }
     if(kind==='hold')this.down.add(hold)
     if(kind==='look'&&game.guided&&e.pointerType==='touch')game.touch()
     if(kind==='stick')game.auto=false
     const pad=stick?.getBoundingClientRect()
     this.pointers.set(e.pointerId,{kind,hold,x:pad?pad.x+pad.width/2:e.clientX,y:pad?pad.y+pad.height/2:e.clientY})
     e.target.setPointerCapture?.(e.pointerId)
     if(kind==='stick')this.handle(e)
     e.preventDefault()
   },{passive:false})
   addEventListener('pointermove',e=>{
     if(game.panel||game.mode==='home')return
     if(e.pointerType==='mouse'&&!this.pointers.has(e.pointerId)){
       if(document.pointerLockElement)return
       if(game.guided)game.touch()
       if(e.target!==this.surface||game.scrubbing||e.altKey||e.metaKey||e.buttons>1){
         this.hover=null
         return
       }
       const prev=this.hover
       const dx=prev?e.clientX-prev.x:e.movementX,dy=prev?e.clientY-prev.y:e.movementY
       this.hover={x:e.clientX,y:e.clientY}
       if(prev||hypot(dx,dy)<160)this.look(dx,dy)
       return
     }
     this.handle(e)
   })
   for(const key of ['pointerup','pointercancel','lostpointercapture'])addEventListener(key,e=>{
     const a=this.pointers.get(e.pointerId)
     if(!a)return
     this.pointers.delete(e.pointerId)
     if(a.kind==='stick')this.axis(0,0)
     if(a.hold)this.down.delete(a.hold)
   })
 }
 handle(e){
   const a=this.pointers.get(e.pointerId)
   if(!a||a.kind==='hold')return
   const dx=e.clientX-a.x,dy=e.clientY-a.y
   if(a.kind==='stick'){this.axis(dx,dy);return}
   a.x=e.clientX;a.y=e.clientY
   this.look(dx,dy,true)
 }
 look(dx,dy,touch=false){
   if(!Number.isFinite(dx+dy)||(!dx&&!dy))return
   const {look,invert}=this.game.prefs
   const k=look/100*(touch?.00545:.00355)
   this.game.turn(dx*k,-dy*k*(invert?-1:1))
 }
 axis(x,y){
    const n=Math.max(1,hypot(x,y)/39)
    this.stick.x=x/n/39;this.stick.y=y/n/39
    const pad=document.getElementById('knob')
    if(pad)pad.style.transform='translate('+x/n+'px,'+y/n+'px)'
 }
 clear(){
   this.down.clear();this.axis(0,0);this.pointers.clear();this.hover=null
 }
 lock(){
   if(document.pointerLockElement){document.exitPointerLock?.();return}
   const fallback=()=>this.game.ui.note('可直接移动鼠标转向')
   if(!this.surface.requestPointerLock){fallback();return}
   try{this.surface.requestPointerLock()?.catch(fallback)}catch{fallback()}
 }
 read(){
   const g=this.game
   let pad
   try{pad=navigator.getGamepads?.()?.find?.(v=>v&&v.mapping==='standard')}catch{}
   const b=i=>pad?.buttons[i]?.pressed||false,d=k=>Number(this.down.has(k))
   if(pad){
     for(const [i,action] of [[0,g.mode==='home'?'play':'ping'],[1,'back'],[2,'photo'],[3,'map'],[8,'atlas'],[9,'back']]){
       if(b(i)&&!this.previousButtons[i])g.action(action)
       this.previousButtons[i]=b(i)
     }
   }
   const a=i=>dead(pad?.axes[i]||0)
   const forward=d('KeyW')-d('KeyS')-this.stick.y-a(1)
   const side=d('KeyD')-d('KeyA')+this.stick.x+a(0)
   const lift=d('Space')+Number(b(5))-Number(d('KeyC')||d('KeyQ')||d('ControlLeft')||d('ControlRight')||b(4))
   const pan=d('ArrowRight')-d('ArrowLeft')+a(2)
   const tilt=d('ArrowUp')-d('ArrowDown')-a(3)
   const fast=!!(d('ShiftLeft')||d('ShiftRight')||b(7))
   if(g.guided&&!g.panel&&(side||lift||forward||pan||tilt))g.takeOver()
   return {forward:g.auto?1:forward,side,lift,fast,pan,tilt}
 }
}
