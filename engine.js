import { starterSlots, starterPatterns, slice, trimSilence, normalise } from './sounds.js';

export const MEMORY = 40;          // seconds of sample time, shared by all slots
const VOICES = 4, LOOKAHEAD = 0.1;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const DEFAULTS = { pitch: 0, vol: 0.8, cut: 0, res: 0, start: 0, len: 1 };
export const isDrum = (s) => s >= 8;
// pad 8 plays the sample at its recorded pitch
const semis = (pad) => { const d = pad - 7; return 12 * Math.floor(d / 7) + MAJOR[((d % 7) + 7) % 7]; };

const personalSong = {
  slots: starterSlots(), pats: starterPatterns(),
  bpm: 92, swing: 0.2, volume: 12, slot: 8, pads: Array(16).fill(0), chain: [0, 1],
};
export let song = personalSong;
song.pads.fill(7, 0, 8);

export const seq = { playing: false, step: 0, pat: 0, chainPos: 0, next: 0, shown: -1, shownPat: 0 };
export const fx = { live: 0 };
export let ctx = null;
let bus, master, voices = [], history = [], skip = new Set(), ready;

export const usedSeconds = (except = -1) =>
  song.slots.reduce((t, s, i) => t + (s && i !== except ? s.data.length / s.rate : 0), 0);
export const params = (s, pad) => {
  const slot = song.slots[s];
  return slot ? slot.par[isDrum(s) ? pad : 0] : null;
};
const stepLen = () => 60 / song.bpm / 4;

export function start() {
  if (ready) { if (ctx.state !== 'running') ctx.resume(); return ready; }
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // ignore the iOS mute switch
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  ctx.resume();
  ready = ctx.audioWorklet.addModule('worklet.js').then(() => {
    bus = new AudioWorkletNode(ctx, 'punch-fx', { channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1] });
    master = ctx.createGain();
    bus.connect(master).connect(ctx.destination);
    sync();
  });
  ready.catch(() => { ready = null; });
  return ready;
}
export function sync() {
  if (!bus) return;
  bus.port.postMessage({ step: stepLen() * ctx.sampleRate });
  master.gain.setTargetAtTime((song.volume / 16) ** 1.5, ctx.currentTime, 0.01);
}
export function setLiveFx(n) {
  fx.live = n;
  bus?.port.postMessage({ live: n });
  if (n === 14 && seq.playing) seq.step = 0;
}

function bufferOf(slot) {
  if (!slot.buf) {
    slot.buf = ctx.createBuffer(1, slot.data.length, slot.rate);
    slot.buf.copyToChannel(slot.data, 0);
  }
  return slot.buf;
}
function release(v, t) {
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0, t, 0.004);
  try { v.src.stop(t + 0.03); } catch {}
  voices = voices.filter((o) => o !== v);
}
export function trigger(s, pad, when = 0, locks = {}) {
  const slot = song.slots[s];
  if (!slot || !bus || params(s, pad).len === 0) return;
  const t = Math.max(when, ctx.currentTime);
  const p = { ...DEFAULTS, ...params(s, pad), ...locks };
  voices = voices.filter((v) => v.end > ctx.currentTime);
  for (const v of voices.filter((v) => v.s === s && (!isDrum(s) || v.pad === pad))) release(v, t);
  while (voices.length >= VOICES) release(voices[0], t);

  const rate = 2 ** ((p.pitch + (isDrum(s) ? 0 : semis(pad))) / 12);
  const total = slot.data.length / slot.rate;
  const from = Math.min(p.start, 0.999) * total;
  const dur = Math.max(0.01, Math.min(p.len * total, total - from)) / rate;
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = bufferOf(slot);
  src.playbackRate.value = rate;
  let node = src;
  if (Math.abs(p.cut) > 0.03) {
    const f = ctx.createBiquadFilter();
    f.type = p.cut < 0 ? 'lowpass' : 'highpass';
    f.frequency.value = p.cut < 0 ? 16000 * (70 / 16000) ** -p.cut : 30 * (7000 / 30) ** p.cut;
    f.Q.value = p.res * 18;
    node = src.connect(f);
  }
  const level = p.vol ** 1.5 * 0.8, fade = Math.min(0.006, dur / 4);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + 0.001);
  gain.gain.setValueAtTime(level, t + dur - fade);
  gain.gain.linearRampToValueAtTime(0, t + dur);
  node.connect(gain).connect(bus);
  src.start(t, from);
  src.stop(t + dur + 0.01);
  voices.push({ src, gain, s, pad, end: t + dur });
}

// ---- sequencer -----------------------------------------------------------
// Set by the UI: knob values being written into notes as they pass.
export const live = { write: false, locks: null, changed() {} };
const activeFx = (step) => fx.live || song.pats[seq.pat].fx[step];

