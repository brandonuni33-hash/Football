type Vector={x:number;z:number}
export type PassPlayer=Vector&{id:number;vx:number;vz:number}
export type CityPassTarget={id:number;x:number;z:number;distance:number}
export function chooseCityReceiver(ball:Vector,players:readonly PassPlayer[],aim:Vector,explicit:boolean){
 const mag=Math.hypot(aim.x,aim.z)
 const ax=mag>.001?aim.x/mag:1,az=mag>.001?aim.z/mag:0
 let best=-Infinity,target:PassPlayer|undefined
 for(const player of players){
  const dx=player.x-ball.x,dz=player.z-ball.z,d=Math.hypot(dx,dz)
  if(d<.15)continue
  const alignment=(dx*ax+dz*az)/d
  const score=alignment*(explicit?1.65:1.15)-d*(explicit?.028:.06)
  if(score>best){best=score;target=player}
 }
 return target?.id??-1
}
export function leadCityReceiver(ball:Vector,target:PassPlayer):CityPassTarget{
 const t=Math.min(.38,.095+Math.hypot(target.x-ball.x,target.z-ball.z)*.035)
 const tx=Math.max(-15.53,Math.min(15.53,target.x+target.vx*t))
 const tz=Math.max(-7.59,Math.min(7.59,target.z+target.vz*t))
 const dx=tx-ball.x,dz=tz-ball.z,distance=Math.hypot(dx,dz)
 return {id:target.id,x:dx/Math.max(.001,distance),z:dz/Math.max(.001,distance),distance}
}
export function cityPassPace(distance:number){
 // Short ground passes can be cushioned; long passes still need to reach a receiver.
 return Math.max(3.9,Math.min(10.2,3.8+distance*.58))
}
