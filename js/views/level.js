import { S, save } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, toast } from '../ui.js';
import { speak } from '../tts.js';
import { BANDS, buildLevelTest, shouldCheck, scoreLevel, createPlan, shuffle } from '../plan.js';
import { makeQuestion } from '../quiz.js';
import { go } from '../main.js';
import { topbar } from './chrome.js';
import { openDefaultSheet } from './home.js';

function startSession() {
  S.session.level = { items: buildLevelTest(), i: 0, answers: [], checksAsked: 0, knowStreak: 0, check: null };
}

export function render(root) {
  if (!S.session.level) return renderIntro(root);
  const ls = S.session.level;
  if (ls.check) return renderCheck(root);
  const it = ls.items[ls.i];
  const total = ls.items.length;
  const band = it.band;
  const w = it.kind === 'word' ? S.byId[it.id] : null;
  const text = w ? w.w : it.w;
  const ipa = w && w.ipa ? `/${w.ipa}/` : '';
  const steps = Array.from({ length: BANDS }, (_, k) => `<span class="${k + 1 < band ? 'done' : k + 1 === band ? 'on' : ''}"></span>`).join('');
  root.innerHTML = `<div class="screen">
    ${topbar(t('level.title'), { close: !!S.state.plan, side: `${ls.i + 1} / ${total}` })}
    <div class="pad mt12"><div class="lv-steps" aria-hidden="true">${steps}</div>
    <p class="note">${esc(t('level.stepNote', { n: band }))}</p></div>
    <div class="scroll">
      <article class="lv-word">
        <span class="pill line">${esc(t('level.band', { n: band }))}</span>
        <p class="w en">${esc(text)}</p>
        <div class="row-inline" style="display:flex;align-items:center;gap:10px;margin-top:8px">
          ${ipa ? `<span class="en muted" style="font-size:var(--t17)">${esc(ipa)}</span>` : ''}
          <button class="icon-btn" data-act="say" aria-label="${esc(t('a11y.listen', { w: text }))}">${icon('sound', 22, 2)}</button>
        </div>
      </article>
      <p class="m16 mt14" style="font-size:var(--t16);font-weight:800;text-align:center">${esc(t('level.ask'))}</p>
      <div class="ans">
        <button class="btn" data-ans="know"><span class="mk">${circleMark()}</span>${esc(t('level.know'))}</button>
        <button class="btn" data-ans="seen"><span class="mk">${triMark()}</span>${esc(t('level.seen'))}</button>
        <button class="btn" data-ans="new"><span class="mk">${icon('x', 24, 2.6)}</span>${esc(t('level.new'))}</button>
      </div>
      <div class="note-box m16 mt14">${icon('info', 18, 2.2, ' style="flex:none;margin-top:2px"')}<span>${esc(t('level.fakeNote'))}</span></div>
      <p class="note m16" style="text-align:center">${esc(t('level.planNote'))}</p>
    </div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'say') return speak(text);
    if (b.dataset.act === 'close') {
      S.session.level = null;
      return go('home');
    }
    const v = b.dataset.ans;
    if (!v) return;
    const ans = { v };
    ls.answers[ls.i] = ans;
    if (v === 'know' && it.kind === 'word' && shouldCheck(ls)) {
      ls.checksAsked++;
      ls.check = { q: makeQuestion(it.id, 'mean', null, false), picked: null };
      return render(root);
    }
    advance(root);
  };
}

function circleMark() {
  return '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="8"></circle></svg>';
}
function triMark() {
  return '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 4.5l8 14H4z"></path></svg>';
}

function advance(root) {
  const ls = S.session.level;
  ls.i++;
  if (ls.i >= ls.items.length) return finish();
  render(root);
}

function renderCheck(root) {
  const ls = S.session.level;
  const { q, picked } = ls.check;
  const w = S.byId[q.id];
  root.innerHTML = `<div class="screen">
    ${topbar(t('level.checkTitle'), { side: `${ls.i + 1} / ${ls.items.length}` })}
    <div class="scroll">
      <div class="qcard center"><p class="ask">${esc(t('level.checkAsk'))}</p><p class="qw en">${esc(w.w)}</p></div>
      <div class="opts">${q.options
        .map((o, k) => {
          let cls = '';
          if (picked) cls = o.id === q.answer ? 'right' : o.id === picked ? 'wrong' : 'dim';
          return `<button class="opt ${cls}" data-pick="${esc(o.id)}" ${picked ? 'disabled' : ''}><span class="on">${k + 1}</span><span class="ot">${esc(o.text)}</span></button>`;
        })
        .join('')}</div>
    </div>
    ${picked ? `<div class="bottom-actions"><button class="btn primary" style="width:100%" data-act="next">${esc(t('common.next'))}</button></div>` : ''}
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pick && !picked) {
      ls.check.picked = b.dataset.pick;
      ls.answers[ls.i].check = b.dataset.pick === q.answer;
      return renderCheck(root);
    }
    if (b.dataset.act === 'next') {
      ls.check = null;
      advance(root);
    }
  };
}

