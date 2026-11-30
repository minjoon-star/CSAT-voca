import { t } from '../i18n.js';
import { icon, esc } from '../ui.js';

const TABS = [
  ['home', 'home', 'tab.home'],
  ['words', 'book', 'tab.words'],
  ['passages', 'doc', 'tab.passages'],
  ['records', 'chart', 'tab.records'],
];

export function tabbar(active) {
  return `<nav class="tabbar" aria-label="${esc(t('tab.label'))}">${TABS.map(
    ([route, ic, key]) =>
      `<a href="#/${route}" ${route === active ? 'aria-current="page"' : ''}><span class="ti">${icon(ic, 22, route === 'records' ? 2.4 : 2.2)}</span>${esc(t(key))}</a>`,
  ).join('')}</nav>`;
}

export function topbar(title, opts) {
  const o = opts || {};
  const btn = o.back
    ? `<button class="icon-btn" data-act="${o.backAct || 'back'}" aria-label="${esc(t('a11y.back'))}">${icon('back', 22, 2.6)}</button>`
    : o.close
      ? `<button class="icon-btn" data-act="${o.closeAct || 'close'}" aria-label="${esc(t('a11y.close'))}">${icon('close', 20, 2.4)}</button>`
      : '';
  return `<div class="topbar">${btn}<h1>${esc(title)}</h1>${o.side ? `<span class="side">${o.side}</span>` : ''}</div>`;
}
