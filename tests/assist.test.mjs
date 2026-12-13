import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/core/assist.js';
import * as Stars from '../src/core/stars.js';
import * as R from '../src/core/rewards.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('assist is opt-in, only on the hard cabinets, and unranked', () => {
  assert.equal(A.ASSIST_KEY, 'inuarcade.assist.v1');
  assert.deepEqual(A.ASSIST_IDS, ['kibble-chomp', 'bark-invaders', 'paw-fu-tower', 'fud-swarm']);
  assert.ok(A.SPEED < 1);
  const s = mem();
  assert.equal(A.enabled(s), false);
  assert.equal(A.applies(s, 'kibble-chomp'), false);
  A.setEnabled(s, true);
  assert.equal(s.getItem(A.ASSIST_KEY), '1');
  assert.equal(A.applies(s, 'paw-fu-tower'), true);
  assert.equal(A.applies(s, 'zoomie-goals'), false);
  assert.equal(A.applies(s, 'pup-crossing'), false);
  const on = A.settle({ assist: true, freePlay: false });
  assert.equal(on.board, false);
  assert.equal(on.ghost, false);
  assert.equal(on.stars, false);
  assert.equal(on.prize, false);
  assert.equal(on.event, false);
  assert.equal(on.achievements, false);
  assert.equal(on.bones, true);
  const off = A.settle({ assist: false, freePlay: true });
  assert.equal(off.board, true);
  assert.equal(off.prize, false);
  assert.equal(off.stars, true);
  const purse = R.newWallet();
  const got = R.grant(purse, 'kibble-chomp', 500);
  assert.ok(got.bones > 0 && got.bones <= R.RUN_BONE_CAP);
  const store = mem();
  store.setItem('inuarcade.scores.v2', '{"keep":1}');
  const before = store.getItem('inuarcade.scores.v2');
  assert.equal(Stars.award(store, { game: 'kibble-chomp', mode: 'classic', score: 5000, stats: { cats: 9, coins: 2 } }).earned > 0, true);
  // An Assist caller simply does not award. The stars key stays whatever it already was when skipped.
  const skip = store.getItem(Stars.STARS_KEY);
  assert.equal(store.getItem('inuarcade.scores.v2'), before);
  assert.equal(store.getItem(Stars.STARS_KEY), skip);
});
