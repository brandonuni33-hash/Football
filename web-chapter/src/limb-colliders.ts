import {BOOT_CORE,bootFrame} from './contact-foundation'
import R from '@dimforge/rapier3d-compat'
import { Object3D, Quaternion, Vector3 } from 'three'
import type { Side } from './contact-target'

// Rapier groups: high 16 bits are memberships; low 16 bits are filters.
// The ball is the only contact partner of a limb; limbs never solve against
// each other or the fixed pitch, and cannot push the actors' locomotion.
const BALL = 0x0001, LIMBS = 0x0002, ENVIRONMENT = 0x0004
const groups = (membership:number, filter:number) => (membership << 16) | filter
export const BALL_GROUPS = groups(BALL, LIMBS | ENVIRONMENT)
export const LIMB_GROUPS = groups(LIMBS, BALL)
export const BALL_ENVIRONMENT_GROUPS = groups(ENVIRONMENT, BALL)

/** Call once on the isolated ball world after creating its pitch/wall colliders.
 * Future fixed environment colliders can use BALL_ENVIRONMENT_GROUPS directly. */
export function configureLimbCollisionGroups(world:R.World, ball:R.Collider) {
  world.forEachCollider(collider => {
    if(collider.handle===ball.handle) collider.setCollisionGroups(BALL_GROUPS)
    else if(!collider.parent() || collider.parent()?.isFixed()) collider.setCollisionGroups(BALL_ENVIRONMENT_GROUPS)
  })
}

export type LimbPart = 'boot' | 'shin' | 'thigh'
type Binding = {
  side:Side
  part:LimbPart
  proximal:Object3D
  distal?:Object3D
  body:R.RigidBody
  shape:R.Collider
}
const up=new Vector3(0,1,0)
const still=new Vector3()
// Convex radius included gives half width .048, sole -.076 and toe .175.
// Each is just inside the corresponding authored bootSurface control point.
export const CAPSULE_RADIUS = {shin:.043,thigh:.058} as const

/** Six solid kinematic shapes fixed to the posed joints of one actor.
 * Pose the animation at the fixed simulation tick, then publish before step.
 * reset() after teleports/reset to avoid giving the ball a fictitious sweep. */
