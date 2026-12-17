import {Object3D} from 'three'
// Keep the fixed-step simulation untouched. Blend only the displayed transforms.
export function poseBuffer(root:Object3D){
 // These roots turn around Y only. XYZ can represent a yaw past ±90° as
 // (π, alternate yaw, π) when quaternion.slerp/copy updates the Euler.
 // The next simulation tick writes Y and would keep the two π rotations.
 // Use a yaw-first Euler for the root; bones keep their authored basis.
 root.rotation.reorder('YXZ')
 const nodes=[root]
 root.traverse(n=>{if(n.type==='Bone')nodes.push(n)})
 const keys=nodes.map(n=>({n,a:n.position.clone(),b:n.position.clone(),q:n.quaternion.clone(),r:n.quaternion.clone()}))
 return {
  save(){for(const k of keys){k.a.copy(k.n.position);k.q.copy(k.n.quaternion)}},
  display(t:number){for(const k of keys){
   k.b.copy(k.n.position);k.r.copy(k.n.quaternion)
   k.n.position.lerpVectors(k.a,k.b,t);k.n.quaternion.slerpQuaternions(k.q,k.r,t)
  }},
  restore(){for(const k of keys){k.n.position.copy(k.b);k.n.quaternion.copy(k.r)}}
 }
}
