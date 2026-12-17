import { BALL_PHASE, RULES, clamp, distance, dot, normalize, passSpeedFromLevel } from "./constants.js";
import { getPlayer, hasPossession } from "./matchState.js";
import { clearPossession } from "./possession.js";
import { evaluatePassingLane } from "./teamBrain.js";
import { SUPPORT_STATE } from "./footwork.js";

export function requestCall(state, playerId) {
  const player = getPlayer(state, playerId);
  if (!player || hasPossession(state, playerId) || state.possession.team !== player.team) return false;
  player.callRemaining = RULES.callDuration;
  state.lastEvent = "call";
  state.eventId += 1;
  return true;
}

export function startProtection(state, playerId) {
  const player = getPlayer(state, playerId);
  if (!player || player.protectionRemaining > 0 || player.protectionCooldown > 0) return false;
  const awaitingPass = state.ball.phase === BALL_PHASE.PASS && state.ball.targetId === playerId;
  const teamHasPossession = state.possession.team === player.team;
  if (!hasPossession(state, playerId) && !awaitingPass && !teamHasPossession) return false;
  if (!hasPossession(state, playerId) && !awaitingPass) {
    const marker = state.players
      .filter((entry) => entry.team !== player.team)
      .map((entry) => ({ entry, gap: distance(entry, player) }))
      .filter(({ gap }) => gap <= 90)
      .sort((a, b) => a.gap - b.gap)[0]?.entry;
    if (!marker) return false;
    player.offBallShieldTargetId = marker.id;
  }
  player.protectionRemaining = RULES.protectionDuration;
  state.lastEvent = "protection";
  state.eventId += 1;
  return true;
}

function passCandidates(state, passer) {
  return state.players.filter((entry) => entry.team === passer.team && entry.id !== passer.id && entry.recoveryRemaining <= 0);
}

export function selectPassTarget(state, passerId, intent = {}) {
  const passer = getPlayer(state, passerId);
  if (!passer) return null;
  const requestedDirection = normalize(intent.x, intent.y);
  const direction = requestedDirection.magnitude > 0.15
    ? requestedDirection
    : normalize(passer.facingX, passer.facingY);
  return passCandidates(state, passer).map((candidate) => {
    const to = normalize(candidate.x - passer.x, candidate.y - passer.y);
    const directional = direction.magnitude > 0.15 ? dot(direction, to) : 0.5;
    const lane=evaluatePassingLane(state,passer,candidate);
    const assist=requestedDirection.magnitude>.3?.13:.4;
    const called = lane.blocked ? -assist : assist*((candidate.callRemaining>0?.6:0)+Math.min(.4,lane.receiverSpace/240));
    const rangePenalty = Math.max(0, distance(passer, candidate) - 430) / 430;
    return { candidate, score: directional + called - rangePenalty };
  }).sort((a, b) => b.score - a.score)[0]?.candidate ?? null;
}

/** @param {string|null} targetId */
export function startPass(state, passerId, targetId = null, intent = {}) {
  if (!hasPossession(state, passerId)) return false;
  const passer = getPlayer(state, passerId);
  const target = targetId ? getPlayer(state, targetId) : selectPassTarget(state, passerId, intent);
  if (!passer || !target || target.team !== passer.team || distance(passer, target) > 800) return false;

  // Lead a moving receiver. At kickoff estimate acceleration as the kick is prepared.
  const range = distance(passer, target);
  let lead = Math.min(.54, range / passSpeedFromLevel(state.passSpeedLevel) * .85);
  if (state.tick < 10 && target.humanSlot) lead = .99;
  const direction = normalize(target.x + target.vx * lead - state.ball.x, target.y + target.vy * lead - state.ball.y);
  if (direction.magnitude <= 0.001) return false;

  clearPossession(state, BALL_PHASE.PASS);

  const pressure=clamp((55-Math.min(...state.players.filter(p=>p.team!==passer.team).map(p=>distance(p,passer))))/34,0,1);
  const cross=(passer.vy*direction.x-passer.vx*direction.y)/165;
  const error=passer.cap?0:cross*(.024+.043*pressure);
  const passSpeed = (passSpeedFromLevel(state.passSpeedLevel) + range * .21 + (state.tick<10?40:0))*(1-.055*pressure);
  state.ball.vx = (direction.x-direction.y*error)*passSpeed;
  state.ball.vy = (direction.y+direction.x*error)*passSpeed;
  state.ball.targetId = target.id;
  state.ball.lastTouchId = passer.id;
  state.ball.imprecisionFlagged = false;
  state.ball.passStartedAt = state.elapsed ?? 0;
  passer.aiPassCooldown = 0.8;
  target.receptionRemaining = RULES.receptionWindow;
  state.lastEvent = "pass";
  state.eventId += 1;
  return true;
}

