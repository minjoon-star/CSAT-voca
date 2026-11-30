// Question generation and answer checking.
import { S } from './store.js';
import { shuffle } from './plan.js';

const MARK_RE = /\[([^\]]+)\]/;

export function exampleOf(id) {
  const e = S.examples[id];
  if (!e) return null;
  return { en: e[0], ko: e[1] };
}

// Split an example sentence into [before, target, after].
export function splitTarget(text) {
  const m = MARK_RE.exec(text);
  if (!m) return [text, '', ''];
  return [text.slice(0, m.index), m[1], text.slice(m.index + m[0].length)];
}

function termsOf(meaning) {
  return new Set(
    meaning
      .replace(/\([^)]*\)/g, ' ')
      .split(/[,/;]/)
      .map((x) => x.trim().replace(/^~/, '').trim())
      .filter((x) => x.length >= 2),
  );
}

function related(a, b) {
  if (a.id === b.id) return true;
  if (a.syn.includes(b.id) || b.syn.includes(a.id)) return true;
  const ta = termsOf(a.m);
  for (const x of termsOf(b.m)) if (ta.has(x)) return true;
  return false;
}

function pickDistractors(target, pools, count, needPos) {
  const out = [];
  const seen = new Set([target.id]);
  for (const pool of pools) {
    for (const w of shuffle(pool)) {
      if (out.length >= count) break;
      if (seen.has(w.id)) continue;
      if (needPos && w.pos !== target.pos) continue;
      if (related(target, w)) continue;
      if (out.some((o) => related(o, w))) continue;
      seen.add(w.id);
      out.push(w);
    }
    if (out.length >= count) break;
  }
  return out;
}

function poolsFor(target, scopeIds) {
  const scope = (scopeIds || []).map((id) => S.byId[id]).filter(Boolean);
  const plan = S.state.plan;
  const planIds = plan ? plan.newIds.concat(plan.checkIds) : [];
  const near = shuffle(planIds).slice(0, 300).map((id) => S.byId[id]);
  return [scope, near, S.words];
}

export function makeQuestion(id, type, scopeIds, hard) {
  const w = S.byId[id];
  const ex = exampleOf(id);
  if ((type === 'blank' || type === 'type') && !ex) type = 'mean';
  if (type === 'mean') {
    const ds = pickDistractors(w, poolsFor(w, scopeIds), 3, true);
    if (ds.length < 3) ds.push(...pickDistractors(w, [S.words], 3 - ds.length, false));
    const options = shuffle([w, ...ds]).map((x) => ({ id: x.id, text: x.m }));
    return { id, type, options, answer: id };
  }
  const [before, target, after] = splitTarget(ex.en);
  const [kb, kt, ka] = splitTarget(ex.ko);
  const base = { id, type, before, target, after, ko: { before: kb, target: kt, after: ka }, answer: id };
  if (type === 'blank') {
    const ds = pickDistractors(w, poolsFor(w, scopeIds), 3, true);
    if (ds.length < 3) ds.push(...pickDistractors(w, [S.words], 3 - ds.length, false));
    base.options = shuffle([w, ...ds]).map((x) => ({ id: x.id, text: x.w }));
    return base;
  }
  base.hint = hard ? '' : target.charAt(0);
  return base;
}

// Spread question types over a list of ids.
export function makeTest(ids, opts) {
  const o = Object.assign({ hard: false, scope: ids }, opts || {});
  if (!o.ratio) o.ratio = [0.5, 1 / 3, 1 / 6];
  const list = shuffle(ids);
  const withEx = list.filter((id) => S.examples[id]);
  const n = list.length;
  let nType = Math.round(n * o.ratio[2]);
  let nBlank = Math.round(n * o.ratio[1]);
  nType = Math.min(nType, withEx.length);
  nBlank = Math.min(nBlank, withEx.length - nType);
  const typeIds = new Set(withEx.slice(0, nType));
  const blankIds = new Set(withEx.slice(nType, nType + nBlank));
  const qs = list.map((id) => {
    const type = typeIds.has(id) ? 'type' : blankIds.has(id) ? 'blank' : 'mean';
    return makeQuestion(id, type, o.scope, o.hard);
  });
  return shuffle(qs);
}

export function normalizeAnswer(s) {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Returns 'ok' | 'syn' | 'bad'
export function checkTyped(q, typed) {
  const full = normalizeAnswer((q.hint || '') + typed);
  const target = normalizeAnswer(q.target);
  if (full === target) return 'ok';
  const w = S.byId[q.id];
  const cand = S.words.find((x) => normalizeAnswer(x.w) === full);
  if (cand && related(w, cand)) return 'syn';
  return 'bad';
}

export function typeLabelKey(type) {
  return type === 'mean' ? 'q.type.mean' : type === 'blank' ? 'q.type.blank' : 'q.type.type';
}

// Choose ids for a weekly or monthly test.
export function composeReview(ids, total, shares) {
  const st = S.state;
  const pool = ids.slice();
  const confused = shuffle(pool.filter((id) => st.marks[id] && st.marks[id].s === 'dis'));
  const wrong = shuffle(pool.filter((id) => st.marks[id] && st.marks[id].wrong > 0 && !confused.includes(id)));
  const rest = shuffle(pool.filter((id) => !confused.includes(id) && !wrong.includes(id)));
  const want = Math.min(total, pool.length);
  const a = confused.slice(0, Math.round(want * shares[0]));
  const b = wrong.slice(0, Math.round(want * shares[1]));
  const chosen = new Set(a.concat(b));
  for (const id of rest.concat(confused, wrong)) {
    if (chosen.size >= want) break;
    chosen.add(id);
  }
  return { ids: Array.from(chosen), counts: [a.length, b.length, chosen.size - a.length - b.length] };
}
