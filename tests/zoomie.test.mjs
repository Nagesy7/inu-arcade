import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/games/zoomie.js';
import { FREE_IDS, PRIZE_IDS } from '../src/core/scores.js';
import * as EV from '../src/core/daily.js';
import * as R from '../src/core/rewards.js';
import { joyMode } from '../src/core/joystick.js';
import * as Stars from '../src/core/stars.js';

test('zoomie goals: free-play score attack, off the prize board and the daily cycle', () => {
  assert.equal(G.NAME, 'Zoomie Goals');
  assert.equal(G.META.id, 'zoomie-goals');
  assert.equal(G.META.buttons, 2);
  assert.equal(G.META.freePlay, true);
  assert.equal(G.W, 256); assert.equal(G.H, 256);
  assert.ok(G.MATCH_SECS >= 120 && G.MATCH_SECS <= 180);
  assert.equal(G.LIVES, 3);
  assert.ok(FREE_IDS.includes('zoomie-goals'));
  assert.ok(!PRIZE_IDS.includes('zoomie-goals'));
  assert.ok(!EV.EVENT_GAMES.includes('zoomie-goals'));
  assert.equal(R.TICKET_TIERS['zoomie-goals'], undefined);
  const w = R.newWallet();
  const got = R.grant(w, 'zoomie-goals', 99999);
  assert.ok(got.bones <= R.RUN_BONE_CAP);
  assert.equal(got.tickets, 1);
  assert.equal(joyMode('zoomie-goals', true), '8way');
  assert.deepEqual(G.META.verse, { district: 'kibble-pitch', spawn: 'door-zoomie-goals' });
  assert.deepEqual(Stars.GOALS['zoomie-goals'].map((g) => g.id), ['score', 'feat', 'inu']);
});

test('zoomie goals: dash, pass, shot, kennel and the clock', () => {
  const dash = G.create(1);
  G.step(dash, 1 / 60, { b: true, right: true });
  assert.equal(dash.stats.dashes, 1);
  assert.ok(dash.p.dash > 0);

  const pass = G.create(2);
  G.step(pass, 1 / 60, { a: true });
  G.step(pass, 1 / 60, {});
  assert.equal(pass.stats.passes, 1);
  assert.ok(pass.ball.homing > 0 || pass.ball.owner === 'mate');

  const shot = G.create(3, { inu: true });
  for (let i = 0; i < 18; i++) G.step(shot, 1 / 60, { a: true });
  G.step(shot, 1 / 60, {});
  assert.ok(shot.stats.charged >= 1);
  assert.ok(shot.ball.through > 0 || shot.ball.wasThrough);

  const goal = G.create(4);
  goal.ball.owner = null; goal.ball.x = 240; goal.ball.y = 170; goal.ball.vx = 40; goal.ball.vy = 0;
  G.step(goal, 1 / 60, {});
  assert.equal(goal.stats.goals, 1);
  assert.ok(goal.score >= 200);
  assert.equal(goal.over, false);

  const end = G.create(5);
  end.clock = 0.01;
  G.step(end, 1 / 60, {});
  assert.equal(end.over, true);

  const live = G.create(9);
  for (let i = 0; i < 600; i++) G.step(live, 1 / 60, G.bot(live));
  assert.equal(Number.isFinite(live.p.x), true);
  assert.ok(live.clock < G.MATCH_SECS);
});
