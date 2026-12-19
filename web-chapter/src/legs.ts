import {Group, Object3D, Vector3, Quaternion, MathUtils} from 'three'
import {bootSurface,BALL_RADIUS} from './contact-target'
import {stridePose} from './stride'
import type {MotionInput} from './motion'
const {clamp,smoothstep}=MathUtils
const up = new Vector3(0,1,0), down=new Vector3(0,-1,0)
const offset = new Vector3(), q = new Quaternion(), direction = new Vector3(), pole = new Vector3(), knee = new Vector3()
const hip = new Vector3(), end = new Vector3(), target = new Vector3(), ankle = new Vector3()
const thighQ = new Quaternion(), shinQ = new Quaternion(), footQ = new Quaternion(), aim = new Quaternion()
const centre=new Vector3(),sample=new Vector3(),correction=new Vector3(),normal=new Vector3()
// Overlapping volumes along the boot, from heel to tip. All distances in metres.
const volumes=[[-.016,-.025,.054],[.035,-.028,.055],[.081,-.036,.053],[.114,-.042,.056],[.14,-.043,.05]]
const priorBoot=new Vector3(),fromBall=new Vector3(),nowBoot=new Vector3()
const fixedFoot = new Quaternion()
/** Solve in model space so a mirrored left-footed skeleton behaves identically.
 * The knee pole stays close to the authored swing plane. The ankle anchor is
 * stored in pitch coordinates and released progressively before toe-off. */
export class SupportLeg {
 private thigh:Object3D
 private shin:Object3D
 private foot:Object3D
 private pelvis:Object3D
 private anchor=new Vector3()
 private anchorRotation=new Quaternion()
 support=false
 private locked=false
 private plant=new Vector3()
 private plantYaw=new Quaternion()
 private planted=false
 private prior=false
 private loaded=false

