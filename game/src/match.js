// Neon Striker 5s — match state and rules.
// Owns the ball physics (friction, wall and post bounces, a rising shot),
// possession and tackling, fouls, goals and kickoffs, stamina, the clock
// and the statistics. Rendering lives in render.js, decisions in ai.js.

import {
  BALL_RADIUS, CENTRE, FORMATION, GOAL, GOAL_BOTTOM, GOAL_TOP, KEEPER_RADIUS,
  MATCH_SECONDS, PITCH, PITCH_BOTTOM, PITCH_RIGHT, PLAYER_RADIUS, TEAMS, TUNING,
  clamp, distance, makeRng, normalize,
} from './config.js';
import {
  bestPassReceiver, carrierPlan, goalCentreFor, keeperTarget, nearestToBall, offBallTarget,
} from './ai.js';

function makePlayer(teamId, slot) {
  const mirror = teamId === 'away';
  const homeX = mirror ? PITCH_RIGHT - (slot.x - PITCH.x) : slot.x;
  return {
    team: teamId,
    role: slot.role,
    num: slot.num,
    x: homeX, y: slot.y, vx: 0, vy: 0,
    homeX, homeY: slot.y,
    faceX: TEAMS[teamId].attackDir, faceY: 0,
    stamina: 1,
    radius: slot.role === 'GK' ? KEEPER_RADIUS : PLAYER_RADIUS,
    stealCooldown: 0,
    decisionCooldown: 0,
    slideT: 0, slideX: 0, slideY: 0,
    celebrateT: 0,
  };
}

export function createMatch(seed = 7) {
  const players = [
    ...FORMATION.map((slot) => makePlayer('home', slot)),
    ...FORMATION.map((slot) => makePlayer('away', slot)),
  ];
  const state = {
    phase: 'title',           // title | kickoff | play | goal | pause | fulltime
    phaseBeforePause: 'play',
    phaseT: 0,
    elapsed: 0,
    timeLeft: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, trail: [] },
    controlled: players.find((p) => p.team === 'home' && p.role === 'FW'),
    charge: 0,
    charging: false,
    aim: { x: PITCH_RIGHT, y: CENTRE.y },
    passTarget: null,
    lastTouch: 'home',
    kickoffTeam: 'home',
    lastScorer: null,
    banner: null,
    message: '',
    messageT: 0,
    confetti: [],
    particles: [],
    crowd: 0.25,
    shake: 0,
    stats: {
      shots: { home: 0, away: 0 },
      onTarget: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
      fouls: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    },
    rng: makeRng(seed),
    audio: null,
  };
  resetKickoff(state, 'home', false);
  return state;
}

export function playerByRole(state, teamId, role) {
  return state.players.find((p) => p.team === teamId && p.role === role);
}

export function resetKickoff(state, teamId, announce = true) {
  for (const player of state.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0; player.vy = 0;
    player.faceX = TEAMS[player.team].attackDir;
    player.faceY = 0;
    player.slideT = 0;
    player.celebrateT = 0;
    player.stealCooldown = Math.max(player.stealCooldown, 0.4);
  }
  const striker = playerByRole(state, teamId, 'FW');
  striker.x = CENTRE.x - TEAMS[teamId].attackDir * 26;
  striker.y = CENTRE.y;
  const ball = state.ball;
  ball.x = CENTRE.x; ball.y = CENTRE.y;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.owner = striker;
  ball.trail.length = 0;
  state.passTarget = null;
  state.charge = 0;
  state.charging = false;
  state.kickoffTeam = teamId;
  state.lastTouch = teamId;
  state.controlled = teamId === 'home'
    ? striker
    : nearestToBall(state, 'home')[0];
  if (announce) {
    state.phase = 'kickoff';
    state.phaseT = TUNING.kickoffPause;
    state.banner = { text: 'KICK OFF', sub: `${TEAMS[teamId].name} to restart`, tone: teamId };
  }
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.elapsed = 0;
  state.timeLeft = MATCH_SECONDS;
  state.stats = {
    shots: { home: 0, away: 0 }, onTarget: { home: 0, away: 0 },
    passes: { home: 0, away: 0 }, tackles: { home: 0, away: 0 },
    fouls: { home: 0, away: 0 }, possession: { home: 0, away: 0 },
  };
  for (const player of state.players) player.stamina = 1;
  state.confetti.length = 0;
  resetKickoff(state, 'home');
  if (state.audio) state.audio.whistle(1);
}

