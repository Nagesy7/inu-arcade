import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_IDS } from '../src/core/scores.js';
import * as Stars from '../src/core/stars.js';
import * as Guide from '../src/core/guide.js';
import * as R from '../src/core/rewards.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('stars: every cabinet has 3 goals, a new key, and no payout', () => {
  assert.equal(Stars.STARS_KEY, 'inuarcade.stars.v1');
  assert.deepEqual(Object.keys(Stars.GOALS).sort(), [...GAME_IDS].sort());
  for (const id of GAME_IDS) {
    assert.deepEqual(Stars.GOALS[id].map((g) => g.id), ['score', 'feat', 'inu'], id);
    assert.equal(new Set(Stars.GOALS[id].map((g) => g.name)).size, 3, id);
  }
  const s = mem();
  s.setItem('inuarcade.scores.v2', '{"_seeded":1,"kibble-chomp":[{"name":"AAA","score":10,"at":1}]}');
  s.setItem('inuarcade.wallet.v1', '{"bones":4,"tickets":2,"plays":1}');
  const beforeS = s.getItem('inuarcade.scores.v2'), beforeW = s.getItem('inuarcade.wallet.v1');
  const purse = JSON.parse(beforeW);
  const none = Stars.award(s, { game: 'pup-crossing', mode: 'classic', score: 10, stats: {} });
  assert.equal(none.earned, 0); assert.equal(none.stars, 0); assert.equal(s.getItem(Stars.STARS_KEY), null);
  const one = Stars.award(s, { game: 'pup-crossing', mode: 'classic', score: 600, stats: { homes: 1 } });
  assert.equal(one.earned, 2); assert.equal(one.stars, 2);
  const again = Stars.award(s, { game: 'pup-crossing', mode: 'inu', score: 600, stats: { homes: 1, rescued: 1 } });
  assert.equal(again.earned, 1); assert.equal(again.stars, 3); assert.equal(Stars.total(again.record), 3);
  assert.equal(s.getItem('inuarcade.scores.v2'), beforeS);
  assert.equal(s.getItem('inuarcade.wallet.v1'), beforeW);
  assert.equal(purse.bones, 4);
  const w = R.newWallet(); const g = R.grant(w, 'pup-crossing', 600); Stars.award(s, { game: 'pup-crossing', mode: 'classic', score: 600, stats: {} });
  assert.equal(g.bones, R.grant(R.newWallet(), 'pup-crossing', 600).bones);
  s.setItem(Stars.STARS_KEY, '{bad'); assert.deepEqual(Stars.load(s), {});
});

test('guide: upright dismissal, per-cabinet how-to, and the starter arrow hide after any play', () => {
  const s = mem();
  assert.equal(Guide.uprightDismissed(s), false);
  Guide.dismissUpright(s); assert.equal(s.getItem(Guide.UPRIGHT_KEY), '1'); assert.equal(Guide.uprightDismissed(s), true);
  assert.equal(Guide.howtoSeen(s, 'coil'), false);
  Guide.markHowto(s, 'coil'); Guide.markHowto(s, 'coil');
  assert.equal(Guide.howtoSeen(s, 'coil'), true); assert.equal(Guide.howtoSeen(s, 'fud-swarm'), false);
  assert.equal(JSON.parse(s.getItem(Guide.HOWTO_KEY)).coil, 1);
  assert.equal(Guide.hasPlayed(s, { plays: 0 }), false);
  assert.equal(Guide.hasPlayed(s, { plays: 2 }), true);
  const fresh = mem(); assert.equal(Guide.hasPlayed(fresh, { plays: 0 }), false);
  Guide.markPlayed(fresh); assert.equal(Guide.hasPlayed(fresh, { plays: 0 }), true);
  assert.equal(Guide.STARTER_ID, 'pup-crossing');
  const card = Guide.card({ id: 'fud-swarm', buttons: 2 });
  assert.match(card.controls, /Joystick/); assert.match(card.controls, /A/); assert.match(card.controls, /B/);
  assert.ok(card.goal.length > 8); assert.match(card.inu, /Inu Mode/);
  for (const id of GAME_IDS) { const c = Guide.card({ id, buttons: 2, blurb: 'x', inuMove: 'y' }); assert.match(c.controls, /Joystick|joystick/); assert.match(c.inu, /Inu/); }
});
