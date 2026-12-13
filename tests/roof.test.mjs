import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/games/roof.js';
import { FREE_IDS, PRIZE_IDS } from '../src/core/scores.js';
import * as EV from '../src/core/daily.js';
import * as R from '../src/core/rewards.js';
import { joyMode } from '../src/core/joystick.js';
import * as Stars from '../src/core/stars.js';

test('roofline ruff: free-play score attack, off the prize board, daily cycle and gold tiers', () => {
  assert.equal(G.NAME, 'Roofline Ruff');
  assert.equal(G.META.id, 'roofline-ruff');
  assert.equal(G.META.buttons, 2);
  assert.equal(G.META.freePlay, true);
  assert.equal(G.W, 256); assert.equal(G.H, 256);
  assert.ok(G.MATCH_SECS >= 120 && G.MATCH_SECS <= 180);
  assert.equal(G.LIVES, 3);
  assert.ok(FREE_IDS.includes('roofline-ruff'));
  assert.ok(!PRIZE_IDS.includes('roofline-ruff'));
  assert.ok(!EV.EVENT_GAMES.includes('roofline-ruff'));
  assert.equal(R.TICKET_TIERS['roofline-ruff'], undefined);
  const got = R.grant(R.newWallet(), 'roofline-ruff', 99999);
  assert.ok(got.bones <= R.RUN_BONE_CAP);
  assert.equal(got.tickets, 1);
  assert.equal(joyMode('roofline-ruff', true), '8way');
  assert.deepEqual(G.META.verse, { district: 'rooftop-park', spawn: 'door-roofline-ruff' });
  assert.deepEqual(Stars.GOALS['roofline-ruff'].map((g) => g.id), ['score', 'feat', 'inu']);
});

test('roofline ruff: jump, slide, vault, wall-jump, clock and a bot run', () => {
  const jump = G.create(1);
  G.step(jump, 1 / 60, { a: true });
  assert.ok(jump.p.vy < 0);

  const slide = G.create(2);
  G.step(slide, 1 / 60, { b: true });
  assert.equal(slide.stats.slides, 1);
  assert.ok(slide.p.slide > 0);

  const vault = G.create(3, { inu: true });
  vault.obs.push({ type: 'line', x: G.PX + 12, w: 10, h: 28, cleared: false, y: 0 });
  G.step(vault, 1 / 60, { a: true });
  assert.ok(vault.stats.vaults >= 1);
  assert.ok(vault.stats.perfect >= 1);
  assert.equal(vault.p.snap, 1);

  const wall = G.create(4);
  wall.p.y = G.GY - 8;
  wall.obs.push({ type: 'wall', x: G.PX + 4, w: 14, h: 64, cleared: false, y: 0 });
  G.step(wall, 1 / 60, { a: true });
  assert.ok(wall.stats.walls >= 1);

  const end = G.create(5);
  end.clock = 0.01;
  G.step(end, 1 / 60, {});
  assert.equal(end.over, true);

  const live = G.create(9);
  for (let i = 0; i < 600; i++) G.step(live, 1 / 60, G.bot(live));
  assert.equal(Number.isFinite(live.p.y), true);
  assert.ok(live.clock < G.MATCH_SECS);
  G.draw({ fillRect() {}, fillText() {}, save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, fillStyle: '', font: '', textAlign: '', textBaseline: '' }, live);
});
