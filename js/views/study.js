import { S, save, mark, touchActivity } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, toast, openSheet, closeSheet, famWord, posLabel, $, $$ } from '../ui.js';
import { speak, stopSpeaking } from '../tts.js';
import { dayById, dayRec, segmentsOf, kindOf, freezeDay, isHard } from '../plan.js';
import { exampleOf, splitTarget } from '../quiz.js';
import { go } from '../main.js';
import { tabbar } from './chrome.js';
import { openPassageReader } from './passages.js';
import { passageFor, studiedUpTo } from '../passmatch.js';

function buildSlides(params) {
  const slides = [];
  if (params.mode === 'day') {
    const d = dayById(params.day);
    const segs = segmentsOf(d.ids);
    const rec = dayRec(params.pass, params.day, true);
    if (!rec.extra) {
      const q = S.state.reviewQueue || [];
      rec.extra = [];
      while (q.length && rec.extra.length < 6) {
        const id = q.shift();
        if (!d.ids.includes(id) && S.byId[id]) rec.extra.push(id);
      }
      save();
    }
    segs.forEach((seg, si) => {
      seg.forEach((id) => slides.push({ type: 'word', id, seg: si }));
      if (si === 0) rec.extra.forEach((id) => slides.push({ type: 'word', id, seg: si, extra: true }));
      const p = passageFor(params.day, si);
      if (p) slides.push({ type: 'passage', pid: p.id, seg: si, ids: seg });
    });
    slides.push({ type: 'end', seg: segs.length - 1 });
    return { slides, wordIds: d.ids, segCount: segs.length };
  }
  params.ids.forEach((id) => slides.push({ type: 'word', id, seg: 0 }));
  slides.push({ type: 'end', seg: 0 });
  return { slides, wordIds: params.ids, segCount: 1 };
}

function simInfo(id, order) {
  const w = S.byId[id];
  const pos = order.indexOf(id);
  for (const s of w.syn) {
    const sw = S.byId[s];
    if (!sw) continue;
    const j = order.indexOf(s);
    if (j < 0) continue;
    if (j > pos) return { w: sw, label: t('study.simAfter', { n: j - pos }) };
    return { w: sw, label: t('study.simBefore', { n: pos - j }) };
  }
  const sw = w.syn.length ? S.byId[w.syn[0]] : null;
  return sw ? { w: sw, label: '' } : null;
}

export function render(root, params) {
  const st = S.state;
  const built = buildSlides(params);
  const hard = params.mode === 'day' ? isHard(params.pass) : false;
  const rec = params.mode === 'day' ? dayRec(params.pass, params.day, true) : null;
  const sess = { params, ...built, hard, rec, reveal: false, revealed: new Set(), active: 0 };
  S.session.study = sess;
  if (st.settings.theme === 2) renderT2(root, sess);
  else renderT1(root, sess);
  setupReel(root, sess);
}

function headLabel(sess) {
  const p = sess.params;
  if (p.mode !== 'day') return esc(p.title || t('study.review'));
  if (sess.hard) return `${esc(t('home.passDay', { p: p.pass, n: p.day }))}`;
  return esc(t('common.day', { n: p.day }));
}

// ---------------- theme 1 ----------------
function renderT1(root, sess) {
  const p = sess.params;
  const seenCount = sess.rec ? sess.wordIds.filter((id) => sess.rec.seen[id]).length : 0;
  root.className = 'app';
  root.innerHTML = `<div class="study">
    <div class="st-head">
      <div class="r1">
        <button class="icon-btn" data-act="exit" aria-label="${esc(t('a11y.close'))}">${icon('close', 20, 2.4)}</button>
        <div class="bar" style="flex:1" aria-hidden="true"><i data-prog style="width:${(seenCount / sess.wordIds.length) * 100}%"></i></div>
        <span data-count style="font-size:var(--t15);font-weight:800;white-space:nowrap">1 / ${sess.wordIds.length}</span>
      </div>
      <div class="r2">
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          <span class="dlabel">${headLabel(sess)}</span>
          ${sess.hard ? `<span class="pill hard">${esc(t('common.hard'))}</span>` : ''}
          ${p.mode === 'day' && sess.segCount > 1 ? `<span class="pill" data-seg style="border:1.5px solid var(--line);background:var(--surface)">${esc(t('seg.n', { n: 1 }))}</span>` : ''}
        </div>
        <button class="toggle" data-act="reveal" aria-pressed="false">${esc(t('study.reveal'))}<span class="trk" aria-hidden="true"><i></i></span></button>
      </div>
    </div>
    <div class="reel" data-reel>${sess.slides.map((s, i) => slideT1(sess, s, i)).join('')}</div>
    <div class="reel-hint">${icon('up', 16, 2.6)}${esc(t('study.swipe'))}</div>
  </div>`;
}

