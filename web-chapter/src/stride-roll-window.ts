/** Delay preparing a new touch when the ball is already rolling where the
 * player asked and will still be reachable after a short unassisted roll. */
export function canLetBallRoll(gap:number,forward:number,lateral:number,ballSpeed:number,headingDot:number,
 relativeForward:number,relativeSide:number,age:number,decel:number,stick:number){
 if(stick<.395||stick>.575||gap<.205||gap>.51||forward<.12||Math.abs(lateral)>.33||
    ballSpeed<.38||headingDot<.90||age>.175)return false
 const t=.105
 const ahead=forward+relativeForward*t-.5*decel*t*t
 const side=lateral+relativeSide*t
 // Don't leave it under the stride, drifting to the other foot, or too far
 // to make the next touch. There is deliberately no minimum time lockout.
 return ahead>.18&&ahead<.47&&Math.abs(side)<.32&&ahead*ahead+side*side<.51*.51
}

/** In the slow walk, don't prepare a second touch while a useful first
 * touch is visibly rolling. This is a preparation gate, not a ball force.
 * Never use gait phase as a timer: a changed thumb bypasses this gate. */
export function canWalkBetweenTouches(gap:number,forward:number,lateral:number,ballSpeed:number,headingDot:number,
 relativeForward:number,relativeSide:number,age:number,decel:number,stick:number){
 if(stick<.165||stick>.34||gap<.205||gap>.46||forward<.125||Math.abs(lateral)>.25||
    ballSpeed<.18||headingDot<.91||age>.21)return false
 const t=.14
 const ahead=forward+relativeForward*t-.5*decel*t*t
 const side=lateral+relativeSide*t
 return ahead>.18&&ahead<.39&&Math.abs(side)<.24&&ahead*ahead+side*side<.46*.46
}
