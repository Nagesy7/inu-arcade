// Zoomie Goals (working name; rename via NAME). Original Inu score attack: a Shiba dribbles a kibble
// ball past FUD-bot defenders into a kennel. One 2.5 minute attack. Joystick, A kick/pass, B dash.
// Names, pitch, bots and rules are Inu-made. Not a licensed football game.
import { blank, edge, pre, hurt, fx, pop, shiba, bone, label } from './kit.js';
import { clouds, stands, grass } from './scenery.js';

export const NAME = 'Zoomie Goals';
export const META = {
  id: 'zoomie-goals', title: NAME.toUpperCase(), short: 'ZOOM', color: '#3dba6a', buttons: 2, freePlay: true,
  verse: { district: 'kibble-pitch', spawn: 'door-zoomie-goals' },
  blurb: 'Dribble a kibble ball past FUD-bot defenders and into the kennel. Two and a half minutes.',
  controls: 'Stick moves. Up jumps. A kicks or passes (hold, then let go, for a harder kick). B dashes.',
  inuMove: 'THROUGH-BALL: hold A, then let go. The kibble slips past a FUD-bot. A treat drops in after each goal.',
  classicNote: 'A 2.5 minute score attack. Three lives. FUD-bots wind up, then lunge. A tap toward your packmate is a pass.',
};
export const W = 256, H = 256, GY = 190, GOAL_X = 232, MATCH_SECS = 150, LIVES = 3;

export function create(seed = 1, opts = {}) {
  const s = blank(META.id, seed, opts, { lives: LIVES, level: 1 });
  s.clock = MATCH_SECS; s.charge = 0; s._a = false; s.treat = null;
  s.p = { x: 42, y: GY, vx: 0, vy: 0, face: 1, dash: 0, dashCd: 0 };
  s.mate = { x: 86, y: GY, face: 1, hold: 0 };
  s.ball = { x: 54, y: GY - 8, vx: 0, vy: 0, owner: 'p', through: 0, homing: 0, fromPass: false, wasThrough: false };
  s.bots = [128, 168, 206].map((home, i) => ({ x: home, y: GY, home, st: 'patrol', t: 0.25 * i, face: -1 }));
  s.stats = { goals: 0, passes: 0, dashes: 0, through: 0, treats: 0, tackles: 0, charged: 0 };
  return s;
}

function kickoff(s) {
  const p = s.p, b = s.ball;
  p.x = 42; p.y = GY; p.vx = 0; p.vy = 0; p.face = 1; p.dash = 0;
  s.mate.x = 86; s.mate.y = GY; s.mate.hold = 0; s.mate.face = 1;
  b.owner = 'p'; b.vx = 0; b.vy = 0; b.through = 0; b.homing = 0; b.fromPass = false; b.wasThrough = false;
  b.x = 54; b.y = GY - 8; s.charge = 0;
  for (let i = 0; i < s.bots.length; i++) { const bot = s.bots[i]; bot.x = bot.home; bot.y = GY; bot.st = 'patrol'; bot.t = 0.3 + i * 0.15; bot.face = -1; }
}

export function step(s, dt, inp = {}) {
  if (!pre(s, dt)) return;
  const e = edge(s, inp);
  movePlayer(s, dt, inp, e);
  const held = !!inp.a;
  if (held && s.ball.owner === 'p') s.charge = Math.min(0.45, s.charge + dt);
  if (s._a && !held) releaseKick(s);
  s._a = held;
  moveBall(s, dt);
  moveMate(s, dt);
  if (s.over) return;
  checkGoal(s);
  if (s.over) return;
  moveBots(s, dt);
  if (s.over) return;
  grabTreat(s);
  s.clock -= dt;
  if (s.clock <= 0) { s.clock = 0; s.over = true; s.why = 'full time'; s.ev.push('bell'); }
}

