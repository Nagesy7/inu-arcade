// DOM panels: results + share, leaderboards & prize pools, prize counter, profile/wallet, Inu Rescue link.
import { A, GAMES, RESCUE_URL, save, go, startPlay, syncWallet } from './main.js'; import * as EV from './core/daily.js'; import * as SHOP from './core/shop.js';
import * as S from './core/scores.js'; import * as R from './core/rewards.js'; import { sfx } from './core/audio.js'; import * as MET from './core/meta.js';
import * as Card from './core/card.js';
import * as Friends from './core/friends.js';
import { avatarCanvas } from './vendor/inu-avatar.js'; import { normalizeProfile } from './vendor/profile-schema.js';
const $ = (q) => document.querySelector(q), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KIBBLE_PAY = 'https://kibble-pay.vercel.app';
export const panelOpen = () => !$('#panel').hidden;
export function openPanel(html, kind) { $('#pbody').innerHTML = html; $('#panel').hidden = false; $('#panel').dataset.kind = kind || ''; A.input.clear(); }
export function closePanel() { $('#panel').hidden = true; A.input?.clear(); }
$('#pclose').onclick = closePanel; $('#panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
export function refreshPurse() { $('#purse').textContent = `🦴 ${A.purse.bones}  🎟 ${A.purse.tickets}`; }
const title = (id) => GAMES[id]?.META.title.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()) || 'Inu Arcade';
export function resultLink(id, ghostId = '') { return `${location.origin}/${id}${ghostId ? '?ghost=' + encodeURIComponent(ghostId) : ''}`; }
export function shareUrl(id, score, gmode = 'classic', ghostId = '') { const text = `🐕🕹️ I scored ${score} on ${title(id)} (${MET.MODES[gmode].name.toLowerCase()}) at Inu Arcade! Free to play, beat me:`; const url = resultLink(id, ghostId);
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`; }
export function showResults(id, r) {
  // Optional shop nudge: once per session, never on a Daily-Event-complete screen (that one already carries the event card).
  const nudge = !r.event && !SHOP.nudgeSeen(); if (nudge) SHOP.markNudge();
  openPanel(`<h2>${esc(title(id))}</h2><p><b style="color:var(--gold);font-size:18px">${r.score}</b> points · level ${r.level}</p>
  ${r.mult !== 1 ? `<p class="small">${r.raw} × ${r.mult} weekly modifier</p>` : ''}${r.assist ? `<p><b>ASSIST</b> · unranked</p><div class="note">Assist run. Slower, with one extra life. Not posted to leaderboards, the prize board, tournaments or cups, and no mastery stars. Bones still earn inside the normal caps.</div>` : `<p>${esc(MET.MODES[r.gmode].name)} · Rank <b>#${r.drank}</b> today · <b>#${r.rank}</b> all-time</p>`}${r.posted ? `<p class="small">${esc(r.posted)}</p>` : ''}<p>Earned <b>+${r.got.bones} Bones</b> and <b>+${r.got.tickets} prize tickets</b> 🎟</p>
  ${r.event ? `<div class="note">★ <b>Daily Event complete!</b> ${esc(r.event.goal)}. ${r.event.bonus ? `<b>+${r.event.bonus} event Bones</b> are included above.` : 'No extra Bones this time: this run already hit the 60-per-run cap or today\'s 600 Bones cap.'} ${r.event.cosmetic ? `You unlocked the <b>${esc(r.event.cosmetic.name)}</b> cosmetic (equip it under 🐕 Me).` : r.event.count < EV.RIBBON_AFTER ? `${EV.RIBBON_AFTER - r.event.count} more event day${EV.RIBBON_AFTER - r.event.count > 1 ? 's' : ''} to the Event Ribbon cosmetic.` : ''}</div>` : ''}
  ${r.ach?.length ? `<div class="note">🏅 Achievement${r.ach.length > 1 ? 's' : ''}: ${r.ach.map((a) => `<b>${esc(a.name)}</b> (+${a.tickets} 🎟)`).join(', ')}</div>` : ''}${r.assist ? `<p class="small">No mastery star on an Assist run.</p>` : Number.isFinite(r.stars) ? `<p class="small">Mastery ★ ${r.stars}/3 on this cabinet.${r.starEarned ? ` ${r.starEarned} new.` : ''} Stars are cosmetic: no $KIBBLE, no prizes, no extra Bones.</p>` : ''}${r.newGhost ? '<p class="small">👻 New personal best saved as your ghost. It will race you next time and play in attract mode.</p>' : ''}${r.ghostId ? '<p class="small">Challenge link races your stored ghost. The other pup sees your initials and score. Assist runs never get a link.</p>' : ''}
  ${nudge ? `<div class="shop-nudge" id="r-nudge"><p>${esc(SHOP.COPY.nudge)}</p><a class="btn" id="r-shop" href="${SHOP.SHOP_RESULTS_URL}" target="_blank" rel="noopener">${esc(SHOP.COPY.visit)}</a><button class="btn" id="r-nudge-no">${esc(SHOP.COPY.notNow)}</button></div>` : ''}
  <div><a class="btn x2" id="r-share" href="${shareUrl(id, r.score, r.gmode, r.ghostId || '')}" target="_blank" rel="noopener">Share on 𝕏</a><button class="btn" id="r-copy">Copy link</button></div>
  <div><button class="btn gold" id="r-again">Play again</button><button class="btn" id="r-scores">Leaderboards</button><button class="btn" id="r-prizes">Prize counter</button><button class="btn" id="r-hall">Back to hall</button></div>
  <p class="small">Tickets come from playing and from score tiers. Bones are free play currency and can't be cashed out.</p>`, 'results');
  $('#r-again').onclick = () => { closePanel(); startPlay(); }; $('#r-scores').onclick = () => showScores(id, 'daily', r.gmode); $('#r-prizes').onclick = () => showPrizes(); $('#r-hall').onclick = () => go(null);
  if (nudge) { const hide = () => $('#r-nudge')?.remove(); $('#r-shop').onclick = () => { SHOP.trackClick('shop', 'inu-arcade-results'); setTimeout(hide, 0); }; $('#r-nudge-no').onclick = hide; }
  const link = resultLink(id, r.ghostId || '');
  $('#r-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#r-copy').textContent = 'Copied!'; } catch { $('#r-copy').textContent = link; } };
}
const fmtT = (ms) => { const h = Math.floor(ms / 36e5); return h >= 48 ? `${Math.floor(h / 24)}d` : `${h}h ${Math.floor((ms % 36e5) / 6e4)}m`; };
export function showScores(game = 'arcade', period = 'daily', mode = 'classic', who = 'all') {
  if (!game || !GAMES[game]) game = 'arcade'; if (who !== 'friends') who = 'all'; const key = MET.boardKey(game, mode);
  const friends = Friends.load(A.LS);
  const mtabs = MET.MODE_IDS.map((m) => `<button class="btn ${m === mode ? 'on' : ''}" data-m="${m}">${MET.MODES[m].name}</button>`).join('');
  const tabs = ['arcade', ...Object.keys(GAMES)].map((g) => `<button class="btn ${g === game ? 'on' : ''}" data-g="${g}">${g === 'arcade' ? 'Arcade' : esc(title(g))}</button>`).join('');
  const ptabs = S.PERIODS.map((p) => `<button class="btn ${p === period ? 'on' : ''}" data-p="${p}">${p}</button>`).join('');
  const wtabs = `<button class="btn ${who === 'all' ? 'on' : ''}" data-w="all">All pups</button><button class="btn ${who === 'friends' ? 'on' : ''}" data-w="friends">Friends</button>`;
  const mine = Friends.codeFor(A.initials);
  const manage = who === 'friends' ? `<div class="card"><b>Friends on this device</b><p class="small">Your code <b>${esc(mine)}</b>. Add a pup by initials or by their code. Stored only in this browser. Nothing is sent, and wallet addresses are not shown.</p>
    <input id="fr-add" maxlength="8" placeholder="ZAC or a friend code" autocomplete="off"> <button class="btn" id="fr-go">Add friend</button>
    <p class="small" id="fr-err"></p>
    ${friends.length ? friends.map((f) => `<div>${esc(f.initials)} <span class="small">${esc(f.code)}</span> <button class="btn" data-fr="${esc(f.initials)}">Remove</button></div>`).join('') : '<p class="small">No friends yet.</p>'}</div>` : '';
  let rows;
  if (game === 'arcade') {
    const list = S.arcadeBoard(A.db, period, Date.now(), who === 'friends' ? 100 : 15, mode);
    const shown = who === 'friends' ? Friends.filterRows(list, friends) : list;
    rows = shown.map((e, i) => `<tr><td>${i + 1}</td><td>${esc(e.name)}${e.house ? ' <span class="small">(house)</span>' : ''}</td><td>${e.points}</td><td>${e.games}/4</td></tr>`).join('');
  } else {
    const list = S.board(A.db, key, period, Date.now(), who === 'friends' ? 100 : 15);
    const shown = who === 'friends' ? Friends.filterRows(list, friends) : list;
    rows = shown.map((e, i) => `<tr><td>${i + 1}</td><td>${esc(e.name)}${e.house ? ' <span class="small">(house)</span>' : ''}</td><td>${e.score}</td><td class="small">${new Date(e.at).toLocaleDateString()}</td></tr>`).join('');
  }
  const empty = who === 'friends' ? 'No friends on this board yet.' : 'No scores yet. Be the first!';
  const pools = ['daily', 'weekly', 'monthly'].map((p) => { const ranked = S.arcadeBoard(A.db, p, Date.now(), 10, mode); const po = S.payouts(p, ranked);
    return `<div class="card"><b>${p.toUpperCase()} POOL</b><br>${S.POOLS[p].bones} Bones + ${esc(S.POOLS[p].cosmetic)}<br>${po.map((x) => `#${x.rank} ${esc(x.name)}: ${x.bones} 🦴${x.cosmetic ? ' + 👑' : ''}`).join('<br>')}<br><span class="small">resets in ${fmtT(S.resetsIn(p))}</span></div>`; }).join('');
  const server = who === 'friends'
    ? '<p class="small">Friends filters this device\'s board only. The $KIBBLE prize board stays off this tab, so no wallet address is shown.</p>'
    : `<h3>$KIBBLE prize board (wallet-signed · ${period === 'all' ? 'weekly' : period})</h3><div id="srvboard" class="small">Loading…</div>`;
  openPanel(`<h2>Leaderboards</h2><div class="tabs">${mtabs}</div><div class="tabs">${wtabs}</div><div class="tabs">${tabs}</div><div class="tabs">${ptabs}</div>
  ${manage}
  <table><tr><th>#</th><th>Pup</th><th>${game === 'arcade' ? 'Arcade pts' : 'Score'}</th><th>${game === 'arcade' ? 'Games' : 'Date'}</th></tr>${rows || `<tr><td colspan=4>${empty}</td></tr>`}</table>
  <h3>Bones prize pools (free play currency, this device) · ${MET.MODES[mode].name}</h3><p class="small">This week's Inu Mode modifier: <b>${esc(MET.weeklyModifier().name)}</b>, ${esc(MET.weeklyModifier().desc)}</p><div class="grid">${pools}</div>
  ${server}
  <div class="note">Free to play. Prizes go to the top 3 on the combined Arcade board for each period, by rank only: no entry fee, no draws, no luck. Arcade points: each cabinet's top score in the period is worth 1000, everyone else gets their share, summed across every cabinet. House scores (INU/PUP/DOG) are demo entries and never win. Local boards live on this device; wallet-signed scores post to the $KIBBLE prize board when you sign in.</div>`, 'scores');
  if (who !== 'friends') fillServerBoard(game, period);
  document.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => showScores(b.dataset.g, period, mode, who))); document.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => showScores(game, b.dataset.p, mode, who))); document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => showScores(game, period, b.dataset.m, who)));
  document.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => showScores(game, period, mode, b.dataset.w)));
  if (who === 'friends') {
    const add = $('#fr-go'); if (add) add.onclick = () => { const r = Friends.add(A.LS, $('#fr-add').value); if (!r.ok) { const err = $('#fr-err'); if (err) err.textContent = r.reason; return; } showScores(game, period, mode, 'friends'); };
    document.querySelectorAll('[data-fr]').forEach((b) => (b.onclick = () => { Friends.remove(A.LS, b.dataset.fr); showScores(game, period, mode, 'friends'); }));
  }
}
export async function showPrizes(msg = '') {
  const P = A.purse, bal = await A.wallet().balance();
  const items = R.SHOP.map((it) => { const own = P.owned.includes(it.id); return `<div class="card"><b>${esc(it.name)}</b><br><span class="small">${it.slot ? it.slot + ' cosmetic' : 'lobby effect'}</span><br>🎟 ${it.tickets}<br><button class="btn ${own ? '' : 'gold'}" data-buy="${it.id}" ${own || P.tickets < it.tickets ? 'disabled' : ''}>${own ? 'Owned' : 'Swap tickets'}</button></div>`; }).join('');
  const skins = Object.keys(GAMES).filter((g) => !GAMES[g].META.freePlay).map((g) => { const has = A.purse.skins[g] || []; const sp = R.SPONSORS[g];
    return `<div class="card"><b>${esc(title(g))}</b><br><span class="small">Sponsor: ${sp ? esc(sp.name) : 'open slot'}</span><br>
    <button class="btn" data-neon="${g}" ${has.includes('neon') || P.tickets < R.SKINS.neon.tickets ? 'disabled' : ''}>${has.includes('neon') ? 'Neon ✓' : `Neon skin 🎟${R.SKINS.neon.tickets}`}</button>
    <button class="btn gold" data-gold="${g}" ${has.includes('gold') ? 'disabled' : ''}>${has.includes('gold') ? 'Gold ✓' : `Gold skin: optional burn ${R.SKINS.gold.burn} KIBBLE`}</button></div>`; }).join('');
  openPanel(`<h2>Prize Counter</h2>${msg ? `<div class="note">${esc(msg)}</div>` : ''}<p>🦴 <b>${P.bones}</b> Bones · 🎟 <b>${P.tickets}</b> tickets · ${A.wallet().simulated ? 'demo' : ''} $KIBBLE <b>${A.mode === 'demo' || A.mode === 'live' ? bal : '-'}</b> ${A.mode === 'demo' ? '<span class="small">(DEMO wallet, fake KIBBLE)</span>' : A.mode === 'live' ? '' : '<span class="small">(wallet service offline)</span>'}</p>
  <h3>Swap tickets for cosmetics</h3><div class="grid">${items}</div>
  <h3>Cabinet skins</h3><div class="grid">${skins}</div>
  <div class="note">Fixed prices, no mystery boxes, no randomness. Cosmetics show on your Shiba in the hall (equip them under 🐕 Me). Burning $KIBBLE for a Gold skin is <b>optional</b>: the tokens are destroyed (nobody receives them) and the skin is saved to your wallet. Burning is never an entry fee and never affects prizes. ${A.mode === 'demo' ? 'DEMO MODE: fake KIBBLE, nothing real.' : A.mode === 'live' ? 'Sign in under 🐕 Me first.' : '$KIBBLE is live, but the wallet service is unreachable right now. Try again shortly.'}</div>`, 'prizes');
  document.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const r = R.redeem(P, b.dataset.buy); if (r.ok) { sfx('ticket'); if (r.item.slot) { A.profile.outfit[r.item.slot] = r.item.item; A.profile.cosmetics = [...new Set([...A.profile.cosmetics, r.item.id])]; } save(); } showPrizes(r.ok ? `Got ${r.item.name}!${r.item.slot ? ' Equipped.' : ''}` : r.reason); }));
  document.querySelectorAll('[data-neon]').forEach((b) => (b.onclick = () => { const r = R.unlockSkinWithTickets(P, b.dataset.neon); save(); if (r.ok) sfx('pow'); showPrizes(r.ok ? 'Neon skin unlocked!' : r.reason); }));
  document.querySelectorAll('[data-gold]').forEach((b) => (b.onclick = async () => { const w = A.wallet(); if (!w.simulated && w.live && !w.address) return showPrizes('Sign in with Phantom under 🐕 Me first.'); const r = await R.unlockSkinWithBurn(P, b.dataset.gold, w); save(); if (r.ok) sfx('pow'); showPrizes(r.ok ? `Gold skin unlocked (${r.simulated ? 'simulated burn' : 'burn ' + r.sig}).` : r.reason); }));
}
const COATS = ['#e0802c', '#2a2a2a', '#f3e6cc', '#c9452a', '#8a5a3c', '#d9b38c'];
export function showProfile(msg = '') {
  const p = A.profile, owned = [...R.SHOP, ...EV.EVENT_COSMETICS].filter((s) => s.slot && A.purse.owned.includes(s.id));
  openPanel(`<h2>Your Shiba</h2>${msg ? `<div class="note">${esc(msg)}</div>` : ''}<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start"><div id="pv"></div><div style="flex:1;min-width:220px">
  <label class="small">Name</label><input id="pf-name" maxlength="20" value="${esc(p.name)}">
  <p class="small">Coat</p><div>${COATS.map((c) => `<button class="btn" data-coat="${c}" style="background:${c};width:28px;height:24px;${p.look.coat === c ? 'outline:2px solid #fff' : ''}"></button>`).join('')}</div>
  <p class="small">Prize cosmetics</p><div>${owned.length ? owned.map((s) => `<button class="btn ${p.outfit[s.slot]?.id === s.id ? 'gold' : ''}" data-eq="${s.id}">${esc(s.name)}</button>`).join('') : '<span class="small">Win tickets and swap them at the prize counter.</span>'}</div>
  <h3>Bring your Inu Verse Shiba</h3><p class="small">Paste your Solana wallet address (public address only, never a seed phrase or private key) to load the Shiba you made in Inu Verse from the shared kibble-pay profile.</p>
  <input id="pf-wallet" placeholder="Wallet address" value="${esc(p.wallet || '')}"><button class="btn" id="pf-load">Load profile</button>
  <h3>Wallet</h3><p class="small">${A.wallet().simulated ? 'DEMO wallet (fake KIBBLE, ?demo=1)' : A.wallet().address ? 'Signed in: ' + esc(A.wallet().address) + '. Your scores post to the $KIBBLE prize board.' : 'Sign in with Phantom to post wallet-signed scores (free entry), keep burn skins on your wallet and load your Inu Verse Shiba automatically.'}</p>${!A.wallet().simulated && !A.wallet().address && A.kp ? '<button class="btn gold" id="pf-connect">Sign in with Phantom</button>' : ''}</div></div>`, 'profile');
  $('#pv').appendChild(avatarCanvas(p, 3));
  if ($('#pf-connect')) $('#pf-connect').onclick = async () => { try { await A.wallet().connect(); await syncWallet(); try { A.walletUi?.resync?.(); } catch {} showProfile('Signed in. Loaded your wallet Shiba and skins.'); } catch (e) { showProfile('Sign-in failed: ' + e.message); } };
  $('#pf-name').onchange = (e) => { p.name = e.target.value.replace(/[<>]/g, '').slice(0, 20) || 'Shiba'; save(); };
  document.querySelectorAll('[data-coat]').forEach((b) => (b.onclick = () => { p.look.coat = b.dataset.coat; save(); showProfile(); }));
  document.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => { const s = [...R.SHOP, ...EV.EVENT_COSMETICS].find((x) => x.id === b.dataset.eq); p.outfit[s.slot] = p.outfit[s.slot]?.id === s.id ? null : s.item; save(); showProfile(); }));
  $('#pf-load').onclick = async () => { const w = $('#pf-wallet').value.trim(); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w)) return showProfile('That does not look like a Solana address.');
    try { const r = await fetch(`${KIBBLE_PAY}/api/profile?wallet=${encodeURIComponent(w)}`); const j = await r.json(); const keep = A.profile.outfit; A.profile = normalizeProfile(j.profile, w);
      for (const k of Object.keys(keep)) if (!A.profile.outfit[k] && keep[k]) A.profile.outfit[k] = keep[k]; save(); showProfile(j.exists ? 'Loaded your Inu Verse Shiba!' : 'No saved profile for that wallet yet, so you get the default Shiba.'); }
    catch { showProfile('Could not reach kibble-pay. Using your local Shiba.'); } };
}
export function showRescue() {
  openPanel(`<h2>Inu Rescue</h2><p>The first Inu Arcade cabinet: climb the girders, dodge everything the cat throws and rescue the pup. It runs as its own game.</p>
  <p><a class="btn gold" href="${RESCUE_URL}" target="_blank" rel="noopener">Play Inu Rescue ↗</a><button class="btn" id="rs-back">Stay in the hall</button></p>`, 'rescue');
  $('#rs-back').onclick = closePanel;
}
export function showSettings() {
  const on = !!A.settings?.joystick;
  openPanel(`<h2>⚙ Settings</h2><label class="sw"><input type="checkbox" id="set-joy" role="switch" ${on ? 'checked' : ''}><span class="swt"></span> <b>Joystick controls</b></label>
  <p class="small">On (default, until you choose): a thumb stick on the left. Off: the classic d-pad buttons. 4-way in Kibble Chomp and Pup Crossing, left/right in Bark Invaders and Bone Breaker. A, START and BACK stay on the right. This setting applies to every cabinet. Turning it on or off is saved on this device and to your wallet save when you are connected.</p>`, 'settings');
  $('#set-joy').onchange = (e) => { A.setJoystick(e.target.checked); sfx('blip'); };
  $('#pbody').insertAdjacentHTML('beforeend', `<label class="sw"><input type="checkbox" id="set-lowfx" role="switch" ${A.fx.low ? 'checked' : ''}><span class="swt"></span> <b>Low FX</b></label>
  <p class="small">Fewer wandering pups and particles in the hall and on title screens, no marquee bulb chase. ${A.reduced ? 'Your device asks for reduced motion, so ambient motion is already paused.' : 'Ambient motion also pauses automatically when your device asks for reduced motion.'}</p>
  <label class="small" for="set-vol">Music &amp; ambience volume: <b id="set-vol-v">${Math.round(A.musicVolume() * 100)}%</b></label><input type="range" id="set-vol" min="0" max="100" step="5" value="${Math.round(A.musicVolume() * 100)}">
  <p class="small">Sound effects stay at full level. 🔊 in the toolbar (or M) mutes everything. Nothing plays until you tap or press a key.</p>`);
  $('#set-lowfx').onchange = (e) => { A.setLowFx(e.target.checked); sfx('blip'); };
  $('#set-vol').oninput = (e) => { A.setMusicVolume(e.target.value / 100); $('#set-vol-v').textContent = e.target.value + '%'; };
  $('#pbody').insertAdjacentHTML('beforeend', `<label class="sw"><input type="checkbox" id="set-shake" role="switch" ${A.juice?.shake !== false ? 'checked' : ''}><span class="swt"></span> <b>Screen shake</b></label>
  <p class="small">Hits shake the picture. ${A.reduced ? 'Your device asks for reduced motion, so shake stays off.' : 'Shake also stays off when your device asks for reduced motion.'}</p>
  <label class="sw"><input type="checkbox" id="set-haptics" role="switch" ${A.juice?.haptics !== false ? 'checked' : ''}><span class="swt"></span> <b>Haptics</b></label>
  <p class="small">Short pulses on hits and pickups, only if the phone offers vibrate. Off under reduced motion.</p>
  <label class="sw"><input type="checkbox" id="set-assist" role="switch" ${A.assistOn ? 'checked' : ''}><span class="swt"></span> <b>Assist</b></label>
  <p class="small">Kibble Chomp, Bark Invaders, Paw-Fu Tower and FUD Swarm: slower speed and one extra life. Assist runs still earn Bones inside the 60-per-run and 600-per-day caps. They do not post to leaderboards, the prize board, tournaments or cups, and they do not earn mastery stars.</p>`);
  $('#set-shake').onchange = (e) => A.setJuice({ shake: e.target.checked });
  $('#set-haptics').onchange = (e) => A.setJuice({ haptics: e.target.checked });
  $('#set-assist').onchange = (e) => A.setAssist(e.target.checked);
}
export function showPlayerCard() {
  const titles = Object.fromEntries(S.GAME_IDS.map((id) => [id, title(id)]));
  const v = Card.view({ stars: A.stars, db: A.db, purse: A.purse, initials: A.initials, titles });
  const rows = v.rows.map((r) => `<tr><td>${esc(r.title)}</td><td>${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</td><td>${r.best ? r.best.toLocaleString('en-US') : '—'}</td></tr>`).join('');
  const plaque = v.champion
    ? `<div class="note">★ <b>Champion Cabinet</b>. Every mastery star in the hall is yours. Cosmetic only: no Bones, no tickets, no $KIBBLE.</div>`
    : `<p class="small">Champion Cabinet unlocks at ${v.starMax} stars (${v.stars}/${v.starMax}). Cosmetic only.</p>`;
  openPanel(`<h2>Player Card</h2>
  <p>Stars <b style="color:var(--gold)">${v.stars}</b> / ${v.starMax}<br>Achievements <b>${v.achievements}</b> / ${v.achievementMax}<br>Favourite <b>${esc(v.favourite || '—')}</b></p>
  ${plaque}
  <table><tr><th>Cabinet</th><th>Stars</th><th>Inu Score</th></tr>${rows}</table>
  <p class="small">Inu Score is this device's all-time best for your initials, across Classic, Inu and Daily. Opening this card only reads saves.</p>`, 'card');
}
export function showAchievements() { const got = A.purse.ach || {};
  openPanel(`<h2>Achievements</h2><p class="small">${Object.keys(got).length}/${MET.ACHIEVEMENTS.length} unlocked. Each pays a fixed number of prize tickets once.</p><div class="grid">${MET.ACHIEVEMENTS.map((a) => `<div class="card ach ${got[a.id] ? '' : 'locked'}"><div>${got[a.id] ? '🏅' : '🔒'}</div><div><b>${esc(a.name)}</b><br><span class="small">${esc(a.desc)}</span><br>🎟 ${a.tickets}</div></div>`).join('')}</div>`, 'ach'); }

