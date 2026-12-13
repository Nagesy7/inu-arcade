import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Ghost from '../src/core/ghost.js';
import * as Friends from '../src/core/friends.js';
import * as MET from '../src/core/meta.js';
import * as Assist from '../src/core/assist.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('ghost link: pack and parse a stored replay, reject anything else', () => {
  const rle = MET.encode([0, 0, 16, 16, 18]);
  const id = Ghost.pack({ game: 'roofline-ruff', initials: 'zac', score: 420, mode: 'classic', seed: 9, mod: null, rle });
  assert.ok(id.startsWith('g1.roofline-ruff.ZAC.420.classic.9.-.'));
  const g = Ghost.parse(id);
  assert.equal(g.game, 'roofline-ruff');
  assert.equal(g.initials, 'ZAC');
  assert.equal(g.score, 420);
  assert.equal(g.mode, 'classic');
  assert.equal(g.seed, 9);
  assert.equal(g.mod, null);
  assert.deepEqual(g.masks, [0, 0, 16, 16, 18]);
  const mod = MET.MODIFIERS[0];
  const id2 = Ghost.pack({ game: 'yip-crown', initials: 'pup', score: 15, mode: 'inu', seed: 3, mod, rle });
  assert.equal(Ghost.parse(id2).mod.id, mod.id);
  for (const bad of ['', 'nope', 'g1.short', 'ghost', id.slice(0, 10), 'g1.nope.ZZ.1.classic.1.-.0', id.replace('classic', 'turbo')]) {
    assert.equal(Ghost.parse(bad), null, bad);
  }
  assert.equal(Ghost.parse(id.replace('roofline-ruff', 'not a game')), null);
  assert.equal(Ghost.pack({ game: 'roofline-ruff', initials: 'ZAC', score: 1, mode: 'classic', seed: 1, rle: '' }), null);
});

test('friends: local list, code or initials, filter drops house rows and wallets', () => {
  assert.equal(Friends.KEY, 'inuarcade.friends.v1');
  const code = Friends.codeFor('zac');
  assert.equal(code.length, 5);
  assert.equal(Friends.codeFor('ZAC'), code);
  assert.deepEqual(Friends.parseToken('zac').initials, 'ZAC');
  assert.equal(Friends.parseToken(code).initials, 'ZAC');
  assert.equal(Friends.parseToken('ZAC00'), null);
  assert.equal(Friends.parseToken('AB'), null);
  const s = mem();
  s.setItem('inuarcade.scores.v2', '{"keep":1}');
  const added = Friends.add(s, 'zac');
  assert.equal(added.ok, true);
  assert.equal(Friends.add(s, code).list.length, 1);
  assert.equal(Friends.add(s, 'nope').ok, false);
  assert.equal(s.getItem('inuarcade.scores.v2'), '{"keep":1}');
  const rows = Friends.filterRows([
    { name: 'ZAC', score: 10, wallet: 'secret-wallet', house: false },
    { name: 'ZAC', score: 99, house: true },
    { name: 'DOG', score: 3, house: false },
  ], Friends.load(s));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].score, 10);
  assert.equal(rows[0].wallet, undefined);
  assert.equal(Friends.remove(s, 'ZAC').length, 0);
  s.setItem(Friends.KEY, '{bad');
  assert.deepEqual(Friends.load(s), []);
  assert.doesNotMatch(readFileSync(new URL('../src/core/friends.js', import.meta.url), 'utf8'), /fetch\(/);
});

test('ghost notice is on the how-to card so a first launch is not covered', () => {
  assert.equal(Ghost.notice(null), null);
  assert.equal(Ghost.notice({}), null);
  assert.deepEqual(Ghost.notice({ ghostMiss: true }), { kind: 'miss', text: 'ghost not found' });
  assert.deepEqual(Ghost.notice({ ghostMiss: true, challenge: { initials: 'ZAC', score: 420 } }).kind, 'miss');
  assert.deepEqual(Ghost.notice({ challenge: { initials: 'ZAC', score: 420 } }), { kind: 'race', text: 'RACE ZAC 420' });
  assert.equal(Ghost.notice({ challenge: { initials: 'ZAC', score: 420 }, challengeOff: true }), null);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(main, /paintGhostNotice/);
  assert.match(main, /Ghost\.notice/);
  assert.match(main, /ghost not found/);
  assert.match(main, /RACE /);
  assert.match(html, /id="howto-ghost"/);
  assert.match(css, /\.howto-card \.ghost\.miss\{[^}]*#3a1020/);
  assert.match(css, /\.howto-card \.ghost\.race\{[^}]*#10283a/);
});

test('challenge runs post like any other run; assist still never posts', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
  assert.match(main, /ghost not found/);
  assert.match(main, /Assist\.settle\(/);
  assert.match(main, /if \(plan\.board && entry\) S\.postScore/);
  assert.match(main, /plan\.prize && w\?\.submitScore/);
  assert.match(ui, /data-w="friends"/);
  assert.match(ui, /Friends\.filterRows/);
  assert.match(ui, /who !== 'friends'\) fillServerBoard/);
  assert.equal(Assist.settle({ assist: true }).board, false);
  assert.equal(Assist.settle({ assist: true }).ghost, false);
  assert.equal(Assist.settle({ assist: false, freePlay: true }).board, true);
  assert.equal(Assist.settle({ assist: false, freePlay: true }).prize, false);
  assert.equal(Assist.applies({ getItem: () => '1' }, 'roofline-ruff'), false);
  assert.equal(Assist.applies({ getItem: () => '1' }, 'yip-crown'), false);
});
