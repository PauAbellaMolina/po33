// Starter sounds, synthesised at first launch so nothing has to be downloaded.
const TAU = Math.PI * 2;
export const RATE = 44100;

const render = (sec, fn) => {
  const d = new Float32Array(Math.round(sec * RATE));
  for (let i = 0; i < d.length; i++) d[i] = fn(i / RATE, i);
  const fade = Math.min(300, d.length);
  for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return normalise(d);
};
export function normalise(d, peak = 0.9) {
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  if (m > 0.001) for (let i = 0; i < d.length; i++) d[i] *= peak / m;
  return d;
}
const noise = () => Math.random() * 2 - 1;
const saw = (p) => 2 * (p - Math.floor(p + 0.5));

const kick = (hi, lo, dec) => (t) =>
  Math.sin(TAU * (lo * t + (hi - lo) * 0.03 * (1 - Math.exp(-t / 0.03)))) * Math.exp(-t / dec);
const snare = (f, dec, tone) => (t) =>
  noise() * Math.exp(-t / dec) * (1 - tone) + Math.sin(TAU * f * t) * Math.exp(-t / 0.06) * tone;
const hat = (dec) => {
  let prev = 0;
  return (t) => { const n = noise(), h = n - prev; prev = n; return h * Math.exp(-t / dec); };
};
const clap = (t) => {
  const burst = t < 0.03 ? Math.exp(-(t % 0.01) / 0.003) : Math.exp(-(t - 0.03) / 0.06);
  return noise() * burst;
};
const metal = (a, b, dec) => (t) =>
  (Math.sign(Math.sin(TAU * a * t)) + Math.sign(Math.sin(TAU * b * t))) * Math.exp(-t / dec);
const blip = (f, dec) => (t) => Math.sin(TAU * f * t) * Math.exp(-t / dec);
const zap = (t) => Math.sin(TAU * 90 * Math.exp(-t * 12) * 3) * Math.exp(-t / 0.12);

function kit(voices) {
  const len = 0.26, each = Math.round(len * RATE), data = new Float32Array(each * 16);
  voices.forEach((v, i) => data.set(render(len, v), i * each));
  return { data, rate: RATE, par: voices.map((_, i) => ({ start: i / 16, len: 1 / 16 })) };
}

export function starterSlots() {
  const slots = Array(16).fill(null);
  const mel = (name, sec, fn) => ({ name, data: render(sec, fn), rate: RATE, par: [{}] });
  let lp = 0;
  slots[0] = mel('bass', 0.9, (t) => {
    const x = saw(65.4 * t) + 0.6 * Math.sin(TAU * 65.4 * t);
    lp += (x - lp) * (0.02 + 0.22 * Math.exp(-t / 0.12));
    return lp * Math.exp(-t / 0.4);
  });
  slots[1] = mel('keys', 1.3, (t) => {
    const f = 261.6;
    return Math.sin(TAU * f * t + 1.8 * Math.exp(-t / 0.2) * Math.sin(TAU * f * 2 * t)) * Math.exp(-t / 0.4);
  });
  let lp2 = 0;
  slots[2] = mel('chord', 1.6, (t) => {
    let x = 0;
    for (const f of [220, 261.6, 329.6, 392]) x += saw(f * t) + saw(f * 1.006 * t);
    lp2 += (x - lp2) * (0.05 + 0.12 * Math.exp(-t / 0.3));
    return lp2 * Math.min(1, t / 0.01) * Math.exp(-t / 0.7);
  });
  slots[3] = mel('glass', 1.2, (t) =>
    (Math.sin(TAU * 523.2 * t) + 0.5 * Math.sin(TAU * 1444 * t) * Math.exp(-t / 0.1)) * Math.exp(-t / 0.35));
  slots[8] = { name: 'kit a', ...kit([
    kick(300, 48, 0.12), kick(180, 60, 0.07), snare(190, 0.07, 0.5), clap,
    hat(0.018), hat(0.09), metal(540, 800, 0.05), blip(1700, 0.02),
    kick(260, 90, 0.1), kick(320, 130, 0.09), kick(420, 180, 0.08), snare(330, 0.03, 0.7),
    hat(0.04), blip(980, 0.05), zap, snare(150, 0.12, 0.2)]) };
  slots[9] = { name: 'kit b', ...kit([
    kick(500, 42, 0.2), (t) => Math.tanh(4 * kick(220, 52, 0.1)(t)), snare(230, 0.1, 0.3), snare(410, 0.02, 0.4),
    hat(0.008), hat(0.14), metal(320, 477, 0.09), metal(1210, 1630, 0.03),
    blip(220, 0.1), blip(330, 0.1), blip(440, 0.1), blip(660, 0.1),
    (t) => noise() * t * 4, clap, zap, metal(90, 133, 0.12)]) };
  return slots;
}

// Finds up to 16 hits; splits the longest gaps when there are fewer.
export function slice(data, rate) {
  const hop = Math.round(rate * 0.006), env = [];
  for (let i = 0; i < data.length; i += hop) {
    let e = 0;
    for (let j = i; j < Math.min(i + hop, data.length); j++) e += data[j] * data[j];
    env.push(Math.sqrt(e / hop));
  }
  const rise = env.map((e, i) => ({ i, v: e - (env[i - 1] ?? 0) }));
  const top = Math.max(...env) * 0.18, gap = Math.ceil(rate * 0.06 / hop), cuts = [0];
  for (const { i, v } of rise.sort((a, b) => b.v - a.v)) {
    if (cuts.length === 16 || v < top) break;
    if (cuts.every((c) => Math.abs(c - i) >= gap)) cuts.push(i);
  }
  const at = cuts.map((c) => (c * hop) / data.length).sort((a, b) => a - b);
  while (at.length < 16) {
    let best = 0, size = 0;
    at.forEach((a, i) => { const d = (at[i + 1] ?? 1) - a; if (d > size) { size = d; best = i; } });
    at.splice(best + 1, 0, at[best] + size / 2);
  }
  return at.map((start, i) => ({ start, len: (at[i + 1] ?? 1) - start }));
}

export function trimSilence(d, rate) {
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  let a = 0;
  while (a < d.length && Math.abs(d[a]) < peak * 0.06) a++;
  return d.slice(Math.max(0, a - Math.round(rate * 0.003)));
}

export function starterPatterns() {
  const pats = Array.from({ length: 16 }, emptyPattern);
  const put = (p, s, pad, steps) => steps.forEach((i) => pats[p].steps[i].push({ s, p: pad, l: {} }));
  for (const p of [0, 1]) {
    put(p, 8, 0, p ? [0, 3, 8, 11] : [0, 6, 10]);
    put(p, 8, 2, [4, 12]);
    put(p, 8, 4, [0, 2, 4, 6, 8, 10, 12]);
    put(p, 8, 5, [14]);
  }
  put(0, 0, 7, [0, 3]); put(0, 0, 9, [6]); put(0, 0, 4, [10, 13]);
  put(0, 1, 11, [2, 7]); put(0, 1, 9, [12]);
  put(1, 0, 5, [0, 3]); put(1, 0, 7, [8]); put(1, 0, 8, [11, 14]);
  put(1, 3, 9, [4]); put(1, 3, 12, [10]);
  return pats;
}
export const emptyPattern = () => ({ steps: Array.from({ length: 16 }, () => []), fx: Array(16).fill(0) });