function slideT1(sess, s, i) {
  if (s.type === 'end') return `<section class="slide end" data-i="${i}"><div class="scard">${endCard(sess)}</div></section>`;
  if (s.type === 'passage') return `<section class="slide pas" data-i="${i}"><div class="scard">${passageCard(sess, s)}</div></section>`;
  const id = s.id;
  const w = S.byId[id];
  const m = S.state.marks[id] || {};
  const memos = (S.state.memos[id] || []).length;
  const ex = exampleOf(id);
  const kind = s.extra ? 'again' : sess.params.mode === 'day' ? kindOf(id) : null;
  const hidden = !sess.reveal && !sess.revealed.has(id);
  const sim = simInfo(id, sess.wordIds);
  const fam = w.fam.slice(0, 2);
  let exHtml;
  if (ex) {
    const [a, b, c] = splitTarget(ex.en);
    const [ka, kb, kc] = splitTarget(ex.ko);
    exHtml = `<div class="ex"><p class="e en">${esc(a)}<b>${esc(b)}</b>${esc(c)}</p><p class="k ${hidden ? 'blur' : ''}" ${hidden ? 'aria-hidden="true"' : ''}>${esc(ka)}<b>${esc(kb)}</b>${esc(kc)}</p></div>`;
  } else {
    exHtml = '';
  }
  const src = `<p class="src">${esc(t('study.freq', { n: w.p }))}${w.src.length ? ` · ${esc(w.src[0])}` : ''}</p>`;
  const famHtml = fam.length
    ? `<p class="lab">${esc(t('study.family'))}</p>${fam
        .map((f) => `<div class="fr"><span class="fw en">${famWord(f)}</span><span class="pos">${esc(posLabel(f.pos))}</span><span class="fm ${hidden ? 'blur' : ''}" ${hidden ? 'aria-hidden="true"' : ''}>${esc(f.m)}</span></div>`)
        .join('')}`
    : '';
  const simHidden = sess.hard && hidden;
  const simHtml = sim
    ? `<div class="simbox"><span class="lab">${esc(t('study.similar'))}</span><span class="sw en ${simHidden ? 'blur' : ''}" ${simHidden ? 'aria-hidden="true" style="filter:blur(8px)"' : ''}>${esc(sim.w.w)}</span>${sim.label ? `<span class="where">${esc(sim.label)}</span>` : ''}</div>${simHidden ? `<p class="hardnote">${icon('eyeoff', 14, 2.4)}${esc(t('study.hardSim'))}</p>` : ''}`
    : '';
  const long = w.w.length > 11;
  return `<section class="slide" data-i="${i}" data-id="${esc(id)}"><div class="scard">
    <div class="tags"><span class="hole" aria-hidden="true"></span>
      ${kind ? `<span class="pill ${kind === 'new' ? 'hl' : kind === 'chk' ? 'chk' : 'new'}">${esc(t(kind === 'new' ? 'common.new' : kind === 'chk' ? 'common.chk' : 'study.again'))}</span>` : ''}
      <span class="pill line">${esc(posLabel(w.pos))}</span></div>
    <h2 class="word en ${long ? 'long' : ''}"><span class="mark" aria-hidden="true"></span><span>${esc(w.w)}</span></h2>
    <div class="pron">${w.ipa ? `<span class="ipa en">/${esc(w.ipa)}/</span>` : ''}<button class="icon-btn" data-act="say" data-id="${esc(id)}" aria-label="${esc(t('a11y.listen', { w: w.w }))}">${icon('sound', 22, 2)}</button></div>
    <button class="mbox ${hidden ? 'hidden' : ''}" data-act="peek" data-id="${esc(id)}" ${hidden ? `aria-label="${esc(t('study.reveal'))}"` : ''}>
      <span class="m" ${hidden ? 'aria-hidden="true"' : ''}>${esc(w.m)}</span>
    </button>
    ${exHtml}${ex ? '' : src}
    <div class="cbottom">
      <div class="fam">${famHtml}${simHtml}${ex ? src : ''}</div>
      <div class="rail">
        <div class="ri"><button class="like" data-act="like" data-id="${esc(id)}" aria-pressed="${m.s === 'like'}" aria-label="${esc(t('study.like'))}">${icon('like', 22, 2.1)}</button><span class="rl">${esc(t('study.like'))}</span></div>
        <div class="ri"><button class="dis" data-act="dis" data-id="${esc(id)}" aria-pressed="${m.s === 'dis'}" aria-label="${esc(t('study.dislike'))}">${icon('dislike', 22, 2.1)}</button><span class="rl">${esc(t('study.dislike'))}</span></div>
        <div class="ri"><button data-act="memo" data-id="${esc(id)}" aria-label="${esc(t('study.memoA11y', { n: memos }))}">${icon('memo', 22, 2.1)}${memos ? `<span class="badge-n" aria-hidden="true">${memos}</span>` : ''}</button><span class="rl">${esc(t('study.memo'))}</span></div>
        <div class="ri"><button data-act="sayex" data-id="${esc(id)}" aria-label="${esc(t(ex ? 'study.sayEx' : 'study.sayWord'))}">${icon('sound', 22, 2)}</button><span class="rl">${esc(t(ex ? 'study.sayEx' : 'study.sayWord'))}</span></div>
      </div>
    </div>
  </div></section>`;
}

