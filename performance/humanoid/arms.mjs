import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
globalThis.self=globalThis
const g=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync('humanoid/out/Yanis-Runtime.glb')).buffer,'')
import {fit,standard,small,tall} from './fit.js'
import assert from 'node:assert/strict'
for(const cfg of [standard,small,tall]){
 const rig=fit(g,cfg)
 const pos=name=>rig.model.getObjectByName(name).getWorldPosition(new T.Vector3())
 for(const {name,duration} of rig.clips.filter(c=>/^(Appuis|Tour|Pivot|Feinte)/.test(c.name))){
  let min=180,max=0,clear=Infinity
  const frames=Math.round(duration*60)
  for(let i=0;i<=frames;i++){
   rig.sample(name,duration*i/frames)
   for(const side of ['L','R']){
    const shoulder=pos('UpperArm'+side),elbow=pos('Forearm'+side),wrist=pos('Hand'+side)
    const flex=elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow))*180/Math.PI
    min=Math.min(min,flex);max=Math.max(max,flex)
    clear=Math.min(clear,wrist.distanceTo(pos('Hips')),wrist.distanceTo(pos('Chest')))
   }
  }
  assert(min>40&&max<100&&max-min>14&&clear>.15)
  console.log(name,...[min,max,clear*100].map(x=>x.toFixed(1)))
 }
}
