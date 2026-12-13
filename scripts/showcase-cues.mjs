// Use the same animated water contacts as the film camera and the game.
import {Scene} from 'three'
import {shot} from '../src/showcase.js'
import {Dolphins} from '../src/breach.js'
import {Swimmer} from '../src/swimmer.js'
import {cruise,waterY} from '../src/route.js'
import {globals} from '../src/light.js'
const pilot=new Swimmer()
pilot.place(shot.callPose)
const pod=new Dolphins({scene:new Scene(),g:globals({})},{event(){}})
if(!pod.call(pilot,shot.callTime))throw Error('No safe space for the pod')
const times=pod.impacts.slice(0,6).map(({at,slot,scale})=>[shot.jumpStart+at,slot,scale])
let rise=shot.surfaceTime
while(rise<56){
 const [x,y,z]=cruise(rise)
 if(y>waterY(x,z,rise))break
 rise+=.0005
}
console.log(JSON.stringify({times,rise:shot.ascent+rise-shot.surfaceTime,call:shot.jumpStart}))
