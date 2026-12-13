// Inu Arcade runtime: router, fixed-step loop, lobby hall, cabinet state machine (title/attract/play/over/initials/results).
import { createInput } from './core/input.js';
import { sfx, unlockAudio, isMuted, setMuted, setMusic, audioState, musicTrack, musicVolume, setMusicVolume, playJingle } from './core/audio.js';
import * as AMB from './core/ambient.js'; import * as EV from './core/daily.js'; import * as FEED from './core/feed.js';
import { gbcScale, gbcShell, gbcShellWide, GBC_SCREEN } from './core/layout.js';
import * as JOY from './core/joystick.js'; import * as GPAD from './core/gamepad.js'; import * as SHOP from './core/shop.js';
import * as MET from './core/meta.js';
import * as PIX from './core/pix.js';
import * as S from './core/scores.js';
import * as R from './core/rewards.js';
import { simWallet, pendingWallet, kibblePayWallet, setWallet, wallet } from './core/wallet.js';
import { drawInuAvatar } from './vendor/inu-avatar.js';
import { normalizeProfile } from './vendor/profile-schema.js';
import * as Chomp from './games/chomp.js'; import * as Bark from './games/bark.js'; import * as Crossing from './games/crossing.js'; import * as Breaker from './games/breaker.js'; import * as Street from './games/street.js'; import * as Pawfu from './games/pawfu.js'; import * as Digger from './games/digger.js'; import * as Pip from './games/pip.js'; import * as V from './core/verse.js'; import * as Scuffle from './games/shiba.js';
import * as Gust from './games/gust.js'; import * as Dash from './games/dash.js'; import * as Stack from './games/stack.js'; import * as Hue from './games/hue.js'; import * as Beat from './games/beat.js'; import * as Fuse from './games/fuse.js'; import * as Sky from './games/sky.js'; import * as Rift from './games/rift.js'; import * as Coil from './games/coil.js'; import * as Spark from './games/spark.js'; import * as Fud from './games/fud.js'; import * as Zoomie from './games/zoomie.js'; import * as Roof from './games/roof.js'; import * as Yip from './games/yip.js';
import * as Guide from './core/guide.js'; import * as Stars from './core/stars.js'; import * as Assist from './core/assist.js'; import * as Juice from './core/juice.js'; import * as Card from './core/card.js'; import * as Ghost from './core/ghost.js';
import { openPanel, closePanel, panelOpen, showResults, showScores, showPrizes, showProfile, showRescue, refreshPurse, showAchievements, showSettings, showToday, showPlayerCard } from './ui.js';

export const GAMES = { 'kibble-chomp': Chomp, 'bark-invaders': Bark, 'pup-crossing': Crossing, 'bone-breaker': Breaker, 'street-sniffer': Street, 'paw-fu-tower': Pawfu, 'bone-digger': Digger, 'pips-big-bark': Pip, 'shiba-scuffle': Scuffle, 'gust-glider': Gust, 'dash-line': Dash, 'stack-shift': Stack, 'hue-flood': Hue, 'beat-lanes': Beat, 'tile-fuse': Fuse, 'sky-springs': Sky, 'rift-runner': Rift, 'coil': Coil, 'spark-factory': Spark, 'fud-swarm': Fud, 'zoomie-goals': Zoomie, 'roofline-ruff': Roof, 'yip-crown': Yip };
export const RESCUE_URL = 'https://inu-rescue.vercel.app';
const $ = (q) => document.querySelector(q);
const cv = $('#screen'), ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; if (isTouch) document.body.classList.add('touch');
const input = createInput(window);
const LS = (() => { try { localStorage.setItem('_t', '1'); return localStorage; } catch { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; } })();
const scoreStore = S.createScoreStore(LS);
export const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const PURSE_KEY = DEMO ? 'inuarcade.demo.wallet.v1' : 'inuarcade.wallet.v1'; // demo progress never leaks into real mode
export const A = { db: S.seedHouse(scoreStore.load()), purse: load(PURSE_KEY, R.newWallet()), profile: normalizeProfile(load('inuarcade.profile.v1', null)), initials: LS.getItem('inuarcade.initials') || 'AAA', scene: null, cab: null, lobby: null, input, LS };
if (!DEMO) for (const g of Object.keys(A.purse.skins || {})) A.purse.skins[g] = A.purse.skins[g].filter((k) => k !== 'gold'); // burn skins come only from the wallet's server inventory
setWallet(DEMO ? simWallet(LS) : pendingWallet()); A.wallet = wallet; A.mode = DEMO ? 'demo' : 'loading';
// kibble-pay glue: real wallet + footer (Terms / Prize Rules). Demo (fake KIBBLE) only with ?demo=1.
// Both the module import and initKibble are time-boxed: a hung kibble-pay falls back to 'offline' instead of 'loading' forever.
export const KIBBLE_TIMEOUT_MS = Math.max(500, Math.min(30000, +new URLSearchParams(location.search).get('kptimeout') || 10000));
FEED.withTimeout(import('./vendor/inu-games.js'), KIBBLE_TIMEOUT_MS, 'kibble-pay glue timeout').then(async (g) => { A.glue = g;
  const K = await FEED.withTimeout(g.initKibble({ game: 'inu-arcade' }), KIBBLE_TIMEOUT_MS, 'kibble-pay timeout').catch((e) => ({ game: 'inu-arcade', mode: 'offline', kp: null, cfg: null, reason: e.message }));
  A.mode = K.mode; A.kibbleReason = K.reason || ''; g.mountFooter(K.mode);
  const pj = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
  g.mountHome?.({ url: () => V.returnUrl(verseIn()), onLeave: (url) => V.post('inu-arcade:exit', { cabinetId: A.cab?.id || 'arcade', reason: 'home', url }) }); // 🏠 Back to Inu Verse → allowlisted return= (verse.js); confirms + saves via globalThis.__inuHome
  if (!DEMO) A.walletUi = g.mountWallet(K, { game: 'inu-arcade', keys: ['inuarcade.wallet.v1', 'inuarcade.profile.v1', 'inuarcade.initials', 'inuarcade.scores.v', JOY.SETTINGS_KEY], position: 'top-right',
    playerName: () => A.profile?.name || '',
    progress: (get) => { const p = pj(get('inuarcade.wallet.v1'), {}); return (p.plays || 0) * 10 + (p.bones || 0) + (p.tickets || 0) * 5; },
    label: (get) => { const p = pj(get('inuarcade.wallet.v1'), {}); return `${p.plays || 0} plays · ${p.bones || 0} bones · ${p.tickets || 0} tickets`; },
    onWallet: ({ address, tier }) => { A.holderTier = address ? tier : null; if (address) syncWallet().catch(() => {}); } });
  if (K.kp) { A.kp = K.kp; setWallet(kibblePayWallet(K.kp)); if (K.kp.session && K.kp.address) syncWallet().catch(() => {}); } }).catch(() => { if (!DEMO) A.mode = 'offline'; });
// after sign-in: wallet-owned burn skins + the wallet's shared Shiba
export async function syncWallet() { const w = wallet(); if (!w?.address || w.simulated) return;
  const inv = await w.inventory(); for (const k of Object.keys(inv)) { const m = k.match(/^burn:inu-arcade:skin:([\w-]+):(\w+)$/); if (m && inv[k] > 0) { const l = (A.purse.skins[m[1]] ||= []); if (!l.includes(m[2])) l.push(m[2]); } }
  const sh = await A.glue.loadShiba(w.address); if (sh.exists) { const keep = A.profile.outfit; A.profile = sh.profile; for (const k of Object.keys(keep || {})) if (!A.profile.outfit[k] && keep[k]) A.profile.outfit[k] = keep[k]; }
  save(); }
function load(k, d) { try { const v = JSON.parse(LS.getItem(k)); return v ?? d; } catch { return d; } }
export function save() { scoreStore.save(A.db); LS.setItem(PURSE_KEY, JSON.stringify(A.purse)); LS.setItem('inuarcade.profile.v1', JSON.stringify(A.profile)); LS.setItem('inuarcade.initials', A.initials); refreshPurse(); }
window.__arcade = A; A.audioState = audioState;
A.stars = Stars.load(LS); // cosmetic mastery. Its own key; save() does not touch it.

// ---------- alive: ambient FX level, Daily Event, real activity feed ----------
A.fx = AMB.loadFx(LS); const RM = matchMedia('(prefers-reduced-motion: reduce)'); A.reduced = RM.matches; RM.addEventListener?.('change', (e) => { A.reduced = e.matches; });
const LOW_MEM = (navigator.deviceMemory || 8) <= 2;
A.fxLevel = () => AMB.fxLevel({ low: A.fx.low, reduced: A.reduced, lowMem: LOW_MEM });
A.setLowFx = (on) => { A.fx.low = !!on; AMB.saveFx(LS, A.fx); A.crowd = null; };
A.musicVolume = musicVolume; A.setMusicVolume = setMusicVolume; A.musicTrack = musicTrack;
let evCache = null; export function todayEvent() { const t = Date.now(); if (!evCache || t - evCache.t > 15000) evCache = { t, ev: EV.dailyEvent(t) }; return evCache.ev; }
A.todayEvent = todayEvent; A.EV = EV;
// Feed: kibble-pay public weekly prize board (real wallet-signed scores only); 4 s timeout; refreshed every 90 s while the hall is visible.
A.feed = { status: 'loading', entries: [], at: 0, period: '' }; let feedBusy = false;
export async function refreshFeed() { if (feedBusy) return A.feed; feedBusy = true; try { A.feed = await FEED.fetchFeed(); } catch { A.feed = { status: 'offline', entries: [], at: Date.now(), period: '' }; } finally { feedBusy = false; } return A.feed; }
A.refreshFeed = refreshFeed; A.localFeed = () => FEED.localFeed(A.db);
refreshFeed(); setInterval(() => { if (!document.hidden && A.scene === 'lobby' && Date.now() - A.feed.at > 85000) refreshFeed(); }, 15000);

