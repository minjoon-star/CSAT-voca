import { S, save, exportJSON, replaceState, resetAll } from '../store.js';
import { t } from '../i18n.js';
import { esc, icon, openSheet, closeSheet, toast } from '../ui.js';
import { ladder } from '../plan.js';
import { go, applyTheme, rerender } from '../main.js';
import { topbar } from './chrome.js';
import { openDefaultSheet } from './home.js';

const HL = [
  ['#FFE45A', 'set.hlYellow'],
  ['#A8E6B8', 'set.hlGreen'],
  ['#FFC4D8', 'set.hlPink'],
];

function previewT1() {
  return `<span class="pv" style="background:#F3F5FA;background-image:linear-gradient(#E3E8F1 1px,transparent 1px),linear-gradient(90deg,#E3E8F1 1px,transparent 1px);background-size:11px 11px;display:block">
    <span style="position:absolute;left:10px;right:10px;top:12px;bottom:10px;border-radius:12px;background:#FFFFFF;border:1.5px solid #D6DCE8;border-bottom-width:3px"></span>
    <span style="position:absolute;left:20px;top:24px;width:54px;height:9px;border-radius:6px;background:#FFE45A"></span>
    <span style="position:absolute;left:20px;top:22px;font-family:Fraunces,serif;font-size:15px;font-weight:600;color:#1B2440">voca</span>
    <span style="position:absolute;left:20px;top:46px;width:64%;height:16px;border-radius:6px;border:1.5px dashed #C3CBDB"></span>
    <span style="position:absolute;left:20px;top:70px;width:52%;height:5px;border-radius:3px;background:#D6DCE8"></span>
    <span style="position:absolute;right:16px;bottom:18px;display:flex;flex-direction:column;gap:4px">${'<span style="width:12px;height:12px;border-radius:50%;border:1.5px solid #1B2440"></span>'.repeat(3)}</span></span>`;
}
function previewT2() {
  return `<span class="pv" style="background:#0F0F0F;display:block">
    <span style="position:absolute;left:0;right:0;top:16px;height:70px;background:#1F4033"></span>
    <span style="position:absolute;left:0;right:0;top:24px;text-align:center;font-family:BHS,sans-serif;font-size:16px;color:#FFFFFF">voca</span>
    <span style="position:absolute;left:18px;right:18px;top:46px;height:14px;border-radius:7px;background:#FFFFFF"></span>
    <span style="position:absolute;left:10px;top:68px;width:50px;height:8px;border-radius:4px;background:#FFD60A;filter:blur(2px)"></span>
    <span style="position:absolute;right:8px;top:50px;display:flex;flex-direction:column;gap:4px">${'<span style="width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.5)"></span>'.repeat(3)}</span>
    <span style="position:absolute;left:0;right:0;bottom:14px;height:2px;background:rgba(255,255,255,.3)"><span style="display:block;width:40%;height:100%;background:#FFFFFF"></span></span></span>`;
}

