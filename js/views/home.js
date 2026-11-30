import { S, save } from '../store.js';
import { t, dateLabel } from '../i18n.js';
import { esc, icon, openSheet, closeSheet, toast, num } from '../ui.js';
import {
  nextAction, dayById, dayRec, segmentsOf, kindOf, weekOf, daysOfWeek, daysOfMonth, monthOf, monthCount,
  setDaySize, previewDayCount, sizeFor, weekRec, weekGPA, monthGPA, monthPassRec, fmtGPA, isHard, DAYS_PER_WEEK,
} from '../plan.js';
import { go } from '../main.js';
import { tabbar } from './chrome.js';

const MIN = 10;
const MAX = 60;

export function render(root) {
  const st = S.state;
  const act = nextAction();
  const { month, pass } = st.cursor;
  let title;
  if (act.type === 'day') title = isHard(pass) ? t('home.titlePass', { p: pass, n: act.day }) : t('home.title', { n: act.day });
  else if (act.type === 'task') title = t('home.titleTask');
  else if (act.type === 'week' || act.type === 'weekWait') title = t('home.titleWeek', { w: act.week });
  else if (act.type === 'month') title = t('home.titleMonth', { m: act.month });
  else title = t('home.titleDone');

  root.innerHTML = `<div class="screen">
    <header class="hero-head">
      <div style="flex:1;min-width:0"><p class="date">${esc(dateLabel(new Date()))}</p><h1>${esc(title)}</h1></div>
      <button class="icon-btn" data-act="settings" aria-label="${esc(t('a11y.settings'))}">${icon('gear', 22, 2.2)}</button>
    </header>
    <div class="scroll">
      ${mainCard(act)}
      ${scheduleList(act)}
    </div>
    ${tabbar('home')}
  </div>`;

  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    const n = Number(b.dataset.n || 0);
    if (a === 'settings') return go('settings');
    if (a === 'study') return go('study', { mode: 'day', day: n, pass });
    if (a === 'test') return go('test', { kind: 'day', day: n, pass });
    if (a === 'retest') {
      const r = dayRec(pass, n);
      const last = r.tests.filter((x) => x.kind === 'day').pop();
      return go('test', { kind: 'retest', day: n, pass, ids: last.wrong });
    }
    if (a === 'task') {
      const task = st.tasks.find((x) => x.id === b.dataset.id);
      if (!task) return;
      if (task.type === 'weekRetake') return go('weekIntro', { week: task.week, pass: task.pass, taskId: task.id });
      return go('test', { kind: 'review', taskId: task.id, ids: task.ids, day: task.day, pass: task.pass });
    }
    if (a === 'week') return go('weekIntro', { week: Number(b.dataset.w), pass });
    if (a === 'weeksum') return go('weekSummary', { week: Number(b.dataset.w), pass: Number(b.dataset.p || pass) });
    if (a === 'month') return go('monthSummary', { month: Number(b.dataset.m), pass });
    if (a === 'minus' || a === 'plus') {
      const cur = sizeFor(st.plan, n);
      const next = Math.max(MIN, Math.min(MAX, cur + (a === 'plus' ? 5 : -5)));
      if (next === cur) return;
      setDaySize(n, next, 'only');
      save();
      render(root);
      return;
    }
    if (a === 'size') return openDaySheet(n, () => render(root));
  };
}

