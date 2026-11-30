import { S, save } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, pencilDefs, ring, num } from '../ui.js';
import {
  daysOfWeek, daysOfMonth, weeksOfMonth, dayById, dayRec, weekGPA, monthGPA, monthPassRec, fmtGPA, ladder, isHard, monthCount, GRADE_POINTS,
} from '../plan.js';
import { composeReview } from '../quiz.js';
import { go } from '../main.js';
import { topbar } from './chrome.js';
import { decideMonth } from './test.js';

function idsOfDays(days) {
  const out = [];
  for (const n of days) {
    const d = dayById(n);
    if (d) out.push(...d.ids);
  }
  return out;
}

function compositionCard(counts, total) {
  return `<section class="card m16 mt12" aria-label="${esc(t('wk.howTitle'))}">
    <h2>${esc(t('wk.howTitle'))}</h2>
    <ul style="list-style:none;margin:6px 0 0;padding:0">
      <li class="pr"><span class="ic" aria-hidden="true" style="background:var(--pink)">${icon('dislike', 15, 2.2)}</span>${esc(t('wk.fromConfused'))}<span class="ct">${esc(t('wk.qN', { n: counts[0] }))}</span></li>
      <li class="pr"><span class="ic" aria-hidden="true" style="background:var(--pinkBg);color:var(--red)">${icon('x', 14, 3.2)}</span>${esc(t('wk.fromWrong'))}<span class="ct">${esc(t('wk.qN', { n: counts[1] }))}</span></li>
      <li class="pr"><span class="ic" aria-hidden="true" style="background:var(--surface3)">${icon('shuffle', 16, 2.2)}</span>${esc(t('wk.fromRest'))}<span class="ct">${esc(t('wk.qN', { n: counts[2] }))}</span></li>
    </ul>
    <p style="margin:6px 0 0;padding-top:10px;border-top:1.5px dashed var(--line);display:flex;justify-content:space-between;font-size:var(--t14);font-weight:800"><span>${esc(t('wk.all'))}</span><span>${esc(t('wk.qN', { n: total }))}</span></p>
  </section>`;
}

function typesCard(total) {
  const a = Math.round(total * 0.5);
  const b = Math.min(total - a, Math.round(total * 0.3));
  const c = total - a - b;
  return `<section class="card m16 mt12"><h2>${esc(t('wk.typesTitle'))}</h2>
    <div class="tiles3 mt12"><div><p>${esc(t('q.type.mean'))}</p><p>${a}</p></div><div><p>${esc(t('q.type.blank'))}</p><p>${b}</p></div><div><p>${esc(t('q.type.type'))}</p><p>${c}</p></div></div></section>`;
}

