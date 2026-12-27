import * as E from './engine.js';
import { song } from './engine.js';
import { emptyPattern } from './sounds.js';
import { drawLCD } from './lcd.js';
import { createSchool } from './school.js';
const { seq, live, DEFAULTS, isDrum } = E;

const $ = (id) => document.getElementById(id);
const FX = ['loop 16', 'loop 12', 'short', 'shorter', 'unison', 'uni low', 'oct up', 'oct down',
  'stut 4', 'stut 3', 'scratch', 'scr fast', '6/8', 'retrig', 'reverse', 'none'];
const PAGES = ['tone', 'filter', 'trim'];
const TEMPOS = [80, 120, 140], MULTS = [1, 2, 3, 4, 6, 8];

const held = new Set();       // function buttons physically down
let used = false;             // a held button was combined with something
let page = 0, stepMode = false, chaining = false;
let heldStep = null;          // { step, list, note, fresh, used }
let copyTo = -1;              // sliced slot picked while write + sound are held
let micWanted = false;
const flash = Array(16).fill(-Infinity);
let strikeUntil = 0;

const mode = () => ['pattern', 'sound', 'tempo', 'fx'].find((k) => held.has(k)) ?? (held.has('rec') ? 'rec' : null);
let msgTimer, briefNumber = null;
function clearMessage() {
  clearTimeout(msgTimer);
  $('message').textContent = '';
  briefNumber = null;
  repaint();
}
function say(text, ms = 1600, value = null) {
  clearTimeout(msgTimer);
  $('message').textContent = text;
  briefNumber = value;
  msgTimer = setTimeout(clearMessage, ms);
  repaint();
}
let saveTimer;
function changed() {
  repaint();
  if (school.practicing) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => E.save().catch(() => say('Could not save. Storage may be full.', 4000)), 600);
}
live.changed = changed;

// ---- microphone ----------------------------------------------------------
let micTimer;
async function arm() {
  clearTimeout(micTimer);
  micWanted = true;
  const target = song;
  try {
    await E.openMic();
    if (target !== song) return;
    if (!micWanted) return E.closeMic();
    // The permission prompt can swallow the held finger
    if (!held.has('rec')) { release(); say('Mic ready. Hold record + a pad.', 3000); }
    else if (waitingPad >= 0) beginTake(waitingPad);
    else say('Hold a pad to sample', 3000);
  } catch (e) {
    if (target !== song) return;
    disarm();
    say(e.message === 'needs https' ? 'The mic needs an https address' : 'Mic is blocked. Allow it in browser settings.', 4000);
  }
}
function disarm() {
  clearTimeout(micTimer);
  micWanted = false;
  E.closeMic();
}
// Stay open briefly so back-to-back takes start at once
function release() { clearTimeout(micTimer); micTimer = setTimeout(disarm, 10000); }
let recPad = -1, waitingPad = -1; // waitingPad: held before the mic had opened
function beginTake(i) {
  if (!E.micReady()) { waitingPad = i; return say('Mic is starting. Keep holding.'); }
  waitingPad = -1;
  if (E.recording()) return;
  if (E.MEMORY - E.usedSeconds(i) < 0.1) return say('Memory full. Delete a sound first.', 2500);
  clearMessage();
  recPad = i;
  song.slot = i;
  E.startRec(i, endTake);
}
async function endTake() {
  if (recPad < 0) return;
  recPad = -1;
  const target = song;
  const ok = await E.stopRec();
  if (target !== song) return;
  say(ok ? 'Sampled' : 'Too short. Hold the pad while you record.');
  if (!held.has('rec')) release();
  changed();
}

