import { S, save, mark } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, openSheet, famWord, posLabel, num } from '../ui.js';
import { speak } from '../tts.js';
import { kindOf } from '../plan.js';
import { exampleOf, splitTarget } from '../quiz.js';
import { go } from '../main.js';
import { tabbar } from './chrome.js';
import { openMemo } from './study.js';

const ui = { q: '', filter: 'all', sort: 'day', reveal: true };

function planOrder() {
  const plan = S.state.plan;
  const out = [];
  const dayOf = {};
  for (const d of plan.days) for (const id of d.ids) {
    out.push(id);
    dayOf[id] = d.n;
  }
  return { ids: out, dayOf };
}

function filtered() {
  const { ids, dayOf } = planOrder();
  const st = S.state;
  const q = ui.q.trim().toLowerCase();
  let list = ids.filter((id) => {
    const m = st.marks[id];
    if (ui.filter === 'like' && !(m && m.s === 'like')) return false;
    if (ui.filter === 'dis' && !(m && m.s === 'dis')) return false;
    if (ui.filter === 'memo' && !(st.memos[id] && st.memos[id].length)) return false;
    if (q) {
      const w = S.byId[id];
      if (w.w.toLowerCase().indexOf(q) < 0 && w.m.indexOf(ui.q.trim()) < 0 && !w.fam.some((f) => f.w.toLowerCase().indexOf(q) >= 0)) return false;
    }
    return true;
  });
  if (ui.sort === 'abc') list = list.slice().sort((a, b) => S.byId[a].w.localeCompare(S.byId[b].w));
  return { list, dayOf, total: ids.length };
}

function counts() {
  const { ids } = planOrder();
  const st = S.state;
  let like = 0;
  let dis = 0;
  let memo = 0;
  for (const id of ids) {
    const m = st.marks[id];
    if (m && m.s === 'like') like++;
    if (m && m.s === 'dis') dis++;
    if (st.memos[id] && st.memos[id].length) memo++;
  }
  return { all: ids.length, like, dis, memo };
}

function rowHtml(id) {
  const w = S.byId[id];
  const m = S.state.marks[id];
  const memos = (S.state.memos[id] || []).length;
  let st = '';
  if (m && m.s === 'like') st += `<span role="img" aria-label="${esc(t('study.like'))}" style="color:#E2574C">${icon('like', 18, 2.2)}</span>`;
  if (m && m.s === 'dis') st += `<span role="img" aria-label="${esc(t('study.dislike'))}" style="color:#C0527A">${icon('dislike', 18, 2.2)}</span>`;
  if (memos) st += `<span role="img" aria-label="${esc(t('study.memoA11y', { n: memos }))}">${icon('memo', 18, 2.2)}${memos}</span>`;
  return `<li><button class="rowbtn" data-id="${esc(id)}"><p class="ww en">${esc(w.w)}</p><p class="wm ${ui.reveal ? '' : 'blur'}">${esc(w.m)}</p></button><span class="st">${st}</span></li>`;
}

function listHtml() {
  const { list, dayOf } = filtered();
  if (!list.length) return `<div class="empty"><b>${esc(t('words.emptyTitle'))}</b>${esc(t('words.emptyBody'))}</div>`;
  const cap = 400;
  const shown = list.slice(0, cap);
  if (ui.sort === 'abc') return `<ul class="wl">${shown.map(rowHtml).join('')}</ul>${list.length > cap ? `<p class="note m16">${esc(t('words.more', { n: list.length - cap }))}</p>` : ''}`;
  const groups = [];
  let cur = null;
  for (const id of shown) {
    const d = dayOf[id];
    if (!cur || cur.d !== d) {
      cur = { d, ids: [] };
      groups.push(cur);
    }
    cur.ids.push(id);
  }
  return (
    groups.map((g) => `<div class="grp">${esc(t('common.day', { n: g.d }))}<span>${esc(t('common.words', { n: g.ids.length }))}</span></div><ul class="wl">${g.ids.map(rowHtml).join('')}</ul>`).join('') +
    (list.length > cap ? `<p class="note m16">${esc(t('words.more', { n: list.length - cap }))}</p>` : '')
  );
}

export function render(root) {
  const c = counts();
  const chips = [
    ['all', t('words.fAll', { n: c.all })],
    ['like', t('words.fLike', { n: c.like })],
    ['dis', t('words.fDis', { n: c.dis })],
    ['memo', t('words.fMemo', { n: c.memo })],
  ];
  root.innerHTML = `<div class="screen">
    <header class="topbar" style="padding-top:16px"><h1 style="font-size:var(--t24)">${esc(t('words.title'))}</h1><span class="side">${esc(t('common.words', { n: c.all }))}</span></header>
    <div class="m16 mt12"><div class="search"><label class="sr" for="q">${esc(t('words.search'))}</label>${icon('search', 20, 2.2)}<input id="q" type="search" autocomplete="off" placeholder="${esc(t('words.searchPh'))}" value="${esc(ui.q)}"></div></div>
    <div class="chiprow mt12" role="group" aria-label="${esc(t('words.filter'))}">${chips.map(([k, label]) => `<button class="chip" data-f="${k}" aria-pressed="${ui.filter === k}">${esc(label)}</button>`).join('')}</div>
    <div class="m16 mt12" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div class="seg-group" role="group" aria-label="${esc(t('words.sort'))}"><button class="seg" data-s="day" aria-pressed="${ui.sort === 'day'}">${esc(t('words.sortDay'))}</button><button class="seg" data-s="abc" aria-pressed="${ui.sort === 'abc'}">${esc(t('words.sortAbc'))}</button></div>
      <button class="toggle" data-act="reveal" aria-pressed="${ui.reveal}">${esc(t('study.reveal'))}<span class="trk" aria-hidden="true"><i></i></span></button>
    </div>
    <div class="scroll" data-list style="padding-bottom:90px">${listHtml()}</div>
    <div style="position:absolute;left:16px;right:16px;bottom:calc(84px + var(--sab));z-index:5"><button class="btn primary" style="width:100%" data-act="shorts">${icon('play', 14, 0)}${esc(t('words.toShorts'))}</button></div>
    ${tabbar('words')}
  </div>`;
  const listEl = root.querySelector('[data-list]');
  root.oninput = (e) => {
    if (e.target.id === 'q') {
      ui.q = e.target.value;
      listEl.innerHTML = listHtml();
    }
  };
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.f) {
      ui.filter = b.dataset.f;
      return render(root);
    }
    if (b.dataset.s) {
      ui.sort = b.dataset.s;
      return render(root);
    }
    if (b.dataset.act === 'reveal') {
      ui.reveal = !ui.reveal;
      return render(root);
    }
    if (b.dataset.act === 'shorts') {
      const { list } = filtered();
      if (!list.length) return;
      return go('study', { mode: 'review', ids: list.slice(0, 200), title: t('words.shortsTitle') });
    }
    if (b.dataset.id) openWordSheet(b.dataset.id, () => (listEl.innerHTML = listHtml()));
  };
}

