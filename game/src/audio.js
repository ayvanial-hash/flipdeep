// Job: every sound PHASEWELL makes, synthesised live with WebAudio (no files, no samples): the dig
// thunk, the place tick, a brittle crack, the four-note core-pickup arpeggio, the beacon ping, the
// dissolve whoosh, the collapse thud, and the wave's low hum, whose pitch and level track how close
// the front is to the delver. Silent-safe: without WebAudio the game still plays.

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
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);

      // A short brown-noise buffer, reused for every percussive hit.
      const length = Math.floor(this.ctx.sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        channel[i] = last * 3.2;
      }
      this.noise = buffer;

      // The wave hum: two detuned voices through a lowpass, always running, steered by proximity.
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 380;
      lowpass.connect(gain);
      gain.connect(this.master);

      const o1 = this.ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 58;
      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 87;
      const o2gain = this.ctx.createGain();
      o2gain.gain.value = 0.36;
      o1.connect(lowpass);
      o2.connect(o2gain);
      o2gain.connect(lowpass);
      o1.start();
      o2.start();

      this.hum = { o1, o2, lowpass };
      this.humGain = gain;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  setMuted(value) {
    this.muted = value;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.45, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // proximity 0 (front far away) .. 1 (front on top of the delver)
  wave(proximity) {
    if (!this.ctx || !this.humGain) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, proximity));
    this.humGain.gain.setTargetAtTime(p * p * 0.18, now, 0.18);
    const frequency = 52 + p * 112;
    this.hum.o1.frequency.setTargetAtTime(frequency, now, 0.2);
    this.hum.o2.frequency.setTargetAtTime(frequency * 1.502, now, 0.2);
    this.hum.lowpass.frequency.setTargetAtTime(220 + p * 1300, now, 0.25);
  }

  envelope(duration, gainValue = 0.2, at = 0) {
    const time = this.ctx.currentTime + at;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainValue, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    return { gain, time };
  }

  tone(frequency, duration, gainValue = 0.12, type = 'sine', slide = 0, at = 0) {
    if (!this.ctx) return;
    const { gain, time } = this.envelope(duration, gainValue, at);
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, time);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(24, frequency + slide), time + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  noiseHit(duration, frequency, q, gainValue, at = 0) {
    if (!this.ctx || !this.noise) return;
    const { gain, time } = this.envelope(duration, gainValue, at);
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = frequency;
    bandpass.Q.value = q;
    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.master);
    source.start(time);
    source.stop(time + duration + 0.02);
  }

  dig(hard = 0.3) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastDig < 0.07) return;
    this.lastDig = now;
    this.noiseHit(0.16, 220 + hard * 420, 1.4, 0.16);
    this.tone(70 - hard * 20, 0.12, 0.10, 'square', -22);
  }

  place() {
    this.tone(340, 0.06, 0.08, 'triangle', 70);
    this.noiseHit(0.03, 1600, 2, 0.04);
  }

  brittle() {
    this.noiseHit(0.22, 900, 2.5, 0.10);
    this.tone(140, 0.18, 0.05, 'sawtooth', -60);
  }

  chime() {
    this.tone(660, 0.55, 0.10, 'sine', 0);
    this.tone(990, 0.70, 0.07, 'sine', 0, 0.03);
    this.tone(1320, 0.50, 0.04, 'sine', 0, 0.06);
  }

  // Four rising notes and a glass shimmer: the reward a sun-core should sound like.
  chimeArp() {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, i) => {
      this.tone(frequency, 0.34 + i * 0.05, 0.105, 'sine', 0, i * 0.055);
      this.tone(frequency * 2, 0.22, 0.026, 'triangle', 0, i * 0.055 + 0.01);
    });
    this.tone(1567.98, 0.5, 0.035, 'sine', 0, 0.22);
    this.noiseHit(0.22, 3200, 3.2, 0.035, 0.12);
  }

  beacon() {
    this.tone(880, 0.16, 0.06, 'sine', 120);
    this.tone(1320, 0.22, 0.03, 'sine', 0, 0.07);
    this.noiseHit(0.10, 2400, 3, 0.03);
  }

  rider() { this.tone(880, 0.18, 0.05, 'sine', 240); }

  whoosh() {
    this.noiseHit(0.6, 500, 1.2, 0.16);
    this.tone(220, 0.5, 0.05, 'sine', -150);
  }

  collapse() {
    this.noiseHit(0.7, 120, 0.9, 0.24);
    this.tone(52, 0.6, 0.14, 'sine', -16);
  }

  land() { this.noiseHit(0.08, 300, 1.3, 0.05); }
  jump() { this.tone(180, 0.08, 0.03, 'triangle', 50); }
  deny() { this.tone(120, 0.08, 0.05, 'square', -30); }
  hollowerFall() { this.tone(420, 0.35, 0.05, 'sine', -300); }
}