export class LimbColliders {
  readonly colliders: Binding[]=[]
  private readonly a=new Vector3()
  private readonly b=new Vector3()
  private readonly scale=new Vector3()
  private readonly q=new Quaternion()
  private readonly priorRotation=new Quaternion()
  private readonly delta=new Vector3()
  private readonly center=new Vector3()
  private readonly ballTravel=new Vector3()
  private readonly predicted=new Vector3()
  private readonly sweepPoint=new Vector3()
  private readonly sweepBall=new Vector3()
  private readonly sweepRotation=new Quaternion()
  guards=0
  constructor(private readonly world:R.World, private readonly root:Object3D) {
    root.updateWorldMatrix(true,true)
    for(const side of [1,-1] as const){
      const prefix=side===1?'left_':'right_'
      const thigh=root.getObjectByName(prefix+'upper_leg')
      const shin=root.getObjectByName(prefix+'lower_leg')
      const foot=root.getObjectByName(prefix+'foot')
      if(!thigh || !shin || !foot) throw new Error('Missing collision joints: '+prefix)
    }
    for(const side of [1,-1] as const){
      const prefix=side===1?'left_':'right_'
      const thigh=root.getObjectByName(prefix+'upper_leg')!
      const shin=root.getObjectByName(prefix+'lower_leg')!
      const foot=root.getObjectByName(prefix+'foot')!
      this.add(side,'boot',foot)
      this.add(side,'shin',shin,foot)
      this.add(side,'thigh',thigh,shin)
    }
    this.reset()
  }
  private add(side:Side,part:LimbPart,proximal:Object3D,distal?:Object3D) {
    proximal.matrixWorld.decompose(this.a,this.q,this.scale)
    const s=Math.max(.001, Math.min(Math.abs(this.scale.x),Math.abs(this.scale.y),Math.abs(this.scale.z)))
    let desc:R.ColliderDesc
    if(part==='boot'){
      const [x,y,z,bevel]=BOOT_CORE
      desc=R.ColliderDesc.roundCuboid(x*s,y*s,z*s,bevel*s)
    }else{
      const length=distal!.getWorldPosition(this.b).distanceTo(this.a), radius=CAPSULE_RADIUS[part]*s
      // Slight joint overlap closes the knee and the ankle while keeping a
      // round cross section; hip is only the endpoint, not a pelvis hitbox.
      desc=R.ColliderDesc.capsule(Math.max(.02,length*.5-radius*.63),radius)
    }
    const body=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    const shape=this.world.createCollider(desc.setCollisionGroups(LIMB_GROUPS)
      .setRestitution(0).setRestitutionCombineRule(R.CoefficientCombineRule.Min)
      .setFriction(.08).setFrictionCombineRule(R.CoefficientCombineRule.Min),body)
    this.colliders.push({side,part,proximal,distal,body,shape})
  }
  private sync(snap:boolean,sweepBoots=false,matricesReady=false,ball?:R.Collider,continuous=false,checkedGround=false) {
    if(ball){
      this.center.copy(ball.translation())
      this.ballTravel.copy(ball.parent()?.linvel()??still).multiplyScalar(this.world.timestep)
      this.predicted.copy(this.center).add(this.ballTravel)
    }
    if(!matricesReady)this.root.updateWorldMatrix(true,true)
    for(const {part,proximal,distal,body,shape} of this.colliders){
      if(part==='boot'){
        // Decompose removes the reflective axis from model rotations. A boot
        // is symmetric about local X and so mirrors without reversing its toe.
        bootFrame(proximal.matrixWorld,this.a,this.q,this.scale)
      }else{
        this.a.setFromMatrixPosition(proximal.matrixWorld)
        this.b.setFromMatrixPosition(distal!.matrixWorld).sub(this.a)
        this.a.addScaledVector(this.b,.5)
        this.q.setFromUnitVectors(up,this.b.normalize())
      }
      // Preserve the swept volume of the player's low-speed pose instead
      // of teleporting the kinematic shoe or shin past a grounded ball.
      // All correction is applied to limb targets; the ball stays dynamic.
      const current=ball?body.translation():undefined
      const near=current&&ball&&((current.x-this.center.x)**2+(current.y-this.center.y)**2+(current.z-this.center.z)**2<.39||
       this.a.distanceToSquared(this.center)<.39)
      if(near&&current&&ball){
        const ballRotation=ball.rotation(),shape1=shape.shape,ballShape=ball.shape
        this.priorRotation.copy(body.rotation())
        const angle=this.priorRotation.angleTo(this.q)
        if(!continuous&&angle>.19)this.q.slerp(this.priorRotation,1-.19/angle)
        this.delta.copy(this.a).sub(current)
        if(!continuous)this.delta.clampLength(0,part==='boot'?.042:.036)
        this.a.copy(current).add(this.delta)
        if(this.delta.lengthSq()>.000004){
          const hit=shape1.castShape(current,body.rotation(),this.delta,ballShape,this.center,ballRotation,this.ballTravel,.001,1,false)
          if(hit&&hit.time_of_impact>0&&hit.time_of_impact<.998){
            this.a.copy(current).addScaledVector(this.delta,Math.max(0,hit.time_of_impact-.025))
            this.guards++
          }
        }
        // A kinematic boot's intermediate orientation can clip the shell
        // even when both endpoint positions are clear. Probe only larger
        // rotations near the ball, in addition to the linear Rapier cast.
        const appliedAngle=this.priorRotation.angleTo(this.q)
        if((continuous&&angle>.20)||(checkedGround&&appliedAngle>.085)){
          const slices=checkedGround&&!continuous?2:Math.min(8,Math.ceil(angle/.20))
          for(let i=1;i<=slices;i++){
            const t=i/slices
            this.sweepPoint.copy(current).lerp(this.a,t)
            this.sweepBall.copy(this.center).addScaledVector(this.ballTravel,t)
            this.sweepRotation.copy(this.priorRotation).slerp(this.q,t)
            const overlap=ballShape.contactShape(this.sweepBall,ballRotation,shape1,this.sweepPoint,this.sweepRotation,0)
            if(overlap&&overlap.distance<0){
              const free=(i-1)/slices
              this.a.copy(this.sweepPoint.copy(current).lerp(this.a,free))
              this.q.slerp(this.priorRotation,1-free)
              this.guards++
              break
            }
          }
        }
        // Translation casts keep initial orientation. Recheck the *new*
        // boot/tibia rotation separately to stop toe pivots through the shell.
        this.separate(ballShape,ballRotation,shape1,this.predicted)
        if(this.ballTravel.lengthSq()>.000001)this.separate(ballShape,ballRotation,shape1,this.center)
      }
      if(snap&&!near&&!(sweepBoots&&part==='boot')){
        body.setTranslation(this.a,true)
        body.setRotation(this.q,true)
      }
      body.setNextKinematicTranslation(this.a)
      body.setNextKinematicRotation(this.q)
    }
  }
  private separate(ballShape:R.Shape,ballRotation:R.Rotation,limb:R.Shape,at:Vector3){
    const end=ballShape.contactShape(at,ballRotation,limb,this.a,this.q,.004)
    if(end&&end.distance<.001){
      this.a.addScaledVector(this.b.copy(end.normal1),Math.min(.135,.001-end.distance))
      this.guards++
    }
  }
  /** Teleport the collider with its actor rather than imparting swept velocity. */
  reset() { this.guards=0;this.sync(true) }
  /** Publish the latest posed transforms as position-based kinematic targets. */
  publish(passive=false,sweepBoots=false,matricesReady=false,ball?:R.Collider,continuous=false,checkedGround=false) {
    // The lab sizes deliberate impulses separately from the contact animation.
    // In passive mode we still register a solid obstacle at every physics tick
    // without treating the IK pose placement as an uncontrolled kicking speed.
    this.sync(passive,sweepBoots,matricesReady,ball,continuous,checkedGround)
  }
  /** Geometry of the posed canonical shoe, with a precise comparison to the
   * same shape registered in Rapier. A continuous translational cast covers
   * the interval; endpoint pose supplies the current rotation. */
  contactProof(side:Side,ball:R.Collider,previousBall:Vector3){
    const boot=this.colliders.find(x=>x.side===side&&x.part==='boot')
    if(!boot)return
    bootFrame(boot.proximal.matrixWorld,this.a,this.q,this.scale)
    const now=ball.translation(), rotation=ball.rotation()
    const near=boot.shape.shape.contactShape(this.a,this.q,ball.shape,now,rotation,.013)
    if(near&&near.distance<=.010)return {range:near.distance,toi:1,proof:'overlap' as const}
    const from=boot.body.translation()
    this.delta.copy(this.a).sub(from)
    this.ballTravel.set(now.x-previousBall.x,now.y-previousBall.y,now.z-previousBall.z)
    if(this.delta.lengthSq()>.0064)return // a large corrected pose is not a credible sweeping kick
    const hit=boot.shape.shape.castShape(from,boot.body.rotation(),this.delta,ball.shape,previousBall,rotation,this.ballTravel,.004,1,false)
    if(hit&&hit.time_of_impact>0&&hit.time_of_impact<=1)return {range:near?.distance??.013,toi:hit.time_of_impact,proof:'sweep' as const}
  }
  /** True only when the physical solver registered a boot impulse this tick. */
  bootContact(ball:R.Collider,allLimbs=false){
    let hit=false
    for(const limb of this.colliders){
      if((!allLimbs&&limb.part!=='boot')||hit)continue
      this.world.contactPair(ball,limb.shape,m=>{
        for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<.008&&m.contactImpulse(i)>.0001)hit=true
      })
    }
    return hit
  }
  /** Set false for a rival that is present in the scene but not playing. */
  setEnabled(enabled:boolean) { for(const limb of this.colliders) limb.body.setEnabled(enabled) }
  dispose() {
    for(const limb of this.colliders) this.world.removeRigidBody(limb.body)
    this.colliders.length=0
  }
}
