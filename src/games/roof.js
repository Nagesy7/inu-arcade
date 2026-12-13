// Roofline Ruff (working name; rename via NAME). Original Inu rooftop run: a Shiba vaults, wall-jumps
// and slides across kennel roofs and park obstacles. One 2.5 minute score attack.
// Joystick sets the speed. A jumps or vaults. B slides on the ground and dashes in the air.
// Not a licensed runner. Names, roofs and obstacles are Inu-made.
import { blank, edge, pre, hurt, fx, pop, shiba, bone, label, rand, pick } from './kit.js';
import { nightSky, skyline, kennel, grass, roofTiles, pigeon } from './scenery.js';

export const NAME = 'Roofline Ruff';
export const META = {
  id: 'roofline-ruff', title: NAME.toUpperCase(), short: 'RUFF', color: '#e07a3d', buttons: 2, freePlay: true,
  verse: { district: 'rooftop-park', spawn: 'door-roofline-ruff' },
  blurb: 'Vault, wall-jump and slide a Shiba across rooftops and the park. Two and a half minutes.',
  controls: 'Stick sets the speed. A jumps, vaults or wall-jumps. B slides, or dashes in the air.',
  inuMove: 'WAG SNAP: vault in the gold window and your jump comes back in the air.',
  classicNote: 'A 2.5 minute score attack. Three lives. Vault the laundry, wall-jump the kennel, slide the low gates.',
};
export const W = 256, H = 256, PX = 72, GY = 188, MATCH_SECS = 150, LIVES = 3;

export function create(seed = 1, opts = {}) {
  const s = blank(META.id, seed, opts, { lives: LIVES, level: 1 });
  s.clock = MATCH_SECS; s.speed = 112; s.dist = 0; s.next = 150; s.obs = [];
  s.p = { y: GY, vy: 0, slide: 0, dash: 0, dashCd: 0, jumps: 0, snap: 0, face: 1 };
  s.stats = { vaults: 0, walls: 0, slides: 0, dashes: 0, treats: 0, perfect: 0, hops: 0 };
  return s;
}

function take(s) {
  for (const o of s.obs) if (o.x + (o.w || 0) < -24) return o;
  if (s.obs.length >= 12) return null;
  const o = {}; s.obs.push(o); return o;
}

function spawn(s) {
  const o = take(s); if (!o) { s.next = 80; return; }
  const t = pick(s, ['bench', 'line', 'low', 'gap', 'wall', 'bird', 'bench', 'low', 'line']);
  o.type = t; o.cleared = false; o.got = false; o.x = W + 10; o.y = 0;
  if (t === 'gap') { o.w = rand(s, 32, 44); o.h = 30; }
  else if (t === 'wall') { o.w = 14; o.h = 64; }
  else if (t === 'line') { o.w = 10; o.h = 28; }
  else if (t === 'low') { o.w = 28; o.h = 12; }
  else if (t === 'bird') { o.w = 12; o.h = 8; o.y = GY - 18; }
  else { o.w = 26; o.h = 18; }
  if (s.rnd() < (s.inu ? 0.42 : 0.16)) {
    const b = take(s);
    if (b) { b.type = 'treat'; b.cleared = false; b.got = false; b.x = W + rand(s, 36, 70); b.y = GY - rand(s, 36, 58); b.w = 10; b.h = 8; }
  }
  s.next = rand(s, 156, 210);
}

