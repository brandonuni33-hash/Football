import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from './catalog.mjs';
import {environment,dispose,pitchContract} from './production.mjs';
import {authoredGrounds} from './grounds-art.mjs';
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},createRadialGradient(){return {addColorStop(){}}}})})};
test('art scope is restricted to the three early career venues',()=>{
 assert.deepEqual([...authoredGrounds],['amateur','academy','regional']);
 assert.ok(!authoredGrounds.has('city'));
});
for(const id of authoredGrounds)test('art scene is exportable 3D without changing pitch limits: '+id,()=>{
 const preset=catalog.find(p=>p.id===id);
 const scene=environment({...preset,detail:'low'}, {tree:{width:1,height:1}});
 assert.ok(scene.children.some(x=>x.name.startsWith('Scénographie')));
 assert.equal(pitchContract(preset).bounds.max[0],preset.length/2);
 assert.equal(pitchContract(preset).bounds.max[2],preset.width/2);
 assert.ok(scene.getObjectByName('Détail trees')?.isInstancedMesh);
 assert.ok(scene.getObjectByName('Ombres de contact peintes')?.isInstancedMesh);
 let points=0;scene.traverse(x=>{if(x.geometry)points+=(x.geometry.index?.count??x.geometry.getAttribute('position').count)*(x.isInstancedMesh?x.count:1)/3;});
 assert.ok(points<100000);
 dispose(scene);
});
