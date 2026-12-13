const shapes={
 play:'<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
 pause:'<path d="M8.3 5v14M15.7 5v14" stroke-width="3"/>',
 right:'<path d="m9 6 6 6-6 6"/>',
 back:'<path d="M20 12H4m6 6-6-6 6-6"/>',
 arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
 down:'<path d="M12 3v17M6 14l6 6 6-6"/>',
 up:'<path d="M12 21V4m-6 6 6-6 6 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
 gear:'<circle cx="12" cy="12" r="3.2"/><path d="m9.9 3.8.7-1.8h2.8l.7 1.8 2.2 1.1 1.8-.8 2 2-.8 1.8 1 2.2 1.7.6v2.7l-1.8.7-1 2.2.8 1.8-2 2-1.8-.8-2.2 1-.7 1.7h-2.7l-.7-1.8-2.2-1-1.8.8-2-2 .8-1.8-1-2.2-1.7-.7v-2.7l1.8-.7 1-2.2-.8-1.8 2-2 1.8.8Z"/>',
 camera:'<path d="M8 6.8 9.7 4h4.6L16 6.8h3.3c1.6 0 2.5 1 2.5 2.5v8c0 1.4-1 2.4-2.5 2.4H4.7c-1.5 0-2.5-1-2.5-2.4v-8c0-1.5 1-2.5 2.5-2.5Z"/><circle cx="12" cy="13" r="4.1"/>',
 map:'<path d="m2.6 5.4 6.1-2.2 6.6 2.5 6.1-2.1v15l-6.1 2.1-6.6-2.5-6.1 2.2Z M8.7 3.2v15m6.6 2.5v-15"/>',
 compass:'<circle cx="12" cy="12" r="8.65"/><path d="m15.9 8.1-2.5 5.3-5.3 2.5 2.5-5.3Z"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
 atlas:'<path d="M12 6c-2.1-1.6-6.7-2.2-9.6-1.4v14C5.3 17.8 9.9 18.4 12 20c2.1-1.6 6.7-2.2 9.6-1.4v-14C18.7 3.8 14.1 4.4 12 6Zm0 0v14M5.4 8.2l3.3.5m-3.3 3 3.3.5"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8.7c2.2 1.6 2.2 5 0 6.6m2.8-9.6a8.3 8.3 0 0 1 0 12.6"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3Zm13.6.7 4.7 4.7m0-4.7-4.7 4.7"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 shrink:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
 note:'<path d="M2 12h1.2l2-5 2.5 10.9L10.6 3l2.6 18 2.6-14.3 2 10.3 2.1-5H22"/>',
 diamond:'<path d="M12 1.5 20 12l-8 10.5L4 12Z"/><path d="m12 7 3.6 5-3.6 5-3.6-5Z" fill="currentColor" stroke-width=".5"/>',
 pin:'<circle cx="12" cy="9.8" r="2.7"/><path d="M12 21.6S4.4 14.5 4.4 10a7.6 7.6 0 1 1 15.2 0c0 4.5-7.6 11.6-7.6 11.6Z"/>',
 sonar:'<circle cx="12" cy="12" r="1.7" fill="currentColor"/><path d="M7.7 8a5.7 5.7 0 0 0 0 8M16.3 8a5.7 5.7 0 0 1 0 8M4.4 4.9a10.2 10.2 0 0 0 0 14.2M19.6 4.9a10.2 10.2 0 0 1 0 14.2"/>',
 film:'<rect x="2.8" y="4.4" width="18.4" height="15.2" rx="2"/><path d="m10 9 5.2 3-5.2 3Z" fill="currentColor"/>',
 wave:'<path d="M2 9q2.4 1.8 5 0t5 0 5 0 5 0M2 14q2.4 1.8 5 0t5 0 5 0 5 0M2 19q2.4 1.8 5 0t5 0 5 0 5 0"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 fast:'<path d="m5 7 5 5-5 5m7-10 5 5-5 5"/>',
 mouse:'<rect x="5.2" y="2" width="13.6" height="20" rx="6.8"/><path d="M12 6v3.3"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3.1 3.1 0 1 1 4.4 2.8 2.6 2.6 0 0 0-1.4 2.1M12 17v.1"/>',
 home:'<path d="m2 11 10-8 10 8m-18-1v11h6v-7h4v7h6V10"/>',
 eye:'<path d="M2 12c2.8-5 6.2-7 10-7s7.2 2 10 7c-2.8 5-6.2 7-10 7s-7.2-2-10-7Z"/><circle cx="12" cy="12" r="3"/>',
 headset:'<path d="M3 13V11a9 9 0 0 1 18 0v2M3 12h4v8H5c-1 0-2-1-2-2Zm18 0h-4v8h2c1 0 2-1 2-2Z"/>',
 horizon:'<path d="M1.7 14.5h20.6M6 14.5a6 6 0 0 1 12 0M12 2v3M3.5 6l2 2m15-2-2 2M5 18.2h14M9 21h6"/>',
}
export const icon=(key,size=22)=>`<svg aria-hidden="true" class="ico i-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${shapes[key]||''}</svg>`
export const button=(key,label,glyph=key,cls='',shortcut='')=>`<button type="button" data-do="${key}" class="icon-button ${cls}" aria-label="${label}" data-hint="${label}${shortcut?' · '+shortcut:''}">${icon(glyph)}</button>`
export const fluke=`<svg class="fluke" aria-hidden="true" viewBox="0 0 128 85" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M35 26a32 32 0 0 1 58 0M28 55a39 39 0 0 1-1.8-20M100 55a39 39 0 0 0 1.8-20" stroke-width=".85"/>
<path d="M64 5v11M59 10.5l5 .2 5-.2M44 14v4m-2-2h4M85 16v4m-2-2h4M109 45v6m-3-3h6M19 39v6m-3-3h6" stroke-width="1.3"/>
<path d="M64 42C51 21 29 29 9 15c5 17 14 23 29 29 11 4 15 10 18 17m8-19c13-21 35-13 55-27-5 17-14 23-29 29-11 4-15 10-18 17" fill="currentColor" fill-opacity=".11" stroke-width="2"/>
<path d="M19 25c15 11 29 6 41 26M109 25C94 36 80 31 68 51M30 35c13 6 20 7 27 18m41-18C85 41 78 42 71 53"/>
<path d="M11 62c13-6 25 7 39 1 8-4 17-4 27 0 14 6 26-7 40-1M26 71c14 7 24-6 38-4 14-2 24 11 38 4M48 77q16-7 32 0" />
</svg>`
export const brand=`<div class="brand">${fluke}<h1>鲸途</h1><div class="wordmark"><i></i><span>PELAGIA</span><i></i></div></div>`
export const footKey=(key,action)=>`<span class="bind"><kbd>${key}</kbd>${action}</span>`
export const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0')
