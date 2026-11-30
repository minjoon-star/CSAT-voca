let STR = {};

export function setStrings(obj) {
  STR = obj || {};
}

function fmt(v) {
  return typeof v === 'number' ? v.toLocaleString('ko-KR') : String(v);
}

export function t(key, vars) {
  let s = STR[key];
  if (s === undefined) {
    console.warn('missing string:', key);
    return key;
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? fmt(vars[k]) : m));
  return s;
}

export function has(key) {
  return Object.prototype.hasOwnProperty.call(STR, key);
}

export function dateLabel(date, opts) {
  return new Intl.DateTimeFormat('ko-KR', opts || { month: 'long', day: 'numeric', weekday: 'long' }).format(date);
}