function renderIntro(root) {
  const again = !!S.state.plan;
  root.innerHTML = `<div class="screen">
    ${topbar(t('level.title'), { close: again })}
    <div class="scroll">
      <section class="card chunky m16 mt14">
        <h2 style="font-size:var(--t22);line-height:1.35">${esc(t('level.introTitle'))}</h2>
        <p class="note" style="font-size:var(--t15)">${esc(t('level.introBody'))}</p>
      </section>
      <section class="card m16 mt12">
        <ul class="bullets">
          <li>${circleMark()}<span>${esc(t('level.know'))}</span></li>
          <li>${triMark()}<span>${esc(t('level.seen'))}</span></li>
          <li>${icon('x', 24, 2.6)}<span>${esc(t('level.new'))}</span></li>
        </ul>
        <p class="note">${esc(t('level.fakeNote'))}</p>
      </section>
      ${again ? `<div class="note-box m16 mt12">${icon('info', 18, 2.2, ' style="flex:none;margin-top:2px"')}<span>${esc(t('level.againWarn'))}</span></div>` : ''}
    </div>
    <div class="bottom-actions"><button class="btn primary" style="width:100%" data-act="start">${esc(t('level.start'))}</button></div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'close') return go('home');
    if (b.dataset.act === 'start') {
      startSession();
      render(root);
    }
  };
}

function finish() {
  const ls = S.session.level;
  const result = scoreLevel(ls.items, ls.answers);
  const st = S.state;
  st.level = result;
  st.plan = createPlan(result);
  st.cursor = { month: 1, pass: 1 };
  st.dayrec = {};
  st.weekrec = {};
  st.monthrec = {};
  st.tasks = [];
  st.seenPassages = {};
  save(true);
  S.session.level = null;
  go('levelResult');
}

export function renderResult(root) {
  const st = S.state;
  const lv = st.level;
  const plan = st.plan;
  if (!lv || !plan) return go('level');
  const nNew = plan.newIds.length;
  const nChk = plan.checkIds.length;
  const total = nNew + nChk;
  const pNew = total ? Math.round((nNew / total) * 100) : 0;
  let head;
  if (lv.cutBand > BANDS) head = t('level.res.allKnown');
  else if (lv.cutBand <= 1) head = t('level.res.fromStart');
  else head = t('level.res.cut', { n: lv.cutBand });
  const bars = [];
  for (let b = 1; b <= BANDS; b++) {
    if (b === lv.cutBand && b > 1) bars.push(`<div class="cut">${esc(t('level.res.cutLine'))}</div>`);
    const pct = Math.round((lv.rate[b] || 0) * 100);
    bars.push(`<div class="band-row"><span>${esc(t('level.bandName' + b))}</span><span class="tr" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="v">${pct}%</span></div>`);
  }
  const newRange = lv.cutBand <= BANDS ? t('level.res.newFrom', { a: Math.max(1, lv.cutBand), b: BANDS }) : t('level.res.newAll');
  const chkRange = lv.cutBand > 1 ? t('level.res.chkFrom', { a: 1, b: Math.min(BANDS, lv.cutBand - 1) }) : t('level.res.chkAll');
  root.innerHTML = `<div class="screen">
    ${topbar(t('level.resTitle'), { close: true })}
    <div class="scroll">
      <section class="card chunky m16 mt14">
        <h2 style="font-size:var(--t20);line-height:1.35">${esc(head)}</h2>
        <p class="note" style="font-size:var(--t14)">${esc(t('level.res.summary', { n: lv.realCount, k: lv.claimed, c: lv.checks, ok: lv.checksOk }))}</p>
        <p class="note" style="display:flex;gap:6px;align-items:center">${icon('check', 16, 2.6)}${esc(t('level.res.fake', { n: lv.fakeShown, k: lv.fakeRejected }))}</p>
      </section>
      <section class="card m16 mt12" aria-label="${esc(t('level.res.bandsTitle'))}">
        <h2>${esc(t('level.res.bandsTitle'))}</h2>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">${bars.join('')}</div>
      </section>
      <section class="card m16 mt12">
        <div style="display:flex;align-items:baseline;justify-content:space-between"><h2>${esc(t('level.res.planTitle'))}</h2><span class="muted" style="font-size:var(--t14);font-weight:800">${esc(t('common.words', { n: total }))}</span></div>
        <div class="mix mt12" aria-hidden="true"><i style="width:${pNew}%;background:#C99A00"></i><i style="flex:1;background:#2E8B57"></i></div>
        <p class="note" style="color:var(--ink);font-weight:400"><b>${esc(t('level.res.newCount', { n: nNew, p: pNew }))}</b>  ${esc(newRange)}</p>
        <p class="note" style="color:var(--ink);font-weight:400;margin-top:4px"><b>${esc(t('level.res.chkCount', { n: nChk, p: 100 - pNew }))}</b>  ${esc(chkRange)}</p>
        <p class="note">${esc(t('level.res.days', { d: plan.days.length, s: plan.defSize }))}</p>
      </section>
    </div>
    <div class="bottom-actions btn-row">
      <button class="btn" data-act="size">${esc(t('level.res.changeSize'))}</button>
      <button class="btn primary grow" data-act="start">${esc(t('level.res.start'))}</button>
    </div>
  </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'close' || b.dataset.act === 'start') return go('home');
    if (b.dataset.act === 'size') openDefaultSheet(() => renderResult(root));
  };
}

export { shuffle, toast };
