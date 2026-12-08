// Neon Striker 5s — staged scenes for screenshots (?shot=cover|kickoff|goal|fulltime).
// Each scene arranges a real match state and lets the normal renderer draw it,
// so every screenshot is a genuine render of the game's own code: the cover
// shows a charged shot mid-attack with the scoreboard, clock, bars and
// minimap all live; the others show kickoff shape, a goal celebration and
// the full-time statistics panel.

import { CENTRE, PITCH_RIGHT } from './config.js';
import { launchConfetti, playerByRole, resetKickoff } from './match.js';

function place(state, teamId, role, x, y, faceX = 1, faceY = 0) {
  const player = playerByRole(state, teamId, role);
  player.x = x;
  player.y = y;
  player.faceX = faceX;
  player.faceY = faceY;
  return player;
}

// Both defenders share a role name, so address them by shirt number.
function placeByNumber(state, teamId, num, x, y, faceX = 1, faceY = 0) {
  const player = state.players.find((p) => p.team === teamId && p.num === num);
  player.x = x;
  player.y = y;
  player.faceX = faceX;
  player.faceY = faceY;
  return player;
}

function attackingShape(state) {
  // Azure pressing high: striker on the ball at the edge of the box,
  // midfielder and a defender supporting, Crimson scrambling back.
  place(state, 'home', 'GK', 168, CENTRE.y, 1, 0);
  placeByNumber(state, 'home', 4, 430, 238, 1, 0.2);
  placeByNumber(state, 'home', 5, 470, 512, 1, -0.2);
  place(state, 'home', 'MF', 742, 512, 1, -0.35);
  const striker = place(state, 'home', 'FW', 918, 330, 1, -0.12);

  place(state, 'away', 'GK', 1146, 356, -1, 0.15);
  placeByNumber(state, 'away', 4, 1012, 262, -1, 0.3);
  placeByNumber(state, 'away', 5, 1006, 478, -1, -0.3);
  place(state, 'away', 'MF', 806, 300, -1, 0.25);
  place(state, 'away', 'FW', 588, 402, -1, 0);

  state.ball.owner = striker;
  state.ball.x = striker.x + 25;
  state.ball.y = striker.y - 3;
  state.ball.trail = [
    { x: 872, y: 344, z: 0 }, { x: 890, y: 340, z: 0 },
    { x: 908, y: 335, z: 0 }, { x: 928, y: 331, z: 0 },
  ];
  state.controlled = striker;
  return striker;
}

function coverScene(state) {
  state.phase = 'play';
  state.score = { home: 2, away: 1 };
  state.elapsed = 57.38;
  state.timeLeft = 32.62;
  state.stats.shots = { home: 7, away: 5 };
  state.stats.onTarget = { home: 4, away: 3 };
  state.stats.passes = { home: 18, away: 14 };
  state.stats.possession = { home: 34, away: 23 };
  const striker = attackingShape(state);
  striker.stamina = 0.68;
  // Show the pass-lane marker on the supporting midfielder as well.
  state.passTarget = playerByRole(state, 'home', 'MF');
  state.charging = true;
  state.charge = 0.74;
  state.aim = { x: PITCH_RIGHT - 6, y: CENTRE.y - 46 };
  state.crowd = 0.82;
  state.message = 'Azure break through — the shot is charged!';
  state.messageT = 3;
  state.banner = null;
}

function kickoffScene(state) {
  resetKickoff(state, 'home', false);
  // Crimson's striker waits in his own half instead of crowding the spot.
  place(state, 'away', 'FW', 742, CENTRE.y + 54, -1, -0.2);
  state.phase = 'kickoff';
  state.phaseT = 1.2;
  state.score = { home: 0, away: 0 };
  state.elapsed = 0;
  state.timeLeft = 90;
  state.banner = { text: 'KICK OFF', sub: 'AZURE vs CRIMSON — five a side', tone: 'home' };
  state.crowd = 0.55;
  state.message = 'Both teams set. The crowd is loud.';
  state.messageT = 3;
}

function goalScene(state) {
  state.phase = 'goal';
  state.phaseT = 2.2;
  state.score = { home: 3, away: 1 };
  state.elapsed = 71.62;
  state.timeLeft = 18.38;
  state.stats.shots = { home: 9, away: 6 };
  state.stats.possession = { home: 43, away: 28 };
  attackingShape(state);
  // Ball bulging the net, scorer wheeling away, teammates rushing in.
  state.ball.owner = null;
  state.ball.x = PITCH_RIGHT + 16;
  state.ball.y = CENTRE.y - 34;
  state.ball.z = 26;
  const striker = playerByRole(state, 'home', 'FW');
  striker.x = 1052;
  striker.y = 452;
  striker.faceX = -0.6;
  striker.faceY = 0.8;
  for (const player of state.players) {
    if (player.team === 'home') player.celebrateT = 2;
  }
  state.charging = false;
  state.charge = 0;
  state.crowd = 1;
  state.banner = { text: 'GOAL!', sub: 'AZURE score — 3 : 1', tone: 'home' };
  state.message = 'The crowd erupts for AZURE!';
  state.messageT = 3;
  launchConfetti(state, 'home');
  // Settle the confetti into the frame so the still image is full of it.
  for (const piece of state.confetti) {
    piece.y += 260 + (piece.x % 140);
    piece.age = 0.8;
  }
}

function fullTimeScene(state) {
  state.phase = 'fulltime';
  state.score = { home: 3, away: 2 };
  state.elapsed = 90;
  state.timeLeft = 0;
  state.stats.shots = { home: 11, away: 9 };
  state.stats.onTarget = { home: 6, away: 5 };
  state.stats.passes = { home: 27, away: 23 };
  state.stats.tackles = { home: 8, away: 7 };
  state.stats.fouls = { home: 2, away: 3 };
  state.stats.possession = { home: 49, away: 41 };
  attackingShape(state);
  state.ball.owner = null;
  state.ball.x = CENTRE.x;
  state.ball.y = CENTRE.y;
  state.charging = false;
  state.charge = 0;
  state.crowd = 0.9;
  state.banner = null;
  state.message = '';
  state.messageT = 0;
  launchConfetti(state, 'home');
  for (const piece of state.confetti) {
    piece.y += 200 + (piece.x % 160);
    piece.age = 0.7;
  }
}

const SCENES = {
  cover: coverScene,
  kickoff: kickoffScene,
  goal: goalScene,
  fulltime: fullTimeScene,
};

export function stageShot(state, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  scene(state);
  return true;
}
