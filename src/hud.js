import {button,footKey,clock,icon,brand} from './icons.js'
import {routeTimes} from './route.js'

const circle=(key,label,glyph=key,shortcut='')=>button(key,label,glyph,'circle',shortcut)
const home=`<div class="home-shade"></div>
 <div class="home-menu">
   ${brand}
   <div class="home-actions">
     <button data-do="play" id="start" class="act bright"><span>自由探索</span>${icon('arrow',22)}</button>
     <button data-do="tour" id="cruise" class="act">${icon('play',22)}<span>沉浸巡游</span><small>01:00</small></button>
     <nav>
       <button data-do="map">${icon('map',17)}海图</button><i></i>
       <button data-do="atlas">${icon('atlas',17)}图鉴</button><i></i>
       <button data-do="song">${icon('note',17)}鲸歌</button>
     </nav>
   </div>
 </div>
 <div class="corner">
   ${circle('sound','声音','sound','K')}${circle('settings','设置','gear')}${circle('full','全屏','full','F')}
 </div>
 <button data-do="help" class="home-help">${icon('help',18)}操作指南</button>
 <span class="phones">${icon('headset',18)}推荐佩戴耳机</span>`

const corner=`<div class="corner">
 ${circle('map','海图','map','M')}${circle('atlas','生物图鉴','atlas','J')}
 ${circle('photo','拍照','camera','P')}${circle('pause','暂停','pause','Esc')}
</div>`
const hud=`<div class="top-shade"></div>
 <div class="location">
  <button data-do="map" id="where"></button>
  <div class="depth">
    ${icon('wave',16)}<span id="depth">0 m</span><i></i>
    <button data-do="song">${icon('note',16)}<span id="notes">0 / 7</span></button>
  </div>
 </div>
 <div class="heading"><canvas id="bearing"></canvas><i></i></div>
 ${corner}
 <div id="reticle"></div>
 <div id="destination"><span class="wp"><b></b></span><span id="wpLabel"></span></div>
 <div class="bottom-left">
   <button data-do="auto" id="run">${icon('fast',18)}<span>自动前游</span><kbd>R</kbd></button>
   <button data-do="waypoint" id="unpin">${icon('pin',16)}取消标记<kbd>X</kbd></button>
 </div>
 <button data-do="ping" class="ping">${icon('sonar',23)}<span id="listen">声呐</span><kbd>E</kbd></button>
 <div id="tutorial">
   <div class="desktop-tips">${footKey('W A S D','游动')}${footKey('鼠标','转向')}${footKey('空格','上浮')}${footKey('C','下潜')}${footKey('Shift','加速')}${footKey('V','视角')}${footKey('H','隐藏')}</div>
   <div class="touch-tips">左侧摇杆游动　·　滑动画面转向</div>
 </div>`
const mobile=`<div id="stick"><div id="knob"></div></div>
 <div id="lift-controls">
   <button data-hold="Space" aria-label="上浮">${icon('up',23)}</button>
   <button data-hold="KeyC" aria-label="下潜">${icon('down',23)}</button>
   <button data-hold="ShiftLeft" aria-label="加速">${icon('fast',24)}</button>
 </div>`

const tour=`<div class="top-shade"></div><div class="tour-title">${icon('film',23)} <span id="film-title"></span></div>
 ${corner}
 <div class="film-bar">
  <div class="time-strip">
    <button data-do="tourHold" id="hold" aria-label="暂停巡游">${icon('pause',20)}</button>
    <span id="elapsed">00:00</span>
    <div class="time-line">
     <div id="ticks">${routeTimes.slice(1).map(n=>`<i style="left:${100*n/60}%"></i>`).join('')}</div>
     <input id="seek" type="range" min="0" max="60" value="0" step=".1" aria-label="巡游进度">
    </div>
    <span id="duration">01:00</span>
    <button data-do="take" class="take">接管游动 ${icon('arrow',17)}</button>
  </div>
 </div>`
const photoSlider=(key,title,a,b,by,unit)=>`<label class="photo-slider"><span>${title}</span><input data-photo="${key}" data-unit="${unit}" type="range" min="${a}" max="${b}" step="${by}"><output></output></label>`
const photo=`<div class="top-shade"></div>
 <button data-do="photo" class="leave-photo">${icon('back',20)}返回</button>
 <div class="corner">
   ${circle('compose','构图线','compass')}${circle('hide','隐藏界面','eye','H')}${circle('adjust','调整参数','gear')}
   <button data-do="capture" class="act bright">${icon('camera',20)}保存照片</button>
 </div>
 <div class="thirds" hidden><i></i><i></i></div>
 <div class="camera-menu">
    <div class="camera-title">相机<button data-do="clearPhoto">复位</button></div>
    ${photoSlider('fov','视野',23,94,1,'°')}
    ${photoSlider('roll','倾斜',-45,45,1,'°')}
    ${photoSlider('exposure','曝光',38,195,1,'%')}
    ${photoSlider('aperture','虚化',0,100,1,'%')}
    ${photoSlider('focus','焦点',.5,42,.5,'m')}
    <div class="choices filters">${['原色','暖阳','冷调','黑白'].map((s,i)=>`<button data-fx="${i}">${s}</button>`).join('')}</div>
 </div>
 <div class="photo-hint">${footKey('W A S D','取景')}${footKey('滚轮','变焦')}${footKey('Enter','拍照')}</div>`
export const markup=`<div id="ui">
 <div class="screen home-screen">${home}</div>
 <div class="screen hud">${hud}</div>
 <div class="screen tour">${tour}</div>
 <div class="screen mobile">${mobile}</div>
 <div class="screen photo-mode">${photo}</div>
 <div id="chapter"></div>
 <div id="notification"></div>
</div>
<div id="modal" hidden></div>
<div id="announcement" aria-live="polite"></div>
<div id="transition"></div>
<div id="shutter"></div>`