function movePlayer(s, dt, inp, e) {
  const p = s.p;
  if (e.b && p.dash <= 0 && p.dashCd <= 0) {
    p.dash = 0.16; p.dashCd = 0.85;
    if (inp.left) p.face = -1; else if (inp.right || !inp.left) p.face = p.face || 1;
    s.stats.dashes++; s.ev.push('dash');
  }
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.dash > 0) p.dash -= dt;
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (dir) p.face = dir;
  p.vx = (p.dash > 0 ? p.face : dir) * (p.dash > 0 ? 220 : 92);
  if (e.up && p.y >= GY - 0.6) { p.vy = -280; s.ev.push('hop'); }
  p.vy += 980 * dt;
  p.x = Math.max(16, Math.min(214, p.x + p.vx * dt));
  p.y += p.vy * dt;
  if (p.y >= GY) { p.y = GY; p.vy = 0; }
}

function releaseKick(s) {
  const p = s.p, b = s.ball, power = s.charge;
  s.charge = 0;
  if (b.owner !== 'p') return;
  const dx = s.mate.x - p.x;
  const through = !!(s.inu && power >= 0.22);
  const pass = !through && power < 0.16 && dx > 18 && dx < 120;
  b.owner = null; b.fromPass = pass; b.wasThrough = through; b.homing = 0;
  if (pass) {
    b.homing = 0.55; b.vx = Math.max(40, dx * 2.2); b.vy = -40; b.through = 0;
    s.stats.passes++; s.ev.push('blip');
  } else {
    const spd = 160 + Math.min(1, power / 0.4) * 160;
    b.vx = (p.face || 1) * spd; b.vy = -60 - power * 90; b.through = through ? 0.55 : 0;
    if (through) s.stats.charged++;
    s.ev.push('bark');
  }
  b.x = p.x + (p.face || 1) * 12; b.y = p.y - 10;
}

function moveMate(s, dt) {
  const m = s.mate, p = s.p;
  const want = Math.max(30, Math.min(188, p.x - 34));
  const step = Math.max(-80 * dt, Math.min(80 * dt, want - m.x));
  m.x += step; m.y = GY; m.face = 1;
  if (m.hold > 0) { m.hold -= dt; if (m.hold <= 0 && s.ball.owner === 'mate') shoot(s); }
}

function shoot(s) {
  const b = s.ball;
  b.owner = null; b.homing = 0; b.vx = 220; b.vy = -46; b.fromPass = true; b.x = s.mate.x + 12; b.y = s.mate.y - 8;
  s.ev.push('bark');
}

function moveBall(s, dt) {
  const b = s.ball, p = s.p, m = s.mate;
  if (b.through > 0) b.through = Math.max(0, b.through - dt);
  if (b.owner === 'p') { b.x = p.x + p.face * 11; b.y = p.y - 8; b.vx = p.vx; b.vy = 0; return; }
  if (b.owner === 'mate') { b.x = m.x + 11; b.y = m.y - 8; b.vx = 0; b.vy = 0; return; }
  if (b.homing > 0) {
    b.homing -= dt;
    const dx = m.x + 11 - b.x, dy = (m.y - 8) - b.y, d = Math.hypot(dx, dy) || 1;
    b.vx = (dx / d) * 170; b.vy = (dy / d) * 170;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (d < 12 || b.homing <= 0) { b.owner = 'mate'; b.homing = 0; m.hold = 0.34; s.ev.push('blip'); }
    return;
  }
  b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.y >= GY - 4) { b.y = GY - 4; b.vy *= -0.28; b.vx *= 0.94; if (Math.abs(b.vy) < 40) b.vy = 0; }
  if (b.x < 14) { give(s); return; }
  if (b.x > W - 8 && b.x < GOAL_X) { b.x = GOAL_X - 2; b.vx = -Math.abs(b.vx) * 0.4; }
  if (!b.owner && Math.abs(b.vx) < 80 && Math.hypot(b.x - (p.x + p.face * 11), b.y - (p.y - 8)) < 12) give(s);
}

function give(s) {
  const b = s.ball;
  b.owner = 'p'; b.vx = 0; b.vy = 0; b.through = 0; b.homing = 0; b.fromPass = false; b.wasThrough = false;
  b.x = s.p.x + s.p.face * 11; b.y = s.p.y - 8;
}

