import { S, save, mark, todayStr, addDays, touchActivity } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, pencilDefs, ring, gradeMark, choiceCircle, choiceSlash, openSheet, closeSheet, posLabel } from '../ui.js';
import { speak } from '../tts.js';
import {
  dayById, dayRec, weekRec, monthPassRec, gradeOf, ladder, isHard, weekOf, daysOfWeek, monthOf,
} from '../plan.js';
import { makeTest, checkTyped, typeLabelKey } from '../quiz.js';
import { go } from '../main.js';

function titleFor(p) {
  if (p.kind === 'day') return isHard(p.pass) ? t('test.titleDayPass', { p: p.pass, n: p.day }) : t('test.titleDay', { n: p.day });
  if (p.kind === 'retest') return t('test.titleRetest', { n: p.day });
  if (p.kind === 'review') return t('test.titleReview', { n: p.day });
  if (p.kind === 'week') return t('test.titleWeek', { w: p.week });
  return t('test.titleMonth', { m: p.month });
}

function setupTest(p) {
  const hard = isHard(p.pass || 1);
  let ids = p.ids;
  let ratio;
  if (p.kind === 'day') ids = dayById(p.day).ids;
  if (p.kind === 'week' || p.kind === 'month') ratio = [0.5, 0.3, 0.2];
  const qs = makeTest(ids, { hard, ratio, scope: ids });
  return { p, hard, qs, i: 0, ans: [], state: null };
}

export function render(root, params) {
  if (!S.session.test || S.session.test.p !== params) S.session.test = setupTest(params);
  draw(root);
}

function draw(root) {
  const T = S.session.test;
  const p = T.p;
  const q = T.qs[T.i];
  const total = T.qs.length;
  const a = T.ans[T.i];
  const answered = !!a && (a.done || a.skip);
  const w = S.byId[q.id];
  let body = '';
  if (q.type === 'mean') {
    body = `<div class="qcard center"><span class="pill line">${esc(posLabel(w.pos))}</span><p class="qw en">${esc(w.w)}</p>
      <div style="display:flex;align-items:center;gap:10px;margin-top:8px">${w.ipa ? `<span class="en muted" style="font-size:var(--t17)">/${esc(w.ipa)}/</span>` : ''}<button class="icon-btn" data-act="say" aria-label="${esc(t('a11y.listen', { w: w.w }))}">${icon('sound', 22, 2)}</button></div>
      <p class="ask" style="margin-top:10px">${esc(t('test.askMean'))}</p></div>${optionsHtml(q, a)}`;
  } else if (q.type === 'blank') {
    const filled = answered ? `<span class="blank filled">${esc(q.target)}</span>` : `<span class="blank" role="img" aria-label="${esc(t('test.blank'))}"></span>`;
    body = `<article class="qcard"><p class="ask">${esc(t('test.askBlank'))}</p><p class="qs en">${esc(q.before)}${filled}${esc(q.after)}</p>
      ${T.showKo || answered ? `<p class="qko">${esc(q.ko.before)}<b>${esc(q.ko.target)}</b>${esc(q.ko.after)}</p>` : `<button class="link-btn mt8" data-act="ko" aria-expanded="false">${icon('down', 16, 2.6)}${esc(t('test.showKo'))}</button>`}</article>${optionsHtml(q, a)}`;
  } else {
    body = typeBody(T, q, a);
  }
  let explain = '';
  if (answered && q.type !== 'type') explain = explainHtml(q, a);
  const isLast = T.i === total - 1;
  let bottom;
  if (answered) bottom = `<button class="btn primary" style="width:100%" data-act="next">${esc(isLast ? t('test.seeResult') : t('test.next'))}</button>`;
  else if (q.type !== 'type') bottom = `<p class="skip-note">${esc(t('test.skipNote'))}</p><button class="btn soft" style="width:100%" data-act="skip">${icon('skip', 18, 2.4)}${esc(t('test.skip'))}</button>`;
  else bottom = '';
  root.innerHTML = `<div class="screen">
    <div class="q-head">
      <button class="icon-btn" data-act="quit" aria-label="${esc(t('test.quit'))}">${icon('close', 20, 2.4)}</button>
      <div class="mid"><p>${esc(titleFor(p))}${T.hard ? `<span class="pill hard" style="font-size:var(--t11);padding:2px 8px">${esc(t('common.hard'))}</span>` : ''}</p>
        <div class="bar thin" aria-hidden="true"><i style="width:${(T.i / total) * 100}%"></i></div></div>
      <span class="num">${T.i + 1} / ${total}</span>
    </div>
    <div class="qtype"><span class="pill line" style="font-weight:800">${esc(t(typeLabelKey(q.type)))}</span>${a && a.skip ? ` <span class="pill" style="margin-left:6px">${esc(t('test.skipped'))}</span>` : ''}</div>
    <div class="scroll">${body}${explain}</div>
    ${bottom ? `<div class="bottom-actions">${bottom}</div>` : ''}
  </div>`;
  bind(root);
  if (q.type === 'type' && !answered) {
    const inp = root.querySelector('#ans');
    if (inp) setTimeout(() => inp.focus(), 60);
  }
}

