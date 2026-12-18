type Ankle={x:number;z:number}
const ease=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)}

/** Preserve anatomical left/right order during slow pivots. The physical
 * supports remain where they are: only root heading budget is restricted.
 * Any direction that opens the stance remains available at full speed. */
export function stanceHeading(old:number,wanted:number,left:Ankle,right:Ankle,blend:number){
 if(blend<.14)return wanted
 const dx=left.x-right.x,dz=left.z-right.z
 const span=(angle:number)=>dx*Math.cos(angle)-dz*Math.sin(angle)
 const from=span(old),to=span(wanted)
 const min=.117*ease((blend-.14)/.77)
 if(to>=min||to>=from)return wanted
 const delta=wanted-old
 // When switching from an authored gait, the original stance itself might
 // be narrow. The next swing can replant while we avoid making it worse.
 if(from<=min)return old+delta*.075
 let lo=0,hi=1
 for(let i=0;i<8;i++){
  const mid=(lo+hi)*.5
  if(span(old+delta*mid)>=min)lo=mid
  else hi=mid
 }
 return old+delta*lo
}


// Restrict only angular motion that increases twist of the *loaded* boot.
// The boot's anchor is never rotated here. The next unloaded leg can take
// a more open heading in the air, releasing the pelvis on the next beat.
export function footLimitedHeading(old:number,wanted:number,shoeYaw:number,weight:number){
 const gap=(angle:number)=>Math.abs(Math.atan2(Math.sin(angle-shoeYaw),Math.cos(angle-shoeYaw)))
 const now=gap(old),next=gap(wanted)
 const maxTwist=.71+.58*(1-ease((weight-.2)/.72))
 if(next<=maxTwist||next<=now)return wanted
 if(now>=maxTwist)return old
 const delta=wanted-old
 let lo=0,hi=1
 for(let i=0;i<8;i++){
  const mid=(lo+hi)*.5
  if(gap(old+delta*mid)<=maxTwist)lo=mid
  else hi=mid
 }
 return old+delta*lo
}