export function openWordSheet(id, onChange) {
  const w = S.byId[id];
  const draw = (sheet) => {
    const m = S.state.marks[id] || {};
    const memos = (S.state.memos[id] || []).length;
    const ex = exampleOf(id);
    let exHtml = '';
    if (ex) {
      const [a, b, c] = splitTarget(ex.en);
      const [ka, kb, kc] = splitTarget(ex.ko);
      exHtml = `<div class="ex"><p class="e en">${esc(a)}<b>${esc(b)}</b>${esc(c)}</p><p class="k">${esc(ka)}<b>${esc(kb)}</b>${esc(kc)}</p></div>`;
    }
    const sims = w.syn.map((s) => S.byId[s]).filter(Boolean);
    const plan = S.state.plan;
    const inPlan = plan && (plan.newIds.includes(id) || plan.checkIds.includes(id));
    sheet.querySelector('.sh-body').innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${inPlan ? `<span class="pill ${kindOf(id) === 'new' ? 'hl' : 'chk'}">${esc(t(kindOf(id) === 'new' ? 'common.new' : 'common.chk'))}</span>` : ''}<span class="pill line">${esc(posLabel(w.pos))}</span><span class="pill">${esc(t('study.freq', { n: w.p }))}</span></div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:10px"><span class="en" style="font-size:40px;font-weight:600;line-height:1.1">${esc(w.w)}</span>
        <button class="icon-btn" data-say="${esc(w.w)}" aria-label="${esc(t('a11y.listen', { w: w.w }))}">${icon('sound', 22, 2)}</button></div>
      ${w.ipa ? `<p class="en muted" style="margin:4px 0 0;font-size:var(--t16)">/${esc(w.ipa)}/</p>` : ''}
      <div class="mbox"><span class="m">${esc(w.m)}</span></div>
      ${exHtml}
      ${w.fam.length ? `<p class="note" style="color:var(--muted);font-weight:800;margin-top:14px">${esc(t('study.family'))}</p>${w.fam.map((f) => `<div style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;margin-top:6px"><span class="en" style="font-size:var(--t18);font-weight:600">${famWord(f)}</span><span class="pill" style="padding:2px 7px;font-size:var(--t12)">${esc(posLabel(f.pos))}</span><span style="font-size:var(--t14)">${esc(f.m)}</span></div>`).join('')}` : ''}
      ${sims.length ? `<p class="note" style="color:var(--muted);font-weight:800;margin-top:14px">${esc(t('study.similar'))}</p><div class="chips mt8">${sims.map((s) => `<button class="pill" data-open="${esc(s.id)}" style="border:0;min-height:36px"><span class="en" style="font-size:var(--t15);font-weight:600">${esc(s.w)}</span>${esc(s.m)}</button>`).join('')}</div>` : ''}
      ${w.src.length ? `<p class="note">${esc(t('word.src', { s: w.src.join(', ') }))}</p>` : ''}
      <div class="btn-row mt16">
        <button class="btn ${m.s === 'like' ? 'primary' : ''}" data-mk="like" aria-pressed="${m.s === 'like'}">${icon('like', 20, 2.1)}${esc(t('study.like'))}</button>
        <button class="btn ${m.s === 'dis' ? 'primary' : ''}" data-mk="dis" aria-pressed="${m.s === 'dis'}">${icon('dislike', 20, 2.1)}${esc(t('study.dislike'))}</button>
        <button class="btn" data-memo="1">${icon('memo', 20, 2.1)}${memos ? num(memos) : esc(t('study.memo'))}</button>
      </div>`;
  };
  const sheet = openSheet(
    `<div class="sh-head"><h1 style="font-size:var(--t17)">${esc(t('word.sheetTitle'))}</h1><button class="icon-btn" data-close aria-label="${esc(t('a11y.close'))}" style="margin-left:auto">${icon('close', 20, 2.4)}</button></div><div class="sh-body"></div>`,
    { label: w.w, onMount: draw },
  );
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.say) return speak(b.dataset.say);
    if (b.dataset.open) return openWordSheet(b.dataset.open, onChange);
    if (b.dataset.mk) {
      const mm = mark(id);
      if (mm.s === b.dataset.mk) mm.s = null;
      else {
        mm.s = b.dataset.mk;
        if (mm.s === 'dis') mm.dis = (mm.dis || 0) + 1;
      }
      save();
      draw(sheet);
      if (onChange) onChange();
      return;
    }
    if (b.dataset.memo) return openMemo(id, onChange);
  });
}
