// The Ash Warden — synthesized sound. No audio files: every effect is a
// few oscillators through one shared context, created on first user input
// so browsers allow it. M toggles mute.

let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (!context) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return null;
    context = new Factory();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, { type = 'sine', start = 0, length = 0.15, gain = 0.12, slideTo = null } = {}) {
  const ctx = audio();
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

function noiseBurst({ start = 0, length = 0.18, gain = 0.1, lowpass = 900 } = {}) {
  const ctx = audio();
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', length: 0.07, gain: 0.06 }); },
  play() { tone(220, { type: 'triangle', length: 0.16, gain: 0.14, slideTo: 330 }); noiseBurst({ length: 0.08, gain: 0.05, lowpass: 2400 }); },
  cast() { tone(880, { type: 'sine', length: 0.3, gain: 0.1, slideTo: 1320 }); tone(440, { start: 0.06, length: 0.3, gain: 0.07 }); },
  attack() { noiseBurst({ length: 0.14, gain: 0.13, lowpass: 1400 }); tone(160, { type: 'square', length: 0.1, gain: 0.05, slideTo: 90 }); },
  hurt() { tone(196, { type: 'sawtooth', length: 0.18, gain: 0.07, slideTo: 130 }); },
  death() { tone(392, { type: 'triangle', length: 0.35, gain: 0.1, slideTo: 98 }); noiseBurst({ length: 0.25, gain: 0.06, lowpass: 600 }); },
  shield() { tone(1175, { type: 'sine', length: 0.22, gain: 0.09 }); tone(1568, { start: 0.05, length: 0.18, gain: 0.06 }); },
  heal() { tone(523, { length: 0.25, gain: 0.08 }); tone(659, { start: 0.1, length: 0.25, gain: 0.08 }); tone(784, { start: 0.2, length: 0.3, gain: 0.08 }); },
  draw() { noiseBurst({ length: 0.06, gain: 0.04, lowpass: 3200 }); },
  turn() { tone(494, { type: 'triangle', length: 0.14, gain: 0.09 }); tone(740, { start: 0.1, length: 0.16, gain: 0.09 }); },
  error() { tone(147, { type: 'square', length: 0.12, gain: 0.05 }); },
  win() { [523, 659, 784, 1047].forEach((freq, i) => tone(freq, { start: i * 0.14, type: 'triangle', length: 0.4, gain: 0.12 })); },
  lose() { [392, 330, 262, 196].forEach((freq, i) => tone(freq, { start: i * 0.18, type: 'triangle', length: 0.45, gain: 0.11 })); },
};