// ---------- layout ----------
// Portrait handheld: the shell (#gbc) is scaled to fit the viewport (minus safe areas, the wallet pill / legal footer when
// they would sit over it, and the toolbar under it); the 10:9 screen box holds the canvas at a pixel-perfect scale.
const safeProbe = document.createElement('div'); safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(safeProbe);
const LAND = matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:600px)');
function syncUpright() { const el = $('#upright'); if (!el) return 0; const on = LAND.matches && !Guide.uprightDismissed(LS); el.hidden = !on; return on ? (el.offsetHeight || 0) + 4 : 0; }
function fit() { const app = $('#app'), gbc = $('#gbc'), bar = $('#bar'), cs = getComputedStyle(safeProbe), px = (v) => parseFloat(v) || 0;
  const ins = { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) }, vw = innerWidth, vh = innerHeight, GAP = 8;
  const hintH = syncUpright(), land = LAND.matches; document.body.classList.toggle('land', land);
  const fixedEls = ['inu-wallet', 'inu-home', 'inu-legal'].map((id) => document.getElementById(id)).filter((e) => e && e.offsetWidth);
  let rt = Math.max(6, ins.t), rb = Math.max(6, ins.b), gw = 0;
  const shell = land ? gbcShellWide : gbcShell;
  for (let it = 0; it < 3; it++) { const barH = bar.offsetHeight || 30; gw = shell(vw - Math.max(6, ins.l) - Math.max(6, ins.r), vh - rt - rb - barH - GAP - hintH - (hintH ? GAP : 0));
    const span = Math.max(gw, bar.offsetWidth || 0), x0 = (vw - span) / 2 - 4, x1 = (vw + span) / 2 + 4; let nt = Math.max(6, ins.t), nb = Math.max(6, ins.b);
    for (const e of fixedEls) { const q = e.getBoundingClientRect(); if (q.right < x0 || q.left > x1) continue; if (q.top < vh / 2) nt = Math.max(nt, Math.ceil(q.top + Math.min(q.height, 48) + 4)); else nb = Math.max(nb, Math.ceil(vh - q.top + 4)); }
    if (nt === rt && nb === rb) break; rt = nt; rb = nb; }
  app.style.setProperty('--rt', rt + 'px'); app.style.setProperty('--rb', rb + 'px'); gbc.style.setProperty('--u', gw / 100 + 'px'); bar.style.maxWidth = Math.max(gw, Math.min(vw - 12, 720)) + 'px';
  const st = $('#stage'), bw = Math.floor(gw * (land ? 0.44 : GBC_SCREEN)), bh = land ? Math.floor(gw * 0.42) : Math.floor(bw * 0.9); st.style.width = bw + 'px'; st.style.height = bh + 'px';
  const b = gbcScale(bw - 2, bh - 2, cv.width, cv.height, devicePixelRatio || 1, land ? 0.92 : 0.62); cv.style.width = b.w + 'px'; cv.style.height = b.h + 'px'; A.fitInfo = { gw, bw, bh, land, ...b }; fitHowto(); }
// Portrait stays the main layout. A sideways phone still plays: the shell scales down to the short side,
// and a small dismissible hint (localStorage) asks to turn upright. Play is not paused.
const lockPortrait = () => { try { const o = screen.orientation; if (o?.lock) o.lock('portrait').catch(() => {}); } catch {} };
addEventListener('touchend', lockPortrait, { once: true, passive: true });
{ let ro = null, seen = new Set(); const watch = () => { for (const id of ['inu-wallet', 'inu-home', 'inu-legal']) { const e = document.getElementById(id); if (e && !seen.has(e)) { seen.add(e); if ('ResizeObserver' in window) (ro ||= new ResizeObserver(() => fit())).observe(e); } } fit(); };
  new MutationObserver(watch).observe(document.body, { childList: true }); addEventListener('load', watch); }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120)); visualViewport?.addEventListener?.('resize', fit); LAND.addEventListener?.('change', fit);

// ---------- text helpers ----------
const F = (px) => `${px}px "Press Start 2P", monospace`;
export function text(str, x, y, col = '#fbf1e0', px = 8, align = 'left', shadow = true, maxW = undefined) { ctx.font = F(px); ctx.textAlign = align; ctx.textBaseline = 'top'; if (shadow) { ctx.fillStyle = '#000'; if (maxW) ctx.fillText(str, x + 1, y + 1, maxW); else ctx.fillText(str, x + 1, y + 1); } ctx.fillStyle = col; if (maxW) ctx.fillText(str, x, y, maxW); else ctx.fillText(str, x, y); ctx.textAlign = 'left'; }
function wrap(str, max) { const out = []; let line = ''; for (const w of str.split(' ')) { if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w; } else line += ' ' + w; } out.push(line.trim()); return out; }

// ---------- router ----------
const PATHS = [...Object.keys(GAMES), 'inu-rescue'];
// Inu Verse entry (?from=verse|inu-verse&district&spawn&return): read once; cabinet META.verse supplies the default district/spawn.
let VIN = null; export function verseIn() { return VIN || (VIN = V.readVerse(location.search, { origin: location.origin, referrer: document.referrer, defaults: GAMES[routeId()]?.META?.verse || (routeId() ? { district: 'arcade-row', spawn: 'door-' + routeId() } : { spawn: 'arcade' }) })); }
function routeId() { const p = location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '').split('/')[0]; const h = location.hash.replace(/^#\/?/, ''); return PATHS.includes(p) ? p : PATHS.includes(h) ? h : null; }
export function go(id, push = true) {
  closePanel(); input.clear(); setMusic(false);
  if (id === 'inu-rescue') { if (push) history.pushState({}, '', '/'); toLobby(false); showRescue(); return; }
  if (id && GAMES[id]) { if (push && location.pathname !== '/' + id) history.pushState({}, '', '/' + id); openCab(id); }
  else { if (push && location.pathname !== '/') history.pushState({}, '', '/'); toLobby(false); }
}
addEventListener('popstate', () => go(routeId(), false));

// ---------- lobby ----------
export const CABS = [
  { id: 'inu-rescue', title: 'INU RESCUE', short: 'RESCUE', color: '#f08030', x: 4 },
  { id: 'kibble-chomp', title: 'KIBBLE CHOMP', short: 'CHOMP', color: Chomp.META.color, x: 38 },
  { id: 'bark-invaders', title: 'BARK INVADERS', short: 'INVADE', color: Bark.META.color, x: 72 },
  { id: 'pup-crossing', title: 'PUP CROSSING', short: 'CROSS', color: Crossing.META.color, x: 106 },
  { id: 'bone-breaker', title: 'BONE BREAKER', short: 'BREAK', color: Breaker.META.color, x: 140 },
  { id: 'street-sniffer', title: Street.META.title, short: Street.META.short, color: Street.META.color, x: 174 },
  { id: 'paw-fu-tower', title: Pawfu.META.title, short: Pawfu.META.short, color: Pawfu.META.color, x: 208 },
  { id: 'bone-digger', title: Digger.META.title, short: Digger.META.short, color: Digger.META.color, x: 242 },
  { id: 'pips-big-bark', title: Pip.META.title, short: Pip.META.short, color: Pip.META.color, x: 276 },
  { id: 'shiba-scuffle', title: Scuffle.META.title, short: Scuffle.META.short, color: Scuffle.META.color, x: 310 },
  { id: 'gust-glider', title: Gust.META.title, short: Gust.META.short, color: Gust.META.color },
  { id: 'dash-line', title: Dash.META.title, short: Dash.META.short, color: Dash.META.color },
  { id: 'stack-shift', title: Stack.META.title, short: Stack.META.short, color: Stack.META.color },
  { id: 'hue-flood', title: Hue.META.title, short: Hue.META.short, color: Hue.META.color },
  { id: 'beat-lanes', title: Beat.META.title, short: Beat.META.short, color: Beat.META.color },
  { id: 'tile-fuse', title: Fuse.META.title, short: Fuse.META.short, color: Fuse.META.color },
  { id: 'sky-springs', title: Sky.META.title, short: Sky.META.short, color: Sky.META.color },
  { id: 'rift-runner', title: Rift.META.title, short: Rift.META.short, color: Rift.META.color },
  { id: 'coil', title: Coil.META.title, short: Coil.META.short, color: Coil.META.color },
  { id: 'spark-factory', title: Spark.META.title, short: Spark.META.short, color: Spark.META.color },
  { id: 'fud-swarm', title: Fud.META.title, short: Fud.META.short, color: Fud.META.color },
  { id: 'zoomie-goals', title: Zoomie.META.title, short: Zoomie.META.short, color: Zoomie.META.color },
  { id: 'roofline-ruff', title: Roof.META.title, short: Roof.META.short, color: Roof.META.color },
  { id: 'yip-crown', title: Yip.META.title, short: Yip.META.short, color: Yip.META.color },
].map((c, i) => ({ ...c, x: 4 + i * 31 })); // pitch 31. The camera follows the Shiba. Furniture sits past the last cabinet.
const CW = 28, CY = 30, CH = 62, FLOOR_Y = 100;
const FURN = 4 + CABS.length * 31 + 22;
const COUNTER = { x: FURN, y: 150, w: 66, h: 34 }, BOARD = { x: FURN + 2, y: 22, w: 66, h: 54 };
const CARD = { x: FURN + 78, y: 146, w: 58, h: 42 }, PLAQUE = { x: FURN + 78, y: 40, w: 58, h: 34 };
export function cabRect(c) { return { x: c.x, y: CY, w: CW, h: CH }; }
function setRes(w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; ctx.imageSmoothingEnabled = false; fit(); } }
// The hall is wider than the handheld screen. The screen shows a 240x216 (10:9) window that follows the Shiba (A.lobbyCam).
export const HALL_W = Math.ceil((PLAQUE.x + PLAQUE.w + 18) / 12) * 12, VIEW_W = 240;
export const lobbyCam = (x) => Math.round(Math.max(0, Math.min(HALL_W - VIEW_W, x - VIEW_W / 2)));
function toLobby(push = true) { setRes(VIEW_W, 216); document.body.classList.remove('twobtn', 'threebtn'); if (push) history.pushState({}, '', '/'); A.scene = 'lobby'; A.cab = null; hideHowto(false); syncHelp(); A.lobby ||= { x: 192, y: 150, face: 'down', walk: 0, target: null, pending: null, t: 0 }; document.title = 'Inu Arcade · Shiba-powered retro cabinets'; }
function lobbyTargets() { return [...CABS.map((c) => ({ kind: 'cab', id: c.id, x: c.x + CW / 2, y: FLOOR_Y + 8, label: c.title })), { kind: 'prizes', x: COUNTER.x + COUNTER.w / 2, y: COUNTER.y - 10, label: 'PRIZE COUNTER' }, { kind: 'scores', x: BOARD.x + BOARD.w / 2, y: FLOOR_Y + 8, label: 'HI-SCORE BOARD' }, { kind: 'card', x: CARD.x + CARD.w / 2, y: CARD.y - 8, label: 'PLAYER CARD' }]; }
function nearTarget(L) { return lobbyTargets().find((t) => Math.abs(t.x - L.x) < 18 && Math.abs(t.y - L.y) < 16); }
function activate(t) { if (!t) return; sfx('select'); if (t.kind === 'cab') go(t.id); else if (t.kind === 'prizes') showPrizes(); else if (t.kind === 'scores') showScores(); else if (t.kind === 'card') showPlayerCard(); }
function updateLobby(dt, inp) {
  const L = A.lobby; L.t += dt; let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (dx || dy) { L.target = null; L.pending = null; }
  else if (L.target) { const vx = L.target.x - L.x, vy = L.target.y - L.y, d = Math.hypot(vx, vy); if (d < 2) { L.target = null; if (L.pending) { const p = L.pending; L.pending = null; activate(p); return; } } else { dx = vx / d; dy = vy / d; } }
  if (dx || dy) { const m = Math.hypot(dx, dy), sp = 80 * dt; let nx = Math.max(10, Math.min(HALL_W - 10, L.x + (dx / m) * sp)), ny = Math.max(FLOOR_Y + 6, Math.min(208, L.y + (dy / m) * sp));
    if (nx > COUNTER.x - 6 && nx < COUNTER.x + COUNTER.w + 6 && ny > COUNTER.y - 2 && ny < COUNTER.y + COUNTER.h + 12) { nx = L.x; ny = L.y; }
    if (nx > CARD.x - 6 && nx < CARD.x + CARD.w + 6 && ny > CARD.y - 2 && ny < CARD.y + CARD.h + 12) { nx = L.x; ny = L.y; }
    L.x = nx; L.y = ny; L.walk += dt; L.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; } else L.walk = 0;
  if (inp.pressed.has('a') || inp.pressed.has('start')) activate(nearTarget(L));
}
function marqueeText() { return CABS.filter((c) => GAMES[c.id]).map((c) => { const b = S.board(A.db, c.id, 'all')[0]; return `${c.title} HI ${b ? b.name + ' ' + b.score : '---'}`; }).join('   ★   ') + '   ★   ARCADE CHAMP: ' + (S.arcadeBoard(A.db, 'daily')[0]?.name || '---') + '   ★   TODAY: ' + todayEvent().goal.toUpperCase() + '   ★   FREE PLAY · SKILL PRIZES ONLY   ★   '; }
let hallBgCv = null; function hallBg() { if (hallBgCv) return hallBgCv; const c = hallBgCv = Object.assign(document.createElement('canvas'), { width: HALL_W, height: 216 }), g = c.getContext('2d');
  g.fillStyle = '#120c2a'; g.fillRect(0, 0, HALL_W, 216);
  for (let y = FLOOR_Y; y < 216; y += 12) for (let x = 0; x < HALL_W; x += 12) { g.fillStyle = ((x + y) / 12) % 2 ? '#241a4a' : '#1b1440'; g.fillRect(x, y, 12, 12); }
  g.fillStyle = '#2a1f55'; g.fillRect(0, 12, HALL_W, FLOOR_Y - 12); g.fillStyle = '#3b2a6e'; for (let x = 0; x < HALL_W; x += 24) g.fillRect(x, 14, 22, FLOOR_Y - 16); return c; }