export function startShot(state, playerId, intent = {}, power = 1) {
  if (!hasPossession(state, playerId)) return false;
  const player = getPlayer(state, playerId);
  const requestedDirection = normalize(intent.x, intent.y);
  const direction = requestedDirection.magnitude > 0.15
    ? requestedDirection
    : normalize(player.facingX, player.facingY);
  clearPossession(state, BALL_PHASE.SHOT);

  state.ball.vx = direction.x * RULES.shotSpeed * clamp(power, 0.45, 1);
  state.ball.vy = direction.y * RULES.shotSpeed * clamp(power, 0.45, 1);
  state.ball.lastTouchId = playerId;
  state.lastEvent = "shot";
  state.eventId += 1;
  return true;
}

export function startTackle(state, playerId) {
  const player = getPlayer(state, playerId);
  const owner = state.ball.ownerId ? getPlayer(state, state.ball.ownerId) : null;
  if (!player || hasPossession(state, playerId) || player.recoveryRemaining > 0 || player.tackleRemaining > 0) return false;
  player.tackleRemaining = RULES.tackleDuration;
  player.supportState = SUPPORT_STATE.COMMITTED;
  player.supportLockRemaining = RULES.tackleDuration;
  const close = owner && owner.team !== player.team && distance(player, owner) <= RULES.tackleRange;
  const facing = normalize(player.facingX, player.facingY);
  const toward = owner ? normalize(owner.x - player.x, owner.y - player.y) : { x: 0, y: 0 };
  const wellAngled = close && dot(facing, toward) >= RULES.tackleArcDot;
  const exposed=distance(player,state.ball);
  const reach=(player.cap?player.cap.reach*466/16:31)-clamp((Math.hypot(player.vx,player.vy)-90)/8,0,9);
  const screened=owner && owner.protectionRemaining>0 && (state.ball.x-owner.x)*(player.x-owner.x)+(state.ball.y-owner.y)*(player.y-owner.y)<0;
  if (wellAngled && dot(facing, toward)>.36 && exposed<reach && !screened) {
    owner.recoveryRemaining = 0.24;
    clearPossession(state);
    state.ball.lastTouchId = player.id;
    const sideWall = Math.abs(state.ball.y-270)>186;
    const endWall = Math.abs(state.ball.x-500)>426;
    state.ball.vx = endWall ? Math.sign(500-state.ball.x)*148 : facing.x*132;
    state.ball.vy = sideWall ? Math.sign(270-state.ball.y)*148 : facing.y*132;
    player.recoveryRemaining = RULES.tackleRecovery;
    state.lastEvent = "tackle_won";
  } else {
    player.recoveryRemaining = player.cap?.recovery??RULES.missedTackleRecovery;
    player.supportState = SUPPORT_STATE.RECOVERING;
    player.supportLockRemaining = RULES.missedTackleRecovery;
    state.lastEvent = "tackle_missed";
  }
  state.eventId += 1;
  return true;
}

export function pressDefensiveBrake(state, playerId) {
  const player = getPlayer(state, playerId);
  if (!player || hasPossession(state, playerId) || player.recoveryRemaining > 0) return false;
  if ((player.defensiveBrakeRemaining ?? 0) > 0) {
    player.deepBrakeRemaining = RULES.defensiveBrakeDeepDuration;
    player.defensiveBrakeRemaining = Math.max(player.defensiveBrakeRemaining, RULES.defensiveBrakeDeepDuration);
    player.jockeying = true;
    state.lastEvent = "defensive_brake_deep";
    state.eventId += 1;
    return true;
  }
  player.defensiveBrakeRemaining = RULES.defensiveBrakeDuration;
  player.deepBrakeRemaining = 0;
  player.jockeying = true;
  state.lastEvent = "defensive_brake";
  state.eventId += 1;
  return true;
}
