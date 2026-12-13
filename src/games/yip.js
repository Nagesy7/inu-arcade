// Yip Crown (working name; rename via NAME). Original single-player yard elimination.
// You and three AI pups play short rounds: a shrinking plank, a treat dash, and a bone-dodge.
// Last pup in the yard takes the crown, then a new pack arrives. Classic, Inu and Daily.
// Joystick moves. A jumps. B bumps, dashes or ducks. Inu: a biscuit bell freezes the pack.
import { blank, edge, pre, hurt, pop, fx, shiba, bone, label, rand } from './kit.js';
import { clouds, fence, kennel, grass } from './scenery.js';

export const NAME = 'Yip Crown';
export const META = {
  id: 'yip-crown', title: NAME.toUpperCase(), short: 'YIP', color: '#f2c14e', buttons: 2, freePlay: true,
  verse: { district: 'yip-yard', spawn: 'door-yip-crown' },
  blurb: 'Short yard rounds against three pups. Last pup in the yard takes the crown.',
  controls: 'Stick moves. A jumps. B bumps, dashes or ducks.',
  inuMove: 'BISCUIT BELL: grab the bell. The other pups freeze for a moment.',
  classicNote: 'Shrinking plank, treat dash, then dodge the bones. Three lives. A new pack after a crown.',
};
export const W = 256, H = 256, GY = 200, MATCH_SECS = 150, LIVES = 3;
const NEXT = { platform: 'dash', dash: 'dodge', dodge: 'platform' };
const KIND_NAME = { platform: 'SHRINK YARD', dash: 'TREAT DASH', dodge: 'DODGE BONES' };
const COATS = ['#e8892e', '#f3e6cc', '#c9452a', '#8a5a3c'];
const PUP_NAMES = ['YOU', 'BEAN', 'NUG', 'DOT'];

export function create(seed = 1, opts = {}) {
  const s = blank(META.id, seed, opts, { lives: LIVES, level: 1 });
  s.clock = MATCH_SECS; s.kind = 'platform'; s.phase = 'banner'; s.banner = 0.7; s.roundT = 0; s.roundLen = 12;
  s.plat = 200; s.howl = 0; s.bell = null;
  s.pups = PUP_NAMES.map((name, i) => ({ name, ai: i > 0, x: 40 + i * 52, y: GY, vx: 0, vy: 0, face: 1, out: false, got: 0, cd: 0, duck: 0, dash: 0, coat: COATS[i] }));
  s.treats = Array.from({ length: 5 }, () => ({ x: 0, y: GY - 8, on: false, t: 0 }));
  s.balls = Array.from({ length: 3 }, () => ({ x: 0, y: GY - 8, vx: 0, on: false }));
  s.stats = { wins: 0, bumps: 0, bells: 0, crowns: 0, treats: 0 };
  return s;
}

function beginRound(s) {
  const xs = [46, 92, 158, 214];
  for (let i = 0; i < s.pups.length; i++) {
    const p = s.pups[i];
    p.x = xs[i]; p.y = GY; p.vx = 0; p.vy = 0; p.out = false; p.got = 0; p.cd = 0; p.duck = 0; p.dash = 0; p.face = i < 2 ? 1 : -1;
  }
  s.plat = 206; s.roundT = 0; s.howl = 0; s.phase = 'go';
  s.roundLen = s.kind === 'dash' ? 14 : 12;
  for (const t of s.treats) t.on = false;
  for (const b of s.balls) b.on = false;
  s.bell = null;
  if (s.kind === 'dash') {
    for (let i = 0; i < s.treats.length; i++) { const t = s.treats[i]; t.on = true; t.x = 28 + ((s.rnd() * 200) | 0); t.y = GY - 6; t.t = 0; }
  } else if (s.kind === 'dodge') {
    for (let i = 0; i < s.balls.length; i++) {
      const b = s.balls[i]; b.on = true; b.x = 20 + i * 70; b.y = GY - 8; b.vx = (70 + s.level * 10) * (i % 2 ? -1 : 1);
    }
  }
  if (s.inu) s.bell = { x: rand(s, 70, 186), y: GY - 6 };
}