// Marquee: text rebuilt every 2 s (it reads every board) and pre-rendered to a strip; each frame just blits the visible slice.
let mq = null; function marquee() { const t = Date.now(); if (mq && t - mq.t < 2000) return mq; const txt = marqueeText(); if (mq && mq.txt === txt) { mq.t = t; return mq; }
  const m = ctx.font; ctx.font = F(8); const w = Math.ceil(ctx.measureText(txt).width) + 1; ctx.font = m; const c = Object.assign(document.createElement('canvas'), { width: w, height: 12 }), g = c.getContext('2d');
  g.font = F(8); g.textBaseline = 'top'; g.fillStyle = '#f2c14e'; g.fillText(txt, 0, 2); return (mq = { t, txt, c, w }); }
function drawLobby(now) {
  const L = A.lobby, cam = A.lobbyCam = lobbyCam(L.x); ctx.save(); ctx.translate(-cam, 0);
  // floor + walls
  ctx.drawImage(hallBg(), 0, 0); // static floor + wall, pre-rendered once (was ~350 fillRects a frame)
  const glow = 0.5 + 0.5 * Math.sin(now * 2); ctx.fillStyle = `rgba(255,93,115,${0.5 + glow * 0.5})`; ctx.fillRect(0, FLOOR_Y - 3, HALL_W, 2); ctx.fillStyle = '#4fc3e8'; ctx.fillRect(0, 22, HALL_W, 1);
  const lvl = A.fxLevel(), ev = todayEvent(); AMB.drawMotes(ctx, now, lvl, HALL_W);
  // cabinets
  for (const c of CABS) { const skin = (A.purse.skins[c.id] || []).includes('gold') ? 'gold' : (A.purse.skins[c.id] || []).includes('neon') ? 'neon' : null; drawCabinet(c, now, skin); AMB.drawBulbs(ctx, c.x, CY, CW, now + c.x * 0.37, c.color, lvl);
    if (c.id === ev.game) { ctx.globalAlpha = lvl === 'full' ? 0.45 + 0.35 * Math.sin(now * 4) : 0.7; ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1; ctx.strokeRect(c.x - 1.5, CY - 3.5, CW + 3, CH + 5); ctx.globalAlpha = 1; AMB.drawEventStar(ctx, c.x + CW / 2, 25, now, lvl); } }
  // hi-score board
  ctx.fillStyle = '#000'; ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.strokeRect(BOARD.x + 1, BOARD.y + 1, BOARD.w - 2, BOARD.h - 2);
  text('ARCADE', BOARD.x + BOARD.w / 2, BOARD.y + 4, '#f2c14e', 8, 'center', false); ctx.font = '8px Silkscreen, monospace';
  S.arcadeBoard(A.db, 'daily', Date.now(), 4).forEach((e, i) => { ctx.fillStyle = i ? '#fbf1e0' : '#7ef0ff'; ctx.fillText(`${i + 1} ${e.name} ${e.points}`, BOARD.x + 5, BOARD.y + 16 + i * 9); });
  // prize counter
  const C = COUNTER; ctx.fillStyle = '#7a4a22'; ctx.fillRect(C.x, C.y, C.w, C.h); ctx.fillStyle = '#a06a32'; ctx.fillRect(C.x, C.y, C.w, 5); ctx.fillStyle = '#5fd37a'; ctx.fillRect(C.x - 2, C.y - 30, C.w + 4, 12);
  text('PRIZES', C.x + C.w / 2, C.y - 28, '#1a1424', 8, 'center', false); for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#ff5d73', '#f2c14e', '#4fc3e8', '#9b59d6'][i]; ctx.fillRect(C.x + 6 + i * 15, C.y - 13, 9, 9); }
  PIX.blitC(ctx, PIX.sprite('ticket', ['tttttt', 't.tt.t', 'tttttt'], { t: '#ff5d73' }), C.x + C.w / 2, C.y + 20, 2);
  drawPlayerCard(now);
  // idle crowd of pups (cosmetic; wanders the floor, gathers and cheers at the Daily Event cabinet)
  stepCrowd(now, lvl, ev); AMB.drawCrowd(ctx, A.crowd, now, PIX, lvl);
  // player
  const fr = L.walk ? Math.floor(L.walk * 8) % 4 : 0; drawInuAvatar(ctx, A.profile, Math.round(L.x), Math.round(L.y), { scale: 0.6, face: L.face, frame: fr, shadow: true });
  if (A.purse.owned.includes('trail-stars') && L.walk) { ctx.fillStyle = '#f2c14e'; for (let i = 0; i < 3; i++) ctx.fillRect(L.x - 6 + ((now * 37 + i * 5) % 12), L.y - 2 - ((now * 23 + i * 7) % 8), 1, 1); }
  ctx.font = '8px Silkscreen, monospace'; ctx.fillStyle = '#fbf1e0'; ctx.textAlign = 'center'; ctx.fillText(A.profile.name, L.x, L.y + 2); ctx.textAlign = 'left';
  ctx.restore(); const VW = VIEW_W;
  if (!Guide.hasPlayed(LS, A.purse)) drawStarter(now, A.lobbyCam || 0);
  // marquee (screen space). The right edge holds the mastery total so it stays put while the text scrolls.
  const starW = 34;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, 12); const M = marquee(), mw = M.w, off = Math.floor((now * 40) % mw);
  for (let x = 4 - off; x < VW - starW; x += mw) { const sx = Math.max(0, -x), dw = Math.min(mw - sx, VW - starW - Math.max(0, x)); if (dw > 0) ctx.drawImage(M.c, sx, 0, dw, 12, Math.max(0, x), 0, dw, 12); }
  ctx.fillStyle = '#000'; ctx.fillRect(VW - starW, 0, starW, 12);
  text('★' + Stars.total(A.stars), VW - 3, 2, '#f2c14e', 5, 'right', false);
  // more hall off-screen: blinking edge arrows
  if (Math.floor(now * 2) % 2) { ctx.fillStyle = '#f2c14e'; if (cam > 0) for (let i = 0; i < 4; i++) ctx.fillRect(3 + i, 58 - i, 1, 1 + i * 2); if (cam < HALL_W - VW) for (let i = 0; i < 4; i++) ctx.fillRect(VW - 4 - i, 58 - i, 1, 1 + i * 2); }
  drawAliveBands(now, ev);
  const n = nearTarget(L); const hint = n ? `${isTouch ? 'A' : 'SPACE'}: ${n.label}` : isTouch ? 'D-PAD WALK · TAP A CABINET' : 'ARROWS WALK · CLICK A CABINET';
  text(hint, VW / 2, 206, n ? '#7ef0ff' : '#8a7ac4', 8, 'center', true, VW - 6);
}
const CROWD_FLOOR = { x0: 12, x1: COUNTER.x - 16, y0: FLOOR_Y + 12, y1: 178 };
function stepCrowd(now, lvl, ev) { const dt = Math.min(0.1, Math.max(0, now - (A.crowdT ?? now))); A.crowdT = now;
  const spots = CABS.map((c) => ({ id: c.id, x: c.x + CW / 2 })); if (!A.crowd || A.crowd.lvl !== lvl) { A.crowd = AMB.createCrowd(AMB.crowdSize(lvl), CROWD_FLOOR, spots); A.crowd.lvl = lvl; }
  A.cheer = Math.max(0, (A.cheer || 0) - dt); AMB.updateCrowd(A.crowd, dt, { floor: CROWD_FLOOR, spots, block: COUNTER, lvl, hot: ev.game, cheer: A.cheer }); }
// Hall info bands (screen space): Daily Event under the marquee, activity feed above the hint line. Tap either: Today panel.
export const BAND_TOP = { y: 12, h: 10 }, BAND_FEED = { y: 193, h: 11 };
let flCache = null; export function feedLines() { const f = A.feed, t = Date.now(); if (flCache && flCache.f === f && t - flCache.t < 2000) return flCache.out; const out = [];
  if (f.status === 'live') for (const e of f.entries) out.push({ t: `PRIZE BOARD #${e.rank} ${EV.NAMES[e.game]} ${e.who} ${e.score.toLocaleString('en-US')}`, c: '#7ef0ff' });
  else out.push({ t: f.status === 'loading' ? 'PRIZE BOARD: CHECKING…' : f.status === 'empty' ? 'PRIZE BOARD: NO WALLET SCORES THIS WEEK YET' : 'PRIZE BOARD OFFLINE · LOCAL SCORES ONLY', c: '#8a7ac4' });
  for (const e of A.localFeed().slice(0, 4)) out.push({ t: `THIS DEVICE: ${e.who} ${e.score.toLocaleString('en-US')} ${EV.NAMES[e.game]}`, c: '#c8bce8' });
  flCache = { f, t, out }; return out; }
function drawAliveBands(now, ev) { const VW = VIEW_W, done = EV.doneToday(A.purse, ev);
  ctx.fillStyle = '#000000b0'; ctx.fillRect(0, BAND_TOP.y, VW, BAND_TOP.h); ctx.font = '8px Silkscreen, monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e'; ctx.fillText(done ? '✓' : '★', 3, BAND_TOP.y + 1); ctx.fillStyle = done ? '#5fd37a' : '#fbf1e0';
  ctx.fillText(done ? `EVENT DONE · NEW ONE AT MIDNIGHT SYDNEY` : `TODAY: ${ev.short} = +${ev.bones} BONES`, 11, BAND_TOP.y + 1, VW - 14);
  const L = feedLines(), k = A.reduced ? 0 : Math.floor(now / 3.5) % L.length, l = L[k] || L[0];
  ctx.fillStyle = '#000000a0'; ctx.fillRect(0, BAND_FEED.y, VW, BAND_FEED.h); ctx.fillStyle = l.c; ctx.textAlign = 'center'; ctx.fillText(l.t, VW / 2, BAND_FEED.y + 2, VW - 6); ctx.textAlign = 'left'; }
