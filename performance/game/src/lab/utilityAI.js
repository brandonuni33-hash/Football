import {bias} from "../../../engine.js";
import { FIELD, RULES, TEAM, clamp, distance, dot, normalize } from "./constants.js";
import { SUPPORT_STATE } from "./footwork.js";
import { distanceToGoal, evaluatePassingLane } from "./teamBrain.js";
import { teamDirection } from "./possession.js";

function nearestOpponent(state, player) {
  return state.players
    .filter((entry) => entry.team !== player.team)
    .map((entry) => ({ entry, gap: distance(entry, player) }))
    .sort((a, b) => a.gap - b.gap)[0] ?? null;
}

function shotScore(state, carrier) {
  const range = distanceToGoal(carrier);
  const goal = { x: carrier.team === TEAM.HOME ? FIELD.width - FIELD.inset : FIELD.inset, y: FIELD.height / 2 };
  const shotDirection = normalize(goal.x - carrier.x, goal.y - carrier.y);
  const pressure = nearestOpponent(state, carrier)?.gap ?? 200;
  const centrality = 1 - Math.min(1, Math.abs(carrier.y - FIELD.height / 2) / 210);
  const anglePenalty = Math.max(0, Math.abs(carrier.y - 270) - range - 45) * .4;
  return 88 - anglePenalty - range * 0.24 + centrality * 22 + clamp(pressure - 45, 0, 90) * 0.14 + dot(shotDirection, normalize(carrier.facingX, carrier.facingY)) * 8;
}

function passOptions(state, carrier) {
  return state.players
    .filter((entry) => entry.team === carrier.team && entry.id !== carrier.id)
    .map((receiver) => {
      const lane = evaluatePassingLane(state, carrier, receiver);
      const manualRequest = !!receiver.humanSlot && receiver.callRemaining > 0;
      const aiRequest = !receiver.humanSlot && receiver.callRemaining > 0;
      const validRequestedLane = !lane.blocked && lane.receiverSpace >= 36 && lane.score >= -4;
      const callBoost = manualRequest && validRequestedLane
        ? RULES.manualCallPriorityBoost
        : aiRequest && validRequestedLane
          ? RULES.aiCallBoost
          : 0;
      const orientation = dot(normalize(receiver.facingX, receiver.facingY), normalize(receiver.x - carrier.x, receiver.y - carrier.y));
      const safety = nearestOpponent(state, carrier)?.gap < 56;
      const backPenalty = !safety && lane.progress < 15 ? 29 : 0;
      const rushed = !manualRequest && state.elapsed - state.possessionChangedAt < .36 ? 22 : 0;
      const outlet=safety&&!lane.blocked&&lane.receiverSpace>42?16:0;
      const score = lane.score + outlet + callBoost + orientation * 5 - backPenalty - rushed;
      return {
        type: "pass",
        targetId: receiver.id,
        score,
        lane,
        reason: manualRequest
          ? validRequestedLane ? "manual-call-priority" : "manual-call-unsafe"
          : aiRequest && validRequestedLane ? "ai-call-window" : "open-option",
      };
    });
}

function carryScores(state, carrier) {
  const pressure = nearestOpponent(state, carrier)?.gap ?? 240;
  const pinned = (carrier.y<72||carrier.y>468||carrier.x<68||carrier.x>932) && pressure<54;
  const progressRoom = clamp(pressure, 0, 180);
  const advance = 35 + progressRoom * 0.22 - (carrier.supportState === SUPPORT_STATE.RECOVERING ? 40 : 0);
  const dribble = (pinned?48:30) + clamp(90 - pressure, 0, 90) * 0.14 + (carrier.balance ?? 65) * 0.08;
  const hold = 28 + clamp(72 - pressure, 0, 72) * 0.28;
  const temporize = 31 + clamp(105 - pressure, 0, 105) * 0.18;
  const protect = (pinned?2:24) + clamp(76 - pressure, 0, 76) * 0.58 + (carrier.balance ?? 65) * 0.08;
  return [
    { type: "advance", score: advance, reason: "space-ahead" },
    { type: "dribble", score: dribble, reason: "engage-duel" },
    { type: "hold", score: hold, reason: "retain-ball" },
    { type: "temporize", score: temporize, reason: "wait-support" },
    { type: "protect", score: protect, reason: "secure-under-pressure" },
  ];
}

export function evaluateCarrierOptions(state, carrier) {
  const options = [
    ...passOptions(state, carrier),
    ...carryScores(state, carrier),
    { type: "shoot", score: shotScore(state, carrier), reason: "goal-window" },
  ];
  if(carrier.cap)for(const o of options)o.score+=bias(carrier.cap,o.type,{
    noise:Math.sin(Math.floor(state.elapsed*3)+o.type.charCodeAt(0)),urgent:state.elapsed>140&&state.score[carrier.team]<state.score[carrier.team==='home'?'away':'home']})
  return options.sort((a, b) => b.score - a.score);
}

export function chooseCarrierIntent(state, carrier) {
  const ranked = evaluateCarrierOptions(state, carrier);
  const best = ranked[0];
  carrier.aiUtility = ranked.map(({ type, targetId = null, score, reason }) => ({ type, targetId, score: Math.round(score * 10) / 10, reason }));
  carrier.aiChoice = { type: best.type, targetId: best.targetId ?? null, reason: best.reason };
  return best;
}

export function evaluateTackle(state, defender, carrier, aggression = 0.5) {
  const gap = distance(defender, carrier);
  const facing = normalize(defender.facingX, defender.facingY);
  const toward = normalize(carrier.x - defender.x, carrier.y - defender.y);
  const angle = dot(facing, toward);
  const relativeSpeed = Math.hypot(carrier.vx - defender.vx, carrier.vy - defender.vy);
  const balanced = defender.supportState === SUPPORT_STATE.BALANCED ? 18 : defender.supportState?.startsWith("LEANING") ? 5 : -35;
  const missedRisk = clamp(gap - 24, 0, 35) * 1.5 + relativeSpeed * 0.05 + (1 - angle) * 28;
  const score = 82 - gap * 1.45 + angle * 24 + balanced + aggression * 20 - missedRisk;
  return { score, gap, angle, relativeSpeed, shouldTackle: score >= 36 && gap <= RULES.tackleRange && angle >= 0.08 };
}

export function carrierMoveIntent(state, carrier, choice) {
  const direction = teamDirection(carrier.team);
  if (choice.type === "hold" || choice.type === "temporize" || choice.type === "protect") {
    const wave = Math.sin(state.elapsed * 1.35 + carrier.y * 0.03);
    return { moveX: direction * 0.12, moveY: wave * 0.22, jockeyHeld: choice.type === "temporize" };
  }
  const scale = choice.type === "dribble" ? 0.52 : 0.68;
  const cutInside = clamp((270-carrier.y)*.003, -.56, .56) * clamp((490-distanceToGoal(carrier))/270, .16, 1);
  return { moveX: direction * scale, moveY: cutInside+Math.sin(state.elapsed * 0.8 + carrier.x * 0.01)*.16 };
}