function jump(s, e) {
  if (!e.a && !e.up) return;
  const p = s.p;
  let wall = null, vault = null;
  for (const o of s.obs) {
    if (o.cleared) continue;
    if (!wall && o.type === 'wall' && o.x < PX + 22 && o.x + o.w > PX - 8) wall = o;
    if (!vault && (o.type === 'line' || o.type === 'bench') && o.x > PX - 6 && o.x < PX + 32) vault = o;
  }
  if (wall && (e.a || e.up || s._h.a || s._h.up)) {
    p.vy = -360; p.jumps = 1; wall.cleared = true; s.stats.walls++; s.ev.push('hop'); return;
  }
  if (vault && p.y >= GY - 1) {
    const d = vault.x - PX;
    p.vy = -320; p.jumps = 1; vault.cleared = true; s.stats.vaults++;
    if (d >= 4 && d <= 28) { s.stats.perfect++; if (s.inu) p.snap = 1; s.ev.push('pow'); pop(s, PX, p.y - 28, 'SNAP', '#f2c14e'); }
    else s.ev.push('hop');
    return;
  }
  if (p.y >= GY - 1) { p.vy = -340; p.jumps = 1; s.stats.hops++; s.ev.push('hop'); return; }
  if (p.snap) { p.vy = -300; p.snap = 0; p.jumps = 2; s.ev.push('hop'); }
}

function overGap(s) {
  const x = PX + 6;
  for (const o of s.obs) if (o.type === 'gap' && !o.cleared && x > o.x + 2 && x < o.x + o.w - 2) return o;
  return null;
}

function hit(p, o) {
  if (o.cleared || o.type === 'gap' || o.type === 'treat') return false;
  const top = o.type === 'bird' ? o.y : GY - o.h;
  const head = p.y - (p.slide > 0 ? 7 : 16);
  if (PX + 12 < o.x || PX > o.x + o.w) return false;
  if (o.type === 'bird') {
    if (p.slide > 0) return false;
    return p.y > o.y && head < o.y + o.h;
  }
  if (o.type === 'low') {
    if (p.slide > 0 || p.y < top + 1) return false;
    return head < GY;
  }
  return p.y > top + 2;
}

export function step(s, dt, inp = {}) {
  if (!pre(s, dt)) return;
  const e = edge(s, inp), p = s.p;
  s.clock -= dt;
  if (s.clock <= 0) { s.clock = 0; s.over = true; s.why = 'full time'; s.ev.push('bell'); return; }
  if (e.b && p.y >= GY - 1 && p.slide <= 0) { p.slide = 0.34; s.stats.slides++; s.ev.push('dash'); }
  else if (e.b && p.y < GY - 1 && p.dashCd <= 0) { p.dash = 0.16; p.dashCd = 0.7; s.stats.dashes++; s.ev.push('dash'); }
  if (p.slide > 0) p.slide -= dt;
  if (p.dash > 0) p.dash -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  jump(s, e);
  let rate = inp.left ? 0.55 : inp.right ? 1.22 : 1;
  if (p.dash > 0) rate *= 1.65;
  const mv = s.speed * rate * dt;
  s.speed = Math.min(200, s.speed + 1.5 * dt);
  s.dist += mv; s.next -= mv;
  for (const o of s.obs) o.x -= mv;
  if (s.next <= 0) spawn(s);
  const gap = overGap(s);
  p.vy += 1100 * dt; p.y += p.vy * dt;
  if (p.y >= GY && !gap) { if (p.jumps) fx(s, PX, GY, '#fbf1e0', 3); p.y = GY; p.vy = 0; p.jumps = 0; }
  if (p.y > H + 6) {
    s.why = 'missed the roof';
    if (gap) gap.cleared = true;
    if (hurt(s)) return;
    p.y = GY; p.vy = 0; p.jumps = 0;
  }
  for (const o of s.obs) {
    if (o.type === 'treat' && !o.got && PX < o.x + 10 && PX + 14 > o.x && p.y - 16 < o.y + 8 && p.y > o.y - 6) {
      o.got = true; s.stats.treats++; s.ev.push('pow'); pop(s, o.x, o.y - 8, '+25', '#ff9ad0');
    } else if (hit(p, o) && s.iframe <= 0) {
      o.cleared = true; s.why = o.type === 'bird' ? 'a pigeon' : o.type === 'wall' ? 'the kennel wall' : 'a rooftop';
      if (hurt(s)) return;
      p.vy = -180;
    }
  }
  s.score = Math.floor(s.dist / 18) + s.stats.vaults * 40 + s.stats.walls * 70 + s.stats.slides * 25 + s.stats.dashes * 20 + s.stats.treats * 25 + s.stats.perfect * 80;
  s.level = 1 + Math.floor(s.dist / 2400);
}

