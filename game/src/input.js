// Neon Striker 5s — keyboard and mouse input.
// Movement is WASD or the arrow keys, Shift sprints, holding Space (or the
// mouse button) charges a shot aimed at the pointer, X/J passes, K tackles,
// Q switches the controlled player, P pauses, R restarts, M mutes.

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyX', 'KeyJ', 'KeyK', 'KeyL',
  'KeyQ', 'KeyP', 'KeyR', 'KeyM', 'Enter', 'ShiftLeft', 'ShiftRight',
]);

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.pressed = new Set();   // edge-triggered, cleared every frame
    this.mouse = { x: view.width * 0.78, y: view.height / 2, down: false };
    this.onFirstGesture = null;
    this.gestureSeen = false;

    window.addEventListener('keydown', (event) => {
      if (GAME_KEYS.has(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
      this.noteGesture();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    canvas.addEventListener('pointermove', (event) => this.trackPointer(event));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      this.trackPointer(event);
      this.mouse.down = true;
      this.noteGesture();
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  noteGesture() {
    if (this.gestureSeen) return;
    this.gestureSeen = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  trackPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * this.view.width;
    this.mouse.y = ((event.clientY - rect.top) / rect.height) * this.view.height;
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  justPressed(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  // Movement vector in pitch space, normalised so diagonals are not faster.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0, active: false };
    return { x: x / len, y: y / len, active: true };
  }

  get sprinting() {
    return this.down('ShiftLeft', 'ShiftRight');
  }

  get chargingShot() {
    return this.down('Space') || this.mouse.down;
  }

  endFrame() {
    this.pressed.clear();
  }
}