function optionsHtml(q, a) {
  const answered = !!a && (a.done || a.skip);
  return `<div class="opts">${q.options
    .map((o, k) => {
      let cls = '';
      let mark1 = '';
      let tag = '';
      if (answered) {
        if (o.id === q.answer) {
          cls = 'right';
          mark1 = choiceCircle();
          tag = `<span class="tag">${esc(t('test.correct'))}</span>`;
        } else if (a.pick === o.id) {
          cls = 'wrong';
          mark1 = choiceSlash();
          tag = `<span class="tag muted">${esc(t('test.mine'))}</span>`;
        } else cls = 'dim';
      }
      const isEn = q.type === 'blank';
      return `<button class="opt ${cls}" data-pick="${esc(o.id)}" ${answered ? 'disabled' : ''}><span class="on">${k + 1}${mark1}</span><span class="ot ${isEn ? 'en' : ''}">${esc(o.text)}</span>${tag}</button>`;
    })
    .join('')}</div>`;
}

function explainHtml(q, a) {
  const w = S.byId[q.id];
  const lines = [`<p><span class="en" style="font-size:var(--t16);font-weight:600">${esc(w.w)}</span>  ${esc(w.m)}</p>`];
  if (a.pick && a.pick !== q.answer) {
    const x = S.byId[a.pick];
    lines.push(`<p><span class="en" style="font-weight:600">${esc(x.w)}</span>  ${esc(x.m)}</p>`);
  }
  if (a.skip || (a.pick && a.pick !== q.answer)) lines.push(`<p>${esc(t('test.toConfused'))}</p>`);
  return `<div class="explain">${lines.join('')}</div>`;
}