// ---- function buttons ----------------------------------------------------
function keyDown(k) {
  clearMessage();
  E.start().catch(() => say('Audio could not start'));
  if (k === 'tempo' && heldStep) {
    const { note } = heldStep;
    note.m = MULTS[(MULTS.indexOf(note.m ?? 1) + 1) % MULTS.length];
    heldStep.used = true;
    say(`Step plays ${note.m}×`, 1300, note.m);
    return changed();
  }
  if (k === 'play') {
    if (held.size) used = true;
    return E.play().then(repaint).catch(() => say('Audio could not start'));
  }
  if (held.has('rec') && (k === 'sound' || k === 'pattern')) {
    used = true;
    if (k === 'sound') { song.slots[song.slot] = null; say(`Sound ${song.slot + 1} deleted`); }
    else { song.pats[seq.pat] = emptyPattern(); say(`Pattern ${seq.pat + 1} cleared`); }
    return changed();
  }
  if (held.size) used = true; else used = false;
  held.add(k);
  chaining = false;
  if (k === 'write') live.write = true;
  if (k === 'rec' && !school.demo) arm();
}
function keyUp(k) {
  if (!held.delete(k)) return;
  repaint();
  if ((k === 'write' || k === 'sound') && copyTo >= 0) {
    say(E.copySound(song.slot, copyTo) ? `Copied to sound ${copyTo + 1}` : 'Could not copy');
    copyTo = -1; changed();
  }
  if (k === 'write') { live.write = stepMode; live.locks = null; }
  if (k === 'fx') { E.setLiveFx(0); fxPad = -1; }
  if (k === 'rec') {
    waitingPad = -1;
    const take = recPad >= 0 && endTake();
    release();
    return take;
  }
  if (used) return;
  if (k === 'write') { stepMode = !stepMode; live.write = stepMode; say(stepMode ? 'Write on' : 'Write off'); }
  else if (k === 'fx') { page = (page + 1) % 3; say(PAGES[page].toUpperCase()); }
  else if (k === 'tempo') {
    song.bpm = TEMPOS.find((t) => t > song.bpm) ?? TEMPOS[0];
    say('BPM', 1800, song.bpm);
    E.sync(); changed();
  }
}

// ---- pads ----------------------------------------------------------------
let fxPad = -1;
function padDown(i) {
  clearMessage();
  E.start().catch(() => {});
  flash[i] = performance.now();
  if (held.size) used = true;
  const m = mode();
  if (m === 'rec' && school.demo) {
    E.copySound(3, i);
    song.slot = i;
    return say('Demo sample');
  }
  if (m === 'rec') return beginTake(i);
  if (m === 'fx') { fxPad = i; E.setLiveFx(i + 1); return say(FX[i], 1000, 'F ' + (i + 1)); }
  if (m === 'sound' && held.has('write')) {
    const pad = song.pads[song.slot];
    if (copyTo >= 0) {
      say(E.copySlice(song.slot, pad, copyTo, i) ? `Slice copied to ${copyTo + 1}, pad ${i + 1}` : 'Could not copy');
      copyTo = -1;
    } else if (isDrum(song.slot) && isDrum(i)) {
      copyTo = i; // let go to copy it all, or press another pad to copy one slice
      return say('Let go to copy all, or pick a pad for one slice', 3000);
    } else say(E.copySound(song.slot, i) ? `Copied to sound ${i + 1}` : 'Could not copy');
    return changed();
  }
  if (m === 'sound') {
    song.slot = i;
    if (!song.slots[i]) say('Empty. Hold record + this pad to sample.', 2500, 'S ' + (i + 1));
    else say(song.slots[i].name, 1200, 'S ' + (i + 1));
    return changed();
  }
  if (m === 'pattern') {
    if (held.has('write')) {
      song.pats[i] = structuredClone(song.pats[seq.pat]);
      say(`Copied ${seq.pat + 1} to ${i + 1}`);
    } else if (held.has('pattern') && chaining) {
      if (song.chain.length < 128) song.chain.push(i);
    } else {
      E.setChain([i]);
      chaining = true;
    }
    if (!held.has('write')) say(chainLabel(), 1200, 'P ' + (i + 1));
    return changed();
  }
  if (m === 'tempo') { song.volume = i + 1; E.sync(); say('Volume', 1200, i + 1); return changed(); }

  if (stepMode && !held.has('write')) {
    const list = song.pats[E.playhead().pat].steps[i];
    const pad = song.pads[song.slot];
    let note = list.find((n) => n.s === song.slot && n.p === pad);
    const fresh = !note;
    if (fresh) {
      if (!song.slots[song.slot]) return say('This sound is empty');
      note = { s: song.slot, p: pad, l: {} };
      E.putNote(list, note);
      if (!seq.playing) E.trigger(note.s, note.p);
    }
    heldStep = { step: i, list, note, fresh, used: false };
    return changed();
  }
  song.pads[song.slot] = i;
  if (!song.slots[song.slot]) return say('Empty. Hold record + a pad to sample.', 2500);
  strikeUntil = performance.now() + 140;
  const slot = song.slot, target = song;
  E.start().then(() => { if (song === target) E.trigger(slot, i); }).catch(() => say('Audio could not start'));
  if (held.has('write') && seq.playing) { E.writeLive(song.slot, i); changed(); }
}
function padUp(i) {
  repaint();
  if (waitingPad === i) waitingPad = -1;
  if (recPad === i) return endTake();
  if (fxPad === i) { fxPad = -1; E.setLiveFx(0); }
  if (heldStep?.step === i) {
    const { list, note, fresh, used: kept } = heldStep;
    if (!fresh && !kept) { const at = list.indexOf(note); if (at >= 0) list.splice(at, 1); }
    heldStep = null;
    changed();
  }
}

