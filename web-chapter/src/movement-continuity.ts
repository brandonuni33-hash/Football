import {MathUtils} from 'three'
const {clamp,smoothstep}=MathUtils
/** A single locomotion layer: do not duck the authored arm/torso cycle
 * to zero for a prepared step; let the lower-body IK own the contact. */
export class ContinuityBlend {
 weight=0
 reset(){this.weight=0}
 sample(dt:number,carrying:boolean,speed:number,contactWeight:number){
  const wanted=carrying?smoothstep(speed,.14,.95)*(.67-.17*contactWeight):0
  this.weight=MathUtils.damp(this.weight,wanted,wanted<this.weight?10:14,dt)
  return this.weight
 }
}
/** Short steps can still change course; fade only the correction in,
 * never rephase the root locomotion clock to make a contact happen. */
export function continuousPhaseAdvance(dt:number,distance:number,stride:number){
 return clamp(distance/Math.max(.001,stride),0,dt*2.52)
}