export function render(root) {
  const s = S.state.settings;
  const plan = S.state.plan;
  root.innerHTML = `<div class="screen">
    ${topbar(t('set.title'), { back: true })}
    <div class="scroll">
      <h2 class="set-h">${esc(t('set.design'))}</h2>
      <section class="set-card" aria-label="${esc(t('set.theme'))}">
        <div class="lrow col" style="border-bottom:0"><div style="display:flex;align-items:baseline;justify-content:space-between"><span>${esc(t('set.theme'))}</span><span class="v" style="font-size:var(--t12)">${esc(t('set.themeNote'))}</span></div>
        <div class="themes" role="group" aria-label="${esc(t('set.theme'))}">
          <button class="theme-pick" data-theme="1" aria-pressed="${s.theme !== 2}">${previewT1()}<span class="nm">${esc(t('set.theme1'))}<span>${esc(t('set.theme1Sub'))}</span></span></button>
          <button class="theme-pick" data-theme="2" aria-pressed="${s.theme === 2}">${previewT2()}<span class="nm">${esc(t('set.theme2'))}<span>${esc(t('set.theme2Sub'))}</span></span></button>
        </div></div>
      </section>
      <section class="set-card mt8">
        ${s.theme !== 2 ? `<div class="lrow"><span>${esc(t('set.hl'))}</span><div class="seg-group" role="group" aria-label="${esc(t('set.hl'))}" style="margin-left:auto">${HL.map(([c, k]) => `<button class="swatch" data-hl="${c}" aria-label="${esc(t(k))}" aria-pressed="${s.hl === c}" style="background:${c}">${s.hl === c ? icon('check', 18, 3) : ''}</button>`).join('')}</div></div>
        <div class="lrow col"><span>${esc(t('set.night'))}</span><div class="seg-group" role="group" aria-label="${esc(t('set.night'))}">${['off', 'on', 'auto'].map((v) => `<button class="seg" data-night="${v}" aria-pressed="${s.night === v}">${esc(t('set.night.' + v))}</button>`).join('')}</div></div>` : ''}
        <div class="lrow col"><span>${esc(t('set.font'))}</span><div class="seg-group" role="group" aria-label="${esc(t('set.font'))}">${['md', 'lg'].map((v) => `<button class="seg" data-font="${v}" aria-pressed="${s.font === v}">${esc(t('set.font.' + v))}</button>`).join('')}</div></div>
      </section>

      <h2 class="set-h">${esc(t('set.study'))}</h2>
      <section class="set-card">
        ${plan ? `<button class="lrow" data-act="daysize"><span>${esc(t('set.daySize'))}</span><span class="v">${esc(t('common.words', { n: plan.defSize }))}</span>${icon('right', 18, 2.4)}</button>` : ''}
        <div class="lrow"><span>${esc(t('set.ratio'))}</span><span class="v">7 : 3</span></div>
        <button class="lrow" data-act="grades"><span>${esc(t('set.grades'))}</span><span class="v">${esc(t('set.gradesValue'))}</span>${icon('right', 18, 2.4)}</button>
        <div class="lrow"><span>${esc(t('set.autoSpeak'))}</span><button class="switch" role="switch" data-act="speak" aria-checked="${!!s.autoSpeak}" aria-label="${esc(t('set.autoSpeak'))}" style="margin-left:auto"><i></i></button></div>
      </section>

      <h2 class="set-h">${esc(t('set.data'))}</h2>
      <section class="set-card">
        <button class="lrow" data-act="export"><span>${esc(t('set.export'))}</span>${icon('share', 18, 2.2, ' style="margin-left:auto"')}</button>
        <label class="lrow" style="cursor:pointer"><span>${esc(t('set.import'))}</span><input type="file" accept="application/json,.json" data-import class="sr">${icon('down', 18, 2.4, ' style="margin-left:auto"')}</label>
        <button class="lrow" data-act="relevel"><span>${esc(t('set.relevel'))}</span>${icon('right', 18, 2.4, ' style="margin-left:auto"')}</button>
        <button class="lrow" data-act="reset" style="color:var(--redInk)"><span>${esc(t('set.reset'))}</span></button>
      </section>
      <p class="note m16" style="margin:10px 20px 0">${esc(t('set.backupNote'))}</p>

      <h2 class="set-h">${esc(t('set.about'))}</h2>
      <section class="set-card"><div class="lrow col" style="border-bottom:0"><p style="margin:0;font-size:var(--t14);font-weight:400;line-height:1.6">${esc(t('set.aboutBody', { n: S.words.length, e: Object.keys(S.examples).length }))}</p></div></section>
      <section class="set-card mt8"><div class="lrow col" style="border-bottom:0"><span>${esc(t('set.install'))}</span><p style="margin:0;font-size:var(--t14);font-weight:400;line-height:1.6;color:var(--muted)">${esc(t('set.installBody'))}</p></div></section>
    </div>
  </div>`;
  const reload = () => {
    applyTheme();
    render(root);
  };
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'back') return go(plan ? 'home' : 'level');
    if (b.dataset.theme) {
      s.theme = Number(b.dataset.theme);
      save();
      return reload();
    }
    if (b.dataset.hl) {
      s.hl = b.dataset.hl;
      save();
      return reload();
    }
    if (b.dataset.night) {
      s.night = b.dataset.night;
      save();
      return reload();
    }
    if (b.dataset.font) {
      s.font = b.dataset.font;
      save();
      return reload();
    }
    const a = b.dataset.act;
    if (a === 'speak') {
      s.autoSpeak = !s.autoSpeak;
      save();
      return render(root);
    }
    if (a === 'daysize') return openDefaultSheet(() => render(root));
    if (a === 'grades') return gradesSheet();
    if (a === 'export') return doExport();
    if (a === 'relevel') return confirmSheet(t('set.relevelTitle'), t('set.relevelBody'), t('set.relevelYes'), () => {
      S.session.level = null;
      go('level');
    });
    if (a === 'reset') return confirmSheet(t('set.resetTitle'), t('set.resetBody'), t('set.resetYes'), () => {
      resetAll();
      applyTheme();
      go('level');
    });
  };
  root.onchange = (e) => {
    if (e.target.matches('[data-import]')) doImport(e.target.files && e.target.files[0]);
  };
}