function say(state, text, seconds = 2.2) {
  state.message = text;
  state.messageT = seconds;
}

function burstParticles(state, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = state.rng() * Math.PI * 2;
    const v = speed * (0.35 + state.rng() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: 0.45 + state.rng() * 0.5, age: 0, colour,
      size: 2 + state.rng() * 3,
    });
  }
}

export function launchConfetti(state, teamId) {
  const colours = [TEAMS[teamId].shirt, '#ffffff', '#ffd23f', TEAMS[teamId].trim, '#7CFC9B'];
  for (let i = 0; i < 190; i++) {
    state.confetti.push({
      x: CENTRE.x + (state.rng() - 0.5) * 980,
      y: PITCH.y - 30 - state.rng() * 260,
      vx: (state.rng() - 0.5) * 90,
      vy: 90 + state.rng() * 190,
      w: 5 + state.rng() * 7,
      h: 3 + state.rng() * 5,
      rot: state.rng() * Math.PI,
      spin: (state.rng() - 0.5) * 9,
      colour: colours[Math.floor(state.rng() * colours.length)],
      age: 0,
    });
  }
}

// --- Ball actions -----------------------------------------------------------

export function shootBall(state, shooter, target, power) {
  const ball = state.ball;
  const dir = normalize(target.x - ball.x, target.y - ball.y);
  const speed = TUNING.shotMinSpeed + (TUNING.shotMaxSpeed - TUNING.shotMinSpeed) * power;
  ball.owner = null;
  ball.vx = dir.x * speed;
  ball.vy = dir.y * speed;
  ball.vz = 150 + power * 330;         // the shot rises, then drops
  ball.z = Math.max(ball.z, 2);
  state.passTarget = null;
  state.lastTouch = shooter.team;
  state.stats.shots[shooter.team] += 1;
  const goal = goalCentreFor(shooter.team);
  if (Math.abs(target.y - CENTRE.y) < GOAL.mouth / 2 && Math.sign(goal.x - ball.x) === Math.sign(dir.x)) {
    state.stats.onTarget[shooter.team] += 1;
  }
  state.crowd = clamp(state.crowd + 0.3, 0, 1);
  burstParticles(state, ball.x, ball.y, '#ffffff', 10, 130);
  if (state.audio) state.audio.kick(power);
  say(state, power > 0.78 ? `${TEAMS[shooter.team].name} unleashes a rocket!` : `${TEAMS[shooter.team].name} shoots!`);
}

export function passBall(state, passer, receiver) {
  if (!receiver) return;
  const ball = state.ball;
  // Lead the receiver so the pass travels into their run.
  const lead = 0.32;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dir = normalize(tx - ball.x, ty - ball.y);
  const gap = distance(ball.x, ball.y, tx, ty);
  const speed = clamp(gap * 2.6, 380, TUNING.passSpeed + 160);
  ball.owner = null;
  ball.vx = dir.x * speed;
  ball.vy = dir.y * speed;
  ball.vz = 0; ball.z = 0;
  state.passTarget = receiver;
  state.lastTouch = passer.team;
  state.stats.passes[passer.team] += 1;
  if (state.audio) state.audio.pass();
}

function awardGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.phaseT = TUNING.goalCelebration;
  state.banner = {
    text: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} score — ${state.score.home} : ${state.score.away}`,
    tone: scoringTeam,
  };
  state.crowd = 1;
  state.shake = 9;
  launchConfetti(state, scoringTeam);
  for (const player of state.players) {
    if (player.team === scoringTeam) player.celebrateT = TUNING.goalCelebration;
  }
  if (state.audio) { state.audio.goalCheer(); state.audio.whistle(1); }
  say(state, `The crowd erupts for ${TEAMS[scoringTeam].name}!`, 3);
}

function awardFoul(state, fouledTeam, spot) {
  state.stats.fouls[fouledTeam === 'home' ? 'away' : 'home'] += 1;
  const taker = nearestToBall(state, fouledTeam)[0];
  taker.x = clamp(spot.x, PITCH.x + 40, PITCH_RIGHT - 40);
  taker.y = clamp(spot.y, PITCH.y + 40, PITCH_BOTTOM - 40);
  const ball = state.ball;
  ball.x = taker.x + TEAMS[fouledTeam].attackDir * 24;
  ball.y = taker.y;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.owner = taker;
  state.passTarget = null;
  state.banner = { text: 'FOUL', sub: `Free kick to ${TEAMS[fouledTeam].name}`, tone: fouledTeam };
  state.phase = 'kickoff';
  state.phaseT = 1.1;
  if (state.audio) state.audio.whistle(1);
  say(state, 'The referee blows for a foul.');
}

// --- Per-frame update -------------------------------------------------------

function movePlayer(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) { player.vx = 0; player.vy = 0; return; }
  const arrive = clamp(dist / 70, 0.25, 1);
  const vx = (dx / dist) * speed * arrive;
  const vy = (dy / dist) * speed * arrive;
  player.vx = vx; player.vy = vy;
  player.x += vx * dt;
  player.y += vy * dt;
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

function clampToPitch(player) {
  player.x = clamp(player.x, PITCH.x + player.radius, PITCH_RIGHT - player.radius);
  player.y = clamp(player.y, PITCH.y + player.radius, PITCH_BOTTOM - player.radius);
}

function separatePlayers(state) {
  const players = state.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 4;
      if (dist > 0.01 && dist < min) {
        const push = ((min - dist) / dist) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
      }
    }
  }
}

function updateControlled(state, input, dt) {
  const me = state.controlled;
  const move = input.moveVector();
  const sprinting = input.sprinting && move.active && me.stamina > 0.04;
  const speed = sprinting ? TUNING.sprintSpeed : TUNING.controlledSpeed;
  if (sprinting) me.stamina = clamp(me.stamina - TUNING.staminaDrain * dt, 0, 1);
  else me.stamina = clamp(me.stamina + TUNING.staminaRegen * dt, 0, 1);

  if (me.slideT > 0) {
    me.slideT -= dt;
    me.x += me.slideX * dt;
    me.y += me.slideY * dt;
    me.slideX *= Math.pow(0.02, dt);
    me.slideY *= Math.pow(0.02, dt);
  } else if (move.active) {
    const chargeDrag = state.charging ? 0.45 : 1;
    me.vx = move.x * speed * chargeDrag;
    me.vy = move.y * speed * chargeDrag;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    me.faceX = move.x;
    me.faceY = move.y;
  } else {
    me.vx = 0; me.vy = 0;
    // Idle with the ball: face the aim so the shot arrow reads clearly.
    if (state.ball.owner === me) {
      const dir = normalize(state.aim.x - me.x, state.aim.y - me.y);
      me.faceX = dir.x; me.faceY = dir.y;
    }
  }
  clampToPitch(me);
}

function updateAiPlayers(state, dt) {
  const ball = state.ball;
  for (const player of state.players) {
    if (player === state.controlled) continue;
    player.decisionCooldown = Math.max(0, player.decisionCooldown - dt);
    player.stealCooldown = Math.max(0, player.stealCooldown - dt);
    player.celebrateT = Math.max(0, player.celebrateT - dt);
    player.stamina = clamp(player.stamina + TUNING.staminaRegen * 0.7 * dt, 0, 1);

    if (ball.owner === player) {
      const plan = carrierPlan(state, player);
      if (plan.action === 'shoot') {
        player.decisionCooldown = 1.4;
        shootBall(state, player, plan.target, 0.55 + state.rng() * 0.35);
      } else if (plan.action === 'pass') {
        player.decisionCooldown = 1.1;
        passBall(state, player, bestPassReceiver(state, player));
      } else {
        // The away carrier runs a touch quicker so Crimson threaten on the break.
        const carrierSpeed = TUNING.aiSpeed * (player.team === 'away' ? 1.1 : 0.96);
        movePlayer(player, plan.target.x, plan.target.y, carrierSpeed, dt);
      }
    } else if (player.role === 'GK') {
      const target = keeperTarget(state, player);
      movePlayer(player, target.x, target.y, TUNING.keeperSpeed * target.urgency, dt);
    } else {
      const target = offBallTarget(state, player);
      const speed = (target.urgency >= 1 ? TUNING.pressSpeed : TUNING.aiSpeed) * target.urgency;
      movePlayer(player, target.x, target.y, speed, dt);
    }
    clampToPitch(player);
  }
}

function updateBall(state, dt) {
  const ball = state.ball;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * TUNING.dribbleOffset;
    ball.y = owner.y + owner.faceY * TUNING.dribbleOffset;
    ball.vx = owner.vx; ball.vy = owner.vy;
    ball.z = Math.max(0, ball.z - 260 * dt);
    ball.vz = 0;
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(TUNING.ballFriction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  // Posts: four circles the ball can ping off.
  const posts = [
    { x: PITCH.x, y: GOAL_TOP }, { x: PITCH.x, y: GOAL_BOTTOM },
    { x: PITCH_RIGHT, y: GOAL_TOP }, { x: PITCH_RIGHT, y: GOAL_BOTTOM },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const min = BALL_RADIUS + GOAL.postRadius;
    if (dist > 0.01 && dist < min && ball.z < 46) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * TUNING.postRestitution;
      ball.vy = (ball.vy - 2 * dot * ny) * TUNING.postRestitution;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      state.crowd = clamp(state.crowd + 0.35, 0, 1);
      if (state.audio) state.audio.postPing();
      say(state, 'Off the post! So close!');
    }
  }

  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  // Only live play can score: during the celebration the ball is already in
  // the net and must not award the same goal again every frame.
  if (state.phase === 'play' && ball.x < PITCH.x - 4 && inMouth) { awardGoal(state, 'away'); return; }
  if (state.phase === 'play' && ball.x > PITCH_RIGHT + 4 && inMouth) { awardGoal(state, 'home'); return; }

  // Arena walls keep the ball live; only the goal mouths let it through.
  if (ball.y < PITCH.y + BALL_RADIUS) { ball.y = PITCH.y + BALL_RADIUS; ball.vy = Math.abs(ball.vy) * TUNING.wallRestitution; }
  if (ball.y > PITCH_BOTTOM - BALL_RADIUS) { ball.y = PITCH_BOTTOM - BALL_RADIUS; ball.vy = -Math.abs(ball.vy) * TUNING.wallRestitution; }
  if (!inMouth && ball.x < PITCH.x + BALL_RADIUS) { ball.x = PITCH.x + BALL_RADIUS; ball.vx = Math.abs(ball.vx) * TUNING.wallRestitution; }
  if (!inMouth && ball.x > PITCH_RIGHT - BALL_RADIUS) { ball.x = PITCH_RIGHT - BALL_RADIUS; ball.vx = -Math.abs(ball.vx) * TUNING.wallRestitution; }
  if (inMouth) {
    ball.x = clamp(ball.x, PITCH.x - GOAL.depth, PITCH_RIGHT + GOAL.depth);
    ball.y = clamp(ball.y, GOAL_TOP + BALL_RADIUS, GOAL_BOTTOM - BALL_RADIUS);
  }
}

function updatePossession(state, dt) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);

  if (ball.owner) {
    state.stats.possession[ball.owner.team] += dt;
    state.lastTouch = ball.owner.team;
    // Opponents steal on contact, but never instantly or every frame.
    for (const player of state.players) {
      if (player.team === ball.owner.team || player.role === 'GK') continue;
      if (player.stealCooldown > 0) continue;
      const reach = player.radius + BALL_RADIUS + 6;
      if (distance(player.x, player.y, ball.x, ball.y) < reach) {
        player.stealCooldown = TUNING.stealCooldown;
        if (state.rng() < 0.45) {
          const loser = ball.owner;
          ball.owner = player;
          state.passTarget = null;
          state.stats.tackles[player.team] += 1;
          burstParticles(state, ball.x, ball.y, TEAMS[player.team].shirt, 8, 110);
          if (state.audio) state.audio.tackle();
          say(state, `${TEAMS[player.team].name} win it back!`);
          if (player.team === 'home') state.controlled = player;
          else if (loser === state.controlled) state.controlled = nearestToBall(state, 'home')[0];
        }
        break;
      }
    }
    return;
  }

  state.stats.possession[state.lastTouch] += dt * 0.5;

  // Collect a loose ball: keepers smother or punch, outfielders trap it.
  for (const player of state.players) {
    // Keepers get a longer reach: a dive, not just a trap.
    const reach = player.radius + BALL_RADIUS + (player.role === 'GK' ? 16 : 5);
    if (distance(player.x, player.y, ball.x, ball.y) > reach) continue;
    if (ball.z > 52) continue;                    // sailing over everyone's head
    if (player.role === 'GK') {
      if (speed > 620) {
        // Too hot to hold: parry it away from goal.
        const away = normalize(ball.x - (player.team === 'home' ? PITCH.x : PITCH_RIGHT), ball.y - CENTRE.y + (state.rng() - 0.5) * 220);
        ball.vx = away.x * 430;
        ball.vy = away.y * 430;
        ball.vz = 120;
        state.lastTouch = player.team;
        state.crowd = clamp(state.crowd + 0.4, 0, 1);
        if (state.audio) state.audio.save();
        say(state, `What a save by the ${TEAMS[player.team].name} keeper!`);
      } else {
        ball.owner = player;
        state.lastTouch = player.team;
        player.decisionCooldown = 0.7;
        say(state, `${TEAMS[player.team].name} keeper gathers it.`);
      }
      state.passTarget = null;
      return;
    }
    if (speed < 780 || state.passTarget === player) {
      ball.owner = player;
      state.lastTouch = player.team;
      state.passTarget = null;
      if (player.team === 'home') state.controlled = player;
      return;
    }
  }
}

function trySlideTackle(state) {
  const me = state.controlled;
  if (me.slideT > 0 || state.ball.owner === me) return;
  const dir = normalize(state.ball.x - me.x, state.ball.y - me.y);
  me.slideT = 0.34;
  me.slideX = dir.x * 520;
  me.slideY = dir.y * 520;
  me.faceX = dir.x; me.faceY = dir.y;
  me.stamina = clamp(me.stamina - 0.08, 0, 1);
  if (state.audio) state.audio.tackle();

  const owner = state.ball.owner;
  const ballDist = distance(me.x, me.y, state.ball.x, state.ball.y);
  if (owner && owner.team === 'away' && ballDist < TUNING.tackleReach + 26) {
    if (state.rng() < 0.72) {
      state.ball.owner = me;
      state.stats.tackles.home += 1;
      burstParticles(state, state.ball.x, state.ball.y, TEAMS.home.shirt, 10, 130);
      say(state, 'Crunching tackle — ball won!');
    } else {
      awardFoul(state, 'away', { x: owner.x, y: owner.y });
    }
  } else if (!owner && ballDist < TUNING.tackleReach + 30) {
    state.ball.owner = me;
    state.passTarget = null;
    say(state, 'Sliding interception!');
  }
}

function autoSwitchControlled(state) {
  if (state.ball.owner && state.ball.owner.team === 'home' && state.ball.owner.role !== 'GK') {
    state.controlled = state.ball.owner;
    return;
  }
  const ranked = nearestToBall(state, 'home');
  const currentDist = distance(state.controlled.x, state.controlled.y, state.ball.x, state.ball.y);
  const bestDist = distance(ranked[0].x, ranked[0].y, state.ball.x, state.ball.y);
  if (ranked[0] !== state.controlled && bestDist < currentDist - 70) {
    state.controlled = ranked[0];
  }
}

function updateEffects(state, dt) {
  state.messageT = Math.max(0, state.messageT - dt);
  state.crowd = clamp(state.crowd - dt * 0.12, 0.22, 1);
  state.shake = Math.max(0, state.shake - dt * 26);
  for (const piece of state.confetti) {
    piece.age += dt;
    piece.x += piece.vx * dt + Math.sin(piece.age * 5 + piece.rot) * 26 * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.spin * dt;
  }
  state.confetti = state.confetti.filter((piece) => piece.y < PITCH_BOTTOM + 60);
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 260 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.age < particle.life);
}

export function updateMatch(state, input, dt) {
  state.aim.x = input.mouse.x;
  state.aim.y = input.mouse.y;
  updateEffects(state, dt);

  if (input.justPressed('KeyM') && state.audio) {
    say(state, state.audio.toggleMute() ? 'Sound off (M)' : 'Sound on (M)');
  }

  if (state.phase === 'title') {
    if (input.justPressed('Enter', 'Space')) startMatch(state);
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.justPressed('KeyR', 'Enter')) startMatch(state);
    return;
  }
  if (input.justPressed('KeyP')) {
    if (state.phase === 'pause') state.phase = state.phaseBeforePause;
    else { state.phaseBeforePause = state.phase; state.phase = 'pause'; }
    return;
  }
  if (state.phase === 'pause') return;
  if (input.justPressed('KeyR')) { startMatch(state); return; }

  if (state.phase === 'kickoff' || state.phase === 'goal') {
    state.phaseT -= dt;
    // Players drift back to shape while the banner shows.
    for (const player of state.players) {
      if (state.phase === 'goal' && player.celebrateT > 0) {
        player.celebrateT -= dt;
        player.y += Math.sin(state.phaseT * 14 + player.num) * 26 * dt;
      }
    }
    updateBall(state, dt);
    if (state.phaseT <= 0) {
      if (state.phase === 'goal') {
        const conceding = state.lastScorer === 'home' ? 'away' : 'home';
        if (state.timeLeft <= 0) finishMatch(state);
        else resetKickoff(state, conceding);
      } else {
        state.phase = 'play';
        state.banner = null;
        if (state.audio) state.audio.whistle(1);
      }
    }
    return;
  }

  // --- Live play ---
  state.elapsed += dt;
  state.timeLeft = Math.max(0, MATCH_SECONDS - state.elapsed);
  if (state.timeLeft <= 0 && state.phase === 'play') {
    finishMatch(state);
    return;
  }

  const me = state.controlled;
  me.stealCooldown = Math.max(0, me.stealCooldown - dt);
  me.decisionCooldown = Math.max(0, me.decisionCooldown - dt);

  if (input.justPressed('KeyQ')) {
    const mates = nearestToBall(state, 'home');
    const index = mates.indexOf(me);
    state.controlled = mates[(index + 1) % mates.length];
  }

  const iHaveBall = state.ball.owner === state.controlled;
  if (iHaveBall && input.chargingShot) {
    state.charging = true;
    state.charge = clamp(state.charge + dt / TUNING.chargeSeconds, 0, 1);
  } else if (state.charging) {
    // Released: shoot toward the mouse aim with the charged power.
    const power = 0.25 + state.charge * 0.75;
    shootBall(state, state.controlled, state.aim, power);
    state.charging = false;
    state.charge = 0;
  }
  if (iHaveBall && input.justPressed('KeyX', 'KeyJ')) {
    passBall(state, state.controlled, bestPassReceiver(state, state.controlled, state.aim));
  }
  if (!iHaveBall && input.justPressed('KeyK', 'KeyL')) trySlideTackle(state);
  if (state.ball.owner && state.ball.owner.team === 'home' && state.ball.owner.role === 'GK'
    && state.ball.owner.decisionCooldown <= 0) {
    // Keeper distributes to the freest teammate.
    passBall(state, state.ball.owner, bestPassReceiver(state, state.ball.owner));
  }
  if (state.ball.owner && state.ball.owner.team === 'away' && state.ball.owner.role === 'GK'
    && state.ball.owner.decisionCooldown <= 0) {
    passBall(state, state.ball.owner, bestPassReceiver(state, state.ball.owner));
  }

  updateControlled(state, input, dt);
  updateAiPlayers(state, dt);
  separatePlayers(state);
  for (const player of state.players) clampToPitch(player);
  updateBall(state, dt);
  if (state.phase === 'play') updatePossession(state, dt);
  autoSwitchControlled(state);
}

function finishMatch(state) {
  state.phase = 'fulltime';
  state.banner = null;
  state.charging = false;
  state.charge = 0;
  if (state.audio) state.audio.whistle(3);
  launchConfetti(state, state.score.home >= state.score.away ? 'home' : 'away');
}