// ---- knobs ---------------------------------------------------------------
const signed = (v) => (v > 0 ? '+' : '') + v;
const pct = (v) => Math.round(v * 100);
const KNOBS = {
  pitch: { lo: -12, hi: 12, show: (v) => `pitch ${signed(Math.round(v))}`, snap: Math.round },
  vol: { lo: 0, hi: 1, show: (v) => `level ${pct(v)}` },
  cut: { lo: -1, hi: 1, show: (v) => (Math.abs(v) < 0.03 ? 'filter off' : `${v < 0 ? 'low' : 'high'} ${pct(Math.abs(v))}`) },
  res: { lo: 0, hi: 1, show: (v) => `peak ${pct(v)}` },
  start: { lo: 0, hi: 0.99, show: (v) => `start ${pct(v)}` },
  len: { lo: 0.002, hi: 1, show: (v) => `length ${pct(v)}` },
  swing: { lo: 0, hi: 1, show: (v) => `swing ${pct(v)}` },
  bpm: { lo: 60, hi: 240, show: (v) => `${Math.round(v)} bpm`, snap: Math.round },
};
const names = () => (mode() === 'tempo' ? ['swing', 'bpm'] : [['pitch', 'vol'], ['cut', 'res'], ['start', 'len']][page]);
function getKnob(name) {
  if (name === 'swing' || name === 'bpm') return song[name];
  return { ...DEFAULTS, ...E.params(song.slot, song.pads[song.slot]), ...live.locks }[name];
}
function showKnob(name, value) {
  const number = KNOBS[name].snap ? value : pct(value);
  say(KNOBS[name].show(value), 1200, number);
}
function setKnob(name, v) {
  const k = KNOBS[name];
  v = Math.min(k.hi, Math.max(k.lo, v));
  const out = k.snap ? k.snap(v) : v;
  if (held.size) used = true;
  if (name === 'swing' || name === 'bpm') {
    song[name] = out;
    E.sync();
  }
  else if (held.has('write') && seq.playing && page < 2) live.locks = { ...live.locks, [name]: out };
  else { const p = E.params(song.slot, song.pads[song.slot]); if (p) p[name] = out; }
  showKnob(name, out);
  changed();
  return v;
}
// Physical touches, keyboard presses and assistive clicks all go through the
// same handlers. The tutor can point to or check an input without faking it.
const controls = new Map(), active = new Map();
function press(id, owner, type) {
  if (active.has(id) || !school.allow(id)) return false;
  const control = controls.get(id);
  const input = { owner, type };
  active.set(id, input);
  control.el.classList.add('down');
  input.pending = control.down?.();
  school.pressed(id);
  return true;
}
function lift(id, owner) {
  const input = active.get(id);
  if (!input || input.owner !== owner) return;
  if (school.keepHeld(id, input.type)) {
    input.owner = 'latched';
    return;
  }
  active.delete(id);
  const control = controls.get(id);
  control.el.classList.remove('down');
  // Releasing just the modifier in a lesson is a retry, never a page change.
  if (school.modifier === id) {
    used = true;
    if (heldStep?.step === id - 1) heldStep.used = true;
  }
  const done = control.up?.();
  school.released(id, done || input.pending);
}

['knobA', 'knobB'].forEach((id, side) => {
  const el = $(id);
  let drag = null;
  controls.set(id, { el, up: () => { drag = null; } });
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!press(id, e.pointerId, e.pointerType)) return;
    el.setPointerCapture(e.pointerId);
    const name = names()[side];
    drag = { id: e.pointerId, name, x: e.clientX, y: e.clientY, v: getKnob(name) };
    showKnob(name, drag.v);
  });
  el.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || active.get(id)?.owner !== e.pointerId) return;
    const move = (e.clientX - drag.x) + (drag.y - e.clientY);
    if (!move) return;
    drag.x = e.clientX; drag.y = e.clientY;
    const k = KNOBS[drag.name], fine = isDrum(song.slot) && page === 2 && mode() !== 'tempo' ? 0.15 : 1;
    drag.v = setKnob(drag.name, drag.v + (move / 190) * (k.hi - k.lo) * fine);
    school.turned(id, getKnob(drag.name));
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(t, (e) => lift(id, e.pointerId));
  }
  el.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    if (active.get(id)?.owner !== e.code && !press(id, e.code, 'keyboard')) return;
    const name = names()[side], k = KNOBS[name];
    setKnob(name, getKnob(name) + d * (k.snap ? 1 : (k.hi - k.lo) / 40));
    school.turned(id, getKnob(name));
  });
});

