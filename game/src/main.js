// Neon Striker 5s — entry point: wires input, audio, the match simulation
// and the renderer into a fixed-timestep loop, fits the 1280x720 stage into
// the window, and stages deterministic screenshot scenes when ?shot= is set.

import { VIEW } from './config.js';
import { StadiumAudio } from './audio.js';
import { Input } from './input.js';
import { createMatch, updateMatch } from './match.js';
import { renderMatch } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const state = createMatch(seed);
const audio = new StadiumAudio();
state.audio = audio;

const input = new Input(canvas, VIEW);
input.onFirstGesture = () => audio.unlock();

const shotName = params.get('shot');
const staged = shotName ? stageShot(state, shotName) : false;
if (staged) {
  // Screenshot mode: draw the staged scene once, perfectly still.
  renderMatch(ctx, state);
  window.__shotReady = true;
  status.textContent = `Neon Striker 5s screenshot scene: ${shotName}`;
} else {
  // Never let the clock run while the tab is hidden.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'play') {
      state.phaseBeforePause = 'play';
      state.phase = 'pause';
    }
  });
  let last = performance.now();
  let announcedPhase = state.phase;
  const frame = (now) => {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    updateMatch(state, input, dt);
    input.endFrame();
    renderMatch(ctx, state);
    if (state.phase !== announcedPhase) {
      announcedPhase = state.phase;
      status.textContent = `Neon Striker 5s: ${state.phase}, Azure ${state.score.home}, Crimson ${state.score.away}`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