// ---------- weekly test intro ----------
export function renderWeekIntro(root, params) {
  const { week, pass, taskId } = params;
  const days = daysOfWeek(week);
  const ids = idsOfDays(days);
  const comp = composeReview(ids, 50, [0.4, 0.3]);
  const total = comp.ids.length;
  const hard = isHard(pass);
  const lad = ladder(total, hard);
  root.innerHTML = `<div class="screen">
    ${topbar(t('wk.title', { w: week }), { close: true })}
    <div class="scroll">
      <section class="card chunky m16 mt14"><h2 style="font-size:var(--t20);line-height:1.35">${esc(t('wk.heroTitle', { a: days[0], b: days[days.length - 1] }))}</h2>
        <p class="note" style="font-size:var(--t14)">${esc(t('wk.heroBody', { n: ids.length, q: total }))}</p></section>
      ${compositionCard(comp.counts, total)}
      ${typesCard(total)}
      <section class="card m16 mt12"><h2>${esc(t('wk.gradeTitle'))}</h2>
        <ol class="ladder" style="margin:10px 0 0;grid-template-columns:repeat(5,minmax(0,1fr))">${lad.map(([g, r]) => `<li><b>${esc(g)}</b><span>${esc(r)}</span></li>`).join('')}</ol>
        <p class="note">${esc(t('wk.gradeNote'))}</p></section>
    </div>
    <div class="bottom-actions"><button class="btn primary" style="width:100%" data-act="start">${esc(t('wk.start', { w: week }))}</button></div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'close') return go('home');
    if (b.dataset.act === 'start') go('test', { kind: 'week', week, pass, ids: comp.ids, taskId });
  };
}

function gpaHero(label, gpa) {
  return `<div class="score gpa" style="height:140px">${pencilDefs()}
    <div class="ring" style="top:4px">${ring(236, 133)}
      <p style="margin:0;position:relative;font-size:var(--t13);font-weight:800;color:var(--muted)">${esc(label)}</p>
      <p class="num" style="margin-top:2px"><b style="font-size:64px">${fmtGPA(gpa)}</b><span style="font-size:var(--t22)">/ 4.5</span></p>
    </div></div>`;
}

function weekStats(days, pass) {
  const ids = idsOfDays(days);
  let like = 0;
  let dis = 0;
  for (const id of ids) {
    const m = S.state.marks[id];
    if (m && m.s === 'like') like++;
    if (m && m.s === 'dis') dis++;
  }
  const studied = days.filter((n) => {
    const r = dayRec(pass, n);
    return r && r.done;
  }).length;
  return { like, dis, studied, total: days.length, ids };
}

// ---------- weekly summary ----------
export function renderWeekSummary(root, params) {
  const { week, pass } = params;
  const g = weekGPA(pass, week);
  const days = daysOfWeek(week);
  const stats = weekStats(days, pass);
  const wt = g.weekTest;
  const rows = g.rows
    .map((r) => `<tr><td>${esc(t('common.day', { n: r.label }))}</td><td class="r">1</td><td class="g r">${esc(r.grade || '-')}</td><td class="r">${r.grade ? GRADE_POINTS[r.grade].toFixed(1) : '-'}</td></tr>`)
    .join('');
  const confused = stats.ids.filter((id) => S.state.marks[id] && S.state.marks[id].s === 'dis');
  if (!S.state.reviewQueue) S.state.reviewQueue = [];
  const key = `${pass}:${week}`;
  if (!S.state.queuedWeeks) S.state.queuedWeeks = {};
  if (!S.state.queuedWeeks[key]) {
    S.state.queuedWeeks[key] = 1;
    for (const id of confused) if (!S.state.reviewQueue.includes(id)) S.state.reviewQueue.push(id);
    save();
  }
  root.innerHTML = `<div class="screen">
    ${topbar(t('ws.title', { w: week }), { close: true, side: esc(t('ws.range', { a: days[0], b: days[days.length - 1] })) })}
    <div class="scroll">
      ${gpaHero(t('ws.gpaLabel', { w: week }), g.gpa)}
      ${wt ? `<p class="conseq" style="text-align:center;margin-top:4px">${esc(t('ws.weekLine', { s: wt.score, t: wt.total, g: wt.grade }))}</p>` : ''}
      <section class="card m16 mt12"><h2>${esc(t('ws.tableTitle'))}</h2>
        <table class="gtable"><thead><tr><th>${esc(t('ws.colTest'))}</th><th class="r">${esc(t('ws.colCredit'))}</th><th class="r">${esc(t('ws.colGrade'))}</th><th class="r">${esc(t('ws.colPoint'))}</th></tr></thead>
        <tbody>${rows}<tr class="wk"><td>${esc(t('ws.weekTest', { w: week }))}</td><td class="r">3</td><td class="g r">${esc(g.weekGrade || '-')}</td><td class="r">${g.weekGrade ? GRADE_POINTS[g.weekGrade].toFixed(1) : '-'}</td></tr></tbody></table>
        <p class="note" style="display:flex;justify-content:space-between"><span>${esc(t('ws.credits', { n: g.credits }))}</span><b style="color:var(--ink)">${esc(t('common.gpa'))} ${fmtGPA(g.gpa)}</b></p>
        <p class="note">${esc(t('ws.rule'))}</p></section>
      <section class="card m16 mt12"><div class="stat3">
        <div><p>${esc(t('ws.liked'))}</p><p>${num(stats.like)}</p></div><div><p>${esc(t('ws.confused'))}</p><p>${num(stats.dis)}</p></div><div><p>${esc(t('ws.studied'))}</p><p>${stats.studied} / ${stats.total}</p></div></div>
        ${confused.length ? `<p class="note" style="color:var(--ink);font-weight:400">${esc(t('ws.mixNote', { n: confused.length }))}</p>` : ''}</section>
    </div>
    <div class="bottom-actions"><button class="btn primary" style="width:100%" data-act="home">${esc(t('ws.next'))}</button></div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (b) go('home');
  };
}