function passageCard(sess, s) {
  const p = S.passById[s.pid];
  const plain = p.en.replace(/\[([^\]|]+)(\|[^\]]+)?\]/g, '$1');
  return `<div class="endcard" style="align-items:stretch;text-align:left">
    <span class="pill line" style="align-self:flex-start">${esc(t('study.pasTag', { n: s.seg + 1 }))}</span>
    <h2>${esc(t('study.pasTitle'))}</h2>
    <p class="en" style="color:var(--ink);font-size:var(--t17);line-height:1.6;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden">${esc(plain)}</p>
    <p>${esc(pasNote(sess, s, p))}</p>
    <button class="btn primary" data-act="passage" data-pid="${esc(s.pid)}" data-seg="${s.seg}">${icon('doc', 20, 2.2)}${esc(t('study.pasOpen'))}</button>
  </div>`;
}

function pasNote(sess, s, p) {
  const n = p.ids.filter((id) => s.ids.includes(id)).length;
  const pool = studiedUpTo(sess.params.day, s.seg);
  const m = p.ids.filter((id) => pool.has(id) && !s.ids.includes(id)).length;
  return m ? t('study.pasNote2', { n, m }) : t('study.pasNote', { n });
}

function endCard(sess) {
  const p = sess.params;
  if (p.mode !== 'day') {
    return `<div class="endcard"><h2>${esc(t('study.reviewEnd'))}</h2><p>${esc(t('study.reviewEndNote', { n: sess.wordIds.length }))}</p><button class="btn primary" data-act="exit" style="min-width:200px">${esc(t('common.done'))}</button></div>`;
  }
  const seen = sess.rec ? sess.wordIds.filter((id) => sess.rec.seen[id]).length : 0;
  const all = seen >= sess.wordIds.length;
  return `<div class="endcard">
    <h2>${esc(all ? t('study.endAll', { n: p.day }) : t('study.endSome', { k: sess.wordIds.length - seen }))}</h2>
    <p>${esc(all ? t('study.endAllNote') : t('study.endSomeNote'))}</p>
    ${all ? `<button class="btn primary" data-act="test" style="min-width:220px">${esc(t('study.toTest'))}</button>` : ''}
    <button class="btn" data-act="exit" style="min-width:220px">${esc(t('study.toHome'))}</button>
  </div>`;
}

