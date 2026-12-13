import {regions,routeTimes} from './route.js'
import {echoes,echoIndex} from './echoes.js'
import {species} from './animals.js'
import {drawChart} from './chart.js'
import {FieldGuide} from './fieldguide.js'
import {icon,button,fluke,clock} from './icons.js'

export const pad=(v)=>String(v).padStart(2,'0')
const less=(v)=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const doBtn=(id,title,glyph,cls='',n=null)=>`<button type="button" class="act ${cls}" data-do="${id}" ${n!=null?'data-n="'+n+'"':''}>${glyph?icon(glyph,19):''}<span>${title}</span></button>`
const entryBtn=(id,title,glyph,shortcut='')=>`<button type="button" class="entry" data-do="${id}">${icon(glyph,19)}<span>${title}</span>${shortcut?' <kbd>'+shortcut+'</kbd>':icon('right',16)}</button>`
const titles={pause:['暂停','PAUSED'],settings:['设置','PREFERENCES'],help:['操作指南','CONTROLS'],credits:['制作与许可','CREDITS'],reset:['重置旅程','RESET PROGRESS']}
const tabs=[['map','海图'],['atlas','生物图鉴'],['song','鲸歌']]
const header=kind=>{
 const exit=button('back','返回','close','','Esc')
 if(!titles[kind])return `<header class="tabbar"><nav>${tabs.map(([k,n])=>`<button class="tab ${k===kind?'selected':''}" data-do="${k}" aria-pressed="${k===kind}">${icon(k==='song'?'note':k,19)}${n}</button>`).join('')}</nav>${exit}</header>`
 const [title,tag]=titles[kind]
 return `<header class="tabbar"><div class="panel-title"><h2>${title}</h2><small>${tag}</small></div>${exit}</header>`
}
function mapPanel(g,id){
 const region=regions[id]
 const i=echoIndex(id)
 const collected=i>=0&&g.record.notes.includes(i)
 const stat=i===-1?'':`<span class="echo-status ${collected?'lit':''}">${icon(collected?'check':'note',15)}回声 · ${echoes[i].name}${collected?'　已收集':''}</span>`
 return `<div class="map-layout">
    <div class="map-left">
     <div id="chart"></div>
     <div class="map-caption"><span><i class="tiny-ring"></i> 已探索 ${g.record.visited.length} / ${regions.length}</span><span>${icon('note',16)} 回声</span><span><i class="dash"></i> 巡游航线</span></div>
    </div>
    <div class="map-right">
     <div class="map-pic place-${id}" aria-hidden="true"></div>
     <div class="map-copy">
      <small>${pad(id+1)}　${region.en}</small>
      <h3>${region.name}</h3>
      <p>${region.detail}</p>
      <div class="region-stats"><span>${icon('wave',16)} ${id===5||id===11?'海面':'水深 '+Math.round(-region.to[1])+' m'}</span>${stat}</div>
     </div>
     <div class="actions">
      ${doBtn('travel','快速抵达','fast','bright',id)}${doBtn('pin',g.target?.region===id?'重新标记':'标记','pin','',id)}
     </div>
     ${id<routeTimes.length?doBtn('jump','从这里巡游　'+clock(routeTimes[id]),'play','link',routeTimes[id]):''}
    </div>
 </div>`
}
const all=Object.keys(species)
function atlasPanel(g,id){
 const log=g.record.log
 const s=species[id],got=log.includes(id)
 return `<div class="book-layout">
  <div class="book-index">
   <div class="book-count">已记录 <strong>${pad(log.length)} <em>/ ${all.length}</em></strong></div>
   <div class="index-list">${all.map((k,i)=>`<button data-do="atlas" data-n="${k}" class="${k===id?'selected':''} ${log.includes(k)?'lit':''}"><span>${pad(i+1)}</span>${species[k].title}${icon(log.includes(k)?'check':'sonar',16)}</button>`).join('')}</div>
  </div>
  <div class="specimen">
    <div class="turntable"><div id="viewer"></div><span class="rotate-prompt">拖动旋转</span></div>
    <div class="spec-text">
     <div><small>NO. ${pad(all.indexOf(id)+1)}　 /　${got?'已记录':'等待聆听'}</small>
      <h3>${s.title}</h3></div>
     ${doBtn('travel',regions[s.area].name,'pin','',s.area)}
     <p>${s.tip}</p>
     <div class="muted">${icon('sonar',17)} 在附近发出声呐，即可记录生物</div>
    </div>
  </div>
 </div>`
}
function songPanel(g,n){
 const list=g.record.notes,done=list.length===echoes.length
 const e=echoes[n]
 const found=list.includes(n)
 return `<div class="song-layout">
  <div class="melody">
   <div class="stars">${fluke}</div>
   <small>${done?'THE REUNION':'SONG OF THE SEA'}</small>
   <h3>${done?'与鲸群重逢':'寻找鲸歌'}</h3>
   <p>${done?'七段回声已汇成完整的旋律。跟随座头鲸，游向深湾。':'跟随金色航标靠近光球，在六米内发出声呐。集齐七段回声，解锁鲸群伴游。'}</p>
   <div class="stave">${echoes.map((e,i)=>`<button class="tone ${list.includes(i)?'lit':''} ${i===n?'selected':''}" data-do="song" data-n="${i}" aria-label="${e.name}">${icon('diamond',21)}</button>`).join('')}</div>
   ${done?doBtn('pod','鲸群伴游　00:32','play','bright'):`<div class="score-number">${list.length} <em>/ 7</em></div>`}
  </div>
  <div class="lyrics">
    <div class="verse-list">${echoes.map((s,i)=>`<button data-do="song" data-n="${i}" class="${list.includes(i)?'lit':''} ${i===n?'selected':''}"><span>${pad(i+1)}</span><strong>${s.name}</strong><span>${regions[s.region].name}</span>${icon(list.includes(i)?'note':'diamond',18)}</button>`).join('')}</div>
    <div class="verse-footer">
     <p>${found?e.line:'在'+regions[e.region].name+'寻找「'+e.name+'」的回声。'}</p>
     <div class="actions">${doBtn('travel','快速抵达','fast',found?'':'bright',e.region)}
     ${found?doBtn('tone','重听','note','',n):doBtn('pin','标记回声','pin','',e.region)}</div>
    </div>
  </div>
 </div>`
}
const switchRow=(g,key,label,flipped=false)=>`<label class="row"><span>${label}</span><input type="checkbox" role="switch" data-pref="${key}" ${flipped?'data-invert':''} ${g.prefs[key]!==flipped?'checked':''}></label>`
const rangeRow=(g,key,label,a=0,b=100)=>`<label class="row"><span>${label}</span><input data-pref="${key}" type="range" min="${a}" max="${b}" value="${g.prefs[key]}"><output>${g.prefs[key]}%</output></label>`
function settings(g){
 const r=g.record
 const q=g.prefs.quality
 return `<div class="option-panes">
   <section><h4>画面</h4>
    <div class="choices">${Object.entries({auto:'自动',low:'流畅',mid:'标准',high:'极致'}).map(([k,label])=>`<button data-quality="${k}" aria-pressed="${k===q}">${label}</button>`).join('')}</div>
    <div id="render-stat"></div>
    ${switchRow(g,'follow','跟随小鲸游动')}
    ${switchRow(g,'head','第一视角显示鲸头')}
    ${switchRow(g,'tilt','游动时镜头起伏')}
    ${switchRow(g,'reticle','显示中心点')}
    ${switchRow(g,'quiet','指引附近的回声',true)}
   </section>
   <section><h4>声音</h4>
    ${switchRow(g,'mute','开启声音',true)}
    ${rangeRow(g,'volume','主音量')}
    ${rangeRow(g,'music','音乐')}
    ${rangeRow(g,'env','环境与音效')}
    <h4>控制</h4>
    ${rangeRow(g,'look','视角灵敏度',30,210)}
    ${switchRow(g,'invert','反转纵向视角')}
   </section>
 </div>
 <footer class="option-footer">${doBtn('help','操作指南','help','link')}${doBtn('credits','制作与许可',null,'link')}${doBtn('reset','重置旅程',null,'link')}</footer>`
}
function pause(g){
 return `<div class="pause-wrap">
   ${doBtn('resume','继续','play','bright')}
   ${g.guided?entryBtn('take','接管游动','compass'):entryBtn('tour','重温巡游','film','T')}
   ${g.free?entryBtn('head','切换视角','eye','V'):''}
   ${entryBtn('map','海图','map','M')}
   ${entryBtn('atlas','生物图鉴','atlas','J')}
   ${entryBtn('song','鲸歌　'+g.record.notes.length+' / 7','note')}
   ${entryBtn('settings','设置','gear')}
   ${entryBtn('help','操作指南','help')}
   ${entryBtn('home','返回主菜单','home')}
   <div class="muted">${g.lastSaveOK?'旅程已自动保存在本机':'本次旅程未存档'}　·　${Math.round(g.record.distance)} m</div>
 </div>`
}
function help(){
 const controls=[
 ['W A S D','前后左右游动'],['移动鼠标 / 方向键','转动视角'],['空格 / C','上浮 / 下潜'],['Shift','加速游动'],['R','自动前游'],['双击 / L','锁定鼠标'],['E / 右键','声呐与收集回声'],['X','取消航标或切换指引'],['M / J','海图 / 生物图鉴'],['T / B','巡游 / 暂停巡游'],['P / Enter','拍照模式 / 保存照片'],['H / V','隐藏界面 / 切换视角'],['F / K','全屏 / 静音'],['Esc','暂停或返回']]
 return `<div class="help-page"><div class="keys">${controls.map(([k,c])=>`<div><kbd>${k}</kbd>${c}</div>`).join('')}</div>
 <p>移动鼠标即可环视。按住 Alt 可暂停转向，方便点击界面。按 L 可连续转身，按 Esc 释放鼠标。</p>
 <p>触屏时用左侧摇杆游动，拖动画面转向。右下方控制上浮和下潜，长按双箭头加速。隐藏界面后，轻触画面恢复。</p>
 <p>跟随金色航标找到光球，在六米内发出声呐来收集回声。声呐也会记录附近的生物。浮到海面再按 E 或轻触声呐键，可以呼唤海豚。海图支持快速抵达和放置航标。</p>
 <p>巡游中按移动键即可接管。自由探索时可按 V 切换第一视角、跟随视角和纯净视角。拍照时海水与生物会暂停，仍可移动相机或滚动调焦距，退出后回到拍照前的位置。</p></div>`
}
function confirmReset(){
 return `<div class="confirm-reset"><p>这会清除本机的探索位置、回声、图鉴和旅程记录。声音与画面设置将保留。此操作无法撤销。</p><div class="actions">${doBtn('back','取消','','bright')}${doBtn('resetConfirm','确认重置','','danger')}</div></div>`
}
export class Menus{
 constructor(ui){
   this.ui=ui;this.g=ui.g
   this.modal=document.getElementById('modal')
 }
 open(kind,n){
   const g=this.g
   const prev=this.modal.dataset.page===kind?this.modal.querySelector('.index-list,.verse-list')?.scrollTop:undefined
   const html={
     settings:()=>settings(g),pause:()=>pause(g),help,reset:confirmReset,
     credits:()=>`<div class="credits"><pre id="credits-text">${less(window.PELAGIA.credits||'正在读取…')}</pre></div>`,
     map:()=>mapPanel(g,n),atlas:()=>atlasPanel(g,n),song:()=>songPanel(g,n)
   }
   if(kind==='map')n=n!=null?Number(n):g.target?.region??(g.mode==='home'?0:g.currentZone)
   if(kind==='atlas')n=n||g.record.log.at(-1)||all[0]
   if(kind==='song'){
     if(n!=null&&g.record.notes.includes(Number(n)))g.sound.event('note',Number(n))
     n=n!=null?Number(n):Math.max(0,echoes.findIndex((_,i)=>!g.record.notes.includes(i)))
   }
   this.modal.dataset.page=kind
   this.modal.innerHTML=`<section class="panel ${kind}" role="dialog" aria-modal="true" aria-label="${titles[kind]?.[0]||tabs.find(p=>p[0]===kind)[1]}">${header(kind)}<div class="panel-body">${html[kind]()}</div></section>`
   this.modal.hidden=false
   document.body.classList.add('modal-on')
   this.ui.root.inert=true
   if(kind==='map')drawChart(this.modal.querySelector('#chart'),g,n)
   if(kind==='atlas'){
      try{
        this.guide??=new FieldGuide(g.o)
        this.guide.show(n,this.modal.querySelector('#viewer'))
      }catch(e){
        this.modal.querySelector('#viewer').classList.add('map-pic','place-'+species[n].area)
        this.modal.querySelector('.rotate-prompt').hidden=true
      }
   }
   if(kind==='credits'&&!window.PELAGIA.credits){
     const el=document.getElementById('credits-text')
     fetch('./credits.txt?v='+window.PELAGIA.version).then(r=>{if(!r.ok)throw Error(r.status);return r.text()}).then(s=>el.textContent=window.PELAGIA.credits=s).catch(()=>el.textContent='读取失败，请检查网络连接。')
   }
   if(kind==='settings')this.stats()
   const list=this.modal.querySelector('.index-list,.verse-list')
   if(list){
     if(prev!=null)list.scrollTop=prev
     const btn=list.querySelector('.selected')
     if(btn)btn.scrollIntoView({block:'nearest',inline:'nearest'})
   }
   this.ui.icons()
 }
 stats(){
   const o=this.g.o,p=this.modal.querySelector('#render-stat')
   if(p)p.textContent=`${o.width} × ${o.height}　·　${['流畅','标准','极致'][o.quality]}${this.g.fps?'　·　'+this.g.fps+' FPS':''}`
 }
 tick(ts){
   if(this.g.panel?.kind==='atlas')this.guide?.draw(ts)
 }
 close(){
   this.modal.hidden=true;this.modal.dataset.page='';this.modal.replaceChildren()
   this.ui.root.inert=false
   document.body.classList.remove('modal-on')
 }
}
