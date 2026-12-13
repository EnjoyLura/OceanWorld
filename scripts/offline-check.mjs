import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import sharp from 'sharp'
import {check,sha} from './release-check.mjs'
import {unpack,entries} from './codec.mjs'
import {wavePixels} from './wave-field.mjs'
const {version,digests}=check()
const offline=read('outputs/Pelagia.html','utf8')
const online=read('dist/index.html','utf8')
const config=JSON.parse(online.match(/<script>window\.PELAGIA=(.+?);<\/script>/)[1])
const [,length,encoded]=offline.match(/<script type="application\/octet-stream" id="bundle" data-size="(\d+)">([^<]+)<\/script>/)
const archive=entries(gunzipSync(unpack(encoded,Number(length))))
const {files}=archive
assert.equal(archive.version,version)
assert.equal(files.size,Object.keys(config.files).length+2)
assert.equal(sha(files.get('credits.txt').data),digests.get('credits.txt'))
for(const [name,url] of Object.entries(config.files)){
 const path=url.slice(2)
 if(name==='waves.png'){
   const rgba=await sharp('dist/'+path).ensureAlpha().raw().toBuffer()
   assert(!files.has(name))
   assert.equal(sha(wavePixels()),sha(rgba),'Reconstructed RGBA differs from published tile')
 }else{
   const file=files.get(name)
   assert(file&&!file.type.startsWith('text/'),name)
   assert.equal(sha(file.data),digests.get(path),name)
 }
}
const style=files.get('styles.css').data.toString().replaceAll(/__ASSET_([a-z0-9.-]+)__/gi,(_,k)=>config.files[k])
assert(online.includes('<style>'+style+'</style>'),'Different stylesheets')
const game=online.match(/<script src="\.\/(media\/game-[0-9a-f]{12}\.js)">/)[1]
assert.equal(sha(files.get('game.js').data),digests.get(game))
assert(!/<script src=|<link [^>]*href="https?:/i.test(offline))
console.log('Verified standalone game',version,'including code, CSS, licenses and all',Object.keys(config.files).length,'assets')
