import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
globalThis.self=globalThis
const g=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync('humanoid/out/Yanis-Runtime.glb')).buffer,'')
import {fit,standard,small,tall} from './fit.js'
import assert from 'node:assert/strict'
const targets={TourG:360,TourD:-360,PivotG90:90,PivotD90:-90,PivotG180:180,PivotD180:-180}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
for(const cfg of [standard,small,tall]){
 const rig=fit(g,cfg)
 const pos=name=>rig.model.getObjectByName(name).getWorldPosition(new T.Vector3())
 for(const [name,target] of Object.entries(targets)){
  const end=rig.clips.find(c=>c.name===name).duration
  const frames=Math.round(end*60),sum=[0,0],prev=[]
  let gap=Infinity,split=0,air=0
  for(let i=0;i<=frames;i++){
   const {heights}=rig.sample(name,end*i/frames)
   air=Math.max(air,Math.min(...heights))
   gap=Math.min(gap,pos('FootL').distanceTo(pos('FootR')))
   rig.contacts.forEach((markers,j)=>{
    const point=k=>markers.find(m=>m.name===k).point(new T.Vector3())
    const v=point('Pointe').sub(point('Talon'))
    const angle=Math.atan2(v.x,v.z)
    if(i)sum[j]+=wrap(angle-prev[j])*180/Math.PI
    prev[j]=angle
   })
   split=Math.max(split,Math.abs(sum[0]-sum[1]))
  }
  assert(sum.every(angle=>Math.abs(angle-target)<0.1))
  assert(gap>0.20&&split<31&&air<0.002)
  console.log(name,...[...sum,gap*100,split,air*1000].map(x=>x.toFixed(2)))
 }
}