// ---------------- theme 2 ----------------
function renderT2(root, sess) {
  root.className = 'app';
  root.innerHTML = `<div class="t2">
    <div class="reel" data-reel>${sess.slides.map((s, i) => slideT2(sess, s, i)).join('')}</div>
    <div class="tprog" aria-hidden="true"><i data-prog style="width:0%"></i></div>
    <div class="ttop"><button data-act="exit" aria-label="${esc(t('a11y.back'))}">${icon('back', 26, 2.6)}</button><span class="cnt" data-count>1 / ${sess.wordIds.length}</span><button data-act="reveal" aria-pressed="false" aria-label="${esc(t('study.reveal'))}" style="width:auto;padding:0 10px;font-size:var(--t14);font-weight:800">${esc(t('study.reveal'))}</button></div>
    ${tabbar('home')}
  </div>`;
}

function slideT2(sess, s, i) {
  const p = sess.params;
  const segLabel = p.mode === 'day' ? `${t('common.day', { n: p.day })} ${t('seg.n', { n: s.seg + 1 })}` : p.title || t('study.review');
  if (s.type === 'end' || s.type === 'passage') {
    const inner = s.type === 'end' ? endCard(sess) : passageCard(sess, s);
    return `<section class="slide" data-i="${i}"><div class="vid"><div class="vspace"></div><div class="panel" style="justify-content:center">${inner}</div></div><div class="info"></div></section>`;
  }
  const id = s.id;
  const w = S.byId[id];
  const m = S.state.marks[id] || {};
  const memos = (S.state.memos[id] || []).length;
  const ex = exampleOf(id);
  const kind = s.extra ? 'again' : p.mode === 'day' ? kindOf(id) : null;
  const hidden = !sess.reveal && !sess.revealed.has(id);
  const sim = simInfo(id, sess.wordIds);
  let exHtml = '';
  let subHtml = '';
  if (ex) {
    const [a, b, c] = splitTarget(ex.en);
    exHtml = `<p class="texbox en">${esc(a)}<b>${esc(b)}</b>${esc(c)}</p>`;
    subHtml = `<p class="tsub ${hidden ? 'hidden' : ''}"><span ${hidden ? 'aria-hidden="true"' : ''}>${esc(ex.ko.replace(/[[\]]/g, ''))}</span></p>`;
  }
  const simHtml = sim ? `<p class="tsyn">${esc(t('study.similar'))}  <span class="en ${sess.hard && hidden ? 'hidden' : ''}">${esc(sim.w.w)}</span>${sim.label ? `  ${esc(sim.label)}` : ''}</p>` : '';
  const long = w.w.length > 10;
  const tags = [`#${posLabel(w.pos)}`];
  if (kind) tags.push(`#${t(kind === 'new' ? 'common.new' : kind === 'chk' ? 'common.chk' : 'study.again').replace(/\s/g, '')}`);
  tags.push(`#${t('study.freqTag', { n: w.p })}`);
  const segPas = sess.slides.find((x) => x.type === 'passage' && x.seg === s.seg);
  return `<section class="slide" data-i="${i}" data-id="${esc(id)}">
    <div class="vid"><div class="vspace"></div>
      <div class="panel">
        <div>
          <h2 class="tw cap en ${long ? 'long' : ''}" style="font-family:'BHS','NSR',sans-serif">${esc(w.w)}</h2>
          ${w.ipa ? `<p class="tipa en">/${esc(w.ipa)}/</p>` : ''}
          ${kind ? `<p class="tkind ol">${esc(t(kind === 'new' ? 'common.new' : kind === 'chk' ? 'common.chk' : 'study.again'))}</p>` : ''}
          ${exHtml}
        </div>
        <div>
          <button class="tmean ${hidden ? 'hidden' : ''}" data-act="peek" data-id="${esc(id)}" ${hidden ? `aria-label="${esc(t('study.reveal'))}"` : ''}><span class="ol" ${hidden ? 'aria-hidden="true"' : ''}>${esc(w.m)}</span></button>
          ${subHtml}${simHtml}
        </div>
      </div>
    </div>
    <div class="info">
      <div style="display:flex;align-items:center;gap:10px"><span class="avatar">D${p.mode === 'day' ? p.day : ''}</span><span style="font-size:var(--t15);font-weight:800;white-space:nowrap">${esc(segLabel)}</span>${sess.hard ? `<span class="pill hard">${esc(t('common.hard'))}</span>` : ''}</div>
      <p class="tags2">${esc(tags.join(' '))}</p>
      ${segPas ? `<button class="paslink" data-act="passage" data-pid="${esc(segPas.pid)}" data-seg="${s.seg}">${icon('play', 12, 0)}${esc(t('study.pasLink', { n: s.seg + 1 }))}</button>` : ''}
    </div>
    <div class="trail">
      <div class="ri"><button class="like" data-act="like" data-id="${esc(id)}" aria-pressed="${m.s === 'like'}" aria-label="${esc(t('study.like'))}">${icon('like', 26, 2)}</button><span class="rl">${esc(t('study.like'))}</span></div>
      <div class="ri"><button class="dis" data-act="dis" data-id="${esc(id)}" aria-pressed="${m.s === 'dis'}" aria-label="${esc(t('study.dislike'))}">${icon('dislike', 26, 2)}</button><span class="rl">${esc(t('study.dislike'))}</span></div>
      <div class="ri"><button data-act="memo" data-id="${esc(id)}" aria-label="${esc(t('study.memoA11y', { n: memos }))}">${icon('memo', 26, 2)}</button><span class="rl">${esc(memos ? t('study.memoN', { n: memos }) : t('study.memo'))}</span></div>
      <div class="ri"><button data-act="say" data-id="${esc(id)}" aria-label="${esc(t('study.sayWord'))}">${icon('sound', 26, 2)}</button><span class="rl">${esc(t('study.listen'))}</span></div>
      <div class="ri"><button data-act="family" data-id="${esc(id)}" aria-label="${esc(t('study.familyA11y'))}">${icon('family', 26, 2)}</button><span class="rl">${esc(t('study.familyShort'))}</span></div>
    </div>
  </section>`;
}

