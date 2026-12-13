import {clamp,smooth} from './math.js'
const smoothParam=(p,value,ctx,time=.19)=>p.setTargetAtTime(value,ctx.currentTime,time)
export class Soundscape{
 constructor(prefs){
   this.prefs=prefs;this.buffers={};this.buses={};this.loops={}
   this.whaleAt=-100;this.gullAt=-40;this.air=false;this.elapsed=0;this.musicTime=0
   this.keys=['tide','whale','depth','surface','splash','gulls']
 }
 async prime(){
   const sources=window.PELAGIA.files
   this.sources={}
   await Promise.all(this.keys.map(async k=>{
     try{
       const r=await fetch(sources[k+'.mp3'])
       this.sources[k]=await r.arrayBuffer()
       if(this.ctx)await this.decode(k)
     }catch(e){console.warn('Audio unavailable',k)}
   }))
 }
 async decode(k){
   if(this.buffers[k]||!this.sources[k]||!this.ctx)return
   const data=this.sources[k]
   this.sources[k]=null
   try{
     this.buffers[k]=await this.ctx.decodeAudioData(data)
     if(k==='tide')this.loop(k,'music',this.musicTime)
     if(k==='surface'||k==='depth')this.loop(k,k)
   }catch(e){console.warn('Audio decoder',k,e.message)}
 }
 start(){
   if(!window.AudioContext&&!window.webkitAudioContext)return
   if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
   const a=this.ctx=new (window.AudioContext||window.webkitAudioContext)()
   const limiter=a.createDynamicsCompressor()
   limiter.threshold.value=-10;limiter.knee.value=14;limiter.ratio.value=4;limiter.attack.value=.006;limiter.release.value=.23
   limiter.connect(a.destination)
   for(const k of ['main','music','effects','depth','surface','calls']){
      const b=this.buses[k]=a.createGain()
      b.gain.value=0
      b.connect(k==='main'?limiter:k==='effects'||k==='music'?this.buses.main:this.buses.effects)
   }
   for(const k of this.keys)this.decode(k)
   this.apply()
   a.resume().catch(()=>{})
 }
 apply(){
   if(!this.ctx)return
   const a=this.ctx,s=this.prefs
   smoothParam(this.buses.main.gain,s.mute?0:s.volume/100,a,.08)
   smoothParam(this.buses.music.gain,s.music/100*.85,a)
   smoothParam(this.buses.effects.gain,s.env/100,a)
 }
 source(k,bus,vol,rate=1,loop=false,offset=0,delay=0){
   if(!this.ctx||!this.buffers[k])return
   const a=this.ctx,s=a.createBufferSource(),b=a.createGain()
   s.buffer=this.buffers[k]
   s.playbackRate.value=rate
   s.loop=loop
   b.gain.value=vol;s.connect(b);b.connect(this.buses[bus])
   s.start(a.currentTime+delay,offset%s.buffer.duration)
   return {s,b}
 }
 loop(k,bus,offset=0){
   this.stopLoop(k)
   this.loops[k]=this.source(k,bus,1,1,true,offset)
 }
 stopLoop(k){
   const obj=this.loops[k]
   if(obj){
      const a=this.ctx
      obj.b.gain.setTargetAtTime(0,a.currentTime,.056)
      obj.s.stop(a.currentTime+.38)
      delete this.loops[k]
   }
 }
 seek(t){
   this.musicTime=t
   if(this.ctx&&this.buffers.tide)this.loop('tide','music',t)
 }
 event(name,step=0){
   if(!this.ctx)return
   const a=this.ctx
   const play=(pitch,gain=.06,len=1.7,delay=0,ratio=1,bus='effects')=>{
     const now=a.currentTime+delay
     const s=a.createOscillator(),b=a.createGain()
     const hz=440*2**((pitch-69)/12)
     s.frequency.setValueAtTime(hz,now)
     s.frequency.exponentialRampToValueAtTime(hz*ratio,now+len)
     b.gain.setValueAtTime(.0001,now)
     b.gain.exponentialRampToValueAtTime(gain,now+.021)
     b.gain.exponentialRampToValueAtTime(.0001,now+len)
     s.connect(b);b.connect(this.buses[bus]);s.start(now);s.stop(now+len+.02)
   }
   if(name==='ping'){
     play(50,.085,1.8,0,1.014);play(74,.054,1.4,0,.994)
     play(74,.023,1.35,.257,.998);play(86,.009,1.,.461)
   }else if(name==='call'){
     play(46,.117,3.24,0,1.27)
     play(58,.074,2.6,.045,1.21)
     for(const [delay,f0] of [[.86,1430],[1.07,1730]]){
       const s=a.createOscillator(),b=a.createGain()
       const t=a.currentTime+delay
       s.frequency.setValueAtTime(f0,t)
       s.frequency.exponentialRampToValueAtTime(f0*1.44,t+.128)
       s.frequency.exponentialRampToValueAtTime(f0*1.12,t+.304)
       b.gain.setValueAtTime(.0001,t)
       b.gain.exponentialRampToValueAtTime(.023,t+.082)
       b.gain.exponentialRampToValueAtTime(.0001,t+.329)
       s.connect(b);b.connect(this.buses.effects);s.start(t);s.stop(t+.37)
     }
   }else if(name==='found'){
     play(78,.043,.79);play(81,.022,.77,.13);play(86,.016,1.29,.19)
   }else if(name==='note'||name==='complete'){
     const notes=[62,69,71,76,74,78,81]
     const melody=name==='complete'?notes:[notes[step%7],notes[(step+2)%7]+12]
     for(let i=0;i<melody.length;i++){
       const n=melody[i]
       play(n,.072,3.1,i*.279);play(n-12,.039,3.5,i*.279+.043,1.004)
       play(n+12,.014,1.78,i*.279+.21)
     }
   }else if(name==='open'){play(74,.021,.28);play(81,.019,.4,.043)}
   else if(name==='click'){play(69,.019,.21);play(76,.009,.31,.021)}
   else if(name==='photo'){
     play(83,.029,.09);play(65,.032,.12,.073)
   }else if(name==='whale'){
     this.source('whale','calls',.94,.96);this.whaleAt=this.elapsed
   }
 }
 visible(hidden){
   if(!this.ctx)return
   if(hidden)this.ctx.suspend().catch(()=>{})
   else this.ctx.resume().catch(()=>{})
 }
 update(dt,game){
   if(!this.ctx)return
   const a=this.ctx,o=game.o,p=o.cam.position,b=this.buses
   this.elapsed+=dt
   const air=o.lastAir
   const deep=smooth(-10,-50,p.y)
   const nearWhale=1-smooth(15,91,Math.hypot(p.x+105,p.z+159))
   const pause=game.panel?.kind?.length>0
   const damp=pause?.39:1
   if(air!==this.air&&game.mode!=='home'){
     this.air=air
     this.source('splash','effects',air?.43:.32,air?1.05:.65)
   }
   if(air&&this.elapsed-this.gullAt>32){this.gullAt=this.elapsed;this.source('gulls','effects',.27,.96,false,0,.34)}
   if(!air&&game.mode!=='home'&&this.elapsed-this.whaleAt>Math.max(32,51-nearWhale*21))this.event('whale')
   this.musicTime=(this.musicTime+dt)%120
   smoothParam(b.depth.gain,air?.02:damp*(.213+.091*deep+.17*o.g.uSwim.value),a,.22)
   smoothParam(b.surface.gain,air?.385*damp:.002,a,.26)
   smoothParam(b.calls.gain,air?0:damp*(.146+.13*nearWhale),a)
   smoothParam(b.music.gain,this.prefs.music/100*(game.tourPaused||game.scrubbing||game.guided&&pause?0:pause?.44:game.mode==='home'?.52:.816),a)
 }
}