function advance() {
  const e = activeFx(seq.step), end = e === 13 ? 12 : e === 14 ? 4 : 16;
  seq.step++;
  if (seq.step < end) return;
  seq.step = 0;
  if (fx.live === 14) return;
  seq.chainPos = (seq.chainPos + 1) % song.chain.length;
  seq.pat = song.chain[seq.chainPos];
}
function tick() {
  if (!seq.playing) return;
  // After a long background freeze, carry on from now instead of catching up
  if (seq.next < ctx.currentTime - 0.3) seq.next = ctx.currentTime + 0.02;
  while (seq.next < ctx.currentTime + LOOKAHEAD) {
    const { step } = seq, pat = song.pats[seq.pat];
    const t = seq.next + (step % 2 ? song.swing * stepLen() * 0.6 : 0);
    if (live.write && fx.live) {
      pat.fx[step] = fx.live === 16 ? 0 : fx.live;
      live.changed();
    }
    bus.port.postMessage({ seq: pat.fx[step], at: t });
    for (const n of pat.steps[step]) {
      if (live.locks && n.s === song.slot) { Object.assign(n.l, live.locks); live.changed(); }
      if (skip.delete(n)) continue;
      const times = n.m ?? 1;
      for (let k = 0; k < times; k++) trigger(n.s, n.p, t + (k * stepLen()) / times, n.l);
    }
    history.push({ step, pat: seq.pat, t });
    if (history.length > 32) history.shift();
    seq.next += stepLen();
    advance();
  }
}
// Timer in a worker: page timers are throttled when the screen is busy
const timer = new Worker(URL.createObjectURL(new Blob([`
  let interval;
  onmessage = ({ data: playing }) => {
    clearInterval(interval);
    if (playing) interval = setInterval(() => postMessage(0), 25);
  };
`], { type: 'text/javascript' })));
timer.onmessage = tick;

export async function play() {
  const target = song;
  await start();
  if (target !== song) return;
  if (seq.playing) return stop();
  history = []; skip.clear();
  Object.assign(seq, { playing: true, step: 0, chainPos: 0, pat: song.chain[0], next: ctx.currentTime + 0.05 });
  timer.postMessage(true);
  sync();
  tick();
}
export function stop() {
  seq.playing = false;
  timer.postMessage(false);
  seq.pat = song.chain[seq.chainPos] ?? song.chain[0];
  seq.shown = -1;
  bus?.port.postMessage({ flush: true });
  for (const v of [...voices]) release(v, ctx.currentTime);
}

// Lessons borrow the sequencer. Their samples and patterns live in a separate
// song so even a delayed autosave can only write the player's own work.
export function usePracticeSong(practice) {
  stop();
  setLiveFx(0);
  cancelRecording();
  live.write = false;
  live.locks = null;
  song = practice ?? personalSong;
  seq.chainPos = 0;
  seq.pat = song.chain[0];
  sync();
}
export function setChain(chain) {
  song.chain = chain;
  seq.chainPos = seq.playing ? chain.length - 1 : 0; // when playing, switch at the end of the pattern
  if (!seq.playing) seq.pat = chain[0];
}
// Which step is audible right now, for the display
export function playhead() {
  if (!seq.playing) return { step: -1, pat: seq.pat };
  const now = ctx.currentTime - (ctx.outputLatency || 0);
  let cur = null;
  for (const h of history) if (h.t <= now) cur = h;
  return cur ?? { step: -1, pat: seq.pat };
}
export function writeLive(s, pad) {
  const now = ctx.currentTime - (ctx.outputLatency || 0);
  const upcoming = { step: seq.step, pat: seq.pat, t: seq.next, fresh: true };
  const near = [...history, upcoming].reduce((a, b) => (Math.abs(b.t - now) < Math.abs(a.t - now) ? b : a));
  const list = song.pats[near.pat].steps[near.step];
  if (list.some((n) => n.s === s && n.p === pad)) return;
  const note = { s, p: pad, l: {} };
  putNote(list, note);
  if (near.fresh) skip.add(note); // it was just heard; don't play it twice
}
// Melodic slots hold one note per step, sliced slots can stack
export function putNote(list, note) {
  if (!isDrum(note.s)) for (let i = list.length; i--;) if (list[i].s === note.s) list.splice(i, 1);
  list.push(note);
}

