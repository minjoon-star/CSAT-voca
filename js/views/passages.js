import { S, save } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, posLabel } from '../ui.js';
import { speak } from '../tts.js';
import { kindOf } from '../plan.js';
import { studiedUpTo } from '../passmatch.js';
import { tabbar, topbar } from './chrome.js';
import { openWordSheet } from './words.js';

const TOKEN = /\[([^\]|]+)(?:\|([^\]]+))?\]/g;

function renderText(p, known, picked) {
  let out = '';
  let last = 0;
  p.en.replace(TOKEN, (m, surface, idRaw, offset) => {
    const id = idRaw || surface.toLowerCase();
    out += esc(p.en.slice(last, offset));
    if (S.byId[id]) {
      const cls = known.has(id) ? (kindOf(id) === 'chk' ? 'chk' : '') : 'later';
      out += `<button class="w en ${cls}" data-w="${esc(id)}" aria-pressed="${picked === id}">${esc(surface)}</button>`;
    } else out += esc(surface);
    last = offset + m.length;
    return m;
  });
  out += esc(p.en.slice(last));
  return out;
}

export function openPassageReader(pid, ctx) {
  const p = S.passById[pid];
  if (!p) return;
  const plan = S.state.plan;
  const known = ctx && ctx.day ? studiedUpTo(ctx.day, (ctx.seg || 1) - 1) : new Set(plan ? plan.newIds.concat(plan.checkIds) : []);
  const knownN = p.ids.filter((id) => known.has(id)).length;
  let layer = document.getElementById('overlay');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'overlay';
    document.body.insertBefore(layer, document.getElementById('layer'));
  }
  let showKo = false;
  let picked = null;
  const draw = () => {
    const w = picked ? S.byId[picked] : null;
    layer.innerHTML = `<div class="app" style="z-index:30;position:fixed;inset:0"><div class="screen">
      <div class="topbar">
        <button class="icon-btn" data-x="close" aria-label="${esc(t('a11y.back'))}">${icon('back', 22, 2.6)}</button>
        <div style="flex:1;min-width:0">${ctx && ctx.day ? `<p style="margin:0;font-size:var(--t13);font-weight:700;color:var(--muted)">${esc(t('common.day', { n: ctx.day }))}</p>` : ''}
          <h1>${esc(ctx && ctx.seg ? t('pas.title', { n: ctx.seg }) : t('pas.titlePlain'))}</h1></div>
        <button class="toggle" data-x="ko" aria-pressed="${showKo}">${esc(t('pas.ko'))}<span class="trk" aria-hidden="true"><i></i></span></button>
      </div>
      <div class="scroll">
        <p class="pas-count m16 mt12">${esc(t(ctx && ctx.day ? 'pas.countKnown' : 'pas.count', { n: knownN }))}</p>
        <div class="pas-legend m16 mt8"><span class="pill new"><span class="dot"></span>${esc(t('common.new'))}</span><span class="pill chk"><span class="dot"></span>${esc(t('common.chk'))}</span>${p.ids.some((id) => !known.has(id)) ? `<span class="later">${esc(t('pas.later'))}</span>` : ''}</div>
        <article class="card m16 mt12" style="padding:18px 18px">
          <p class="pas-text en">${renderText(p, known, picked)}</p>
          ${showKo ? `<p class="pas-ko">${esc(p.ko)}</p>` : ''}
          <button class="link-btn mt8" data-x="say">${icon('sound', 18, 2)}${esc(t('pas.listen'))}</button>
        </article>
        ${w ? `<section class="pick m16 mt12" aria-label="${esc(t('pas.picked'))}">
          <div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="pw en">${esc(w.w)}</span><span class="pill">${esc(posLabel(w.pos))}</span>${known.has(w.id) ? '' : `<span class="pill line">${esc(t('pas.later'))}</span>`}</div><p class="pm">${esc(w.m)}</p></div>
          <button class="icon-btn" data-x="sayw" aria-label="${esc(t('a11y.listen', { w: w.w }))}">${icon('sound', 20, 2)}</button>
          <button class="btn" data-x="card" style="min-height:44px;font-size:var(--t14);border-width:1.5px;border-bottom-width:3px;padding:0 12px">${esc(t('pas.card'))}</button>
        </section>` : `<p class="note m16" style="text-align:center">${esc(t('pas.tapHint'))}</p>`}
      </div>
      <div class="bottom-actions"><button class="btn primary" style="width:100%" data-x="close">${esc(ctx && ctx.seg ? t('pas.continue') : t('common.close'))}</button></div>
    </div></div>`;
  };
  draw();
  layer.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.w) {
      picked = picked === b.dataset.w ? null : b.dataset.w;
      return draw();
    }
    const x = b.dataset.x;
    if (x === 'close') {
      layer.onclick = null;
      layer.innerHTML = '';
      return;
    }
    if (x === 'ko') {
      showKo = !showKo;
      return draw();
    }
    if (x === 'say') return speak(p.en.replace(TOKEN, '$1'), 0.95);
    if (x === 'sayw' && picked) return speak(S.byId[picked].w);
    if (x === 'card' && picked) return openWordSheet(picked);
  };
}

export function render(root) {
  const seen = S.state.seenPassages;
  const list = Object.keys(seen)
    .filter((pid) => S.passById[pid])
    .sort((a, b) => seen[b].at - seen[a].at);
  root.innerHTML = `<div class="screen">
    ${topbar(t('pas.tabTitle'), { side: esc(t('pas.tabSide', { n: list.length })) })}
    <div class="scroll">
      ${list.length
        ? `<ul class="plist">${list
            .map((pid) => {
              const p = S.passById[pid];
              const r = seen[pid];
              const plain = p.en.replace(TOKEN, '$1');
              return `<li><button data-pid="${esc(pid)}"><span class="pt">${r.day ? esc(t('pas.listTitle', { d: r.day, n: r.seg })) : esc(t('pas.titlePlain'))}<span class="pill" style="margin-left:auto">${esc(t('pas.wordsN', { n: p.ids.length }))}</span></span><p class="px en">${esc(plain)}</p></button></li>`;
            })
            .join('')}</ul>`
        : `<div class="empty"><b>${esc(t('pas.emptyTitle'))}</b>${esc(t('pas.emptyBody'))}</div>`}
    </div>
    ${tabbar('passages')}
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('[data-pid]');
    if (!b) return;
    const r = seen[b.dataset.pid];
    openPassageReader(b.dataset.pid, { day: r.day, seg: r.seg });
  };
}

export { save };
