// Persistent app state (localStorage) and loaded data.
const KEY = 'svocab-state-v1';

export const S = {
  state: null,
  words: [],
  byId: {},
  examples: {},
  passages: [],
  passById: {},
  session: {},
};

export function defaultState() {
  return {
    v: 1,
    createdAt: Date.now(),
    settings: { theme: 1, hl: '#FFE45A', night: 'auto', font: 'md', dayDefault: 30, autoSpeak: false },
    level: null,
    plan: null,
    cursor: { month: 1, pass: 1 },
    dayrec: {},
    weekrec: {},
    monthrec: {},
    marks: {},
    memos: {},
    tasks: [],
    activity: {},
    seenPassages: {},
    ui: { reveal: false },
  };
}

export function load() {
  let st = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = JSON.parse(raw);
  } catch (e) {
    st = null;
  }
  const base = defaultState();
  if (!st || typeof st !== 'object') st = base;
  for (const k of Object.keys(base)) if (st[k] === undefined) st[k] = base[k];
  st.settings = Object.assign({}, base.settings, st.settings || {});
  S.state = st;
  return st;
}

let saveTimer = null;
export function save(now) {
  const write = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S.state));
    } catch (e) {
      console.error('save failed', e);
    }
  };
  clearTimeout(saveTimer);
  if (now) write();
  else saveTimer = setTimeout(write, 120);
}

export function replaceState(obj) {
  const base = defaultState();
  for (const k of Object.keys(base)) if (obj[k] === undefined) obj[k] = base[k];
  S.state = obj;
  save(true);
}

export function resetAll() {
  S.state = defaultState();
  save(true);
}

export function exportJSON() {
  return JSON.stringify({ app: 'svocab', exportedAt: new Date().toISOString(), state: S.state });
}

export function todayStr(d) {
  const x = d || new Date();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${day}`;
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return todayStr(x);
}

export function touchActivity(n) {
  const k = todayStr();
  S.state.activity[k] = (S.state.activity[k] || 0) + (n || 1);
}

export function mark(id) {
  if (!S.state.marks[id]) S.state.marks[id] = { s: null, dis: 0, wrong: 0 };
  return S.state.marks[id];
}

export function word(id) {
  return S.byId[id];
}

export async function persistStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  } catch (e) {
    /* ignore */
  }
}
