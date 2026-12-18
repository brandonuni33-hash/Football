/** Rendering policy only: does not change the rate or state of gameplay. */
export class LabPacing {
  scale=1
  private good=0
  private bad=0
  private plateau=0
  reset(){this.scale=1;this.good=this.bad=this.plateau=0}
  observe(fps:number,missRatio:number,mobile=false,quietHalfRate=false){
    // A regular ~33 ms cadence with ample main-thread headroom is a
    // reason to stop chasing 60 by degrading the image. This is a
    // quality probe, not proof of a browser cap or GPU headroom.
    if(mobile&&quietHalfRate){
      this.bad=this.good=0
      if(++this.plateau>=3){
        this.plateau=0
        this.scale=Math.min(1,Math.round((this.scale+.06)*100)/100)
      }
      return this.scale
    }
    this.plateau=0
    const overloaded=fps<(mobile?54:49)||missRatio>(mobile?.15:.22)
    const stable=fps>=(mobile?58:56)&&missRatio<.055
    this.bad=overloaded?this.bad+1:0
    this.good=stable?this.good+1:0
    if(this.bad>=(mobile&&fps<46?1:2)){
      this.bad=0
      this.scale=Math.max(.65,Math.round((this.scale-(mobile?.12:.10))*100)/100)
    }else if(this.good>=(mobile?8:5)){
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
