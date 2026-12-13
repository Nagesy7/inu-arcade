// Friends list for local leaderboards. A new versioned key. Nothing is sent anywhere.
// A friend code is the initials plus a checksum, so a typo does not add a stranger.
// Adding by plain initials is allowed. Wallet fields are never kept on a friends row.
import { hash } from './meta.js';

export const KEY = 'inuarcade.friends.v1';
const ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function initialsOf(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length >= 3 ? s.slice(0, 3) : '';
}

export function codeFor(raw) {
  const name = initialsOf(raw);
  if (!name) return '';
  const n = hash('inu-friend:' + name) % (36 * 36);
  return name + ALPHA[(n / 36) | 0] + ALPHA[n % 36];
}

// 3 initials, or a 5-character code whose checksum matches.
export function parseToken(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 3) return { initials: s, code: codeFor(s) };
  if (s.length === 5 && codeFor(s.slice(0, 3)) === s) return { initials: s.slice(0, 3), code: s };
  return null;
}

export function load(storage) {
  try {
    const v = JSON.parse(storage?.getItem?.(KEY) || 'null');
    if (!v || v.v !== 1 || !Array.isArray(v.list)) return [];
    const out = [];
    for (const row of v.list) {
      const tok = parseToken(row?.code || row?.initials);
      if (!tok) continue;
      if (out.some((f) => f.initials === tok.initials)) continue;
      out.push({ initials: tok.initials, code: tok.code, at: Number(row.at) || 0 });
    }
    return out;
  } catch { return []; }
}

function write(storage, list) {
  try { storage.setItem(KEY, JSON.stringify({ v: 1, list })); } catch { /* private mode */ }
}

export function add(storage, raw) {
  const tok = parseToken(raw);
  if (!tok) return { ok: false, reason: 'Use 3 initials or a friend code.' };
  const list = load(storage);
  if (!list.some((f) => f.initials === tok.initials)) {
    list.push({ initials: tok.initials, code: tok.code, at: Date.now() });
    write(storage, list);
  }
  return { ok: true, friend: tok, list };
}

export function remove(storage, raw) {
  const name = initialsOf(raw);
  const list = load(storage).filter((f) => f.initials !== name);
  write(storage, list);
  return list;
}

// Read-only. Drops house rows and any wallet field. Does not write storage.
export function filterRows(rows, friends) {
  const set = new Set((friends || []).map((f) => f.initials));
  const out = [];
  for (const e of rows || []) {
    if (!e || e.house || !set.has(e.name)) continue;
    const row = {};
    for (const k of Object.keys(e)) if (k !== 'wallet') row[k] = e[k];
    out.push(row);
  }
  return out;
}
