import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const file=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync(process.argv[2]||'humanoid/out/Yanis-Runtime.glb')).buffer,'')
const root=file.scene,mix=new T.AnimationMixer(root),meshes=[]
root.updateMatrixWorld(true)
const bands=[['knee',21,.538,.065],['ankle',22,.106,.07],['hip',23,.855,.105],['shoulder',16,1.33,.102],['elbow',15,1.131,.065],['waist',11,1.12,.15]]
root.traverse(m=>{
 if(!m.isSkinnedMesh)return
 const band=bands.find(b=>m.name.startsWith(b[1]))
 if(!band)return
 const g=m.geometry,vs=Array.from({length:g.attributes.position.count},(_,i)=>new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld))
 const edges=[],seen=new Set(),ids=g.index.array
 for(let i=0;i<ids.length;i++){
  const a=ids[i],b=ids[i%3===2?i-2:i+1]
  const key=Math.min(a,b)*vs.length+Math.max(a,b)
  if(seen.has(key))continue
  seen.add(key)
  const l=vs[a].distanceTo(vs[b])
  if(l<.001||Math.abs((vs[a].y+vs[b].y)/2-band[2])>band[3])continue
  edges.push([a,b,l])
 }
 meshes.push({m,band,edges,vs})
})
const stats=Object.fromEntries(bands.map(([n])=>[n,[]]))
for(const c of file.animations){
 mix.stopAllAction();mix.clipAction(c).play()
 for(let j=0;j<12;j++){
  mix.setTime(c.duration*(j+.5)/12);root.updateMatrixWorld(true)
  for(const {m,band,edges,vs} of meshes){
   for(let i=0;i<vs.length;i++)m.getVertexPosition(i,vs[i]).applyMatrix4(m.matrixWorld)
   for(const [a,b,l] of edges)stats[band[0]].push(Math.abs(vs[a].distanceTo(vs[b])/l-1))
  }
 }
}
for(const [n,arr] of Object.entries(stats)){
 arr.sort((a,b)=>a-b)
 console.log(n,arr.length/120,...[Math.sqrt(arr.reduce((a,b)=>a+b*b,0)/arr.length),arr[Math.floor(arr.length*.95)],arr[Math.floor(arr.length*.99)],arr.at(-1)].map(v=>(v*100).toFixed(2)))
}
