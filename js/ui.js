// Small DOM and markup helpers shared by the views.
import { t } from './i18n.js';

export function esc(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const $ = (sel, root) => (root || document).querySelector(sel);
export const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

const THUMB = '<rect x="3" y="10" width="4" height="10" rx="1.4"></rect><path d="M7 11l3.8-6.4c.6-1 2.4-.8 2.5.5L13 9.5h5.4c1.5 0 2.6 1.4 2.2 2.8l-1.6 5.9c-.3 1.1-1.2 1.8-2.3 1.8H7"></path>';

const ICONS = {
  close: '<path d="M6 6l12 12M18 6L6 18"></path>',
  back: '<path d="M15 5l-7 7 7 7"></path>',
  more: '<circle cx="5" cy="12" r="1.6"></circle><circle cx="12" cy="12" r="1.6"></circle><circle cx="19" cy="12" r="1.6"></circle>',
  like: THUMB,
  dislike: `<g transform="rotate(180 12 12)">${THUMB}</g>`,
  likeFill: THUMB,
  memo: '<path d="M5 4.5h14a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-8.5L6 21v-3.5H5A2.5 2.5 0 0 1 2.5 15V7A2.5 2.5 0 0 1 5 4.5z"></path><path d="M7.5 9.5h9M7.5 13h6"></path>',
  sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"></path><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.6 7.6 0 0 1 0 10.8"></path>',
  family: '<rect x="8.5" y="2.5" width="7" height="6" rx="2"></rect><rect x="2.5" y="15.5" width="7" height="6" rx="2"></rect><rect x="14.5" y="15.5" width="7" height="6" rx="2"></rect><path d="M12 8.5V12M6 15.5V12h12v3.5"></path>',
  gear: '<circle cx="12" cy="12" r="3"></circle><path d="M12 2.8v2.4M12 18.8v2.4M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"></path>',
  home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"></path>',
  book: '<rect x="4" y="7" width="13" height="13" rx="3"></rect><path d="M8 3.5h9.5a3 3 0 0 1 3 3V16"></path>',
  doc: '<rect x="5" y="3.5" width="14" height="17" rx="3"></rect><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"></path>',
  chart: '<path d="M6 19v-7M12 19V6M18 19v-4"></path>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"></rect><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"></path>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="3"></rect><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2"></path>',
  repeat: '<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9M19.5 4.5V9H15M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15M4.5 19.5V15H9"></path>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"></path>',
  up: '<path d="M6 15l6-6 6 6"></path>',
  down: '<path d="M6 9l6 6 6-6"></path>',
  right: '<path d="M9 5l7 7-7 7"></path>',
  minus: '<path d="M6 12h12"></path>',
  plus: '<path d="M12 6v12M6 12h12"></path>',
  skip: '<path d="M6 6.5l7.5 5.5L6 17.5z"></path><path d="M17.5 6v12"></path>',
  info: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5.5M12 7.6v.4"></path>',
  search: '<circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.5 4.5"></path>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.2 9.5 7-.4 1.1-1.2 2.5-2.4 3.8M6.4 6.4C4.4 7.7 3 9.8 2.5 12c1 2.8 4.5 7 9.5 7 1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"></path>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"></path>',
  play: '<path d="M7 4.5v15l12-7.5z"></path>',
  shuffle: '<path d="M3 6h4l10 12h4M18 15l3 3-3 3M3 18h4l3-3.6M14 9.6 17 6h4M18 3l3 3-3 3"></path>',
  share: '<path d="M12 3.5v11M7.5 8L12 3.5 16.5 8"></path><path d="M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"></path>',
  send: '<path d="M4 12l16-7-6.5 16-2.5-6.5z"></path>',
};

export function icon(name, size, sw, extra) {
  const s = size || 22;
  const fillNames = { play: 1, more: 1 };
  const fill = fillNames[name] ? 'currentColor' : 'none';
  return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${sw || 2.1}" stroke-linecap="round" stroke-linejoin="round"${extra || ''}>${ICONS[name] || ''}</svg>`;
}

// ---------- red pencil marks ----------
export function pencilDefs() {
  return '<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs><filter id="pencil" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="warp"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G" result="wobble"></feDisplacementMap><feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="9" result="grain"></feTurbulence><feColorMatrix in="grain" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 0 0 0 2.2" result="mask"></feColorMatrix><feComposite in="wobble" in2="mask" operator="in"></feComposite></filter></defs></svg>';
}

const RING = 'M140 10C200 12 228 38 223 68C218 100 170 122 112 120C55 118 9 97 12 62C15 30 56 10 120 9C139 8.7 157 10 172 15';
export function ring(w, h) {
  return `<svg aria-hidden="true" width="${w}" height="${h}" viewBox="0 0 234 132" fill="none" stroke="var(--pencil)" stroke-width="4.6" stroke-linecap="round"><path filter="url(#pencil)" d="${RING}"></path></svg>`;
}

const LETTERS = {
  A: 'M16 108C26 78 36 46 49 14C61 46 72 78 84 108M30 76C44 73 56 73 70 75',
  B: 'M26 14C25 46 25 78 24 108M26 16C58 8 78 22 72 42C67 56 48 60 27 59M27 59C64 54 86 68 80 90C74 108 50 112 24 106',
  C: 'M82 28C72 12 52 8 38 15C20 24 14 46 16 66C18 90 34 107 56 106C68 105 78 99 85 89',
  F: 'M28 14C27 46 27 78 26 108M28 15C46 12 64 12 82 14M28 60C42 58 54 58 68 59',
  P: 'M28 14C27 46 27 78 26 108M28 16C62 8 86 26 79 47C73 64 51 67 29 63',
};
const PLUS = 'M107 12C107.6 22 107.4 31 106.8 40M94 26.4C102 25.6 111 25.4 120 26';

export function gradeMark(grade, label) {
  const base = grade.charAt(0);
  const plus = grade.length > 1;
  const vb = plus ? 124 : 100;
  const w = plus ? 104 : 84;
  const left = plus ? 282 : 290;
  const d = LETTERS[base] + (plus ? PLUS : '');
  return `<svg class="letter" role="img" aria-label="${esc(label)}" width="${w}" height="100" viewBox="0 0 ${vb} 120" fill="none" stroke="var(--pencil)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" style="left:calc(50% + ${left - 195}px)"><path filter="url(#pencil)" d="${d}"></path></svg>`;
}

export function choiceCircle() {
  return '<svg class="circ" aria-hidden="true" width="50" height="50" viewBox="0 0 48 48" fill="none" stroke="var(--red)" stroke-width="3" stroke-linecap="round"><path d="M27 4C39 5 45 14 44 25C43 36 34 44 23 43C12 42 4 34 5 23C6 13 13 6 22 5C26 4.6 30 5 33 6.5"></path></svg>';
}
export function choiceSlash() {
  return '<svg class="slash" aria-hidden="true" width="42" height="42" viewBox="0 0 42 42" fill="none" stroke="var(--red)" stroke-width="3" stroke-linecap="round"><path d="M34 6C26 16 18 26 8 36"></path></svg>';
}

// ---------- layer: sheets, overlays, toast ----------
let sheetCleanup = null;
export function openSheet(html, opts) {
  closeSheet();
  const layer = document.getElementById('layer');
  const o = opts || {};
  layer.innerHTML = `<div class="scrim" data-close></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(o.label || '')}" ${o.style ? `style="${o.style}"` : ''}><span class="grip" aria-hidden="true"></span>${html}</section>`;
  const sheet = layer.querySelector('.sheet');
  const onClick = (e) => {
    if (e.target.closest('[data-close]')) closeSheet();
  };
  layer.addEventListener('click', onClick);
  sheetCleanup = () => layer.removeEventListener('click', onClick);
  if (o.onMount) o.onMount(sheet);
  const f = sheet.querySelector('[autofocus]');
  if (f) setTimeout(() => f.focus(), 50);
  return sheet;
}
export function closeSheet() {
  const layer = document.getElementById('layer');
  if (sheetCleanup) sheetCleanup();
  sheetCleanup = null;
  if (layer) layer.innerHTML = '';
}

let toastTimer = null;
export function toast(msg, action) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  el.classList.toggle('has-btn', !!action);
  el.classList.add('on');
  if (action) {
    el.querySelector('button').onclick = () => {
      el.classList.remove('on');
      action.run();
    };
  }
  toastTimer = setTimeout(() => el.classList.remove('on'), action ? 4200 : 2200);
}

export function posLabel(pos) {
  return t('pos.' + pos);
}

export function famWord(f) {
  return `${esc(f.pre ? '' : '')}${f.pre ? `<u>${esc(f.pre)}</u>` : ''}${esc(f.stem)}${f.suf ? `<u>${esc(f.suf)}</u>` : ''}`;
}

export function num(n) {
  return Number(n).toLocaleString('ko-KR');
}