function mainCard(act) {
  const st = S.state;
  const { pass } = st.cursor;
  if (act.type === 'task') return taskCard(act.task) + (currentDayCard(act, true) || '');
  if (act.type === 'week') {
    return `<section class="card chunky m16 mt14">
      <h2 style="font-size:var(--t20)">${esc(t('home.weekReady', { w: act.week }))}</h2>
      <p class="note">${esc(t('home.weekReadyNote', { a: daysOfWeek(act.week)[0], b: daysOfWeek(act.week).slice(-1)[0] }))}</p>
      <button class="btn primary mt14" style="width:100%" data-act="week" data-w="${act.week}">${esc(t('home.weekStart', { w: act.week }))}</button>
    </section>`;
  }
  if (act.type === 'weekWait') {
    return `<section class="task m16 mt14"><h2>${esc(t('home.weekWait', { w: act.week }))}</h2><p>${esc(t('home.weekWaitNote'))}</p></section>`;
  }
  if (act.type === 'month') {
    const g = monthGPA(act.month, pass);
    return `<section class="card chunky m16 mt14">
      <h2 style="font-size:var(--t20)">${esc(t('home.monthReady', { m: act.month }))}</h2>
      <p class="note">${esc(t('home.monthReadyNote', { g: fmtGPA(g.gpa) }))}</p>
      <button class="btn primary mt14" style="width:100%" data-act="month" data-m="${act.month}">${esc(t('home.monthOpen'))}</button>
    </section>`;
  }
  if (act.type === 'finished') {
    return `<section class="card chunky m16 mt14"><h2 style="font-size:var(--t20)">${esc(t('home.finished'))}</h2><p class="note">${esc(t('home.finishedNote'))}</p></section>`;
  }
  return currentDayCard(act, false);
}

function taskCard(task) {
  const w = (task.ids || []).slice(0, 12).map((id) => `<span class="wchip en">${esc(S.byId[id] ? S.byId[id].w : id)}</span>`).join('');
  let title;
  let body;
  let btn;
  if (task.type === 'retestWords') {
    title = t('home.task.wordsTitle', { n: task.day, g: task.grade });
    body = t('home.task.wordsBody', { k: task.ids.length });
    btn = t('home.task.wordsBtn', { k: task.ids.length });
  } else if (task.type === 'retestDay') {
    title = t('home.task.dayTitle', { n: task.day, g: task.grade });
    body = t('home.task.dayBody', { n: task.day });
    btn = t('home.task.dayBtn', { n: task.day });
  } else {
    title = t('home.task.weekTitle', { w: task.week });
    body = t('home.task.weekBody');
    btn = t('home.task.weekBtn', { w: task.week });
  }
  return `<section class="task m16 mt14" aria-label="${esc(t('home.task.label'))}">
    <p style="margin:0;font-size:var(--t13);font-weight:800;color:var(--muted)">${esc(t('home.task.label'))}</p>
    <h2 class="mt8">${esc(title)}</h2><p>${esc(body)}</p>
    ${task.type === 'retestWords' ? `<div class="chips mt12">${w}</div>` : ''}
    <button class="btn primary mt14" style="width:100%" data-act="task" data-id="${esc(task.id)}">${esc(btn)}</button>
  </section>`;
}

