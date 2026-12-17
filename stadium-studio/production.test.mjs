import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,validate} from './catalog.mjs';
import {spec,pitchContract,profiles} from './production.mjs';
test('standard pitch contract coordinates and orientation',()=>{
 const p=pitchContract(spec(catalog.find(x=>x.id==='munich')));
 assert.deepEqual(p.bounds,{min:[-52.5,0,-34],max:[52.5,0,34]});
 assert.deepEqual(p.goals[0],{position:[-52.5,0,0],facing:[1,0,0],width:7.32,height:2.44});
 assert.deepEqual(p.goals[1].facing,[-1,0,0]);
});
for(const [length, expected] of [[32,'3v3'],[55,'5v5'],[70,'7v7'],[105,'11v11']]) test('format '+expected,()=>assert.equal(pitchContract({length,width:16}).format,expected));
test('catalog model values bounded and distinct profiles',()=>{
 for(const item of catalog)assert.equal(validate(spec(item)).id,item.id);
 assert.ok(profiles.low.dpr<profiles.high.dpr);
 for(const invalid of [{rake:45},{gap:NaN},{stands:5},{fill:101}])assert.throws(()=>validate({...catalog[0],...invalid}),/limites/);
});