// Real $KIBBLE prize board + pools from kibble-pay (/api/game). game 'arcade' -> one board per cabinet + combined.
async function fillServerBoard(game, period) {
  const el = () => document.getElementById('srvboard'); const kp = A.kp, pool = period === 'all' ? 'weekly' : period;
  if (!kp) { if (el()) el().textContent = A.mode === 'demo' ? 'Demo mode: the real prize board is hidden.' : 'Prize board unavailable (kibble-pay not reachable).'; return; }
  try {
    const [b, P] = await Promise.all([kp.scores(game === 'arcade' ? 'all' : game, pool), kp.pools()]);
    const dec = P.decimals || 6, amt = (u) => (Number(u) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: 4 }), me = A.wallet()?.address;
    const rows = b.entries.slice(0, 10).map((e) => `<tr><td>${e.rank}</td><td>${e.wallet === me ? '<b>you</b>' : esc(e.wallet.slice(0, 4) + '…' + e.wallet.slice(-4))}</td><td>${e.score}${game === 'arcade' ? ' pts' : ''}</td></tr>`).join('');
    if (el()) el().innerHTML = `<p>${pool} pool: <b>${amt(P.pools[pool].accruedBaseUnits)} KIBBLE</b> so far (funded by shop revenue, paid to the combined top 3 across all Inu games). ${A.mode === 'soon' ? '$KIBBLE is live; pool totals will refresh when the wallet service is reachable.' : ''}</p>
      <table><tr><th>#</th><th>Wallet</th><th>${game === 'arcade' ? 'Combined' : 'Best'}</th></tr>${rows || '<tr><td colspan=3>No wallet-signed scores yet. Sign in under 🐕 Me and play!</td></tr>'}</table>
      <p class="small"><a href="https://kibble-pay.vercel.app/prize-rules.html" target="_blank" rel="noopener">Prize Rules</a>: skill only, free entry, 18+.</p>`;
  } catch (e) { if (el()) el().textContent = 'Prize board error: ' + e.message; }
}

