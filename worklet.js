// Master bus: punch-in effects + soft clip. Mono in, mono out.
const SIZE = 1 << 18, MASK = SIZE - 1;

class PunchFx extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ring = new Float32Array(SIZE);
    this.w = 0;
    this.cap = new Float32Array(sampleRate * 8);
    this.step = sampleRate / 8;   // samples per 16th note
    this.live = 0; this.seq = 0; this.active = 0;
    this.n = 0;                   // samples since the effect started
    this.phase = [0, 0];
    this.gate = 1; this.last = 0; this.declick = 0; this.anchor = 0;
    this.queue = [];
    this.port.onmessage = ({ data }) => {
      if ('step' in data) this.step = data.step;
      if ('live' in data) this.live = data.live;
      if ('seq' in data) this.queue.push(data);
      if (data.flush) { this.queue = []; this.seq = 0; }
    };
  }
  read(delay) {
    const p = this.w - 1 - delay, i = Math.floor(p), f = p - i;
    const a = this.ring[i & MASK], b = this.ring[(i + 1) & MASK];
    return a + (b - a) * f;
  }
  // Two crossfaded grains sweeping a delay line
  shift(rate, k) {
    const G = 2400;
    let p = this.phase[k] + (1 - rate) / G;
    p -= Math.floor(p);
    this.phase[k] = p;
    const q = (p + 0.5) % 1, wp = Math.sin(Math.PI * p) ** 2;
    return this.read(p * G + 1) * wp + this.read(q * G + 1) * (1 - wp);
  }
  loop(x, len) {
    len = Math.min(this.cap.length, Math.max(64, Math.round(len)));
    if (this.n < len) { this.cap[this.n] = x; return x; }
    const i = this.n % len, edge = Math.min(1, i / 48, (len - i) / 48);
    return this.cap[i] * edge;
  }
  chop(x, len) {
    const open = (this.n % len) < len * 0.5 ? 1 : 0;
    this.gate += (open - this.gate) * 0.02;
    return x * this.gate;
  }
  scratch(period) {
    const depth = Math.min(sampleRate * 0.3, period * 0.8);
    return this.read(1 + depth * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.n / period)));
  }
  fx(x) {
    const s = this.step;
    switch (this.active) {
      case 1: return this.loop(x, s * 4);
      case 2: return this.loop(x, s * 3);
      case 3: return this.loop(x, s);
      case 4: return this.loop(x, s / 2);
      case 5: return 0.6 * (x + this.shift(1.012, 0) + this.shift(0.988, 1));
      case 6: return 0.6 * (x + this.shift(0.5, 0) + this.shift(0.99, 1));
      case 7: return this.shift(2, 0);
      case 8: return this.shift(0.5, 0);
      case 9: return this.chop(x, s);
      case 10: return this.chop(x, s * 4 / 3);
      case 11: return this.scratch(s * 4);
      case 12: return this.scratch(s * 1.5);
      case 15: {
        const len = Math.round(s * 4), i = this.n % len;
        if (i === 0) this.anchor = this.w - 1;
        const edge = Math.min(1, i / 96, (len - i) / 96);
        return this.ring[(this.anchor - i) & MASK] * edge;
      }
      default: return x;
    }
  }
  process([input], [output]) {
    const inp = input[0], out = output[0];
    for (let i = 0; i < out.length; i++) {
      const now = currentTime + i / sampleRate;
      while (this.queue.length && this.queue[0].at <= now) this.seq = this.queue.shift().seq;
      const x = inp ? inp[i] : 0;
      this.ring[this.w & MASK] = x;
      this.w++;
      const want = this.live || this.seq;
      const changed = want !== this.active;
      if (changed) { this.active = want; this.n = 0; this.gate = 1; }
      let y = this.fx(x);
      this.n++;
      if (changed) this.declick = this.last - y;
      y += this.declick;
      this.declick *= 0.99;
      this.last = y;
      out[i] = Math.tanh(y);
    }
    for (let c = 1; c < output.length; c++) output[c].set(out);
    return true;
  }
}

class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = true;
    this.port.onmessage = () => { this.on = false; this.port.postMessage(null); };
  }
  process([input]) {
    if (this.on && input[0]) this.port.postMessage(input[0].slice());
    return this.on;
  }
}
registerProcessor('punch-fx', PunchFx);
registerProcessor('recorder', Recorder);