// ---------------- behaviour ----------------
function setupReel(root, sess) {
  const reel = $('[data-reel]', root);
  const slides = $$('.slide', reel);
  const wordTotal = sess.wordIds.length;
  const order = sess.wordIds;
  const update = (i) => {
    sess.active = i;
    const s = sess.slides[i];
    if (s.type === 'word') {
      const k = order.indexOf(s.id) + 1;
      const c = $('[data-count]', root);
      if (c && k > 0) c.textContent = `${k} / ${wordTotal}`;
      if (sess.rec && !s.extra) {
        if (!sess.rec.seen[s.id]) {
          if (Object.keys(sess.rec.seen).length === 0 && sess.params.pass === 1) freezeDay(sess.params.day);
          sess.rec.seen[s.id] = 1;
          touchActivity(1);
        }
        sess.rec.pos = i;
        save();
      }
      if (S.state.settings.autoSpeak) speak(S.byId[s.id].w);
    }
    const segEl = $('[data-seg]', root);
    if (segEl) segEl.textContent = t('seg.n', { n: s.seg + 1 });
    const prog = $('[data-prog]', root);
    if (prog) {
      if (S.state.settings.theme === 2) prog.style.width = `${((i + 1) / sess.slides.length) * 100}%`;
      else if (sess.rec) prog.style.width = `${(order.filter((id) => sess.rec.seen[id]).length / wordTotal) * 100}%`;
      else prog.style.width = `${((i + 1) / sess.slides.length) * 100}%`;
    }
    if (s.type === 'end') refreshSlide(root, sess, i);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) if (en.isIntersecting) update(Number(en.target.dataset.i));
    },
    { root: reel, threshold: 0.6 },
  );
  slides.forEach((el) => io.observe(el));
  const startAt = sess.rec && sess.rec.pos ? Math.min(sess.rec.pos, slides.length - 1) : 0;
  if (startAt) requestAnimationFrame(() => reel.scrollTo({ top: slides[startAt].offsetTop, behavior: 'instant' }));
  S.session.cleanup = () => {
    io.disconnect();
    stopSpeaking();
  };

  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    const id = b.dataset.id;
    if (a === 'exit') {
      save(true);
      if (sess.params.mode === 'day') return go('home');
      return history.length > 1 ? history.back() : go('home');
    }
    if (a === 'reveal') {
      sess.reveal = !sess.reveal;
      $$('[data-act="reveal"]', root).forEach((x) => x.setAttribute('aria-pressed', String(sess.reveal)));
      return refreshAll(root, sess);
    }
    if (a === 'peek') {
      if (sess.revealed.has(id) && !sess.reveal) sess.revealed.delete(id);
      else sess.revealed.add(id);
      return refreshSlide(root, sess, Number(b.closest('.slide').dataset.i));
    }
    if (a === 'say') return speak(S.byId[id].w);
    if (a === 'sayex') {
      const ex = exampleOf(id);
      return speak(ex ? ex.en : S.byId[id].w);
    }
    if (a === 'like' || a === 'dis') return toggleMark(root, sess, id, a, b);
    if (a === 'memo') return openMemo(id, () => refreshSlide(root, sess, Number(b.closest('.slide').dataset.i)));
    if (a === 'family') return openFamily(id);
    if (a === 'passage') {
      const key = sess.params.mode === 'day' ? `${sess.params.pass}:${sess.params.day}` : 'review';
      S.state.seenPassages[b.dataset.pid] = { at: Date.now(), key, day: sess.params.day || 0, seg: Number(b.dataset.seg) + 1 };
      save();
      return openPassageReader(b.dataset.pid, { day: sess.params.day, seg: Number(b.dataset.seg) + 1, ids: sess.wordIds });
    }
    if (a === 'test') return go('test', { kind: 'day', day: sess.params.day, pass: sess.params.pass });
  };
}

