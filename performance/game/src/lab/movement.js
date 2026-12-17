import {resolve} from "../../../engine.js";
import { BALL_PHASE, RULES, approach, clamp, distance, movementFeelFromLevel, normalize } from "./constants.js";
import { fieldBounds, getOwner, getPlayer } from "./matchState.js";
import { givePossession, teamDirection } from "./possession.js";
import { selectRecoveryCandidate } from "./ballRecovery.js";
import { footworkAccelerationScale, tickFootwork, updateSupportState } from "./footwork.js";
function tickTimers(player, dt) {
  const wasProtected = player.protectionRemaining > 0;
  const wasOrientedTouch = (player.orientedTouchRemaining ?? 0) > 0;
  player.protectionRemaining = Math.max(0, player.protectionRemaining - dt);
  if (wasProtected && player.protectionRemaining === 0) player.protectionCooldown = RULES.protectionCooldown;
  player.protectionCooldown = Math.max(0, player.protectionCooldown - dt);
  player.receptionRemaining = Math.max(0, player.receptionRemaining - dt);
  player.callRemaining = Math.max(0, player.callRemaining - dt);
  player.tackleRemaining = Math.max(0, player.tackleRemaining - dt);
  player.recoveryRemaining = Math.max(0, player.recoveryRemaining - dt);
  player.defensiveBrakeRemaining = Math.max(0, (player.defensiveBrakeRemaining ?? 0) - dt);
  player.deepBrakeRemaining = Math.max(0, (player.deepBrakeRemaining ?? 0) - dt);
  player.recentBallLossRemaining = Math.max(0, (player.recentBallLossRemaining ?? 0) - dt);
  player.aiDecisionRemaining = Math.max(0, (player.aiDecisionRemaining ?? 0) - dt);
  player.aiPassCooldown = Math.max(0, (player.aiPassCooldown ?? 0) - dt);
  player.aiCallCooldown = Math.max(0, (player.aiCallCooldown ?? 0) - dt);
  player.orientedTouchRemaining = Math.max(0, (player.orientedTouchRemaining ?? 0) - dt);
  player.dribbleTouchRemaining = Math.max(0, (player.dribbleTouchRemaining ?? 0) - dt);
  if (wasOrientedTouch && player.orientedTouchRemaining === 0) player.orientedTouchReleasePending = true;
  if (player.protectionRemaining <= 0) player.offBallShieldTargetId = null;
  tickFootwork(player, dt);
}