// Today: the Daily Event (rules + progress) and the activity feed (real data only, with its source).
const ago = (ms) => { const m = Math.floor(ms / 6e4); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`; };
export function showToday() {
  const ev = A.todayEvent(), pr = EV.progress(A.purse, ev), f = A.feed, loc = A.localFeed(), left = EV.resetsIn(Date.now());
  const live = f.status === 'live' ? `<table><tr><th>#</th><th>Cabinet</th><th>Wallet</th><th>Best</th></tr>${f.entries.map((e) => `<tr><td>${e.rank}</td><td>${esc(title(e.game))}</td><td>${esc(e.who)}</td><td>${e.score.toLocaleString('en-US')}</td></tr>`).join('')}</table>`
    : `<p class="small">${f.status === 'loading' ? 'Checking the prize board…' : f.status === 'empty' ? 'No wallet-signed scores on the prize board this week yet. Sign in under 🐕 Me and be the first.' : 'Prize board unreachable right now (offline or timed out). Showing only this device\'s own runs.'}</p>`;
  const local = loc.length ? `<table><tr><th>Who</th><th>Cabinet</th><th>Score</th><th>When</th></tr>${loc.map((e) => `<tr><td>${esc(e.who)}</td><td>${esc(title(e.game))}</td><td>${e.score.toLocaleString('en-US')}</td><td class="small">${ago(Date.now() - e.at)}</td></tr>`).join('')}</table>` : '<p class="small">No runs on this device in the last 7 days.</p>';
  openPanel(`<h2>★ Today at Inu Arcade</h2>
  <div class="card"><b>Daily Event · ${esc(ev.tierName)}</b><br><span style="color:var(--gold);font-size:15px">${esc(ev.goal)}</span><br>
  Reward: <b>+${ev.bones} Bones</b> once today${pr.ribbon ? '' : `, and the <b>${esc(EV.RIBBON.name)}</b> cosmetic after ${EV.RIBBON_AFTER} event days (${pr.count}/${EV.RIBBON_AFTER})`}.<br>
  ${pr.done ? '<b style="color:#5fd37a">✓ Done today.</b>' : 'Not done yet.'} <span class="small">New event in ${fmtT(left)} (midnight Sydney time).</span><br>
  <button class="btn gold" id="td-go">Play ${esc(title(ev.game))}</button></div>
  <p class="small">Same event for everyone, picked from the Sydney date. Free: no wallet, no entry fee, no wagers. Event Bones are added to that run's Bones and still count toward the normal caps (60 per run, 600 per day), so a run that already earns 60 gets no extra. ${ev.mode === 'inu' ? 'Inu Mode or Daily runs count.' : 'Classic runs only.'} Bones are free play currency: they can't be cashed out and are never $KIBBLE.</p>
  <h3>Prize board this week</h3>${live}<p class="small">Source: kibble-pay public prize board (wallet-signed scores, ${esc(f.period || 'weekly')}), wallets shortened. Nothing here is simulated.</p>
  <h3>This device</h3>${local}<p class="small">Your own recent runs on this device (initials). House demo scores are not shown.</p>`, 'today');
  $('#td-go').onclick = () => { closePanel(); if (ev.mode !== 'classic') A.LS.setItem('inuarcade.mode', 'inu'); else A.LS.setItem('inuarcade.mode', 'classic'); go(ev.game); };
  if (f.status !== 'live' && Date.now() - f.at > 20000) A.refreshFeed().then(() => { if (panelOpen() && $('#panel').dataset.kind === 'today') showToday(); });
}