function currentDayCard(act, locked) {
  const st = S.state;
  const { pass } = st.cursor;
  const n = act.type === 'day' ? act.day : null;
  if (!n) return '';
  const d = dayById(n);
  if (!d) return '';
  const r = dayRec(pass, n);
  const seen = r ? d.ids.filter((id) => r.seen[id]).length : 0;
  const total = d.ids.length;
  const nNew = d.ids.filter((id) => kindOf(id) === 'new').length;
  const segs = segmentsOf(d.ids);
  let curSeg = segs.findIndex((s) => !s.every((id) => r && r.seen[id]));
  const segHtml = segs
    .map((s, k) => {
      const done = r && s.every((id) => r.seen[id]);
      const cls = done ? '' : k === curSeg ? 'on' : 'todo';
      const label = done ? `${icon('check', 14, 2.8)}${esc(t('seg.n', { n: k + 1 }))}` : k === curSeg && seen > 0 ? esc(t('seg.now', { n: k + 1 })) : esc(t('seg.n', { n: k + 1 }));
      return `<span class="${cls}">${label}</span>`;
    })
    .join('');
  const tests = r ? r.tests.filter((x) => x.kind === 'day') : [];
  const lastTest = tests[tests.length - 1];
  const needRetest = lastTest && lastTest.grade !== 'F' && lastTest.grade !== 'A+' && !r.retestDone;
  const allSeen = seen >= total;
  const remain = total - seen;
  let primary;
  if (needRetest) primary = `<button class="btn primary grow" data-act="retest" data-n="${n}" ${locked ? 'disabled' : ''}>${esc(t('home.retestBtn', { k: lastTest.wrong.length }))}</button>`;
  else primary = `<button class="btn primary grow" data-act="study" data-n="${n}" ${locked ? 'disabled' : ''}>${esc(seen === 0 ? t('home.start') : allSeen ? t('home.again') : t('home.continue'))}</button>`;
  const testBtn = needRetest
    ? ''
    : allSeen && !locked
      ? `<button class="btn" data-act="test" data-n="${n}">${esc(t('home.test'))}</button>`
      : `<button class="btn locked" disabled>${icon('lock', 16, 2.4)}${esc(t('home.test'))}</button>`;
  const w = weekOf(n);
  const wDays = daysOfWeek(w);
  const notes = [];
  if (locked) notes.push(t('home.lockedNote'));
  else if (!allSeen) notes.push(t('home.testLock', { k: remain }));
  if (lastTest && lastTest.grade === 'F') notes.push(t('home.afterF'));
  notes.push(t('home.weekLock', { w, n: wDays[wDays.length - 1] }));
  return `<section class="card chunky today m16 mt14" aria-label="${esc(t('home.todayLabel'))}">
    <div class="top"><span class="dname">${esc(t('common.day', { n }))}</span>${isHard(pass) ? `<span class="pill hard">${esc(t('common.hard'))}</span>` : ''}<span class="pill">${esc(t('common.words', { n: total }))}</span><span class="count">${seen} / ${total}</span></div>
    <div class="bar mt12" aria-hidden="true"><i style="width:${total ? (seen / total) * 100 : 0}%"></i></div>
    <div class="chips mt12"><span class="pill new"><span class="dot"></span>${esc(t('common.newN', { n: nNew }))}</span><span class="pill chk"><span class="dot"></span>${esc(t('common.chkN', { n: total - nNew }))}</span></div>
    <div class="segs mt12" style="grid-template-columns:repeat(${Math.min(segs.length, 6)},minmax(0,1fr))">${segHtml}</div>
    <div class="btn-row mt14">${primary}${testBtn}</div>
    ${notes.map((x) => `<p class="note" style="margin-top:6px">${esc(x)}</p>`).join('')}
  </section>`;
}

function scheduleList(act) {
  const st = S.state;
  const plan = st.plan;
  const { month, pass } = st.cursor;
  const totalWords = plan.newIds.length + plan.checkIds.length;
  const rows = [];
  for (let m = 1; m <= monthCount(); m++) {
    const days = daysOfMonth(m);
    if (m < month) {
      const mp = monthPassRec(m, lastPassOf(m));
      const g = monthGPA(m, lastPassOf(m));
      rows.push(`<li class="row"><span style="font-weight:800">${esc(t('home.monthDone', { m }))}</span><span class="end">${esc(t('common.gpa'))} ${fmtGPA(g.gpa)}${mp && mp.decision ? '' : ''}</span></li>`);
      continue;
    }
    rows.push(`<li style="margin:10px 4px 0;font-size:var(--t13);font-weight:800;color:var(--muted)">${esc(t('home.monthHead', { m, a: days[0], b: days[days.length - 1] }))}${m === month && isHard(pass) ? ` ${esc(t('home.passTag', { p: pass }))}` : ''}</li>`);
    for (const n of days) {
      rows.push(dayRow(n, m === month ? pass : 1, act));
      if (n % DAYS_PER_WEEK === 0 || n === plan.days.length) rows.push(weekRow(weekOf(n), m === month ? pass : 1));
    }
  }
  return `<div class="sec-head"><h2>${esc(t('home.schedule'))}</h2><span class="side">${esc(t('home.scheduleSide', { n: totalWords, d: plan.days.length }))}</span></div>
  <ul class="rows">${rows.join('')}</ul>`;
}

function lastPassOf(m) {
  const r = S.state.monthrec[m];
  if (!r) return 1;
  const ps = Object.keys(r.passes).map(Number);
  return ps.length ? Math.max(...ps) : 1;
}

