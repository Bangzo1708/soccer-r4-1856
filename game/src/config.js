// Neon Striker 5s — shared pitch geometry, team identity and tuning constants.
// Every other module reads its numbers from here so the match, the AI and the
// renderer can never disagree about where the goals or the lines are.

export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 70, y: 92, width: 1140, height: 560 };
export const PITCH_RIGHT = PITCH.x + PITCH.width;
export const PITCH_BOTTOM = PITCH.y + PITCH.height;
export const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
export const GOAL = { mouth: 138, depth: 30, postRadius: 7 };
export const GOAL_TOP = CENTRE.y - GOAL.mouth / 2;
export const GOAL_BOTTOM = CENTRE.y + GOAL.mouth / 2;

export const MATCH_SECONDS = 90;
export const PLAYER_RADIUS = 17;
export const KEEPER_RADIUS = 18;
export const BALL_RADIUS = 11;

export const TEAMS = {
  home: {
    id: 'home', name: 'AZURE', short: 'AZU', attackDir: 1,
    shirt: '#12b5e5', shirtDark: '#0a6d94', trim: '#e8fbff', keeper: '#ffd23f',
  },
  away: {
    id: 'away', name: 'CRIMSON', short: 'CRI', attackDir: -1,
    shirt: '#e63b5c', shirtDark: '#8f1d38', trim: '#ffe9ee', keeper: '#b388ff',
  },
};

// Five-a-side shape: keeper, two defenders, one midfielder, one striker.
// Coordinates are for the home team (attacking right); the away team mirrors x.
export const FORMATION = [
  { role: 'GK', num: 1, x: 138, y: CENTRE.y },
  { role: 'DF', num: 4, x: 318, y: CENTRE.y - 128 },
  { role: 'DF', num: 5, x: 318, y: CENTRE.y + 128 },
  { role: 'MF', num: 8, x: 505, y: CENTRE.y },
  { role: 'FW', num: 9, x: 618, y: CENTRE.y },
];

export const TUNING = {
  controlledSpeed: 272,
  sprintSpeed: 372,
  aiSpeed: 238,
  pressSpeed: 268,
  keeperSpeed: 300,
  dribbleOffset: 25,
  ballFriction: 0.55,       // fraction of speed kept after one second
  wallRestitution: 0.58,
  postRestitution: 0.72,
  passSpeed: 560,
  shotMinSpeed: 540,
  shotMaxSpeed: 1180,
  chargeSeconds: 0.85,
  staminaDrain: 0.34,       // per second of sprinting
  staminaRegen: 0.16,       // per second of jogging
  stealCooldown: 1.15,
  tackleReach: 46,
  goalCelebration: 2.0,
  kickoffPause: 1.0,
};

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function length(x, y) {
  return Math.hypot(x, y);
}

export function normalize(x, y) {
  const len = Math.hypot(x, y);
  if (len < 0.0001) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Small deterministic generator so staged screenshots and crowd patterns are
// identical on every load while live matches still feel varied.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
