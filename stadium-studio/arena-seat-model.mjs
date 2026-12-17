import * as T from 'three';

/**
 * Molded polypropylene stadium seat. Meter scale, grounded at y=0,
 * front toward -Z. Use a standard material with vertexColors=true to
 * preserve molded-part differences alongside setColorAt() seat colors.
 */
export function makeSeatGeometry(detail='medium'){
 const positions=[],colors=[],indices=[];
 const vert=(p,c)=>{const index=positions.length/3;positions.push(...p);colors.push(c,c,c);return index;};
 const q=(a,b,c,d,flip=false)=>indices.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));
 const shell=(grid,extrusion,front,back,edge,flip)=>{
  const rows=grid.length,cols=grid[0].length;
  const offset=p=>p.map((v,k)=>v+extrusion[k]);
  const a=grid.map(row=>row.map(p=>vert(p,front)));
  const b=grid.map(row=>row.map(p=>vert(offset(p),back)));
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
   q(a[j][i],a[j][i+1],a[j+1][i+1],a[j+1][i],flip);
   q(b[j][i],b[j][i+1],b[j+1][i+1],b[j+1][i],!flip);
  }
  const rim=(u,v)=>q(vert(u,edge),vert(offset(u),edge),vert(offset(v),edge),vert(v,edge),flip);
  for(let i=0;i<cols-1;i++){rim(grid[0][i],grid[0][i+1]);rim(grid.at(-1)[i+1],grid.at(-1)[i]);}
  for(let j=0;j<rows-1;j++){rim(grid[j][cols-1],grid[j+1][cols-1]);rim(grid[j+1][0],grid[j][0]);}
 };
 const low=detail==='low';
 // Turn down the front edge rather than ending the seat in a flat slab.
 const panSections=low?[[-.262,.397,.209],[.195,.402,.198]]:
  [[-.262,.397,.209],[-.215,.442,.238],[.195,.402,.198]];
 shell(panSections.map(([z,y,w])=>[-1,0,1].map(s=>[s*w,y+.018*s*s,z+(z<0?.028*s*s:0)])),[0,-.038,0],.99,.64,.78,true);
 // The mould hugs the torso; wing tips come forward of the centre.
 const backSections=low?[[.127,.410,.180],[.228,.817,.185]]:
  [[.127,.410,.180],[.186,.617,.235],[.228,.817,.185]];
 shell(backSections.map(([z,y,w],j)=>[-1,0,1].map(s=>[s*w,y-(j===backSections.length-1?.046*s*s:0),z-.049*s*s])),[0,0,.035],.95,.83,.68,true);
 // Dark faceted pedestal rather than a second draw call or separate material.
 const foot=new T.BoxGeometry(.21,.394,.174).toNonIndexed();
 const a=foot.getAttribute('position'),base=positions.length/3;
 for(let i=0;i<a.count;i++){vert([a.getX(i),a.getY(i)+.197,a.getZ(i)+.061],.27);indices.push(base+i);}
 foot.dispose();
 const out=new T.BufferGeometry();
 out.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 out.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 out.setIndex(indices);out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();
 return out;
}
