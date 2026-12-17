import assert from 'node:assert/strict'
import {createMatch,MATCH_DURATION,type Input} from '../src/sim'
import {buildTeamPlan} from '../src/lab/teamBrain.js'
import {looseBallRole} from '../src/lab/ai.js'
import {createMatchState} from '../src/lab/matchState.js'
import {clearPossession} from '../src/lab/possession.js'
import {resolvePlayerCollisions} from '../src/lab/playerCollisions.js'

const lab=createMatchState()
assert.equal(lab.players.length,6)
assert.equal(lab.goalkeepers.length,2)
const defend=buildTeamPlan(lab,'away')
assert.equal(new Set(defend.matchups.values()).size,3)
assert.equal(new Set(defend.assignments.values()).size,3)
assert.equal(new Set([105,...buildTeamPlan(lab,'home').lanes.values()]).size,3)
clearPossession(lab)
for(const team of ['away','home']){
  assert.equal(lab.players.filter(p=>p.team===team && looseBallRole(lab,p)==='recover').length,1)
}
const [a,b]=lab.players
b.x=a.x;b.y=a.y
assert.ok(resolvePlayerCollisions(lab)>0)
assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>21)
console.log('Team Brain: three lanes, three matchups, one recoverer. Contact separation OK.')

const dt=1/60,idle={x:0,z:0}
for(const mode of ['pass','shoot','shield','feint','oriented','onetouch','call','sprint','pace']){
  const m=await createMatch('Test')
  let maxY=0
  if(mode==='call'){
    m.step(dt,{...idle,call:true})
    assert.equal(m.players[0].calling,true)
    assert.ok(m.events.some(e=>e.type==='call'&&e.player===0))
  } else if(mode==='sprint'||mode==='pace'){
    const p=m.players[0]
    const move={x:1,z:0,sprint:mode==='sprint'}
    m.step(dt,move)
    const v=p.vx
    for(let i=0;i<18;i++)m.step(dt,move)
    assert.ok(v>0&&p.vx>v)
    if(move.sprint)assert.ok(p.vx>5)
    else assert.ok(p.vx<5)
    m.step(dt,{x:-1,z:0})
    assert.ok(p.vx>0)
  } else {
    for(let i=0;i<45;i++){
      const cmd:Input={...idle,aimZ:mode==='oriented'?1:0,shoot:mode==='onetouch'&&i===15}
      m.step(dt,cmd)
    }
    if(mode==='onetouch')assert.equal(m.stats.shots,1)
    else {
      assert.equal(m.owner,0)
      if(mode==='oriented')assert.ok(m.ball.z>.25)
      if(mode==='shield'||mode==='feint'){
        m.step(dt,{...idle,[mode]:true})
        assert.equal(m.players[0].action,mode)
      }
      if(mode==='pass'||mode==='shoot'){
        m.step(dt/2,{...idle,[mode]:true,aimZ:1})
        m.step(dt/2,idle)
        assert.equal(m.players[0].action,mode)
        for(let i=0;i<15;i++){
          m.step(dt,idle)
          maxY=Math.max(maxY,m.ball.y)
        }
        assert.equal(m.owner,-1)
        if(mode==='shoot'){assert.equal(m.stats.shots,1);assert.ok(maxY>.5)}
        else {assert.equal(m.stats.passes,1);assert.ok(m.ball.vz>0)}
      }
    }
  }
  m.dispose()
  console.log(mode,'OK')
}

for(const mode of ['idle','forward','press','team','longshots']){
 const m=await createMatch()
 let events:Record<string,number>={},i=0
 const score=[0,0]
 let minDistance=10
 while(!m.finished && ++i<12000){
  const me=m.players[0], dx=m.ball.x-me.x, dz=m.ball.z-me.z, d=Math.hypot(dx,dz)||1
  const mine=m.owner===0 || [1,2].includes(m.owner) || m.receiving
  const active=!['idle','forward'].includes(mode)
  const x=mode==='idle'?0:mode==='forward'?1:mine?1:dx/d
  const z=!active?0:mine?-me.z/12:dz/d
  m.step(dt,{x,z,sprint:true,call:active&&!(i%30),shoot:active && me.x>(mode==='longshots'?6:9),pass:mode==='team'&&me.x>0&&me.x<9,tackle:active && !mine && d<1.1})
  assert.ok(Object.values(m.ball).every(Number.isFinite))
  for(const p of m.players){
    assert.ok(Number.isFinite(p.x+p.z))
    for(const q of m.players) if(p.id<q.id) minDistance=Math.min(minDistance,Math.hypot(p.x-q.x,p.z-q.z))
  }
  for(const e of m.events){
    events[e.type]=(events[e.type]||0)+1
    if(e.type==='goal') {
      assert.ok(Math.abs(m.ball.x)>16.115&&Math.abs(m.ball.z)<2.23&&m.ball.y<2)
      assert.equal(e.team,m.ball.x>0?0:1)
      score[e.team]++
    }
  }
  assert.deepEqual(m.score,score)
  assert.equal(m.players.filter(p=>p.hasBall).length,m.owner===-1?0:1)
 }
 assert.ok(minDistance>.67)
 assert.ok(m.finished)
 assert.ok(m.elapsed===MATCH_DURATION || score.includes(3))
 assert.equal(events.end,1)
 const last=m.elapsed
 m.step(dt,{...idle,shoot:true})
 assert.equal(m.elapsed,last)
 console.log(JSON.stringify({mode,score,seconds:+m.elapsed.toFixed(2),events,minDistance:+minDistance.toFixed(3),stats:m.stats}))
 if(mode==='idle')assert.ok(score[1]>score[0])
 if(mode==='press')assert.ok(score[0]>score[1] && m.stats.goals && m.stats.tackles)
 if(mode==='team')assert.ok(events.save && events.interception && m.stats.passes)
 m.dispose()
}
// A defender used to push a stationary carrier in a straight line for over 40 seconds.
{
 const m=await createMatch()
 let run=0,longest=0
 for(let i=0;i<60*48;i++){
   m.step(1/60,{x:0,z:0,pass:i===49})
   run=m.owner===0?run+1:0
   longest=Math.max(longest,run)
 }
 console.log('Longest stationary possession',longest/60)
 assert(longest<60*14)
 m.dispose()
}
