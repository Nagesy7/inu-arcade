// Opt-in Assist for the hardest cabinets. Its own key. Never writes scores, stars, or the purse.
// An Assist run is slower and starts with one extra life. It still earns the normal Bones grant.
// It does not post to leaderboards, the prize board, tournaments, cups, or mastery stars.
export const ASSIST_KEY = 'inuarcade.assist.v1';
export const ASSIST_IDS = ['kibble-chomp', 'bark-invaders', 'paw-fu-tower', 'fud-swarm'];
export const SPEED = 0.72;

export const eligible = (id) => ASSIST_IDS.includes(id);
export function enabled(storage) { return storage?.getItem?.(ASSIST_KEY) === '1'; }
export function setEnabled(storage, on) {
  try { storage?.setItem?.(ASSIST_KEY, on ? '1' : '0'); } catch { /* private mode */ }
}
export function applies(storage, id) { return eligible(id) && enabled(storage); }

// What a finished run is allowed to do. Bones stay on. Boards, cups and stars stay off while Assist is on.
export function settle({ assist = false, unranked = false, freePlay = false } = {}) {
  const ranked = !assist && !unranked;
  return {
    board: ranked,
    ghost: ranked,
    stars: !assist && !unranked,
    event: !assist && !unranked,
    prize: ranked && !freePlay,
    achievements: !assist && !unranked,
    bones: !unranked,
  };
}
