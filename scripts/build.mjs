import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
import {pack} from './codec.mjs'
import {readFileSync as read, writeFileSync as write, mkdirSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dev=process.argv.includes('--dev')
const offline=process.argv.includes('--offline')
const dir='dist/'
mkdirSync(dir+'media',{recursive:true})
const sha=data=>createHash('sha256').update(data).digest('hex')
const hash=data=>sha(data).slice(0,12)
const compile=async(entry,settings={})=>Buffer.from((await build({entryPoints:[entry],write:false,bundle:true,format:'iife',legalComments:'inline',target:'es2021',minify:!dev,define:{__DEV__:String(dev)},...settings})).outputFiles[0].contents)
const files={},archive=[]
function add(name,type,data){archive.push({name,type,data:Buffer.from(data)})}
const html=read('src/index.html','utf8')
const css=await compile('src/styles.css',{external:['__ASSET_*']})
const js=await compile('src/main.js')
function asset(file,data){
 const name='media/'+file.replace(/\.([^.]+)$/, '-'+hash(data)+'.$1')
 write(dir+name,data)
 return './'+name
}
const manifest=new Set()
const credits=read('CREDITS.txt','utf8')
const content=[sha(js),sha(css),sha(html),sha(credits)]
for(const name of readdirSync('assets').sort()){
 if(!/\.(webp|avif|png|reef|woff2|ogg|mp3|jpg)$/.test(name))continue
 const data=read('assets/'+name)
 content.push([name,sha(data)])
 const mime=({webp:'image/webp',avif:'image/avif',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',ogg:'audio/ogg',mp3:'audio/mpeg'})[name.split('.').pop()]||'application/octet-stream'
 if(offline){
   if(name!=='waves.png')add(name,mime,data)
 }else{
   files[name]=asset(name,data)
   manifest.add(files[name].slice(8))
 }
}
const version=hash(JSON.stringify(content))
const page=(style,body)=>html.replace('<!--STYLE-->',()=>style).replace('<!--GAME-->',()=>body)
let url
if(offline){
 add('credits.txt','text/plain',credits)
 add('styles.css','text/css',css)
 add('game.js','text/javascript',js)
 const items=archive.map(({name,type,data})=>[name,type,data.length])
 const header=Buffer.from(JSON.stringify({version,items}))
 const size=Buffer.alloc(4)
 size.writeUInt32LE(header.length)
 const data=gzipSync(Buffer.concat([size,header,...archive.map(o=>o.data)]),{level:9})
 const encoded=Buffer.from(pack(data)).toString('ascii')
 const loader=(await compile('scripts/standalone.js')).toString().replaceAll(/<\/script/gi,'<\\/script')
 const block='<script type="application/octet-stream" id="bundle" data-size="'+data.length+'">'+encoded+'</script>'
 const initial='<style id="initial">body{margin:0;background:#031d2b;color:#fff9ec}#loading{position:fixed;inset:0;display:grid;justify-items:center;align-content:center;gap:20px;background:radial-gradient(ellipse at 50% -20%,#11717a,#08374a 36%,#041d2e 65%,#021420);letter-spacing:.43em;font:19px Georgia,serif}#message{font:13px sans-serif;letter-spacing:.1em;color:#d4e3e4}</style>'
 const file=page(initial,block+'<script>'+loader+'</script>')
 mkdirSync('outputs',{recursive:true})
 write('outputs/Pelagia.html',file)
 console.log('Standalone HTML',Buffer.byteLength(file),'bytes')
}else{
 const style=css.toString().replaceAll(/__ASSET_([a-z0-9.-]+)__/gi,(_,k)=>files[k])
 const data=JSON.stringify({files,version,standalone:false}).replaceAll('<','\\u003c')
 const config='<script>window.PELAGIA='+data+';</script>'
 url=asset('game.js',js)
 manifest.add(url.slice(8))
 write(dir+'index.html',page('<style>'+style+'</style>',config+'<script src="'+url+'"></script>'))
 write(dir+'.nojekyll','')
 write(dir+'credits.txt',credits)
 const list=['.nojekyll','credits.txt','index.html',...Array.from(manifest,s=>'media/'+s)].sort()
 write(dir+'SHA256SUMS',list.map(filename=>sha(read(dir+filename))+'  '+filename).join('\n')+'\n')
 // Remove only generated, superseded hashes. Keep unexpected files visible to the publisher.
 const {unlinkSync}=await import('node:fs')
 for(const f of readdirSync(dir+'media'))if(/-[a-f0-9]{12}\.[a-z0-9]+$/.test(f)&&!manifest.has(f))unlinkSync(dir+'media/'+f)
}
console.log('Pelagia',version,offline?'standalone':url,'(',content.length-4,'assets )')