function refreshSlide(root, sess, i) {
  const el = $(`.slide[data-i="${i}"]`, root);
  if (!el) return;
  const s = sess.slides[i];
  const html = S.state.settings.theme === 2 ? slideT2(sess, s, i) : slideT1(sess, s, i);
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  el.innerHTML = tmp.firstElementChild.innerHTML;
}

function refreshAll(root, sess) {
  sess.slides.forEach((s, i) => {
    if (s.type === 'word') refreshSlide(root, sess, i);
  });
}

function toggleMark(root, sess, id, a, btn) {
  const m = mark(id);
  const want = a === 'like' ? 'like' : 'dis';
  const prev = m.s;
  if (m.s === want) m.s = null;
  else {
    m.s = want;
    if (want === 'dis') m.dis = (m.dis || 0) + 1;
  }
  save();
  refreshSlide(root, sess, Number(btn.closest('.slide').dataset.i));
  if (m.s) {
    toast(t(want === 'like' ? 'study.likedToast' : 'study.dislikedToast'), {
      label: t('common.undo'),
      run: () => {
        m.s = prev;
        if (want === 'dis' && m.dis) m.dis--;
        save();
        refreshSlide(root, sess, Number(btn.closest('.slide').dataset.i));
      },
    });
  }
}

// ---------------- sheets ----------------
export function openMemo(id, onChange) {
  const w = S.byId[id];
  const draw = (sheet) => {
    const list = S.state.memos[id] || [];
    sheet.querySelector('.sh-body').innerHTML = list.length
      ? `<ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px">${list
          .map(
            (m, k) => `<li style="border-radius:18px;background:var(--surface2);padding:6px 6px 12px 14px">
            <div style="display:flex;align-items:center"><span style="font-size:var(--t12);font-weight:800;color:var(--muted)">${esc(new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' }).format(new Date(m.at)))}</span>
            <button class="icon-btn plain" data-del="${k}" aria-label="${esc(t('memo.delete'))}" style="margin-left:auto;color:var(--muted)">${icon('trash', 20, 2)}</button></div>
            <p style="margin:-6px 8px 0 0;font-size:var(--t15);line-height:1.5;white-space:pre-wrap">${esc(m.text)}</p></li>`,
          )
          .join('')}</ul>`
      : `<p class="note" style="text-align:center;margin:18px 0">${esc(t('memo.empty'))}</p>`;
    const h = sheet.querySelector('[data-memo-count]');
    if (h) h.textContent = String(list.length);
  };
  const sheet = openSheet(
    `<div class="sh-head"><h1><span class="en" style="font-size:var(--t22);font-weight:600">${esc(w.w)}</span> ${esc(t('memo.title'))}</h1><span class="pill" data-memo-count>0</span>
      <button class="icon-btn" data-close aria-label="${esc(t('a11y.close'))}" style="margin-left:auto">${icon('close', 20, 2.4)}</button></div>
     <div class="sh-body" style="min-height:80px"></div>
     <form data-form style="margin-top:12px;display:flex;align-items:center;gap:8px">
       <label class="sr" for="memo-in">${esc(t('memo.input'))}</label>
       <input id="memo-in" type="text" autocomplete="off" placeholder="${esc(t('memo.placeholder'))}" style="flex:1;min-width:0;min-height:52px;border-radius:18px;border:2px solid var(--accent);border-bottom-width:4px;background:var(--surface);color:var(--ink);padding:0 16px;font-size:var(--t15)">
       <button class="icon-btn" type="submit" aria-label="${esc(t('memo.save'))}" style="width:52px;height:52px;background:var(--accent);color:var(--accentInk);border:0">${icon('send', 22, 2.2)}</button>
     </form>`,
    { label: t('memo.sheetLabel', { w: w.w }), onMount: draw },
  );
  sheet.querySelector('[data-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = sheet.querySelector('#memo-in');
    const text = inp.value.trim();
    if (!text) return;
    if (!S.state.memos[id]) S.state.memos[id] = [];
    S.state.memos[id].push({ at: Date.now(), text });
    save();
    inp.value = '';
    draw(sheet);
    if (onChange) onChange();
  });
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    S.state.memos[id].splice(Number(b.dataset.del), 1);
    if (!S.state.memos[id].length) delete S.state.memos[id];
    save();
    draw(sheet);
    if (onChange) onChange();
  });
}

