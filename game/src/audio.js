// Neon Striker 5s — every sound is synthesised with WebAudio at runtime:
// boot thumps, a post ping, whistles and a crowd swell. No audio files, so
// the game stays a handful of text files that play fully offline.

export class StadiumAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.crowdGain = null;
  }

  // Browsers only allow audio after a gesture, so the context is created
  // lazily on the first key press or click (main.js calls unlock()).
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.crowdGain) this.crowdGain.gain.value = this.muted ? 0 : 0.035;
    return this.muted;
  }

  noiseBuffer(seconds) {
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seconds)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // A quiet looped, filtered noise bed reads as a distant crowd murmur.
  startCrowdBed() {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(2.5);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.035;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
  }

  tone({ from, to, seconds, type = 'sine', gain = 0.15, delay = 0 }) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  noiseBurst({ seconds, gain = 0.2, frequency = 900, delay = 0 }) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(start);
  }

  kick(power = 0.5) {
    this.tone({ from: 150 + power * 60, to: 55, seconds: 0.13, gain: 0.22 + power * 0.18 });
    this.noiseBurst({ seconds: 0.05, gain: 0.08, frequency: 1400 });
  }

  pass() {
    this.tone({ from: 130, to: 70, seconds: 0.09, gain: 0.14 });
  }

  tackle() {
    this.noiseBurst({ seconds: 0.12, gain: 0.16, frequency: 420 });
  }

  postPing() {
    this.tone({ from: 1560, to: 1490, seconds: 0.5, type: 'triangle', gain: 0.12 });
    this.tone({ from: 2340, to: 2250, seconds: 0.32, type: 'sine', gain: 0.05 });
  }

  save() {
    this.noiseBurst({ seconds: 0.14, gain: 0.2, frequency: 700 });
    this.tone({ from: 220, to: 110, seconds: 0.16, gain: 0.12 });
  }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      // A breathy edge under the square tone keeps it from sounding harsh.
      this.noiseBurst({ seconds: 0.16, gain: 0.02, frequency: 3200, delay: i * 0.26 });
      this.tone({ from: 2350, to: 2280, seconds: blasts > 1 && i === blasts - 1 ? 0.55 : 0.18, type: 'square', gain: 0.045, delay: i * 0.26 });
    }
  }

  goalCheer() {
    // The crowd bed swells, then settles back to a murmur.
    if (this.context && this.crowdGain && !this.muted) {
      const now = this.context.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(0.035, now);
      this.crowdGain.gain.linearRampToValueAtTime(0.3, now + 0.18);
      this.crowdGain.gain.exponentialRampToValueAtTime(0.05, now + 2.4);
    }
    this.noiseBurst({ seconds: 1.6, gain: 0.16, frequency: 950 });
    this.tone({ from: 523, to: 523, seconds: 0.16, type: 'triangle', gain: 0.1, delay: 0.05 });
    this.tone({ from: 659, to: 659, seconds: 0.16, type: 'triangle', gain: 0.1, delay: 0.22 });
    this.tone({ from: 784, to: 784, seconds: 0.34, type: 'triangle', gain: 0.12, delay: 0.39 });
  }
}