export function movePlayer(state, player, input, dt) {
  tickTimers(player, dt);
  if (player.recoveryRemaining > 0) input = {};
  let move = normalize(input.moveX, input.moveY);

  if ((player.orientedTouchRemaining ?? 0) > 0 && move.magnitude < 0.12) {
    const range = Math.max(1, RULES.orientedTouchLongDistance - RULES.orientedTouchShortDistance);
    const intensity = clamp(((player.orientedTouchDistance ?? RULES.orientedTouchShortDistance) - RULES.orientedTouchShortDistance) / range, 0, 1);
    const follow = RULES.orientedTouchAutoFollowMin + (RULES.orientedTouchAutoFollowMax - RULES.orientedTouchAutoFollowMin) * intensity;
    move = { x: player.orientedTouchX, y: player.orientedTouchY, magnitude: follow };
  }

  const offBallShielding = player.protectionRemaining > 0 && !player.hasBall && !!player.offBallShieldTargetId;
  if (offBallShielding && state.possession.team !== player.team) {
    player.protectionRemaining = 0;
    player.offBallShieldTargetId = null;
  } else if (offBallShielding) {
    const marker = getPlayer(state, player.offBallShieldTargetId);
    if (marker) {
      const desired = { x: marker.x - teamDirection(player.team) * 29, y: marker.y };
      const attach = normalize(desired.x - player.x, desired.y - player.y);
      move = attach.magnitude > 0.08 ? { ...attach, magnitude: Math.min(attach.magnitude, 0.55) } : { x: 0, y: 0, magnitude: 0 };
      player.facingX = -teamDirection(player.team);
      player.facingY = 0;
    }
  }
  const awaitingPass = state.ball.phase === BALL_PHASE.PASS && state.ball.targetId === player.id;
  const awaitingProtectedReception = awaitingPass && player.protectionRemaining > 0;
  const jockeying = (!!input.jockeyHeld || (player.defensiveBrakeRemaining ?? 0) > 0)
    && !player.hasBall && !awaitingProtectedReception;
  player.jockeying = jockeying;
  updateSupportState(player, move);
  const movementFeel = player.cap?{maxSpeed:player.cap.speed*466/16,acceleration:player.cap.accel*466/16,deceleration:player.cap.brake*466/16}:movementFeelFromLevel(state.gameSpeedLevel);
  let speedScale = jockeying
    ? ((player.deepBrakeRemaining ?? 0) > 0 ? RULES.deepJockeySpeedScale : RULES.jockeySpeedScale)
    : 1;
  if (player.humanSlot && !input.rapidHeld) speedScale = Math.min(speedScale, RULES.normalPaceScale);
  if (!player.humanSlot && input.catchUp) speedScale = Math.max(speedScale, RULES.aiCatchUpSpeedScale);
  if (player.protectionRemaining > 0) speedScale = Math.min(speedScale, RULES.protectionSpeedScale);
  const targetVx = move.x * movementFeel.maxSpeed * move.magnitude * speedScale;
  const targetVy = move.y * movementFeel.maxSpeed * move.magnitude * speedScale;
  const acceleration = (move.magnitude > 0 ? movementFeel.acceleration : movementFeel.deceleration)
    * footworkAccelerationScale(player, move);
  // One acceleration budget in the pitch plane, even diagonally.
  const dvx=targetVx-player.vx, dvy=targetVy-player.vy;
  const pace=clamp(Math.hypot(player.vx,player.vy)/movementFeel.maxSpeed,0,1);
  const fraction=Math.min(1, acceleration*dt*(1.09-.18*pace)/Math.max(.001,Math.hypot(dvx,dvy)));
  player.vx+=dvx*fraction;
  player.vy+=dvy*fraction;
  player.x = clamp(player.x + player.vx * dt, fieldBounds.minX, fieldBounds.maxX);
  player.y = clamp(player.y + player.vy * dt, fieldBounds.minY, fieldBounds.maxY);

  const owner = getOwner(state);
  if (offBallShielding && state.possession.team === player.team) {
    player.facingX = -teamDirection(player.team);
    player.facingY = 0;
  } else if (jockeying && owner) {
    const face = normalize(owner.x - player.x, owner.y - player.y);
    player.facingX = face.x;
    player.facingY = face.y;
  } else if (move.magnitude > 0.08) {
    const angle=Math.atan2(player.facingY,player.facingX);
    const diff=Math.atan2(move.y,move.x)-angle;
    const limit=dt*(player.cap?player.cap.turn*(1.3-.52*pace):22-11*pace);
    const next=angle+clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-limit,limit);
    player.facingX=Math.cos(next);
    player.facingY=Math.sin(next);
  }

  const right = normalize(input.controlX, input.controlY);
  if (right.magnitude > 0.08) {
    if(!player.receptionIntentMagnitude || right.x*player.receptionIntentX+right.y*player.receptionIntentY<.8)
      player.intentAt=state.elapsed;
    player.receptionIntentX = right.x;
    player.receptionIntentY = right.y;
    player.receptionIntentMagnitude = right.magnitude;
  } else {
    player.receptionIntentMagnitude = 0;
  }

  if (awaitingPass && right.magnitude > 0.08) {
    player.controlX = right.x;
    player.controlY = right.y;
    player.facingX = right.x;
    player.facingY = right.y;
  } else if (player.protectionRemaining > 0 && right.magnitude > 0.08) {
    player.controlX = right.x;
    player.controlY = right.y;
    player.facingX = right.x;
    player.facingY = right.y;
  } else if (player.protectionRemaining > 0) {
    player.controlX = player.facingX;
    player.controlY = player.facingY;

  }
}

function orientedReceptionProfile(magnitude) {
  if (magnitude < 0.42) return {
    distance: RULES.orientedTouchShortDistance,
    duration: RULES.orientedTouchShortDuration,
    ballSpeed: RULES.orientedTouchShortBallSpeed,
    bodySpeed: 12,
  };
  if (magnitude < 0.76) return {
    distance: RULES.orientedTouchMediumDistance,
    duration: RULES.orientedTouchMediumDuration,
    ballSpeed: RULES.orientedTouchMediumBallSpeed,
    bodySpeed: 20,
  };
  return {
    distance: RULES.orientedTouchLongDistance,
    duration: RULES.orientedTouchLongDuration,
    ballSpeed: RULES.orientedTouchLongBallSpeed,
    bodySpeed: 28,
  };
}

