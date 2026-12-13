// Shared Inu Verse backdrop bits. Fill-rects only, a handful per frame. No gameplay.
// scroll is pixels of world travel. Positions are deterministic so the layers do not flicker.

export function nightSky(ctx, W, horizon, scroll) {
  const par = scroll * 0.08;
  ctx.fillStyle = '#f6e7b8';
  ctx.fillRect(W - 36, 28, 8, 8);
  ctx.fillRect(W - 34, 26, 4, 2);
  ctx.fillRect(W - 34, 36, 4, 2);
  ctx.fillRect(W - 38, 30, 2, 4);
  ctx.fillRect(W - 28, 30, 2, 4);
  ctx.fillStyle = '#e6d090';
  ctx.fillRect(W - 32, 30, 2, 2);
  const span = Math.max(12, horizon - 30);
  for (let i = 0; i < 16; i++) {
    const x = ((i * 41 - par) % (W + 8) + (W + 8)) % (W + 8) - 4;
    const y = 32 + ((i * 17) % span);
    ctx.fillStyle = i % 4 === 0 ? '#fbf1e0' : '#9a8ad0';
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, 1);
  }
}

export function skyline(ctx, W, base, scroll, opt = {}) {
  const step = opt.step || 34;
  const body = opt.body || '#2a2058';
  const roof = opt.roof || '#3a2868';
  const win = opt.win || '#f2c14e';
  const win2 = opt.win2 || '#7ec8ea';
  const par = scroll * (opt.speed || 0.22);
  const n = Math.ceil(W / step) + 2;
  for (let i = -1; i < n; i++) {
    const x = Math.round(i * step - (((par % step) + step) % step));
    const h = (i & 1) ? (opt.h0 || 32) : (opt.h1 || 18);
    const w = i % 3 === 0 ? 20 : 14;
    ctx.fillStyle = body;
    ctx.fillRect(x, base - h, w, h);
    ctx.fillStyle = roof;
    ctx.fillRect(x - 1, base - h - 3, w + 2, 4);
    if (i % 3 === 0) ctx.fillRect(x + w / 2 - 1, base - h - 8, 2, 6);
    ctx.fillStyle = i % 2 ? win : win2;
    const rows = Math.max(1, (h / 10) | 0);
    for (let r = 0; r < rows; r++) {
      ctx.fillRect(x + 3, base - h + 4 + r * 8, 2, 2);
      if (w > 16) ctx.fillRect(x + w - 6, base - h + 4 + r * 8, 2, 2);
    }
  }
}

export function clouds(ctx, W, scroll, y, col = '#d8eef8') {
  const par = scroll * 0.12;
  ctx.fillStyle = col;
  for (let i = 0; i < 5; i++) {
    const x = ((i * 70 - par) % (W + 48) + (W + 48)) % (W + 48) - 28;
    const yy = y + (i % 3) * 12;
    ctx.fillRect(x, yy, 22, 4);
    ctx.fillRect(x + 4, yy - 3, 12, 3);
  }
}

export function hills(ctx, W, base, scroll, col = '#1e4a38') {
  const par = scroll * 0.35;
  ctx.fillStyle = col;
  for (let i = -1; i < 9; i++) {
    const x = Math.round(i * 36 - (((par % 36) + 36) % 36));
    ctx.fillRect(x, base - 8 - (Math.abs(i) % 3) * 4, 26, 12);
    ctx.fillRect(x + 6, base - 14 - (Math.abs(i) % 2) * 3, 12, 8);
  }
}

export function grass(ctx, W, y, scroll) {
  const par = scroll;
  ctx.fillStyle = '#3d8a58';
  const step = 10;
  for (let i = -1; i < W / step + 2; i++) {
    const x = Math.round(i * step - (((par % step) + step) % step));
    ctx.fillRect(x, y, 2, 3);
    ctx.fillRect(x + 2, y + 1, 2, 2);
  }
}

export function roofTiles(ctx, W, y, scroll) {
  const par = scroll;
  const step = 8;
  ctx.fillStyle = '#6a4a32';
  ctx.fillRect(0, y, W, 5);
  ctx.fillStyle = '#c4a574';
  ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = '#8a6240';
  for (let i = -1; i < W / step + 2; i++) {
    const x = Math.round(i * step - (((par % step) + step) % step));
    ctx.fillRect(x, y, 1, 5);
  }
}

export function kennel(ctx, x, y) {
  ctx.fillStyle = '#c4523a';
  ctx.fillRect(x, y - 5, 16, 5);
  ctx.fillRect(x + 3, y - 8, 10, 4);
  ctx.fillStyle = '#d8b98a';
  ctx.fillRect(x + 1, y, 14, 10);
  ctx.fillStyle = '#3a2a22';
  ctx.fillRect(x + 6, y + 4, 5, 6);
  ctx.fillStyle = '#7ec8ea';
  ctx.fillRect(x + 2, y + 2, 3, 3);
}

export function fence(ctx, W, y, scroll) {
  const par = scroll;
  const step = 8;
  ctx.fillStyle = '#c4a574';
  ctx.fillRect(0, y, W, 2);
  ctx.fillRect(0, y + 6, W, 2);
  for (let i = -1; i < W / step + 2; i++) {
    const x = Math.round(i * step - (((par % step) + step) % step));
    ctx.fillRect(x, y, 2, 10);
  }
}

export function pigeon(ctx, x, y, frame) {
  const flap = (frame & 8) ? 2 : 0;
  ctx.fillStyle = '#2a2438';
  ctx.fillRect(x, y, 8, 4);
  ctx.fillStyle = '#8a849c';
  ctx.fillRect(x - 3, y + 1 - flap, 4, 2);
  ctx.fillRect(x + 7, y + 1 - flap, 4, 2);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(x + 6, y + 1, 2, 2);
}

export function stands(ctx, W, y, h, scroll) {
  ctx.fillStyle = '#241848';
  ctx.fillRect(0, y, W, h);
  const par = scroll * 0.15;
  const coats = ['#e8892e', '#f3e6cc', '#c9452a', '#8a5a3c', '#f2c14e'];
  for (let i = 0; i < 18; i++) {
    const x = ((i * 15 - par) % (W + 12) + (W + 12)) % (W + 12);
    const yy = y + 3 + (i % 3) * 6;
    ctx.fillStyle = coats[i % coats.length];
    ctx.fillRect(x, yy, 4, 4);
    ctx.fillStyle = '#1a1424';
    ctx.fillRect(x + 1, yy + 1, 1, 1);
  }
}