function drawPlayerCard() {
  const on = Card.champion(A.stars);
  const P = PLAQUE;
  ctx.fillStyle = on ? '#3a2c08' : '#1a1430'; ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.strokeStyle = on ? '#f2c14e' : '#3a3058'; ctx.lineWidth = 2; ctx.strokeRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2);
  text(on ? 'CHAMP' : 'LOCK', P.x + P.w / 2, P.y + 4, on ? '#f2c14e' : '#6a5a8a', 5, 'center', false);
  text(on ? 'CABINET' : 'STARS', P.x + P.w / 2, P.y + 14, on ? '#fff6c0' : '#8a7ac4', 5, 'center', false);
  if (on) { ctx.fillStyle = '#f2c14e'; ctx.fillRect(P.x + P.w / 2 - 2, P.y + 26, 4, 4); }
  const K = CARD;
  ctx.fillStyle = '#1c3a5a'; ctx.fillRect(K.x, K.y, K.w, K.h); ctx.fillStyle = '#7ef0ff'; ctx.fillRect(K.x, K.y, K.w, 4);
  text('CARD', K.x + K.w / 2, K.y + 8, '#7ef0ff', 5, 'center', false);
  text('★' + Stars.total(A.stars), K.x + K.w / 2, K.y + 20, '#f2c14e', 5, 'center', false);
}
function drawCabinet(c, now, skin) {
  const { x } = c, y = CY, body = skin === 'gold' ? '#c9a24a' : skin === 'neon' ? '#141428' : '#2b2150', edge = skin === 'gold' ? '#f2d070' : c.color;
  ctx.fillStyle = '#00000066'; ctx.fillRect(x + 2, y + CH, CW, 5);
  ctx.fillStyle = body; ctx.fillRect(x, y, CW, CH); ctx.fillStyle = edge; ctx.fillRect(x, y, 3, CH); ctx.fillRect(x + CW - 3, y, 3, CH);
  ctx.fillStyle = c.color; ctx.fillRect(x + 2, y + 2, CW - 4, 10); text(c.short, x + CW / 2, y + 4, '#1a1424', 5, 'center', false, CW - 6); // ten cabinets: squeeze long labels to the marquee
  const flick = 0.75 + 0.25 * Math.sin(now * 9 + x); ctx.globalAlpha = flick; ctx.fillStyle = '#05030f'; ctx.fillRect(x + 5, y + 15, CW - 10, 22);
  // mini attract art per cabinet (clipped to the little screen)
  const sx = x + 5, sy = y + 15, t = now + x; ctx.save(); ctx.beginPath(); ctx.rect(x + 5, y + 15, CW - 10, 22); ctx.clip();
  if (c.id === 'kibble-chomp') { for (let i = 0; i < 5; i++) { ctx.fillStyle = '#c88a3c'; ctx.fillRect(sx + 4 + i * 6, sy + 11, 2, 2); } PIX.blit(ctx, PIX.shibaHead(), sx + 1 + ((t * 8) % 22), sy + 6, 1); PIX.blit(ctx, PIX.cat('#d6302f'), sx + 18, sy + 1); }
  else if (c.id === 'bark-invaders') { for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#9b59d6' : '#e0303a'; ctx.fillRect(sx + 3 + i * 7 + Math.sin(t) * 2, sy + 3, 4, 3); } ctx.fillStyle = '#fff6c0'; ctx.fillRect(sx + 15, sy + 16 - ((t * 20) % 12), 1, 3); ctx.fillStyle = '#e0802c'; ctx.fillRect(sx + 13, sy + 18, 5, 3); }
  else if (c.id === 'pup-crossing') { ctx.fillStyle = '#1d4fa0'; ctx.fillRect(sx, sy + 2, 30, 7); ctx.fillStyle = '#7a4a22'; ctx.fillRect(sx + ((t * 10) % 30) - 6, sy + 4, 12, 3); ctx.fillStyle = '#2a2a34'; ctx.fillRect(sx, sy + 12, 30, 8); ctx.fillStyle = '#e0303a'; ctx.fillRect(sx + 30 - ((t * 14) % 36), sy + 14, 6, 4); }
  else if (c.id === 'bone-breaker') { for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { ctx.fillStyle = ['#ff5d73', '#f2c14e', '#5fd37a'][r]; ctx.fillRect(sx + 1 + i * 6, sy + 2 + r * 3, 5, 2); } ctx.fillStyle = '#c8f04e'; ctx.fillRect(sx + 15 + Math.sin(t * 2) * 12, sy + 14 - Math.abs(Math.sin(t * 3)) * 4, 2, 2); ctx.fillStyle = '#fbf1e0'; ctx.fillRect(sx + 10 + Math.sin(t * 2) * 10, sy + 19, 10, 2); }
  else if (c.id === 'paw-fu-tower') { ctx.fillStyle = '#7a4a22'; for (let i = 0; i < 3; i++) ctx.fillRect(sx + (i % 2 ? 6 : 0), sy + 6 + i * 7, 24, 1); ctx.fillStyle = '#5f9a3a'; ctx.fillRect(sx + 24, sy + 7, 1, 6); ctx.fillRect(sx + 27, sy + 7, 1, 6); const k = Math.floor(t * 3) % 2; PIX.blit(ctx, PIX.shibaHead(), sx + 6, sy + 10, 1); ctx.fillStyle = '#f4f2ff'; ctx.fillRect(sx + 8, sy + 19, 5, 2); if (k) { ctx.fillRect(sx + 13, sy + 18, 5, 1); ctx.fillStyle = '#fff6c0'; ctx.fillRect(sx + 18, sy + 17, 2, 2); } ctx.fillStyle = '#9b59d6'; ctx.fillRect(sx + 21 - k, sy + 17, 6, 3); }
  else if (c.id === 'street-sniffer') { ctx.fillStyle = '#2a2a34'; ctx.fillRect(sx, sy + 8, 30, 6); ctx.fillStyle = '#fbf1e0'; for (let i = 0; i < 5; i++) ctx.fillRect(sx + 2 + i * 6, sy + 11, 3, 1); ctx.fillStyle = '#f2c14e'; ctx.fillRect(sx + ((t * 12) % 40) - 8, sy + 9, 7, 4); ctx.fillStyle = '#c88a3c'; for (let i = 0; i < 4; i++) ctx.fillRect(sx + 3 + i * 7, sy + 18, 2, 2); ctx.fillStyle = '#3b8a5a'; ctx.fillRect(sx + 25, sy + 1, 4, 6); PIX.blit(ctx, PIX.shibaHead(), sx + 2 + ((t * 5) % 16), sy + 15, 1); }
  else if (c.id === 'bone-digger') { ctx.fillStyle = '#8a5a32'; ctx.fillRect(sx, sy + 5, 30, 17); ctx.fillStyle = '#5fb8f0'; ctx.fillRect(sx, sy, 30, 5); ctx.fillStyle = '#2a160c'; const d = (t * 6) % 14; ctx.fillRect(sx + 4, sy + 5, 4, 6 + d); ctx.fillRect(sx + 4, sy + 9 + d, 16, 4); ctx.fillStyle = '#fbf1e0'; ctx.fillRect(sx + 19, sy + 16, 5, 1); ctx.fillRect(sx + 19, sy + 15, 1, 3); ctx.fillRect(sx + 23, sy + 15, 1, 3); ctx.fillStyle = '#e0802c'; ctx.fillRect(sx + 4, sy + 5 + d, 4, 4); ctx.fillStyle = '#8a8494'; ctx.fillRect(sx + 12, sy + 6, 5, 4); }
  else if (c.id === 'pips-big-bark') { ctx.fillStyle = '#ff8a5c'; ctx.fillRect(sx, sy, 30, 22); ctx.fillStyle = '#5a2a6a'; ctx.fillRect(sx, sy + 8, 6, 14); ctx.fillRect(sx + 14, sy + 5, 7, 17); ctx.fillStyle = '#d0603a'; ctx.fillRect(sx, sy + 18, 30, 4); const px = sx + ((t * 9) % 30) - 4, hop = Math.round(Math.abs(Math.sin(t * 4)) * 4); ctx.fillStyle = '#e8892e'; ctx.fillRect(px, sy + 13 - hop, 6, 5); ctx.fillStyle = '#e33b3b'; ctx.fillRect(px - 3, sy + 14 - hop + Math.round(Math.sin(t * 12)), 4, 2); ctx.fillStyle = '#fbf1e0'; ctx.fillRect(px + 7, sy + 14 - hop, 1, 1); ctx.fillRect(px + 9, sy + 13 - hop, 1, 3); ctx.fillStyle = '#8a94b0'; ctx.fillRect(sx + 24 - ((t * 3) % 6), sy + 14, 5, 4); }
  else if (c.id === 'shiba-scuffle') { ctx.fillStyle = '#4f9a4a'; ctx.fillRect(sx, sy, 30, 22); ctx.fillStyle = '#fbf1e0'; ctx.fillRect(sx + 6 + Math.round(Math.sin(t * 2) * 3), sy + 10, 8, 2); const k = Math.floor(t * 4) % 2; ctx.fillStyle = '#e0802c'; ctx.fillRect(sx + 1 + k, sy + 8, 4, 4); ctx.fillStyle = '#3a7bd5'; ctx.fillRect(sx + 1 + k, sy + 11, 4, 1); ctx.fillStyle = '#c86a2a'; ctx.fillRect(sx + 13 - k, sy + 8, 4, 4); ctx.fillStyle = '#d6302f'; ctx.fillRect(sx + 13 - k, sy + 11, 4, 1); if (k) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(sx + 8, sy + 6, 2, 2); } }
  else if (GAMES[c.id]?.marquee) GAMES[c.id].marquee(ctx, sx, sy, t);
  else { ctx.fillStyle = '#c0392b'; for (let i = 0; i < 3; i++) ctx.fillRect(sx + (i % 2 ? 4 : 0), sy + 4 + i * 6, 26, 2); ctx.fillStyle = '#e0802c'; ctx.fillRect(sx + 4 + ((t * 6) % 18), sy + 15, 4, 4); }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.fillStyle = '#00000055'; ctx.fillRect(x + 4, y + 40, CW - 8, 10); ctx.fillStyle = '#d6302f'; ctx.fillRect(x + 8, y + 43, 4, 4); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x + CW - 11, y + 43, 3, 3); ctx.fillRect(x + CW - 7, y + 43, 3, 3);
  ctx.fillStyle = '#1a1424'; ctx.fillRect(x + CW / 2 - 4, y + 53, 8, 3); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x + CW / 2 - 1, y + 53, 2, 2);
  if (skin === 'neon') { ctx.strokeStyle = c.color; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now * 4); ctx.strokeRect(x - 0.5, y - 0.5, CW + 1, CH + 1); ctx.globalAlpha = 1; }
  if (c.id === 'inu-rescue') text('LIVE', x + CW / 2, y + CH - 8, '#5fd37a', 5, 'center');
  else drawCabStars(x, y, Stars.count(A.stars, c.id));
}
function drawCabStars(x, y, n) { const x0 = x + Math.floor(CW / 2 - 6); for (let i = 0; i < 3; i++) { ctx.fillStyle = i < n ? '#f2c14e' : '#3a3058'; ctx.fillRect(x0 + i * 4, y - 5, 3, 3); } }
function drawStarter(now, cam) { const c = CABS.find((c) => c.id === Guide.STARTER_ID); if (!c) return;
  const sx = Math.round(c.x + CW / 2 - cam); if (sx < 10 || sx > VIEW_W - 10) return;
  const bob = Math.round(Math.sin(now * 6) * 2), ay = CY + CH + 1 + bob;
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(sx, ay); ctx.lineTo(sx - 6, ay + 8); ctx.lineTo(sx + 6, ay + 8); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 4); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(c.x - cam) - 1, CY - 1, CW + 2, CH + 2); ctx.globalAlpha = 1;
}

