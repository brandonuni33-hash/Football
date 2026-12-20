import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Group, Object3D, Vector3 } from 'three'
import { BALL_ENVIRONMENT_GROUPS, configureLimbCollisionGroups, LimbColliders, type LimbPart } from '../src/limb-colliders'
import { BALL_RADIUS, bootSurface } from '../src/contact-target'

await R.init()

function actor(x=0) {
  const root=new Group()
  root.position.x=x
  for(const side of [1,-1] as const) {
    const prefix=side===1?'left_':'right_'
    const thigh=new Object3D(), shin=new Object3D(), foot=new Object3D()
    thigh.name=prefix+'upper_leg'
    shin.name=prefix+'lower_leg'
    foot.name=prefix+'foot'
    thigh.position.set(side*.28,.83,0)
    shin.position.set(0,-.35,0)
    foot.position.set(0,-.35,0)
    root.add(thigh); thigh.add(shin); shin.add(foot)
  }
  return root
}
function fixture(){
  const world=new R.World({x:0,y:0,z:0})
  world.timestep=1/60
  world.maxCcdSubsteps=4
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false))
  const ball=world.createCollider(R.ColliderDesc.ball(BALL_RADIUS).setMass(.43).setRestitution(.48),body)
  configureLimbCollisionGroups(world,ball)
  return {world,body,ball}
}
const target:Record<LimbPart,{y:number,z:number}> = {
  boot:{y:.099,z:.082},shin:{y:.305,z:0},thigh:{y:.655,z:0},
}
for(const shift of [0,3]) for(const side of [1,-1] as const) for(const [part,{y,z}] of Object.entries(target)) {
  test(`90 m/s CCD ball is blocked by actor ${shift?'2':'1'} ${side===1?'left':'right'} ${part}`,()=>{
    const {world,body,ball}=fixture()
    const first=new LimbColliders(world,actor()), second=new LimbColliders(world,actor(3))
    const limbs=shift?second:first
    const relevant=limbs.colliders.find(x=>x.part===part && x.side===side)!
    relevant.shape.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
    const queue=new R.EventQueue(true), x=shift+side*.28
    body.setTranslation({x:x+side*.48,y,z},true)
    body.setLinvel({x:-side*90,y:0,z:0},true)
    let hit=false
    try {
      for(let i=0;i<4;i++){
        first.publish();second.publish()
        world.step(queue)
        queue.drainCollisionEvents((a,b,start)=>{
          if(start && (a===ball.handle && b===relevant.shape.handle || b===ball.handle && a===relevant.shape.handle)) hit=true
        })
      }
      assert.ok(hit, 'the selected shape generated a solid contact')
      assert.ok(side*(body.translation().x-x)>.08,'ball did not cross the chosen collider')
      assert.ok(side*body.linvel().x<2,'limb did not create an excessive rebound')
    } finally {queue.free();world.free()}
  })
}
for(const side of [1,-1] as const) for(const surface of ['laces','inside','outside','sole'] as const) {
  test(`boot collider is inset from ${side===1?'left':'right'} ${surface} scripted contact`,()=>{
    const {world,body}=fixture(), root=actor()
    const limbs=new LimbColliders(world,root)
    const foot=root.getObjectByName(side===1?'left_foot':'right_foot')!
    const {pad,normal}=bootSurface(side,surface)
    const centres=foot.localToWorld(pad.clone().addScaledVector(normal,BALL_RADIUS+.001))
    body.setTranslation(centres,true)
    try{
      // Exactly at the authored tangency; any oversized boot moves the ball.
      for(let i=0;i<3;i++){limbs.publish();world.step()}
      assert.ok(new Vector3().copy(body.translation()).distanceTo(centres)<.0005)
    }finally{world.free()}
  })
}
test('reset follows teleport immediately, disabled limb lets the ball pass',()=>{
  const {world,body}=fixture(), root=actor()
  const limbs=new LimbColliders(world,root)
  const boot=limbs.colliders.find(x=>x.side===1 && x.part==='boot')!
  try{
    root.position.x=2
    limbs.reset()
    assert.ok(Math.abs(boot.body.translation().x-2.28)<1e-5)
    limbs.setEnabled(false)
    body.setTranslation({x:2.79,y:.099,z:.082},true)
    body.setLinvel({x:-90,y:0,z:0},true)
    world.step()
    assert.ok(body.translation().x<1.6)
  } finally {world.free()}
})
test('ball still collides with pitch; fixed surfaces cannot pair with limb masks',()=>{
  const {world,body,ball}=fixture()
  const floor=world.createCollider(R.ColliderDesc.cuboid(5,.1,3)
    .setTranslation(0,-.1,0).setCollisionGroups(BALL_ENVIRONMENT_GROUPS))
  const limbs=new LimbColliders(world,actor())
  const limbMask=limbs.colliders[0].shape.collisionGroups()
  const compatible=(a:number,b:number)=>!!(((a>>>16)&(b&0xffff)) && ((b>>>16)&(a&0xffff)))
  try{
    assert.equal(compatible(limbMask,floor.collisionGroups()),false)
    assert.equal(compatible(limbMask,limbMask),false)
    assert.equal(compatible(ball.collisionGroups(),floor.collisionGroups()),true)
    body.setTranslation({x:1,y:.3,z:0},true)
    body.setLinvel({x:0,y:-30,z:0},true)
    world.step()
    assert.ok(body.translation().y>0)
  }finally{world.free()}
})
test('publish follows a turned, mirrored pose without reversing the toe',()=>{
  const {world}=fixture(), root=actor()
  const limbs=new LimbColliders(world,root)
  const boot=limbs.colliders.find(x=>x.side===1 && x.part==='boot')!
  try {
    root.scale.x=-1
    root.rotation.y=Math.PI/2
    root.position.x=.2
    limbs.publish()
    world.step()
    const foot=root.getObjectByName('left_foot')!
    const centre=foot.localToWorld(new Vector3(0,-.033,.063))
    assert.ok(centre.distanceTo(new Vector3().copy(boot.body.translation()))<1e-5)
    const forward=new Vector3(0,0,1).transformDirection(foot.matrixWorld)
    const turned=new Vector3(0,0,1).applyQuaternion(boot.body.rotation())
    assert.ok(turned.dot(forward)>.999)
  }finally{world.free()}
})
for(const [part,y,z] of [['boot',.099,.082],['shin',.305,0],['thigh',.655,0]] as const) {
 test('a moving '+part+' cannot teleport to the opposite side of the ball',()=>{
  const {world,body,ball}=fixture(),root=actor()
  const limbs=new LimbColliders(world,root)
  const l=limbs.colliders.find(x=>x.part===part&&x.side===1)!
  try {
   body.setTranslation({x:.68,y,z},true)
   world.propagateModifiedBodyPositionsToColliders()
   root.position.x=.80
   limbs.publish(true,false,false,ball,true)
   world.step()
   assert.ok(limbs.guards>0,'intermediate collision was found')
   assert.ok(l.body.translation().x<body.translation().x,'limb did not tunnel')
   const contact=ball.shape.contactShape(ball.translation(),ball.rotation(),l.shape.shape,l.body.translation(),l.body.rotation(),.2)
   assert.ok(!contact||contact.distance>=-.006,'residual depth below 6 mm')
  }finally{world.free()}
 })
}
test('a toe turning across the ball is caught between clear endpoint poses',()=>{
 const {world,body,ball}=fixture(),root=actor()
 const foot=root.getObjectByName('left_foot')!
 // Keep the collider centre fixed, leaving only the swept toe.
 function pose(yaw:number){
  foot.rotation.y=yaw
  foot.position.set(-Math.sin(yaw)*.063,-.35,(1-Math.cos(yaw))*.063)
 }
 pose(-.85)
 const limbs=new LimbColliders(world,root),boot=limbs.colliders.find(x=>x.part==='boot'&&x.side===1)!
 try{
  body.setTranslation({x:.28,y:.099,z:.063+.221},true)
  world.propagateModifiedBodyPositionsToColliders()
  const at=boot.body.translation(),a=ball.translation(),q=ball.rotation()
  const endpoint=boot.shape.shape.contactShape(at,boot.body.rotation(),ball.shape,a,q,.03)
  assert.ok(!endpoint||endpoint.distance>=0,'the start is clear')
  pose(.85)
  limbs.publish(true,false,false,ball,true)
  world.step()
  assert.ok(limbs.guards>0,'intermediate toe rotation intercepted')
  assert.ok(new Vector3(0,0,1).applyQuaternion(boot.body.rotation()).x<.7,'toe held before the crossing')
 }finally{world.free()}
})