function dayRow(n, pass, act) {
  const st = S.state;
  const plan = st.plan;
  const d = dayById(n);
  const r = dayRec(pass, n);
  const isCur = act.type === 'day' && act.day === n && st.cursor.pass === pass && monthOf(n) === st.cursor.month;
  const tests = r ? r.tests.filter((x) => x.kind === 'day') : [];
  const first = tests[0];
  if (r && r.done && first) {
    return `<li class="row"><span class="dn">${esc(t('common.day', { n }))}</span><span class="sub">${esc(t('common.words', { n: d.ids.length }))}</span>
      <span class="end">${esc(t('home.rowTest', { s: first.score, t: first.total }))}<span class="gbadge" role="img" aria-label="${esc(t('common.gradeA11y', { g: first.grade }))}">${esc(first.grade)}</span></span></li>`;
  }
  if (isCur) {
    const seen = r ? d.ids.filter((id) => r.seen[id]).length : 0;
    return `<li class="row cur"><span class="dn">${esc(t('common.day', { n }))}</span><span class="sub">${esc(t('common.words', { n: d.ids.length }))}</span><span class="end"><span class="pill hl" style="font-size:var(--t12)">${esc(t('home.today'))}</span>${seen} / ${d.ids.length}</span></li>`;
  }
  if (plan.frozen[n]) {
    return `<li class="row"><span class="dn">${esc(t('common.day', { n }))}</span><span class="sub">${esc(t('common.words', { n: d.ids.length }))}</span></li>`;
  }
  const custom = !!plan.sizes[n];
  const label = custom
    ? `<div style="width:76px;display:flex;flex-direction:column"><span class="dn" style="width:auto;line-height:1.2">${esc(t('common.day', { n }))}</span><span class="custom-tag">${esc(t('home.custom'))}</span></div>`
    : `<span class="dn">${esc(t('common.day', { n }))}</span>`;
  return `<li class="row" style="padding-right:4px">${label}
    <div class="stepper" role="group" aria-label="${esc(t('home.stepGroup', { n }))}">
      <button data-act="minus" data-n="${n}" aria-label="${esc(t('home.stepMinus', { n }))}"><span>${icon('minus', 16, 2.6)}</span></button>
      <button class="cnt ${custom ? 'custom' : ''}" data-act="size" data-n="${n}" style="all:unset;cursor:pointer;min-width:62px;text-align:center;font-size:var(--t15);font-weight:800;padding:3px 0;border-radius:999px;${custom ? 'background:var(--newBg)' : ''}">${esc(t('common.words', { n: d.ids.length }))}</button>
      <button data-act="plus" data-n="${n}" aria-label="${esc(t('home.stepPlus', { n }))}"><span>${icon('plus', 16, 2.6)}</span></button>
    </div></li>`;
}

function weekRow(w, pass) {
  const r = weekRec(pass, w);
  const first = r && r.tests[0];
  if (first) {
    const g = weekGPA(pass, w);
    return `<li class="row" style="background:var(--surface2)"><span style="font-weight:800">${esc(t('home.weekRow', { w }))}</span>
      <button class="link-btn" data-act="weeksum" data-w="${w}" data-p="${pass}" style="margin-left:auto">${esc(t('common.gpa'))} ${fmtGPA(g.gpa)}</button>
      <span class="gbadge" role="img" aria-label="${esc(t('common.gradeA11y', { g: first.grade }))}">${esc(first.grade)}</span></li>`;
  }
  const days = daysOfWeek(w);
  return `<li class="row" style="background:transparent;border-style:dashed;min-height:44px"><span class="muted" style="font-weight:800;font-size:var(--t14)">${esc(t('home.weekRow', { w }))}</span><span class="end muted" style="font-size:var(--t13)">${esc(t('home.weekAfter', { n: days[days.length - 1] }))}</span></li>`;
}