// ---- input wiring --------------------------------------------------------
const padEls = Array.from({ length: 16 }, (_, i) => {
  const b = document.createElement('button');
  b.className = 'pad';
  b.style.gridArea = `${2 + (i >> 2)} / ${1 + (i % 4)}`;
  b.setAttribute('aria-label', `Pad ${i + 1}`);
  $('deck').append(b);
  bind(b, i + 1, () => padDown(i), () => padUp(i));
  return b;
});
const keyEls = [...document.querySelectorAll('.key')];
for (const b of keyEls) bind(b, b.dataset.key, () => keyDown(b.dataset.key), () => keyUp(b.dataset.key));

function bind(el, id, down, up) {
  const legend = typeof id === 'number' ? 'pad' + id : id;
  controls.set(id, { el, down, up });
  el.innerHTML = `<span class="switch" aria-hidden="true"><i class="led"></i></span>
    <svg class="legend" viewBox="-38 -12 76 24" aria-hidden="true"><use href="art/legends.svg#${legend}"/></svg>`;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (press(id, e.pointerId, e.pointerType)) el.setPointerCapture(e.pointerId);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(t, (e) => lift(id, e.pointerId));
  }
  el.addEventListener('click', (e) => {
    if (e.detail === 0 && press(id, 'click', 'assistive')) lift(id, 'click');
  });
}
const PADKEYS = '1234qwerasdfzxcv';
const FUNKEYS = { 7: 'sound', 8: 'pattern', 9: 'tempo', 5: 'rec', t: 'fx', g: 'play', b: 'write', ' ': 'play' };
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || $('sheet').open || $('school').open) return;
  if (e.key === 'Escape' && school.practicing) return school.back();
  if (e.key === ' ' && document.activeElement?.matches('button')) return;
  const k = e.key.toLowerCase(), i = PADKEYS.indexOf(k);
  const id = i >= 0 ? i + 1 : FUNKEYS[k];
  if (!id) return;
  e.preventDefault();
  press(id, e.code, 'keyboard');
});
window.addEventListener('keyup', (e) => {
  for (const [id, input] of active) if (input.owner === e.code) lift(id, e.code);
});
window.addEventListener('blur', () => {
  for (const [id, input] of active) lift(id, input.owner);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!E.recording()) disarm();
    if (!school.practicing) E.save().catch(() => {});
  } else { E.ctx?.resume(); repaint(); }
});

let freePlay;
function switchSong(practice) {
  if (practice && !freePlay) freePlay = { stepMode, page, pat: seq.pat };
  if (!freePlay) return;
  for (const c of controls.values()) c.el.classList.remove('down');
  held.clear();
  active.clear();
  used = chaining = false;
  heldStep = null;
  waitingPad = recPad = fxPad = copyTo = -1;
  flash.fill(-Infinity);
  strikeUntil = 0;
  disarm();
  E.usePracticeSong(practice);
  stepMode = practice ? false : freePlay.stepMode;
  page = practice ? 0 : freePlay.page;
  live.write = stepMode;
  if (!practice) {
    seq.pat = freePlay.pat;
    freePlay = null;
  }
  clearMessage();
}

const school = createSchool({ controls, active, switchSong, say, lift });

$('menu').onclick = () => {
  $('target').textContent = song.slot + 1;
  $('sheet').showModal();
  $('sheet').scrollTop = 0;
};
$('close').onclick = () => $('sheet').close();
$('file').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('sheet').close();
  try { say((await E.importFile(song.slot, f)) ? `Loaded into sound ${song.slot + 1}` : 'Not enough memory left', 2500); changed(); }
  catch { say('Could not read that audio file', 3000); }
};
$('reset').onclick = () => {
  if (!confirm('This deletes your samples and patterns. Continue?')) return;
  E.factoryReset(); changed(); $('sheet').close();
};

