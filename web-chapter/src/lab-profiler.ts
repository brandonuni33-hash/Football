/** Local QA only. No upload, per-frame allocations, or blocking GPU reads. */
const buckets=4096, resolution=4
class Histogram {
 private bins=new Uint32Array(buckets)
 count=0;total=0
 add(ms:number){
  if(!Number.isFinite(ms)||ms<0)return
  this.count++;this.total+=ms;this.bins[Math.min(buckets-1,Math.floor(ms*resolution))]++
 }
 reset(){this.bins.fill(0);this.count=this.total=0}
 read(){
  if(!this.count)return null
  let sum=0,p50=-1,p95=-1,p99=-1,slow=0
  const n=Math.max(1,Math.ceil(this.count*.01))
  for(let i=0;i<buckets;i++){
   sum+=this.bins[i]
   if(sum>=this.count*.50&&p50<0)p50=i/resolution
   if(sum>=this.count*.95&&p95<0)p95=i/resolution
   if(sum>=this.count*.99&&p99<0)p99=i/resolution
   const take=Math.min(this.bins[i],Math.max(0,sum-(this.count-n)))
   slow+=take*Math.max(.125,(i+.5)/resolution)
  }
  return {samples:this.count,meanMs:this.total/this.count,p50Ms:p50,p95Ms:p95,p99Ms:p99,
   slowestOnePercentMeanMs:slow/n}
 }
}
export const sections=['raf','frame','cpu','simulation','input','rapier','city','locomotion','dribbleEtContact','contactMatrices','rapierColliders','poseInterpolation','retarget','ik','astraAnimation','astraShoe','hud','webglSubmit','gpu','pointer'] as const
export type Section=typeof sections[number]
export type Mark={start():number;end(section:Section,start:number):void}
const modes=['normal','no-webgl','no-scene','no-tick','no-rapier','proxy','no-ik','no-anim','no-soles','no-colliders','no-hud','no-input','no-dribble'] as const
export type Isolation=typeof modes[number]
type GpuExtension={TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number}
const perf=performance as Performance&{memory?:{usedJSHeapSize:number;totalJSHeapSize:number;jsHeapSizeLimit:number}}
export class LabProfiler implements Mark {
 mode:Isolation='normal'
 active=false;done=false;interrupted=false
 private startAt=0;private lastFrame=0;private lastRaf=0;private lastWindow=0;private gpuCount=0;private gpuDropped=0
 private horizon=600_000;private windows:{at:number;frames:number;raf:number;heap:number|null}[]=[]
 private hist=Object.fromEntries(sections.map(k=>[k,new Histogram()])) as Record<Section,Histogram>
 private beginFrameCount=0;private beginRafCount=0
 private ext:GpuExtension|null=null
 private q:WebGLQuery[]=[];private running:WebGLQuery|null=null
 private maxHeap=0
 constructor(private gl:WebGL2RenderingContext){this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2') as GpuExtension|null}
 start(){return this.active?performance.now():-1}
 add(section:Section,ms:number){if(this.active)this.hist[section].add(ms)}
 end(section:Section,start:number){if(start>=0&&this.active)this.hist[section].add(performance.now()-start)}
 restart(mode:Isolation='normal',seconds=600){
  this.stop()
  this.mode=mode;this.active=true;this.done=false;this.interrupted=false;this.startAt=0;this.lastRaf=this.lastFrame=this.lastWindow=0
  this.gpuCount=this.gpuDropped=this.beginFrameCount=this.beginRafCount=this.maxHeap=0
  this.horizon=Math.max(3,Math.min(seconds,600))*1000
  this.windows=[]
  for(const name of sections)this.hist[name].reset()
 }
 stop(){
  this.active=false
  if(this.running&&this.ext)this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
  if(this.running)this.gl.deleteQuery(this.running)
  this.running=null
  for(const q of this.q)this.gl.deleteQuery(q)
  this.q.length=0
 }
 interrupt(){if(this.active){this.interrupted=true;this.stop()}}
 onRaf(now:number){
  if(!this.active)return
  if(!this.startAt){this.startAt=this.lastWindow=now;this.lastRaf=now}
  if(now>this.lastRaf&&this.lastRaf)this.hist.raf.add(now-this.lastRaf)
  this.lastRaf=now
  if(now-this.lastWindow>=10_000)this.saveWindow(now)
  if(now-this.startAt>=this.horizon){if(now>this.lastWindow)this.saveWindow(now);this.done=true;this.stop()}
 }
 private saveWindow(now:number){
  const sec=(now-this.lastWindow)/1000,heap=perf.memory?.usedJSHeapSize??null
  this.windows.push({at:(now-this.startAt)/1000,frames:(this.hist.frame.count-this.beginFrameCount)/sec,raf:(this.hist.raf.count-this.beginRafCount)/sec,heap})
  this.beginFrameCount=this.hist.frame.count;this.beginRafCount=this.hist.raf.count;this.lastWindow=now
  this.maxHeap=Math.max(this.maxHeap,heap??0)
 }
 onFrame(now:number){if(this.active&&this.lastFrame&&now>this.lastFrame)this.hist.frame.add(now-this.lastFrame);if(this.active)this.lastFrame=now}
 gpuStart(){
  if(!this.active||!this.ext)return
  this.gpuCount++
  if(this.gpuCount%24)return
  const {gl,ext}=this
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
   for(const q of this.q)gl.deleteQuery(q)
   this.gpuDropped+=this.q.length;this.q.length=0;return
  }
  while(this.q.length&&gl.getQueryParameter(this.q[0],gl.QUERY_RESULT_AVAILABLE)){
   const q=this.q.shift()!
   this.hist.gpu.add(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
   gl.deleteQuery(q)
  }
  if(this.q.length>=3){this.gpuDropped++;return}
  this.running=gl.createQuery()
  if(this.running)gl.beginQuery(ext.TIME_ELAPSED_EXT,this.running)
 }
 gpuEnd(){if(this.running&&this.ext){this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);this.q.push(this.running);this.running=null}}
 report(gfx:unknown){
  const cells=Object.fromEntries(sections.map(k=>[k,this.hist[k].read()]))
  const fps=(ms:number|undefined)=>ms&&ms>0?1000/ms:null
  return {mode:this.mode,done:this.done,interrupted:this.interrupted,seconds:Math.max(0,(this.lastRaf-this.startAt)/1000),
   fpsAverage:fps(cells.frame?.meanMs),fps1PercentLow:fps(cells.frame?.slowestOnePercentMeanMs),rafAverage:fps(cells.raf?.meanMs),
   gpuTimerAvailable:!!this.ext,gpuDropped:this.gpuDropped,heapAvailable:!!perf.memory,
   peakHeapBytes:perf.memory?this.maxHeap:null,memoryNote:'Memory, where available, is JS heap sampled every 10 seconds, not GPU heap nor allocations by function.',
   ms:cells,windows:this.windows,gfx,environment:{ua:navigator.userAgent,dpr:devicePixelRatio,w:innerWidth,h:innerHeight}}
 }
}
export function attachProfiler(p:LabProfiler,summary:()=>unknown,onMode:(mode:Isolation)=>void){
 const bar=document.createElement('div')
 bar.id='perf-lab';bar.style.cssText='position:fixed;z-index:25;left:2%;bottom:21%;padding:6px;border-radius:8px;background:#111b26;color:white;max-width:96vw;font:12px system-ui;touch-action:manipulation'
 const select=document.createElement('select')
 const labels=['Normal','Sans envoi WebGL','WebGL vide','Simulation en pause','Sans pas Rapier','Rig proxy','Sans IK visible','Sans clips visibles','Sans correction visuelle semelle','Sans mise à jour colliders','Sans HUD','Sans entrée joueur','Sans conduite du joueur']
 modes.forEach((v,i)=>select.appendChild(new Option(labels[i],v)))
 const start=document.createElement('button');start.textContent='Mesurer 10 min'
 const brief=document.createElement('button');brief.textContent='Mesurer 20 s'
 const out=document.createElement('button');out.textContent='Exporter JSON'
 const state=document.createElement('span');state.style.padding='0 6px'
 const begin=(sec:number)=>{const mode=select.value as Isolation;p.restart(mode,sec);onMode(mode);state.textContent='Mesure en cours'}
 start.onclick=()=>begin(600);brief.onclick=()=>begin(20)
 select.onchange=()=>{p.stop();p.mode=select.value as Isolation;onMode(p.mode);state.textContent='Diagnostic uniquement'}
 out.onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(summary(),null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='STP-performance.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 bar.append(select,start,brief,out,state);document.body.appendChild(bar)
 return (fps:number)=>{state.textContent=p.interrupted?'Interrompue : onglet masqué':p.done?'Mesure terminée':p.active?`Mesure · ${fps} i/s`:'Diagnostic prêt'}
}