// ---------- monthly summary ----------
export function renderMonthSummary(root, params) {
  const { month, pass } = params;
  const st = S.state;
  const g = monthGPA(month, pass);
  const days = daysOfMonth(month);
  const mp = monthPassRec(month, pass, true);
  const passedTest = mp.monthTests.some((x) => x.passed);
  const ok = (g.gpa !== null && g.gpa >= 3.5) || passedTest;
  const last = month >= monthCount();
  const ids = idsOfDays(days);
  const stats = weekStats(days, pass);
  const line = passedTest ? t('ms.passedTest') : ok ? t('ms.ok') : t('ms.low');
  const bars = g.weeks
    .map((x) => `<div class="wb"><span class="wk">${esc(t('ms.weekN', { w: x.w - (month - 1) * 4 }))}</span><span class="tr" aria-hidden="true"><i style="width:${((x.gpa || 0) / 4.5) * 100}%"></i></span><span class="vl">${fmtGPA(x.gpa)}</span></div>`)
    .join('');
  const hard = `<span class="pill hard">${esc(t('common.hard'))}</span>`;
  const nextLabel = last ? t('ms.finish') : t('month.next', { m: month + 1 });
  const nextDesc = last ? t('ms.finishDesc') : t('ms.nextDesc', { n: days[days.length - 1] + 1 });
  let options;
  if (ok) {
    options = `<button class="opt-btn primary" data-act="next"><span class="ot">${esc(nextLabel)}</span><span class="od">${esc(nextDesc)}</span></button>
      <button class="opt-btn" data-act="reread"><span class="ot">${esc(t('month.reread'))}${hard}</span><span class="od">${esc(t('ms.rereadDesc', { a: days[0], b: days[days.length - 1] }))}</span></button>`;
  } else {
    options = `<button class="opt-btn primary" data-act="mtest"><span class="ot">${esc(t('ms.testBtn'))}</span><span class="od">${esc(t('ms.testDesc', { m: month + 1 }))}</span></button>
      <button class="opt-btn" data-act="reread"><span class="ot">${esc(t('month.reread'))}${hard}</span><span class="od">${esc(t('ms.rereadDesc', { a: days[0], b: days[days.length - 1] }))}</span></button>
      <button class="opt-btn" disabled><span class="ot">${icon('lock', 16, 2.4)}${esc(nextLabel)}</span><span class="od">${esc(t('ms.lockedDesc'))}</span></button>`;
  }
  root.innerHTML = `<div class="screen">
    ${topbar(t('ms.title', { m: month }), { close: true, side: esc(t('ws.range', { a: days[0], b: days[days.length - 1] })) })}
    <div class="scroll">
      ${gpaHero(t('ms.gpaLabel', { m: month }), g.gpa)}
      <p class="conseq" style="text-align:center;margin-top:4px;font-weight:700">${esc(line)}</p>
      <section class="card m16 mt12" aria-label="${esc(t('ms.barsTitle'))}"><h2>${esc(t('ms.barsTitle'))}</h2>
        <div class="wbars">
          <div class="wb" aria-hidden="true"><span></span><span style="position:relative;height:16px;font-size:var(--t11);font-weight:800;color:var(--muted)"><span style="position:absolute;left:77.8%;transform:translateX(-50%);white-space:nowrap;color:var(--redInk)">${esc(t('ms.passLine'))}</span><span style="position:absolute;left:100%;transform:translateX(-50%)">4.5</span></span><span></span></div>
          <div style="margin-top:4px;display:flex;flex-direction:column;gap:10px">${bars}</div>
          <div class="wb" aria-hidden="true" style="position:absolute;left:0;right:0;top:20px;bottom:0;align-items:stretch;pointer-events:none"><span></span><span style="position:relative"><span style="position:absolute;left:77.8%;top:-4px;bottom:-4px;margin-left:-1px;border-left:2px dashed var(--red)"></span></span><span></span></div>
        </div></section>
      <p class="note m16" style="margin-left:20px;margin-right:20px">${esc(t('ms.rule'))}</p>
      ${ok ? `<section class="card m16 mt12"><div class="stat3"><div><p>${esc(t('ws.liked'))}</p><p>${num(stats.like)}</p></div><div><p>${esc(t('ws.confused'))}</p><p>${num(stats.dis)}</p></div><div><p>${esc(t('ws.studied'))}</p><p>${stats.studied} / ${stats.total}</p></div></div></section>` : ''}
      <div class="m16" style="margin-top:18px"><h2 style="margin:0;font-size:var(--t17);font-weight:800">${esc(t('ms.choose'))}</h2>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">${options}</div></div>
    </div>
  </div>`;
  void ids;
  void st;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'close') return go('home');
    if (a === 'next') return decideMonth(month, pass, 'next');
    if (a === 'reread') return decideMonth(month, pass, 'reread');
    if (a === 'mtest') return go('monthTestIntro', { month, pass });
  };
}

