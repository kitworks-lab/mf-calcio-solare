export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.noiseBuffer = null;
    this.initialized = false;
  }
  unlock() {
    if (this.initialized || typeof window === 'undefined') return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this._createNoiseBuffer();
      this._startAmbientBed();
      this.initialized = true;
    } catch { this.ctx = null; }
  }
  setMuted(m) {
    this.muted = Boolean(m);
    if (this.ambientGain && this.ctx) this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.08);
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }
  _createNoiseBuffer() {
    const c = this.ctx;
    if (!c) return;
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, last = 0; i < len; i++) { last = (last + 0.08 * (Math.random() * 2 - 1)) / 1.08; d[i] = last * 2.2; }
    this.noiseBuffer = buf;
  }
  _startAmbientBed() {
    const c = this.ctx;
    if (!c || !this.noiseBuffer) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuffer; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = 540; f.Q.value = 0.85;
    g.gain.value = this.muted ? 0 : 0.045;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start();
    this.ambientGain = g;
  }
  _ready() {
    if (this.muted || !this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }
  _noise(type, freq, q, vol, dur, stop) {
    if (!this._ready() || !this.noiseBuffer) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuffer;
    f.type = type; f.frequency.setValueAtTime(freq, t);
    if (q) f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + stop);
  }
  playKick(power = 0.5, isPass = false) {
    if (!this._ready()) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(isPass ? 165 : 135 + power * 45, t);
    o.frequency.exponentialRampToValueAtTime(42, t + (isPass ? 0.075 : 0.13));
    g.gain.setValueAtTime(isPass ? 0.16 : 0.24 + power * 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isPass ? 0.085 : 0.15));
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.16);
  }
  playTackle(isSlide = false) {
    this._noise('bandpass', isSlide ? 950 : 620, 1.4, isSlide ? 0.18 : 0.12, isSlide ? 0.24 : 0.1, isSlide ? 0.26 : 0.12);
  }
  playPostClang() {
    if (!this._ready()) return;
    const c = this.ctx, t = c.currentTime;
    for (const freq of [640, 1020, 1490]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.44);
    }
  }
  playNetSwish() { this._noise('highpass', 1600, 0, 0.22, 0.26, 0.28); }
  playWhistle(kind = 'kickoff') {
    if (!this._ready()) return;
    const c = this.ctx, t = c.currentTime;
    const bursts = kind === 'fulltime' ? [[0, 0.18], [0.24, 0.18], [0.48, 0.48]]
      : kind === 'halftime' ? [[0, 0.2], [0.26, 0.36]] : [[0, kind === 'goal' ? 0.38 : 0.24]];
    for (const [off, dur] of bursts) {
      const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), st = t + off;
      o.type = 'sine'; o.frequency.setValueAtTime(2880, st);
      lfo.frequency.setValueAtTime(34, st); lg.gain.setValueAtTime(115, st);
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.001, st); g.gain.linearRampToValueAtTime(0.11, st + 0.02);
      g.gain.setValueAtTime(0.1, st + dur - 0.04); g.gain.exponentialRampToValueAtTime(0.001, st + dur);
      o.connect(g); g.connect(c.destination);
      o.start(st); lfo.start(st); o.stop(st + dur + 0.02); lfo.stop(st + dur + 0.02);
    }
  }
  playCrowdGoal() {
    if (!this._ready()) return;
    const c = this.ctx, t = c.currentTime;
    if (this.ambientGain) {
      const ag = this.ambientGain.gain;
      ag.cancelScheduledValues(t); ag.setValueAtTime(0.05, t);
      ag.linearRampToValueAtTime(0.24, t + 0.35); ag.exponentialRampToValueAtTime(0.045, t + 3.2);
    }
    for (const freq of [293.66, 369.99, 440, 587.33]) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), st = t + 0.06;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, st);
      f.type = 'lowpass'; f.frequency.setValueAtTime(1100, st);
      g.gain.setValueAtTime(0.001, st); g.gain.linearRampToValueAtTime(0.045, t + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      o.connect(f); f.connect(g); g.connect(c.destination); o.start(st); o.stop(t + 1.4);
    }
  }
}
