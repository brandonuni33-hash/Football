import { BALL_PHASE, FIELD, RULES, TEAM, approach, clamp } from "./constants.js";

function defendingLine(team) {
  return team === TEAM.HOME ? FIELD.inset : FIELD.width - FIELD.inset;
}

function defendingDirection(team) {
  return team === TEAM.HOME ? 1 : -1;
}

function ballThreatensGoal(ball, team) {
  const towardGoal = team === TEAM.HOME ? ball.vx < -1 : ball.vx > 1;
  const inDefensiveHalf = team === TEAM.HOME ? ball.x < FIELD.width * 0.52 : ball.x > FIELD.width * 0.48;
  return towardGoal && inDefensiveHalf;
}

export function moveGoalkeepers(state, dt) {
  for (const keeper of state.goalkeepers ?? []) {
    const alert = state.ball.ownerId === null && ballThreatensGoal(state.ball, keeper.team);
    const targetY = alert ? clamp(state.ball.y, FIELD.goalTop + 15, FIELD.goalBottom - 15) : FIELD.height / 2;
    const targetVy = Math.sign(targetY - keeper.y) * RULES.goalkeeperSpeed;
    keeper.vy = Math.abs(targetY - keeper.y) < 2 ? 0 : approach(keeper.vy, targetVy, RULES.goalkeeperSpeed * 4.5 * dt);
    keeper.y = clamp(keeper.y + keeper.vy * dt, FIELD.goalTop + 15, FIELD.goalBottom - 15);
    keeper.x = defendingLine(keeper.team) + defendingDirection(keeper.team) * 25;
    keeper.facingX = defendingDirection(keeper.team);
    keeper.facingY = 0;
  }
}

