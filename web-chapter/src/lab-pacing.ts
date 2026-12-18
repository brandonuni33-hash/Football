/** Rendering policy only: does not change the rate or state of gameplay. */
export class LabPacing {
  scale=1
  private good=0
  private bad=0
  reset(){this.scale=1;this.good=this.bad=0}
  observe(fps:number,missRatio:number){
    const overloaded=fps<49||missRatio>.22
    const stable=fps>=56&&missRatio<.055
    this.bad=overloaded?this.bad+1:0
    this.good=stable?this.good+1:0
    if(this.bad>=2){
      this.bad=0
      this.scale=Math.max(.65,Math.round((this.scale-.10)*100)/100)
    }else if(this.good>=5){
      this.good=0
      this.scale=Math.min(1,Math.round((this.scale+.05)*100)/100)
    }
    return this.scale
  }
}

/** Don't consume one-shot button presses on a frame with no simulation step. */
export function driveLabSteps<I>(available:number,step:number,sample:()=>I,tick:(input:I)=>void){
  while(available>=step){
    tick(sample())
    available-=step
  }
  return available
}