// ---------- Day word-count sheet ----------
export function openDaySheet(n, onDone, opts) {
  const plan = S.state.plan;
  const o = opts || {};
  const isDefault = !!o.isDefault;
  const d = dayById(n);
  const current = isDefault ? plan.defSize : d ? d.ids.length : plan.defSize;
  let size = current;
  let scope = isDefault ? 'from' : 'only';
  const before = plan.days.length;
  const draw = (sheet) => {
    const nNew = Math.round(size * 0.7);
    const after = previewDayCount(n, size, scope);
    const diff = after - before;
    const impact = diff === 0 ? t('sheet.same', { d: before }) : diff < 0 ? t('sheet.shorter', { a: before, b: after }) : t('sheet.longer', { a: before, b: after });
    sheet.querySelector('.sh-body').innerHTML = `
      <p class="note" style="margin-top:0">${esc(isDefault ? t('sheet.defNote', { s: current }) : t('sheet.dayNote', { s: current }))}</p>
      <div class="bigcount">
        <button class="icon-btn" data-step="-5" aria-label="${esc(t('sheet.minus5'))}">${icon('minus', 20, 2.6)}</button>
        <p style="margin:0;display:flex;align-items:baseline"><span class="n">${size}</span><span class="u">${esc(t('common.wordUnit'))}</span></p>
        <button class="icon-btn" data-step="5" aria-label="${esc(t('sheet.plus5'))}">${icon('plus', 20, 2.6)}</button>
      </div>
      <label class="sr" for="cnt">${esc(t('sheet.rangeLabel'))}</label>
      <input id="cnt" class="range" type="range" min="${MIN}" max="${MAX}" step="5" value="${size}">
      <div class="seg-group mt12" style="justify-content:center">${[20, 30, 40, 50, 60].map((v) => `<button class="seg" data-set="${v}" aria-pressed="${v === size}">${v}</button>`).join('')}</div>
      <div class="chips mt14" style="justify-content:center"><span class="pill new"><span class="dot"></span>${esc(t('common.newN', { n: nNew }))}</span><span class="pill chk"><span class="dot"></span>${esc(t('common.chkN', { n: size - nNew }))}</span></div>
      ${isDefault ? '' : `<div class="seg-group mt14" role="group" aria-label="${esc(t('sheet.scope'))}" style="justify-content:center">
        <button class="seg" data-scope="only" aria-pressed="${scope === 'only'}">${esc(t('sheet.only', { n }))}</button>
        <button class="seg" data-scope="from" aria-pressed="${scope === 'from'}">${esc(t('sheet.from', { n }))}</button></div>`}
      <div class="note-box mt14">${icon('info', 18, 2.2, ' style="flex:none;margin-top:2px"')}<p style="margin:0"><b>${esc(impact)}</b> ${esc(t('sheet.redistribute'))}</p></div>
      <div class="btn-row mt14"><button class="btn soft" data-close>${esc(t('common.cancel'))}</button><button class="btn primary grow" data-apply>${esc(t('sheet.apply', { s: size }))}</button></div>`;
  };
  const sheet = openSheet(`<div class="sh-head"><h1>${esc(isDefault ? t('sheet.defTitle') : t('sheet.title', { n }))}</h1></div><div class="sh-body"></div>`, {
    label: isDefault ? t('sheet.defTitle') : t('sheet.title', { n }),
    onMount: (el) => draw(el),
  });
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.step) size = Math.max(MIN, Math.min(MAX, size + Number(b.dataset.step)));
    else if (b.dataset.set) size = Number(b.dataset.set);
    else if (b.dataset.scope) scope = b.dataset.scope;
    else if (b.hasAttribute('data-apply')) {
      setDaySize(n, size, scope);
      if (isDefault) S.state.settings.dayDefault = size;
      save();
      closeSheet();
      toast(t('sheet.done', { s: size }));
      if (onDone) onDone();
      return;
    } else return;
    draw(sheet);
  });
  sheet.addEventListener('input', (e) => {
    if (e.target.id === 'cnt') {
      size = Number(e.target.value);
      draw(sheet);
      const r = sheet.querySelector('#cnt');
      if (r) r.focus();
    }
  });
}

export function openDefaultSheet(onDone) {
  const plan = S.state.plan;
  let first = 1;
  while (plan.frozen[first]) first++;
  openDaySheet(first, onDone, { isDefault: true });
}

export { num };
