import {entries,unpack} from './codec.mjs'
import {wavePixels} from './wave-field.mjs'

// Generate the tile while the browser inflates the rest of the game. A local
// policy blocking blob workers just makes this one step synchronous.
async function waveField(){
 let worker,url
 try{
   const code='const a=('+wavePixels.toString()+')();postMessage(a,[a.buffer])'
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   const data=await new Promise((ok,fail)=>{
     worker=new Worker(url)
     worker.onmessage=e=>ok(e.data)
     worker.onerror=e=>{e.preventDefault();fail(e)}
   })
   return new ImageData(data,512,512)
 }catch{
   return new ImageData(wavePixels(),512,512)
 }finally{
   worker?.terminate()
   if(url)URL.revokeObjectURL(url)
 }
}
async function openArchive(){
 const block=document.getElementById('bundle')
 const gzip=unpack(block.textContent,Number(block.dataset.size))
 block.remove()
 const stream=new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'))
 return entries(new Uint8Array(await new Response(stream).arrayBuffer()))
}
async function launch(){
 const status=document.getElementById('message')
 if(!window.DecompressionStream){
   status.textContent='请用新版 Chrome 或 Edge 打开离线游戏。'
   return
 }
 status.textContent='唤醒海浪…'
 const [{files:entries,version},tile]=await Promise.all([openArchive(),waveField()])
 const files={'waves.png':tile}
 const decode=name=>new TextDecoder().decode(entries.get(name).data)
 for(const [name,{type,data}] of entries)if(!type.startsWith('text/')){
   files[name]=URL.createObjectURL(new Blob([data],{type}))
 }
 window.PELAGIA={version,standalone:true,files,credits:decode('credits.txt')}
 const style=document.createElement('style')
 style.textContent=decode('styles.css').replaceAll(/__ASSET_([a-z0-9.-]+)__/gi,(_,k)=>files[k])
 document.getElementById('initial').replaceWith(style)
 const main=document.createElement('script')
 main.textContent=decode('game.js')
 document.body.append(main)
}
launch().catch(e=>{
 console.error(e)
 document.getElementById('message').textContent='离线游戏解压失败，请确认文件完整并使用新版浏览器。'
})
