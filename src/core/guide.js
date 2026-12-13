// First-run hints. New localStorage keys only. Never reads or writes scores, the purse, or profile.
export const UPRIGHT_KEY = 'inuarcade.upright.v1';
export const HOWTO_KEY = 'inuarcade.howto.v1';
export const PLAYED_KEY = 'inuarcade.played.v1';
export const STARTER_ID = 'pup-crossing';

export function uprightDismissed(storage) { return storage?.getItem?.(UPRIGHT_KEY) === '1'; }
export function dismissUpright(storage) { try { storage.setItem(UPRIGHT_KEY, '1'); } catch {} }

function readHowto(storage) {
  try { const v = JSON.parse(storage?.getItem?.(HOWTO_KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  catch { return {}; }
}
export function howtoSeen(storage, id) { return !!readHowto(storage)[id]; }
export function markHowto(storage, id) {
  if (!id || howtoSeen(storage, id)) return;
  const v = readHowto(storage); v[id] = 1;
  try { storage.setItem(HOWTO_KEY, JSON.stringify(v)); } catch {}
}

// A finished run already lives on the purse (plays). Starting one also sets PLAYED_KEY.
// Reading plays does not rewrite the purse.
export function hasPlayed(storage, purse) {
  if (storage?.getItem?.(PLAYED_KEY) === '1') return true;
  return !!(purse && Number(purse.plays) > 0);
}
export function markPlayed(storage) { try { if (storage?.getItem?.(PLAYED_KEY) !== '1') storage.setItem(PLAYED_KEY, '1'); } catch {} }

// One short line each: stick + buttons, the goal, Inu Mode.
const CARDS = {
  'kibble-chomp': ['Joystick steers. A barks in Inu Mode.', 'Clear the maze of kibble.', 'Inu Mode: Bark Stun, plus $KIBBLE coins.'],
  'bark-invaders': ['Joystick moves. A fires.', 'Clear the rug-pull fleet.', 'Inu Mode: Mega Woof and a whale boss.'],
  'pup-crossing': ['Joystick hops. A is Zoomies Leap.', 'Reach the kennel gates.', 'Inu Mode: carry lost pups home.'],
  'bone-breaker': ['Joystick moves the paddle. A smashes.', 'Clear the crate wall.', 'Inu Mode: Bone Smash and a FUD-bot brick.'],
  'street-sniffer': ['Joystick steers. A pockets a power.', 'Sniff every kibble on the block.', 'Inu Mode: pocket powers, plus coins.'],
  'paw-fu-tower': ['Joystick moves. A jabs, B kicks.', 'Clear each floor, then the roof boss.', 'Inu Mode: Zen Bark stun.'],
  'bone-digger': ['Joystick digs. A is the Bark Pump.', 'Dig up every buried bone.', 'Inu Mode: Bone Boomerang, plus coins.'],
  'pips-big-bark': ['Joystick moves. A jumps, B barks, C throws.', 'Bring the pack home.', 'Inu Mode: Pack Howl with two pups.'],
  'shiba-scuffle': ['Joystick moves. A attacks, B super, C rolls.', 'Tug the Big Bone home.', 'Inu Mode: Pack Rally, plus coins.'],
  'gust-glider': ['Joystick or A flaps.', 'Slip the gaps between the towers.', 'Inu Mode: tail glide, bones in the gaps.'],
  'dash-line': ['Joystick runs. A jumps.', 'Clear the kennel track.', 'Inu Mode: treat hops refresh a jump.'],
  'stack-shift': ['Joystick slides the bunk. A drops it.', 'Stack the bunks. A perfect keeps the width.', 'Inu Mode: bone glue every third perfect.'],
  'hue-flood': ['Joystick picks a swatch. A paints.', 'Fill the quilt with one colour.', 'Inu Mode: sniff marks the best swatch.'],
  'beat-lanes': ['Joystick catches the lanes. A howls in Inu.', 'Catch the notes on the line.', 'Inu Mode: Howl catches every lane.'],
  'tile-fuse': ['Joystick slides. A confirms.', 'Fuse the tiles into one.', 'Inu Mode: sniff points at a fuse.'],
  'sky-springs': ['Joystick aims. A springs.', 'Bounce up and stay aloft.', 'Inu Mode: hold A on a landing for zoomies.'],
  'rift-runner': ['Joystick switches lanes. A hops.', 'Run the rift and take the corners.', 'Inu Mode: the corner sign swipes sooner.'],
  'coil': ['Joystick steers the tail. A sheds in Inu.', 'Eat the kibble. Do not nip yourself.', 'Inu Mode: bark shed drops three segments.'],
  'spark-factory': ['Joystick picks. A barks, B builds.', 'Finish the shift and build machines.', 'Inu Mode: rush bark fills the order faster.'],
  'fud-swarm': ['Joystick steers. A Zoom Dash, B Big Bark.', 'Hold the meadow against the FUD bots.', 'Inu Mode: HODL HOWL shield, plus coins.'],
  'zoomie-goals': ['Joystick moves. A kicks or passes, B dashes.', 'Put the kibble in the kennel.', 'Inu Mode: a charged through-ball, plus treats.'],
  'roofline-ruff': ['Joystick sets the speed. A jumps, B slides or dashes.', 'Vault and slide the rooftops.', 'Inu Mode: a wag snap gives the jump back.'],
  'yip-crown': ['Joystick moves. A jumps, B bumps, dashes or ducks.', 'Be the last pup in the yard.', 'Inu Mode: a biscuit bell freezes the pack.'],
};
export function card(meta) {
  const row = CARDS[meta?.id];
  const n = meta?.buttons || 1;
  const btns = n >= 3 ? 'A, B and C' : n >= 2 ? 'A and B' : 'A';
  if (row) return { controls: row[0], goal: row[1], inu: row[2] };
  return { controls: `Joystick plus ${btns}.`, goal: meta?.blurb || 'Play the cabinet.', inu: meta?.inuMove || 'Inu Mode adds a signature move.' };
}
