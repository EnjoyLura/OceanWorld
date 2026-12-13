import {V3} from './light.js'
import {Input} from './controls.js'
import {Swimmer} from './swimmer.js'
import {Follow} from './follow.js'
import {Dolphins} from './breach.js'
import {Exposure} from './resolve.js'
import {loadProgress, saveProgress, sanitize} from './progress.js'
import {Soundscape} from './audio.js'
import {UI} from './ui.js'
import {EchoLights,echoes,nearestEcho,echoIndex} from './echoes.js'
import {regions,cruise,podCruise,homePose,zoneAt,routeTimes} from './route.js'
import {species} from './animals.js'
import {abs,mix,min,max,clamp,smooth,sin,cos,sq,ang,DEG,damp} from './math.js'

export class Session{
 constructor(o,save=loadProgress()){
   this.o=o;this.record=save;this.prefs=save.prefs
   this.lights=new EchoLights(o)
   this.lights.collected=new Set(save.notes)
   o.parts.push(this.lights)
   this.sound=new Soundscape(this.prefs)
   this.dolphins=o.fauna.visitors=new Dolphins(o,this.sound)
   this.mode='home';this.panel=null;this.auto=false;this.now=0;this.t=0;this.cut=true;this.pulseAt=-100
   this.history=[];this.scrubbing=false;this.zone=-1;this.target=null;this.hud=true;this.tourPaused=false
   this.wanderX=0;this.wanderY=0;this.idle=0;this.travelled=0;this.bufferSave=0
   this.lastSaveOK=true;this.active=true;this.pending=null
   this.frameDur=[];this.frameMark=0;this.fps=0;this.nextFrame=0
   this.pilot=new Swimmer(o.reef.solids)
   this.follow=new Follow(o)
   this.pilot.place(cruise(0))
   this.pose=homePose(0)
   this.ui=new UI(this)
   this.input=new Input(this)
   this.quality()
   this.sound.prime()
   this.ui.mode()
   this.apply()
   this.paint(0)
   addEventListener('resize',()=>this.resize())
   addEventListener('pagehide',()=>this.save())
   document.addEventListener('visibilitychange',()=>{
      this.lastTime=null
      this.active=!document.hidden;this.input.clear()
      if(!this.active)this.save()
      this.sound.visible(!this.active)
   })
   o.canvas.addEventListener('webglcontextlost',e=>{
     e.preventDefault();this.save();this.active=false
     this.ui.notice('图形设备已暂停，正在恢复画面…',0)
   })
   o.canvas.addEventListener('webglcontextrestored',()=>{this.save();location.reload()})
 }
 get guided(){return this.mode==='tour'||this.mode==='pod'}
 get currentZone(){
   if(this.free&&this.zone>=0)return this.zone
   if(this.mode==='pod')return 8
   const zone=zoneAt(this.o.cam.position)
   if(zone>=0)return zone
   if(this.guided)return Math.max(0,routeTimes.filter(t=>this.t>=t).length-1)
   return 0
 }
 get free(){return this.mode==='free'}
 get waypoint(){
   const p=this.pilot.pos
   const waypoint=this.target
   if(waypoint){
     if(waypoint.note!=null&&this.record.notes.includes(waypoint.note)){this.target=null}
     else return waypoint
   }
   if(this.prefs.quiet)return null
   const [idx,d]=nearestEcho(p,this.record)
   if(idx<0)return null
   const e=echoes[idx]
   return {pos:e.pos,name:e.name,note:idx,region:e.region,auto:true}
 }
 get near(){
   const [i,d]=nearestEcho(this.pilot.pos,this.record)
   return i>=0&&d<6.25?i:-1
 }
 quality(){
   const o=this.o,k=this.prefs.quality
   const mobile=matchMedia('(pointer:coarse)').matches
   o.quality=k==='auto'?o.strong?2:mobile||o.software?0:1:{low:0,mid:1,high:2}[k]
   o.scale=k==='auto'&&o.software?.61:1
   o.aa=k==='high'||k==='auto'&&o.strong
   this.resize()
   this.frameDur=[];this.warm=1.6
 }
 resize(){
   this.o.setSize(innerWidth,innerHeight)
   this.ui?.resize()
   this.dirty=true
 }
 apply(){
   this.sound.apply()
   this.o.g.uGlow.value=0
   this.ui.icons()
 }
 setPref(k,value){
   this.prefs[k]=value
   if(k==='quality')this.quality()
   this.apply()
   this.dirty=true
   this.save()
 }
 save(){
    if(this.free&&!this.pending)this.record.last=this.pilot.state()
    const ok=saveProgress(this.record)
    if(!ok&&this.lastSaveOK)this.ui.notice('此浏览器未开放本地存储，本次进度仅在当前页面保留。',5)
    this.lastSaveOK=ok
 }
 touch(){
   this.idle=0
   document.body.classList.remove('idle')
 }
 turn(dx,dy){
    if(this.panel||this.mode==='home')return
    if(this.guided){this.wanderX=clamp(this.wanderX+dx,-2.95,2.95);this.wanderY=clamp(this.wanderY+dy,-1.34,1.34)}
    else this.pilot.look(dx,dy)
    this.touch()
 }
 modeTo(mode){
   document.exitPointerLock?.()
   this.dolphins.stop()
   this.mode=mode;this.auto=false;this.hud=true;this.tourPaused=false
   this.wanderX=0;this.wanderY=0;this.pending=null
   this.input.clear();this.panel=null;this.history.length=0;this.zone=-1
   this.scrubbing=false;this.pendingFinal=null;this.nearEdge=false
   this.ui.close();this.ui.mode();this.ui.clearNotes()
   this.touch();this.dirty=true
 }
 travel(where){
    const pose=typeof where==='number'?regions[where].to:where
    this.modeTo('free')
    this.pilot.place(pose)
    this.pose=this.pilot.pose(this.prefs)
    this.o.g.uPulse.value.w=-101
    this.pulseAt=-100
    this.cut=true;this.target=null;this.playTime=0
    this.ui.enterWater()
    this.paint(0)
    this.discover()
    this.save()
 }
 start(to){
    this.sound.start()
    if(to==='tour'||to==='pod'){
       this.save()
       this.modeTo(to)
       this.target=null
       this.t=0;this.now=0;this.cut=true;this.pulseAt=-100
       this.pose=to==='tour'?cruise(0):podCruise(0)
       this.sound.seek(to==='tour'?0:38)
       if(to==='pod'){this.sound.event('complete');this.sound.event('whale');this.record.complete=true;this.save()}
       this.ui.enterWater()
       this.paint(0)
    }else {
       const fresh=!this.record.last
       this.travel(to==='new'||fresh?0:this.record.last)
       this.ui.teach()
    }
 }
 takeOver(){
    if(!this.guided)return
    const v=this.pose.slice()
    this.modeTo('free')
    this.pilot.place(v)
    this.playTime=0
    this.cut=false
    this.discover()
    this.save()
    this.ui.note('已进入自由探索')
    this.ui.teach()
 }
 toHome(){
    if(this.mode==='photo')this.endPhoto()
    this.save();this.modeTo('home')
    this.t=0;this.now=0;this.pulseAt=-100;this.cut=true;this.pose=homePose(0)
    this.ui.enterWater();this.paint(0)
 }
 open(kind,selection){
   if(this.mode==='photo')this.endPhoto()
   this.input.clear();document.exitPointerLock?.()
   const tab=k=>['atlas','map','song'].includes(k)
   if(this.panel&&kind!==this.panel.kind&&!(tab(kind)&&tab(this.panel.kind))){
     const idx=this.history.findIndex(p=>p.kind===kind)
     if(idx<0)this.history.push(this.panel)
     else this.history.length=idx
   }
   if(kind==='song')this.pendingFinal=null
   this.scrubbing=false
   this.panel={kind,selection}
   this.touch()
   this.ui.open(kind,selection)
   this.save()
 }
 close(all=false){
   if(!this.panel)return
   if(!all&&this.history.length){
      this.panel=this.history.pop()
      this.ui.open(this.panel.kind,this.panel.selection)
      this.touch()
      return
   }
   this.panel=null;this.history.length=0
   if(this.guided&&!this.tourPaused)this.syncMusic()
   this.ui.close()
   this.touch()
   this.input.clear()
   this.lastTime=null
 }
 selectTarget(region,note=null){
   if(!this.free){
     if(this.guided)this.takeOver()
     else this.travel(this.record.last||0)
   }
   const e=note!==null?echoes[note]:null
   const area=regions[region]
   const active=e&&!this.record.notes.includes(note)
   this.target={region,note:active?note:null,pos:active?e.pos:area.to.slice(0,3),name:active?e.name:area.name}
   this.close(true)
   this.ui.note('已标记　'+this.target.name)
 }
 clearSave(){
   const prefs=this.prefs
   this.record=sanitize({prefs})
   this.prefs=this.record.prefs;this.sound.prefs=this.prefs
   this.lights.collected.clear();this.target=null
   this.modeTo('home')
   this.t=this.now=0;this.pulseAt=-100;this.cut=true;this.pose=homePose(0)
   this.save();this.ui.note('新旅程已准备好')
 }
 syncMusic(){this.sound.seek(this.t+(this.mode==='pod'?38:0))}
 sampleTour(){
   this.pose=this.mode==='tour'?cruise(this.t):podCruise(this.t)
   this.pose[3]+=this.wanderX/DEG;this.pose[4]=clamp(this.pose[4]+this.wanderY/DEG,-88,88)
   if(!this.prefs.tilt)this.pose[5]=0
 }
 seek(value,scrub=false){
   if(!this.guided)return
   this.t=this.now=clamp(Number(value),0,this.mode==='tour'?60:32)
   this.wanderX=this.wanderY=0;this.cut=true
   this.scrubbing=scrub
   this.sampleTour()
   if(!scrub&&!this.tourPaused)this.syncMusic()
   this.touch()
 }
 finishSeek(){
   if(!this.scrubbing)return
   this.scrubbing=false
   if(this.guided&&!this.tourPaused)this.syncMusic()
   this.touch()
 }
 action(key,param){
   if(key==='full'){
     if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
     else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>this.ui.note('当前浏览器限制了全屏模式'))
     else this.ui.note('可使用浏览器的全屏功能')
     this.ui.icons()
     return
   }
   if(key==='back'){
      if(this.panel){this.close();return}
      if(!this.hud){this.hud=true;this.ui.updateHUD();return}
      if(this.mode==='photo'){this.endPhoto();return}
      if(this.mode==='home'){this.open('settings');return}
      this.open('pause');return
   }
   if(key==='sound'){
     this.sound.start();this.setPref('mute',!this.prefs.mute)
     if(this.panel?.kind==='settings')this.ui.open('settings')
     return
   }
   if(['play','new','tour','pod'].includes(key)){
     if(key==='pod'&&this.record.notes.length!==echoes.length)return
     if(key==='tour'&&this.mode==='tour'&&!this.panel){this.takeOver();return}
     if(this.mode==='photo')this.endPhoto()
     this.start(key);return
   }
   if(key==='home'){this.toHome();return}
   if(key==='resume'){this.close(true);return}
   if(key==='take'){this.close(true);this.takeOver();return}
   if(key==='jump'){
     if(!this.guided||this.panel&&this.mode==='pod')this.start('tour')
     this.close(true);this.seek(param);return
   }
   if(key==='tourHold'&&this.guided){
     this.tourPaused=!this.tourPaused
     if(!this.tourPaused)this.syncMusic()
     this.ui.tourButtons();this.touch();return
   }
   if(key==='travel'){
     if(this.mode==='photo')this.endPhoto()
     this.sound.start();this.travel(+param)
     return
   }
   if(key==='pin'){
     const idx=echoIndex(+param)
     this.selectTarget(+param,idx===-1?null:idx);return
   }
   if(key==='resetConfirm'){this.clearSave();return}
   if(key==='head'){
     if(this.free){
       if(this.prefs.follow){this.prefs.follow=false;this.prefs.head=false}
       else if(!this.prefs.head)this.prefs.head=true
       else this.prefs.follow=true
       this.ui.note(this.prefs.follow?'跟随视角':this.prefs.head?'第一视角':'纯净视角')
       this.dirty=true;this.apply();this.save()
       if(this.panel?.kind==='pause')this.close(true)
     }else if(this.guided||this.mode==='home')this.setPref('head',!this.prefs.head)
     return
   }
   if(['map','atlas','song','settings','help','pause','reset','credits'].includes(key)){
     if(this.panel?.kind===key&&param==null)this.close()
     else this.open(key,param)
     return
   }
   if(this.panel||this.mode==='home')return
   if(key==='hide'){
     this.hud=!this.hud
     this.ui.updateHUD()
     this.touch();return
   }
   if(key==='photo'){if(this.mode==='photo')this.endPhoto();else this.beginPhoto();return}
   if(key==='capture'&&this.mode==='photo'){this.capture();return}
   if(key==='lock'&&!this.guided){this.input.lock();return}
   if(key==='waypoint'){
      if(this.target){this.target=null;this.ui.note('航标已取消')}
      else {this.setPref('quiet',!this.prefs.quiet);this.ui.note(this.prefs.quiet?'回声指引已隐藏':'回声指引已开启')}
      return
   }
   if(key==='auto'){
     if(this.guided)this.takeOver()
     this.auto=!this.auto;this.ui.note(this.auto?'自动前游已开启':'已停止自动前游')
     return
   }
   if(key==='ping'){
     if(this.guided)this.takeOver()
     if(this.free)this.ping()
   }
 }
 ping(){
   if(this.o.lastAir){
      if(this.dolphins.active){this.ui.note('海豚还在附近');return}
      if(this.dolphins.call(this.pilot,this.now))this.ui.note('前方传来海豚的回应')
      else this.ui.note('请面向开阔海面呼唤海豚')
      return
   }
   const n=this.near
   if(this.now-this.pulseAt<1.55&&n===-1){this.ui.note('等待回声返回…');return}
   this.pulseAt=this.now;this.o.g.uPulse.value.set(...this.pilot.pos.toArray(),0)
   this.sound.event('ping')
   const entries=new Map()
   for(const e of this.o.fauna.seen){
     if(e.d<Math.max(15.5,e.size*2.3)&&(!entries.has(e.id)||e.d<entries.get(e.id).d))entries.set(e.id,e)
   }
   const fresh=[]
   for(const [id,e] of entries){
      if(!this.record.log.includes(id)){
       fresh.push(species[id].title);this.record.log.push(id)
      }
      this.o.fauna.highlights[id]=.86
   }
   if(n!==-1)this.collect(n)
   if(fresh.length){
      this.sound.event('found')
      this.ui.discovered(fresh)
      this.save()
   }else if(n===-1){
      const [i,d]=nearestEcho(this.pilot.pos,this.record)
      const info=i>=0&&d<65?'最近的回声　'+Math.round(d)+' m':entries.size?'已记录附近的生物':'靠近生物后再次聆听'
      this.ui.note(info)
   }
 }
 collect(i){
   if(i<0||this.record.notes.includes(i))return
   this.record.notes.push(i)
   this.lights.collected.add(i)
   this.lights.animate(i)
   this.sound.event('note',i)
   this.save();this.ui.collect(i)
   if(this.record.notes.length===echoes.length)this.pendingFinal=3.66
 }
 discover(){
   const z=zoneAt(this.pilot.pos)
   if(z!==this.zone){
     this.zone=z
     if(z>=0&&!this.record.visited.includes(z)){
       this.record.visited.push(z)
       if(this.record.visited.length>1)this.ui.discoverRegion(z)
       this.save()
     }
     this.ui.zone(z)
   }else if(z===-1)this.ui.zone(-1)
 }
 beginPhoto(){
    document.exitPointerLock?.()
    this.input.clear();this.auto=false
    const hold={mode:this.mode,pose:this.pose.slice(),hud:this.hud,camera:this.cameraPose.slice(),pilot:this.pilot,follow:this.follow.calf.visible}
    this.photo={hold,fov:hold.camera[6]||65,exposure:100,aperture:0,focus:7,fx:0,roll:hold.camera[5]||0}
    this.pilot=new Swimmer(this.o.reef.solids)
    this.pilot.place(hold.camera,.36)
    this.pose=hold.camera.slice()
    this.mode='photo';this.hud=true
    this.ui.mode();this.ui.clearNotes();this.touch()
    this.o.g.uPulse.value.w=-100
    this.paint(0)
 }
 endPhoto(){
    document.exitPointerLock?.()
    const hold=this.photo.hold
    this.mode=hold.mode;this.hud=hold.hud
    this.pilot=hold.pilot;this.pose=hold.pose
    this.o.g.uExposure.value=1
    const params=this.o.post.params
    params.uAperture.value=0;params.uPhotoFX.value=0
    this.input.clear();this.ui.mode();this.touch()
    // The original chase pose and wake still exist. A hard cut would
    // reset their history and rotate a resting animal to the camera yaw.
    this.cut=!hold.follow;this.photo=null;this.paint(0)
    if(this.guided&&!this.tourPaused)this.syncMusic()
 }
 async capture(){
   if(this.shooting||this.mode!=='photo')return
   this.shooting=true
   const o=this.o
   const original={q:o.quality,aa:o.aa}
   try{
    const w=innerWidth,h=innerHeight
    const touch=matchMedia('(pointer:coarse)').matches
    const width=Math.min(touch?2160:3840,o.maxTextureSize)
    o.quality=2;o.aa=false
    o.setSize(w,h,width/Math.max(w,h))
    if(!touch&&o.strong&&o.hdr){
      const exposure=new Exposure(o,4)
      try{exposure.frame(()=>this.paint(0))}
      finally{exposure.dispose()}
    }else this.paint(0)
    const pending=new Promise((ok,fail)=>o.canvas.toBlob(blob=>blob?ok(blob):fail(Error()),'image/png'))
    this.sound.event('photo');this.ui.flash()
    const blob=await pending
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.download='鲸途_'+(regions[zoneAt(o.cam.position)]?.name||'远海')+'_'+Date.now()+'.png'
    link.href=url;document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
    this.ui.note('照片已导出　'+width+' px')
   }catch(e){this.ui.note('照片导出失败，请检查浏览器下载权限')}
   finally{
     o.quality=original.q;o.aa=original.aa
     this.resize();this.paint(0);this.shooting=false
   }
 }
 frame(ts){
   const dt=clamp((ts-(this.lastTime??ts))/1000,0,.12)
   this.lastTime=ts
   if(!this.active||this.shooting)return
   const input=this.input.read()
   this.sound.update(dt,this)
   this.idle+=dt
   if(this.panel){
     if(this.dirty){this.paint(0);this.dirty=false}
     this.ui.panelTick(ts);return
   }
   this.idle>2.5&&!this.tourPaused&&document.body.classList.add('idle')
   this.adaptive(dt)
   if(!this.tourPaused&&!this.scrubbing&&this.mode!=='photo'){
      this.now+=dt
      this.t+=dt
   }
   if(this.mode==='home'){
     this.pose=homePose(this.t)
   }else if(this.guided){
     if(this.idle>1.29){
       this.wanderX=damp(this.wanderX,0,2.3,dt)
       this.wanderY=damp(this.wanderY,0,2.3,dt)
     }
     this.sampleTour()
     if(!this.scrubbing&&!this.tourPaused&&this.t>=(this.mode==='tour'?60:32)){
       const pod=this.mode==='pod'
       this.takeOver()
       if(pod)this.ui.notice('七段鲸歌已汇成完整旋律，随时可从「鲸歌」重温。',6)
       else this.ui.note(document.body.classList.contains('touch')?'巡游结束　向下游动或打开海图':'巡游结束　按 C 下潜，或按 M 打开海图')
     }
   }else if(this.mode==='photo'){
     this.pilot.step(input,dt,this.now,this.prefs,true)
     this.pose=this.pilot.pose(this.prefs,true)
     this.pose[5]=this.photo.roll;this.pose[6]=this.photo.fov
     const p=this.o.post.params
     this.o.g.uExposure.value=this.photo.exposure/100
     p.uAperture.value=this.photo.aperture/100;p.uFocus.value=this.photo.focus;p.uPhotoFX.value=this.photo.fx
   }else{
     this.playTime=(this.playTime||0)+dt
     this.record.distance+=this.pilot.step(input,dt,this.now,this.prefs)
     this.record.seconds+=dt
     this.pose=this.pilot.pose(this.prefs)
     this.discover()
     this.bufferSave+=dt
     if(this.bufferSave>3){this.bufferSave=0;this.save()}
     if(this.pilot.edge&&!this.nearEdge)this.ui.notice('已到远海边缘，请转向或打开海图返回。',4)
     this.nearEdge=this.pilot.edge
     const [index,d]=nearestEcho(this.pilot.pos,this.record)
     if(index>=0&&d<2.63)this.collect(index)
     if(this.target&&this.target.note===null){
       const [x,y,z]=this.target.pos,p=this.pilot.pos
       if(Math.hypot(x-p.x,y-p.y,z-p.z)<5){this.target=null;this.ui.note('已抵达航标')}
     }
     if(this.pendingFinal!=null&&(this.pendingFinal-=dt)<=0){
        this.pendingFinal=null
        if(this.record.notes.length===echoes.length)this.open('song')
     }
   }
   this.paint(dt)
   this.ui.tick()
 }
 paint(dt){
   const o=this.o
   const following=this.free&&this.prefs.follow
   o.rider.enabled=this.prefs.head&&(this.mode==='tour'||this.free&&!following)
   o.listener=following?this.pilot.pos:null
   if(!following&&this.mode!=='photo')this.follow.disable()
   if(this.mode==='photo')this.follow.calf.visible=this.photo.hold.follow&&this.pilot.pos.distanceTo(this.follow.pivot)>.68
   this.cameraPose=following?this.follow.view(this,dt):this.pose
   this.lights.active=this.free&&this.hud
   o.g.uSwim.value=this.free?this.pilot.surge:0
   const elapsed=this.now-this.pulseAt
   o.g.uPulse.value.w=elapsed>=0&&elapsed<2.38&&this.free?elapsed*17.2:-100
   for(const id of Object.keys(o.fauna.highlights))o.fauna.highlights[id]=this.free?(1.-smooth(.7,2.6,elapsed))*.43:0
   o.setView(this.cameraPose);o.render(this.now,dt,this.cut)
   this.cut=false
 }
 adaptive(dt){
   if(dt<=0||this.panel)return
   if(this.warm>0){this.warm-=dt;return}
   this.frameDur.push(dt)
   if(this.frameDur.length<55)return
   const sorted=this.frameDur.sort((a,b)=>a-b)
   this.fps=Math.round(1/sorted[27])
   this.frameDur.length=0
   if(this.prefs.quality!=='auto'||this.fps>36)return
   const o=this.o
   if(o.aa)o.aa=false
   else if(o.quality>0)o.quality--
   else if(o.scale>.58)o.scale=max(.56,o.scale*.81)
   else return
   this.resize();this.warm=.76
 }
}
