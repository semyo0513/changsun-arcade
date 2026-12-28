// 효과음과 배경 리듬을 코드로 만든다. 음원 파일이 없다.
let ctx = null;
let out = null;
let on = false;
let timer = 0;

export function setSound(value) {
  on = value;
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = 0.35;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  }
  if (on) ctx.resume(); else stopBeat();
}
export const soundOn = () => on;

function tone(f, to, len, type = 'sine', vol = 0.3, at = 0) {
  if (!on) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len);
}
function noise(len, freq, vol = 0.3, at = 0) {
  if (!on) return;
  const t = ctx.currentTime + at;
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = b;
  f.type = 'bandpass';
  f.frequency.value = freq;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(out);
  s.start(t);
}
export const sfx = {
  throw: () => noise(0.14, 1800, 0.25),
  hit: () => { noise(0.2, 700, 0.8); tone(190, 60, 0.18, 'triangle', 0.4); },
  pick: () => { tone(720, 1080, 0.09, 'square', 0.1); tone(1080, 1440, 0.12, 'square', 0.1, 0.07); },
  bank: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.3, i * 0.07)),
  ok: () => { tone(660, 660, 0.1, 'triangle', 0.3); tone(990, 990, 0.18, 'triangle', 0.3, 0.09); },
  no: () => tone(210, 130, 0.3, 'sawtooth', 0.12),
  jump: () => tone(280, 560, 0.16, 'sine', 0.2),
  boost: () => { noise(0.6, 900, 0.5); tone(120, 420, 0.5, 'sawtooth', 0.12); },
  crash: () => { noise(0.35, 320, 1); tone(120, 40, 0.3, 'square', 0.2); },
  slam: () => { tone(90, 30, 0.5, 'sine', 0.9); noise(0.4, 200, 0.9); },
  tick: () => tone(880, 880, 0.08, 'square', 0.12),
  go: () => tone(1320, 1320, 0.4, 'square', 0.15),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.35, i * 0.11)),
};

const BASS = [55, 55, 82.4, 55, 65.4, 65.4, 98, 73.4];
export function startBeat(bpm = 128) {
  stopBeat();
  if (!on) return;
  let n = 0;
  const step = () => {
    const k = n++ % 16;
    if (k % 4 === 0) tone(130, 42, 0.16, 'sine', 0.55);
    if (k % 4 === 2) noise(0.05, 7000, 0.12);
    if (k % 8 === 4) noise(0.12, 1700, 0.2);
    if (k % 2 === 0) { const f = BASS[(n >> 3) % 8]; tone(f * 2, f * 2, 0.13, 'sawtooth', 0.08); }
    timer = setTimeout(step, 15000 / bpm);
  };
  step();
}
export function stopBeat() { clearTimeout(timer); timer = 0; }
