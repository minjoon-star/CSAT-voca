// Level test, word selection, Day plan, weeks and months.
import { S, todayStr } from './store.js';

export const BANDS = 6;
export const DAYS_PER_WEEK = 7;
export const DAYS_PER_MONTH = 28;
export const NEW_RATIO = 0.7;
export const FAKE_WORDS = [
  'conflenate', 'obtorbance', 'perdulcous', 'despirent', 'translumary',
  'submorible', 'progravize', 'disstratify', 'obfunditude', 'reprendible',
];

function shuffle(arr, rnd) {
  const a = arr.slice();
  const r = rnd || Math.random;
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export { shuffle };

// ---------- level test ----------
export function buildLevelTest() {
  const perBand = 9;
  const fakes = shuffle(FAKE_WORDS).slice(0, 6);
  const items = [];
  for (let b = 1; b <= BANDS; b++) {
    const pool = S.words.filter((w) => w.b === b);
    const picks = shuffle(pool).slice(0, perBand).map((w) => ({ kind: 'word', id: w.id, band: b }));
    if (b >= 3) {
      const f = fakes.shift();
      if (f) picks.splice(1 + Math.floor(Math.random() * picks.length), 0, { kind: 'fake', w: f, band: b });
    }
    if (b === BANDS) {
      while (fakes.length) picks.splice(Math.floor(Math.random() * picks.length), 0, { kind: 'fake', w: fakes.shift(), band: b });
    }
    items.push(...picks);
  }
  return items;
}

export function shouldCheck(levelSession) {
  // Ask a meaning check for some "I know it" answers (at most 8 in total).
  const ls = levelSession;
  if (ls.checksAsked >= 8) return false;
  ls.knowStreak = (ls.knowStreak || 0) + 1;
  return ls.knowStreak % 3 === 1;
}

export function scoreLevel(items, answers) {
  const real = { };
  const knowByBand = Array(BANDS + 1).fill(0);
  const totalByBand = Array(BANDS + 1).fill(0);
  let fakeShown = 0;
  let fakeRejected = 0;
  let claimed = 0;
  let checks = 0;
  let checksOk = 0;
  items.forEach((it, i) => {
    const a = answers[i];
    if (!a) return;
    if (it.kind === 'fake') {
      fakeShown++;
      if (a.v === 'new') fakeRejected++;
      return;
    }
    totalByBand[it.band]++;
    if (a.v === 'know') claimed++;
    if (a.check !== undefined) {
      checks++;
      if (a.check) checksOk++;
    }
    const known = a.v === 'know' && a.check !== false;
    if (known) knowByBand[it.band]++;
    real[it.id] = known ? 'k' : a.v === 'seen' ? 's' : 'n';
  });
  const overclaim = fakeShown - fakeRejected;
  const penalty = Math.max(0, 1 - 0.08 * overclaim);
  const rate = [];
  for (let b = 1; b <= BANDS; b++) {
    const r = totalByBand[b] ? knowByBand[b] / totalByBand[b] : 0;
    rate[b] = Math.round(r * penalty * 100) / 100;
  }
  let cutBand = BANDS + 1;
  for (let b = 1; b <= BANDS; b++) {
    if (rate[b] < 0.6) {
      cutBand = b;
      break;
    }
  }
  const realCount = items.filter((x) => x.kind === 'word').length;
  return { at: Date.now(), real, rate, cutBand, fakeShown, fakeRejected, claimed, realCount, checks, checksOk };
}

export function selectWords(level) {
  const U = [];
  const K = [];
  for (const w of S.words) {
    const tested = level.real[w.id];
    let known;
    if (tested) known = tested === 'k';
    else known = (level.rate[w.b] || 0) >= 0.6;
    (known ? K : U).push(w);
  }
  U.sort((a, b) => a.o - b.o);
  const want = Math.min(K.length, Math.round((U.length * (1 - NEW_RATIO)) / NEW_RATIO));
  const kPref = K.slice().sort((a, b) => {
    const sa = a.syn.length ? 0 : 1;
    const sb = b.syn.length ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return a.o - b.o;
  });
  const chosenK = kPref.slice(0, want).sort((a, b) => a.o - b.o);
  return { newIds: U.map((w) => w.id), checkIds: chosenK.map((w) => w.id) };
}

export function createPlan(level) {
  const sel = selectWords(level);
  const def = S.state.settings.dayDefault || 30;
  const plan = {
    createdAt: Date.now(),
    newIds: sel.newIds,
    checkIds: sel.checkIds,
    defSize: def,
    defFrom: 1,
    sizes: {},
    frozen: {},
    days: [],
  };
  plan.days = buildDays(plan);
  return plan;
}

// ---------- days ----------
export function sizeFor(plan, n) {
  if (plan.sizes[n]) return plan.sizes[n];
  return plan.defSize;
}

// Similar words stay close (3 to 8 cards apart) but never side by side.
function arrangeDay(ids) {
  const seq = ids.slice().sort((a, b) => S.byId[a].o - S.byId[b].o);
  const isSim = (a, b) => S.byId[a].syn.includes(b) || S.byId[b].syn.includes(a);
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < seq.length; i++) {
      for (let j = i + 1; j < seq.length; j++) {
        if (!isSim(seq[i], seq[j])) continue;
        const d = j - i;
        if (d >= 3 && d <= 8) continue;
        const [x] = seq.splice(j, 1);
        seq.splice(Math.min(seq.length, i + 4), 0, x);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return seq;
}

export function buildDays(plan) {
  const frozenIds = new Set();
  Object.values(plan.frozen).forEach((ids) => ids.forEach((id) => frozenIds.add(id)));
  const U = plan.newIds.filter((id) => !frozenIds.has(id));
  const K = plan.checkIds.filter((id) => !frozenIds.has(id));
  const days = [];
  let n = 1;
  for (;;) {
    if (plan.frozen[n]) {
      days.push({ n, ids: plan.frozen[n].slice() });
      n++;
      continue;
    }
    if (!U.length && !K.length) break;
    const size = sizeFor(plan, n);
    let nNew = Math.round(size * NEW_RATIO);
    let nChk = size - nNew;
    if (nNew > U.length) {
      nChk += nNew - U.length;
      nNew = U.length;
    }
    if (nChk > K.length) {
      nNew = Math.min(U.length, nNew + (nChk - K.length));
      nChk = K.length;
    }
    const takeU = U.splice(0, nNew);
    const takeK = K.splice(0, nChk);
    pullSimilar(takeU, U, 2);
    pullSimilar(takeK, K, 1);
    days.push({ n, ids: arrangeDay(takeU.concat(takeK)) });
    n++;
  }
  return days;
}

function pullSimilar(take, queue, limit) {
  let pulled = 0;
  for (let i = 0; i < take.length && pulled < limit; i++) {
    for (const s of S.byId[take[i]].syn) {
      if (pulled >= limit) break;
      if (take.includes(s)) continue;
      const qi = queue.indexOf(s);
      if (qi > 0 && qi < 200) {
        queue.splice(qi, 1);
        const out = take.pop();
        queue.unshift(out);
        take.push(s);
        pulled++;
      }
    }
  }
}

export function freezeDay(n) {
  const plan = S.state.plan;
  if (!plan || plan.frozen[n]) return;
  const d = plan.days.find((x) => x.n === n);
  if (!d) return;
  for (let k = 1; k <= n; k++) {
    const dk = plan.days.find((x) => x.n === k);
    if (dk && !plan.frozen[k]) plan.frozen[k] = dk.ids.slice();
  }
}

export function setDaySize(n, size, scope) {
  const plan = S.state.plan;
  if (scope === 'from') {
    plan.defSize = size;
    for (const k of Object.keys(plan.sizes)) if (Number(k) >= n) delete plan.sizes[k];
  } else {
    plan.sizes[n] = size;
  }
  plan.days = buildDays(plan);
}

export function previewDayCount(n, size, scope) {
  const plan = S.state.plan;
  const copy = JSON.parse(JSON.stringify(plan));
  if (scope === 'from') {
    copy.defSize = size;
    for (const k of Object.keys(copy.sizes)) if (Number(k) >= n) delete copy.sizes[k];
  } else copy.sizes[n] = size;
  return buildDays(copy).length;
}

export function dayById(n) {
  return S.state.plan.days.find((d) => d.n === n);
}

export function segmentsOf(ids) {
  const count = Math.max(1, Math.round(ids.length / 10));
  const segs = [];
  let start = 0;
  for (let i = 0; i < count; i++) {
    const size = Math.floor(ids.length / count) + (i < ids.length % count ? 1 : 0);
    segs.push(ids.slice(start, start + size));
    start += size;
  }
  return segs;
}

export function kindOf(id) {
  const plan = S.state.plan;
  if (!plan) return 'new';
  return plan.checkIds.includes(id) ? 'chk' : 'new';
}

// ---------- weeks and months ----------
export const weekOf = (n) => Math.ceil(n / DAYS_PER_WEEK);
export const monthOf = (n) => Math.ceil(n / DAYS_PER_MONTH);
export function daysOfWeek(w) {
  const total = S.state.plan.days.length;
  const out = [];
  for (let n = (w - 1) * DAYS_PER_WEEK + 1; n <= Math.min(w * DAYS_PER_WEEK, total); n++) out.push(n);
  return out;
}
export function weeksOfMonth(m) {
  const total = S.state.plan.days.length;
  const first = (m - 1) * 4 + 1;
  const out = [];
  for (let w = first; w < first + 4; w++) if ((w - 1) * DAYS_PER_WEEK + 1 <= total) out.push(w);
  return out;
}
export function daysOfMonth(m) {
  const total = S.state.plan.days.length;
  const out = [];
  for (let n = (m - 1) * DAYS_PER_MONTH + 1; n <= Math.min(m * DAYS_PER_MONTH, total); n++) out.push(n);
  return out;
}
export const monthCount = () => Math.ceil(S.state.plan.days.length / DAYS_PER_MONTH);

// ---------- records ----------
export function dayKey(pass, n) {
  return `${pass}:${n}`;
}
export function dayRec(pass, n, create) {
  const k = dayKey(pass, n);
  let r = S.state.dayrec[k];
  if (!r && create) {
    r = { seen: {}, pos: 0, tests: [], done: false, retestDone: false, resets: 0 };
    S.state.dayrec[k] = r;
  }
  return r;
}
export function weekRec(pass, w, create) {
  const k = `${pass}:${w}`;
  let r = S.state.weekrec[k];
  if (!r && create) {
    r = { tests: [] };
    S.state.weekrec[k] = r;
  }
  return r;
}
export function monthRec(m, create) {
  let r = S.state.monthrec[m];
  if (!r && create) {
    r = { passes: {} };
    S.state.monthrec[m] = r;
  }
  return r;
}
export function monthPassRec(m, pass, create) {
  const r = monthRec(m, create);
  if (!r) return null;
  if (!r.passes[pass] && create) r.passes[pass] = { decision: null, monthTests: [] };
  return r.passes[pass];
}

export function isHard(pass) {
  return pass >= 2;
}

// Week test passes unless graded F.
export function weekPassed(pass, w) {
  const r = weekRec(pass, w);
  return !!(r && r.tests.some((t) => t.grade !== 'F'));
}

export function dayDone(pass, n) {
  const r = dayRec(pass, n);
  return !!(r && r.done);
}

export function dueTasks() {
  const today = todayStr();
  return S.state.tasks.filter((t) => !t.done && t.due <= today);
}
export function pendingTasks() {
  return S.state.tasks.filter((t) => !t.done);
}

// What the home screen should offer next.
export function nextAction() {
  const st = S.state;
  if (!st.plan) return { type: 'level' };
  const { month, pass } = st.cursor;
  if (month > monthCount()) return { type: 'finished' };
  const due = dueTasks();
  if (due.length) return { type: 'task', task: due[0] };
  const days = daysOfMonth(month);
  for (const w of weeksOfMonth(month)) {
    const wd = daysOfWeek(w);
    const allDone = wd.every((n) => dayDone(pass, n));
    if (!allDone) break;
    if (!weekPassed(pass, w)) {
      const r = weekRec(pass, w);
      const failedToday = r && r.tests.length && r.tests[r.tests.length - 1].grade === 'F';
      if (failedToday) return { type: 'weekWait', week: w };
      return { type: 'week', week: w };
    }
  }
  const cur = days.find((n) => !dayDone(pass, n));
  if (cur) return { type: 'day', day: cur, pass };
  const mp = monthPassRec(month, pass);
  if (!mp || !mp.decision) return { type: 'month', month, pass };
  return { type: 'finished' };
}

// ---------- grades ----------
export const GRADE_POINTS = { 'A+': 4.5, A: 4.0, 'B+': 3.5, B: 3.0, C: 2.0, F: 0 };

export function gradeOf(score, total, hard) {
  if (total <= 0) return 'F';
  if (score >= total) return 'A+';
  const need = (p) => Math.ceil(total * p - 1e-9);
  if (score >= need(0.9)) return 'A';
  if (hard) {
    if (score >= need(0.85)) return 'B+';
    if (score >= need(0.8)) return 'B';
    return 'F';
  }
  if (score >= need(0.8)) return 'B';
  if (score >= need(0.7)) return 'C';
  return 'F';
}

export function ladder(total, hard) {
  const need = (p) => Math.ceil(total * p - 1e-9);
  const rng = (lo, hi) => (lo === hi ? `${lo}` : `${lo}~${hi}`);
  if (hard) {
    const a = need(0.9), bp = need(0.85), b = need(0.8);
    return [
      ['A+', `${total}`],
      ['A', rng(a, total - 1)],
      ['B+', rng(bp, a - 1)],
      ['B', rng(b, bp - 1)],
      ['F', `${b - 1}`],
    ];
  }
  const a = need(0.9), b = need(0.8), c = need(0.7);
  return [
    ['A+', `${total}`],
    ['A', rng(a, total - 1)],
    ['B', rng(b, a - 1)],
    ['C', rng(c, b - 1)],
    ['F', `${c - 1}`],
  ];
}

function firstGrade(tests) {
  const t = tests.find((x) => x.kind === 'day' || x.kind === 'week');
  return t ? t.grade : null;
}

export function weekGPA(pass, w) {
  let pts = 0;
  let cr = 0;
  const rows = [];
  for (const n of daysOfWeek(w)) {
    const r = dayRec(pass, n);
    const g = r ? firstGrade(r.tests) : null;
    if (g) {
      pts += GRADE_POINTS[g];
      cr += 1;
    }
    rows.push({ label: n, credit: 1, grade: g, score: r && r.tests[0] ? r.tests[0] : null });
  }
  const wr = weekRec(pass, w);
  const wg = wr ? firstGrade(wr.tests) : null;
  if (wg) {
    pts += GRADE_POINTS[wg] * 3;
    cr += 3;
  }
  return { gpa: cr ? pts / cr : null, credits: cr, rows, weekGrade: wg, weekTest: wr && wr.tests[0] };
}

export function monthGPA(m, pass) {
  let pts = 0;
  let cr = 0;
  const weeks = [];
  for (const w of weeksOfMonth(m)) {
    const g = weekGPA(pass, w);
    if (g.gpa !== null) {
      pts += g.gpa * g.credits;
      cr += g.credits;
    }
    weeks.push({ w, gpa: g.gpa });
  }
  return { gpa: cr ? pts / cr : null, credits: cr, weeks };
}

export function fmtGPA(x) {
  return x === null || x === undefined ? '-' : (Math.round(x * 100) / 100).toFixed(2);
}
