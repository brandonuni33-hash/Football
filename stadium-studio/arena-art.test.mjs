import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from './catalog.mjs';
import {spec,environment,dispose,pitchContract} from './production.mjs';
import {arenaLooks,arenaSection,arenaDimensions,isArenaStudy} from './arena-art.mjs';
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},createRadialGradient(){return {addColorStop(){}}}})})};
test('tangent paths meet at all eight corners without cracks',()=>{
 for(let i=0;i<8;i++){
  const a=arenaSection(55,40,9,i,1),b=arenaSection(55,40,9,(i+1)%8,0);
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-10);
 }
});
test('photo arenas do not change City or terrain gameplay dimensions',()=>{
 assert.equal(Object.keys(arenaLooks).length,11);
 assert.equal(isArenaStudy('city'),false);
 assert.equal(isArenaStudy('amateur'),false);
 assert.equal(isArenaStudy('toString'),false);
});
for(const p of catalog.filter(p=>isArenaStudy(p.id)))test('production arena budgets and geometry: '+p.id,()=>{
 const preset=spec({...p,detail:'low',fill:78,time:'night'}), layout=arenaDimensions(preset);
 assert.ok(layout.outerX>p.length/2&&layout.outerZ>p.width/2);
 assert.deepEqual(pitchContract(preset).bounds,pitchContract(spec(p)).bounds);
 const scene=environment(preset);
 let triangles=0;
 scene.traverse(o=>{if(!o.geometry)return;const a=o.geometry.getAttribute('position');
  assert.ok(a.count&&a.array.every(Number.isFinite));
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
  triangles+=(o.geometry.index?.count??a.count)/3*(o.isInstancedMesh?o.count:1);
 });
 assert.ok(triangles>=5000,p.id+' '+triangles);
 assert.ok(scene.getObjectByName('Marches de tribune · dalles'));
 assert.ok(scene.getObjectByName('Atlas des sièges lointains · lot consolidé'));
 assert.equal(scene.getObjectByName('Coques de siège 3D'),undefined);
 dispose(scene);
});
