// Mastery stars: 3 cosmetic goals per cabinet. A new localStorage key.
// Stars never pay Bones, tickets, or $KIBBLE, and this module never touches any other key.
import { GAME_IDS } from './scores.js';
export const STARS_KEY = 'inuarcade.stars.v1';
export const GOAL_IDS = ['score', 'feat', 'inu'];
const st = (r, k) => Number(r.stats?.[k] || 0);
const inu = (r) => r.mode === 'inu' || r.mode === 'daily';
const goal = (id, name, test) => ({ id, name, test });

export const GOALS = {
  'kibble-chomp': [goal('score', 'Score 800', (r) => r.score >= 800), goal('feat', 'Eat 4 cats', (r) => st(r, 'cats') >= 4), goal('inu', 'Inu: grab a coin', (r) => inu(r) && st(r, 'coins') >= 1)],
  'bark-invaders': [goal('score', 'Score 500', (r) => r.score >= 500), goal('feat', 'A 10-hit streak', (r) => st(r, 'best') >= 10), goal('inu', 'Inu: sink the whale', (r) => inu(r) && st(r, 'bosses') >= 1)],
  'pup-crossing': [goal('score', 'Score 600', (r) => r.score >= 600), goal('feat', 'Reach a kennel', (r) => st(r, 'homes') >= 1), goal('inu', 'Inu: rescue a pup', (r) => inu(r) && st(r, 'rescued') >= 1)],
  'bone-breaker': [goal('score', 'Score 200', (r) => r.score >= 200), goal('feat', 'Rally of 10', (r) => st(r, 'maxRally') >= 10), goal('inu', 'Inu: smash the FUD-bot', (r) => inu(r) && st(r, 'bosses') >= 1)],
  'street-sniffer': [goal('score', 'Score 900', (r) => r.score >= 900), goal('feat', 'Hide in 3 bins', (r) => st(r, 'hides') >= 3), goal('inu', 'Inu: pocket a coin', (r) => inu(r) && st(r, 'coins') >= 1)],
  'paw-fu-tower': [goal('score', 'Score 1200', (r) => r.score >= 1200), goal('feat', 'A 4-hit combo', (r) => st(r, 'maxCombo') >= 4), goal('inu', 'Inu: a Zen Bark', (r) => inu(r) && st(r, 'barks') >= 1)],
  'bone-digger': [goal('score', 'Score 2500', (r) => r.score >= 2500), goal('feat', 'Crush a pest', (r) => st(r, 'crushes') >= 1), goal('inu', 'Inu: throw a boomerang', (r) => inu(r) && st(r, 'booms') >= 1)],
  'pips-big-bark': [goal('score', 'Score 5000', (r) => r.score >= 5000), goal('feat', 'Beat a boss', (r) => st(r, 'bosses') >= 1), goal('inu', 'Inu: a Pack Howl', (r) => inu(r) && st(r, 'howls') >= 1)],
  'shiba-scuffle': [goal('score', 'Score 5000', (r) => r.score >= 5000), goal('feat', 'Win a match', (r) => st(r, 'matches') >= 1), goal('inu', 'Inu: a Pack Rally', (r) => inu(r) && st(r, 'rallies') >= 1)],
  'gust-glider': [goal('score', 'Score 6', (r) => r.score >= 6), goal('feat', '3 gaps, no knock', (r) => st(r, 'gaps') >= 3 && st(r, 'knocks') === 0), goal('inu', 'Inu: catch a bone', (r) => inu(r) && st(r, 'bones') >= 1)],
  'dash-line': [goal('score', 'Score 250', (r) => r.score >= 250), goal('feat', '4 jumps', (r) => st(r, 'jumps') >= 4), goal('inu', 'Inu: grab a treat', (r) => inu(r) && st(r, 'treats') >= 1)],
  'stack-shift': [goal('score', 'Score 7', (r) => r.score >= 7), goal('feat', '3 perfects', (r) => st(r, 'perfects') >= 3), goal('inu', 'Inu: bone glue', (r) => inu(r) && st(r, 'glue') >= 1)],
  'hue-flood': [goal('score', 'Score 120', (r) => r.score >= 120), goal('feat', 'Clear a quilt', (r) => st(r, 'clears') >= 1), goal('inu', 'Inu: clear a quilt', (r) => inu(r) && st(r, 'clears') >= 1)],
  'beat-lanes': [goal('score', 'Score 700', (r) => r.score >= 700), goal('feat', '8 perfects, no miss', (r) => st(r, 'perfects') >= 8 && st(r, 'misses') === 0), goal('inu', 'Inu: a Howl', (r) => inu(r) && st(r, 'howls') >= 1)],
  'tile-fuse': [goal('score', 'Score 400', (r) => r.score >= 400), goal('feat', '6 fuses', (r) => st(r, 'fuses') >= 6), goal('inu', 'Inu: 8 fuses', (r) => inu(r) && st(r, 'fuses') >= 8)],
  'sky-springs': [goal('score', 'Score 350', (r) => r.score >= 350), goal('feat', '12 bounces', (r) => st(r, 'bounces') >= 12), goal('inu', 'Inu: 20 bounces', (r) => inu(r) && st(r, 'bounces') >= 20)],
  'rift-runner': [goal('score', 'Score 300', (r) => r.score >= 300), goal('feat', '3 clean corners', (r) => st(r, 'turns') >= 3), goal('inu', 'Inu: grab a biscuit', (r) => inu(r) && st(r, 'biscuits') >= 1)],
  'coil': [goal('score', 'Score 4', (r) => r.score >= 4), goal('feat', 'Eat 8 kibble', (r) => st(r, 'eats') >= 8), goal('inu', 'Inu: bark shed', (r) => inu(r) && st(r, 'sheds') >= 1)],
  'spark-factory': [goal('score', 'Score 3500', (r) => r.score >= 3500), goal('feat', 'Build 2 machines', (r) => st(r, 'builds') >= 2), goal('inu', 'Inu: 8 barks', (r) => inu(r) && st(r, 'barks') >= 8)],
  'fud-swarm': [goal('score', 'Score 8000', (r) => r.score >= 8000), goal('feat', '20 pops, no Second Wind', (r) => st(r, 'kills') >= 20 && st(r, 'revives') === 0), goal('inu', 'Inu: a HODL HOWL', (r) => inu(r) && st(r, 'howls') >= 1)],
  'zoomie-goals': [goal('score', 'Score 400', (r) => r.score >= 400), goal('feat', '3 kennel goals', (r) => st(r, 'goals') >= 3), goal('inu', 'Inu: a through-ball', (r) => inu(r) && st(r, 'through') >= 1)],
  'roofline-ruff': [goal('score', 'Score 800', (r) => r.score >= 800), goal('feat', '8 vaults', (r) => st(r, 'vaults') >= 8), goal('inu', 'Inu: a wag snap', (r) => inu(r) && st(r, 'perfect') >= 1)],
  'yip-crown': [goal('score', 'Score 500', (r) => r.score >= 500), goal('feat', 'Win 2 rounds', (r) => st(r, 'wins') >= 2), goal('inu', 'Inu: ring the bell', (r) => inu(r) && st(r, 'bells') >= 1)],
};

