// audio.js — every sound in the game is synthesised here, on the spot:
// a strike is a short filtered noise burst with a low thump under it, a
// blocked strike swaps the thump for a woody tick, the special hums as it
// travels, and a knockout drops a slow drum. No audio files exist; the
// WebAudio graph is built the first time the player interacts (browsers
// refuse sound before that), and M mutes.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  burst(freq, dur, gain, type = 'square') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  noise(dur, gain, freq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t);
  }

  whiff() { this.noise(0.07, 0.10, 2400); }
  hit(heavy) {
    this.noise(0.09, 0.30, heavy ? 700 : 1100);
    this.burst(heavy ? 130 : 170, 0.12, 0.35, 'triangle');
  }
  block() {
    this.noise(0.05, 0.18, 3000);
    this.burst(420, 0.05, 0.12, 'square');
  }
  special() {
    this.burst(300, 0.28, 0.16, 'sawtooth');
    this.noise(0.2, 0.08, 1600);
  }
  ko() {
    this.burst(90, 0.6, 0.5, 'sine');
    this.noise(0.4, 0.25, 300);
  }
  bell() { this.burst(880, 0.35, 0.15, 'sine'); }
}
