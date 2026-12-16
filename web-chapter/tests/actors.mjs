// Exécuter avec node tests/actors.mjs depuis la racine du chapitre.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AnimationMixer, Vector3 } from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

const data=await readFile(new URL('../public/actors/joueurs.glb',import.meta.url))
const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
const body=scene.getObjectByName('Quartier')
assert(body.isSkinnedMesh)
assert.equal(body.skeleton.bones.length,17)
assert.equal(scene.children.filter(o=>o.isSkinnedMesh).length,7)
assert.equal(animations.length,14)
const mixer=new AnimationMixer(scene)
const v=new Vector3()
for(const clip of animations) {
  const action=mixer.clipAction(clip).play()
  let previous, distance=0
  for(let i=0;i<30;i++){
    mixer.setTime(clip.duration*i/30)
    scene.updateMatrixWorld(true)
    body.skeleton.update()
    assert(body.skeleton.boneMatrices.every(Number.isFinite),clip.name)
    const p=scene.getObjectByName('right_foot').getWorldPosition(v)
    if(previous)distance+=previous.distanceTo(p)
    previous=p.clone()
    assert(p.y>-.025&&p.y<1.24,clip.name)
    const head=scene.getObjectByName('head').getWorldPosition(v)
    assert(head.y>1.02&&head.y<1.7,clip.name)
  }
  console.log(clip.name,'OK',distance.toFixed(3),'m')
  if(['run','sprint','walk','pass','shoot','tackle','dribble'].includes(clip.name))assert(distance>.4,clip.name)
  action.stop()
}
