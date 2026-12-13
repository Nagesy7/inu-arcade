// Player Card. Reads stars, local boards and the purse. Never writes any key.
import { GAME_IDS } from './scores.js';
import { count, GOAL_IDS } from './stars.js';
import { ACHIEVEMENTS } from './meta.js';

const MODES = ['', '@inu', '@daily'];
function ownBest(db, id, initials) {
  const name = String(initials || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (!name) return 0;
  let best = 0;
  for (const suf of MODES) for (const e of db?.[id + suf] || []) {
    if (!e || e.house || e.name !== name) continue;
    if (Number(e.score) > best) best = Number(e.score);
  }
  return best;
}
export function champion(stars, ids = GAME_IDS) {
  return ids.length > 0 && ids.every((id) => count(stars, id) === GOAL_IDS.length);
}
export function view({ stars = {}, db = {}, purse = {}, initials = '', titles = {} } = {}) {
  const rows = GAME_IDS.map((id) => ({
    id,
    title: titles[id] || id,
    stars: count(stars, id),
    best: ownBest(db, id, initials),
  }));
  let fav = null, n = 0;
  for (const id of GAME_IDS) {
    const c = Number(purse?.played?.[id] || 0);
    if (c > n) { n = c; fav = titles[id] || id; }
  }
  const starsN = rows.reduce((a, r) => a + r.stars, 0);
  return {
    stars: starsN,
    starMax: GAME_IDS.length * GOAL_IDS.length,
    achievements: Object.keys(purse?.ach || {}).length,
    achievementMax: ACHIEVEMENTS.length,
    favourite: fav,
    champion: champion(stars),
    rows,
  };
}