export function interceptOrReceive(state) {
  if (state.ball.ownerId) return;
  const candidates = state.ball.phase === BALL_PHASE.PASS || state.ball.phase === BALL_PHASE.SHOT
    ? state.players.filter((player) => player.id !== state.ball.lastTouchId)
    : state.players;
  const receiver = selectRecoveryCandidate(candidates, state.ball);
  if (!receiver) return;
  const intended = state.ball.targetId === receiver.id;
  const incoming=normalize(state.ball.vx,state.ball.vy);
  const arrivalSpeed=Math.hypot(state.ball.vx,state.ball.vy);
  const prepared=receiver.receptionIntentMagnitude>.08?clamp((state.elapsed-(receiver.intentAt??state.elapsed))/.13,0,1):0;
  const nearest=Math.min(...state.players.filter(p=>p.team!==receiver.team).map(p=>distance(p,receiver)));
  const traffic=clamp((65-nearest)/43,0,1);
  const backwards=Math.max(0,incoming.x*receiver.facingX+incoming.y*receiver.facingY);
  const redirect=receiver.receptionIntentMagnitude>.08?Math.max(0,-incoming.x*receiver.receptionIntentX-incoming.y*receiver.receptionIntentY):0;
  const risk=clamp((arrivalSpeed-235)/380+traffic*.4+backwards*.18+
    Math.hypot(receiver.vx,receiver.vy)/520+redirect*.19-prepared*.28,0,1);
  const m=16/466;
  const dir=Math.atan2(receiver.receptionIntentY||0,receiver.receptionIntentX||0)
  const side=receiver.facingY*incoming.x-receiver.facingX*incoming.y
  const touch=receiver.touchResult=intended&&receiver.cap?resolve('control',receiver.cap,{
    speed:Math.hypot(receiver.vx,receiver.vy)*m,pressure:traffic,prepared,
    angle:dir-Math.atan2(incoming.y,incoming.x),direction:dir,incoming:arrivalSpeed*m,
    height:state.ball.height,intent:receiver.receptionIntentMagnitude,stop:!receiver.receptionIntentMagnitude,
    support:receiver.supportLockRemaining>0?.45:1,foot:Math.abs(side)<.16?receiver.cap.foot:side>0?'L':'R'
  },Math.sin(state.tick*1.723)):null
  const impact = { x: state.ball.x, y: state.ball.y };
  givePossession(state, receiver.id, intended ? "reception" : "interception");
  if (intended && (receiver.receptionIntentMagnitude ?? 0) > 0.08) {
    const magnitude = receiver.receptionIntentMagnitude;
    const profile = orientedReceptionProfile(magnitude);
    const previousVx = receiver.vx;
    const previousVy = receiver.vy;
    receiver.facingX = receiver.receptionIntentX;
    receiver.facingY = receiver.receptionIntentY;
    receiver.orientedTouchX = receiver.receptionIntentX;
    receiver.orientedTouchY = receiver.receptionIntentY;
    receiver.orientedTouchDistance = profile.distance*(.89+.44*risk);
    if(touch){
      receiver.orientedTouchDistance=touch.touch/m
      receiver.orientedTouchX=Math.cos(touch.angle)
      receiver.orientedTouchY=Math.sin(touch.angle)
      profile.duration=clamp(touch.recovery*.83,.16,.38)
    }
    receiver.orientedTouchDuration = profile.duration;
    receiver.orientedTouchRemaining = profile.duration;
    receiver.orientedTouchReleasePending = false;
    receiver.vx = previousVx * 0.55 + receiver.orientedTouchX * profile.bodySpeed;
    receiver.vy = previousVy * 0.55 + receiver.orientedTouchY * profile.bodySpeed;
    receiver.dribbleTouchRemaining = profile.duration + 0.08;
    receiver.orientedTouchKick = true;
    state.ball.vx = previousVx * 0.2 + receiver.orientedTouchX * profile.ballSpeed;
    state.ball.vy = previousVy * 0.2 + receiver.orientedTouchY * profile.ballSpeed;
    state.lastEvent = "oriented_reception";
  }
  if(touch&&!(receiver.receptionIntentMagnitude>.08)){
    receiver.orientedTouchX=receiver.facingX;receiver.orientedTouchY=receiver.facingY
    receiver.orientedTouchDistance=touch.touch/m
    receiver.orientedTouchKick=true;receiver.orientedTouchRemaining=.14
    receiver.orientedTouchDuration=.14;receiver.orientedTouchReleasePending=false
  }
  if (receiver.protectionRemaining > 0) {
    receiver.facingX = receiver.controlX;
    receiver.facingY = receiver.controlY;
    state.lastEvent = "protected_reception";
  }
  // Retain a portion of the incoming momentum on difficult receptions.
  const residual=touch?.kind ? .045*(1-touch.quality):risk*.32;
  receiver.cushionX=incoming.x*arrivalSpeed*residual;
  receiver.cushionY=incoming.y*arrivalSpeed*residual;
  state.ball.vx+=receiver.cushionX;
  state.ball.vy+=receiver.cushionY;
  Object.assign(state.ball, impact);
  return receiver;
}

export function maybeFlagImprecisePass(state) {
  if (state.ball.phase !== BALL_PHASE.PASS || state.ball.imprecisionFlagged || !state.ball.targetId) return;
  const target = getPlayer(state, state.ball.targetId);
  if (!target) return;
  const toTargetX = target.x - state.ball.x;
  const toTargetY = target.y - state.ball.y;
  const range = Math.hypot(toTargetX, toTargetY);
  if (range > RULES.imprecisePassCheckRange) return;
  const velocity = normalize(state.ball.vx, state.ball.vy);
  if (velocity.magnitude <= 0.05) return;
  const crossTrack = Math.abs(velocity.x * toTargetY - velocity.y * toTargetX);
  if (crossTrack < RULES.imprecisePassCrossTrack) return;
  state.ball.imprecisionFlagged = true;
  state.lastTechnicalError = { team: target.team, playerId: target.id, at: state.elapsed, type: "imprecise_pass" };
}