// ---------- monthly test intro ----------
export function renderMonthTestIntro(root, params) {
  const { month, pass } = params;
  const days = daysOfMonth(month);
  const ids = idsOfDays(days);
  const comp = composeReview(ids, 100, [0.4, 0.3]);
  const total = comp.ids.length;
  const need = Math.ceil(total * 0.95 - 1e-9);
  root.innerHTML = `<div class="screen">
    ${topbar(t('mt.title'), { close: true, side: esc(t('mt.side', { m: month })) })}
    <div class="scroll">
      <section class="card chunky m16 mt14"><h2 style="font-size:var(--t20);line-height:1.35">${esc(t('wk.heroTitle', { a: days[0], b: days[days.length - 1] }))}</h2>
        <p class="note" style="font-size:var(--t14)">${esc(t('mt.heroBody', { n: ids.length, q: total, m: Math.max(5, Math.round(total * 0.3)) }))}</p></section>
      ${compositionCard(comp.counts, total)}
      ${typesCard(total)}
      <section class="card m16 mt12" aria-label="${esc(t('mt.passTitle'))}">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><h2>${esc(t('mt.passTitle'))}</h2><p style="margin:0;font-size:var(--t15);font-weight:800">${esc(t('mt.passValue', { n: need, t: total }))}</p></div>
        <ul class="bullets">
          <li>${icon('unlock', 18, 2.2)}<span>${esc(t('mt.b1', { m: month + 1 }))}</span></li>
          <li>${icon('repeat', 18, 2.2)}<span>${esc(t('mt.b2'))}</span></li>
          <li>${icon('info', 18, 2.2)}<span>${esc(t('mt.b3'))}</span></li>
        </ul></section>
    </div>
    <div class="bottom-actions"><button class="btn primary" style="width:100%" data-act="start">${esc(t('mt.start'))}</button></div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'close') return go('monthSummary', { month, pass });
    if (b.dataset.act === 'start') go('test', { kind: 'month', month, pass, ids: comp.ids });
  };
}

export { weeksOfMonth };