// ---- sampling ------------------------------------------------------------
let mic = null, rec = null, micRequest = 0;
export const micReady = () => !!mic;
export async function openMic() {
  const request = ++micRequest;
  await start();
  if (request !== micRequest || mic) return;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('needs https');
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    if (request !== micRequest) return;
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    throw error;
  }
  if (request !== micRequest) {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  mic = { stream, src: ctx.createMediaStreamSource(stream) };
}
export function closeMic() {
  if (rec) return;
  micRequest++;
  mic?.stream.getTracks().forEach((t) => t.stop());
  mic?.src.disconnect();
  mic = null;
  if (navigator.audioSession?.type === 'play-and-record') navigator.audioSession.type = 'playback';
}
function cancelRecording() {
  if (rec) {
    rec.node.port.onmessage = null;
    rec.node.port.postMessage(0);
    rec.done?.();
    rec = null;
  }
  closeMic();
}
export function startRec(s, onFull) {
  const room = MEMORY - usedSeconds(s);
  const node = new AudioWorkletNode(ctx, 'recorder', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  rec = { s, node, chunks: [], n: 0, peaks: [] };
  const r = rec;
  node.port.onmessage = ({ data }) => {
    if (!data) return r.done?.();
    if (r.n / ctx.sampleRate >= room) { if (!r.full) { r.full = true; onFull(); } return; }
    r.chunks.push(data); r.n += data.length;
    let p = 0;
    for (const v of data) p = Math.max(p, Math.abs(v));
    r.peaks.push(p);
  };
  mic.src.connect(node);
}
export const recording = () => rec && { s: rec.s, sec: rec.n / ctx.sampleRate, peaks: rec.peaks };
export async function stopRec() {
  const r = rec;
  if (!r || r.stopping) return false;
  r.stopping = true;
  await new Promise((ok) => { r.done = ok; r.node.port.postMessage(0); setTimeout(ok, 300); });
  if (r !== rec) return false;
  mic?.src.disconnect(r.node);
  rec = null;
  if (r.n < ctx.sampleRate * 0.08) return false;
  const data = new Float32Array(r.n);
  let o = 0;
  for (const c of r.chunks) { data.set(c, o); o += c.length; }
  return store(r.s, data, ctx.sampleRate, 'take');
}
function store(s, data, rate, name) {
  const d = normalise(trimSilence(data, rate));
  if (d.length < 200) return false;
  song.slots[s] = { name, data: d, rate, par: isDrum(s) ? slice(d, rate) : [{}] };
  return true;
}
// Copies a whole sound, converting between note and slice slots when needed
export function copySound(from, to) {
  const s = song.slots[from];
  if (!s || from === to) return false;
  if (usedSeconds(to) + s.data.length / s.rate > MEMORY) return false;
  const par = isDrum(from) === isDrum(to) ? structuredClone(s.par) : isDrum(to) ? slice(s.data, s.rate) : [{}];
  song.slots[to] = { name: s.name, data: s.data.slice(), rate: s.rate, par };
  return true;
}
export function copySlice(from, pad, to, toPad) {
  const s = song.slots[from], p = s && { ...DEFAULTS, ...s.par[pad] };
  if (!s || !p.len) return false;
  const a = Math.floor(p.start * s.data.length);
  let cut = s.data.slice(a, a + Math.ceil(p.len * s.data.length));
  if (usedSeconds() + cut.length / s.rate > MEMORY) return false;
  const old = song.slots[to] ?? { name: s.name, data: new Float32Array(0), rate: s.rate, par: Array.from({ length: 16 }, () => ({ start: 0, len: 0 })) };
  if (old.rate !== s.rate) {
    const src = cut, r = s.rate / old.rate;
    cut = Float32Array.from({ length: Math.floor(src.length / r) }, (_, i) => src[Math.floor(i * r)]);
  }
  // Append the slice, then rescale the other cut points to the longer sample
  const data = new Float32Array(old.data.length + cut.length), k = old.data.length / data.length;
  data.set(old.data); data.set(cut, old.data.length);
  const par = old.par.map((q) => ({ ...q, start: q.start * k, len: q.len * k }));
  par[toPad] = { ...s.par[pad], start: k, len: 1 - k };
  song.slots[to] = { name: old.name, data, rate: old.rate, par };
  return true;
}
export async function importFile(s, file) {
  const target = song;
  await start();
  const b = await ctx.decodeAudioData(await file.arrayBuffer());
  if (song !== target) return false;
  const room = Math.floor((MEMORY - usedSeconds(s)) * b.sampleRate);
  if (room < b.sampleRate * 0.1) return false;
  const n = Math.min(room, b.length), mono = new Float32Array(n);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const ch = b.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += ch[i] / b.numberOfChannels;
  }
  return store(s, mono, b.sampleRate, file.name.replace(/\.\w+$/, '').slice(0, 10).toLowerCase());
}

// ---- persistence ---------------------------------------------------------
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('crumb', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export async function load() {
  const d = await db();
  const saved = await new Promise((ok, no) => {
    const r = d.transaction('kv').objectStore('kv').get('song');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  d.close();
  if (saved) Object.assign(personalSong, saved);
  if (song === personalSong) seq.pat = song.chain[0];
}
export async function save() {
  const d = await db();
  await new Promise((ok, no) => {
    const tx = d.transaction('kv', 'readwrite');
    const slots = personalSong.slots.map((s) => s && { name: s.name, data: s.data, rate: s.rate, par: s.par });
    tx.objectStore('kv').put({ ...personalSong, slots }, 'song');
    tx.oncomplete = ok; tx.onerror = () => no(tx.error);
  });
  d.close();
}
export function factoryReset() {
  if (seq.playing) stop();
  Object.assign(song, { slots: starterSlots(), pats: starterPatterns(), bpm: 92, swing: 0.2, volume: 12, slot: 8 });
  song.pads.fill(0).fill(7, 0, 8);
  setChain([0, 1]);
  sync();
}
