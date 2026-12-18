import type {Side} from './contact-target'
export type StepTarget={side:Side;x:number;y:number;z:number;yaw:number;weight:number;hip:number;shoulder:number}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
const angle=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export class CloseStep {
 phase=0
 count=0
 private x=0
 private z=0
 private yaw=0
 private turn=0
 private side:Side=1
 private cool=0
 private intentYaw=0
 private inputSeen=false
 private intentAge=0
 reset(){this.phase=this.cool=this.count=0;this.inputSeen=false;this.intentAge=0}
 sample(dt:number,px:number,pz:number,heading:number,sx:number,sz:number,speed:number,gap:number,blocked:boolean){
  if(this.phase>0){
   this.phase+=dt
   if(this.phase>=.27){this.phase=0;this.cool=.105}
  }
  this.cool=Math.max(0,this.cool-dt)
  const mag=Math.hypot(sx,sz)
  const desired=mag>.125?Math.atan2(sx,sz):heading
  const delta=angle(desired,heading)
  this.intentAge=Math.max(0,this.intentAge-dt)
  if(mag<=.125){this.inputSeen=false;this.intentAge=0}
  else if(!this.inputSeen||Math.abs(angle(desired,this.intentYaw))>.31){
   this.inputSeen=true;this.intentYaw=desired;this.intentAge=.095
  }
  if(!this.phase&&!this.cool&&!blocked&&this.intentAge>0&&mag>.15&&mag<.57&&speed<2.1&&gap<.69&&Math.abs(delta)>.38&&Math.abs(delta)<2.06){
   this.phase=dt;this.intentAge=0;this.count++;this.turn=Math.max(-1.06,Math.min(1.06,delta))
   this.side=this.turn<0?-1:1
   this.yaw=heading+this.turn*.76
   const spread=.131,advance=.122
   this.x=px+Math.sin(this.yaw)*advance+Math.cos(this.yaw)*spread*this.side
   this.z=pz+Math.cos(this.yaw)*advance-Math.sin(this.yaw)*spread*this.side
  }
  if(!this.phase||blocked||gap>.78||mag>.61||speed>2.32){
   if(blocked||mag>.61||speed>2.32){this.phase=0;this.cool=.07}
   return
  }
  const p=this.phase
  const weight=smooth(p/.07)*(1-smooth((p-.174)/.096))
  return {side:this.side,x:this.x,z:this.z,y:.081+Math.sin(Math.PI*clamp(p/.118))*.066,
   yaw:this.yaw,weight,
   hip:this.turn*.13*smooth((p-.08)/.10)*(1-smooth((p-.175)/.09)),
   shoulder:-this.turn*.09*smooth((p-.120)/.08)*(1-smooth((p-.185)/.085))}
 }
 bodyTempo(){return this.phase? .42+.58*smooth((this.phase-.053)/.105):1}
}