export function bot(s) {
  const o = {};
  let next = null;
  for (const q of s.obs) {
    if (q.cleared || q.type === 'treat') continue;
    if (q.x + q.w > PX - 8 && q.x < PX + 78 && (!next || q.x < next.x)) next = q;
  }
  o.right = true;
  if (!next) return o;
  if ((next.type === 'low' || next.type === 'bird') && next.x < PX + 30 && next.x > PX + 6 && s.p.y >= GY - 1) o.b = true;
  else if (next.type === 'wall' && next.x < PX + 16) o.a = true;
  else if (next.type === 'gap' && next.x < PX + 22) o.a = true;
  else if ((next.type === 'line' || next.type === 'bench') && next.x < PX + 26 && next.x > PX - 4) o.a = true;
  return o;
}

export const ghostPos = (g, live) => {
  const dx = live ? (g.dist - live.dist) * 0.12 : 0;
  return { x: Math.max(8, Math.min(W - 16, PX + dx)), y: g.p.y - 10 };
};
export const applySkin = (s, skins = []) => { s.skin = skins.includes('gold') ? 'gold' : skins.includes('neon') ? 'neon' : null; return s; };

export function draw(ctx, s) {
  ctx.fillStyle = '#100c24'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1c1440'; ctx.fillRect(0, 28, W, 70);
  ctx.fillStyle = '#2a1c58'; ctx.fillRect(0, 98, W, GY - 98);
  nightSky(ctx, W, 90, s.dist);
  skyline(ctx, W, 118, s.dist, { step: 46, h0: 40, h1: 24, speed: 0.12, body: '#241848', roof: '#3a2868' });
  skyline(ctx, W, GY - 8, s.dist, { step: 38, h0: 28, h1: 16, speed: 0.4, body: '#3a2a55', roof: '#5a4030', win: '#ffb060', win2: '#7ec8ea' });
  for (let i = 0; i < 4; i++) {
    const x = ((i * 78 - s.dist * 0.55) % (W + 30) + W + 30) % (W + 30) - 16;
    kennel(ctx, x, GY - 22);
  }
  for (let i = 0; i < 3; i++) pigeon(ctx, ((i * 96 - s.dist * 0.7) % (W + 24) + W + 24) % (W + 24) - 8, 44 + i * 12, s.frame + i * 5);
  ctx.fillStyle = '#2a6a48'; ctx.fillRect(0, GY, W, H - GY);
  roofTiles(ctx, W, GY, s.dist);
  grass(ctx, W, GY + 8, s.dist * 1.15);
  if (s.inu) {
    for (const o of s.obs) {
      if (o.cleared || (o.type !== 'line' && o.type !== 'bench') || o.x < PX || o.x > PX + 90) continue;
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(o.x - 14, GY - 2, 10, 2); break;
    }
  }
  for (const o of s.obs) {
    if (o.x > W + 20 || o.x + o.w < -8) continue;
    if (o.type === 'gap') {
      ctx.fillStyle = '#120a22'; ctx.fillRect(o.x, GY, o.w, H - GY);
      ctx.fillStyle = '#4a3068'; ctx.fillRect(o.x, GY + 6, o.w, 2);
      ctx.fillStyle = '#7ec8ea'; ctx.fillRect(o.x + 4, GY + 14, 3, 2); ctx.fillRect(o.x + o.w - 10, GY + 20, 3, 2);
    } else if (o.type === 'treat' && !o.got) bone(ctx, o.x, o.y);
    else if (o.type === 'wall') {
      ctx.fillStyle = '#c4a574'; ctx.fillRect(o.x, GY - o.h, o.w, o.h);
      ctx.fillStyle = '#8a6238'; ctx.fillRect(o.x + 2, GY - o.h + 8, o.w - 4, 2); ctx.fillRect(o.x + 2, GY - 28, o.w - 4, 2);
      ctx.fillStyle = '#3a2a22'; ctx.fillRect(o.x + 3, GY - 22, 8, 14);
      ctx.fillStyle = '#7ec8ea'; ctx.fillRect(o.x + 4, GY - 20, 3, 3); ctx.fillRect(o.x + 8, GY - 20, 2, 3);
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(o.x + 1, GY - o.h + 2, o.w - 2, 3);
      ctx.fillStyle = '#6a4024'; ctx.fillRect(o.x + o.w - 3, GY - o.h - 6, 2, 6);
    } else if (o.type === 'line') {
      ctx.fillStyle = '#8a7a68'; ctx.fillRect(o.x, GY - o.h, 2, o.h);
      ctx.fillStyle = '#d7d0ea'; ctx.fillRect(o.x - 1, GY - o.h, 1, 4);
      ctx.fillStyle = '#ff9ad0'; ctx.fillRect(o.x - 7, GY - o.h + 5, 8, 4);
      ctx.fillStyle = '#7ec8ea'; ctx.fillRect(o.x + 1, GY - o.h + 11, 7, 3);
      ctx.fillStyle = '#fbf1e0'; ctx.fillRect(o.x - 5, GY - o.h + 16, 6, 3);
    } else if (o.type === 'low') {
      ctx.fillStyle = '#3a6a9a'; ctx.fillRect(o.x, GY - o.h, o.w, o.h);
      ctx.fillStyle = '#c4a574'; ctx.fillRect(o.x, GY - o.h - 3, 2, o.h + 3); ctx.fillRect(o.x + o.w - 2, GY - o.h - 3, 2, o.h + 3);
      ctx.fillStyle = '#7ec8ea'; ctx.fillRect(o.x + 4, GY - o.h + 2, 4, 3); ctx.fillRect(o.x + 12, GY - o.h + 2, 4, 3);
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(o.x + o.w / 2 - 1, GY - o.h - 5, 2, 3);
    } else if (o.type === 'bird') pigeon(ctx, o.x, o.y, s.frame);
    else if (o.type === 'bench') {
      ctx.fillStyle = '#a86838'; ctx.fillRect(o.x, GY - o.h, o.w, 4);
      ctx.fillStyle = '#e8c8a0'; ctx.fillRect(o.x + 2, GY - o.h + 1, o.w - 4, 1);
      ctx.fillStyle = '#6a4024'; ctx.fillRect(o.x + 2, GY - o.h + 4, 3, o.h - 4); ctx.fillRect(o.x + o.w - 5, GY - o.h + 4, 3, o.h - 4);
      ctx.fillStyle = '#c4523a'; ctx.fillRect(o.x + 8, GY - o.h - 3, 8, 3);
    }
  }
  const p = s.p;
  if (p.dash > 0) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(PX - 8, p.y - 8, 6, 2); ctx.fillRect(PX - 12, p.y - 4, 4, 2); }
  if (s.iframe <= 0 || (s.frame & 2) === 0) {
    const coat = s.skin === 'gold' ? '#f2c14e' : s.skin === 'neon' ? '#7ef0ff' : '#e8892e';
    shiba(ctx, PX + 8, p.slide > 0 ? p.y + 4 : p.y - 1, { face: 1, coat, s: p.slide > 0 ? 0.85 : 1 });
  }
  const left = Math.max(0, Math.ceil(s.clock)), mm = Math.floor(left / 60), ss = left % 60;
  label(ctx, mm + ':' + String(ss).padStart(2, '0'), 8, 24, '#fbf1e0', 8);
  label(ctx, 'ROOF', W - 8, 24, '#e07a3d', 6, 'right');
}

export function marquee(ctx, sx, sy) {
  ctx.fillStyle = '#2a6a48'; ctx.fillRect(sx, sy + 14, 30, 8);
  ctx.fillStyle = '#c4a574'; ctx.fillRect(sx + 16, sy + 4, 4, 12);
  ctx.fillStyle = '#ff9ad0'; ctx.fillRect(sx + 8, sy + 8, 6, 3);
  ctx.fillStyle = '#e8892e'; ctx.fillRect(sx + 2, sy + 10, 6, 5);
}
