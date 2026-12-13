import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/games/yip.js';
import { FREE_IDS, PRIZE_IDS } from '../src/core/scores.js';
import * as EV from '../src/core/daily.js';
import * as R from '../src/core/rewards.js';
import { joyMode } from '../src/core/joystick.js';
import * as Stars from '../src/core/stars.js';

test('yip crown: free-play elimination, off the prize board, daily cycle and gold tiers', () => {
  assert.equal(G.NAME, 'Yip Crown');
  assert.equal(G.META.id, 'yip-crown');
  assert.equal(G.META.buttons, 2);
  assert.equal(G.META.freePlay, true);
  assert.equal(G.W, 256); assert.equal(G.H, 256);
  assert.ok(G.MATCH_SECS >= 120 && G.MATCH_SECS <= 180);
  assert.equal(G.LIVES, 3);
  assert.ok(FREE_IDS.includes('yip-crown'));
  assert.ok(!PRIZE_IDS.includes('yip-crown'));
  assert.ok(!EV.EVENT_GAMES.includes('yip-crown'));
  assert.equal(R.TICKET_TIERS['yip-crown'], undefined);
  const got = R.grant(R.newWallet(), 'yip-crown', 99999);
  assert.ok(got.bones <= R.RUN_BONE_CAP);
  assert.equal(got.tickets, 1);
  assert.equal(joyMode('yip-crown', true), '8way');
  assert.deepEqual(G.META.verse, { district: 'yip-yard', spawn: 'door-yip-crown' });
  assert.deepEqual(Stars.GOALS['yip-crown'].map((g) => g.id), ['score', 'feat', 'inu']);
});

test('yip crown: bump, treat, bell, clock and a bot run', () => {
  const bump = G.create(1);
  bump.phase = 'go'; bump.kind = 'platform'; bump.roundLen = 30;
  bump.pups[0].x = 100; bump.pups[1].x = 112;
  bump.pups[0].y = bump.pups[1].y = G.GY;
  G.step(bump, 1 / 60, { b: true });
  assert.ok(bump.stats.bumps >= 1);

  const dash = G.create(2);
  dash.phase = 'go'; dash.kind = 'dash'; dash.roundLen = 30;
  dash.treats[0].on = true; dash.treats[0].x = 48; dash.treats[0].y = G.GY;
  dash.pups[0].x = 48; dash.pups[0].y = G.GY;
  G.step(dash, 1 / 60, {});
  assert.ok(dash.stats.treats >= 1);

  const bell = G.create(3, { inu: true });
  bell.phase = 'go'; bell.kind = 'platform'; bell.roundLen = 30;
  bell.bell = { x: 48, y: G.GY };
  bell.pups[0].x = 48; bell.pups[0].y = G.GY;
  G.step(bell, 1 / 60, {});
  assert.equal(bell.stats.bells, 1);
  assert.ok(bell.howl > 0);

  const end = G.create(4);
  end.clock = 0.01;
  G.step(end, 1 / 60, {});
  assert.equal(end.over, true);

  const live = G.create(9);
  for (let i = 0; i < 600; i++) G.step(live, 1 / 60, G.bot(live));
  assert.equal(Number.isFinite(live.pups[0].x), true);
  assert.ok(live.clock < G.MATCH_SECS);
  G.draw({ fillRect() {}, fillText() {}, save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, fillStyle: '', font: '', textAlign: '', textBaseline: '', globalAlpha: 1 }, live);
});