// ---------- cabinet ----------
const modeKey = (C) => MET.boardKey(C.id, C.gmode);
const ghostKey = (C) => 'inuarcade.ghost.v2.' + modeKey(C); // v2: old replays would desync on the remixed rules
function syncHelp() { const b = $('#b-help'); if (b) b.hidden = A.scene !== 'cab'; }
function showHowto(id) { const card = Guide.card(GAMES[id]?.META); const h = $('#howto'); if (!h) return; $('#howto-ctl').textContent = card.controls; $('#howto-goal').textContent = card.goal; $('#howto-inu').textContent = card.inu; paintGhostNotice(id); h.hidden = false; fitHowto(); }
function paintGhostNotice(id) {
  const card = $('#howto')?.querySelector('.howto-card'); if (!card) return;
  let el = $('#howto-ghost');
  if (!el) { el = document.createElement('p'); el.id = 'howto-ghost'; el.className = 'ghost'; const btn = card.querySelector('button'); card.insertBefore(el, btn || null); }
  const note = Ghost.notice(A.cab?.id === id ? A.cab : null);
  el.textContent = note?.text || '';
  el.classList.remove('miss', 'race'); if (note) el.classList.add(note.kind);
  el.hidden = !note;
}
function fitHowto() {
  const h = $('#howto'), card = h?.querySelector('.howto-card'), stage = $('#stage');
  if (!h || h.hidden || !card || !stage) return;
  const maxW = Math.max(48, stage.clientWidth - 16), maxH = Math.max(48, stage.clientHeight - 16);
  card.style.maxWidth = maxW + 'px'; card.style.maxHeight = maxH + 'px'; card.style.width = '100%';
  let px = stage.clientWidth < 280 ? 9 : 11;
  const tune = () => {
    const tight = px <= 8;
    card.style.fontSize = px + 'px';
    card.style.lineHeight = tight ? '1.15' : '1.35';
    card.style.padding = tight ? '8px 10px' : '12px 14px';
    for (const p of card.querySelectorAll('p')) p.style.margin = tight ? '2px 0' : '';
    const btn = card.querySelector('button');
    if (btn) { btn.style.fontSize = px + 'px'; btn.style.padding = tight ? '3px 8px' : ''; btn.style.margin = tight ? '4px 0 0' : ''; btn.style.boxShadow = tight ? '2px 2px 0 #000' : ''; }
  };
  tune();
  const tooBig = () => card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1;
  for (let i = 0; i < 20 && px > 6 && tooBig(); i++) { px = Math.round((px - 0.5) * 10) / 10; tune(); }
  card.dataset.fitPx = String(px);
  if (!fitHowto.armed) { fitHowto.armed = true; document.fonts?.ready?.then(() => fitHowto()).catch(() => {}); }
}
function hideHowto(mark) { const h = $('#howto'); if (h) h.hidden = true; if (mark && A.cab) Guide.markHowto(LS, A.cab.id); }
function readChallenge(id) {
  let raw = '';
  try { raw = new URLSearchParams(location.search).get('ghost') || ''; } catch { return { challenge: null, miss: false }; }
  if (!raw) return { challenge: null, miss: false };
  const g = Ghost.parse(raw);
  if (!g || g.game !== id) return { challenge: null, miss: true };
  return { challenge: g, miss: false };
}
function openCab(id) {
  const G = GAMES[id]; setRes(G.W, G.H); document.body.classList.toggle('twobtn', G.META.buttons >= 2); document.body.classList.toggle('threebtn', G.META.buttons === 3); A.scene = 'cab'; A.cab = { id, G, mode: 'title', t: 0, gmode: LS.getItem('inuarcade.mode') || 'classic', s: G.create(1), ini: [...A.initials], cur: 0, parts: [] };
  if (!MET.MODE_IDS.includes(A.cab.gmode)) A.cab.gmode = 'classic';
  const ch = readChallenge(id); A.cab.challenge = ch.challenge; A.cab.ghostMiss = ch.miss; A.cab.challengeOff = false;
  document.title = `${G.META.title.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase())} · Inu Arcade`;
  syncHelp(); if (!Guide.howtoSeen(LS, id)) showHowto(id); else hideHowto(false);
}
function newRun(C, seed, forcedMod) { const mod = forcedMod !== undefined ? forcedMod : MET.modFor(C.gmode); const s = MET.applyMod(C.G.create(seed, { inu: C.gmode !== 'classic' }), mod); if (Assist.applies(LS, C.id)) s.lives = (s.lives || 1) + 1; C.G.applySkin?.(s, A.purse.skins[C.id] || []); return { s, mod }; }
function startPlay() { const C = A.cab; hideHowto(true); Guide.markPlayed(LS);
  const race = !!(C.challenge && !C.challengeOff);
  if (race) { C.gmode = C.challenge.mode; LS.setItem('inuarcade.mode', C.gmode); }
  const seed = race ? C.challenge.seed : C.gmode === 'daily' ? MET.dailySeed(C.id) : (Math.random() * 1e9) | 0;
  const r = newRun(C, seed, race ? C.challenge.mod : undefined);
  C.s = r.s; C.mod = r.mod; C.seed = seed; C.masks = []; C.runStart = Date.now(); C.mode = 'play'; C.t = 0; C.paused = false; C.parts = []; C.assist = Assist.applies(LS, C.id);
  if (race) {
    const g = C.challenge;
    C.ghost = { g, s: MET.applyMod(C.G.create(g.seed, { inu: g.mode !== 'classic' }), g.mod), ms: g.masks, i: 0, challenge: true };
  } else {
    const g = loadGhost(C); C.ghost = g ? { g, s: MET.applyMod(C.G.create(g.seed, { inu: g.mode !== 'classic' }), g.mod), ms: MET.decode(g.rle), i: 0 } : null;
  }
  playJingle(C.id); input.clear(); }
function loadGhost(C) { try { return JSON.parse(LS.getItem(ghostKey(C))); } catch { return null; } }
function stepFx(C, dt) { const s = C.s;
  const juice = Juice.shakeOn(A.juice, A.reduced);
  for (const f of s.fx.splice(0)) { const n = Math.min(juice ? f.n + 2 : f.n, 12); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 70; C.parts.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, c: f.c, t: 0.4 + Math.random() * 0.4 }); } }
  for (const p of C.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.t -= dt; } C.parts = C.parts.filter((p) => p.t > 0).slice(-400);
  for (const p of s.pops) { p.t -= dt * 0.8; p.y -= 14 * dt; } s.pops = s.pops.filter((p) => p.t > 0); s.shake = Math.max(0, (s.shake || 0) - dt); }
function updateCab(dt, inp) {
  const C = A.cab, G = C.G; C.t += dt; const P = inp.pressed;
  if (P.has('back') && C.mode !== 'initials') { input.setP2(false); return go(null); }
  if (C.mode === 'title') { if (P.has('left') || P.has('right') || P.has('up') || P.has('down')) { const i = MET.MODE_IDS.indexOf(C.gmode), d = P.has('left') || P.has('up') ? -1 : 1; C.gmode = MET.MODE_IDS[(i + d + 3) % 3]; LS.setItem('inuarcade.mode', C.gmode); sfx('blip'); C.t = 0; if (C.challenge) { C.challengeOff = true; paintGhostNotice(C.id); } }
    if (P.has('a') || P.has('start')) return startPlay(); if (C.t > 8) startAttract(C); return; }
  if (C.mode === 'attract') { const D = C.demo; const m = D.ms ? D.ms[D.i++] : null; G.step(C.s, dt * (D.mod?.speed || 1), D.ms ? MET.fromMask(m ?? 0) : G.bot(C.s)); C.s.fx.length = 0; C.s.pops.length = 0;
    if (P.has('a') || P.has('start')) return startPlay(); if (C.s.over || C.t > 25 || (D.ms && D.i >= D.ms.length)) { C.mode = 'title'; C.t = 0; } return; }
  if (C.mode === 'play') { if (P.has('start')) { C.paused = !C.paused; sfx('blip'); } if (C.paused) { setMusic(false); return; }
    if (C.hitHold > 0) { C.hitHold--; stepFx(C, dt); return; }
    const m = MET.toMask(inp); C.masks.push(m); const gi = MET.fromMask(m); if (G.META.coop2p) gi.p2 = inp.p2;
    const spd = (C.mod?.speed || 1) * (C.assist ? Assist.SPEED : 1);
    G.step(C.s, dt * spd, gi); if (G.META.coop2p) input.setP2(!!C.s.unranked); for (const e of C.s.ev) { sfx(e); Juice.pulse(e, { haptics: A.juice.haptics, reduced: A.reduced }); } stepFx(C, dt);
    if (C.ghost && !C.ghost.s.over && C.ghost.i < C.ghost.ms.length) {
      try { const gs = C.ghost.s; G.step(gs, dt * (C.ghost.g.mod?.speed || 1), MET.fromMask(C.ghost.ms[C.ghost.i++])); gs.fx.length = 0; gs.pops.length = 0; gs.ev.length = 0; }
      catch { C.ghost = null; C.ghostMiss = true; }
    }
    setMusic(true, Math.min(3, (C.s.level - 1) + (C.s.lives <= 1 ? 1 : 0) + (C.gmode !== 'classic' ? 1 : 0)), C.G.META.music || 'arcade');
    if (!C.s.over && C.s.hitstop == null) { const hold = Juice.hitHold(C.s.ev, { shake: A.juice?.shake !== false, reduced: A.reduced }); if (hold) C.hitHold = hold; }
    if (C.s.over) { C.mode = 'over'; C.t = 0; setMusic(false); input.setP2(false); C.final = C.s.unranked ? 0 : MET.finalScore(C.s.score, C.mod); // co-op 2P runs are unranked: no initials, ghost, tickets or prize submit
      V.post('inu-arcade:score', { cabinetId: C.id, score: C.final, mode: C.gmode, durationMs: Date.now() - (C.runStart || Date.now()) }); } return; } // UX-only toast for a framing Inu Verse
  stepFx(C, dt);
  if (C.mode === 'over') { if (C.t > 2.2) { if (C.assist) return finishRun(); if (C.final > 0) { C.mode = 'initials'; C.ini = [...A.initials]; C.cur = 0; } else { C.mode = 'title'; } C.t = 0; } return; }
  if (C.mode === 'initials') {
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; const ch = (d) => { const i = L.indexOf(C.ini[C.cur]); C.ini[C.cur] = L[(i + d + L.length) % L.length]; sfx('blip'); };
    if (P.has('up')) ch(1); if (P.has('down')) ch(-1); if (P.has('left') && C.cur > 0) { C.cur--; sfx('blip'); }
    if (P.has('right') || P.has('a') || P.has('start')) { if (C.cur < 2 && !P.has('start')) { C.cur++; sfx('select'); } else finishRun(); }
    return;
  }
  if (C.mode === 'results') { if (!panelOpen() && (P.has('a') || P.has('start'))) startPlay(); }
}
function startAttract(C) { C.mode = 'attract'; C.t = 0; const g = loadGhost(C);
  if (g) { C.s = MET.applyMod(C.G.create(g.seed, { inu: g.mode !== 'classic' }), g.mod); C.demo = { ms: MET.decode(g.rle), i: 0, mod: g.mod, label: 'REPLAY: YOUR BEST RUN' }; }
  else { const r = newRun(C, (Math.random() * 1e9) | 0); C.s = r.s; C.demo = { ms: null, mod: r.mod, label: 'DEMO' }; } }
