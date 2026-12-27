import { units, lessons } from './course.js';
import { streak } from './progress.js';

export const icon = id => `<svg class="icon" viewBox="0 0 32 32" aria-hidden="true"><use href="art/school.svg#${id}"/></svg>`;
const covers = ['sampler', 'pads', 'tempo', 'mixer'];
const illustration = id => `<span class="illustration ${id}" aria-hidden="true"></span>`;
const num = n => String(n).padStart(2, '0');
const close = (action, label) => `<button class="exit" data-do="${action}" aria-label="${label}">${icon('close')}</button>`;
const top = title => `<div class="school-top">${close('path', 'Back to lessons')}<b>${title}</b></div>`;
const launch = (id, label) => `<button class="primary" data-do="start" data-id="${id}">${label}${icon('next')}</button>`;

function unitPath(unit, i, done, next) {
  const count = unit.lessons.filter(l => done.includes(l.id)).length;
  const stops = unit.lessons.map(lesson => {
    const current = next === lesson, passed = done.includes(lesson.id);
    const status = current ? 'current' : passed ? 'passed' : '';
    const subtitle = passed ? 'Review · 5 XP' : current ? 'Start · 10 XP' : lesson.moves.length + ' moves · 10 XP';
    return `<button class="stop ${status}" data-do="start" data-id="${lesson.id}" ${current ? 'aria-current="step"' : ''}>
      <span class="coin">${icon(lesson.icon)}${passed ? '<i>' + icon('tick') + '</i>' : ''}</span>
      <span class="stop-label"><b>${lesson.name}</b><small>${subtitle}</small></span>
      ${current ? '<span class="go">' + icon('play') + '</span>' : ''}
    </button>`;
  }).join('');
  return `<section class="chapter ${unit.color}" aria-labelledby="unit-${i}">
    <div class="chapter-head">
      <div class="chapter-copy">
        <span class="eyebrow">Unit ${num(i + 1)} · ${count} / ${unit.lessons.length}</span>
        <h2 id="unit-${i}">${unit.title}</h2>
        <div class="chapter-meter" aria-hidden="true">${unit.lessons.map(l => '<i class="' + (done.includes(l.id) ? 'done' : '') + '"></i>').join('')}</div>
      </div>
      ${illustration(covers[i])}
    </div>
    <div class="route">
      <svg class="trail" preserveAspectRatio="none" viewBox="0 0 100 400" aria-hidden="true"><path d="M38 50C38 100 60 100 60 150S60 200 60 250 38 300 38 350"/></svg>
      ${stops}
    </div></section>`;
}
export function pathView(progress, next, saved) {
  const days = streak(progress);
  const review = progress.done.length >= 3;
  return `<div class="map-top"><div class="map-bar">
      ${close('home', 'Back to sampler')}<h1>Beat school</h1>
      <span class="stat" aria-label="${days} day streak">${icon('fire')}${days}</span>
      <span class="stat xp">${icon('bolt')}${Number(progress.xp)} XP</span>
    </div></div>
    <div class="path-body">
      ${!saved ? '<p class="storage">Storage is unavailable. Progress lasts for this session.</p>' : ''}
      ${!next ? `<div class="finished">${icon('cup')} All ${lessons.length} lessons complete!</div>` : ''}
      ${review ? `<button class="review" data-do="mix">${icon('refresh')} Quick review <span>3 questions · 5 XP</span>${icon('next')}</button>` : ''}
      ${units.map((u, i) => unitPath(u, i, progress.done, next)).join('')}
      <p class="footnote">Practice uses a temporary song. Your own sounds and patterns stay untouched.</p>
      <button class="secondary" data-do="home">Back to sampler</button>
    </div>`;
}

export function micView() {
  return `<div class="screen">${top('Record a sample')}
    <div class="centered">${illustration('sampler')}
      <h2>Make a sound</h2>
      <p>Try your voice, a clap or the built-in demo. A practice recording stays on this device and is discarded when you leave the lesson.</p>
      <p id="mic-status" role="status"></p>
    </div>
    <div class="buttons">
      <button class="primary" data-do="mic">${icon('mic')} Use microphone</button>
      <button class="secondary" data-do="demo">Use demo sound</button>
    </div>
  </div>`;
}

export function hintView(title, tip, oneFinger, shortcut, mic) {
  return `<div class="screen">
    <div class="school-top">${close('resume', 'Return to practice')}<b>Hint</b></div>
    <div class="centered hint-body">
      <div class="idea">${icon('hint')}</div>
      <h2>${title}</h2>
      <p>${tip}</p>
      ${shortcut ? `<p class="shortcut">Keyboard <strong>${shortcut}</strong></p>` : ''}
    </div>
    <div class="buttons">
      <label class="assist"><span><strong>One-finger mode</strong>
        <small>Tap a hold key once. It stays down while you make the next move.</small></span>
        <input type="checkbox" id="assist" role="switch" ${oneFinger ? 'checked' : ''}>
      </label>
      ${mic ? '<button class="secondary" data-do="demo">Switch to demo sound</button>' : ''}
      <button class="primary" data-do="resume">Show me on the sampler</button>
    </div>
  </div>`;
}

export function quizView(quiz, choices, round) {
  return `<div class="screen">${top(round || (quiz.sound ? 'Ear check' : 'Quick check'))}
    <div class="quiz-content">
      <h2 class="question">${quiz.prompt}</h2>
      ${quiz.sound ? `<button data-do="listen" class="listen">${icon('speaker')} Listen again</button>` : ''}
      <div class="answers" role="group" aria-label="Answers">
        ${choices.map((choice, i) => `<button class="answer" aria-pressed="false" data-do="pick" data-choice="${i}"><span>${i + 1}</span>${choice}</button>`).join('')}
      </div>
    </div>
    <div class="buttons">
      <div id="result" role="status"></div>
      <button class="primary" id="check" data-do="check" disabled>Check</button>
    </div>
  </div>`;
}

export function winView(points, progress, next, explanation, review, saved) {
  const all = !next && !review;
  const title = all ? 'Course complete!' : review ? 'Review complete!' : 'Lesson complete!';
  const days = streak(progress);
  return `<div class="screen">
    ${top(review ? 'Quick review' : progress.done.length + ' / ' + lessons.length + ' lessons')}
    <div class="centered">
      <div class="celebration">${illustration('record')}${Array.from({ length: 14 }, (_, i) =>
        `<i style="--angle:${i * 26}deg;--delay:${(i % 3) * 55}ms"></i>`).join('')}</div>
      <h2>${title}</h2>
      <p>${explanation}</p>
      <div class="rewards">
        <strong class="xp">${icon('bolt')}+${points} XP</strong>
        <strong>${icon('fire')}${days} day streak</strong>
      </div>
      ${!saved ? '<p class="storage">Progress lasts for this session.</p>' : ''}
    </div>
    <div class="buttons">
      ${next && !review ? `<span class="next-label">Up next · ${next.name}</span>${launch(next.id, 'Next lesson')}`
        : '<button class="primary" data-do="home">Play freely' + icon('next') + '</button>'}
      <button class="secondary" data-do="path">All lessons</button>
    </div>
  </div>`;
}
