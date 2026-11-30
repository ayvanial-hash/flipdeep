// Job: all of PHASEWELL's sound, synthesised at runtime with WebAudio (no files, no samples): the dig
// thunk, the place tick, the brittle crack, the core chime, the dissolve whoosh, the collapse thud and
// the wave's rising hum, whose pitch and level track how close the front is to the delver. Silent-safe.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.hum = null;
    this.humGain = null;
    this.muted = false;
    this.noise = null;
    this.lastDig = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.2;
      }
      this.noise = buf;

      // Wave hum: two detuned voices through a lowpass, always running, steered by proximity.
      const g = this.ctx.createGain();
      g.gain.value = 0;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      lp.connect(g);
      g.connect(this.master);
      const o1 = this.ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 58;
      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 87;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.36;
      o1.connect(lp);
      o2.connect(g2);
      g2.connect(lp);
      o1.start();
      o2.start();
      this.hum = { o1, o2, lp };
      this.humGain = g;

      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.45, this.ctx.currentTime, 0.05);
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  // proximity 0 (wave far) .. 1 (front on top of you)
  wave(proximity) {
    if (!this.ctx || !this.humGain) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, proximity));
    this.humGain.gain.setTargetAtTime(p * p * 0.18, now, 0.18);
    const f = 52 + p * 112;
    this.hum.o1.frequency.setTargetAtTime(f, now, 0.2);
    this.hum.o2.frequency.setTargetAtTime(f * 1.502, now, 0.2);
    this.hum.lp.frequency.setTargetAtTime(220 + p * 1300, now, 0.25);
  }

  env(dur, gain = 0.2, at = 0) {
    const t = this.ctx.currentTime + at;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return { g, t };
  }

  tone(freq, dur, gain = 0.12, type = 'sine', slide = 0, at = 0) {
    if (!this.ctx) return;
    const { g, t } = this.env(dur, gain, at);
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(24, freq + slide), t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noiseHit(dur, freq, q, gain, at = 0) {
    if (!this.ctx || !this.noise) return;
    const { g, t } = this.env(dur, gain, at);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  dig(hard = 0.3) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastDig < 0.07) return;
    this.lastDig = now;
    this.noiseHit(0.16, 220 + hard * 420, 1.4, 0.16);
    this.tone(70 - hard * 20, 0.12, 0.10, 'square', -22);
  }

  place() { this.tone(340, 0.06, 0.08, 'triangle', 70); this.noiseHit(0.03, 1600, 2, 0.04); }
  brittle() { this.noiseHit(0.22, 900, 2.5, 0.10); this.tone(140, 0.18, 0.05, 'sawtooth', -60); }
  chime() {
    this.tone(660, 0.55, 0.10, 'sine', 0);
    this.tone(990, 0.70, 0.07, 'sine', 0, 0.03);
    this.tone(1320, 0.50, 0.04, 'sine', 0, 0.06);
  }
  rider() { this.tone(880, 0.18, 0.05, 'sine', 240); }
  whoosh() { this.noiseHit(0.6, 500, 1.2, 0.16); this.tone(220, 0.5, 0.05, 'sine', -150); }
  collapse() { this.noiseHit(0.7, 120, 0.9, 0.24); this.tone(52, 0.6, 0.14, 'sine', -16); }
  land() { this.noiseHit(0.08, 300, 1.3, 0.05); }
  jump() { this.tone(180, 0.08, 0.03, 'triangle', 50); }
  deny() { this.tone(120, 0.08, 0.05, 'square', -30); }
  hollowerFall() { this.tone(420, 0.35, 0.05, 'sine', -300); }
}
