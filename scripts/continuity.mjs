// Exercise the live graphics path in the development build. All poses are
// in world space, so camera tests do not depend on the machine's frame rate.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import sharp from 'sharp'
import {mkdirSync,writeFileSync} from 'node:fs'
process.argv[2]='4246'
await import('./serve.mjs')
const folder='work/qa/continuity/'
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu']})
const pg=await browser.newPage({viewport:{width:1536,height:864}})
const issues=[]
pg.on('pageerror',e=>issues.push(e.message))
pg.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))issues.push(m.text().slice(0,500))})
let ok=false
try{
 await pg.goto('http://127.0.0.1:4246/pelagia/')
 await pg.waitForSelector('body.ready')
 const png=await pg.evaluate(()=>{
   const o=window.game,s=window.session
   if(!o||!s)throw Error('Run npm run dev first')
   s.active=false
   s.setPref('quality','high')
   o.rider.enabled=false
   o.setView([8,1.45,-216,174,60,3])
   o.render(0,1/60,true)
   return o.canvas.toDataURL('image/png')
 })
 const sky=Buffer.from(png.split(',')[1],'base64')
 writeFileSync(folder+'zenith.png',sky)
 const {data,info}=await sharp(sky).greyscale().raw().toBuffer({resolveWithObject:true})
 assert.equal(info.width,1536)
 // A 2 px dark line with the sky continuing on either side is the
 // regression. At wider offsets legitimate gaps in clouds also qualify.
 let streak=0
 for(let y=0;y<info.height;y++){
   let drop=0
   for(let x=757;x<=834;x++){
     const i=y*info.width+x
     drop=Math.max(drop,Math.min(data[i-2],data[i+2])-data[i])
   }
   if(drop>28)streak++
 }
 console.log('Zenith discontinuity, affected scan lines:',streak)
 assert(streak<=3)
 const sizes=await pg.evaluate(()=>{
   // First bind the refraction target in the air, then resize while diving.
   // Its old depth image must not bind again before the new pass is ready.
   const o=game,r=o.renderer,gl=r.getContext()
   const tested=[]
   for(const [w,h,quality,aa] of [[923,541,0,false],[1920,1080,2,false],[2560,1080,2,true],[461,835,1,false],[1536,864,2,true]]){
     o.quality=quality;o.aa=aa
     o.setSize(w,h,1)
     o.setView([8,-3.1,-216,0,52])
     o.render(53.12,1/60,true)
     o.setView([8,1.5,-216,0,6])
     o.render(54.1,1/60,false)
     const target=o.subsea
     r.setRenderTarget(target)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)throw Error('Incomplete framebuffer at '+w+'×'+h)
     if(target.depthTexture.image.width!==target.width||target.depthTexture.image.height!==target.height)throw Error('Stale refraction depth')
     r.setRenderTarget(null)
     tested.push(w+'×'+h)
   }
   return tested
 })
 console.log('Submergence and resurfacing across resizes:',sizes.join(', '))
 const scenery=await pg.evaluate(()=>{
   const o=game
   o.lastAir=false
   const field=o.parts.find(k=>k.batches&&k.grid)
   let surfaces=0,invalid=0
   for(const batch of field.batches)if(batch.morph)for(const g of batch.geo){
     surfaces++
     for(const key of ['aParent','aParentN']){
       const a=g.attributes[key]
       if(a.count!==g.attributes.position.count||!a.array.every(Number.isFinite))invalid++
     }
   }
   const tiers=[]
   for(const quality of [0,1,2]){
     o.quality=quality;o.scale=1
     const seen=new Map()
     let nearPops=0,far=0,visible=0,switches=0,badEndpoint=0
     // Approach the same reef head-on at 25 cm intervals. New instances
     // entering from the sides and scaled-out props at the horizon are valid.
     for(let tick=0;tick<=176;tick++){
       const z=45-tick*.25
       o.setView([0,-12,z,0,0])
       o.lastShadow.copy(o.cam.position)
       field.update()
       let distant=0,count=0
       for(const b of field.batches){
         for(let level=0;level<b.draws.length;level++){
           const d=b.draws[level]
           if(d.count&&(!d.mesh.visible||d.mesh.count!==d.count))throw Error('Inactive draw')
           for(let i=0;i<d.count;i++){
             const e=d.items[i],dist=Math.hypot(e.x,e.y+12,e.z-z)
             if(!Number.isFinite(e.blend+e.fade)||e.blend<0||e.blend>1||e.fade<0||e.fade>1)throw Error('Invalid detail weight')
             if(!b.rock&&b.morph&&e.fade>.1&&dist>45)distant++
             count++
             const prev=seen.get(e)
             if(tick&&(!prev||prev.tick!==tick-1)&&dist<43&&e.fade>.25&&e.z<z-1&&Math.abs(e.x)<(z-e.z)*.67&&Math.abs(e.y+12)<(z-e.z)*.42)nearPops++
             if(b.morph&&prev&&prev.tick===tick-1&&prev.level===level+1&&e.radius>.48&&dist>4){
                switches++
                if(e.blend<.67)badEndpoint++
             }
             seen.set(e,{tick,level})
           }
         }
       }
       far=Math.max(far,distant);visible=Math.max(visible,count)
     }
     tiers.push({quality,visible,far,nearPops,switches,badEndpoint})
   }
   return {surfaces,invalid,tiers}
 })
 console.log('Reef sample:',JSON.stringify(scenery))
 assert.equal(scenery.invalid,0);assert(scenery.surfaces>=48)
 for(const tier of scenery.tiers){
   assert.equal(tier.nearPops,0)
   assert(tier.far>150&&tier.switches>10)
   assert.equal(tier.badEndpoint,0)
 }
 const water=await pg.evaluate(async()=>{
   const o=game,s=session
   s.prefs.follow=true;s.now=2;s.travel(5)
   const f=s.follow,dt=1/60,track=f.wake.track
   const step=(forward,pan)=>{
     s.now+=dt
     s.pilot.step({forward,side:0,lift:0,pan,tilt:0,fast:true},dt,s.now,s.prefs)
     s.pose=s.pilot.pose(s.prefs)
     s.cameraPose=f.view(s,dt)
   }
   const value=()=>o.g.uWake.value.w
   const digest=async()=>{
     const m=f.wake.map,a=new Uint8Array(m.width*m.height*4)
     o.renderer.readRenderTargetPixels(m,0,0,m.width,m.height,a)
     return {hash:Array.from(new Uint32Array(await crypto.subtle.digest('SHA-256',a))).join('-'),foam:a.filter((x,i)=>i%4===3&&x<220).length}
   }
   const idle=value(),initial=f.yaw
   for(let i=0;i<100;i++)step(0,1)
   const orbit=value(),shift=Math.abs(f.yaw-initial)
   s.now=2;s.travel(5)
   for(let i=0;i<135;i++)step(1,0)
   s.paint(0)
   const moving=value(),before=await digest(),course=f.yaw,path=track.distance
   // Isolate camera-dependent vertex placement from view and reflection
   // changes. Move only the grid's eye through the chase arc, read the same
   // water pixels each time and make sure no tessellation shimmer is left.
   const gl=o.renderer.getContext()
   const material=o.water.material,vs=material.vertexShader
   const eye=o.cam.position.clone()
   material.vertexShader='uniform vec3 uGridEye;\n'+vs.replaceAll('uEye.','uGridEye.')
   material.uniforms.uGridEye={value:eye}
   material.needsUpdate=true
   let changed=0
   const base=new Uint8Array(640*248*4),next=new Uint8Array(base.length)
   const axis=eye.clone().set(0,1,0)
   for(const a of [0,.008,.016,.03,.04,.06,.08,.1,.14,.17,.2,.23,.26]){
      eye.copy(o.cam.position).sub(f.pivot).applyAxisAngle(axis,a).add(f.pivot)
      o.render(s.now,0)
      gl.readPixels(448,0,640,248,gl.RGBA,gl.UNSIGNED_BYTE,a===0?base:next)
      if(a)for(let i=0;i<next.length;i++)if(Math.abs(base[i]-next[i])>1)changed++
   }
   material.vertexShader=vs
   delete material.uniforms.uGridEye
   material.needsUpdate=true
   // Freeze the clock, turn the camera through 360°, render the real scene
   // each time, and compare the displacement, slope and foam attachment.
   for(let i=0;i<12;i++){
     s.pilot.yaw+=Math.PI/6
     s.pose=s.pilot.pose(s.prefs)
     s.paint(0)
   }
   const after=await digest(),same=before.hash===after.hash&&f.yaw===course&&track.distance===path
   // Freeze the follow camera, wait with no input, reframe, and return.
   const lens=o.cam.position.clone()
   s.beginPhoto()
   const still={forward:0,side:0,lift:0,pan:0,tilt:0,fast:false}
   for(let i=0;i<90;i++)s.pilot.step(still,dt,s.now,s.prefs,true)
   const drift=s.pilot.pos.distanceTo(lens)
   for(let i=0;i<60;i++)s.pilot.step({...still,lift:1,pan:1,fast:true},dt,s.now,s.prefs,true)
   s.pose=s.pilot.pose(s.prefs,true);s.paint(0)
   const ascent=o.cam.position.y-lens.y
   s.endPhoto()
   const resumed=before.hash===(await digest()).hash&&f.yaw===course&&track.distance===path&&o.cam.position.distanceTo(lens)<1e-5
   for(let i=0;i<112;i++)step(0,1)
   const stopped=value(),final=f.yaw
   for(let i=0;i<60;i++)step(0,-1)
   const turns=f.yaw-final
   for(let i=0;i<60;i++)step(1,0)
   const restarted=value()
   s.travel(11)
   const cut=value()
   const dolphins=s.dolphins
   s.now=10
   if(!dolphins.call(s.pilot,s.now))throw Error('Dolphins missed the call')
   const contacts=dolphins.impacts.map(x=>[x.slot,x.at,x.velocity.y])
   const layers=dolphins.spray.children.map(m=>m.geometry.instanceCount)
   s.now=12.5;s.paint(0)
   const spray=dolphins.spray.visible&&o.g.uFoaming.value===1
   s.now=24;s.paint(0)
   const clear=!dolphins.spray.visible&&o.g.uFoaming.value===0
   return {idle,orbit,shift,moving,changed,drift,ascent,resumed,foam:before.foam,same,stopped,turns,restarted,cut,contacts,layers,spray,clear,gl:gl.getError()}
 })
 const {contacts,...rest}=water
 console.log('Wake and dolphin checks:',JSON.stringify(rest))
 for(const field of ['idle','orbit','shift','stopped','turns','cut','gl','changed'])assert.equal(water[field],0,field)
 assert(water.moving>.95&&water.restarted>.9&&water.same&&water.foam>1000)
 assert(water.drift<1e-5&&water.ascent>4&&water.resumed)
 assert.equal(contacts.length,12)
 for(const [slot,at,vy] of contacts)assert(at>0&&at<13.5&&(slot%2?vy<0:vy>0))
 assert(water.spray&&water.clear&&water.layers.length===3&&water.layers[2]>10000)
 assert.deepEqual(issues,[])
 console.log('PASS sky, scene transitions, wake stability and splash lifecycle')
 ok=true
}catch(e){console.error(e,issues)}
finally{await browser.close();process.exit(ok?0:1)}