function gradesSheet() {
  const row = (lad) => `<ol class="ladder" style="margin:8px 0 0;grid-template-columns:repeat(5,minmax(0,1fr))">${lad.map(([g, r]) => `<li><b>${esc(g)}</b><span>${esc(r)}</span></li>`).join('')}</ol>`;
  openSheet(
    `<div class="sh-head"><h1>${esc(t('set.grades'))}</h1><button class="icon-btn" data-close aria-label="${esc(t('a11y.close'))}" style="margin-left:auto">${icon('close', 20, 2.4)}</button></div>
    <div class="sh-body">
      <p style="margin:0;font-weight:800">${esc(t('set.gradesNormal'))}</p>${row(ladder(30, false))}
      <p class="note">${esc(t('set.gradesNormalNote'))}</p>
      <p style="margin:16px 0 0;font-weight:800">${esc(t('set.gradesHard'))}</p>${row(ladder(30, true))}
      <p class="note">${esc(t('set.gradesHardNote'))}</p>
      <p style="margin:16px 0 0;font-weight:800">${esc(t('set.gradesGpa'))}</p>
      <p class="note">${esc(t('set.gradesGpaNote'))}</p>
    </div>`,
    { label: t('set.grades') },
  );
}

function confirmSheet(title, body, yes, run) {
  const sheet = openSheet(
    `<div class="sh-head"><h1>${esc(title)}</h1></div><div class="sh-body"><p class="note" style="margin-top:0;font-size:var(--t15)">${esc(body)}</p>
    <div class="btn-row mt14"><button class="btn soft" data-close>${esc(t('common.cancel'))}</button><button class="btn primary grow" data-yes>${esc(yes)}</button></div></div>`,
    { label: title },
  );
  sheet.querySelector('[data-yes]').onclick = () => {
    closeSheet();
    run();
  };
}

async function doExport() {
  const data = exportJSON();
  const name = `svocab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  try {
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(t('set.exported'));
}

function doImport(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(String(reader.result));
      if (!obj || obj.app !== 'svocab' || !obj.state) throw new Error('bad');
      confirmSheet(t('set.importTitle'), t('set.importBody'), t('set.importYes'), () => {
        replaceState(obj.state);
        applyTheme();
        toast(t('set.imported'));
        rerender();
      });
    } catch (e) {
      toast(t('set.importBad'));
    }
  };
  reader.readAsText(file);
}
