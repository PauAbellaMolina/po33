// Fixed LCD segments. Only the enabled shapes and temporary readout change.
const lcd = document.getElementById('lcd');
const digits = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
  5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', P: 'abefg', S: 'acdfg', F: 'aefg', L: 'def', A: 'abcefg', b: 'cdefg',
};
const horizontal = 'M3.3 0H11q2 0 1.4 1.5l-1 1q-.6.7-1.6.7H4.4q-1 0-1.6-.7l-1-1Q1.2 0 3.3 0Z';
const vertical = 'M1.5 2q-1.5-.5-1.5 2v7l1.5 2q1.7.5 1.7-2V5q0-2-1.7-3Z';
const number = `<path class="segment" d="${horizontal}"/>
  <path class="segment" d="${vertical}" transform="translate(11)"/>
  <path class="segment" d="${vertical}" transform="translate(14.2 28) rotate(180)"/>
  <path class="segment" d="${horizontal}" transform="translate(14.2 28) rotate(180)"/>
  <path class="segment" d="${vertical}" transform="translate(3.2 28) rotate(180)"/>
  <path class="segment" d="${vertical}"/>
  <rect class="segment" x="2.5" y="12.5" width="9.2" height="3" rx="1.5"/>`;
const figures = ['corner', 'guard', 'jab', 'hit', 'slip', 'victory', 'floor', 'impact', 'gloves'];
const poses = ['corner jab hit victory floor', 'guard jab slip victory', 'corner jab hit floor impact', 'guard slip victory floor'];
const ticks = 38;
lcd.innerHTML = `
  <g fill="currentColor">
    <g font-size="13.8" font-weight="800" stroke="currentColor" stroke-width=".87" stroke-linejoin="round">
      <text class="segment" id="hip" x="3.5" y="15.2" textLength="55" lengthAdjust="spacingAndGlyphs">HIP-HOP</text>
      <text class="segment" id="disco" x="60.5" y="15.2" textLength="40" lengthAdjust="spacingAndGlyphs">DISCO</text>
      <text class="segment" id="techno" x="3.5" y="28.6" textLength="57" lengthAdjust="spacingAndGlyphs">TENCHO</text>
    </g>
    <g stroke="currentColor" fill="none" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M138.2 8l-.8 18M152 8l-13 8 12.5 9.5M161.2 25h.2M198 7.5l-3.1 12.2m-1.2 8.3h.1"/>
      <ellipse cx="177.6" cy="17.1" rx="8.1" ry="9.4" transform="rotate(-13 177.6 17.1)"/>
    </g>
    <path id="writing" class="segment" fill-rule="evenodd" d="M209 8h16q2 0 2 2v16q0 2-2 2h-16q-2 0-2-2V10q0-2 2-2Zm8 5a5 5 0 1 0 .1 10 5 5 0 1 0-.1-10"/>
    <path id="playing" class="segment" d="M233 10q0-3 3-1.5l12 7.5q2.5 1.4 0 3.1l-12 7.4q-3 1.6-3-1.5Z"/>
    ${[252, 268.5, 290.5, 306.5].map((x) => `<g class="digit" transform="translate(${x} 3.7) scale(.94 1.03)">${number}</g>`).join('')}
    <g id="colon" class="segment"><circle cx="286.2" cy="12" r="1.7"/><circle cx="286.2" cy="24" r="1.7"/></g>
    <g font-size="9.3" stroke="currentColor" stroke-width=".4">
      <text x="330.8" y="14.8" text-anchor="middle" id="am" class="segment">AM</text>
      <text x="330.8" y="30" text-anchor="middle" id="pm" class="segment">PM</text>
    </g>
    <g id="figures" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-width="2.15">
      ${figures.map((id) => `<use href="art/ring.svg#${id}" class="segment"/>`).join('')}
      <path opacity=".43" d="M326 44q1-3.1 4.7-3.1c4.5 0 6 4.2 1.9 6.6-1.3.8-2 1.7-2 3m-.1 4v.4" stroke-width="3.1"/>
    </g>
    <g id="wave" fill="none" stroke="currentColor" stroke-width="2.55">
      <path class="ghost"/><path/>
    </g>
    <g id="meter">
      <path fill-rule="evenodd" d="M9 115h21q5 0 5 4v9q0 4-5 4H9q-5 0-5-4v-9q0-4 5-4ZM13 118q-1.4 0-1.4 1.5v8q0 1.6 1.4 1.6t1.4-1.6v-8Q14.4 118 13 118Zm5.3 1.6v8q0 1.5 1.4 1.5t1.4-1.5v-4.9l4.7 5.7q1.9 1.8 2.2-.8v-8q0-1.6-1.4-1.6t-1.4 1.6v4.4l-4.5-5.3q-2-1.7-2.4.9Z"/>
      ${Array.from({ length: ticks }, (_, i) => `<rect class="tick segment" x="${40.5 + 6.8 * i}" y="119.8" width="3.75" height="9.2" rx="1.2"/>`).join('')}
      <path fill-rule="evenodd" d="M305 115h28q5 0 5 4v9q0 4-5 4h-28q-4 0-4-4v-9q0-4 4-4ZM309 118c-6.1 0-6.1 11 0 11s6-11 0-11Zm0 2.5c2.6 0 2.6 6 0 6s-2.6-6 0-6Zm6.3-1v6c0 5 9 5 9 0v-6c0-2-2.8-2-2.8 0v5.1c0 2.4-3.4 2.4-3.4 0v-5.1c0-2-2.8-2-2.8 0Zm11.9-1.4c-1.8 0-1.8 2.5 0 2.5h1.7v6.8c0 2 2.8 2 2.8 0v-6.8h1.8c1.9 0 1.9-2.5 0-2.5Z"/>
    </g>
    <text id="notice" x="171" y="130" text-anchor="middle" font-size="12.8"></text>
  </g>`;