function typeBody(T, q, a) {
  const done = a && a.done;
  const filled = done ? `<span class="blank filled">${esc(q.target)}</span>` : `<span class="blank" role="img" aria-label="${esc(q.hint ? t('test.blankHint', { c: q.hint }) : t('test.blank'))}">${esc(q.hint || '')}</span>`;
  let status = '';
  if (a && a.syn && !done) {
    status = `<div class="status-box m16 mt12" role="status">${icon('info', 18, 2.4, ' style="flex:none;margin-top:1px"')}<div><p class="t">${esc(t('test.synTitle'))}</p><p>${esc(t('test.synBody', { w: a.syn }))}</p></div></div>`;
  }
  let result = '';
  if (done) {
    const ok = a.correct;
    result = `<div class="explain">${ok ? `<p style="font-weight:800;color:var(--redInk)">${esc(t('test.typeOk'))}</p>` : `<p style="font-weight:800">${esc(a.skip ? t('test.typeSkipped') : t('test.typeBad', { a: a.typed || '' }))}</p>`}
      <p><span class="en" style="font-size:var(--t16);font-weight:600;color:var(--ink)">${esc(q.target)}</span>  ${esc(S.byId[q.id].m)}</p></div>`;
  }
  return `<article class="qcard"><p class="ask">${esc(q.hint ? t('test.askTypeHint') : t('test.askType'))}</p>
      <p class="qs en">${esc(q.before)}${filled}${esc(q.after)}</p>
      <p class="qko">${esc(q.ko.before)}<b>${esc(q.ko.target)}</b>${esc(q.ko.after)}</p></article>
    ${done ? '' : `<form data-form class="m16 mt14" autocomplete="off">
      <label class="sr" for="ans">${esc(t('test.myAnswer'))}</label>
      <div class="typebox en">${q.hint ? `<span class="pre" aria-hidden="true">${esc(q.hint)}</span>` : ''}<input id="ans" type="text" inputmode="latin" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(a && a.typed ? a.typed : '')}"></div>
      <div class="btn-row mt12"><button type="button" class="btn soft" data-act="dunno">${esc(t('test.dunno'))}</button><button type="submit" class="btn primary grow">${esc(t('test.check'))}</button></div>
      ${!q.hint ? `<p class="note">${esc(t('test.noHintNote'))}</p>` : `<p class="note">${esc(t('test.caseNote'))}</p>`}
    </form>`}
    ${status}${result}`;
}

function bind(root) {
  const T = S.session.test;
  const q = T.qs[T.i];
  const form = root.querySelector('[data-form]');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const typed = root.querySelector('#ans').value;
      if (!typed.trim()) return;
      const res = checkTyped(q, typed);
      const a = T.ans[T.i] || {};
      a.typed = typed;
      if (res === 'syn' && !a.synUsed) {
        a.synUsed = true;
        a.syn = (q.hint || '') + typed.trim();
        T.ans[T.i] = a;
        draw(root);
        return;
      }
      a.done = true;
      a.correct = res === 'ok';
      T.ans[T.i] = a;
      draw(root);
    };
  }
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (b.dataset.pick) {
      if (T.ans[T.i]) return;
      T.ans[T.i] = { pick: b.dataset.pick, done: true, correct: b.dataset.pick === q.answer };
      return draw(root);
    }
    if (act === 'say') return speak(S.byId[q.id].w);
    if (act === 'ko') {
      T.showKo = true;
      return draw(root);
    }
    if (act === 'skip' || act === 'dunno') {
      T.ans[T.i] = Object.assign(T.ans[T.i] || {}, { skip: true, done: true, correct: false });
      return draw(root);
    }
    if (act === 'next') {
      T.showKo = false;
      if (T.i < T.qs.length - 1) {
        T.i++;
        return draw(root);
      }
      return finish();
    }
    if (act === 'quit') return confirmQuit();
  };
}

function confirmQuit() {
  const sheet = openSheet(
    `<div class="sh-head"><h1>${esc(t('test.quitTitle'))}</h1></div><div class="sh-body"><p class="note" style="margin-top:0">${esc(t('test.quitBody'))}</p>
     <div class="btn-row mt14"><button class="btn soft" data-close>${esc(t('test.keepGoing'))}</button><button class="btn primary grow" data-quit>${esc(t('test.quitYes'))}</button></div></div>`,
    { label: t('test.quitTitle') },
  );
  sheet.querySelector('[data-quit]').onclick = () => {
    closeSheet();
    S.session.test = null;
    go('home');
  };
}

function summarize(T) {
  const types = { mean: [0, 0], blank: [0, 0], type: [0, 0] };
  const wrong = [];
  const skipped = [];
  let score = 0;
  T.qs.forEach((q, i) => {
    const a = T.ans[i] || {};
    types[q.type][1]++;
    if (a.correct) {
      types[q.type][0]++;
      score++;
    } else {
      wrong.push({ id: q.id, type: q.type });
      if (a.skip) skipped.push(q.id);
    }
  });
  return { score, total: T.qs.length, types, wrong, skipped };
}

