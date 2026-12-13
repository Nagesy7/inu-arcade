// Ghost challenge links. The id is the stored replay itself (existing rle + seed), so a link
// needs no new server. Invalid ids parse to null and the cabinet plays a normal run.
import { decode, MODIFIERS } from './meta.js';

const MODES = new Set(['classic', 'inu', 'daily']);
const MOD_IDS = new Set(MODIFIERS.map((m) => m.id));
const RLE_OK = /^[0-9a-z~.]+$/;
export const MAX_ID = 9000;

export function clipRle(rle) {
  const s = String(rle || '');
  if (s.length <= 7000) return s;
  const cut = s.lastIndexOf('.', 7000);
  return cut > 0 ? s.slice(0, cut) : s.slice(0, 7000);
}

function modById(id) {
  if (!id || id === '-') return null;
  return MODIFIERS.find((m) => m.id === id) || null;
}

// Returns the challenge record, or null when the id is not a stored ghost.
export function parse(id) {
  if (typeof id !== 'string' || id.length < 16 || id.length > MAX_ID || !id.startsWith('g1.')) return null;
  const parts = id.split('.');
  if (parts.length < 8) return null;
  const game = parts[1], name = parts[2], scoreS = parts[3], mode = parts[4], seedS = parts[5], modId = parts[6];
  const rle = parts.slice(7).join('.');
  if (!/^[a-z0-9-]{3,40}$/.test(game)) return null;
  if (!/^[A-Z0-9]{3}$/.test(name)) return null;
  if (!MODES.has(mode)) return null;
  if (!/^\d+$/.test(scoreS) || !/^\d+$/.test(seedS)) return null;
  const score = Number(scoreS), seed = Number(seedS);
  if (!Number.isSafeInteger(score) || score < 0 || score > 10_000_000) return null;
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff) return null;
  if (modId !== '-' && !MOD_IDS.has(modId)) return null;
  if (!rle || !RLE_OK.test(rle)) return null;
  let masks;
  try { masks = decode(rle); } catch { return null; }
  if (!masks.length || masks.length > 60 * 60 * 4) return null;
  for (let i = 0; i < masks.length; i++) {
    const m = masks[i];
    if (!Number.isInteger(m) || m < 0 || m > 127) return null;
  }
  return { game, initials: name, score, mode, seed, mod: modById(modId), rle, masks };
}

// Title-screen line for a challenge link. The how-to card covers the canvas copy on a first launch,
// so the same words are also painted on the card. A bad id is a miss; a real ghost is a race.
export function notice(cab) {
  if (!cab) return null;
  if (cab.ghostMiss) return { kind: 'miss', text: 'ghost not found' };
  if (cab.challenge && !cab.challengeOff) {
    const name = String(cab.challenge.initials || '').slice(0, 3);
    const score = Math.max(0, Math.floor(Number(cab.challenge.score) || 0));
    return { kind: 'race', text: 'RACE ' + name + ' ' + score };
  }
  return null;
}

export function pack(g) {
  const initials = String(g?.initials || 'PUP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X');
  const mode = MODES.has(g?.mode) ? g.mode : 'classic';
  const modId = g?.mod?.id && MOD_IDS.has(g.mod.id) ? g.mod.id : '-';
  const game = String(g?.game || '').toLowerCase();
  const score = Math.max(0, Math.min(10_000_000, Math.floor(Number(g?.score) || 0)));
  const seed = (Number(g?.seed) >>> 0) || 1;
  const rle = clipRle(g?.rle);
  if (!/^[a-z0-9-]{3,40}$/.test(game) || !rle) return null;
  const id = `g1.${game}.${initials}.${score}.${mode}.${seed}.${modId}.${rle}`;
  return parse(id) ? id : null;
}
