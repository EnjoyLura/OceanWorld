// Validate the browser package at rest, independently from the build script.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,lstatSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export const sha=data=>createHash('sha256').update(data).digest('hex')
const asset=/^media\/[a-z0-9-]+-([0-9a-f]{12})\.(js|reef|webp|avif|woff2|mp3|ogg|jpg|png)$/
const fixed=new Set(['.nojekyll','index.html','credits.txt','SHA256SUMS'])
export const allowed=name=>fixed.has(name)||asset.test(name)
export function check(folder='dist'){
  const file=name=>resolve(folder,name)
  const bytes=name=>readFileSync(file(name))
  assert(!lstatSync(folder).isSymbolicLink())
  assert(lstatSync(file('media')).isDirectory())
  const names=[...readdirSync(folder).filter(k=>k!=='media'),...readdirSync(file('media')).map(k=>'media/'+k)].sort()
  const digests=new Map()
  for(const name of fixed)assert(names.includes(name),'Missing '+name)
  for(const name of names){
    assert(allowed(name)&&lstatSync(file(name)).isFile(),'Unexpected runtime file '+name)
    const hash=sha(bytes(name))
    const parts=name.match(asset)
    if(parts)assert.equal(parts[1],hash.slice(0,12),name)
    digests.set(name,hash)
  }
  const expected=names.filter(k=>k!=='SHA256SUMS').map(k=>digests.get(k)+'  '+k+'\n').join('')
  assert.equal(bytes('SHA256SUMS').toString(),expected,'Broken SHA256SUMS')
  assert.equal(bytes('.nojekyll').length,0)
  const page=bytes('index.html').toString()
  const json=page.match(/<script>window\.PELAGIA=(.+?);<\/script>/)?.[1]
  assert(json,'Incorrect bootstrap')
  const config=JSON.parse(json)
  assert.equal(config.standalone,false)
  assert.match(config.version,/^[a-f0-9]{12}$/)
  const game=page.match(/<script src="\.\/(media\/game-[0-9a-f]{12}\.js)">/)?.[1]
  assert(game&&digests.has(game),'Main script missing or URL is not relative')
  const expectedMedia=[game]
  for(const [k,path] of Object.entries(config.files)){
     assert(path.startsWith('./media/')&&digests.has(path.slice(2)),'Invalid URL for '+k)
     assert.equal(path.slice(8).replace(/-[0-9a-f]{12}\./,'.'),k)
     expectedMedia.push(path.slice(2))
  }
  assert.deepEqual(names.filter(k=>k.startsWith('media/')),expectedMedia.sort(),'Unreferenced media')
  assert(!page.includes('__ASSET_')&&!page.includes('<!--GAME-->'))
  const js=bytes(game).toString()
  assert(!/window\.(?:game|run|session|film|ready|showcase|preview)\s*=|__DEV__/.test(js),'Development entry found in browser package')
  for(const s of [page,js]){
    assert(!/gh[pousr]_[0-9A-Za-z_]{28,}|github_pat_[0-9A-Za-z_]{35,}|-----BEGIN [^-\n]*PRIVATE KEY-----|[A-Z]:[\\/]Users[\\/]/i.test(s),'Unexpected data in browser package')
  }
  const size=names.reduce((n,k)=>n+lstatSync(file(k)).size,0)
  return {version:config.version,names,digests,size}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {version,names,size}=check()
 console.log('Verified',version,names.length,'files,',size,'bytes')
}