function finish() {
  const T = S.session.test;
  const p = T.p;
  const st = S.state;
  const sum = summarize(T);
  const wrongIds = sum.wrong.map((x) => x.id);
  const rec = {
    kind: p.kind,
    at: Date.now(),
    score: sum.score,
    total: sum.total,
    wrong: wrongIds,
    wrongTypes: sum.wrong.map((x) => x.type),
    skipped: sum.skipped,
    types: sum.types,
  };
  for (const id of wrongIds) {
    const m = mark(id);
    m.wrong = (m.wrong || 0) + 1;
  }
  touchActivity(1);
  const today = todayStr();
  if (p.kind === 'day') {
    rec.grade = gradeOf(sum.score, sum.total, T.hard);
    const r = dayRec(p.pass, p.day, true);
    const prevWrong = p.pass > 1 ? prevPassWrong(p.pass - 1, p.day) : [];
    rec.prevWrong = wrongIds.filter((id) => prevWrong.includes(id));
    r.tests.push(rec);
    r.retestDone = false;
    if (rec.grade === 'F') {
      r.seen = {};
      r.pos = 0;
      r.resets = (r.resets || 0) + 1;
      r.done = false;
    } else if (rec.grade === 'A+') {
      r.done = true;
      r.retestDone = true;
    } else {
      r.done = false;
      const bLike = T.hard ? ['B+'] : ['B'];
      const cLike = T.hard ? ['B'] : ['C'];
      if (bLike.includes(rec.grade)) addTask({ type: 'retestWords', ids: wrongIds, day: p.day, pass: p.pass, grade: rec.grade, due: addDays(today, 1) });
      if (cLike.includes(rec.grade)) addTask({ type: 'retestDay', ids: dayById(p.day).ids, day: p.day, pass: p.pass, grade: rec.grade, due: addDays(today, 1) });
    }
  } else if (p.kind === 'retest') {
    const r = dayRec(p.pass, p.day, true);
    r.tests.push(rec);
    r.retestDone = true;
    r.done = true;
    for (const id of wrongIds) mark(id).s = 'dis';
  } else if (p.kind === 'review') {
    const r = dayRec(p.pass, p.day, true);
    r.tests.push(rec);
    const task = st.tasks.find((x) => x.id === p.taskId);
    if (task) task.done = true;
    for (const id of wrongIds) mark(id).s = 'dis';
  } else if (p.kind === 'week') {
    rec.grade = gradeOf(sum.score, sum.total, T.hard);
    const r = weekRec(p.pass, p.week, true);
    r.tests.push(rec);
    if (p.taskId) {
      const task = st.tasks.find((x) => x.id === p.taskId);
      if (task) task.done = true;
    }
    if (rec.grade === 'F') addTask({ type: 'weekRetake', week: p.week, pass: p.pass, due: addDays(today, 1) });
  } else if (p.kind === 'month') {
    const need = Math.ceil(sum.total * 0.95 - 1e-9);
    rec.passed = sum.score >= need;
    rec.need = need;
    rec.grade = rec.passed ? 'P' : 'F';
    const mp = monthPassRec(p.month, p.pass, true);
    mp.monthTests.push(rec);
    if (!rec.passed) {
      mp.decision = 'reread';
      st.cursor = { month: p.month, pass: p.pass + 1 };
    }
  }
  save(true);
  S.session.test = null;
  go('result', { p, rec, hard: T.hard });
}

function prevPassWrong(pass, day) {
  const r = dayRec(pass, day);
  if (!r) return [];
  const out = new Set();
  r.tests.forEach((x) => (x.wrong || []).forEach((id) => out.add(id)));
  return Array.from(out);
}

function addTask(task) {
  const st = S.state;
  task.id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  task.done = false;
  st.tasks.push(task);
}

