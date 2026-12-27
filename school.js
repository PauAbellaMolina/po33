import * as E from './engine.js';
import { lessons, practiceSong } from './course.js';
import { loadProgress, saveProgress, award, shuffle, reviewSet } from './progress.js';
import { pathView, micView, hintView, quizView, winView } from './school-ui.js';

const $ = id => document.getElementById(id);
const byId = id => lessons.find(lesson => lesson.id === id);
const label = id => ({ rec: 'record', fx: 'FX', tempo: 'bpm', knobA: 'knob A', knobB: 'knob B' })[id]
  || (typeof id === 'number' ? 'pad ' + id : id);
const shortcut = key => typeof key === 'number' ? '1234QWERASDFZXCV'[key - 1] :
  ({ sound: '7', pattern: '8', tempo: '9', rec: '5', write: 'B', fx: 'T', play: 'Space', knobA: 'left knob', knobB: 'right knob' })[key];
const motion = matchMedia('(prefers-reduced-motion: reduce)');

export function createSchool({ controls, active, switchSong, say, lift }) {
  const panel = $('school'), progress = loadProgress();
  const nextLesson = () => lessons.find(l => !progress.done.includes(l.id));
  const move = () => run.lesson.moves[run.index];
  const target = () => move().keys[run.key];
  let view = 'free', run = null, saved = true, noticeTimer, mapY = 0;
  let answers, chosen, missed, soundTimer, dialogPress;
  const persist = () => { saved = saveProgress(progress); };
  function updateCount() {
    $('lessonCount').textContent = progress.done.length + ' / ' + lessons.length;
  }
  updateCount();

  function modal(name, html) {
    view = name;
    dialogPress = null;
    panel.dataset.view = name;
    panel.innerHTML = html;
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    panel.querySelector('button')?.focus({ preventScroll: true });
  }
  function markControls() {
    for (const [id, { el }] of controls) {
      const current = view === 'practice' && !run.busy;
      const show = current && (!run.lesson.setup.challenge || run.reveal);
      const needed = show && id === (move().hold != null && !active.has(move().hold) ? move().hold : target());
      el.classList.toggle('aim', !!needed);
      el.classList.toggle('anchored', !!current && active.has(id) && id === move().hold);
      el.classList.toggle('reached', !!current && id === target() && !!run.enough);
      if (needed) el.setAttribute('aria-describedby', 'instruction');
      else el.removeAttribute('aria-describedby');
    }
  }
  function leavePractice() {
    clearTimeout(noticeTimer);
    clearTimeout(soundTimer);
    if (!run) return;
    run = null;
    view = 'path';
    markControls();
    $('unit').classList.remove('training');
    $('coach').hidden = true;
    $('learn').hidden = false;
    $('menu').disabled = false;
    switchSong(null);
  }
  function path() {
    const previous = run?.lesson?.id;
    leavePractice();
    if (E.seq.playing) E.stop();
    modal('path', pathView(progress, nextLesson(), saved));
    if (previous) panel.scrollTop = mapY;
    const goal = panel.querySelector('.current') || panel.querySelector('.review');
    if (goal && (!previous || progress.done.includes(previous))) {
      const rect = goal.getBoundingClientRect();
      if (rect.top < 70 || rect.bottom > innerHeight - 15) goal.scrollIntoView({ block: 'center' });
    }
  }
  function home() {
    leavePractice();
    view = 'free';
    panel.close();
    $('learn').focus({ preventScroll: true });
  }

  // The lesson path has its own shareable URL. Phone Back returns to the
  // path from a lesson, and to the sampler from the path.
  function open() {
    if (E.recording() || active.size) return say('Release the controls to start a lesson.');
    $('sheet').close();
    if (location.hash !== '#learn') history.pushState({ school: 1, fromSampler: true }, '', '#learn');
    path();
  }
  function back() {
    if (view === 'hint') return resume();
    const depth = history.state?.school;
    if (depth && view !== 'free') return history.back();
    if (view === 'path') return exit();
    history.replaceState(null, '', '#learn');
    path();
  }
  function exit() {
    const depth = history.state?.school;
    if (depth && history.state?.fromSampler) return history.go(-depth);
    history.replaceState(null, '', location.pathname + location.search);
    home();
  }
  function route() {
    const [page, id] = location.hash.split('/');
    if (page !== '#learn') {
      if (view !== 'free') home();
      return;
    }
    if (view === 'free' && (E.recording() || active.size)) {
      history.replaceState(null, '', location.pathname + location.search);
      return say('Release the controls to start a lesson.');
    }
    $('sheet').close();
    if (byId(id)) start(id, true);
    else if (id === 'review' && progress.done.length >= 3) start('review', true);
    else path();
  }
  function start(id, fromLink = false) {
    if (view === 'path') mapY = panel.scrollTop;
    if (!fromLink) {
      const replace = location.hash.startsWith('#learn/');
      const depth = replace ? (history.state?.school || 0) : (history.state?.school || 0) + 1;
      const state = { school: depth, fromSampler: history.state?.fromSampler };
      history[replace ? 'replaceState' : 'pushState'](state, '', '#learn/' + id);
    }
    leavePractice();
    const mix = id === 'review' ? reviewSet(progress) : null;
    const lesson = byId(mix ? mix[0] : id);
    run = { lesson, index: 0, key: 0, mix, round: 0 };
    switchSong(practiceSong(lesson.setup, E.song.volume));
    if (!fromLink) E.start().catch(() => {});
    if (mix) quiz();
    else if (lesson.setup.mic) modal('mic', micView());
    else practice();
  }
  $('learn').onclick = $('lessons').onclick = open;
  $('leave').onclick = back;
  panel.addEventListener('cancel', e => { e.preventDefault(); back(); });
  window.addEventListener('hashchange', route);

  function practice() {
    view = 'practice';
    panel.close();
    $('unit').classList.add('training');
    $('coach').hidden = false;
    $('learn').hidden = true;
    $('menu').disabled = true;
    $('coach').focus({ preventScroll: true });
    drawMove();
  }
  function tip() {
    const m = move();
    if (run.demo && m.hold === 'rec') return 'Hold record and tap pad 7 to load a demo without opening the microphone.';
    if (m.tip) return m.tip;
    if (m.hold != null) return 'Keep ' + label(m.hold) + ' down while pressing ' + label(target()) + '. Release both to continue.';
    if (typeof target() === 'number') {
      const n = target() - 1;
      return 'Tap pad ' + (n + 1) + '. In the numbered grid it’s in row ' + (1 + (n >> 2)) + ', column ' + (1 + n % 4) + '.';
    }
    return 'Tap the highlighted ' + label(target()) + ' switch and let go.';
  }
  function drawMove() {
    clearTimeout(noticeTimer);
    const m = move(), count = run.lesson.moves.length;
    const step = run.index + run.key / m.keys.length;
    $('fill').style.transform = 'scaleX(' + step / (count + 1) + ')';
    $('counter').textContent = (run.index + 1) + ' / ' + (count + 1);
    $('task').className = '';
    $('instruction').textContent = m.title;
    $('concept').textContent = m.why;
    if (run.demo && m.hold === 'rec') $('concept').textContent = 'Hold record, tap 7 and let go. We’ll use a demo sound instead of the mic.';
    if (m.hold != null && active.has(m.hold)) {
      const held = active.get(m.hold).owner === 'latched';
      const sustain = m.hold === 'fx' || (m.hold === 'rec' && !run.demo);
      $('instruction').textContent = m.goal ? m.title : (sustain ? 'Now hold ' : 'Now tap ') + label(target());
      $('concept').textContent = m.goal ? m.why
        : m.hold === 'rec' && !run.demo ? 'Say “hey” while you hold pad 7. Let go when you’re done.'
        : m.hold === 'fx' ? 'Listen to the effect. Release the pad to bring the loop back.'
        : held ? 'Holding ' + label(m.hold) + ' for you. It releases after this move.'
        : 'Keep holding ' + label(m.hold) + ' while you tap ' + label(target()) + '.';
    } else if (run.key > 0) {
      $('instruction').textContent = 'Next, tap ' + label(target());
    }
    markControls();
  }
  function nudge(message, id) {
    clearTimeout(noticeTimer);
    run.reveal = true;
    markControls();
    $('task').className = 'retry';
    $('concept').textContent = message;
    const el = controls.get(id)?.el;
    if (el && !motion.matches) el.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 170);
    noticeTimer = setTimeout(() => { if (view === 'practice') drawMove(); }, 2800);
  }
  function advance() {
    run.index++;
    run.key = 0;
    run.reveal = run.enough = false;
    if (run.index === run.lesson.moves.length) return quiz();
    drawMove();
    if (!motion.matches) {
      $('task').animate([{ opacity: .65 }, { opacity: 1 }], 115);
    }
  }
  // Accept only the current gesture. A wrong press should teach the next
  // move without e.g. opening a microphone or overwriting a step.
  function allow(id) {
    if (view === 'free') return !$('sheet').open;
    if (view !== 'practice' || run.busy) return false;
    const m = move();
    if (m.hold != null && !active.has(m.hold)) {
      if (active.size) return false;
      if (run.key === m.keys.length) return false;
      if (id === m.hold) return true;
      nudge('First hold ' + label(m.hold) + ', then use ' + label(target()) + ' with another finger.', id);
      return false;
    }
    if (target() == null) return false;
    if (id !== target()) {
      nudge(m.goal ? m.tip : 'Try ' + label(target()) + ' next. Look for the glowing ring.', id);
      return false;
    }
    return true;
  }
  function pressed(id) {
    if (view !== 'practice') return;
    if (id === move().hold || $('task').className === 'retry') drawMove();
  }
  function turned(id, value) {
    if (view !== 'practice' || id !== target()) return;
    const reached = move().goal(value);
    if (reached === run.enough) return;
    run.enough = reached;
    drawMove();
    if (reached) {
      $('task').className = 'success';
      $('concept').textContent = 'That’s it! Let go to keep this setting.';
    }
  }
  function keepHeld(id, type) {
    if (view !== 'practice' || id !== move().hold || run.key || active.size !== 1 || active.get(id).owner === 'latched') return false;
    if (type !== 'mouse' && type !== 'assistive' && !progress.oneFinger) return false;
    queueMicrotask(() => { if (view === 'practice') drawMove(); });
    return true;
  }
  function released(id, pending) {
    if (view !== 'practice') return;
    const m = move();
    if (pending?.then) run.pending = pending;
    if (id === target()) {
      if (m.goal && !run.enough) {
        nudge(m.tip);
        return;
      }
      run.key++;
    }
    if (target() != null) {
      if (id === m.hold) {
        if (active.size) return;
        run.key = 0;
        drawMove();
        return nudge(progress.oneFinger ? tip() : 'Keep ' + label(id) + ' down for the whole move. Tap the bulb for one-finger mode.');
      }
      if (m.hold != null && !active.has(m.hold)) {
        run.key = 0;
        drawMove();
        return nudge(m.tip);
      }
      drawMove();
      return;
    }
    if (active.get(m.hold)?.owner === 'latched') return lift(m.hold, 'latched');
    if (active.size) {
      clearTimeout(noticeTimer);
      $('task').className = 'success';
      $('concept').textContent = 'Good! Let go to continue.';
      markControls();
      return;
    }
    if (!run.pending && m.hold !== 'rec') return advance();
    const current = run;
    run.busy = true;
    markControls();
    Promise.resolve(run.pending).then(() => {
      if (run !== current || view !== 'practice') return;
      run.busy = false;
      run.pending = null;
      if (m.hold === 'rec') {
        E.closeMic();
        if (!E.song.slots[6]) {
          run.key = 0;
          return nudge('Hold both for a second and make a sound. The bulb also offers a demo.');
        }
      }
      if (m.startsLoop && !E.seq.playing) {
        run.key = 0;
        return nudge('Audio didn’t start. Tap play to try again.');
      }
      advance();
    });
  }

  $('hint').onclick = () => {
    if (view !== 'practice' || run.busy || E.recording()) return;
    if (active.get(move().hold)?.owner === 'latched') lift(move().hold, 'latched');
    if (active.size || view !== 'practice') return;
    run.reveal = true;
    run.resume = E.seq.playing;
    if (run.resume) E.stop();
    const m = move();
    const keys = [m.hold, ...m.keys].filter(k => k != null).map(shortcut);
    modal('hint', hintView(m.title, tip(), progress.oneFinger, keys.join(m.hold != null ? ' + ' : ' → '), m.hold === 'rec' && !run.demo));
    $('assist').onchange = e => { progress.oneFinger = e.target.checked; persist(); };
  };
  function resume() {
    if (run.resume) E.play().catch(() => {});
    practice();
  }
  async function microphone(button) {
    const current = run;
    button.disabled = true;
    $('mic-status').textContent = 'Allow microphone access, or try the demo below.';
    try {
      await E.openMic();
      if (current !== run || view !== 'mic') return;
      if (E.micReady()) return practice();
      button.disabled = false;
      $('mic-status').textContent = 'Microphone paused. Try again or use the demo sound.';
    } catch {
      if (current !== run || view !== 'mic') return;
      button.disabled = false;
      $('mic-status').textContent = 'Microphone unavailable. Try the demo or allow access in browser settings.';
    }
  }

  function listen() {
    clearTimeout(soundTimer);
    const current = run, lesson = run.lesson;
    const sounds = lesson.quiz.sound;
    E.start().then(() => {
      if (view === 'quiz' && current === run && run.lesson === lesson) {
        E.stop();
        const gap = sounds.length > 2 ? 500 : 850;
        const start = performance.now();
        function playExample(i) {
          const [slot, pad, params] = sounds[i];
          E.trigger(slot - 1, pad - 1, 0, params);
          if (i + 1 < sounds.length) {
            soundTimer = setTimeout(() => playExample(i + 1), start + gap * (i + 1) - performance.now());
          }
        }
        playExample(0);
        if (!motion.matches) panel.querySelector('.listen .icon')?.animate([
          { transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' },
        ], { duration: gap, iterations: sounds.length });
      }
    }).catch(() => {
      if (view === 'quiz' && current === run) $('result').textContent = 'Tap Listen again to enable audio.';
    });
  }
  function quiz() {
    if (E.seq.playing) E.stop();
    clearTimeout(noticeTimer);
    answers = shuffle(run.lesson.quiz.choices);
    missed = false;
    chosen = null;
    const round = run.mix ? 'Quick review · ' + (run.round + 1) + ' / ' + run.mix.length : '';
    modal('quiz', quizView(run.lesson.quiz, answers, round));
    markControls();
    if (run.lesson.quiz.sound) soundTimer = setTimeout(listen, run.mix ? 350 : 670);
  }
  function pick(button) {
    if (button.disabled || view !== 'quiz') return;
    chosen = button;
    for (const b of panel.querySelectorAll('.answer')) b.setAttribute('aria-pressed', b === button);
    $('check').disabled = false;
    $('check').textContent = 'Check';
    $('result').textContent = '';
  }
  function checkAnswer() {
    if (!chosen || view !== 'quiz') return;
    const { id, quiz: q } = run.lesson;
    const good = answers[chosen.dataset.choice] === q.answer;
    if (!good) {
      missed = true;
      if (!progress.review.includes(id)) progress.review.push(id);
      persist();
      chosen.classList.add('wrong');
      chosen.setAttribute('aria-pressed', false);
      chosen.disabled = true;
      chosen = null;
      $('result').className = 'incorrect';
      $('result').innerHTML = '<strong>Try again</strong> ' + q.explanation;
      $('check').disabled = true;
      $('check').textContent = 'Pick another answer';
      $('result').scrollIntoView({ block: 'nearest' });
      return;
    }
    clearTimeout(soundTimer);
    if (q.sound) E.stop();
    if (!missed) progress.review = progress.review.filter(k => k !== id);
    if (run.mix && run.round < run.mix.length - 1) {
      persist();
      view = panel.dataset.view = 'correct';
      chosen.classList.add('right');
      for (const b of panel.querySelectorAll('.answer')) b.disabled = true;
      $('result').className = 'correct';
      $('result').innerHTML = '<strong>Correct!</strong> ' + q.explanation;
      $('check').textContent = 'Continue';
      $('check').dataset.do = 'continue';
      $('check').scrollIntoView({ block: 'nearest' });
      return;
    }
    const points = award(progress, run.mix ? null : id);
    persist();
    updateCount();
    modal('win', winView(points, progress, nextLesson(), q.explanation, run.mix, saved));
  }

  // A phone may synthesize a click after the last pad's pointerup has
  // opened the check. Only accept taps that began on this screen.
  panel.addEventListener('pointerdown', e => { dialogPress = e.target.closest('button'); });
  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    if (e.detail && dialogPress !== button) return;
    switch (button.dataset.do) {
      case 'home': return exit();
      case 'path': return back();
      case 'start': return start(button.dataset.id);
      case 'mix': return start('review');
      case 'mic': return microphone(button);
      case 'demo':
        E.closeMic();
        run.demo = true;
        return practice();
      case 'resume': return resume();
      case 'listen': return listen();
      case 'pick': return pick(button);
      case 'check': return checkAnswer();
      case 'continue':
        run.lesson = byId(run.mix[++run.round]);
        return quiz();
    }
  });
  panel.addEventListener('keydown', e => {
    if (view !== 'quiz' || e.repeat || e.metaKey || e.ctrlKey) return;
    const i = Number(e.key) - 1;
    if (answers[i]) pick(panel.querySelectorAll('.answer')[i]);
    if (e.key === 'Enter' && chosen) {
      e.preventDefault();
      checkAnswer();
    }
  });

  return {
    allow, pressed, keepHeld, released, turned, back,
    openLink() { if (view === 'free') route(); },
    get practicing() { return !!run; },
    get modifier() { return view === 'practice' ? move().hold : null; },
    get demo() { return !!run?.demo; },
  };
}
