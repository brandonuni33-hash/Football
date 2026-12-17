import test from 'node:test';import assert from 'node:assert/strict';import {catalog,layout,validate} from './catalog.mjs';
for(const p of catalog)test(p.id,()=>{assert.equal(validate(p),p);const a=layout(p);assert.ok(a.length>100);assert.deepEqual(a,layout(p));for(const b of a){assert.ok([b.x,b.y,b.z,b.w,b.h,b.d,b.angle].every(Number.isFinite));assert.ok(b.w>0&&b.h>0&&b.d>0);} });
test('unique ids',()=>assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length));
test('invalid dimensions',()=>assert.throws(()=>layout({...catalog[0],length:0})));
test('invalid rows',()=>assert.throws(()=>layout({...catalog[0],rows:1})));