// ---------------- result ----------------
const GRADE_KEYS = {
  'A+': 'res.cons.Aplus',
  A: 'res.cons.A',
  B: 'res.cons.B',
  C: 'res.cons.C',
  F: 'res.cons.F',
};
const HARD_KEYS = {
  'A+': 'res.cons.Aplus',
  A: 'res.cons.A',
  'B+': 'res.cons.B',
  B: 'res.cons.C',
  F: 'res.cons.F',
};

export function renderResult(root, params) {
  const { p, rec, hard } = params;
  if (!rec) return go('home');
  const isGraded = p.kind === 'day' || p.kind === 'week';
  const isMonth = p.kind === 'month';
  const st = S.state;
  let letter = '';
  let ladderHtml = '';
  let cons = '';
  if (isGraded) {
    letter = gradeMark(rec.grade, t('common.gradeA11y', { g: rec.grade }));
    const lad = ladder(rec.total, hard);
    ladderHtml = `<ol class="ladder" aria-label="${esc(t('res.ladder'))}" style="grid-template-columns:repeat(5,minmax(0,1fr))">${lad
      .map(([g, r]) => `<li class="${g === rec.grade ? 'cur' : ''}" ${g === rec.grade ? 'aria-current="true"' : ''}><b>${esc(g)}</b><span>${esc(r === String(rec.total) ? t('res.full', { n: r }) : g === 'F' ? t('res.below', { n: r }) : r)}</span></li>`)
      .join('')}</ol>`;
    const key = p.kind === 'week' ? (rec.grade === 'F' ? 'res.cons.weekF' : 'res.cons.week') : (hard ? HARD_KEYS : GRADE_KEYS)[rec.grade];
    cons = `<p class="conseq"><b>${esc(t('common.grade', { g: rec.grade }))}</b>  ${esc(t(key, { k: rec.wrong.length, n: p.day || '', w: p.week || '' }))}</p>`;
  } else if (isMonth) {
    letter = gradeMark(rec.passed ? 'P' : 'F', rec.passed ? t('res.pass') : t('res.fail'));
    ladderHtml = `<ol class="ladder" style="grid-template-columns:repeat(2,minmax(0,1fr))"><li class="${rec.passed ? 'cur' : ''}"><b>${esc(t('res.pLabel'))}</b><span>${esc(t('res.atLeast', { n: rec.need }))}</span></li><li class="${rec.passed ? '' : 'cur'}"><b>${esc(t('res.fLabel'))}</b><span>${esc(t('res.below', { n: rec.need - 1 }))}</span></li></ol>`;
    cons = rec.passed
      ? `<p class="conseq"><b>${esc(t('res.pass'))}</b>  ${esc(t('res.monthPass', { m: p.month + 1 }))}</p><p class="note m16">${esc(t('res.pfNote'))}</p>`
      : `<p class="conseq"><b>${esc(t('res.fail'))}</b>  ${esc(t('res.monthFail', { k: rec.need - rec.score }))}</p>`;
  } else {
    cons = `<p class="conseq" style="text-align:center">${esc(rec.wrong.length ? t('res.retestSome', { k: rec.wrong.length }) : t('res.retestAll'))}</p>`;
  }
  const breakdown = `<div class="breakdown">${['mean', 'blank', 'type']
    .map((k) => `<div><p>${esc(t(typeLabelKey(k)))}</p><p>${rec.types[k][0]} / ${rec.types[k][1]}</p></div>`)
    .join('')}</div>`;
  const prevWrong = rec.prevWrong || [];
  const wrongList = rec.wrong.length
    ? `<div class="sec-head"><h2>${esc(t('res.wrongTitle', { k: rec.wrong.length }))}</h2><span class="side">${esc(t('res.wrongSide'))}</span></div>
      ${rec.wrong.length > 14 ? `<div class="chips m16 mt12">${rec.wrong.map((id) => `<span class="wchip en">${esc(S.byId[id].w)}</span>`).join('')}</div>` : `<ul class="wrongs">${rec.wrong
        .map((id, k) => {
          const w = S.byId[id];
          const tag = prevWrong.includes(id) ? `<span class="tg rp">${esc(t('res.prevWrong'))}</span>` : `<span class="tg">${esc(t(typeLabelKey(rec.wrongTypes[k])))}</span>`;
          return `<li>${icon('x', 16, 3, ' style="flex:none;color:var(--red)"')}<span class="ww en">${esc(w.w)}</span><span class="wm">${esc(w.m)}</span>${tag}</li>`;
        })
        .join('')}</ul>`}`
    : '';
  let actions;
  if (p.kind === 'day') {
    if (rec.grade === 'F') actions = `<button class="btn primary" style="width:100%" data-act="restudy">${esc(t('res.restudy', { n: p.day }))}</button>`;
    else if (rec.grade === 'A+') actions = `<button class="btn primary" style="width:100%" data-act="home">${esc(t('res.nextDay'))}</button>`;
    else actions = `<button class="btn primary" style="width:100%" data-act="retest">${esc(t('res.retest', { k: rec.wrong.length }))}</button>`;
  } else if (p.kind === 'week') {
    actions = rec.grade === 'F'
      ? `<button class="btn primary" style="width:100%" data-act="home">${esc(t('res.weekRetakeLater'))}</button>`
      : `<button class="btn primary" style="width:100%" data-act="weeksum">${esc(t('res.toWeekSummary'))}</button>`;
  } else if (isMonth) {
    actions = rec.passed
      ? `<div class="btn-row"><button class="btn" data-act="reread">${esc(t('month.reread'))}</button><button class="btn primary grow" data-act="nextmonth">${esc(t('month.next', { m: p.month + 1 }))}</button></div>`
      : `<button class="btn primary" style="width:100%" data-act="startreread">${esc(t('res.startReread', { m: p.month }))}</button>`;
  } else actions = `<button class="btn primary" style="width:100%" data-act="home">${esc(t('common.toHome'))}</button>`;
  const hardTag = hard && isGraded ? `<span class="pill hard">${esc(t('common.hard'))}</span>` : '';
  root.innerHTML = `<div class="screen">
    <div class="topbar"><button class="icon-btn" data-act="home" aria-label="${esc(t('a11y.close'))}">${icon('close', 20, 2.4)}</button><h1>${esc(t('res.title', { x: titleFor(p) }))}</h1>${hardTag}</div>
    <div class="scroll">
      <div class="score">${pencilDefs()}
        <div class="ring">${ring(214, 121)}<p class="num ${rec.total >= 100 ? 'small' : ''}"><b>${rec.score}</b><span>/ ${rec.total}</span></p></div>
        ${letter}
      </div>
      ${ladderHtml}${cons}
      ${p.kind === 'day' && hard && params.prevScore ? '' : ''}
      ${breakdown}${wrongList}
    </div>
    <div class="bottom-actions">${actions}</div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'home') return go('home');
    if (a === 'restudy') return go('study', { mode: 'day', day: p.day, pass: p.pass });
    if (a === 'retest') return go('test', { kind: 'retest', day: p.day, pass: p.pass, ids: rec.wrong });
    if (a === 'weeksum') return go('weekSummary', { week: p.week, pass: p.pass });
    if (a === 'nextmonth') return decideMonth(p.month, p.pass, 'next');
    if (a === 'reread') return decideMonth(p.month, p.pass, 'reread');
    if (a === 'startreread') return go('home');
  };
  void st;
}

export function decideMonth(month, pass, decision) {
  const st = S.state;
  const mp = monthPassRec(month, pass, true);
  mp.decision = decision;
  if (decision === 'next') st.cursor = { month: month + 1, pass: 1 };
  else st.cursor = { month, pass: pass + 1 };
  save(true);
  go('home');
}

export { weekOf, daysOfWeek, monthOf, closeSheet };
