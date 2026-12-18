import {Vector3} from 'three'
// Bind once to actual shoe vertices. No new runtime bones or physics impulses.
export const zones={
 Talon:[.124,.003,-.077,'26'], 'Avant-pied':[.151,.002,.087,'26'],
 Pointe:[.162,.047,.154,'24'], Intérieur:[.094,.058,.046,'24'],
 Extérieur:[.202,.058,.065,'24'], 'Cou-de-pied':[.148,.105,.066,'24'],
 Semelle:[.146,.016,.025,'25']
}
export function bootMarkers(meshes){
 const p=new Vector3()
 return [1,-1].map(side=>Object.entries(zones).map(([name,[x,y,z,part]])=>{
  const target=new Vector3(x*side,y,z)
  let distance=Infinity,mesh,index
  for(const m of meshes)if(m.name.startsWith(part)){
   for(let j=0;j<m.geometry.attributes.position.count;j++){
    const d=p.fromBufferAttribute(m.geometry.attributes.position,j).applyMatrix4(m.matrixWorld).distanceToSquared(target)
    if(d<distance){distance=d;mesh=m;index=j}
   }
  }
  if(!mesh||distance>.05**2)throw Error('Repère hors chaussure '+name)
  return {name,index,mesh,point(out){return mesh.getVertexPosition(index,out).applyMatrix4(mesh.matrixWorld)}}
 }))
}