function finishRun() {
  const C = A.cab, key = modeKey(C), score = C.final;
  const plan = Assist.settle({ assist: !!C.assist, unranked: !!C.s.unranked, freePlay: !!C.G.META.freePlay });
  let rank = 0, drank = 0, entry = null, newGhost = false;
  if (plan.board) {
    A.initials = C.ini.join(''); entry = S.addScore(A.db, key, { name: A.initials, score, wallet: wallet().simulated ? null : wallet().address });
    if (entry) {
      const all = S.board(A.db, key, 'all', Date.now(), 100), day = S.board(A.db, key, 'daily', Date.now(), 100);
      rank = all.findIndex((e) => e.name === entry.name) + 1; drank = day.findIndex((e) => e.name === entry.name) + 1;
      const prev = loadGhost(C); if (plan.ghost && (!prev || score > (prev.score || 0))) { try { LS.setItem(ghostKey(C), JSON.stringify({ seed: C.seed, mode: C.gmode, mod: C.mod, score, rle: MET.encode(C.masks), at: Date.now(), name: A.initials })); newGhost = true; C.hasGhost = null; } catch {} }
    }
  }
  const ev = todayEvent(), hit = plan.event && EV.qualifies(A.purse, ev, { game: C.id, mode: C.gmode, score });
  const got = plan.bones ? R.grant(A.purse, C.id, score, new Date(), hit ? ev.bones : 0) : { bones: 0, tickets: 0, bonus: 0 }; let evr = null;
  if (hit) { evr = EV.markDone(A.purse, ev); evr.bonus = got.bonus; evr.goal = ev.goal; A.cheer = 4; if (evr.cosmetic) A.profile.cosmetics = [...new Set([...(A.profile.cosmetics || []), evr.cosmetic.id])]; }
  const run = { game: C.id, mode: C.gmode, score, level: C.s.level, stats: C.s.stats || {} };
  const ach = plan.achievements ? MET.evalAchievements(A.purse, run) : [];
  if (!plan.achievements && plan.bones) { A.purse.played ||= {}; A.purse.played[C.id] = (A.purse.played[C.id] || 0) + 1; }
  const mastered = plan.stars ? Stars.award(LS, run) : { record: A.stars, earned: 0, stars: Stars.count(A.stars, C.id) };
  if (plan.stars) A.stars = mastered.record; // cosmetic only, and never on an Assist run
  let ghostId = null;
  if (plan.ghost) { const stored = loadGhost(C); if (stored?.rle) ghostId = Ghost.pack({ game: C.id, initials: stored.name || A.initials, score: stored.score, mode: stored.mode || C.gmode, seed: stored.seed, mod: stored.mod, rle: stored.rle }); }
  save(); sfx('ticket'); C.mode = 'results'; C.t = 0; C.result = { score, raw: C.s.score, mult: C.mod?.mult || 1, gmode: C.gmode, rank, drank, got, ach, newGhost, level: C.s.level, event: evr, stars: mastered.stars, starEarned: mastered.earned, assist: !!C.assist, ghostId };
  if (plan.board && entry) S.postScore(key, entry); showResults(C.id, C.result);
  try { globalThis.InuProfile?.gameOver?.({ score }); } catch {} // guests: Hall of Fame / Kennel Chest prompt (kibble-pay /inu-profile.js)
  // wallet-signed score -> kibble-pay prize board, cups and tournaments. Assist and free-play never post.
  const w = wallet(); if (plan.prize && w?.submitScore && w.address) w.submitScore(C.id, score, Date.now() - (C.runStart || Date.now())).then((r) => note(r.ok ? 'Posted to the $KIBBLE prize board (wallet-signed).' : 'Prize board: ' + r.reason)).catch((e) => note('Prize board: ' + e.message));
  function note(m) { C.result.posted = m; const pn = document.getElementById('panel'); if (pn && !pn.hidden && pn.dataset.kind === 'results') document.getElementById('pbody').insertAdjacentHTML('beforeend', `<p class="small">${m.replace(/[<>&]/g, '')}</p>`); }
}
function drawHUD(C) { const s = C.s, G = C.G, W = G.W, H = G.H; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 20); const hi = Math.max(S.board(A.db, modeKey(C), 'all')[0]?.score || 0, MET.finalScore(s.score, C.mod));
  text('1UP', 8, 1, '#ff5d73', 8, 'left', false); text(String(s.score).padStart(6, '0'), 8, 10, '#fbf1e0', 8, 'left', false);
  text('HI-SCORE', W / 2 + 18, 1, '#ff5d73', 8, 'center', false); text(String(hi).padStart(6, '0'), W / 2 + 18, 10, '#fbf1e0', 8, 'center', false);
  text(C.gmode === 'classic' ? 'CLASSIC' : C.gmode === 'daily' ? 'DAILY' : 'INU', W - 4, 2, C.gmode === 'classic' ? '#8a7ac4' : '#ff5d73', 5, 'right', false); if (C.mod) text('x' + C.mod.mult, W - 4, 11, '#f2c14e', 5, 'right', false);
  for (let i = 0; i < Math.min(5, s.lives - 1); i++) { ctx.fillStyle = '#e8892e'; ctx.fillRect(8 + i * 11, H - 12, 8, 7); ctx.fillRect(8 + i * 11, H - 14, 2, 2); ctx.fillRect(14 + i * 11, H - 14, 2, 2); }
  if (C.assist) { ctx.fillStyle = '#14304a'; ctx.fillRect(W - 46, H - 14, 40, 10); text('ASSIST', W - 26, H - 12, '#7ef0ff', 5, 'center', false); } }
