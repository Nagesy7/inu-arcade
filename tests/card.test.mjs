import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_IDS } from '../src/core/scores.js';
import { GOAL_IDS } from '../src/core/stars.js';
import * as Card from '../src/core/card.js';

test('player card reads saves and the champion plaque is every star', () => {
  const stars = { coil: { score: 1, feat: 1 } };
  const db = {
    coil: [{ name: 'INU', score: 99, house: true, at: 1 }, { name: 'ZZZ', score: 40, at: 2 }],
    'coil@inu': [{ name: 'ZZZ', score: 12, at: 3 }, { name: 'AAA', score: 80, at: 4 }],
  };
  const purse = { ach: { daily: 1 }, played: { coil: 2, 'kibble-chomp': 5 }, bones: 9 };
  const snap = JSON.stringify({ stars, db, purse });
  const titles = { coil: 'Coil', 'kibble-chomp': 'Kibble Chomp' };
  const v = Card.view({ stars, db, purse, initials: 'zzz', titles });
  assert.equal(JSON.stringify({ stars, db, purse }), snap);
  assert.equal(v.stars, 2);
  assert.equal(v.starMax, GAME_IDS.length * GOAL_IDS.length);
  assert.equal(v.achievements, 1);
  assert.equal(v.favourite, 'Kibble Chomp');
  assert.equal(v.champion, false);
  const row = v.rows.find((r) => r.id === 'coil');
  assert.equal(row.stars, 2);
  assert.equal(row.best, 40);
  assert.equal(v.rows.length, GAME_IDS.length);
  const full = {};
  for (const id of GAME_IDS) full[id] = { score: 1, feat: 1, inu: 1 };
  assert.equal(Card.champion(full), true);
  assert.equal(Card.view({ stars: full, db, purse, initials: 'ZZZ', titles }).champion, true);
});
