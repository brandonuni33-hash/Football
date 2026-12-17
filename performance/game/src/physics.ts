import R from '@dimforge/rapier3d-compat'

export const scale = 16/466
export const X = (v:number) => (v - 500) * scale
export const Z = (v:number) => (v - 270) * scale
const radius = .115
export const tick = 1/60

type Body = {x:number,y:number,id:string}
type Ball = Body & {vx:number,vy:number,ownerId:string|null,lastTouchId:string|null,phase:string}
let ready:Promise<void> | undefined
export function preparePhysics() { return ready ??= R.init() }

/** Rapier owns the full ball trajectory. Players are kinematic contact surfaces:
 * movement and shoulder-to-shoulder contact are solved first in the historical lab. */
export class CityPhysics {
  world = new R.World({x:0,y:-9.81,z:0})
  queue = new R.EventQueue(true)
  ball = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false))
  actors: {body:R.RigidBody,shape:R.Collider}[] = []
  constructor() {
    const w=this.world
    w.timestep = tick
    w.maxCcdSubsteps=4
    w.createCollider(R.ColliderDesc.ball(radius).setMass(.43).setFriction(.01).setRestitution(.45),this.ball)
    function box(x:number,y:number,z:number,dx:number,dy:number,dz:number,e=.57) {
      w.createCollider(R.ColliderDesc.cuboid(dx,dy,dz).setTranslation(x,y,z).setRestitution(e).setFriction(.01))
    }
    box(0,-.1,0,19,.1,10,.23)
    for (const sign of [-1,1]) {
      box(0,2,sign*8.2,17,3,.1)
      box(sign*17.27,1,0,.1,2,2.4,.05)
      box(sign*16.1,3,0,.1,1,2.28)
      for (const side of [-1,1]) {
        box(sign*16.1,2,side*5.25,.1,3,3.02)
        box(sign*16.62,1,side*2.28,.63,1,.05,.1)
        w.createCollider(R.ColliderDesc.cylinder(1,.052).setTranslation(sign*16,1,side*2.23).setRestitution(.8))
      }
    }
    for (let i=0;i<8;i++) {
      const body=w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
      const shape=w.createCollider(R.ColliderDesc.cylinder(.79,i>=6?.48:.245)
        .setTranslation(0,.79,0).setRestitution(.42).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),body)
      this.actors.push({body,shape})
    }
  }
  reset(b:{x:number,y:number},players:Body[]) {
    this.ball.setTranslation({x:X(b.x),y:radius,z:Z(b.y)},true)
    this.ball.setLinvel({x:0,y:0,z:0},true)
    this.ball.setAngvel({x:0,y:0,z:0},true)
    players.forEach((p,i)=>this.actors[i].body.setTranslation({x:X(p.x),y:0,z:Z(p.y)},true))
  }
  step(b:Omit<Ball,'id'>, players:Body[], lift:number|null, justKicked:boolean) {
    for (let i=0;i<players.length;i++) {
      const p=players[i], actor=this.actors[i]
      actor.body.setNextKinematicTranslation({x:X(p.x),y:0,z:Z(p.y)})
      const enabled = p.id!==b.ownerId && !(justKicked && p.id===b.lastTouchId)
      if (actor.shape.isEnabled()!==enabled) actor.shape.setEnabled(enabled)
    }
    const vy = lift ?? this.ball.linvel().y
    const drag = b.ownerId ? 1 : b.phase==='shot' ? .996 : .993
    this.ball.setLinvel({x:b.vx*scale*drag,y:vy,z:b.vy*scale*drag},true)
    this.world.step(this.queue)
    let hit=-1
    this.queue.drainCollisionEvents((a,c,start)=>{
      if(start){
        const contact=this.actors.findIndex(actor=>actor.shape.handle===a || actor.shape.handle===c)
        if(contact>=0) hit=Math.max(hit,contact)
      }
    })
    const pos=this.ball.translation(),v=this.ball.linvel()
    b.x=pos.x/scale+500
    b.y=pos.z/scale+270
    b.vx=v.x/scale
    b.vy=v.z/scale
    return {x:pos.x,y:pos.y,z:pos.z,vx:v.x,vy:v.y,vz:v.z,hit}
  }
  dispose(){this.queue.free();this.world.free()}
}
