// Toolbar vs kibble-pay Connect Wallet / 🏠 overlap check. URL=<site> TAG=<prefix> node scripts/overlap-check.mjs
// At desktop 1280x800 and phone portrait 375x667 / 390x844 (hall + every cabinet, joystick off and on for phones):
// every toolbar button, the wallet button and 🏠 are each the top element at their own centre (visible + tappable),
// none of them overlap each other, and none of them cover the playfield canvas. Screenshots -> /workspace/inu-arcade-shots/.
import { chromium } from 'playwright';
const U = process.env.URL || 'http://localhost:8140', D = '/workspace/inu-arcade-shots/', TAG = process.env.TAG || 'overlap';
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL ' + m); } else if (process.env.V) console.log('PASS ' + m); };
const VPS = [['desktop', 1280, 800, false], ['375x667', 375, 667, true], ['390x844', 390, 844, true]]; // portrait handheld (landscape phones: rotate overlay, checked below)
const b = await chromium.launch(); let n = 0;
for (const [name, w, h, touch] of VPS) for (const joy of touch ? [false, true] : [false]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await ctx.addInitScript((j) => localStorage.setItem('inuarcade.settings.v1', JSON.stringify({ joystick: j })), joy);
  const p = await ctx.newPage();
  for (const g of ['hub', 'kibble-chomp', 'bark-invaders', 'pup-crossing', 'bone-breaker', 'street-sniffer', 'paw-fu-tower', 'bone-digger', 'pips-big-bark', 'shiba-scuffle', 'gust-glider', 'dash-line', 'stack-shift', 'hue-flood', 'beat-lanes', 'tile-fuse', 'sky-springs', 'rift-runner', 'coil', 'spark-factory', 'fud-swarm', 'zoomie-goals', 'roofline-ruff', 'yip-crown']) {
    await p.goto(U + (g === 'hub' ? '/' : '/' + g)); await p.waitForSelector('#inu-wallet-btn', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const R = (e) => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height }; };
      const items = [...document.querySelectorAll('#bar .tb')].map((e) => ['bar:' + e.id, e]).concat([['wallet', document.querySelector('#inu-wallet-btn')], ['home', document.querySelector('#inu-home')]]).filter(([, e]) => e && e.offsetWidth);
      const out = items.map(([k, e]) => { const q = R(e), top = document.elementFromPoint(q.x + q.w / 2, q.y + q.h / 2); return { k, ...q, top: !!top && (top === e || e.contains(top)) }; });
      const pads = [...document.querySelectorAll('#pad b, #joy')].filter((e) => e.offsetWidth && getComputedStyle(e).display !== 'none' && !e.hidden).map(R);
      const alive = ['#inu-wallet-btn', '#inu-home', '#bar'].map((q) => document.querySelector(q)).filter(Boolean).map(R); // hall bands live inside the canvas, so they can never sit under these
      return { items: out, cv: R(document.querySelector('#screen')), pads, purse: R(document.querySelector('#purse')), alive }; });
    const X = (a, b2) => a.x < b2.x + b2.w - 0.5 && b2.x < a.x + a.w - 0.5 && a.y < b2.y + b2.h - 0.5 && b2.y < a.y + a.h - 0.5;
    const tag = `${name}${touch ? (joy ? ' joy' : ' pad') : ''} ${g}`;
    ok(r.items.some((i) => i.k === 'wallet') && r.items.some((i) => i.k === 'home'), `${tag}: Connect Wallet + 🏠 present`);
    for (const i of r.items) { ok(i.top, `${tag}: ${i.k} visible/clickable (not covered)`); ok(!X(i, r.cv), `${tag}: ${i.k} clear of playfield`); for (const pd of r.pads) ok(!X(i, pd), `${tag}: ${i.k} clear of touch controls`); }
    for (let a = 0; a < r.items.length; a++) for (let c = a + 1; c < r.items.length; c++) ok(!X(r.items[a], r.items[c]), `${tag}: ${r.items[a].k} vs ${r.items[c].k} no overlap`);
    ok(!X(r.purse, r.cv), `${tag}: purse clear of playfield`);
    if (g === 'hub' || g === 'kibble-chomp') await p.screenshot({ path: `${D}${TAG}-${name}${touch ? (joy ? '-joy' : '-pad') : ''}-${g}.png` }); n++;
  }
  await ctx.close();
}
// landscape phones stay playable: the shell fits, the upright hint is a small banner (not a cover), and dismissing it sticks
for (const [w, h] of [[844, 390], [932, 430]]) { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  await p.goto(U + '/pup-crossing'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const R = (e) => { if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height }; };
    const hint = document.querySelector('#upright'), hq = hint?.getBoundingClientRect();
    const gbc = R(document.querySelector('#gbc')), cv = R(document.querySelector('#screen')), bar = R(document.querySelector('#bar'));
    const pads = [...document.querySelectorAll('#pad b, #joy')].filter((e) => e.offsetWidth && getComputedStyle(e).display !== 'none' && !e.hidden).map(R);
    return { hint: hint && !hint.hidden ? { w: hq.width, h: hq.height, t: hq.top } : null, gbc, cv, bar, pads, vw: innerWidth, vh: innerHeight, paused: !!window.__arcade.cab?.paused }; });
  const X = (a, b2) => a && b2 && a.x < b2.x + b2.w - 0.5 && b2.x < a.x + a.w - 0.5 && a.y < b2.y + b2.h - 0.5 && b2.y < a.y + a.h - 0.5;
  const inside = (q) => q && q.x >= -1 && q.y >= -1 && q.x + q.w <= r.vw + 1 && q.y + q.h <= r.vh + 1;
  ok(r.hint && r.hint.h > 0 && r.hint.h < 72 && r.hint.w < r.vw && !(r.hint.w > r.vw * 0.98 && r.hint.h > r.vh * 0.5), `${w}x${h}: upright hint is a small banner`);
  ok(inside(r.gbc) && inside(r.cv) && inside(r.bar) && !r.paused, `${w}x${h}: shell, screen and toolbar fit, play is not paused`);
  ok(r.pads.length > 0 && r.pads.every((pd) => inside(pd) && !X(pd, r.cv) && !X(pd, { x: 0, y: r.hint.t, w: r.vw, h: r.hint.h })), `${w}x${h}: controls on screen, clear of the playfield and the hint`);
  await p.locator('#upright-x').tap(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('#upright').hidden && localStorage.getItem('inuarcade.upright.v1') === '1'), `${w}x${h}: dismissing the hint is remembered`);
  await p.reload(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => document.querySelector('#upright').hidden), `${w}x${h}: hint stays dismissed after reload`);
  await p.locator('#pad [data-k=start]').tap(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__arcade.cab?.mode === 'play' && !window.__arcade.cab.paused), `${w}x${h}: cabinet still starts`);
  n++; await ctx.close(); }
await b.close(); console.log(`${n} screens, ${fails.length ? fails.length + ' FAILED' : 'ALL PASS'}`); process.exit(fails.length ? 1 : 0);
