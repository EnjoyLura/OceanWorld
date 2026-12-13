import {regions} from './route.js'
import {species} from './animals.js'
import {echoes} from './echoes.js'
import {clamp} from './math.js'

const key='pelagia-journey-v1'
export const defaults={quality:'auto',volume:85,env:78,music:62,mute:false,head:true,follow:false,tilt:true,look:100,invert:false,reticle:false,quiet:false}
const valid=(a,max)=>Array.isArray(a)?[...new Set(a.filter(v=>Number.isInteger(v)&&v>=0&&v<max))]:[]
export function sanitize(data){
 const d=data&&typeof data==='object'?data:{}
 const prefs={...defaults}
 for(const k of ['mute','head','follow','tilt','invert','reticle','quiet'])if(typeof d.prefs?.[k]==='boolean')prefs[k]=d.prefs[k]
 for(const k of ['volume','env','music','look'])if(Number.isFinite(d.prefs?.[k]))prefs[k]=clamp(d.prefs[k],k==='look'?30:0,k==='look'?210:100)
 if(['auto','low','mid','high'].includes(d.prefs?.quality))prefs.quality=d.prefs.quality
 const last=Array.isArray(d.last)&&d.last.length===5&&d.last.every(Number.isFinite)&&Math.abs(d.last[0])<=230&&Math.abs(d.last[2]+84)<=267&&d.last[1]>-130&&d.last[1]<4?[...d.last]:null
 const notes=valid(d.notes,echoes.length)
 const log=Array.isArray(d.log)?[...new Set(d.log.filter(v=>typeof v==='string'&&Object.hasOwn(species,v)))]:[]
 return {prefs,last,notes,log,visited:valid(d.visited,regions.length),complete:!!d.complete&&notes.length===echoes.length,
    distance:Number.isFinite(d.distance)?clamp(d.distance,0,1e8):0,seconds:Number.isFinite(d.seconds)?clamp(d.seconds,0,1e8):0}
}
export function loadProgress(){
 try{return sanitize(JSON.parse(localStorage.getItem(key)))}
 catch{return sanitize(null)}
}
export function saveProgress(record){
 try{localStorage.setItem(key,JSON.stringify(record));return true}
 catch{return false}
}
