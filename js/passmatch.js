// Assign reading passages to Day segments.
// A passage fits a segment when it uses at least one word from that segment
// and at least MIN_KNOWN words studied so far (earlier Days plus this Day up
// to the segment). Days are walked in order, so assignments for Days that are
// already fixed never move when later Days change.
import { S } from './store.js';
import { segmentsOf } from './plan.js';

export const MIN_KNOWN = 3;
let cache = { sig: '', map: {} };

function score(p, seg, pool) {
  let inSeg = 0;
  let inPool = 0;
  for (const id of p.ids) {
    if (seg.has(id)) inSeg++;
    if (pool.has(id)) inPool++;
  }
  if (inSeg < 1 || inPool < MIN_KNOWN) return 0;
  // Words from this segment count most, then the share of known words.
  return inSeg * 3 + inPool + inPool / p.ids.length;
}

export function pickPassage(segIds, pool, used) {
  const seg = new Set(segIds);
  let best = null;
  let bestScore = 0;
  for (const p of S.passages) {
    if (used.has(p.id)) continue;
    const sc = score(p, seg, pool);
    if (sc > bestScore) {
      best = p;
      bestScore = sc;
    }
  }
  return best;
}

// Map of "day:segIndex" to passage id for the current plan.
export function passageMap() {
  const plan = S.state && S.state.plan;
  if (!plan || !S.passages.length) return {};
  const sig = `${S.passages.length}#${plan.days.map((d) => d.ids.join(' ')).join('/')}`;
  if (cache.sig === sig) return cache.map;
  const map = {};
  const used = new Set();
  const pool = new Set();
  for (const d of plan.days) {
    segmentsOf(d.ids).forEach((seg, si) => {
      seg.forEach((id) => pool.add(id));
      const p = pickPassage(seg, pool, used);
      if (p) {
        used.add(p.id);
        map[`${d.n}:${si}`] = p.id;
      }
    });
  }
  cache = { sig, map };
  return map;
}

export function passageFor(day, segIndex) {
  const pid = passageMap()[`${day}:${segIndex}`];
  return pid && S.passById[pid] ? S.passById[pid] : null;
}

// Words studied up to and including segment segIndex (0-based) of a Day.
export function studiedUpTo(day, segIndex) {
  const plan = S.state && S.state.plan;
  const pool = new Set();
  if (!plan) return pool;
  for (const d of plan.days) {
    if (d.n < day) d.ids.forEach((id) => pool.add(id));
    else if (d.n === day) {
      segmentsOf(d.ids).forEach((seg, si) => {
        if (si <= segIndex) seg.forEach((id) => pool.add(id));
      });
    }
  }
  return pool;
}
