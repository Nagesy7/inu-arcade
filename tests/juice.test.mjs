import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as J from '../src/core/juice.js';
import { playJingle } from '../src/core/audio.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('juice: new key, short pulses, reduced motion and a missing vibrate API', () => {
  assert.equal(J.JUICE_KEY, 'inuarcade.juice.v1');
  assert.deepEqual(J.load(mem()), { shake: true, haptics: true });
  const s = mem();
  s.setItem('inuarcade.settings.v1', '{"joystick":false}');
  const saved = J.save(s, { shake: false, haptics: true });
  assert.deepEqual(saved, { shake: false, haptics: true });
  assert.equal(s.getItem('inuarcade.settings.v1'), '{"joystick":false}');
  assert.equal(J.shakeOn(saved, false), false);
  assert.equal(J.shakeOn({ shake: true }, true), false);
  assert.equal(J.shakeOn({ shake: true }, false), true);
  for (const pat of Object.values(J.PULSES)) {
    assert.ok(pat.length <= 3);
    assert.ok(pat.every((n) => n > 0 && n <= 40));
  }
  const calls = [];
  const nav = { vibrate(p) { calls.push(p); return true; } };
  assert.equal(J.pulse('hit', { haptics: true, reduced: false, now: 1000, nav }), true);
  assert.deepEqual(calls[0], J.PULSES.hit);
  assert.equal(J.pulse('chomp', { haptics: true, reduced: false, now: 1020, nav }), false);
  assert.equal(J.pulse('pow', { haptics: true, reduced: true, now: 2000, nav }), false);
  assert.equal(J.pulse('pow', { haptics: false, reduced: false, now: 3000, nav }), false);
  assert.equal(J.pulse('blip', { haptics: true, reduced: false, now: 4000, nav }), false);
  assert.equal(J.pulse('hit', { haptics: true, reduced: false, now: 5000, nav: {} }), false);
  assert.equal(calls.length, 1);
  assert.equal(J.hitHold(['hit'], { shake: true, reduced: false }), 2);
  assert.equal(J.hitHold(['hop', 'pow'], { shake: true, reduced: false }), 0);
  assert.equal(J.hitHold(['die', 'hit'], { shake: false, reduced: false }), 0);
  assert.equal(J.hitHold(['boom'], { shake: true, reduced: true }), 0);
  for (const n of Object.values(J.HIT_STOP)) assert.ok(n <= 3 && n >= 1);
  assert.doesNotThrow(() => playJingle('zoomie-goals'));
  assert.doesNotThrow(() => playJingle('kibble-chomp'));
});

test('how-to cards keep inner padding so copy cannot sit on the bezel', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(css, /#howto\{[^}]*padding:\s*8px/);
  assert.match(css, /\.howto-card\{[^}]*padding:\s*12px 14px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});
