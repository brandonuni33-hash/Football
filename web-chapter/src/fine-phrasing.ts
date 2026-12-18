import type {Side} from './contact-target'
const clamp=(v:number)=>Math.max(0,Math.min(v,1))
const ease=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
export function fineCueWindow(precision:number,dexterity:number){
 const skill=.55*clamp(precision)+.45*clamp(dexterity)
 return .152+skill*.124
}
export type FineAccent={side:Side|0;weight:number;group:number;pulses:number;hint:number}
export class FinePhrasing {
 readonly pose:FineAccent={side:0,weight:0,group:0,pulses:0,hint:0}
 private start=0
 private after=0
 reset(){this.pose.side=0;this.pose.weight=0;this.pose.group=0;this.pose.pulses=0;this.pose.hint=0;this.start=this.after=0}
 sample(dt:number,active:boolean,lateral:number,beat:number,phase:number,weight:number,clear=false,locked?:Side){
  const o=this.pose
  if(!active||clear){
   this.start=beat;this.after=0
   o.weight*=Math.exp(-dt*22);o.hint*=Math.exp(-dt*22)
   if(o.weight<.012){o.side=0;o.group=0}
   return o
  }
  // Body yaw can catch up with the thumb. Keep its original choice until a
  // deliberate reversal/neutral, rather than starving the accent mid-group.
  if(locked||Math.abs(lateral)>.40){
   const side=locked??(lateral>0?1:-1)
   if(o.side!==side){
    o.side=side;o.group=side===1?3:4;this.start=beat;this.after=0
   }
  }
  if(beat<this.start)this.start=beat
  if(o.group&&beat-this.start>=o.group){
   this.start=beat;this.after=1;o.pulses++
  }
  const cue=o.group&&beat-this.start===o.group-1?ease((phase-.54)/.38):0
  const first=o.group>0&&beat-this.start===0?ease((phase-.12)/.40)*(1-ease((phase-.77)/.22)):0
  const w=Math.max(cue,this.after)*weight
  o.hint+=(first*weight-o.hint)*(1-Math.exp(-dt*20))
  this.after*=Math.exp(-dt*17)
  o.weight+=(w-o.weight)*(1-Math.exp(-dt*(w>o.weight?29:19)))
  return o
 }
}
