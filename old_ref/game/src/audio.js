// The game's sounds, made with the WebAudio tone generator at runtime so the game ships no audio
// files and asks the network for nothing. Each sound is a short envelope on an oscillator; nothing
// starts until the player's first key or click, which is what browsers allow.

/** One short tone sliding from `from` Hz to `to` Hz, held `dur` seconds, starting `delay` s from now. */
function tone(ctx, out, { from, to = from, dur = 0.12, type = 'sine', gain = 0.22, delay = 0 }) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

const SOUNDS = {
  dig: (ctx, out) => tone(ctx, out, { from: 190, to: 70, dur: 0.09, type: 'square', gain: 0.16 }),
  place: (ctx, out) => tone(ctx, out, { from: 250, to: 185, dur: 0.08, type: 'triangle', gain: 0.2 }),
  shard: (ctx, out) => {
    tone(ctx, out, { from: 660, dur: 0.16, type: 'sine', gain: 0.22 });
    tone(ctx, out, { from: 990, dur: 0.22, type: 'sine', gain: 0.16, delay: 0.08 });
  },
  flip: (ctx, out) => {
    tone(ctx, out, { from: 170, to: 760, dur: 0.26, type: 'sine', gain: 0.2 });
    tone(ctx, out, { from: 340, to: 120, dur: 0.2, type: 'triangle', gain: 0.1 });
  },
  start: (ctx, out) => tone(ctx, out, { from: 392, to: 523, dur: 0.2, type: 'triangle', gain: 0.2 }),
  win: (ctx, out) => {
    [523, 659, 784, 1046].forEach((freq, i) => tone(ctx, out, { from: freq, dur: 0.24, type: 'sine', gain: 0.2, delay: i * 0.11 }));
  },
  lose: (ctx, out) => {
    tone(ctx, out, { from: 300, to: 55, dur: 0.55, type: 'sawtooth', gain: 0.18 });
    tone(ctx, out, { from: 150, to: 40, dur: 0.6, type: 'square', gain: 0.1, delay: 0.05 });
  },
};

export function createAudio() {
  let ctx = null;
  let out = null;
  let muted = false;

  function ensure() {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      try {
        ctx = new Ctor();
        out = ctx.createGain();
        out.gain.value = 0.55;
        out.connect(ctx.destination);
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume?.();
    return ctx;
  }

  function play(name) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const sound = SOUNDS[name];
    if (sound) sound(c, out);
  }

  function toggleMuted() {
    muted = !muted;
    return muted;
  }

  return { play, toggleMuted, isMuted: () => muted };
}