 private solvedYaw=new Quaternion()
 private A:number
 private B:number
 world=new Vector3()
 constructor(private model:Group,private side:number){
  const prefix=side===1?'left_':'right_'
  this.thigh=model.getObjectByName(prefix+'upper_leg')!
  this.shin=model.getObjectByName(prefix+'lower_leg')!
  this.foot=model.getObjectByName(prefix+'foot')!
  this.pelvis=this.thigh.parent!
  this.A=this.shin.position.length();this.B=this.foot.position.length()
 }
 solve(phase:number,stance:number,moving:number,action:string,age:number,gesture:number,input:MotionInput,detail:boolean){
  const {thigh,shin,foot,pelvis,model,side,A,B}=this
  // The target and swept volumes below are in model space. The match ball is in metres.
  const ballRadius=input.footwork?BALL_RADIUS/Math.abs(this.model.scale.x):BALL_RADIUS
  const t=(phase+(side===1?0:.5))%1
  const strike=action==='pass'||action==='shoot'
  const receive=action==='control' && side===input.receiveSide
  const touch=action==='tackle'
  const contact=strike?.067:.1
  const reach=side===-1&&(strike||touch)?smoothstep(age,0,contact)*(1-smoothstep(age,contact,contact+.092)):0
  thighQ.multiplyQuaternions(pelvis.quaternion,thigh.quaternion)
  shinQ.multiplyQuaternions(thighQ,shin.quaternion)
  footQ.multiplyQuaternions(shinQ,foot.quaternion)
  hip.copy(thigh.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
  knee.copy(shin.position).applyQuaternion(thighQ).add(hip)
  end.copy(foot.position).applyQuaternion(shinQ).add(knee)
  target.copy(end)
  const adaptive=input.adaptive
  const running= moving>(adaptive?.weight?.045:.14)
  this.support=false
  const stationary=!running&&gesture<.25
  const grounded=!!input.ball&&(stationary||((running&&t<stance)&&gesture<.56))
  const cycle=input.cycleMix??0
  if(cycle>.001)stridePose(t,side,input.speed!,input.stride!,stance,cycle,target,footQ)
  let pin=stationary?1:1-smoothstep(t,stance*.60,stance)
  const support=input.training&&input.contact&&input.contact.side!==side&&(input.contact.pocket||input.contact.microTurn||input.contact.pivot||input.contact.surface==='inside'||input.contact.surface==='sole'||!!input.contact.cut)
  if(support){
   if(!this.planted){
    const cut=input.contact!.cut
    const width=cut?.19+.068*(1-smoothstep(input.forward,1.3,4)):.15
    this.plant.set(side*width,.081,cut?clamp(.065*input.forward,.06,.24):.10).applyMatrix4(model.matrixWorld)
    if((input.contact!.microTurn||input.contact!.pocket)&&this.world.lengthSq()>1e-5){
     this.plant.copy(this.world);this.plant.y=.081
     this.plantYaw.copy(this.solvedYaw)
    }else this.plantYaw.setFromRotationMatrix(model.matrixWorld)
    this.planted=true
   }
   ankle.copy(this.plant).applyMatrix4(input.inverse)
   const load=input.contact!.weight*(1-smoothstep(ankle.length(),.32,.56))
   const grip=input.contact!.cut?smoothstep(load,.04,.69):load
   fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.plantYaw)
   target.lerp(ankle,grip);footQ.slerp(fixedFoot,grip)
   this.locked=false
   this.support=grip>.5
  }else if(input.footwork&&cycle>.12&&running){
   // Anchor only the loaded part. From heel lift the ankle must travel
   // around the toe. Holding it at a fixed height used to snap into swing.
   const u=t/stance
   if(u<.70){
    if(!this.locked){
     this.anchor.copy(target).applyMatrix4(model.matrixWorld)
     this.anchorRotation.setFromRotationMatrix(model.matrixWorld).multiply(footQ)
     this.locked=true
    }
    ankle.copy(this.anchor).applyMatrix4(input.inverse)
    const gap=ankle.distanceTo(target)
    const load=(1-smoothstep(u,.42,.70))*(1-smoothstep(gap,.055,.15))*cycle
    target.lerp(ankle,load)
    fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.anchorRotation)
    footQ.slerp(fixedFoot,load)
    this.support=load>.48
   }else this.locked=false
  }else if(grounded&&end.y<.16){
   if(!this.locked){
    this.anchor.copy(end).applyMatrix4(model.matrixWorld)
    if(adaptive) this.anchorRotation.setFromRotationMatrix(model.matrixWorld).multiply(footQ)
    this.locked=true
   }
   ankle.copy(this.anchor).applyMatrix4(input.inverse)
   const gap=Math.hypot(end.x-ankle.x,end.z-ankle.z)
   if(gap>.175){this.locked=false;pin=0}
   const strength=pin*(1-smoothstep(gap,.085,.175))
   target.x+=(ankle.x-target.x)*strength
   target.z+=(ankle.z-target.z)*strength
   target.y+=(.081-target.y)*strength
   if(adaptive){
    fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.anchorRotation)
    this.support=strength>.48
   }else fixedFoot.identity()
   footQ.slerp(fixedFoot,strength*(adaptive?1:.76))
  }else this.locked=false
  if(strike&&side===1&&age<.235){
   // Place the support boot ahead of the moving hip, load it at impact,
   // then push off into the follow-through instead of sliding with the root.
   const speed=clamp(input.forward,0,6)
   if(!this.planted){
    this.plant.set(.145,.081,.072+speed*clamp(.055-age,-.045,.055)).applyMatrix4(model.matrixWorld)
    this.planted=true
   }
   ankle.copy(this.plant).applyMatrix4(input.inverse)
   const toe=smoothstep(age,.091,.157)*smoothstep(speed,1,4)
   const load=smoothstep(age,0,.033)*(1-smoothstep(age,.116,.224))
   ankle.z=Math.max(ankle.z,-.39)+.115*toe
   ankle.y+=toe*.168
   target.lerp(ankle,load)
   aim.setFromAxisAngle(up,.12)
   aim.multiply(q.setFromAxisAngle(offset.set(1,0,0),toe*.91))
   footQ.slerp(aim,load)
  }else if(!support)this.planted=false
  const boot=input.boot
  const precise=input.contact
  const stepTarget=input.stepTarget
  const micro=input.microPose
  const microFoot=micro?.feet[side===1?0:1]
  if(micro&&microFoot&&precise?.microTurn&&precise.side===side){
   // Fade the strike in from the actual low-step pose, not from an unseen
   // full walking swing. Both the approach and the release share this base.
   ankle.set(microFoot.x,microFoot.y,microFoot.z).applyMatrix4(input.inverse)
   const range=Math.hypot(ankle.x,ankle.z)
   const load=micro.weight*(1-smoothstep(range,.37,.53))
   target.lerp(ankle,load)
   fixedFoot.setFromRotationMatrix(input.inverse).multiply(aim.setFromAxisAngle(up,microFoot.yaw))
   footQ.slerp(fixedFoot,load)
  }
  if(micro&&microFoot&&!precise?.microTurn){
   // A planted foot is owned by its world anchor, not by hips or authored
   // swing rotations. The swing boot lifts on its own short vertical arc.
   ankle.set(microFoot.x,microFoot.y,microFoot.z).applyMatrix4(input.inverse)
   const range=Math.hypot(ankle.x,ankle.z)
   const influence=micro.weight*(1-smoothstep(range,.37,.53))
   target.lerp(ankle,influence)
   fixedFoot.setFromRotationMatrix(input.inverse).multiply(aim.setFromAxisAngle(up,microFoot.yaw))
   footQ.slerp(fixedFoot,influence)
   if(influence>.5){
    this.support=microFoot.planted
    this.locked=microFoot.planted
    if(this.locked){
     this.anchor.set(microFoot.x,microFoot.y,microFoot.z)
     this.anchorRotation.copy(aim)
    }
   }
  }else if(stepTarget?.side===side&&stepTarget.weight>.001){
   ankle.set(stepTarget.x,stepTarget.y,stepTarget.z).applyMatrix4(input.inverse)
   const range=Math.hypot(ankle.x,ankle.z)
   const w=stepTarget.weight*(1-smoothstep(range,.37,.57))
   // Foot opens first; the stance foot remains locked on the pitch.
   target.lerp(ankle,w)
   fixedFoot.setFromRotationMatrix(input.inverse).multiply(aim.setFromAxisAngle(up,stepTarget.yaw))
   footQ.slerp(fixedFoot,w)
   if(w>.17){this.locked=false;this.support=false}
  }else if(precise && precise.side===side && precise.weight>0){
   const {pad,normal}=bootSurface(precise.side,precise.surface)
   const outside=precise.outsideTouch??0
   const aimWeight=outside?Math.max(precise.weight,outside*.975):precise.weight
   aim.setFromAxisAngle(up,precise.yaw)
   if(outside){
    // Close the toe toward the other leg during swing. Then lower the outer
    // edge slightly. Use this same orientation for the pad target, not a
    // cosmetic rotation of the boot around an already-verified ball strike.
    aim.multiply(q.setFromAxisAngle(offset.set(0,0,1),-side*.16*outside))
    aim.multiply(q.setFromAxisAngle(offset.set(1,0,0),.095*outside))
   }
   ankle.set(precise.x,precise.y,precise.z).applyMatrix4(input.inverse)
   ankle.sub(offset.copy(normal).applyQuaternion(aim).multiplyScalar(ballRadius))
   ankle.sub(offset.copy(pad).applyQuaternion(aim))
   if(precise.surface==='inside'&&!precise.pivot){
    // Open the knee on approach, sweep across after contact. Preserve the impact pose.
    const sweep=precise.sweep??0
    const compact=precise.microTurn?.26:1
    ankle.x+=side*(sweep>0?.14:.082)*sweep*compact
    ankle.y+=Math.abs(sweep)*.055*compact
    ankle.z-=Math.max(0,sweep)*.11*compact
   }
   if(outside)ankle.y+=Math.max(0,1-precise.weight)*outside*.020
   if(precise.landing){
    const landing=precise.landing
    centre.set(landing.x,.081,landing.z).applyMatrix4(input.inverse)
    ankle.lerp(centre,landing.blend)
    fixedFoot.setFromRotationMatrix(input.inverse).multiply(q.setFromAxisAngle(up,landing.yaw))
    aim.slerp(fixedFoot,landing.blend)
   }
   target.lerp(ankle,precise.weight)
   footQ.slerp(aim,aimWeight)
   if(aimWeight>.2){this.locked=false;this.support=false}
  }else if(boot&&boot.side*input.mirror===side&&input.ball&&!strike&&!receive&&!touch&&action!=='feint'&&boot.age<.14){
   const b=input.ball
   ankle.set(b.x,b.y,b.z).applyMatrix4(input.inverse)
   const range=Math.hypot(ankle.x,ankle.z)
   const sole=boot.surface==='sole',inside=boot.surface==='inside',outside=boot.surface==='outside'
   const load=smoothstep(boot.age,-.066,-.006)*(1-smoothstep(boot.age,sole?.075:.024,.14))
   const amount=load*(1-smoothstep(range,.60,.87))
   const angle=side*(inside?1.04:outside?-.57:sole?.12:.025)
   ankle.x=side*clamp(ankle.x*side+(inside?.069:outside?-.064:0),.035,.39)
   ankle.z=clamp(ankle.z-(sole?.072:inside?.195:outside?.209:.292),-.22,.48)
   ankle.y=sole?.35:inside?.127:.105
   target.lerp(ankle,amount)
   aim.setFromAxisAngle(up,angle)
   footQ.slerp(aim,amount)
   if(amount>.3)this.locked=false
  }else if(detail&&input.ball&&receive){
   // Cushion lateral passes with the near boot once within anatomical reach.
   const b=input.ball
   ankle.set(b.x,b.y,b.z).applyMatrix4(input.inverse)
   const range=Math.hypot(ankle.x,ankle.z)
   const gather=smoothstep(age,0,.105)*(1-smoothstep(age,.166,.26))
   const amount=gather*(1-smoothstep(range,.58,.91))
   const angle=side*clamp(Math.abs(ankle.x)*1.13,.14,.81)
   ankle.x=side*clamp(ankle.x*side-.17,.073,.415)
   ankle.z=clamp(ankle.z-.136,-.24,.395)
   ankle.y=clamp(ankle.y,.123,.30)
   target.lerp(ankle,amount)
   aim.setFromAxisAngle(up,angle)
   footQ.slerp(aim,amount)
  }else if(detail&&input.ball&&side===-1){
   const b=input.ball
   const driving=!boot&&action==='dribble'&&t>.68?smoothstep(t,.68,.94)*(1-smoothstep(t,.94,1))*.40:0
   if(reach+driving>.0001){
    ankle.set(b.x,Math.max(b.y,.115),b.z).applyMatrix4(input.inverse)
    // Once the ball is released use its last point of contact, not the airborne target.
    if(strike&&age>.07){
     offset.set(b.vx,0,b.vz).transformDirection(input.inverse)
     ankle.addScaledVector(offset,-Math.min(.6,(age-.067)*Math.hypot(b.vx,b.vz)))
    }
    const distance=Math.hypot(ankle.x,ankle.z)
    if(distance<1.12&&ankle.z>-.08){
     ankle.x=clamp(ankle.x*.66,-.42,-.038)
     ankle.z=clamp(ankle.z-.257,-.06,.53)
     ankle.y=clamp(ankle.y-.025,.083,.32)
     const influence=clamp(reach+driving,0,1)*(1-smoothstep(distance,.84,1.12))
     target.lerp(ankle,influence)
     aim.setFromAxisAngle(up,action==='pass'?-.47:-.12)
     footQ.slerp(aim,influence)
    }
   }
  }
  const special=input.workshopPose
  if(special?.kind==='knee'&&side===special.side&&special.weight>.001){
   target.z+=special.weight*.13
   target.y+=special.weight*.17
   footQ.multiply(aim.setFromAxisAngle(offset.set(1,0,0),special.weight*.15))
   this.locked=false;this.support=false
  }
  if(input.footwork&&this.prior){
   // Interrupts can switch owners (stance, touch, pivot) on consecutive
   // ticks. Bound travel of the proposed target before the one collision
   // solve. No filtering of input, player velocity, ball or contact events.
   const dt=input.seconds!,speed=input.speed!
   const active=precise?.side===side
   const reachSpeed=(active?5.7:3.10)+speed*1.50
   priorBoot.copy(this.world).applyMatrix4(input.inverse)
   // An appui already carrying weight must finish loading before release.
   if(this.loaded&&this.support&&!active&&priorBoot.distanceToSquared(target)<.007&&
      priorBoot.y<.103&&target.y<.105&&Math.abs(priorBoot.z)<.34){
    target.copy(priorBoot)
    footQ.copy(fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.solvedYaw))
   }
   const limit=dt*reachSpeed
   const delta=offset.subVectors(target,priorBoot),distance=delta.length()
   if(distance>limit){
    target.copy(priorBoot).addScaledVector(delta,limit/distance)
    this.support=false
   }
   // Lift on an unweighted recovery, instead of sliding two flat soles.
   const stepHeight=smoothstep(distance/dt,.28,2.4)*(1-smoothstep(speed,1.2,3))
   if(!this.support&&!active&&(!microFoot||micro!.weight<.64)&&!strike&&!touch&&cycle<.5)
    target.y=Math.max(target.y,.081+.041*stepHeight)
   fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.solvedYaw)
   const turn=fixedFoot.angleTo(footQ)
   if(turn>.001)footQ.slerp(fixedFoot,1-Math.min(1,(active?18:12+speed*2)*dt/turn))
  }
  // Sole and toe both constrain the minimum height even in a blended pose.
  let floor=.078
  for(let z=-.049;z<=.158;z+=.206){
   floor=Math.max(floor,-offset.set(0,-.076,z).applyQuaternion(footQ).y+.003)
  }
  target.y=Math.max(target.y,floor)
  // A loaded boot braced against a fast ball remains a solid obstacle. The
  // pose overlap safeguard is useful for swing IK, but pulling an anchored
  // boot out of the way before Rapier resolves contact can open a tunnel.
  const preserveAnchor=!!(input.preserveFoot&&micro&&micro.weight>.36&&microFoot?.planted&&!precise)
  if(input.training&&input.ball&&!preserveAnchor&&!(input.braceFoot&&(stationary&&this.locked||microFoot?.planted)&&!precise)){
   const b=input.ball
   centre.set(b.x,b.y,b.z).applyMatrix4(input.inverse)
   if(centre.distanceToSquared(target)<.20){
    // Sweep each boot sample against the tangent at its last safe side.
    // A deep overlap used to reverse the separating normal in a single
    // step. Keep the path on that side until the toe clears the sphere.
    if(input.footwork&&this.prior&&centre.y<.24){
     fixedFoot.setFromRotationMatrix(input.inverse).multiply(this.solvedYaw)
     for(const [z,y,r] of volumes){
      fromBall.set(0,y,z).applyQuaternion(fixedFoot).add(priorBoot).sub(centre)
      nowBoot.set(0,y,z).applyQuaternion(footQ).add(target).sub(centre)
      const reach=ballRadius+r+.005
      if(nowBoot.lengthSq()>(reach-.017)**2||fromBall.lengthSq()<.008)continue
      fromBall.y=Math.max(0,fromBall.y)
      fromBall.normalize()
      const penetration=reach-nowBoot.dot(fromBall)
      if(penetration>0)target.addScaledVector(fromBall,penetration)
     }
    }
    // Adjust the ankle before solving the knee. Keep the sphere completely independent.
    const cushion=precise?.side===side?.006*(1-precise.weight):.006
    for(let i=0;i<8;i++){
     let worst=0
     for(const [z,y,r] of volumes){
      sample.set(0,y,z).applyQuaternion(footQ).add(target).sub(centre)
      const length=sample.length(),depth=ballRadius+r+cushion-length
      if(depth>worst){
       worst=depth
       normal.copy(sample).multiplyScalar(1/Math.max(.0001,length))
       if(normal.y<0&&target.y<floor+depth){
        normal.y=0
        if(normal.lengthSq()<.12)normal.set(side*.55,0,-1)
        normal.normalize()
       }
       if(input.preserveFoot&&micro&&micro.weight>.44&&!microFoot?.planted&&normal.x*side<0){
        // No "ducking" the moving boot into the other leg to resolve a
        // ball visual overlap. The sphere may hit the real leg collider.
        normal.x=0;normal.y=Math.max(normal.y,.28);normal.normalize()
       }
       correction.copy(normal).multiplyScalar(depth)
      }
     }
     if(worst<.0002)break
     target.add(correction)
     target.y=Math.max(target.y,floor)
     direction.subVectors(target,hip).clampLength(0,A+B-.00055)
     target.copy(hip).add(direction)
    }
   }
  }
  // During a close turn, release an old lock before the body's rotation
  // would carry the ankle into the opposite leg. Contact still requires
  // the real pad to reach the ball after this anatomical check.
  if((input.keepFootLane||input.footwork&&!strike&&!touch)&&target.x*side<.030){
   if(this.support){this.support=false;this.locked=false}
   target.x=side*.030
  }
  if(input.footwork){
   this.prior=true;this.loaded=this.support
  }
  // In Eco mode a rotated toe still needs the floor constraint.
  direction.subVectors(target,hip)
  const d=clamp(direction.length(),.14,A+B-.00055)
  direction.normalize()
  const along=(A*A-B*B+d*d)/(2*d)
  const height=Math.sqrt(Math.max(0,A*A-along*along))
  // Project the forward knee guide onto the plane normal to hip–ankle.
  pole.set(side*(.13+(precise?.side===side&&precise.surface==='inside'?.29*precise.weight:0)),0,1).applyQuaternion(pelvis.quaternion)
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  knee.copy(hip).addScaledVector(direction,along).addScaledVector(pole,height)
  target.copy(hip).addScaledVector(direction,d)
  // Keep the original internal/external rotation of the femur.
  ankle.copy(down).applyQuaternion(thighQ)
  q.setFromUnitVectors(ankle,offset.subVectors(knee,hip).normalize())
  thighQ.premultiply(q)
  thigh.quaternion.copy(pelvis.quaternion).invert().multiply(thighQ)
  ankle.copy(down).applyQuaternion(shinQ)
  q.setFromUnitVectors(ankle,offset.subVectors(target,knee).normalize())
  shinQ.premultiply(q)
  shin.quaternion.copy(thighQ).invert().multiply(shinQ)
  foot.quaternion.copy(shinQ).invert().multiply(footQ)
  this.world.copy(target).applyMatrix4(model.matrixWorld)
  this.solvedYaw.setFromRotationMatrix(model.matrixWorld).multiply(footQ)
 }
 reset(){this.prior=this.loaded=false;this.locked=this.planted=this.support=false}
}
