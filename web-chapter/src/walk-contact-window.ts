/** Ball-first test: if current travel will still give the walking player a
 * reachable ball on the next step, don't turn that step into a kick.
 * Used to gate preparation only, never as a replacement for Rapier. */
export function walkCanContinue(
 gap:number,ahead:number,across:number,playerAlong:number,playerAcross:number,
 ballAlong:number,ballAcross:number,speed:number,decel:number,age:number,limit=.30,window=.14
){
 if(gap<.206||gap>.49||ahead<.13||Math.abs(across)>.29||ballAlong<.14||speed<.16||
    ballAlong/speed<.83||age>limit)return false
 const t=Math.min(window,speed/Math.max(.001,decel))
 const roll=t*(1-.5*decel*t/speed)
 const nextAhead=ahead+ballAlong*roll-playerAlong*window
 const nextAcross=across+ballAcross*roll-playerAcross*window
 return nextAhead>.166&&Math.abs(nextAcross)<.285&&nextAhead*nextAhead+nextAcross*nextAcross<.47*.47
}