function checkGoal(s) {
  const b = s.ball;
  if (b.owner || b.homing > 0 || b.x < GOAL_X || b.y < 146 || b.y > GY || b.vx < 8) return;
  let pts = 200;
  if (b.fromPass) pts += 50;
  if (b.wasThrough) { pts += 100; s.stats.through++; }
  s.score += pts; s.stats.goals++; s.level = 1 + s.stats.goals;
  s.ev.push('home'); pop(s, 180, 120, 'GOAL +' + pts, '#f2c14e'); fx(s, b.x, b.y, '#f2c14e', 8); s.shake = 0.28;
  if (s.inu) s.treat = { x: 70, y: GY - 24 };
  kickoff(s);
}

function moveBots(s, dt) {
  const p = s.p, b = s.ball, mul = 1 + s.stats.goals * 0.08;
  for (const bot of s.bots) {
    bot.t -= dt;
    if (bot.st === 'patrol') {
      bot.x += Math.sin(s.t * 1.3 + bot.home * 0.02) * 22 * dt;
      bot.x += (bot.home - bot.x) * dt * 0.7;
      if (b.owner === 'p' && Math.abs(p.x - bot.x) < 72 && Math.abs(p.y - GY) < 20 && bot.t <= 0) {
        bot.st = 'wind'; bot.t = 0.36; bot.face = p.x < bot.x ? -1 : 1; s.ev.push('tell');
      }
    } else if (bot.st === 'wind') {
      if (bot.t <= 0) { bot.st = 'lunge'; bot.t = 0.24; }
    } else {
      bot.x += bot.face * 145 * mul * dt;
      if (bot.t <= 0) { bot.st = 'patrol'; bot.t = 0.45; }
    }
    bot.x = Math.max(48, Math.min(220, bot.x)); bot.y = GY;
    if (bot.st === 'lunge' && b.owner === 'p' && s.iframe <= 0 && Math.abs(bot.x - p.x) < 13 && p.y > GY - 24) {
      b.owner = null; b.homing = 0; b.fromPass = false; b.wasThrough = false; b.through = 0;
      b.vx = -110; b.vy = -80; b.x = p.x - 8; b.y = p.y - 10;
      s.stats.tackles++; s.why = 'tackled';
      const dead = hurt(s); p.vy = -150;
      if (dead) return;
    } else if (!b.owner && b.homing <= 0 && b.through <= 0 && Math.abs(bot.x - b.x) < 11 && Math.abs(bot.y - b.y) < 18) {
      b.vx = -160; b.vy = -50; s.ev.push('hit'); fx(s, b.x, b.y, '#fbf1e0', 4);
    }
  }
}

function grabTreat(s) {
  const t = s.treat; if (!t) return;
  if (Math.abs(s.p.x - t.x) < 14 && Math.abs(s.p.y - t.y) < 18) {
    s.treat = null; s.score += 50; s.stats.treats++; s.ev.push('pow'); pop(s, t.x, t.y - 10, '+50', '#ff9ad0');
  }
}

export function bot(s) {
  const o = {};
  const threat = s.bots.some((b) => b.x > s.p.x - 6 && b.x - s.p.x < 36 && b.st !== 'patrol');
  if (s.ball.owner === 'p') {
    if (s.p.x < 200) o.right = true;
    if (threat && s.p.dashCd <= 0) o.b = true;
    if (threat && s.p.y >= GY - 1) o.up = true;
    if (s.p.x > 96 && s.frame % 45 === 0) o.a = true;
  } else if (s.ball.x > s.p.x + 6) o.right = true;
  else if (s.ball.x < s.p.x - 6) o.left = true;
  return o;
}

export const ghostPos = (s) => ({ x: s.p.x, y: s.p.y - 10 });
export const applySkin = (s, skins = []) => { s.skin = skins.includes('gold') ? 'gold' : skins.includes('neon') ? 'neon' : null; return s; };