const segments = [...lcd.querySelectorAll('.digit')].map((el) => [...el.children]);
const meter = lcd.querySelector('#meter'), bars = [...meter.querySelectorAll('.tick')];
const fighters = [...lcd.querySelectorAll('#figures use')];
const notice = lcd.querySelector('#notice'), wave = lcd.querySelector('#wave');
const set = (el, on) => el.classList.toggle('on', on);
const light = (id, on) => set(document.getElementById(id), on);

let lastNumber, lastPose, lastBars;
function showNumber(value) {
  const str = String(value).slice(-4).padStart(4);
  if (lastNumber === str) return;
  lastNumber = str;
  segments.forEach((parts, i) => parts.forEach((el, j) => {
    set(el, !!digits[str[i]]?.includes('abcdefg'[j]));
  }));
}
function showBars(start, end) {
  const key = start * 100 + end;
  if (lastBars === key) return;
  lastBars = key;
  bars.forEach((el, i) => set(el, i >= start && i < end));
}

const peakCache = new WeakMap();
const samples = 100;
function peaks(data) {
  if (!peakCache.has(data)) {
    const values = Array.from({ length: samples }, (_, i) => {
      const a = Math.floor(i * data.length / samples), b = Math.floor((i + 1) * data.length / samples);
      let m = 0;
      for (let j = a; j < b; j += 8) m = Math.max(m, Math.abs(data[j]));
      return m;
    });
    peakCache.set(data, values);
  }
  return peakCache.get(data);
}
let lastWave, lastRange;
function trace(data, start, end) {
  if (lastWave === data && lastRange === start * 1000 + end) return;
  lastWave = data;
  lastRange = start * 1000 + end;
  let active = '', muted = '';
  data.forEach((p, i) => {
    const height = 1 + Math.round(32 * p);
    const line = `M${13 + i * 3.16} ${74 - height}v${height * 2}`;
    if (i >= start && i < end) active += line;
    else muted += line;
  });
  wave.firstElementChild.setAttribute('d', muted);
  wave.lastElementChild.setAttribute('d', active);
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function drawLCD({ bpm, playing, write, step, rec, trim, slot, range, display, message, blink, strike, volume }) {
  light('hip', bpm < 100);
  light('disco', bpm >= 100 && bpm < 130);
  light('techno', bpm >= 130);
  light('playing', playing);
  light('writing', !!rec || write);
  const time = display == null ? new Date() : null;
  light('am', time && time.getHours() < 12);
  light('pm', time && time.getHours() >= 12);
  light('colon', !!time && blink);
  showNumber(time ? (time.getHours() % 12 || 12) * 100 + time.getMinutes() : display);

  const showWave = rec || (trim && slot);
  const pose = showWave ? -1 : reduced.matches ? 0 : strike ? 2 : step < 0 ? 0 : Math.floor(step / 2) % 4;
  if (pose !== lastPose) {
    lastPose = pose;
    fighters.forEach((el, i) => set(el, !!poses[pose]?.includes(figures[i])));
    wave.style.display = showWave ? '' : 'none';
  }
  let first = 0, last = ticks;
  if (rec) {
    trace(rec.peaks.slice(-samples), 0, samples);
    last = Math.min(ticks, Math.ceil((rec.peaks.at(-1) || 0) * ticks * 1.5));
  } else if (trim && slot) {
    const { start, len } = range;
    trace(peaks(slot.data), Math.floor(start * samples), Math.ceil((start + len) * samples));
    first = Math.floor(start * ticks);
    last = Math.ceil((start + len) * ticks);
  } else if (volume) last = Math.round(volume / 16 * ticks);
  else if (step >= 0) last = Math.ceil((step + 1) / 16 * ticks);
  showBars(first, last);
  if (notice.textContent !== message) {
    notice.textContent = message;
    notice.setAttribute('font-size', message.length > 42 ? 10.8 : 12.8);
    meter.style.display = message ? 'none' : '';
  }
}