function centerBox(W, y, h) { ctx.fillStyle = '#000d'; ctx.fillRect(8, y, W - 16, h); ctx.strokeStyle = '#3a2a6a'; ctx.strokeRect(8.5, y + 0.5, W - 17, h - 1); }
function sText(str, x, y, col, align = 'center') { ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.textAlign = 'left'; }
function drawCab(now) {
  const C = A.cab, G = C.G, M = G.META, W = G.W, H = G.H, X = W / 2;
  if (C.mode === 'title') {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07051a'); g.addColorStop(1, '#170828'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#25124a'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 12; i++) { const y = H - 70 + i * i * 0.5 + ((now * 8) % 6); ctx.moveTo(0, y); ctx.lineTo(W, y); } for (let i = -8; i <= 8; i++) { ctx.moveTo(X + i * 6, H - 70); ctx.lineTo(X + i * 30, H); } ctx.stroke(); // one path, one stroke
    AMB.drawTitleAmbient(ctx, C.id, W, H, now, A.fxLevel());
    const skins = A.purse.skins[C.id] || []; if (skins.length) { ctx.strokeStyle = skins.includes('gold') ? '#f2d070' : M.color; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2); }
    const words = M.title.split(' '); words.forEach((w, i) => { text(w, X + 1, 14 + i * 20, '#000', 16, 'center', false); text(w, X, 13 + i * 20, M.color, 16, 'center', false); });
    let y = 58; wrap(M.blurb, 40).forEach((l) => { sText(l, X, y, '#c8bce8'); y += 9; }); y += 4;
    MET.MODE_IDS.forEach((m, i) => { const on = m === C.gmode, bx = 8 + i * ((W - 16) / 3), bw = (W - 16) / 3 - 2; ctx.fillStyle = on ? (m === 'classic' ? '#6a52c4' : '#ff5d73') : '#1a1438'; ctx.fillRect(bx, y, bw, 13); text(m === 'daily' ? 'DAILY' : m === 'inu' ? 'INU' : 'CLASSIC', bx + bw / 2, y + 3, on ? '#fff' : '#6a5a9a', 6, 'center', false); });
    C.modeY = y; y += 18;
    if (Assist.eligible(C.id)) { C.assistY = y; const on = !!A.assistOn; text(on ? 'ASSIST ON' : 'ASSIST OFF', X, y, on ? '#7ef0ff' : '#8a7ac4', 6, 'center'); y += 11; }
    const mod = MET.modFor(C.gmode); const info = C.gmode === 'classic' ? wrap(MET.MODES.classic.desc + ' ' + (M.classicNote || ''), 40) : wrap(M.inuMove, 40), modl = C.gmode === 'classic' ? [] : wrap(`WEEKLY: ${mod.name}. ${mod.desc}`, 40);
    info.forEach((l) => { sText(l, X, y, '#fbf1e0'); y += 9; }); modl.forEach((l) => { sText(l, X, y, '#f2c14e'); y += 9; }); if (C.gmode === 'daily') { sText(`TODAY'S SEED #${MET.dailySeed(C.id) % 100000}`, X, y, '#7ef0ff'); y += 9; }
    y += 6; text('TOP PUPS', X, y, '#f2c14e', 8, 'center'); y += 12;
    S.board(A.db, modeKey(C), C.gmode === 'daily' ? 'daily' : 'all', Date.now(), 5).forEach((e, i) => { text(`${i + 1} ${e.name} ${String(e.score).padStart(6, ' ')}`, X, y, i ? '#fbf1e0' : '#7ef0ff', 8, 'center'); y += 11; });
    if (Math.floor(now * 2) % 2) text(isTouch ? 'PRESS START' : 'PRESS SPACE', X, H - 48, '#ff5d73', 8, 'center');
    sText('◀ ▶ CHANGE MODE' + (isTouch ? '' : ' · ESC: HALL'), X, H - 36, '#8a7ac4');
    if (C.ghostMiss) { ctx.fillStyle = '#3a1020'; ctx.fillRect(28, 108, W - 56, 16); text('ghost not found', X, 112, '#ff5d73', 8, 'center'); }
    else if (C.challenge && !C.challengeOff) { ctx.fillStyle = '#10283a'; ctx.fillRect(20, 108, W - 40, 16); text('RACE ' + C.challenge.initials + ' ' + C.challenge.score, X, 112, '#9fd0ff', 8, 'center'); }
    else if ((C.hasGhost ??= { k: modeKey(C), v: !!loadGhost(C) }).k !== modeKey(C) ? (C.hasGhost = { k: modeKey(C), v: !!loadGhost(C) }).v : C.hasGhost.v) sText('Your best run races you as a ghost', X, H - 27, '#8a7ac4');
    const sp = R.SPONSORS[C.id], ev = todayEvent(), mine = ev.game === C.id, alt = A.reduced ? mine : Math.floor(now / 3) % 2 === 1;
    if (alt) sText(mine ? (EV.doneToday(A.purse, ev) ? '✓ TODAY\'S EVENT DONE · NEW ONE TOMORROW' : `★ TODAY'S EVENT: ${ev.mode === 'inu' ? 'INU' : 'CLASSIC'} ${ev.target.toLocaleString('en-US')}+ = +${ev.bones} BONES`) : `TODAY'S EVENT: ${ev.name}`, X, H - 14, mine ? '#f2c14e' : '#8a7ac4');
    else sText(sp ? `SPONSOR: ${sp.name}` : 'FREE PLAY · SKILL PRIZES ONLY', X, H - 14, '#5a4a8a');
    return;
  }
  if (!Juice.shakeOn(A.juice, A.reduced) && C.s) C.s.shake = 0;
  const sh = C.s.shake > 0 && C.mode === 'play' ? C.s.shake * 8 : 0; ctx.save(); if (sh) ctx.translate(Math.round((Math.random() - 0.5) * sh), Math.round((Math.random() - 0.5) * sh));
  G.draw(ctx, C.s, now, PIX);
  if (C.ghost && C.mode === 'play' && !C.ghost.s.over && G.ghostPos) { const gp = G.ghostPos(C.ghost.s, C.s); const tag = C.ghost.challenge ? (C.ghost.g.initials + ' ' + C.ghost.g.score) : 'BEST'; ctx.globalAlpha = 0.55; ctx.fillStyle = '#9fd0ff'; ctx.fillRect(gp.x - 6, gp.y - 8, 12, 14); ctx.globalAlpha = 1; ctx.font = '6px Silkscreen, monospace'; ctx.fillStyle = '#9fd0ff'; ctx.fillText(tag, Math.max(4, gp.x - 16), gp.y - 16); }
  if (C.mode === 'play' && C.ghost?.challenge) { ctx.fillStyle = '#10283a'; ctx.fillRect(W / 2 - 58, 22, 116, 12); text('RACE ' + C.ghost.g.initials + ' ' + C.ghost.g.score, X, 24, '#9fd0ff', 6, 'center', false); }
  if (C.mode === 'play' && C.ghostMiss) { ctx.fillStyle = '#3a1020'; ctx.fillRect(W / 2 - 58, 22, 116, 12); text('ghost not found', X, 24, '#ff5d73', 6, 'center', false); }
  const juicy = Juice.shakeOn(A.juice, A.reduced);
  for (const p of C.parts) { ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.c; const z = juicy ? 2 : 1.5; ctx.fillRect(p.x | 0, p.y | 0, z, z); } ctx.globalAlpha = 1;
  for (const p of C.s.pops) { ctx.globalAlpha = Math.min(1, p.t * 2); const px = Math.max(30, Math.min(W - 30, p.x)); ctx.fillStyle = '#000c'; ctx.fillRect(px - 16, p.y - 1, 32, 8); text(p.text, px, p.y, p.c, juicy ? 6 : 5, 'center'); } ctx.globalAlpha = 1;
  ctx.restore(); drawHUD(C);
  if (C.mode === 'attract') { centerBox(W, H / 2 - 18, 34); text(C.demo.label.replace('REPLAY: ', ''), X, H / 2 - 12, M.color, 5, 'center'); if (Math.floor(now * 2) % 2) text(isTouch ? 'PRESS START' : 'PRESS SPACE', X, H / 2 + 2, '#fbf1e0', 8, 'center'); }
  if (C.mode === 'play' && C.paused) { centerBox(W, H / 2 - 12, 22); text('PAUSED', X, H / 2 - 5, '#f2c14e', 8, 'center'); }
  if (C.mode === 'play' && C.s.flash > 0.6) { ctx.fillStyle = `rgba(255,60,60,${(C.s.flash - 0.6) * 0.4})`; ctx.fillRect(0, 0, W, H); }
  if (C.mode === 'over') { centerBox(W, H / 2 - 24, 48); text('GAME OVER', X, H / 2 - 16, '#ff5d73', 8, 'center'); text(C.s.unranked ? 'CO-OP ' + C.s.score + ' UNRANKED' : 'SCORE ' + C.final, X, H / 2, '#fbf1e0', 8, 'center'); if (C.mod) sText(`${C.s.score} x${C.mod.mult} weekly`, X, H / 2 + 12, '#f2c14e'); }
  if (C.mode === 'initials') { centerBox(W, H / 2 - 56, 112); text('NEW SCORE', X, H / 2 - 48, '#f2c14e', 8, 'center'); text(String(C.final), X, H / 2 - 36, '#fbf1e0', 8, 'center'); text('YOUR INITIALS', X, H / 2 - 22, '#fbf1e0', 8, 'center');
    C.ini.forEach((ch, i) => { const x = X - 30 + i * 24; if (i === C.cur && Math.floor(now * 4) % 2) { ctx.fillStyle = M.color; ctx.fillRect(x - 2, H / 2 + 12, 20, 2); } text(ch, x, H / 2 - 6, i === C.cur ? M.color : '#fbf1e0', 16); });
    sText('UP/DOWN letter · A next', X, H / 2 + 20, '#8a7ac4'); sText(`${MET.MODES[C.gmode].name} boards`, X, H / 2 + 30, '#8a7ac4'); }
  if (C.mode === 'results') { centerBox(W, H / 2 - 30, 60); text(`${C.result.score} PTS`, X, H / 2 - 22, '#f2c14e', 8, 'center'); text(`#${C.result.drank} TODAY`, X, H / 2 - 10, '#fbf1e0', 8, 'center'); sText(`+${C.result.got.bones} Bones  +${C.result.got.tickets} tickets`, X, H / 2 + 2, '#5fd37a'); if (C.result.event) sText('★ DAILY EVENT COMPLETE', X, H / 2 + 22, '#f2c14e'); if (Math.floor(now * 2) % 2) sText('A: PLAY AGAIN', X, H / 2 + 14, '#fbf1e0'); }
}
// bloom: blurred additive copy of the frame (CRT mode). Skipped where ctx.filter is unsupported.
const bloomCv = document.createElement('canvas'); const bctx = bloomCv.getContext('2d'); const canFilter = 'filter' in bctx;
function bloom() { if (!A.crt || !canFilter) return; const bw = cv.width >> 1, bh = cv.height >> 1; if (bloomCv.width !== bw || bloomCv.height !== bh) { bloomCv.width = bw; bloomCv.height = bh; } bctx.filter = 'none'; bctx.clearRect(0, 0, bw, bh); bctx.drawImage(cv, 0, 0, bw, bh); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.32; ctx.filter = 'blur(2px)'; ctx.imageSmoothingEnabled = true; ctx.drawImage(bloomCv, 0, 0, cv.width, cv.height); ctx.restore(); ctx.imageSmoothingEnabled = false; }

// ---------- canvas pointer (tap/click) ----------
function toCanvas(e) { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * cv.width, y: ((e.clientY - r.top) / r.height) * cv.height }; }
cv.addEventListener('pointerdown', (e) => { unlockAudio(); if (panelOpen()) return; const p = toCanvas(e);
  if (A.scene === 'lobby' && p.y <= 12 && p.x >= VIEW_W - 36) { sfx('select'); showPlayerCard(); return; }
  if (A.scene === 'lobby' && ((p.y >= BAND_TOP.y && p.y < BAND_TOP.y + BAND_TOP.h) || (p.y >= BAND_FEED.y && p.y < BAND_FEED.y + BAND_FEED.h))) { sfx('select'); showToday(); return; }
  if (A.scene === 'lobby') { p.x += A.lobbyCam || 0; const L = A.lobby; const c = CABS.find((c) => { const r = cabRect(c); return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h + 8; });
    const tg = lobbyTargets(); let t = c ? tg.find((t) => t.id === c.id) : null;
    if (!t && p.x >= COUNTER.x - 4 && p.x <= COUNTER.x + COUNTER.w + 4 && p.y >= COUNTER.y - 32 && p.y <= COUNTER.y + COUNTER.h) t = tg.find((t) => t.kind === 'prizes');
    if (!t && p.x >= BOARD.x && p.x <= BOARD.x + BOARD.w && p.y <= BOARD.y + BOARD.h) t = tg.find((t) => t.kind === 'scores');
    if (!t && p.x >= CARD.x - 2 && p.x <= CARD.x + CARD.w + 2 && p.y >= CARD.y - 4 && p.y <= CARD.y + CARD.h) t = tg.find((t) => t.kind === 'card');
    if (!t && p.x >= PLAQUE.x && p.x <= PLAQUE.x + PLAQUE.w && p.y >= PLAQUE.y && p.y <= PLAQUE.y + PLAQUE.h) t = tg.find((t) => t.kind === 'card');
    if (t) { L.target = { x: t.x, y: t.y }; L.pending = t; } else L.target = { x: p.x, y: Math.max(FLOOR_Y + 6, p.y) }; return; }
  if (A.scene === 'cab' && A.cab.mode === 'title' && p.y >= A.cab.modeY - 3 && p.y <= A.cab.modeY + 16) { const i = Math.max(0, Math.min(2, Math.floor((p.x - 8) / ((cv.width - 16) / 3)))); A.cab.gmode = MET.MODE_IDS[i]; LS.setItem('inuarcade.mode', A.cab.gmode); sfx('blip'); A.cab.t = 0; return; }
  if (A.scene === 'cab' && A.cab.mode === 'title' && Assist.eligible(A.cab.id) && p.y >= (A.cab.assistY || -99) && p.y <= A.cab.assistY + 12) { A.setAssist(!A.assistOn); return; }
  if (A.scene === 'cab' && ['title', 'attract'].includes(A.cab.mode)) startPlay(); });
for (const ev of ['keydown', 'touchstart', 'touchend', 'pointerup', 'click']) addEventListener(ev, unlockAudio, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockAudio(); });

// ---------- loop ----------
// vsync snap: rAF timestamps wobble +-1-2ms, so a raw 1/60 accumulator ran 0 or 2 sim steps on many frames (visible stutter).
export function snapDt(dt) { const k = Math.round(dt * 60); return k >= 1 && Math.abs(dt - k / 60) < 0.002 ? k / 60 : dt; }
let last = performance.now(), acc = 0;
// B (second action) only exists in two-button cabinets while playing; everywhere else it acts as A, so X keeps working as before.
function twoBtn(inp) { const n = A.scene === 'cab' && A.cab?.mode === 'play' ? A.cab.G.META.buttons || 1 : 1; if (n < 3) { if (inp.c) inp.b = true; if (inp.pressed.has('c')) inp.pressed.add('b'); inp.c = false; }
  if (n < 2) { if (inp.b) inp.a = true; if (inp.pressed.has('b')) inp.pressed.add('a'); } return inp; }
