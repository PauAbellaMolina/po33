// The course only stores lesson identifiers, scores and preferences.
// Days are local calendar dates expressed as ordinals, even across a DST change.
export const dayNumber = (date = new Date()) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;

const key = 'crumb:beat-school:1';
export function loadProgress() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  return {
    done: [], review: [], xp: 0, streak: 0, day: null, oneFinger: false,
    ...saved,
  };
}
export function saveProgress(progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
    return true;
  } catch { return false; }
}
export function streak(progress, today = dayNumber()) {
  return progress.day === today || progress.day === today - 1 ? progress.streak : 0;
}
export function award(progress, lessonId, today = dayNumber()) {
  const fresh = lessonId && !progress.done.includes(lessonId);
  if (fresh) progress.done.push(lessonId);
  const points = fresh ? 10 : 5;
  progress.xp += points;
  if (progress.day !== today) progress.streak = streak(progress, today) + 1;
  progress.day = today;
  return points;
}
export function shuffle(items) {
  const list = items.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export function reviewSet(progress) {
  const missed = progress.done.filter(id => progress.review.includes(id));
  const other = progress.done.filter(id => !progress.review.includes(id));
  return [...shuffle(missed), ...shuffle(other)].slice(0, 3);
}
