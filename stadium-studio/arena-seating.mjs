import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeSeatGeometry} from './arena-seat-model.mjs';

const scenes=new WeakMap();
const dummy=new T.Object3D();
const tint=new T.Color();
const front=new T.Vector3();
const frustum=new T.Frustum();
const viewProjection=new T.Matrix4();
const visibleSphere=new T.Sphere();
const LOD={low:{distance:13,max:5},medium:{distance:19,max:8},high:{distance:24,max:11}};

export function beginArenaSeating(root,p,look){
 const quality=LOD[p.detail]??LOD.medium, zones=[];
 const seatShape=makeSeatGeometry(p.detail);
 const seatMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.025});
 // Small non-animated spectator silhouettes. A shared mesh is instanced only in the same near blocks.
 const personShape=new T.BoxGeometry(.30,.48,.23);
 const headShape=new T.IcosahedronGeometry(.106,0);
 const cloth=new T.MeshStandardMaterial({roughness:.96});
 const skin=new T.MeshStandardMaterial({roughness:.9});
 cloth.name='Silhouettes · vêtement';skin.name='Silhouettes · visage';
 seatMaterial.name='Coque moulée et support';
 const seed=(a,b,c)=>{const x=Math.sin(a*727.71+b*23.13+c*142.67)*64582.388;return x-Math.floor(x);};
 function instances(geo,mat,items,name){
  if(!items.length)return null;
  const mesh=new T.InstancedMesh(geo,mat,items.length);
  for(let i=0;i<items.length;i++){
   const [x,y,z,rot,scale,color]=items[i];
   dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.set(...scale);dummy.updateMatrix();
   mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.set(color));
  }
  mesh.name=name;mesh.computeBoundingSphere();return mesh;
 }
 function add({rows,by,band,section,tier,far,seatTint}){
  if(!far||!rows.length)return;
  const near=new T.Group();
  near.name='Sièges et supports · bloc proche';near.userData.ephemeralSeatBlock=true;
  near.visible=false;root.add(near);
  const bounds=new T.Box3();
  for(const row of rows)for(const [a,b] of row.ranges)for(const u of [a,b])for(const offset of [row.da,row.db]){
   const [x,y,z]=by(band,u,offset,row.y);
   bounds.expandByPoint(new T.Vector3(x,y,z)); bounds.expandByPoint(new T.Vector3(x,y+1.12,z));
  }
  if(bounds.isEmpty())return;
  const sphere=bounds.getBoundingSphere(new T.Sphere());
  const createNear=()=>{  const seats=[],people=[],heads=[];
  const baseColor=new T.Color(seatTint??p.color??look.seat), mixed=new T.Color();
  for(const row of rows){
   const {ranges,da,db,y,rr}=row;
   const o=da+(db-da)*.57;
   for(const [a,b] of ranges){
    const l=by(band,a,o,y),r=by(band,b,o,y);
    const count=Math.max(1,Math.floor(Math.hypot(l[0]-r[0],l[2]-r[2])/.54));
    for(let i=0;i<count;i++){
     const v=a+(b-a)*(i+.5)/count;
     const w=by(band,v,o,y), outward=by(band,v,o+.35,y);
     front.set(outward[0]-w[0],0,outward[2]-w[2]).normalize();
     const angle=Math.atan2(front.x,front.z);
     const random=seed(rr+i*.081,section+band*19,tier);
     mixed.copy(baseColor).multiplyScalar(.78+random*.22);
     const occupied=seed(rr+3,section+i/83,band+tier*.3)<p.fill/100;
     seats.push([w[0],y+.011,w[2],angle,[.974+random*.035,1,1],mixed.getHex()]);
     if(occupied&&random>.16){
      const color=look.cloth[Math.floor(random*look.cloth.length)]??'#786959';
      people.push([w[0]-front.x*.11,y+.69,w[2]-front.z*.11,angle,[.93+random*.24,.94+random*.18,1],color]);
      heads.push([w[0]-front.x*.125,y+1.01,w[2]-front.z*.125,angle,[1,1,1],['#b58872','#ad775e','#dda990','#7e5244'][Math.min(3,Math.floor(random*4))]]);
     }
    }
   }
  }

   if(!seats.length)return;
   near.add(instances(seatShape,seatMaterial,seats,'Coques de siège 3D'));
   const a=instances(personShape,cloth,people,'Silhouettes proches · corps'),b=instances(headShape,skin,heads,'Silhouettes proches · têtes');
   if(a&&b)near.add(a,b);
  };
  zones.push({near,far,createNear,centre:sphere.center.clone(),radius:sphere.radius,shown:false,score:0,stamp:0}); }
 const state={zones,quality,selected:new Set(),serial:0,resources:[seatShape,seatMaterial,personShape,headShape,cloth,skin]};
 scenes.set(root,state);
 return {add,finish:()=>{
  if(!zones.length){seatShape.dispose();seatMaterial.dispose();personShape.dispose();headShape.dispose();cloth.dispose();skin.dispose();}
  else if(p.fill===0){personShape.dispose();headShape.dispose();cloth.dispose();skin.dispose();}
  const byMaterial=new Map();
  for(const z of zones){
   const mat=z.far.material;
   if(!byMaterial.has(mat))byMaterial.set(mat,[]);
   byMaterial.get(mat).push(z);
  }
  for(const [mat,batch] of byMaterial){
   const geometry=mergeGeometries(batch.map(z=>z.far.geometry));
   const attribute=new T.BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(1),1);
   attribute.setUsage(T.DynamicDrawUsage);geometry.setAttribute('venueSeatVisible',attribute);
   let offset=0;
   for(const z of batch){
    const count=z.far.geometry.getAttribute('position').count;
    z.attribute=attribute;z.first=offset;z.count=count;
    offset+=count;z.far.geometry.dispose();delete z.far;
   }
   mat.onBeforeCompile=shader=>{
    shader.vertexShader=('attribute float venueSeatVisible; varying float vVenueSeatVisible;\n'+shader.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\nvVenueSeatVisible = venueSeatVisible;');
    shader.fragmentShader=('varying float vVenueSeatVisible;\n'+shader.fragmentShader).replace('#include <alphatest_fragment>','if (vVenueSeatVisible < 0.5) discard;\n#include <alphatest_fragment>');
   };
   mat.customProgramCacheKey=()=> 'stp-far-seat-hide-v1';
   const combined=new T.Mesh(geometry,mat);
   combined.name='Atlas des sièges lointains · lot consolidé';
   root.add(combined);
  }
 }};
}
// Activation is capped and distance/frustum gated, including during OrbitControls motion.
export function updateArenaSeating(root,camera){
 let layer=root, state=layer&&scenes.get(layer);
 if(!state&&root)for(const child of root.children){const found=scenes.get(child);if(found){layer=child;state=found;break;}}
 if(!state)return {near:0,total:0};
 camera.updateMatrixWorld();
 viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 frustum.setFromProjectionMatrix(viewProjection);
 const candidates=[];
 for(const z of state.zones){
  z.score=z.centre.distanceTo(camera.position)-z.radius*.58;
  if(z.score>state.quality.distance+(z.shown?2.3:0))continue;
  visibleSphere.center.copy(z.centre);visibleSphere.radius=z.radius+2.25;
  if(frustum.intersectsSphere(visibleSphere))candidates.push(z);
 }
 candidates.sort((a,b)=>a.score-b.score);
 state.selected.clear();state.serial++;
 for(const z of candidates.slice(0,state.quality.max))state.selected.add(z);
 for(const z of state.zones){
  const show=state.selected.has(z);
  if(show){
   z.stamp=state.serial;
   if(!z.near.children.length)z.createNear();
  }
  if(show!==z.shown){
   z.near.visible=show;z.shown=show;
   z.attribute.array.fill(show?0:1,z.first,z.first+z.count);
   z.attribute.addUpdateRange(z.first,z.count);z.attribute.needsUpdate=true;
  }
 }
 const cache=state.zones.filter(z=>z.near.children.length);
 if(cache.length>state.quality.max*2){
  const old=cache.filter(z=>!z.shown).sort((a,b)=>a.stamp-b.stamp);
  for(const z of old.slice(0,cache.length-state.quality.max*2)){
   for(const node of z.near.children)node.dispose?.();
   z.near.clear();
  }
 }
 return {near:state.selected.size,total:state.zones.length};
}

export function disposeArenaSeatCache(root){
 if(!root)return;
 const layers=[root,...root.children];
 for(const layer of layers){
  const state=scenes.get(layer);
  if(!state)continue;
  // Production disposal already covers any resources attached to live meshes.
  const used=new Set();
  for(const z of state.zones)for(const obj of z.near.children){used.add(obj.geometry);used.add(obj.material);}
  for(const r of state.resources)if(!used.has(r))r.dispose();
  scenes.delete(layer);
 }
}
