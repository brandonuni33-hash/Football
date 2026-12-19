/** Offline-authored comparison layered on the exact LF1 pose. No Rapier or gameplay state. */
export const studyClips=['Marche','Course LF1','Micro-appuis','Transfert de poids']
export const inside=.025
export const sides=['L','R']
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const ease=(t,a,b)=>smooth((t-a)/(b-a))
// Monotonic Hermite slopes: don't stop the pelvis at each authored key.
// Reversals and held endpoints still have zero velocity.
const tangent=(k,i)=>{
 if(i===0||i===k.length-1)return 0
 const [a,x]=k[i-1],[b,y]=k[i],[c,z]=k[i+1]
 const u=(y-x)/(b-a),v=(z-y)/(c-b)
 return u*v>0?2*u*v/(u+v):0
}
const between=(t,keys)=>{
 for(let i=1;i<keys.length;i++) if(t<=keys[i][0]){
  const [a,x]=keys[i-1],[b,y]=keys[i],u=clamp((t-a)/(b-a)),u2=u*u,u3=u2*u
  return (2*u3-3*u2+1)*x+(u3-2*u2+u)*(b-a)*tangent(keys,i-1)+(-2*u3+3*u2)*y+(u3-u2)*(b-a)*tangent(keys,i)
 }
 return keys.at(-1)[1]
}
const phaseBump=t=>Math.sin(Math.PI*clamp(t))**2
const lane=s=>s==='L'?-inside:inside
export function supportStatus(label,t,variant,dir=1){
 if(variant==='F'&&label==='Transfert de poids'){
  const loaded=dir===1?'L':'R', free=loaded==='L'?'R':'L'
  if(t<.29)return {loaded,free,label:'1 · Charger le pied porteur',support:[loaded,free]}
  if(t<.48)return {loaded,free,label:'2 · Libérer l’autre pied',support:[loaded]}
  if(t<.83)return {loaded,free,label:'3 · Pousser et partir',support:[loaded]}
  if(t<.89)return {loaded:free,free:loaded,label:'4 · Réception sur le nouvel appui',support:[loaded,free]}
  if(t<1.17)return {loaded:free,free:loaded,label:'4 · Réception sur le nouvel appui',support:[free]}
  return {loaded:free,free:loaded,label:'5 · Stabiliser',support:[free,loaded]}
 }
 if(label==='Transfert de poids')return {loaded:null,free:null,label:'Double appui · transfert sur place',support:sides}
 if(label==='Course LF1'){
  const p=(t*1.5)%1
  const support=p<.325?['L']:p>=.5&&p<.825?['R']:[]
  return {loaded:support[0],label:support.length?'Appui de course':'Suspension',support}
 }
 if(label==='Micro-appuis'){
  const p=(t%0.5+.5)%0.5
  const support=p>=.067&&p<=.167?['R']:p>=.333&&p<=.433?['L']:sides
  return {loaded:support.length===1?support[0]:null,label:support.length===1?'Micro-appui':'Double appui',support}
 }
 return {loaded:null,label:'',support:[]}
}
/** Target absolute positions before solving; source ank/hip used by E and locomotion F. */
export function studyPose(label,t,variant,dir,raw,start){
 const keep={hip:[...raw.hip],foot:raw.foot.map(p=>[...p]),roll:0,turn:0,lean:0,arm:0}
 if(!studyClips.includes(label)||!['E','F'].includes(variant))return keep
 for(const [i,s] of sides.entries())keep.foot[i][0]+=lane(s)
 if(variant==='E')return keep
 if(label==='Transfert de poids'){
  // Start centred, load one side, then travel opposite. The rear support is planted
  // until the new foot accepts the weight; each planted ankle holds one world target.
  const port=dir===1?0:1, free=1-port
  const side=(axis)=>axis*dir
  keep.hip=[start.hip[0]+side(between(t,[[0,0],[.12,.012],[.42,.085],[.49,.082],[.83,-.158],[1.14,-.222],[1.42,-.207]])),
   start.hip[1]+between(t,[[0,0],[.12,-.015],[.42,-.072],[.50,-.068],[.66,-.039],[.83,-.063],[1,-.078],[1.35,-.049]]),
   start.hip[2]+between(t,[[0,0],[.25,.004],[.48,.014],[.83,.078],[1.14,.122],[1.42,.133]])]
  const foot=(i,x,y,z)=>[start.foot[i][0]+lane(sides[i])+side(x),start.foot[i][1]+y,start.foot[i][2]+z]
  keep.foot[port]=foot(port,-.218*ease(t,.89,1.17),.043*phaseBump((t-.89)/.28),.125*ease(t,.89,1.17))
  keep.foot[free]=foot(free,-.225*ease(t,.43,.83),.065*phaseBump((t-.29)/.54),.105*ease(t,.43,.83))
  // Deliberate body cues: loading, opposition, then follow-through. Radians.
  keep.roll=side(between(t,[[0,0],[.42,-.073],[.55,.015],[.85,.093],[1.32,.004]]))
  keep.turn=side(between(t,[[0,0],[.43,.055],[.56,-.029],[.85,-.102],[1.33,-.028]]))
  keep.lean=between(t,[[0,0],[.43,.032],[.68,.105],[.87,.071],[1.33,.015]])
  keep.arm=side(between(t,[[0,0],[.34,.05],[.51,.02],[.71,-.19],[.94,-.11],[1.35,0]]))
  return keep
 }
 if(label==='Course LF1'||label==='Micro-appuis'){
  const p=label==='Course LF1'?((t*1.5)%1):((t%0.5+.5)%0.5)/.5
  const sign=(label==='Course LF1'?1:-1)*(p<.5?1:-1), q=(p%0.5)*2
  // Subtle correction only around the existing support, never a new fixed sway.
  const gain=label==='Course LF1'?phaseBump(q/.67):phaseBump((q-.11)/.66)
  keep.hip[0]+=sign*gain*(label==='Course LF1'?.011:.019)
  keep.hip[1]-=gain*(label==='Course LF1'?.004:.010)
  keep.roll=-sign*gain*.025
 }
 return keep
}
