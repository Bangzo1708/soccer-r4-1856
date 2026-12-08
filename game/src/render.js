// Neon Striker 5s — all drawing: a striped floodlit pitch with full markings,
// netted goals, numbered kits with shadows, a rising ball with a trail, the
// scoreboard and clock, stamina and shot-power bars, a minimap, banners,
// confetti, and the title / pause / full-time panels.

import {
  BALL_RADIUS, CENTRE, GOAL, GOAL_BOTTOM, GOAL_TOP, MATCH_SECONDS, PITCH,
  PITCH_BOTTOM, PITCH_RIGHT, TEAMS, VIEW, clamp,
} from './config.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

// Deterministic pseudo-random from an index, for crowd dots and grass flecks.
function hash01(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function drawStadium(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.55, '#101a3d');
  sky.addColorStop(1, '#0a0f22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Crowd banks behind both goals and along the touchlines.
  const crowdColours = ['#f4d35e', '#ee964b', '#faf0ca', '#9ad1d4', '#e63b5c', '#12b5e5', '#ffffff'];
  const bounce = state.crowd > 0.75 ? Math.sin(performance.now() / 90) * 2.2 : 0;
  let dot = 0;
  const bank = (x0, y0, cols, rows, dx, dy) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dot++;
        const jx = (hash01(dot * 3) - 0.5) * 5;
        const jy = (hash01(dot * 7) - 0.5) * 4 + (hash01(dot) > 0.6 ? bounce : 0);
        ctx.fillStyle = crowdColours[Math.floor(hash01(dot * 13) * crowdColours.length)];
        ctx.globalAlpha = 0.5 + hash01(dot * 17) * 0.5;
        ctx.beginPath();
        ctx.arc(x0 + c * dx + jx, y0 + r * dy + jy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  bank(14, 108, 5, 52, 11, 10.4);
  bank(VIEW.width - 58, 108, 5, 52, 11, 10.4);
  ctx.globalAlpha = 1;

  // Floodlight glow in the four corners.
  for (const [gx, gy] of [[60, 70], [VIEW.width - 60, 70], [60, VIEW.height - 40], [VIEW.width - 60, VIEW.height - 40]]) {
    const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 330);
    glow.addColorStop(0, 'rgba(255,244,190,0.20)');
    glow.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 330, gy - 330, 660, 660);
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 14;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    const grad = ctx.createLinearGradient(0, PITCH.y, 0, PITCH_BOTTOM);
    if (i % 2 === 0) { grad.addColorStop(0, '#2e9e4f'); grad.addColorStop(1, '#237a3c'); }
    else { grad.addColorStop(0, '#35b259'); grad.addColorStop(1, '#288a45'); }
    ctx.fillStyle = grad;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
  }
  // Grass flecks.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 420; i++) {
    const fx = PITCH.x + hash01(i * 31) * PITCH.width;
    const fy = PITCH.y + hash01(i * 47) * PITCH.height;
    ctx.fillRect(fx, fy, 3, 1.4);
  }
  // Soft vignette so the centre of the pitch reads brightest.
  const vig = ctx.createRadialGradient(CENTRE.x, CENTRE.y, 240, CENTRE.x, CENTRE.y, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 5, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.x : PITCH_RIGHT;
    const boxX = side < 0 ? lineX : lineX - 168;
    const sixX = side < 0 ? lineX : lineX - 66;
    ctx.strokeRect(boxX, CENTRE.y - 168, 168, 336);          // penalty box
    ctx.strokeRect(sixX, CENTRE.y - 92, 66, 184);            // six-yard box
    const spotX = lineX - side * 118;
    ctx.beginPath();
    ctx.arc(spotX, CENTRE.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();                                          // penalty arc
    ctx.arc(spotX, CENTRE.y, 62, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  for (const [cx, cy, start] of [
    [PITCH.x, PITCH.y, 0], [PITCH_RIGHT, PITCH.y, Math.PI / 2],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI], [PITCH.x, PITCH_BOTTOM, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const lineX = side < 0 ? PITCH.x : PITCH_RIGHT;
  const x0 = side < 0 ? lineX - GOAL.depth : lineX;
  // Net.
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(x0, GOAL_TOP, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + (GOAL.depth / 4) * i, GOAL_TOP);
    ctx.lineTo(x0 + (GOAL.depth / 4) * i, GOAL_BOTTOM);
    ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(x0, GOAL_TOP + (GOAL.mouth / 9) * i);
    ctx.lineTo(x0 + GOAL.depth, GOAL_TOP + (GOAL.mouth / 9) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x0, GOAL_TOP, GOAL.depth, GOAL.mouth);
  // Posts and crossbar glow.
  for (const py of [GOAL_TOP, GOAL_BOTTOM]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, py, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,60,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function drawPlayer(ctx, state, player) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const shirt = isKeeper ? team.keeper : team.shirt;
  const shirtDark = isKeeper ? '#b8860b' : team.shirtDark;
  const hop = player.celebrateT > 0 ? Math.abs(Math.sin(player.celebrateT * 9 + player.num)) * 7 : 0;
  const y = player.y - hop;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + player.radius * 0.82, player.radius * 0.95, player.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled marker: pulsing ring, arrow and YOU label.
  if (player === state.controlled && state.phase !== 'fulltime') {
    const pulse = 1 + Math.sin(performance.now() / 160) * 0.07;
    ctx.strokeStyle = '#ffe93f';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(player.x, y, (player.radius + 6) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe93f';
    ctx.beginPath();
    ctx.moveTo(player.x - 8, y - player.radius - 22);
    ctx.lineTo(player.x + 8, y - player.radius - 22);
    ctx.lineTo(player.x, y - player.radius - 11);
    ctx.closePath();
    ctx.fill();
    text(ctx, 'YOU', player.x, y - player.radius - 32, 13, '#ffe93f');
    // Mini stamina bar under the controlled player, mirroring the HUD bar.
    ctx.fillStyle = 'rgba(5,10,28,0.7)';
    roundRect(ctx, player.x - 24, player.y + player.radius + 7, 48, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = player.stamina > 0.3 ? '#37e08b' : '#ff4d4d';
    roundRect(ctx, player.x - 22, player.y + player.radius + 8.5, 44 * clamp(player.stamina, 0, 1), 4, 2);
    ctx.fill();
  }
  // Pass receiver marker.
  if (state.passTarget === player) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(player.x, y, player.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Body: gradient shirt, trim band, direction tick, number, head.
  const body = ctx.createRadialGradient(player.x - 6, y - 7, 3, player.x, y, player.radius + 2);
  body.addColorStop(0, shirt);
  body.addColorStop(1, shirtDark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(player.x, y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,16,40,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(player.x, y, player.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.globalAlpha = 0.9;
  const bandY = y + player.radius * 0.34;
  ctx.fillRect(player.x - player.radius, bandY, player.radius * 2, 5);
  ctx.globalAlpha = 1;
  ctx.restore();

  // Facing tick so dribble direction reads at speed.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(player.x + player.faceX * (player.radius - 5), y + player.faceY * (player.radius - 5));
  ctx.lineTo(player.x + player.faceX * (player.radius + 3), y + player.faceY * (player.radius + 3));
  ctx.stroke();

  text(ctx, String(player.num), player.x, y - 3, 17, '#ffffff');
  // Head dot toward the facing side.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(player.x + player.faceX * 11, y + player.faceY * 11 - 7, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,16,40,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // Motion trail.
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const t = i / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${0.05 + t * 0.16})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, BALL_RADIUS * (0.45 + t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow separates from the ball as the shot rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 0.24, ball.y + 7, BALL_RADIUS * (1 - clamp(ball.z / 320, 0, 0.45)), 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const lift = ball.z * 0.55;
  const radius = BALL_RADIUS * (1 + clamp(ball.z / 260, 0, 0.5));
  const by = ball.y - lift;
  const grad = ctx.createRadialGradient(ball.x - 4, by - 5, 2, ball.x, by, radius + 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#c9d4e2');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,40,0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Pentagon patches.
  ctx.fillStyle = '#17233f';
  const spin = (ball.x + ball.y) * 0.02;
  for (let i = 0; i < 5; i++) {
    const angle = spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.58, by + Math.sin(angle) * radius * 0.58, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAimAndCharge(ctx, state) {
  const me = state.controlled;
  if (state.ball.owner !== me || state.phase !== 'play') return;
  const ball = state.ball;
  const dx = state.aim.x - ball.x;
  const dy = state.aim.y - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const reach = 90 + state.charge * 230;
  const ex = ball.x + (dx / dist) * reach;
  const ey = ball.y + (dy / dist) * reach;
  ctx.strokeStyle = state.charging ? '#ffe93f' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = state.charging ? 4 : 2.4;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrow head + aim reticle at the pointer.
  ctx.fillStyle = state.charging ? '#ffe93f' : 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(ex, ey, state.charging ? 7 : 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,63,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(state.aim.x, state.aim.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(state.aim.x - 16, state.aim.y); ctx.lineTo(state.aim.x - 6, state.aim.y);
  ctx.moveTo(state.aim.x + 6, state.aim.y); ctx.lineTo(state.aim.x + 16, state.aim.y);
  ctx.moveTo(state.aim.x, state.aim.y - 16); ctx.lineTo(state.aim.x, state.aim.y - 6);
  ctx.moveTo(state.aim.x, state.aim.y + 6); ctx.lineTo(state.aim.x, state.aim.y + 16);
  ctx.stroke();

  if (state.charging) {
    // Power bar floating over the shooter.
    const w = 86;
    const x = me.x - w / 2;
    const y = me.y - me.radius - 58;
    ctx.fillStyle = 'rgba(5,10,28,0.78)';
    roundRect(ctx, x - 3, y - 3, w + 6, 16, 6);
    ctx.fill();
    const powerGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    powerGrad.addColorStop(0, '#37e08b');
    powerGrad.addColorStop(0.62, '#ffe93f');
    powerGrad.addColorStop(1, '#ff4d4d');
    ctx.fillStyle = powerGrad;
    roundRect(ctx, x, y, w * state.charge, 10, 5);
    ctx.fill();
    text(ctx, 'POWER', me.x, y - 12, 11, '#ffe93f');
  }
}

function matchClockText(state) {
  const scaled = (state.elapsed / MATCH_SECONDS) * 90 * 60;
  const minutes = Math.floor(scaled / 60);
  const seconds = Math.floor(scaled % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function possessionShare(state) {
  const total = state.stats.possession.home + state.stats.possession.away;
  if (total < 0.5) return 50;
  return Math.round((state.stats.possession.home / total) * 100);
}

function drawScoreboard(ctx, state) {
  // Title block.
  ctx.fillStyle = 'rgba(7,12,32,0.88)';
  roundRect(ctx, 18, 12, 308, 62, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,181,229,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'NEON STRIKER 5s', 36, 33, 27, '#ffffff', 'left', 900);
  text(ctx, '5 v 5  •  90-second match  •  first to glory', 36, 59, 13.5, '#9ad1d4', 'left', 600);

  // Score pill.
  const pillX = 452;
  ctx.fillStyle = 'rgba(7,12,32,0.92)';
  roundRect(ctx, pillX, 10, 376, 66, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, pillX + 12, 20, 118, 46, 10);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, pillX + 246, 20, 118, 46, 10);
  ctx.fill();
  text(ctx, 'AZURE', pillX + 71, 43, 21, '#ffffff', 'center', 900);
  text(ctx, 'CRIMSON', pillX + 305, 43, 21, '#ffffff', 'center', 900);
  text(ctx, `${state.score.home} - ${state.score.away}`, pillX + 188, 44, 40, '#ffffff', 'center', 900);

  // Clock pill with a draining bar.
  const clockX = 852;
  ctx.fillStyle = 'rgba(7,12,32,0.92)';
  roundRect(ctx, clockX, 10, 178, 66, 16);
  ctx.fill();
  ctx.strokeStyle = state.timeLeft < 10 && state.phase === 'play' ? '#ff4d4d' : 'rgba(255,255,255,0.35)';
  ctx.stroke();
  text(ctx, matchClockText(state), clockX + 89, 34, 32, state.timeLeft < 10 ? '#ff8080' : '#ffe93f', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, clockX + 16, 58, 146, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#37e08b';
  roundRect(ctx, clockX + 16, 58, 146 * clamp(state.timeLeft / MATCH_SECONDS, 0, 1), 8, 4);
  ctx.fill();

  // Crowd excitement + live stats.
  const statsX = 1052;
  ctx.fillStyle = 'rgba(7,12,32,0.88)';
  roundRect(ctx, statsX, 10, 210, 66, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  text(ctx, 'CROWD', statsX + 14, 26, 12, '#9ad1d4', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, statsX + 70, 20, 124, 11, 5);
  ctx.fill();
  ctx.fillStyle = state.crowd > 0.72 ? '#ff4d8d' : '#ffb340';
  roundRect(ctx, statsX + 70, 20, 124 * state.crowd, 11, 5);
  ctx.fill();
  const share = possessionShare(state);
  text(ctx, `Shots ${state.stats.shots.home}-${state.stats.shots.away}   Possession ${share}%`, statsX + 14, 52, 14.5, '#e8fbff', 'left', 700);
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(7,12,32,0.9)';
  roundRect(ctx, 18, 664, 880, 46, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const me = state.controlled;
  text(ctx, 'STAMINA', 34, 680, 11.5, '#9ad1d4', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 34, 690, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = me.stamina > 0.3 ? '#37e08b' : '#ff4d4d';
  roundRect(ctx, 34, 690, 150 * clamp(me.stamina, 0, 1), 10, 5);
  ctx.fill();

  text(ctx, 'SHOT POWER', 204, 680, 11.5, '#9ad1d4', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 204, 690, 150, 10, 5);
  ctx.fill();
  const powerGrad = ctx.createLinearGradient(204, 0, 354, 0);
  powerGrad.addColorStop(0, '#37e08b');
  powerGrad.addColorStop(0.62, '#ffe93f');
  powerGrad.addColorStop(1, '#ff4d4d');
  ctx.fillStyle = powerGrad;
  roundRect(ctx, 204, 690, 150 * state.charge, 10, 5);
  ctx.fill();

  text(ctx, 'WASD move  •  Shift sprint  •  hold Space shoot  •  X pass  •  K tackle',
    376, 687, 14.5, '#e8fbff', 'left', 650);

  // Commentary line.
  if (state.messageT > 0 && state.message) {
    ctx.fillStyle = 'rgba(7,12,32,0.82)';
    const w = Math.max(300, state.message.length * 9.4 + 36);
    roundRect(ctx, CENTRE.x - w / 2, PITCH_BOTTOM - 44, w, 34, 10);
    ctx.fill();
    text(ctx, state.message, CENTRE.x, PITCH_BOTTOM - 27, 17, '#ffe93f', 'center', 750);
  }
}

function drawMinimap(ctx, state) {
  const x = 922;
  const y = 656;
  const w = 340;
  const h = 56;
  ctx.fillStyle = 'rgba(7,12,32,0.9)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const mx = x + 12;
  const my = y + 8;
  const mw = w - 24;
  const mh = h - 16;
  ctx.fillStyle = '#1e6b38';
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my);
  ctx.lineTo(mx + mw / 2, my + mh);
  ctx.stroke();
  const toMap = (px, py) => ({
    x: mx + ((px - PITCH.x) / PITCH.width) * mw,
    y: my + ((py - PITCH.y) / PITCH.height) * mh,
  });
  for (const player of state.players) {
    const point = toMap(player.x, player.y);
    ctx.fillStyle = player === state.controlled ? '#ffe93f' : TEAMS[player.team].shirt;
    ctx.beginPath();
    ctx.arc(point.x, point.y, player === state.controlled ? 4.4 : 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const ballPoint = toMap(state.ball.x, state.ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ballPoint.x, ballPoint.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#17233f';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const tone = state.banner.tone ? TEAMS[state.banner.tone].shirt : '#ffffff';
  const w = 580;
  const h = 112;
  const x = CENTRE.x - w / 2;
  // High on the pitch so the ball and both teams stay visible beneath it.
  const y = PITCH.y + 16;
  ctx.fillStyle = 'rgba(5,9,26,0.82)';
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = tone;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, state.banner.text, CENTRE.x, y + 42, 56, '#ffffff', 'center', 900);
  text(ctx, state.banner.sub, CENTRE.x, y + 86, 23, '#ffe93f', 'center', 750);
}

function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    ctx.restore();
  }
  for (const particle of state.particles) {
    ctx.globalAlpha = clamp(1 - particle.age / particle.life, 0, 1);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitlePanel(ctx) {
  ctx.fillStyle = 'rgba(5,9,26,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760;
  const h = 392;
  const x = CENTRE.x - w / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(7,12,32,0.94)';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.strokeStyle = '#12b5e5';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  text(ctx, 'NEON STRIKER 5s', CENTRE.x, y + 62, 58, '#ffffff', 'center', 900);
  text(ctx, 'AZURE (you)  vs  CRIMSON  —  five a side under the lights', CENTRE.x, y + 112, 21, '#9ad1d4', 'center', 700);
  const lines = [
    'WASD / arrows — move        Shift — sprint (watch stamina)',
    'Hold Space — charge a shot, mouse aims, release to fire',
    'X — pass to the free man      K — slide tackle (fouls hurt!)',
    'Q — switch player      P — pause      R — restart      M — mute',
    '90 seconds on the clock. Press, pass, shoot — top bins win games.',
  ];
  lines.forEach((line, i) => text(ctx, line, CENTRE.x, y + 162 + i * 36, 19, '#e8fbff', 'center', 620));
  ctx.fillStyle = '#37e08b';
  roundRect(ctx, CENTRE.x - 190, y + h - 66, 380, 48, 14);
  ctx.fill();
  text(ctx, 'PRESS ENTER TO KICK OFF', CENTRE.x, y + h - 41, 22, '#06240f', 'center', 900);
}

function drawFullTimePanel(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,26,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 700;
  const h = 430;
  const x = CENTRE.x - w / 2;
  const y = 132;
  ctx.fillStyle = 'rgba(7,12,32,0.95)';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  text(ctx, 'FULL TIME', CENTRE.x, y + 52, 54, '#ffffff', 'center', 900);
  const verdict = state.score.home > state.score.away
    ? 'AZURE WIN THE NIGHT!'
    : state.score.home < state.score.away ? 'CRIMSON TAKE IT' : 'HONOURS EVEN';
  text(ctx, verdict, CENTRE.x, y + 102, 26, '#ffe93f', 'center', 850);
  text(ctx, `AZURE  ${state.score.home} - ${state.score.away}  CRIMSON`, CENTRE.x, y + 152, 40, '#ffffff', 'center', 900);

  const share = possessionShare(state);
  const rows = [
    ['Shots', state.stats.shots.home, state.stats.shots.away],
    ['On target', state.stats.onTarget.home, state.stats.onTarget.away],
    ['Passes', state.stats.passes.home, state.stats.passes.away],
    ['Tackles won', state.stats.tackles.home, state.stats.tackles.away],
    ['Fouls', state.stats.fouls.home, state.stats.fouls.away],
    ['Possession', `${share}%`, `${100 - share}%`],
  ];
  rows.forEach((row, i) => {
    const ry = y + 202 + i * 32;
    text(ctx, String(row[1]), CENTRE.x - 190, ry, 20, TEAMS.home.shirt, 'center', 850);
    text(ctx, row[0], CENTRE.x, ry, 19, '#cfe9f5', 'center', 650);
    text(ctx, String(row[2]), CENTRE.x + 190, ry, 20, TEAMS.away.shirt, 'center', 850);
  });
  text(ctx, 'Press R for a rematch', CENTRE.x, y + h - 30, 21, '#37e08b', 'center', 850);
}

export function renderMatch(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((hash01(state.shake * 91) - 0.5) * state.shake, (hash01(state.shake * 57) - 0.5) * state.shake);
  }
  drawStadium(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  drawAimAndCharge(ctx, state);
  const sorted = state.players.slice().sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  ctx.restore();

  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  drawMinimap(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitlePanel(ctx);
  if (state.phase === 'fulltime') drawFullTimePanel(ctx, state);
  if (state.phase === 'pause') {
    ctx.fillStyle = 'rgba(5,9,26,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', CENTRE.x, CENTRE.y - 18, 64, '#ffffff', 'center', 900);
    text(ctx, 'Press P to play on', CENTRE.x, CENTRE.y + 34, 24, '#9ad1d4', 'center', 700);
  }
}
