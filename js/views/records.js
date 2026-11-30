import { S, todayStr } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, num } from '../ui.js';
import { daysOfMonth, dayRec, weekRec, weeksOfMonth, dayById } from '../plan.js';
import { go } from '../main.js';
import { tabbar } from './chrome.js';

function streak() {
  let n = 0;
  const d = new Date();
  if (!S.state.activity[todayStr(d)]) d.setDate(d.getDate() - 1);
  while (S.state.activity[todayStr(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function calendar() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const today = now.getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push('<span class="d"></span>');
  for (let d = 1; d <= days; d++) {
    const key = todayStr(new Date(y, m, d));
    const on = !!S.state.activity[key];
    const cls = [on ? 'on' : '', d === today ? 'today' : ''].filter(Boolean).join(' ');
    const label = on ? t('rec.calOn', { d }) : d === today ? t('rec.calToday', { d }) : '';
    cells.push(`<span class="d">${cls ? `<span class="${cls}" ${label ? `aria-label="${esc(label)}"` : ''}>${d}</span>` : d}</span>`);
  }
  const wd = t('rec.weekdays').split(',');
  return { title: new Intl.DateTimeFormat('ko-KR', { month: 'long' }).format(now), html: `<div class="cal mt12">${wd.map((x) => `<span class="wd">${esc(x)}</span>`).join('')}</div><div class="cal mt8">${cells.join('')}</div>` };
}

export function render(root) {
  const st = S.state;
  const plan = st.plan;
  const allIds = plan.days.flatMap((d) => d.ids);
  const seenSet = new Set();
  Object.values(st.dayrec).forEach((r) => Object.keys(r.seen || {}).forEach((id) => seenSet.add(id)));
  const seen = allIds.filter((id) => seenSet.has(id));
  let like = 0;
  let dis = 0;
  for (const id of seen) {
    const m = st.marks[id];
    if (m && m.s === 'like') like++;
    else if (m && m.s === 'dis') dis++;
  }
  const pct = allIds.length ? Math.round((seen.length / allIds.length) * 100) : 0;
  const doneDays = plan.days.filter((d) => Object.keys(st.dayrec).some((k) => k.endsWith(`:${d.n}`) && st.dayrec[k].done)).length;
  const cal = calendar();
  const { month, pass } = st.cursor;
  const rows = [];
  const ticks = [70, 80, 90].map((p) => `<span class="tk" style="left:${p}%"></span>`).join('');
  for (const n of daysOfMonth(Math.min(month, Math.ceil(plan.days.length / 28)))) {
    const r = dayRec(pass, n);
    const first = r && r.tests.find((x) => x.kind === 'day');
    if (first) {
      rows.push(`<div class="srow"><span>${esc(t('common.day', { n }))}</span><span class="tr"><i style="width:${(first.score / first.total) * 100}%"></i>${ticks}</span><span class="rv">${first.score} / ${first.total}<span class="gbadge" role="img" aria-label="${esc(t('common.gradeA11y', { g: first.grade }))}">${esc(first.grade)}</span></span></div>`);
    }
  }
  for (const w of weeksOfMonth(month)) {
    const r = weekRec(pass, w);
    const first = r && r.tests[0];
    if (first) rows.push(`<div class="srow"><span>${esc(t('rec.weekN', { w }))}</span><span class="tr"><i style="width:${(first.score / first.total) * 100}%;background:var(--blue)"></i>${ticks}</span><span class="rv">${first.score} / ${first.total}<span class="gbadge" role="img" aria-label="${esc(t('common.gradeA11y', { g: first.grade }))}">${esc(first.grade)}</span></span></div>`);
  }
  const conf = Object.keys(st.marks)
    .filter((id) => S.byId[id])
    .map((id) => ({ id, n: (st.marks[id].dis || 0) + (st.marks[id].wrong || 0), s: st.marks[id].s }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const confIds = conf.filter((x) => x.s === 'dis' || x.n >= 2).map((x) => x.id);
  root.innerHTML = `<div class="screen">
    <header class="hero-head"><div><p class="date">${esc(t('rec.dayOf', { a: doneDays, b: plan.days.length }))}</p><h1>${esc(t('rec.title'))}</h1></div></header>
    <div class="scroll">
      <section class="card m16 mt14" aria-label="${esc(t('rec.progress'))}">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><h2>${esc(t('rec.seen', { a: allIds.length, b: seen.length }))}</h2><span style="font-size:var(--t14);font-weight:800;color:var(--muted)">${pct}%</span></div>
        <div class="bar mt12" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="stat3 mt12">
          <div><p style="display:flex;align-items:center;gap:4px">${icon('like', 14, 2.4)}${esc(t('study.like'))}</p><p>${num(like)}</p></div>
          <div><p style="display:flex;align-items:center;gap:4px">${icon('dislike', 14, 2.4)}${esc(t('study.dislike'))}</p><p>${num(dis)}</p></div>
          <div><p>${esc(t('rec.unmarked'))}</p><p>${num(seen.length - like - dis)}</p></div>
        </div>
      </section>
      <section class="card m16 mt12" aria-label="${esc(t('rec.calLabel'))}">
        <div style="display:flex;align-items:baseline;justify-content:space-between"><h2>${esc(cal.title)}</h2><span style="font-size:var(--t13);font-weight:800;color:var(--muted)">${esc(t('rec.streak', { n: streak() }))}</span></div>
        ${cal.html}
      </section>
      <section class="card m16 mt12" aria-label="${esc(t('rec.scores'))}">
        <h2>${esc(t('rec.scores'))}</h2>
        ${rows.length ? `<div class="srow mt8" aria-hidden="true" style="min-height:18px"><span></span><span style="position:relative;height:14px;font-size:var(--t11);color:var(--muted)">${['C', 'B', 'A'].map((g, k) => `<span style="position:absolute;left:${70 + k * 10}%;transform:translateX(-50%)">${g}</span>`).join('')}<span style="position:absolute;left:100%;transform:translateX(-50%)">A+</span></span><span></span></div><div style="display:flex;flex-direction:column;gap:4px">${rows.join('')}</div>` : `<p class="note">${esc(t('rec.noScores'))}</p>`}
      </section>
      <section class="card m16 mt12" aria-label="${esc(t('rec.confused'))}">
        <div style="display:flex;align-items:baseline;justify-content:space-between"><h2>${esc(t('rec.confused'))}</h2><span style="font-size:var(--t13);font-weight:800;color:var(--muted)">${esc(t('rec.confusedN', { n: confIds.length }))}</span></div>
        ${conf.length ? `<ul class="flist">${conf.slice(0, 6).map((x) => `<li><span class="en" style="font-size:var(--t17);font-weight:600">${esc(S.byId[x.id].w)}</span><span style="font-size:var(--t13);flex:1;min-width:0">${esc(S.byId[x.id].m)}</span><span style="font-size:var(--t12);font-weight:800;color:var(--muted)">${esc(t('rec.times', { n: x.n }))}</span></li>`).join('')}</ul>
        <button class="btn primary mt12" style="width:100%" data-act="shorts" ${confIds.length ? '' : 'disabled'}>${icon('play', 14, 0)}${esc(t('rec.toShorts', { n: confIds.length }))}</button>` : `<p class="note">${esc(t('rec.noConfused'))}</p>`}
      </section>
    </div>
    ${tabbar('records')}
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (b && b.dataset.act === 'shorts' && confIds.length) go('study', { mode: 'review', ids: confIds.slice(0, 100), title: t('rec.shortsTitle') });
  };
  void dayById;
}
