import * as T from 'three'
// Read the exported skin attributes, never change the bind geometry.
export function paint(rig,name){
 if(rig.display===name)return
 rig.display=name
 const color=new T.Color(),cold=new T.Color('#172b49'),warm=new T.Color('#27d2bb'),hot=new T.Color('#ffe458')
 for(const m of rig.meshes){
  const g=m.geometry
  if(!m.original)m.original={material:m.material,color:g.getAttribute('color')}
  if(m.material!==m.original.material)m.material.dispose()
  if(!name){
   m.material=m.original.material
   if(m.original.color)g.setAttribute('color',m.original.color)
   else g.deleteAttribute('color')
   continue
  }
  const {skinIndex:ids,skinWeight:weights}=g.attributes
  const colors=new T.BufferAttribute(new Float32Array(ids.count*3),3)
  const included=m.skeleton.bones.map(b=>[name,name+'L',name+'R'].includes(b.name))
  for(let i=0;i<ids.count;i++){
   let amount=0
   for(let j=0;j<4;j++)if(included[ids.getComponent(i,j)])amount+=weights.getComponent(i,j)
   if(amount<.5)color.copy(cold).lerp(warm,amount*2)
   else color.copy(warm).lerp(hot,amount*2-1)
   colors.setXYZ(i,color.r,color.g,color.b)
  }
  g.setAttribute('color',colors)
  m.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide})
 }
}
