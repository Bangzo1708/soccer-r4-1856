// Neon Striker 5s — team shape and decision making.
// Teammates hold a formation that slides with the ball and make support runs,
// opponents press in pairs (one hunts the ball, one screens the pass), the
// carrier dribbles into space and shoots, and keepers track the ball's angle
// and rush loose balls in their box. match.js turns these targets into motion.

import { CENTRE, PITCH, PITCH_RIGHT, TEAMS, clamp, distance } from './config.js';

export function goalCentreFor(teamId) {
  // The goal a team attacks.
  return TEAMS[teamId].attackDir > 0
    ? { x: PITCH_RIGHT, y: CENTRE.y }
    : { x: PITCH.x, y: CENTRE.y };
}

export function ownGoalFor(teamId) {
  return TEAMS[teamId].attackDir > 0
    ? { x: PITCH.x, y: CENTRE.y }
    : { x: PITCH_RIGHT, y: CENTRE.y };
}

// A player's formation spot, pulled toward the ball so the whole team
// squeezes up when attacking and drops off when defending.
export function formationAnchor(player, ball) {
  const pull = player.role === 'FW' ? 0.34 : player.role === 'MF' ? 0.3 : 0.22;
  const x = player.homeX + (ball.x - CENTRE.x) * pull;
  const y = player.homeY + (ball.y - CENTRE.y) * 0.28;
  return {
    x: clamp(x, PITCH.x + 34, PITCH_RIGHT - 34),
    y: clamp(y, PITCH.y + 34, PITCH.y + PITCH.height - 34),
  };
}

export function outfielders(state, teamId) {
  return state.players.filter((p) => p.team === teamId && p.role !== 'GK');
}

export function nearestToBall(state, teamId) {
  return outfielders(state, teamId)
    .slice()
    .sort((a, b) => distance(a.x, a.y, state.ball.x, state.ball.y)
      - distance(b.x, b.y, state.ball.x, state.ball.y));
}

// Where an off-ball player should run this frame.
// Returns { x, y, urgency } with urgency scaling the run speed in match.js.
export function offBallTarget(state, player) {
  const ball = state.ball;
  const owner = ball.owner;
  const myTeamHasBall = owner && owner.team === player.team;
  const opponentsHaveBall = owner && owner.team !== player.team;

  // A pass is travelling to me: meet it instead of waiting for it.
  if (state.passTarget === player) {
    return { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18, urgency: 1 };
  }

  if (myTeamHasBall) {
    // Support the carrier: offer a passing lane ahead or wide of the ball.
    const dir = TEAMS[player.team].attackDir;
    const anchor = formationAnchor(player, ball);
    const laneY = player.homeY < CENTRE.y ? CENTRE.y - 185 : CENTRE.y + 185;
    const ahead = player.role === 'FW' || player.role === 'MF';
    return {
      x: clamp(ahead ? Math.max(anchor.x, owner.x + dir * 150) : anchor.x,
        PITCH.x + 40, PITCH_RIGHT - 40),
      y: ahead ? laneY + (ball.y - CENTRE.y) * 0.25 : anchor.y,
      urgency: 0.82,
    };
  }

  if (opponentsHaveBall) {
    const ranked = nearestToBall(state, player.team);
    if (ranked[0] === player) {
      // First presser hunts the carrier, aiming slightly goal-side.
      const goal = ownGoalFor(player.team);
      return {
        x: owner.x + (goal.x - owner.x) * 0.06,
        y: owner.y + (goal.y - owner.y) * 0.06,
        urgency: 1,
      };
    }
    if (ranked[1] === player) {
      // Second presser screens the forward pass instead of diving in.
      const goal = ownGoalFor(player.team);
      return {
        x: owner.x + (goal.x - owner.x) * 0.24,
        y: owner.y + (goal.y - owner.y) * 0.24,
        urgency: 0.92,
      };
    }
    const anchor = formationAnchor(player, ball);
    return { x: anchor.x, y: anchor.y, urgency: 0.78 };
  }

  // Loose ball: the closest player from each side contests it, the rest hold shape.
  const ranked = nearestToBall(state, player.team);
  if (ranked[0] === player) {
    return { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, urgency: 1 };
  }
  const anchor = formationAnchor(player, ball);
  return { x: anchor.x, y: anchor.y, urgency: 0.8 };
}

