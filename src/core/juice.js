// Screen shake and phone haptics. New key only. Reduced motion wins over a saved "on".
export const JUICE_KEY = 'inuarcade.juice.v1';
const HIT = { hit: 1, ouch: 1, die: 1, ko: 1, bump: 1 };
const PICK = { coin: 1, pow: 1, treat: 1, bone: 1, home: 1, chomp: 1, kib: 1, goal: 1, power: 1, rescue: 1, ticket: 1 };
export const PULSES = { hit: [16], pickup: [10, 28, 12] };
// Presentation freeze, in sim frames. Only while screen shake is allowed. Does not change score rules.
export const HIT_STOP = { hit: 2, ouch: 2, die: 2, ko: 2, bump: 2, boom: 2 };
let last = 0;

export function load(storage) {
  try {
    const v = JSON.parse(storage?.getItem?.(JUICE_KEY) || 'null');
    if (!v || typeof v !== 'object') return { shake: true, haptics: true };
    return { shake: v.shake !== false, haptics: v.haptics !== false };
  } catch { return { shake: true, haptics: true }; }
}
export function save(storage, s) {
  const next = { shake: s.shake !== false, haptics: s.haptics !== false };
  try { storage?.setItem?.(JUICE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}
// One short pattern per event. No vibrate call unless haptics are on, motion is allowed, and the API exists.
export function pulse(ev, { haptics = true, reduced = false, now = Date.now(), nav = globalThis.navigator } = {}) {
  const kind = HIT[ev] ? 'hit' : PICK[ev] ? 'pickup' : null;
  if (!kind || !haptics || reduced) return false;
  if (now - last < 90) return false;
  const vibe = nav && typeof nav.vibrate === 'function' ? nav.vibrate : null;
  if (!vibe) return false;
  try {
    const ok = vibe.call(nav, PULSES[kind]);
    if (ok && typeof ok.catch === 'function') ok.catch(() => {});
    last = now;
    return !!ok || ok === undefined;
  } catch { return false; }
}
export function shakeOn(prefs, reduced) { return !!(prefs?.shake) && !reduced; }
export function hitHold(events, { shake = true, reduced = false } = {}) {
  if (!shakeOn({ shake }, reduced)) return 0;
  let n = 0;
  for (const e of events || []) n = Math.max(n, HIT_STOP[e] || 0);
  return n;
}
