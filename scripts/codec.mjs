// Fixed-width, HTML-safe binary encoding. 91² exceeds 2¹³. Each pair carries
// 13 bits, with no markup, ambiguous text encodings or line terminators.
const alphabet=Array.from({length:94},(_,i)=>i+33).filter(n=>n!==38&&n!==60&&n!==62)
export function pack(data){
 const out=new Uint8Array(2*Math.ceil(data.length*8/13))
 let k=0,word=0,bits=0
 function pair(v){
   out[k++]=alphabet[v%91]
   out[k++]=alphabet[(v/91)|0]
 }
 for(let i=0;i<data.length;i++){
   word|=data[i]<<bits
   bits+=8
   if(bits>=13){pair(word&8191);word>>>=13;bits-=13}
 }
 if(bits)pair(word)
 return out
}
export function unpack(text,n){
 if(!Number.isSafeInteger(n)||n<0||text.length!==2*Math.ceil(n*8/13))throw Error('Archive length')
 const map=new Uint8Array(128).fill(255)
 alphabet.forEach((v,i)=>map[v]=i)
 const data=new Uint8Array(n)
 let k=0,word=0,bits=0
 for(let i=0;i<text.length;i+=2){
   const a=map[text.charCodeAt(i)],b=map[text.charCodeAt(i+1)]
   const v=a+91*b
   if(!(a<91&&v<8192))throw Error('Invalid archive symbol')
   word|=v<<bits
   bits+=13
   while(bits>=8&&k<n){data[k++]=word&255;word>>>=8;bits-=8}
 }
 if(k!==n||word!==0)throw Error('Invalid archive padding')
 return data
}
export function entries(bytes){
 const n=new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(0,true)
 const {version,items}=JSON.parse(new TextDecoder().decode(bytes.subarray(4,n+4)))
 let offset=4+n
 const files=new Map()
 for(const [name,type,length] of items){
   if(files.has(name)||!Number.isSafeInteger(length)||length<=0||offset+length>bytes.length)throw Error('Corrupt file '+name)
   files.set(name,{type,data:bytes.subarray(offset,offset+length)})
   offset+=length
 }
 if(offset!==bytes.length)throw Error('Unexpected trailing bytes')
 return {files,version}
}