export function load(storage) {
  try {
    const v = JSON.parse(storage?.getItem?.(STARS_KEY) || 'null');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return v;
  } catch { return {}; }
}
export function count(rec, id) {
  const g = rec?.[id];
  if (!g || typeof g !== 'object') return 0;
  return GOAL_IDS.reduce((n, k) => n + (g[k] ? 1 : 0), 0);
}
export function total(rec, ids = GAME_IDS) { return ids.reduce((n, id) => n + count(rec, id), 0); }
// Grants newly met goals. Writes only STARS_KEY, and only when a star is new. Never deletes a star.
export function award(storage, run) {
  const rec = load(storage);
  const goals = GOALS[run?.game];
  if (!goals) return { record: rec, earned: 0, stars: count(rec, run?.game) };
  const prev = rec[run.game] && typeof rec[run.game] === 'object' ? { ...rec[run.game] } : {};
  let earned = 0;
  for (const g of goals) { if (prev[g.id]) continue; if (g.test(run)) { prev[g.id] = 1; earned++; } }
  const stars = count({ [run.game]: prev }, run.game);
  if (!earned) return { record: rec, earned: 0, stars };
  rec[run.game] = prev;
  try { storage.setItem(STARS_KEY, JSON.stringify(rec)); } catch {}
  return { record: rec, earned, stars };
}