// Keepers stay on the line between ball and goal centre, step out as the
// ball gets close, and rush a loose ball rolling into their box.
export function keeperTarget(state, keeper) {
  const ball = state.ball;
  const goal = ownGoalFor(keeper.team);
  const dir = TEAMS[keeper.team].attackDir;
  const ballDist = distance(ball.x, ball.y, goal.x, goal.y);
  const looseInBox = !ball.owner && ballDist < 210
    && Math.abs(ball.y - CENTRE.y) < 190;
  if (looseInBox) return { x: ball.x, y: ball.y, urgency: 1, rushing: true };
  const stepOut = clamp(120 - ballDist * 0.09, 26, 92);
  const angleY = CENTRE.y + (ball.y - CENTRE.y) * clamp(1 - ballDist / 900, 0.25, 0.82);
  return {
    x: goal.x + dir * stepOut,
    y: clamp(angleY, CENTRE.y - 86, CENTRE.y + 86),
    urgency: 0.95,
    rushing: false,
  };
}

// Pick the pass that gains ground and finds a free teammate. aim, when given,
// biases the choice toward where the player is pointing the mouse.
export function bestPassReceiver(state, passer, aim = null) {
  const dir = TEAMS[passer.team].attackDir;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of outfielders(state, passer.team)) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * dir;
    const gap = distance(mate.x, mate.y, passer.x, passer.y);
    const nearestOpponent = Math.min(...outfielders(state, passer.team === 'home' ? 'away' : 'home')
      .map((opp) => distance(opp.x, opp.y, mate.x, mate.y)));
    let score = forward * 1.15 + Math.min(nearestOpponent, 190) * 0.9 - Math.abs(gap - 240) * 0.35;
    if (aim) {
      const toMate = Math.atan2(mate.y - passer.y, mate.x - passer.x);
      const toAim = Math.atan2(aim.y - passer.y, aim.x - passer.x);
      let diff = Math.abs(toMate - toAim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      score += (1 - diff / Math.PI) * 260;
    }
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// What an AI carrier does: dribble at goal, veer away from the nearest
// defender, shoot when the angle opens, pass when crowded out.
export function carrierPlan(state, carrier) {
  const goal = goalCentreFor(carrier.team);
  const distToGoal = distance(carrier.x, carrier.y, goal.x, goal.y);
  const opponents = outfielders(state, carrier.team === 'home' ? 'away' : 'home');
  const nearest = opponents.reduce((a, b) =>
    (distance(a.x, a.y, carrier.x, carrier.y) < distance(b.x, b.y, carrier.x, carrier.y) ? a : b));
  const pressure = distance(nearest.x, nearest.y, carrier.x, carrier.y);
  const angle = Math.abs(carrier.y - CENTRE.y);

  if (distToGoal < 385 && angle < 240 && carrier.decisionCooldown <= 0) {
    return { action: 'shoot', target: { x: goal.x, y: CENTRE.y + (carrier.y < CENTRE.y ? 44 : -44) } };
  }
  if (pressure < 56 && carrier.decisionCooldown <= 0 && distToGoal > 340) {
    return { action: 'pass' };
  }
  // Dribble: head for goal, bending away from the closing defender.
  const bend = pressure < 150 ? (carrier.y < nearest.y ? -1 : 1) * (150 - pressure) * 0.9 : 0;
  return {
    action: 'dribble',
    target: {
      x: goal.x,
      y: clamp(CENTRE.y + (carrier.y - CENTRE.y) * 0.45 + bend, PITCH.y + 60, PITCH.y + PITCH.height - 60),
    },
  };
}