function frame(t) {
  const dt = snapDt(Math.min(0.1, (t - last) / 1000)); last = t; acc += dt; const now = t / 1000; let nSteps = 0; A.gamepad?.poll();
  while (acc >= 1 / 60 - 1e-6) { acc = Math.max(0, acc - 1 / 60); nSteps++; const inp = twoBtn(input.snapshot()); if (!panelOpen()) { if (A.scene === 'lobby') updateLobby(1 / 60, inp); else if (A.scene === 'cab') updateCab(1 / 60, inp); } else if (inp.pressed.has('back')) closePanel(); input.frame(); }
  (window.__stepHist ||= {})[nSteps] = (window.__stepHist[nSteps] || 0) + 1; // jitter probe
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  if (A.scene === 'lobby') drawLobby(now); else if (A.scene === 'cab') drawCab(now);
  bloom(); ambience();
  requestAnimationFrame(frame);
}
// Ambient music: soft hall loop in the lobby, the cabinet's attract loop on its title/demo screens. Audio only exists after the
// first user gesture (unlockAudio) and the 🔊 mute + Settings volume apply; gameplay music (setMusic in updateCab) takes over in play.
function ambience() { const want = A.scene === 'lobby' ? 'hall' : A.scene === 'cab' && (A.cab.mode === 'title' || A.cab.mode === 'attract') ? 'attract:' + A.cab.id : null, cur = musicTrack();
  if (want) { if (cur !== want) setMusic(true, 0, want); } else if (cur === 'hall' || cur?.startsWith('attract:')) setMusic(false); }
A.crt = LS.getItem('inuarcade.crt') !== '0'; const crtB = $('#b-crt'); const setCrt = () => { document.body.classList.toggle('crt', A.crt); crtB.innerHTML = A.crt ? '📺<span class="lbl"> CRT</span>' : '📺<span class="lbl"> off</span>'; }; setCrt(); crtB.onclick = () => { A.crt = !A.crt; LS.setItem('inuarcade.crt', A.crt ? '1' : '0'); setCrt(); };
$('#b-ach').onclick = () => showAchievements();
// Settings (⚙): optional virtual joystick, shared by every cabinet. Saved in localStorage + the wallet cloud save.
{ const sb = document.createElement('button'); sb.className = 'tb'; sb.id = 'b-settings'; sb.title = 'Settings'; sb.textContent = '⚙'; sb.setAttribute('aria-label', 'Settings');
  $('#bar').insertBefore(sb, $('#b-shop') || $('#purse')); sb.onclick = () => showSettings(); }
A.settings = JOY.loadSettings(LS);
A.joy = JOY.createJoystick($('#pad'), () => JOY.joyMode(A.cab?.id, A.cab?.mode === 'play'));
input.setJoystick(A.joy); A.joy.set(A.settings.joystick);
A.setJoystick = (on) => { A.settings.joystick = !!on; JOY.saveSettings(LS, { joystick: !!on }); input.clear(); A.joy.set(!!on); A.walletUi?.save?.().catch?.(() => {}); };
A.juice = Juice.load(LS);
A.setJuice = (patch) => { A.juice = Juice.save(LS, { ...A.juice, ...patch }); sfx('blip'); };
A.assistOn = Assist.enabled(LS);
A.setAssist = (on) => { A.assistOn = !!on; Assist.setEnabled(LS, !!on); if (A.cab) A.cab.t = 0; sfx('blip'); };
// Gamepads (Bluetooth / USB PS5, PS4, Xbox...): mapped onto the same virtual keys (see core/gamepad.js). Hot-plug events +
// polling in frame(); with no pad connected poll() returns before touching navigator.getGamepads.
{ const toastEl = () => { let t = $('#gp-toast'); if (!t) { t = document.createElement('div'); t.id = 'gp-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); $('#stage').appendChild(t); } return t; };
  let tt = 0; A.padToast = (info, on) => { const g = GPAD.GLYPHS[info.kind], t = toastEl();
    t.innerHTML = `<b><i class="gp-ico gp-${info.kind}">${info.kind === 'ps' ? '✕○□△' : 'ⒶⒷⓍⓎ'}</i> ${g.name} ${on ? 'connected' : 'disconnected'}</b>` + (on ? `<small>${GPAD.padHints(info.kind)}</small>` : '');
    t.className = 'show' + (on ? '' : ' off'); clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, on ? 4000 : 2500); };
  const focusables = () => [...$('#panel').querySelectorAll('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')].filter((e) => !e.disabled && e.offsetParent !== null);
  const panelNav = (edge) => { const f = focusables(); if (!f.length) { if (edge.has('b')) closePanel(); return; } const cur = f.indexOf(document.activeElement);
    const el = cur >= 0 ? f[cur] : null, range = el?.type === 'range';
    if (range && (edge.has('left') || edge.has('right'))) { const st = +el.step || 0.05; el.value = String(Math.max(+el.min || 0, Math.min(+el.max || 1, +el.value + (edge.has('right') ? st : -st)))); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const mv = edge.has('down') || edge.has('right') ? 1 : edge.has('up') || edge.has('left') ? -1 : 0;
    if (mv) { const n = f[(cur < 0 ? (mv > 0 ? 0 : f.length - 1) : (cur + mv + f.length) % f.length)]; for (const e of f) e.classList.remove('gp-focus'); n.classList.add('gp-focus'); n.focus({ preventScroll: false }); return; }
    if (edge.has('a') || edge.has('start')) { (el || f.find((e) => e.classList.contains('gold')) || f.find((e) => e.id !== 'pclose' && e.tagName !== 'A') || f[0]).click(); return; } // nothing focused: the primary button, never an outside link
    if (edge.has('b')) closePanel(); }; // SELECT (back) already closes panels in frame()
  // Toolbar by pad: L1/R1 (LB/RB) move a focus ring along the toolbar (🛍️ Shop included); A/START presses, B/SELECT/up/down leaves.
  A.barFocus = -1; const barItems = () => [...document.querySelectorAll('#bar .tb')].filter((e) => e.offsetParent !== null);
  const barExit = () => { const it = barItems()[A.barFocus]; it?.classList.remove('gp-focus'); it?.blur(); A.barFocus = -1; };
  const barNav = (edge) => { const it = barItems(); if (!it.length) return false;
    if (edge.has('lb') || edge.has('rb')) { const d = edge.has('rb') ? 1 : -1; it[A.barFocus]?.classList.remove('gp-focus'); A.barFocus = A.barFocus < 0 ? (d > 0 ? 0 : it.length - 1) : (A.barFocus + d + it.length) % it.length; input.setPad(new Set()); it[A.barFocus].classList.add('gp-focus'); it[A.barFocus].focus(); return true; }
    if (A.barFocus < 0) return false;
    if (edge.has('left') || edge.has('right')) return barNav(new Set([edge.has('right') ? 'rb' : 'lb']));
    if (edge.has('a') || edge.has('start')) { const el = it[A.barFocus]; barExit(); el?.click(); return true; }
    if (edge.has('b') || edge.has('back') || edge.has('up') || edge.has('down')) { barExit(); return true; } return true; };
  A.gamepad = GPAD.createGamepad({ getPads: () => navigator.getGamepads?.() || [], target: window, joy: () => A.joy,
    mode: () => JOY.joyMode(A.cab?.id, A.cab?.mode === 'play'),
    onKeys: (k) => input.setPad(A.barFocus >= 0 ? new Set() : k),
    onEdge: (e) => { unlockAudio(); if (panelOpen()) { if (A.barFocus >= 0) barExit(); panelNav(e); } else barNav(e); },
    onConnect: (i) => { A.padToast(i, true); document.body.classList.add('gamepad'); },
    onDisconnect: (i) => { A.padToast(i, false); if (!A.gamepad?.count) document.body.classList.remove('gamepad'); } }); }
$('#b-lobby').onclick = () => go(null); $('#b-scores').onclick = () => showScores(A.cab?.id); $('#b-prizes').onclick = () => showPrizes(); $('#b-profile').onclick = () => showProfile();
$('#upright-x')?.addEventListener('click', (e) => { e.stopPropagation(); Guide.dismissUpright(LS); fit(); });
$('#howto-ok')?.addEventListener('click', (e) => { e.stopPropagation(); hideHowto(true); });
$('#b-help')?.addEventListener('click', (e) => { e.stopPropagation(); if (A.cab) showHowto(A.cab.id); });
const mb = $('#b-mute'); const setMb = () => { mb.textContent = isMuted() ? '🔇' : '🔊'; mb.setAttribute('aria-label', isMuted() ? 'Unmute sound' : 'Mute sound'); mb.setAttribute('aria-pressed', String(isMuted())); }; setMb();
const toggleMute = () => { unlockAudio(); setMuted(!isMuted()); setMb(); }; mb.onclick = toggleMute;
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.target.closest?.('input')) toggleMute(); });
for (const b of document.querySelectorAll('#bar button')) b.addEventListener('click', (e) => e.currentTarget.blur());
$('#b-shop')?.addEventListener('click', () => SHOP.trackClick('shop', 'inu-arcade-menu')); // optional cosmetics link (new tab)
document.addEventListener('contextmenu', (e) => e.preventDefault());
export { startPlay, toLobby };
(async () => { try { await document.fonts.load(F(8)); await document.fonts.load('8px Silkscreen'); } catch {} refreshPurse(); go(routeId(), false); requestAnimationFrame(frame); V.post('inu-arcade:ready', { cabinetId: routeId() || 'arcade', embed: true }); })();

// ?wallet=<solana address> (e.g. from the Inu Verse arcade building): load that wallet's shared Shiba profile.
(async () => { try {
  const w = new URLSearchParams(location.search).get('wallet') || '';
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w) || A.profile.wallet === w && A.profile._loaded) return;
  const r = await fetch(`https://kibble-pay.vercel.app/api/profile?wallet=${encodeURIComponent(w)}`); const j = await r.json(); if (!j.exists) return;
  const keep = A.profile.outfit; A.profile = normalizeProfile(j.profile, w); A.profile._loaded = true;
  for (const k of Object.keys(keep || {})) if (!A.profile.outfit[k] && keep[k]) A.profile.outfit[k] = keep[k];
  LS.setItem('inuarcade.profile.v1', JSON.stringify(A.profile));
} catch {} })();
// ?p=<base64url profile JSON> (Inu Verse passes the player's Shiba even before a real wallet is connected).
try { const raw = new URLSearchParams(location.search).get('p'); if (raw && raw.length < 12000) {
  const json = decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))));
  const p = normalizeProfile(JSON.parse(json), new URLSearchParams(location.search).get('wallet') || undefined);
  const keep = A.profile.outfit; A.profile = p; for (const k of Object.keys(keep || {})) if (!A.profile.outfit[k] && keep[k]) A.profile.outfit[k] = keep[k];
  LS.setItem('inuarcade.profile.v1', JSON.stringify(A.profile)); } } catch {}
// 🏠 Back to Inu Verse hooks (kibble-pay mountHome): confirm mid-match, save first.
globalThis.__inuHome = { busy: () => A.cab ? 'Leave this cabinet and go back to Inu Verse? Your tickets and scores are saved first.' : false, save: () => save() };
