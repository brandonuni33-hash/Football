// Run from each web-chapter checkout, using the same inputs.
import {createMatch} from '../src/sim'
import {createMatchState} from '../src/lab/matchState.js'
import {interceptOrReceive} from '../src/lab/movement.js'
import {startPass,startTackle} from '../src/lab/actions.js'
import {clearPossession} from '../src/lab/possession.js'
const round=(x:number)=>Number(x.toFixed(3))
for(const pace of [.34,.75,1]){
 const m=await createMatch()
 let total=0,n=0,reverse=-1
 for(let i=0;i<122;i++){
  m.step(1/60,{x:i<90?pace:-pace,z:0,sprint:pace===1})
  const h=m.players[0]
  if(i>=58&&i<90&&h.hasBall){total+=Math.hypot(m.ball.x-h.x,m.ball.z-h.z);n++}
  if(i>=90&&reverse<0&&h.vx<0)reverse=i-89
 }
 console.log('pace',pace,'samples',n,'distance',round(total/n),'reverse ms',round(reverse*1000/60))
 m.dispose()
}
for(const pressure of [false,true]){
 for(const early of [false,true]){
  const s:any=createMatchState(),h=s.players[0]
  clearPossession(s)
  Object.assign(s.ball,{x:h.x-17,y:h.y,vx:330,vy:0,phase:'pass',targetId:h.id,lastTouchId:s.players[1].id})
  if(pressure)Object.assign(s.players[3],{x:h.x+26,y:h.y})
  Object.assign(h,{receptionIntentMagnitude:.67,receptionIntentX:0,receptionIntentY:1,intentAt:early?-.2:0})
  s.elapsed=0
  if(interceptOrReceive(s)!==h)throw Error('missed reception')
  console.log('touch',pressure,early,'target cm',round(h.orientedTouchDistance*1600/466),'residual vx',round(s.ball.vx))
 }
 for(const speed of [0,150]){
  const s:any=createMatchState(),h=s.players[1]
  if(pressure)Object.assign(s.players[3],{x:h.x+26,y:h.y})
  h.vy=speed
  startPass(s,h.id,s.players[0].id)
  console.log('pass',pressure,speed,'velocity',round(s.ball.vx),round(s.ball.vy))
 }
 for(const side of [-1,1]){
  const s:any=createMatchState(),h=s.players[1],d=s.players[3]
  Object.assign(s.ball,{x:h.x+side*16,y:h.y})
  Object.assign(d,{x:h.x+27,y:h.y,facingX:-1,facingY:0})
  startTackle(s,d.id)
  console.log('duel',side,s.lastEvent)
 }
}
for(const style of ['press','team','tempo','sprint','shield']){
 const results=[]
 for(const reaction of [4,9,15]){
  const m=await createMatch()
  let input:any={x:0,z:0},i=0
  while(!m.finished&&i<12000){
   if(i%reaction===0){
    const h=m.players[0],dx=m.ball.x-h.x,dz=m.ball.z-h.z,d=Math.hypot(dx,dz)||1
    const ours=m.owner>=0&&m.owner<3||m.receiving
    const danger=Math.min(...m.players.slice(3,6).map(p=>Math.hypot(p.x-h.x,p.z-h.z)))
    const slow=style==='tempo'&&ours&&danger<2.8
    input={x:style==='sprint'?1:ours?slow?.66:1:dx/d,z:style==='sprint'?0:ours?-h.z/12:dz/d,sprint:!slow,
     tackle:style!=='sprint'&&!ours&&d<1.1,call:style!=='sprint'&&ours&&!h.hasBall&&!m.receiving,
     pass:style==='team'&&h.hasBall&&danger<2&&h.x<8,shoot:h.hasBall&&h.x>9,shield:style==='shield'&&h.hasBall}
   }
   m.step(1/60,input)
   input.tackle=input.call=input.shoot=input.pass=false
   i++
  }
  if(!m.finished)throw Error('timeout')
  results.push(m.score.join('-'))
  m.dispose()
 }
 console.log(style,results)
}
