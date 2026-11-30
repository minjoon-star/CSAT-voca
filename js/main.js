import { S, load, save, persistStorage } from './store.js';
import { setStrings, t } from './i18n.js';
import { closeSheet } from './ui.js';
import { stopSpeaking } from './tts.js';
import * as level from './views/level.js';
import * as home from './views/home.js';
import * as study from './views/study.js';
import * as test from './views/test.js';
import * as summary from './views/summary.js';
import * as words from './views/words.js';
import * as records from './views/records.js';
import * as passages from './views/passages.js';
import * as settings from './views/settings.js';

const ROUTES = {
  home: home.render,
  level: level.render,
  levelResult: level.renderResult,
  study: study.render,
  test: test.render,
  result: test.renderResult,
  weekIntro: summary.renderWeekIntro,
  weekSummary: summary.renderWeekSummary,
  monthSummary: summary.renderMonthSummary,
  monthTestIntro: summary.renderMonthTestIntro,
  words: words.render,
  records: records.render,
  passages: passages.render,
  settings: settings.render,
};
const NEEDS_SESSION = { study: 1, test: 1, result: 1, weekSummary: 1, weekIntro: 1, monthSummary: 1, monthTestIntro: 1 };

export function go(name, params) {
  S.session.params = params || {};
  S.session.route = name;
  const h = '#/' + name;
  if (location.hash === h) renderRoute();
  else location.hash = h;
}

function currentRoute() {
  const m = /^#\/([A-Za-z]+)/.exec(location.hash || '');
  return m && ROUTES[m[1]] ? m[1] : null;
}

function renderRoute() {
  const app = document.getElementById('app');
  let name = currentRoute();
  if (!S.state.plan && name !== 'level' && name !== 'levelResult' && name !== 'settings') name = 'level';
  if (!name) name = S.state.plan ? 'home' : 'level';
  if (NEEDS_SESSION[name] && S.session.route !== name) name = 'home';
  S.session.route = name;
  closeSheet();
  const ov = document.getElementById('overlay');
  if (ov) {
    ov.onclick = null;
    ov.innerHTML = '';
  }
  stopSpeaking();
  if (S.session.cleanup) {
    try {
      S.session.cleanup();
    } catch (e) {
      /* ignore */
    }
    S.session.cleanup = null;
  }
  app.onclick = null;
  app.oninput = null;
  app.onchange = null;
  app.onkeydown = null;
  app.className = 'app';
  ROUTES[name](app, S.session.params || {});
  app.scrollTop = 0;
}

export function applyTheme() {
  const s = S.state.settings;
  const root = document.documentElement;
  let theme = 't1';
  if (s.theme === 2) theme = 't2';
  else if (s.night === 'on' || (s.night === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) theme = 't1n';
  root.dataset.theme = theme;
  root.dataset.font = s.font === 'lg' ? 'lg' : 'md';
  if (theme === 't1') root.style.setProperty('--hl', s.hl || '#FFE45A');
  else root.style.removeProperty('--hl');
  const color = theme === 't1' ? '#F3F5FA' : theme === 't1n' ? '#070A12' : '#0F0F0F';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
  const bar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (bar) bar.setAttribute('content', theme === 't1' ? 'default' : 'black');
}

export function rerender() {
  renderRoute();
}

async function loadJSON(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error('load failed: ' + path);
  return r.json();
}

async function boot() {
  const app = document.getElementById('app');
  load();
  applyTheme();
  try {
    const [strings, wordList, examples, passageList] = await Promise.all([
      loadJSON('data/ui.ko.json'),
      loadJSON('data/words.json'),
      loadJSON('data/examples.json').catch(() => ({})),
      loadJSON('data/passages.json').catch(() => []),
    ]);
    setStrings(strings);
    S.words = wordList;
    S.byId = {};
    for (const w of wordList) S.byId[w.id] = w;
    S.examples = examples;
    S.passages = passageList;
    S.passById = {};
    for (const p of passageList) S.passById[p.id] = p;
  } catch (e) {
    app.innerHTML = `<div class="boot">${String(e && e.message ? e.message : e)}</div>`;
    return;
  }
  document.title = t('app.name');
  window.addEventListener('hashchange', renderRoute);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    applyTheme();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save(true);
  });
  renderRoute();
  persistStorage();
  registerSW();
}

function registerSW() {
  try {
    startSW();
  } catch (e) {
    // Sandboxed frames refuse service workers; the app still runs without one.
  }
}

function startSW() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.update().catch(() => {});
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first install takes control without any new files to show.
    if (reloaded || !hadController) return;
    reloaded = true;
    if (S.session.route === 'test' || S.session.route === 'study') return;
    location.reload();
  });
}

boot();