// ---- hardware indicators -------------------------------------------------
const chainLabel = () => 'Pattern ' + song.chain.slice(-7).map((p) => p + 1).join(' → ');
let nextFrame = null, clockTimer;
function repaint() {
  clearTimeout(clockTimer);
  nextFrame ??= requestAnimationFrame(frame);
}
function frame(now) {
  nextFrame = null;
  const head = E.playhead(), m = mode();
  const slot = song.slots[song.slot], pad = song.pads[song.slot], rec = E.recording();
  const pat = song.pats[head.pat], blink = now % 760 < 510;
  const writing = stepMode && !held.has('write');

  padEls.forEach((el, i) => {
    let on = false, current = false;
    if (m === 'sound' || m === 'rec') {
      on = !!song.slots[i];
      if (i === song.slot) { on = false; current = !!rec || blink; }
    } else if (m === 'pattern') {
      on = song.chain.includes(i) || song.pats[i].steps.some((step) => step.length);
      if (i === head.pat) { on = false; current = blink; }
    } else if (m === 'fx') on = fxPad === i;
    else if (m === 'tempo') on = i < song.volume;
    else if (writing) {
      on = pat.steps[i].some((n) => n.s === song.slot && n.p === pad);
      current = i === head.step;
    } else {
      on = now - flash[i] < 130;
      current = head.step >= 0 && pat.steps[head.step].some((n) => n.s === song.slot && n.p === i);
    }
    el.classList.toggle('on', on);
    el.classList.toggle('head', current);
  });
  for (const el of keyEls) {
    const k = el.dataset.key;
    const lit = held.has(k) || (k === 'write' && stepMode) || (k === 'play' && seq.playing);
    el.classList.toggle('lit', lit);
    if ((k === 'write' || k === 'play') && el.getAttribute('aria-pressed') !== String(lit)) {
      el.setAttribute('aria-pressed', lit);
    }
  }

  names().forEach((name, side) => {
    const k = KNOBS[name], v = getKnob(name), el = $(side ? 'knobB' : 'knobA'), label = k.show(v);
    if (el.getAttribute('aria-valuenow') === String(+v.toFixed(3)) && el.getAttribute('aria-valuetext') === label) return;
    const home = DEFAULTS[name] ?? (name === 'bpm' ? 120 : 0);
    el.firstElementChild.style.transform = `rotate(${45 + 280 * (v - home) / (k.hi - k.lo)}deg)`;
    el.setAttribute('aria-valuemin', k.lo);
    el.setAttribute('aria-valuemax', k.hi);
    el.setAttribute('aria-valuenow', +v.toFixed(3));
    el.setAttribute('aria-valuetext', label);
  });

  const status = `Sound ${song.slot + 1} ${slot?.name ?? 'empty'}, pattern ${head.pat + 1}, ${song.bpm} bpm, ${PAGES[page]}`;
  if ($('readout').textContent !== status) $('readout').textContent = status;

  let display = briefNumber, message = $('message').textContent;
  if (rec || m === 'rec') {
    display = Math.max(0, Math.ceil(E.MEMORY - E.usedSeconds(rec?.s) - (rec?.sec || 0)));
    if (!rec && !message) message = 'Seconds free';
  } else if (m === 'sound') {
    display ??= 'S ' + (song.slot + 1);
    message ||= slot?.name || 'Empty';
  } else if (m === 'pattern') {
    display ??= 'P ' + (head.pat + 1);
    message ||= chainLabel();
  } else if (m === 'tempo') {
    display ??= song.bpm;
  } else if (m === 'fx' && fxPad >= 0) {
    display = 'F ' + (fxPad + 1);
    message = FX[fxPad];
  } else if (seq.playing) display ??= song.bpm;

  drawLCD({
    bpm: song.bpm, playing: seq.playing, write: live.write, step: head.step, rec,
    trim: page === 2 && !m, slot, range: { ...DEFAULTS, ...E.params(song.slot, pad) }, display, message,
    blink: now % 1000 < 500, strike: now < strikeUntil, volume: m === 'tempo' ? song.volume : 0,
  });

  // When the instrument is at rest, only the clock's colon needs to blink.
  if (seq.playing || rec || held.size || now < strikeUntil || flash.some((t) => now - t < 130)) repaint();
  else clockTimer = setTimeout(repaint, 500 - (now % 500));
}

// A direct lesson link must snapshot the saved song after IndexedDB is ready.
E.load().catch(() => {}).then(() => { school.openLink(); repaint(); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