function nearest(s, p) {
  let best = null, bd = 1e9;
  for (const o of s.pups) {
    if (o === p || o.out) continue;
    const d = Math.abs(o.x - p.x) + Math.abs(o.y - p.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function shove(s, a, b) {
  const dir = b.x >= a.x ? 1 : -1;
  b.x = Math.max(16, Math.min(240, b.x + dir * 26));
  b.vx = dir * 90; a.cd = 0.42;
  if (!a.ai) { s.stats.bumps++; s.score += 30; }
  s.ev.push('hit'); fx(s, b.x, b.y - 10, '#fbf1e0', 5);
}

function wishAI(s, p, i) {
  if (s.howl > 0) return { dir: 0, jump: false, act: false };
  if (s.kind === 'platform') {
    const mid = 128 + Math.sin(s.t * 1.3 + i) * 8;
    return { dir: p.x < mid - 4 ? 1 : p.x > mid + 4 ? -1 : 0, jump: false, act: s.frame % 64 === i * 9 };
  }
  if (s.kind === 'dash') {
    let best = null, bd = 1e9;
    for (const t of s.treats) if (t.on) { const d = Math.abs(t.x - p.x); if (d < bd) { bd = d; best = t; } }
    if (!best) return { dir: 0, jump: false, act: false };
    return { dir: best.x < p.x - 5 ? -1 : best.x > p.x + 5 ? 1 : 0, jump: false, act: bd < 48 };
  }
  let ball = null, bd = 1e9;
  for (const b of s.balls) if (b.on) { const d = Math.abs(b.x - p.x); if (d < bd) { bd = d; ball = b; } }
  if (ball && bd < 30) return { dir: ball.vx >= 0 ? -1 : 1, jump: bd < 16, act: bd < 20 };
  return { dir: (s.frame + i * 20) % 80 < 40 ? 1 : -1, jump: false, act: false };
}

function movePup(s, p, dir, jump, act, dt) {
  if (p.out) return;
  if (p.cd > 0) p.cd -= dt;
  if (p.duck > 0) p.duck -= dt;
  if (p.dash > 0) p.dash -= dt;
  if (jump && p.y >= GY - 0.6) { p.vy = -280; s.ev.push('hop'); }
  if (act && p.cd <= 0) {
    if (s.kind === 'dash') { p.dash = 0.22; p.cd = 0.5; if (!p.ai) s.ev.push('dash'); }
    else if (s.kind === 'dodge') { p.duck = 0.28; p.cd = 0.32; }
    else {
      const o = nearest(s, p);
      if (o && Math.abs(o.x - p.x) < 18 && Math.abs(o.y - p.y) < 18) shove(s, p, o);
      else p.cd = 0.18;
    }
  }
  const spd = (p.dash > 0 ? 148 : 76) * (1 + (s.level - 1) * 0.05);
  if (s.howl > 0 && p.ai) dir = 0;
  p.vx = (dir || 0) * spd;
  if (dir) p.face = dir;
  p.vy += 980 * dt;
  p.x = Math.max(14, Math.min(242, p.x + p.vx * dt));
  p.y += p.vy * dt;
  if (p.y >= GY) { p.y = GY; p.vy = 0; }
  if (s.kind === 'platform' && p.y >= GY - 0.4) {
    const left = 128 - s.plat / 2, right = 128 + s.plat / 2;
    if (p.x < left + 2 || p.x > right - 2) p.out = true;
  }
}

function endRound(s) {
  if (s.phase !== 'go' || s.over) return;
  const me = s.pups[0], ais = [s.pups[1], s.pups[2], s.pups[3]];
  if (me.out) { if (hurt(s)) return; }
  else {
    let won = false;
    if (s.kind === 'dash') {
      let best = 0; for (const p of s.pups) if (p.got > best) best = p.got;
      won = me.got > 0 && me.got >= best;
    } else won = s.kind === 'dodge' ? !me.out : ais.some((p) => p.out);
    s.score += s.kind === 'dash' ? 40 : 120;
    if (won) { s.stats.wins++; s.score += 80; s.ev.push('home'); }
  }
  if (!s.over && ais.every((p) => p.out)) {
    s.stats.crowns++; s.score += 400; s.level++; s.ev.push('pow'); pop(s, 128, 80, 'CROWN', '#f2c14e');
  }
  s.kind = NEXT[s.kind] || 'platform';
  s.phase = 'banner'; s.banner = 0.65; s.roundT = 0;
}

export function step(s, dt, inp = {}) {
  if (!pre(s, dt)) return;
  s.clock -= dt;
  if (s.clock <= 0) { s.clock = 0; s.over = true; s.why = 'full time'; s.ev.push('bell'); return; }
  if (s.phase === 'banner') { s.banner -= dt; if (s.banner <= 0) beginRound(s); return; }
  if (s.howl > 0) s.howl -= dt;
  if (s.kind === 'platform') s.plat = Math.max(52, 206 - s.roundT * 11);
  const e = edge(s, inp), me = s.pups[0];
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  movePup(s, me, dir, e.a || e.up, !!e.b, dt);
  for (let i = 1; i < 4; i++) {
    const p = s.pups[i]; if (p.out) continue;
    const w = wishAI(s, p, i);
    movePup(s, p, w.dir, w.jump && p.y >= GY - 0.6, w.act, dt);
  }
  if (s.kind === 'dash') {
    for (const t of s.treats) {
      if (!t.on) { t.t -= dt; if (t.t <= 0) { t.on = true; t.x = 24 + s.rnd() * 200; } continue; }
      for (const p of s.pups) {
        if (p.out || Math.abs(p.x - t.x) > 12 || Math.abs(p.y - t.y) > 16) continue;
        t.on = false; t.t = 0.85; p.got++;
        if (!p.ai) { s.stats.treats++; s.score += 20; s.ev.push('pow'); pop(s, t.x, t.y - 10, '+20', '#ff9ad0'); fx(s, t.x, t.y, '#ff9ad0', 4); }
      }
    }
  } else if (s.kind === 'dodge') {
    for (const b of s.balls) {
      if (!b.on) continue;
      b.x += b.vx * dt;
      if (b.x < 12 || b.x > 244) b.vx *= -1;
      for (const p of s.pups) {
        if (p.out || p.duck > 0 || p.y < GY - 12) continue;
        if (Math.abs(p.x - b.x) < 10) p.out = true;
      }
    }
  }
  if (s.bell && !me.out && Math.abs(me.x - s.bell.x) < 14 && Math.abs(me.y - s.bell.y) < 22) {
    s.bell = null; s.howl = 1.25; s.stats.bells++; s.score += 50; s.ev.push('pow'); pop(s, me.x, me.y - 20, 'BELL', '#f2c14e');
  }
  s.roundT += dt;
  if (me.out || s.roundT >= s.roundLen) endRound(s);
}

export function bot(s) {
  if (s.phase !== 'go') return {};
  const me = s.pups[0]; if (me.out) return {};
  if (s.bell && s.kind !== 'dodge' && Math.abs(s.bell.x - me.x) > 8) return s.bell.x > me.x ? { right: true } : { left: true };
  if (s.kind === 'platform') {
    if (me.x < 118) return { right: true };
    if (me.x > 138) return { left: true };
    if (s.frame % 45 === 0) return { b: true };
    return {};
  }
  if (s.kind === 'dash') {
    let best = null, bd = 1e9;
    for (const t of s.treats) if (t.on) { const d = Math.abs(t.x - me.x); if (d < bd) { bd = d; best = t; } }
    if (!best) return {};
    const o = { b: bd < 36 };
    if (best.x < me.x - 4) o.left = true; else if (best.x > me.x + 4) o.right = true;
    return o;
  }
  let ball = null, bd = 1e9;
  for (const b of s.balls) if (b.on) { const d = Math.abs(b.x - me.x); if (d < bd) { bd = d; ball = b; } }
  if (ball && bd < 26) return { a: true, b: true, left: ball.vx > 0, right: ball.vx <= 0 };
  return { right: s.frame % 50 < 25, left: s.frame % 50 >= 25 };
}

export const ghostPos = (g) => ({ x: g.pups[0].x, y: g.pups[0].y - 14 });
export const applySkin = (s, skins = []) => { s.skin = skins.includes('gold') ? 'gold' : skins.includes('neon') ? 'neon' : null; return s; };

export function draw(ctx, s) {
  ctx.fillStyle = '#1a1438'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#243058'; ctx.fillRect(0, 28, W, 70);
  clouds(ctx, W, s.t * 18, 36, '#3a4a78');
  ctx.fillStyle = '#f6e7b8'; ctx.fillRect(W - 34, 34, 7, 7); ctx.fillRect(W - 32, 32, 3, 2);
  for (let i = 0; i < 3; i++) kennel(ctx, 18 + i * 78, 86);
  ctx.fillStyle = '#6a8a4a'; ctx.fillRect(0, 98, W, H - 98);
  fence(ctx, W, 100, s.t * 8);
  ctx.fillStyle = '#c4a574'; ctx.fillRect(0, 98, W, 8); ctx.fillRect(0, 98, 6, GY - 98); ctx.fillRect(W - 6, 98, 6, GY - 98);
  ctx.fillStyle = '#2f6a40'; ctx.fillRect(8, GY, W - 16, H - GY);
  grass(ctx, W, GY + 4, s.t * 12);
  if (s.kind === 'platform' || s.phase === 'banner') {
    const w = s.plat, x = 128 - w / 2;
    ctx.fillStyle = '#a86838'; ctx.fillRect(x, GY - 6, w, 8);
    ctx.fillStyle = '#6a4024'; ctx.fillRect(x, GY + 2, w, 3);
  }
  for (const t of s.treats) if (t.on) bone(ctx, t.x - 4, t.y - 4);
  for (const b of s.balls) if (b.on) {
    ctx.fillStyle = '#f7f1e4'; ctx.fillRect(b.x - 4, b.y - 3, 8, 6);
    ctx.fillStyle = '#e2b15a'; ctx.fillRect(b.x - 2, b.y - 1, 3, 2);
  }
  if (s.bell) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(s.bell.x - 4, s.bell.y - 5, 8, 7); ctx.fillStyle = '#1a1424'; ctx.fillRect(s.bell.x - 1, s.bell.y - 1, 2, 3); }
  for (const p of s.pups) {
    if (p.out) { ctx.globalAlpha = 0.35; }
    const coat = !p.ai && s.skin === 'gold' ? '#f2c14e' : !p.ai && s.skin === 'neon' ? '#7ef0ff' : p.coat;
    shiba(ctx, p.x, p.duck > 0 ? p.y + 3 : p.y, { face: p.face, coat, s: p.duck > 0 ? 0.75 : 0.72 });
    ctx.globalAlpha = 1;
    if (!p.out && p.ai === false && s.howl > 0) { ctx.fillStyle = '#7ef0ff'; ctx.fillRect(p.x - 8, p.y - 22, 16 * Math.min(1, s.howl / 1.25), 2); }
  }
  const left = Math.max(0, Math.ceil(s.clock)), mm = Math.floor(left / 60), ss = left % 60;
  label(ctx, mm + ':' + String(ss).padStart(2, '0'), 8, 24, '#fbf1e0', 8);
  label(ctx, 'LV' + s.level, W - 8, 24, '#f2c14e', 6, 'right');
  if (s.phase === 'banner') {
    ctx.fillStyle = '#000000aa'; ctx.fillRect(28, 108, 200, 28);
    label(ctx, KIND_NAME[s.kind] || 'YARD', 128, 116, '#f2c14e', 8, 'center');
  }
}

export function marquee(ctx, sx, sy) {
  ctx.fillStyle = '#2f6a40'; ctx.fillRect(sx, sy + 14, 30, 8);
  ctx.fillStyle = '#a86838'; ctx.fillRect(sx + 6, sy + 12, 18, 3);
  ctx.fillStyle = '#e8892e'; ctx.fillRect(sx + 4, sy + 6, 5, 6);
  ctx.fillStyle = '#f3e6cc'; ctx.fillRect(sx + 18, sy + 7, 5, 5);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(sx + 12, sy + 2, 4, 3);
}