export function openFamily(id) {
  const w = S.byId[id];
  const rows = [{ w: w.w, pre: '', stem: w.w, suf: '', pos: w.pos, m: w.m, base: true }].concat(w.fam);
  openSheet(
    `<div class="sh-head"><h1>${esc(t('study.family'))}</h1><span class="pill">${rows.length}</span>
      <button class="icon-btn" data-close aria-label="${esc(t('a11y.close'))}" style="margin-left:auto">${icon('close', 20, 2.4)}</button></div>
     <div class="sh-body"><ul style="list-style:none;margin:0;padding:0">${rows
       .map(
         (f) => `<li style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line2)">
         <div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="en" style="font-size:var(--t19);font-weight:600">${f.base ? esc(f.w) : famWord(f)}</span>${f.base ? `<span class="pill hl" style="font-size:var(--t12)">${esc(t('study.baseForm'))}</span>` : ''}</div>
         <p style="margin:2px 0 0;font-size:var(--t14);line-height:1.4"><b style="color:var(--muted)">${esc(posLabel(f.pos))}</b>  ${esc(f.m)}</p></div>
         <button class="icon-btn" data-sayw="${esc(f.w)}" aria-label="${esc(t('a11y.listen', { w: f.w }))}">${icon('sound', 20, 2)}</button></li>`,
       )
       .join('')}</ul>${w.fam.length ? '' : `<p class="note">${esc(t('study.noFamily'))}</p>`}</div>`,
    {
      label: t('study.family'),
      onMount: (sheet) =>
        sheet.addEventListener('click', (e) => {
          const b = e.target.closest('[data-sayw]');
          if (b) speak(b.dataset.sayw);
        }),
    },
  );
}

export { closeSheet };