function drawBot(ctx, bot) {
  const x = bot.x, y = bot.y;
  ctx.fillStyle = bot.st === 'wind' ? '#ff5d73' : '#6b46d6';
  ctx.fillRect(x - 7, y - 16, 14, 12);
  ctx.fillStyle = '#1a1030'; ctx.fillRect(x - 5, y - 13, 3, 3); ctx.fillRect(x + 2, y - 13, 3, 3);
  ctx.fillStyle = '#d8ccf4'; ctx.fillRect(x - 1, y - 20, 2, 5); ctx.fillRect(x - 3, y - 22, 6, 2);
  ctx.fillStyle = '#3a2868'; ctx.fillRect(x - 5, y - 4, 4, 4); ctx.fillRect(x + 2, y - 4, 4, 4);
}

export function draw(ctx, s) {
  ctx.fillStyle = '#16143a'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#241c4e'; ctx.fillRect(0, 28, W, 118);
  clouds(ctx, W, s.t * 14, 34, '#3a3268');
  stands(ctx, W, 52, 28, s.t * 20);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(8, 48, 2, 8); ctx.fillRect(W - 12, 48, 2, 8);
  ctx.fillStyle = '#ff5d73'; ctx.fillRect(8, 46, 8, 4); ctx.fillStyle = '#7ec8ea'; ctx.fillRect(W - 18, 46, 8, 4);
  ctx.fillStyle = '#2c7a46'; ctx.fillRect(0, 146, W, H - 146);
  ctx.fillStyle = '#348a52'; for (let x = 0; x < W; x += 16) if ((x >> 4) % 2 === 0) ctx.fillRect(x, 146, 16, H - 146);
  grass(ctx, W, 148, s.t * 10);
  ctx.fillStyle = '#f4efe4'; ctx.fillRect(20, 152, 1, GY - 152); ctx.fillRect(GOAL_X, 150, 1, GY - 150);
  ctx.fillStyle = '#d7b07a'; ctx.fillRect(GOAL_X, 146, 4, GY - 146); ctx.fillRect(W - 8, 146, 4, GY - 146); ctx.fillRect(GOAL_X, 146, W - GOAL_X - 4, 4);
  ctx.fillStyle = '#f7f1e4'; for (let i = 0; i < 4; i++) ctx.fillRect(GOAL_X + 5, 154 + i * 8, 12, 1);
  for (const bot of s.bots) drawBot(ctx, bot);
  shiba(ctx, s.mate.x, s.mate.y, { face: 1, coat: '#f0d2a4', s: 0.85 });
  if (s.iframe <= 0 || (s.frame & 3) !== 0) shiba(ctx, s.p.x, s.p.y, { face: s.p.face, coat: s.skin === 'gold' ? '#f2c14e' : '#e8892e' });
  const b = s.ball;
  ctx.fillStyle = '#e2b15a'; ctx.fillRect(b.x - 4, b.y - 3, 8, 6);
  ctx.fillStyle = '#f8e7b4'; ctx.fillRect(b.x - 2, b.y - 2, 3, 2);
  ctx.fillStyle = '#8a5a28'; ctx.fillRect(b.x + 1, b.y, 2, 2);
  if (s.treat) bone(ctx, s.treat.x, s.treat.y);
  if (s.charge > 0.04) { ctx.fillStyle = s.inu && s.charge >= 0.22 ? '#7ef0ff' : '#f2c14e'; ctx.fillRect(s.p.x - 8, s.p.y - 24, 18 * (s.charge / 0.45), 2); }
  const left = Math.max(0, Math.ceil(s.clock)), mm = Math.floor(left / 60), ss = left % 60;
  label(ctx, mm + ':' + String(ss).padStart(2, '0'), 8, 24, '#fbf1e0', 8);
  label(ctx, 'KENNEL', GOAL_X - 2, 134, '#f2c14e', 5);
}

export function marquee(ctx, sx, sy) {
  ctx.fillStyle = '#2c7a46'; ctx.fillRect(sx, sy, 30, 22);
  ctx.fillStyle = '#d7b07a'; ctx.fillRect(sx + 24, sy + 4, 2, 16);
  ctx.fillStyle = '#e2b15a'; ctx.fillRect(sx + 14, sy + 12, 4, 3);
  ctx.fillStyle = '#e8892e'; ctx.fillRect(sx + 3, sy + 10, 6, 6);
  ctx.fillStyle = '#6b46d6'; ctx.fillRect(sx + 16, sy + 8, 5, 6);
}
