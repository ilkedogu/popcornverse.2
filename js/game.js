/* =========================================================
   game.js — oyuncu, kamera, etkileşimler, NPC müşteriler,
   ekonomi (satış / seviye / market), bilet zımbası, fener,
   film oynatma ve otomatik sinema modu
   ========================================================= */
(() => {
'use strict';
const PV = window.PV, T = THREE, W = PV.W, A = PV.Avatar;
const G = PV.G = { started: false, paused: false, isHost: false, t: 0, keys: {}, remotes: new Map(), npcs: [], room: null,
  me: { id: 'me', region: 'lobby', x: 0, z: 31, y: 0, vy: 0, ry: Math.PI, sit: null, held: null, bites: 0, tool: null, flash: false, ticket: null },
  cam: { yaw: 0, pitch: .3, dist: 6.4, syaw: 0, spitch: 0, seat: true } };
const me = G.me, V = PV.$('vid');

// ---------- yardımcılar ----------
PV.levelReq = lv => PV.LEVELS[lv + 1] ? PV.LEVELS[lv + 1].req : null;
PV.levelProgress = room => { const r = PV.levelReq(room.level); if (!r) return 1; let a = 0, n = 0; for (const k in r) { a += Math.min(1, (room.stats[k] || 0) / r[k]); n++; } return a / n; };
PV.canLevel = room => { const r = PV.levelReq(room.level); if (!r) return false; return Object.keys(r).every(k => (room.stats[k] || 0) >= r[k]); };
const regName = (reg, x, z) => {
  if (reg === 'lobby') { if (z < .5) return 'Bekleme Salonu'; if (x < -14 && z < 23) return 'Bilet Gişesi'; if (x < -14) return 'Bilet Otomatı'; if (x > 14 && z < 23) return 'Büfe'; if (x > 14) return 'Otomatlar'; if (z < 11 && Math.abs(x) < 5) return 'Bilet Kontrol'; return 'Lobi'; }
  if (reg === 'control') return 'Kontrol Odası';
  const d = W.SALONS[+reg.slice(1)]; return d ? `${d.name} · ${d.sub}` : reg;
};
G.regName = regName;

// =========================================================
//  BAŞLAT
// =========================================================
G.start = opts => {
  G.isHost = !!opts.host; G.room = opts.room; G.started = true;
  const look = PV.profile.look;
  me.av = A.create(look, { staff: G.isHost }); W.scene.add(me.av.g); W.setVideo(V);
  me.region = 'lobby'; me.x = (Math.random() - .5) * 3; me.z = 28.8; me.y = 0; me.ry = Math.PI; G.cam.yaw = 0; me.sit = null; me.ticket = null; me.held = null;
  relabelMe();
  W.show('lobby'); W.applyRoom(G.room);
  // personel (gişe & büfe görevlileri)
  G.staff = [];
  const st = (spot, name, seed, g) => { const r = PV.srand(seed), lk = A.randomLook(g, r); const a = A.create(lk, { staff: true }); a.g.position.set(spot.x, 0, spot.z); a.g.rotation.y = spot.ry; a.label(name, { staff: true }); W.regions.lobby.add(a.g); G.staff.push(a); return a; };
  G.cashier = st(W.spots.cashier, 'Ayşe', 12, 'f'); G.bufeGuy = st(W.spots.bufe, 'Mert', 77, 'm');
  if (G.isHost) { G.nextSpawn = 1.2; G.hostWarm = 3; } else G.nextSpawn = 1e9;
  if (!G.loopOn) { G.loopOn = true; G.last = performance.now(); requestAnimationFrame(loop); }
  PV.UI.hud(); G.snapCam();
};
G.stop = () => {
  G.started = false;
  G.npcs.forEach(n => n.av.dispose()); G.npcs = [];
  G.remotes.forEach(r => r.av.dispose()); G.remotes.clear();
  (G.staff || []).forEach(a => a.dispose()); G.staff = [];
  if (me.av) { me.av.dispose(); me.av = null; }
  W.sits.forEach(s => s.taken = null);
  Object.values(Q).forEach(q => q.list = []);
  G.media.stop(true);
};
function relabelMe() { if (!me.av) return; me.av.label(PV.profile.name, { staff: G.isHost, host: G.isHost, icon: !G.isHost && me.ticket ? (me.ticket.punched ? '✅' : '🎟') : '' }); }
G.relabelMe = relabelMe;

// =========================================================
//  ANA DÖNGÜ
// =========================================================
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - G.last) / 1000); G.last = now;
  if (!G.started || G.paused) return;
  G.tick(dt);
}
let sendT = 0, npcSendT = 0, glowT = 0, cctvT = 0, hudT = 0, watchT = 0, syncT = 0;
G.tick = dt => {
  G.t += dt; const t = G.t;
  updatePlayer(dt);
  G.remotes.forEach(r => updRemote(r, dt));
  if (G.isHost) hostNPCs(dt); else guestNPCs(dt);
  G.staff.forEach(a => a.update(dt));
  updateCamera(dt);
  updateInteract();
  updateFlash();
  updateLasers(dt, t);
  updateBursts(dt);
  const sc = G.room.screen;
  W.videoReady = (sc.kind === 'file' || sc.kind === 'url') && V.readyState >= 2;
  W.update(dt, t, { region: me.region, playing: !!(sc.kind && sc.playing), nearEntrance: nearEntrance() });
  glowT += dt; if (glowT > .25) { glowT = 0; sampleGlow(); }
  cctvT += dt; if (me.region === 'control' && cctvT > .2) { cctvT = 0; W.renderCCTV(); }
  if (!G.noRender) W.render();
  // ağ
  sendT += dt; if (sendT > .1) { sendT = 0; PV.Net.sendState(); }
  if (G.isHost) { npcSendT += dt; if (npcSendT > .15) { npcSendT = 0; PV.Net.sendNPCs(); } syncT += dt; if (syncT > 3) { syncT = 0; G.media.hostSync(); } }
  hudT += dt; if (hudT > .5) { hudT = 0; PV.UI.hudTick(); G.media.volumeByZone(); }
  // izleme ödülü (misafir)
  if (!G.isHost && me.sit && sc.playing && me.region === 's' + sc.salon) { watchT += dt; if (watchT > 60) { watchT = 0; PV.profile.coins += 5; PV.saveProfile(); PV.toast('İzleme ödülü <b>+5</b> 💰', '🎬', 'gold'); PV.sfx.coin(); } }
};
function nearEntrance() {
  if (me.region === 'lobby' && Math.abs(me.x) < 5 && me.z > 28) return true;
  return G.npcs.some(n => n.region === 'lobby' && Math.abs(n.x) < 4 && n.z > 30);
}

// =========================================================
//  OYUNCU
// =========================================================
const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
addEventListener('keydown', e => {
  if (!G.started || typing() || PV.UI.blocking()) { if (e.code === 'Escape') PV.UI.escape(); return; }
  G.keys[e.code] = true;
  const c = e.code;
  if (c === 'KeyE') interact();
  else if (c === 'Space') { e.preventDefault(); if (me.sit) standUp(); else if (me.y - W.floorY(me.region, me.x, me.z) < .02) me.vy = 5.4; }
  else if (c === 'KeyT') PV.UI.toggleBig();
  else if (c === 'Enter') { e.preventDefault(); PV.UI.focusChat(); }
  else if (c === 'KeyZ') G.emote('wave'); else if (c === 'KeyX') G.emote('clap'); else if (c === 'KeyC') G.emote('dance'); else if (c === 'KeyV') G.emote('cheer');
  else if (c === 'KeyQ') G.eat();
  else if (c === 'KeyG') G.drop();
  else if (c === 'KeyF') G.useTool();
  else if (G.isHost && (c === 'Digit1' || c === 'Digit2' || c === 'Digit3')) G.setTool([null, 'punch', 'flash'][+c.slice(-1) - 1]);
  else if (c === 'Escape') PV.UI.escape();
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });
// kamera sürükleme
let drag = null;
const cv = PV.$('world');
cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); cv.focus(); });
cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (seatView()) { G.cam.syaw = PV.clamp(G.cam.syaw - dx * .004, -1.1, 1.1); G.cam.spitch = PV.clamp(G.cam.spitch - dy * .003, -.5, .6); }
  else { G.cam.yaw -= dx * .0055; G.cam.pitch = PV.clamp(G.cam.pitch + dy * .004, -.15, 1.2); } });
const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('wheel', e => { e.preventDefault(); if (seatView() && e.deltaY < 0) return; if (seatView() && e.deltaY > 0) { G.cam.seat = false; return; } G.cam.dist = PV.clamp(G.cam.dist + e.deltaY * .006, 2.2, 12); if (me.sit && /^s\d/.test(me.region) && G.cam.dist <= 2.3) G.cam.seat = true; }, { passive: false });

function updatePlayer(dt) {
  const k = G.keys, av = me.av; if (!av) return;
  const mx = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0), mf = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0);
  let speed = 0;
  if ((mx || mf) && !PV.transitionBusy) {
    if (me.sit) standUp();
    const l = Math.hypot(mx, mf), fx = mx / l, ff = mf / l, y = G.cam.yaw;
    const wx = -Math.sin(y) * ff + Math.cos(y) * fx, wz = -Math.cos(y) * ff - Math.sin(y) * fx, run = k.ShiftLeft || k.ShiftRight, sp = run ? 7.2 : 4.2;
    const nx = me.x + wx * sp * dt, nz = me.z + wz * sp * dt;
    if (!W.blocked(me.region, nx, me.z)) me.x = nx;
    if (!W.blocked(me.region, me.x, nz)) me.z = nz;
    me.ry = PV.angDamp(me.ry, Math.atan2(wx, wz), 14, dt); speed = run ? 1.6 : 1;
    if (av.st.emote && av.st.emote !== 'wave') av.st.emote = null;
  }
  const fl = W.floorY(me.region, me.x, me.z);
  if (me.sit) { me.y = me.sit.y - A.SIT; }
  else { me.vy -= 15 * dt; me.y += me.vy * dt; if (me.y <= fl) { const up = fl - me.y; me.y = up > .02 ? PV.damp(me.y, fl, 18, dt) : fl; if (me.y >= fl - .001) me.vy = 0; if (up > 0) me.vy = Math.max(me.vy, 0); } }
  av.g.position.set(me.x, me.y, me.z); av.g.rotation.y = me.ry;
  av.st.speed = speed; av.st.air = !me.sit && me.y > fl + .15; av.st.sit = me.sit ? (me.sit.recline ? 'recline' : 'seat') : null;
  av.st.tool = G.isHost ? me.tool : null;
  if (av.lbl) av.lbl.visible = !seatView() && G.cam.dist > 2.6;
  av.update(dt);
}
function sit(spot) {
  if (spot.taken && spot.taken !== 'me') return;
  me.sit = spot; spot.taken = 'me'; me.x = spot.x; me.z = spot.z; me.ry = spot.ry; me.vy = 0;
  if (/^s\d/.test(me.region)) { G.cam.seat = true; G.cam.syaw = 0; G.cam.spitch = 0; PV.toast('Koltuğuna yerleştin. Sürükleyerek etrafa bak · tekerlekle kamerayı uzaklaştır', '💺', '', 3); }
}
function standUp() {
  const s = me.sit; if (!s) return; s.taken = null; me.sit = null;
  if (s.fx != null) { me.x = s.fx; me.z = s.fz; } else { me.x = s.x + Math.sin(s.ry) * .7; me.z = s.z + Math.cos(s.ry) * .7; }
  if (W.blocked(me.region, me.x, me.z)) { me.x = s.x + Math.sin(s.ry) * 1.1; me.z = s.z + Math.cos(s.ry) * 1.1; }
  me.y = W.floorY(me.region, me.x, me.z);
}
G.standUp = standUp; G.sit = sit; G.interact = () => interact();
G.emote = name => { if (!me.av) return; me.av.emote(name, name === 'dance' ? 5 : 2.6); me.emote = name; me.emoteT = 3; PV.Net.send({ t: 'emote', e: name }); };
G.eat = () => {
  if (!me.held) return PV.toast('Elinde yiyecek yok. Büfeye ya da otomatlara uğra!', '🍿');
  const it = PV.ITEMS[me.held]; me.av.eat(); me.eatT = 1.3; it.cat === 'drinks' ? PV.sfx.slurp() : PV.sfx.eat();
  burst(me.av.handR, it.cat === 'drinks' ? '#bfe9ff' : '#fff1c4', 6, .6);
  PV.Net.send({ t: 'eat' });
  if (++me.bites >= 6) { PV.toast(`${it.name} bitti! Afiyet olsun 😋`, it.icon); me.held = null; me.bites = 0; me.av.hold(G.isHost ? toolModel() : null); PV.UI.holdCard(); }
};
G.drop = () => { if (!me.held) return; me.held = null; me.bites = 0; me.av.hold(G.isHost ? toolModel() : null); PV.UI.holdCard(); };
const toolModel = () => me.tool === 'punch' ? 'punch' : me.tool === 'flash' ? 'flash' : null;
G.setTool = tool => {
  if (!G.isHost) return; me.tool = tool; if (tool !== 'flash') me.flash = false;
  if (tool) { me.held = null; me.av.hold(toolModel()); } else me.av.hold(me.held);
  me.av.setFlash(me.flash); PV.UI.bar(); PV.UI.holdCard(); PV.sfx.blip();
};
G.useTool = () => {
  if (!G.isHost) return PV.toast('Bilet zımbası ve fener yalnızca personelde 🙂', 'ℹ️');
  if (me.tool === 'flash') { me.flash = !me.flash; me.av.setFlash(me.flash); PV.sfx.flash(); return; }
  if (me.tool === 'punch') return punchNearest();
  PV.toast('Önce bir araç seç: <span class="kbd">2</span> bilet zımbası · <span class="kbd">3</span> el feneri', '🧰');
};

// =========================================================
//  KAMERA
// =========================================================
const camPos = new T.Vector3(), camLook = new T.Vector3(), tv = new T.Vector3(), tl = new T.Vector3(), cv0 = new T.Vector3();
const seatView = () => me.sit && G.cam.seat && /^s\d/.test(me.region);
G.snapCam = () => { computeCam(); W.camera.position.copy(tv); camLook.copy(tl); W.camera.lookAt(tl); };
function computeCam() {
  const c = G.cam;
  if (seatView()) {
    const s = W.salons[+me.region.slice(1)], rec = me.sit.recline;
    tv.set(me.x, me.sit.y + (rec ? 1.25 : 1.52), me.z + (rec ? .95 : .62));
    tl.set(s.X0 + Math.sin(c.syaw) * 14, s.scrCY + c.spitch * 9 - (rec ? 0 : .6), s.zS + Math.abs(Math.sin(c.syaw)) * 6);
    return;
  }
  const ctrl = me.region === 'control', p = ctrl ? Math.max(c.pitch, .35) : c.pitch; let d = ctrl ? Math.min(c.dist, 4.6) : c.dist;
  tl.set(me.x, me.y + 1.45, me.z);
  // duvara çarpmayan en uzak mesafeyi bul
  for (let i = 0; i < 12; i++) {
    tv.set(me.x + Math.sin(c.yaw) * d * Math.cos(p), me.y + 1.55 + Math.sin(p) * d, me.z + Math.cos(c.yaw) * d * Math.cos(p));
    cv0.copy(tv); W.clampCam(me.region, cv0); if (cv0.distanceToSquared(tv) < .0001 || d < 1.4) break; d *= .85;
  }
  W.clampCam(me.region, tv);
}
function updateCamera(dt) { computeCam(); W.camera.position.lerp(tv, 1 - Math.exp(-10 * dt)); camLook.lerp(tl, 1 - Math.exp(-14 * dt)); W.camera.lookAt(camLook); if (me.av) me.av.g.visible = seatView() || W.camera.position.distanceTo(tl) > 1.5; }

// =========================================================
//  ETKİLEŞİM
// =========================================================
let near = null;
function updateInteract() {
  near = null; if (PV.transitionBusy) return PV.UI.prompt(null);
  if (me.sit) { near = { sitOff: true }; return PV.UI.prompt(`<span class="kbd">E</span> Kalk${/^s\d/.test(me.region) ? ' · <span class="kbd">T</span> büyük ekran' : ''}`); }
  let best = null, bd = 1e9;
  for (const o of W.inter) { if (o.region !== me.region) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < o.r && d < bd) { bd = d; best = o; } }
  if (best) { near = { inter: best }; return PV.UI.prompt(`<span class="kbd">E</span> ${interLabel(best)}`); }
  let bs = null, bsd = 1e9;
  for (const s of W.sits) { if (s.region !== me.region || !s.active || (s.taken && s.taken !== 'me')) continue; const px = s.fx ?? s.x, pz = s.fz ?? s.z, d = Math.hypot(px - me.x, pz - me.z), lim = s.fx != null ? 1.15 : 1.25; if (d < lim && d < bsd && Math.abs(W.floorY(me.region, me.x, me.z) - (s.y - .5)) < .6) { bsd = d; bs = s; } }
  if (bs) { near = { seat: bs }; return PV.UI.prompt(`<span class="kbd">E</span> ${bs.kind === 'vip' ? 'VIP koltuğa uzan 👑' : bs.kind === 'couple' ? 'Çift kişilik koltuğa otur 💞' : bs.kind === 'seat' || bs.kind === 'std' ? 'Koltuğa otur' : 'Otur'}`); }
  if (G.isHost && me.tool === 'punch') { const tg = punchTarget(); if (tg) return PV.UI.prompt(`<span class="kbd">F</span> ${tg.name} — bileti kes ✂️`); }
  PV.UI.prompt(null);
}
function interLabel(o) {
  const R = G.room;
  switch (o.kind) {
    case 'gise': return '🎟 Gişeden bilet al';
    case 'kiosk': return '🎟 Bilet otomatını kullan';
    case 'bufe': return '🍿 Büfeden sipariş ver';
    case 'vsnack': return '🍫 Atıştırmalık otomatı';
    case 'vdrink': return '🥤 İçecek otomatı';
    case 'door': { const d = W.SALONS[o.salon]; if (!W.salonUnlocked(R, o.salon)) return `🔒 ${d.name} kilitli — ${typeof d.unlock === 'number' ? 'Seviye ' + d.unlock : 'Marketten açılır'}`; const sc = R.screen; return `🚪 ${d.name} · ${d.sub}${sc.kind && sc.salon === o.salon ? (sc.playing ? ' — ● GÖSTERİMDE' : ' — film hazır') : ''}`; }
    case 'staffdoor': return G.isHost ? '🎛 Kontrol odasına gir' : '🔒 Sadece personel girebilir';
    case 'exit': return '🚪 Salondan çık';
    case 'console': return '🎛 Kontrol konsolunu kullan';
    case 'market': return '🛒 Marketi aç';
    case 'holo': return '⭐ Sinema seviyesi ve hedefler';
    case 'ctrlexit': return '🚪 Koridora dön';
  }
  return '';
}
function interact() {
  if (!near || PV.transitionBusy) return;
  if (near.sitOff) return standUp();
  if (near.seat) return sit(near.seat);
  const o = near.inter, R = G.room;
  switch (o.kind) {
    case 'gise': case 'kiosk': return PV.UI.openTicket(o.kind);
    case 'bufe': case 'vsnack': case 'vdrink': return PV.UI.openShop(o.kind);
    case 'door': return enterSalon(o.salon);
    case 'staffdoor': if (!G.isHost) { PV.sfx.error(); return PV.toast('Kontrol odası sadece moderatöre açık.', '🔒', 'err'); }
      return G.go('control', W.ctrlSpawn.x, W.ctrlSpawn.z, W.ctrlSpawn.ry, 'Kontrol Odası', 'Projektör ısınıyor…');
    case 'exit': { const cd = W.cdoors[o.salon]; return G.go('lobby', cd.x, cd.z, cd.sd < 0 ? Math.PI / 2 : -Math.PI / 2, 'Koridora çıkılıyor'); }
    case 'ctrlexit': return G.go('lobby', 0, -59.6, 0, 'Koridora çıkılıyor');
    case 'console': return PV.UI.openCtrl();
    case 'market': return PV.UI.openMarket();
    case 'holo': return PV.UI.openLevel();
  }
}
function enterSalon(id) {
  const R = G.room, d = W.SALONS[id];
  if (!W.salonUnlocked(R, id)) { PV.sfx.error(); return PV.toast(`${d.name} henüz kilitli. ${typeof d.unlock === 'number' ? `Sinema <b>Seviye ${d.unlock}</b> olunca açılır.` : 'Moderatör marketten açabilir.'}`, '🔒', 'err'); }
  if (!G.isHost) {
    if (!me.ticket) { PV.sfx.error(); return PV.toast('Önce gişeden ya da bilet otomatından bilet almalısın 🎟', '🎟', 'err'); }
    if (me.ticket.salon !== id) { PV.sfx.error(); return PV.toast(`Biletin <b>${W.SALONS[me.ticket.salon].name}</b> için. Doğru kapıyı bul!`, '🎟', 'err'); }
    if (!me.ticket.punched) PV.toast('Biletin henüz kesilmedi — moderatör zımbasıyla gelip kesebilir ✂️', '🎟', '', 3.5);
  }
  const cd = W.cdoors[id]; cd.pulse = 1.4; PV.sfx.door();
  const s = W.salons[id]; s.door.pulse = 1.6;
  setTimeout(() => G.go('s' + id, s.spawn.x, s.spawn.z, s.spawn.ry, `${d.name} · ${d.sub}`, G.room.screen.salon === id && G.room.screen.playing ? 'Sessizce içeri süzül… 🤫' : 'Koltuğunu seç'), 280);
}
G.go = (reg, x, z, ry, label, sub) => {
  if (me.sit) standUp();
  return PV.transition(label, () => {
    me.region = reg; me.x = x; me.z = z; me.ry = ry; me.y = W.floorY(reg, x, z); me.vy = 0;
    W.show(reg); G.cam.yaw = ry + Math.PI + (reg === 'control' ? .5 : 0); G.cam.pitch = reg === 'control' ? .42 : .28;
    updateVisibility(); G.snapCam(); PV.UI.closeAll(); PV.UI.hudTick(); G.media.volumeByZone();
    if (reg === 'control') setTimeout(() => PV.UI.openCtrl(), 400);
  }, { short: true, sub });
};
function updateVisibility() {
  G.remotes.forEach(r => r.av.g.visible = W.visibleFor(me.region, r.region));
  G.npcs.forEach(n => n.av.g.visible = W.visibleFor(me.region, n.region));
}
G.updateVisibility = updateVisibility;

// ---------- bilet kesme ----------
function punchTarget() {
  let best = null, bd = 2.6;
  G.npcs.forEach(n => { if (n.region !== me.region || n.tk !== 1) return; const d = Math.hypot(n.x - me.x, n.z - me.z); if (d < bd) { bd = d; best = { npc: n, name: 'Müşteri' }; } });
  G.remotes.forEach(r => { if (r.region !== me.region || r.tk !== 1) return; const d = Math.hypot(r.x - me.x, r.z - me.z); if (d < bd) { bd = d; best = { remote: r, name: r.name }; } });
  return best;
}
function punchNearest() {
  const tg = punchTarget(); me.av.punch();
  if (!tg) { PV.sfx.punch(); return PV.toast('Yakında bileti kesilmemiş kimse yok. Bilet kontrol noktasına git!', '✂️'); }
  PV.sfx.punch();
  if (tg.npc) { tg.npc.tk = 2; burst(tg.npc.av.g, '#39ff7f', 14, 1.4, 1.6); npcSay(tg.npc, '😊'); G.room.coins += 3; G.room.stats.punched++; G.saveCinema(); G.pushRoom(); PV.toast('Bilet kesildi · bahşiş <b>+3</b> 💰', '✂️', 'gold', 2); }
  else { tg.remote.tk = 2; burst(tg.remote.av.g, '#39ff7f', 14, 1.4, 1.6); PV.Net.punch(tg.remote.id); G.room.stats.punched++; G.saveCinema(); PV.toast(`${PV.esc(tg.name)} adlı seyircinin bileti kesildi`, '✂️', '', 2); }
}
G.gotPunched = () => { if (!me.ticket) return; me.ticket.punched = true; relabelMe(); PV.UI.ticketCard(true); PV.sfx.punch(); PV.toast('Biletin kesildi! İyi seyirler 🎬', '✅'); burst(me.av.g, '#39ff7f', 14, 1.4, 1.6); };

// ---------- parçacık patlaması ----------
const BURSTS = []; const bGeo = new T.PlaneGeometry(.06, .04);
function burst(obj, color, n = 10, spd = 1, yOff = 0) {
  const p = new T.Vector3(); obj.getWorldPosition(p); p.y += yOff;
  const m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.6), side: T.DoubleSide, transparent: true });
  for (let i = 0; i < n; i++) { const o = new T.Mesh(bGeo, m); o.position.copy(p); W.scene.add(o); BURSTS.push({ o, v: new T.Vector3((Math.random() - .5) * 2 * spd, (1 + Math.random() * 2) * spd, (Math.random() - .5) * 2 * spd), r: new T.Vector3(Math.random() * 9, Math.random() * 9, 0), life: .9 + Math.random() * .4, m }); }
}
G.burst = burst;
function updateBursts(dt) { for (let i = BURSTS.length - 1; i >= 0; i--) { const b = BURSTS[i]; b.life -= dt; b.v.y -= 6 * dt; b.o.position.addScaledVector(b.v, dt); b.o.rotation.x += b.r.x * dt; b.o.rotation.y += b.r.y * dt; b.m.opacity = Math.min(1, b.life * 2); if (b.life <= 0) { W.scene.remove(b.o); BURSTS.splice(i, 1); } } }

// ---------- fener ----------
const lensP = new T.Vector3(), lensD = new T.Vector3();
function updateFlash() {
  let holder = null;
  if (G.isHost && me.flash && me.av && me.av.held) holder = me.av;
  else G.remotes.forEach(r => { if (r.fl && r.av.held && r.av.g.visible) holder = r.av; });
  const L = W.flash;
  if (!holder || !holder.held.userData.lens) { L.intensity = 0; return; }
  holder.held.userData.lens.getWorldPosition(lensP); holder.held.updateWorldMatrix(true, false);
  lensD.set(0, -1, 0).transformDirection(holder.held.matrixWorld);
  L.position.copy(lensP); L.target.position.copy(lensP).addScaledVector(lensD, 10); L.target.updateMatrixWorld(); L.intensity = 60;
}

// ---------- lazer şovu ----------
let LZ = null;
function updateLasers(dt, t) {
  const on = G.room.laser && Date.now() < G.room.laser && (me.region === 's1' || me.region === 'control');
  if (!LZ && on) { LZ = new T.Group(); const s = W.salons[1]; for (let i = 0; i < 10; i++) { const m = new T.Mesh(new T.CylinderGeometry(.015, .05, 30, 6, 1, true), new T.MeshBasicMaterial({ color: new T.Color(['#39ff7f', '#3ef2ff', '#ff3d9a', '#ffd166'][i % 4]).multiplyScalar(3), transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); m.geometry.translate(0, -15, 0); const piv = new T.Group(); piv.position.set((i - 4.5) * 2.2, s.H - .3, s.zS + 3 + (i % 3) * 5); piv.add(m); LZ.add(piv); } W.regions.s1.add(LZ); }
  if (LZ) { LZ.visible = on; if (on) LZ.children.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.7 + i) * .8 + .2; p.rotation.z = Math.cos(t * 1.3 + i * 2) * .9; }); }
}

// =========================================================
//  UZAK OYUNCULAR
// =========================================================
G.addRemote = (id, info) => {
  if (G.remotes.has(id)) return G.remotes.get(id);
  const av = A.create(info.look, { staff: !!info.staff }); W.scene.add(av.g);
  const r = { id, name: info.name || 'Misafir', look: info.look, staff: !!info.staff, av, region: 'lobby', x: 0, z: 31, y: 0, ry: Math.PI, tx: 0, tz: 31, ty: 0, tk: 0, fl: 0, held: null, sit: 0, seen: performance.now() };
  av.g.position.set(0, 0, 31); G.remotes.set(id, r); relabelRemote(r); updateVisibility();
  return r;
};
function relabelRemote(r) { r.av.label(r.name, { staff: r.staff, host: r.staff, icon: r.staff ? '' : r.tk === 1 ? '🎟' : r.tk === 2 ? '✅' : '' }); }
G.removeRemote = id => { const r = G.remotes.get(id); if (r) { r.av.dispose(); G.remotes.delete(id); } };
G.remoteState = (id, m) => {
  const r = G.remotes.get(id); if (!r) return;
  const regChanged = r.region !== m.r; r.region = m.r; r.tx = m.x; r.tz = m.z; r.ty = m.y; r.ry = m.ry; r.sit = m.s; r.seen = performance.now();
  if (regChanged) { r.x = m.x; r.z = m.z; r.y = m.y; updateVisibility(); }
  if (r.tk !== m.tk) { r.tk = m.tk; relabelRemote(r); }
  if (r.held !== (m.h || null)) { r.held = m.h || null; r.av.hold(r.held); }
  r.fl = m.fl; if (r.av.held && r.av.held.userData.cone) r.av.setFlash(!!m.fl);
  r.tool = m.tool;
};
function updRemote(r, dt) {
  const av = r.av, dx = r.tx - r.x, dz = r.tz - r.z, dist = Math.hypot(dx, dz);
  r.x = PV.damp(r.x, r.tx, 10, dt); r.z = PV.damp(r.z, r.tz, 10, dt); r.y = PV.damp(r.y, r.ty, 12, dt);
  av.g.position.set(r.x, r.y, r.z); av.g.rotation.y = PV.angDamp(av.g.rotation.y, r.ry, 12, dt);
  av.st.speed = !r.sit && dist > .04 ? Math.min(1.6, dist * 3) : 0; av.st.sit = r.sit === 2 ? 'recline' : r.sit ? 'seat' : null; av.st.tool = r.tool || null;
  av.update(dt);
}

// =========================================================
//  NPC MÜŞTERİLER (sadece moderatörde simüle edilir, misafirlere yayınlanır)
// =========================================================
class Queue {
  constructor(spots) { this.spots = spots; this.list = []; }
  join(n) { this.list.push(n); this.assign(); }
  leave(n) { const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1); this.assign(); }
  assign() { this.list.forEach((n, i) => { n.qt = this.spots[Math.min(i, this.spots.length - 1)]; n.qi = i; }); }
  get full() { return this.list.length >= this.spots.length; }
}
const Q = G.Q = {};
function ensureQ() { if (Q.gise) return; for (const k of ['gise', 'bufe', 'kiosk0', 'kiosk1', 'vsnack', 'vdrink', 'check']) Q[k] = new Queue(W.Q[k]); }
let npcSeq = 1;
const HUB = { in: [0, 32], L: [-13, 23.5], R: [13, 23.5], ML: [-6, 24], MR: [6, 24], FL: [-6, 12.5], FR: [6, 12.5], gate: [0, 11.6] };
function spawnNPC() {
  ensureQ();
  const seed = (Math.random() * 1e9) | 0, av = A.create(A.npcLook(seed)); W.scene.add(av.g);
  const n = { id: 'n' + (npcSeq++), seed, av, region: 'lobby', x: (Math.random() - .5) * 3, z: 35.5, y: 0, ry: Math.PI, speed: 1.7 + Math.random() * .6, plan: [], tk: 0, item: null, mood: 0 };
  av.g.visible = W.visibleFor(me.region, 'lobby');
  // 1) bilet
  const kiosk = Math.random() < .35, ki = Math.random() < .5 ? 0 : 1, tq = kiosk ? Q['kiosk' + ki] : Q.gise;
  n.plan.push({ type: 'path', pts: [HUB.in, HUB.L] });
  n.plan.push({ type: 'queue', q: tq, force: true, service: kiosk ? 2.4 : 3.2, onServe: () => { G.sell(Math.random() < .12 && W.salonUnlocked(G.room, 6) ? 'ticketV' : 'ticket', kiosk ? 'kiosk' : 'gise'); n.tk = 1; n.av.hold('ticket'); if (!kiosk) G.cashier.emote('wave', 1.2); else PV.sfx.print(); } });
  // 2) yiyecek-içecek
  const r = Math.random(), turbo = G.room.upg.turbo;
  const back = kiosk ? [HUB.L, HUB.ML, HUB.MR] : [HUB.ML, HUB.MR];
  if (r < (turbo ? .78 : .66)) {
    n.plan.push({ type: 'path', pts: [...back, HUB.R] });
    n.plan.push({ type: 'queue', q: Q.bufe, service: 3.4, onServe: () => {
      const got = []; if (Math.random() < .78) got.push(Math.random() < .35 ? 'popL' : 'popM'); if (Math.random() < .75 || !got.length) got.push(PV.pick(['cola', 'cola', 'lemon', 'ayran'])); if (Math.random() < .25) got.push(PV.pick(['nachos', 'hotdog', 'cotton', 'icecream']));
      got.forEach(k => G.sell(k, 'bufe')); n.item = got[0]; n.av.hold(n.item); G.bufeGuy.emote('wave', 1.2); } });
    n.plan.push({ type: 'path', pts: [HUB.FR] });
  } else if (r < .82) {
    const dq = Math.random() < .55 ? 'vdrink' : 'vsnack';
    n.plan.push({ type: 'path', pts: [...back, HUB.R] });
    n.plan.push({ type: 'queue', q: Q[dq], service: 2.6, onServe: () => { const k = PV.pick(PV.SHOPS[dq].items); G.sell(k, dq); n.item = k; n.av.hold(k); PV.sfx.vend(); } });
    n.plan.push({ type: 'path', pts: [HUB.R, HUB.FR] });
  } else n.plan.push({ type: 'path', pts: kiosk ? [HUB.L, HUB.FL] : [HUB.FL] });
  // 3) film bekleme → bilet kontrol → salon
  n.plan.push({ type: 'wait' });
  G.npcs.push(n);
}
function npcSay(n, e) { n.av.say(e, 2200, true); if (G.isHost) PV.Net.send({ t: 'nsay', id: n.id, e }); }
G.npcSay = npcSay;
function freeSpot(filter) { const L = W.sits.filter(s => s.active && !s.taken && filter(s)); return L.length ? PV.pick(L) : null; }
function moveTo(n, tx, tz, dt) {
  const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
  if (d < .08) { n.av.st.speed = 0; return true; }
  const s = Math.min(d, n.speed * dt); n.x += dx / d * s; n.z += dz / d * s; n.ry = PV.angDamp(n.ry, Math.atan2(dx, dz), 9, dt); n.av.st.speed = .9; return false;
}
function next(n) { n.plan.shift(); n.pi = 0; }
function planAfterWait(n) {
  const R = G.room, sc = R.screen, film = sc.kind && sc.salon;
  // salon seçimi
  let salon = film || 1;
  if (!film) { const un = [1, 2, 3, 4, 5, 6].filter(i => W.salonUnlocked(R, i)); salon = PV.pick(un); }
  n.salon = salon;
  n.plan.push({ type: 'path', pts: [HUB.gate] });
  n.plan.push({ type: 'queue', q: Q.check, service: 1e9, check: true });
  const cd = W.cdoors[salon], lane = cd.sd * 3.4;
  n.plan.push({ type: 'path', pts: [[0, -1.2], [lane, -3], [lane, cd.z], [cd.x, cd.z]] });
  n.plan.push({ type: 'enterSalon', salon });
}
function hostNPCs(dt) {
  ensureQ();
  const R = G.room, maxN = 6 + R.level * 2 + (R.upg.turbo ? 3 : 0);
  G.nextSpawn -= dt;
  if (G.nextSpawn <= 0) { G.nextSpawn = (R.upg.turbo ? 3.6 : 5.2) * (.7 + Math.random() * .6); const inLobby = G.npcs.filter(n => n.region === 'lobby').length; if (inLobby < maxN && G.npcs.length < 24) spawnNPC(); }
  G.hostWarm -= dt; if (G.hostWarm > 0 && G.hostWarm < 2.95 && G.npcs.length < 3 && Math.random() < .02) spawnNPC();
  for (let i = G.npcs.length - 1; i >= 0; i--) stepNPC(G.npcs[i], dt);
  // oturan seyircilerin tepkileri
  if (R.screen.kind && R.screen.playing && Math.random() < dt * .35) { const s = G.npcs.filter(n => n.sitting && n.region === 's' + R.screen.salon); if (s.length) npcSay(PV.pick(s), PV.pick(['😂', '😱', '👏', '🍿', '❤️', '🔥', '😮'])); }
}
function stepNPC(n, dt) {
  const s = n.plan[0], av = n.av;
  if (!s) return removeNPC(n);
  switch (s.type) {
    case 'path': { const p = s.pts[n.pi || 0]; if (!p) { next(n); break; } if (moveTo(n, p[0], p[1], dt)) n.pi = (n.pi || 0) + 1; break; }
    case 'queue': {
      if (!s.joined) { if (s.q.full && !s.check && !s.force) { next(n); break; } s.q.join(n); s.joined = true; s.t = 0; s.wt = 0; }
      const at = moveTo(n, n.qt[0], n.qt[1], dt); s.wt += dt;
      if (at && n.qi === 0) {
        n.ry = PV.angDamp(n.ry, s.q === Q.gise || s.q === Q.kiosk0 || s.q === Q.kiosk1 ? -Math.PI / 2 : s.q === Q.check ? Math.PI : Math.PI / 2, 6, dt);
        s.t += dt;
        if (s.check) { if (!s.asked) { s.asked = true; if (n.tk === 1) npcSay(n, '🎟'); } if ((n.tk === 2 && s.t > .5) || s.wt > 16) { if (n.tk !== 2) { npcSay(n, '😤'); n.tk = 3; } s.q.leave(n); next(n); } }
        else if (s.t > s.service) { s.q.leave(n); s.onServe && s.onServe(); next(n); }
      } else if (at) { n.ry = PV.angDamp(n.ry, s.check ? Math.PI : (s.q.spots[0][0] < s.q.spots[1][0] ? -Math.PI / 2 : Math.PI / 2), 6, dt); }
      break; }
    case 'wait': {
      next(n);
      const R = G.room, film = R.screen.kind && R.screen.playing;
      if (!film && Math.random() < .6) { const sp = freeSpot(x => x.region === 'lobby' && x.kind === 'ottoman' && x.z > 3 && x.z < 10); if (sp) { sp.taken = n.id; n.plan.push({ type: 'path', pts: [[sp.x + Math.sin(sp.ry) * .75, sp.z + Math.cos(sp.ry) * .75]] }); n.plan.push({ type: 'sit', spot: sp, dur: 18 + Math.random() * 30, until: () => G.room.screen.kind && G.room.screen.playing, then: [[sp.x + Math.sin(sp.ry) * .75, sp.z + Math.cos(sp.ry) * .75]] }); } }
      n.plan.push({ type: 'call', fn: () => planAfterWait(n) });
      break; }
    case 'call': next(n); s.fn(); break;
    case 'sit': {
      if (!s.started) { s.started = true; s.t = 0; n.sitting = true; n.x = s.spot.x; n.z = s.spot.z; n.ry = s.spot.ry; av.st.sit = s.spot.recline ? 'recline' : 'seat'; av.st.speed = 0; }
      s.t += dt;
      if (n.item && Math.random() < dt * .12) { av.eat(); }
      const done = s.t > s.dur || (s.until && s.until() && s.t > 2);
      if (done) { n.sitting = false; av.st.sit = null; s.spot.taken = null; const f = s.then ? s.then[0] : [s.spot.fx, s.spot.fz]; n.x = f[0]; n.z = f[1]; next(n); }
      break; }
    case 'enterSalon': {
      next(n); const id = s.salon, info = W.salons[id], cd = W.cdoors[id]; cd.pulse = 1.2;
      const spot = freeSpot(x => x.salon === id);
      if (!spot) { npcSay(n, '😞'); return exitToLobby(n, id); }
      spot.taken = n.id; n.region = info.reg; n.x = info.entry.x; n.z = info.entry.z; info.door.pulse = 1.2; av.g.visible = W.visibleFor(me.region, n.region);
      const ax = info.X0 + info.aisleX;
      n.plan.push({ type: 'path', pts: [[ax, info.entry.z], [ax, spot.fz], [spot.fx, spot.fz]] });
      const film = G.room.screen.kind && G.room.screen.salon === id;
      n.plan.push({ type: 'sit', spot, dur: film ? 70 + Math.random() * 80 : 25 + Math.random() * 25, then: [[spot.fx, spot.fz]] });
      n.plan.push({ type: 'path', pts: [[ax, spot.fz], [ax, info.entry.z], [info.entry.x, info.entry.z]] });
      n.plan.push({ type: 'call', fn: () => exitToLobby(n, id) });
      break; }
    case 'despawn': return removeNPC(n);
  }
  const cur = n.plan[0];
  n.y = n.sitting && cur && cur.spot ? cur.spot.y - A.SIT : W.floorY(n.region, n.x, n.z);
  av.g.position.set(n.x, n.y, n.z); av.g.rotation.y = n.ry; av.update(dt);
}
function exitToLobby(n, id) {
  const cd = W.cdoors[id], lane = cd.sd * 3.4; if (n.region !== 'lobby') { W.salons[id].door.pulse = 1.2; cd.pulse = 1.2; }
  n.region = 'lobby'; n.x = cd.x; n.z = cd.z; n.av.g.visible = W.visibleFor(me.region, 'lobby'); n.tk = 0; n.av.hold(n.item);
  n.plan = [{ type: 'path', pts: [[lane, cd.z], [lane, -2.2], [3.6, 1], [3.6, 12], [3.6, 25], [0, 33], [0, 37]] }, { type: 'despawn' }]; n.pi = 0;
}
function removeNPC(n) { n.av.dispose(); const i = G.npcs.indexOf(n); if (i >= 0) G.npcs.splice(i, 1); W.sits.forEach(s => { if (s.taken === n.id) s.taken = null; }); Object.values(Q).forEach(q => q.leave(n)); }
G.endFilmNPCs = id => { G.npcs.forEach(n => { const s = n.plan[0]; if (s && s.type === 'sit' && n.region === 's' + id && s.started) s.dur = Math.min(s.dur, s.t + 2 + Math.random() * 8); }); };
// misafir tarafı: anlık görüntüden NPC çiz
const REG = ['lobby', 's1', 's2', 's3', 's4', 's5', 's6', 'control'];
G.npcSnapshot = () => G.npcs.map(n => [n.id, n.seed, REG.indexOf(n.region), +n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2), +n.ry.toFixed(2), n.sitting ? (n.plan[0] && n.plan[0].spot && n.plan[0].spot.recline ? 2 : 1) : 0, n.item || '', n.tk, n.av.st.eatT > 0 ? 1 : 0]);
G.applyNPCs = arr => {
  const seen = new Set();
  arr.forEach(([id, seed, ri, x, y, z, ry, sit, item, tk, eat]) => {
    seen.add(id); let n = G.npcs.find(q => q.id === id);
    if (!n) { const av = A.create(A.npcLook(seed)); W.scene.add(av.g); n = { id, seed, av, x, y, z, ry, tx: x, ty: y, tz: z, region: REG[ri] }; av.g.position.set(x, y, z); G.npcs.push(n); }
    const rg = REG[ri]; if (rg !== n.region) { n.region = rg; n.x = x; n.y = y; n.z = z; }
    n.region = rg; n.tx = x; n.ty = y; n.tz = z; n.tr = ry; n.sit = sit; n.tk = tk;
    if ((n.item || '') !== item) { n.item = item || null; n.av.hold(n.item); }
    if (eat && !(n.av.st.eatT > 0)) n.av.eat();
    n.av.g.visible = W.visibleFor(me.region, n.region);
  });
  for (let i = G.npcs.length - 1; i >= 0; i--) if (!seen.has(G.npcs[i].id)) { G.npcs[i].av.dispose(); G.npcs.splice(i, 1); }
};
function guestNPCs(dt) {
  G.npcs.forEach(n => { const d = Math.hypot(n.tx - n.x, n.tz - n.z); n.x = PV.damp(n.x, n.tx, 8, dt); n.z = PV.damp(n.z, n.tz, 8, dt); n.y = PV.damp(n.y, n.ty, 10, dt); n.av.g.position.set(n.x, n.y, n.z); n.av.g.rotation.y = PV.angDamp(n.av.g.rotation.y, n.tr || 0, 10, dt); n.av.st.speed = !n.sit && d > .03 ? .9 : 0; n.av.st.sit = n.sit === 2 ? 'recline' : n.sit ? 'seat' : null; n.av.update(dt); });
}

// =========================================================
//  EKONOMİ — satış, seviye, market
// =========================================================
G.saveCinema = () => { if (!G.isHost) return; const R = G.room; PV.saveCinema({ level: R.level, coins: R.coins, stats: R.stats, upg: R.upg }); };
let roomPushT = null;
G.pushRoom = (now) => { if (!G.isHost) return; G.room.ver++; W.applyRoom(G.room); PV.UI.hud(); PV.UI.refreshPanels(); clearTimeout(roomPushT); if (now) PV.Net.sendRoom(); else roomPushT = setTimeout(() => PV.Net.sendRoom(), 60); };
let readyShown = false;
G.sell = (key, src, who) => {
  if (!G.isHost) return;
  const it = PV.ITEMS[key]; if (!it) return; const R = G.room;
  let price = it.price; if (src === 'bufe' && R.upg.turbo) price = Math.round(price * 1.5);
  R.coins += price;
  if (it.cat === 'ticket') R.stats.tickets++; else if (it.cat === 'popcorn') R.stats.popcorn++; else if (it.cat === 'drinks') R.stats.drinks++; else R.stats.snacks++;
  G.saveCinema(); G.pushRoom();
  PV.emit('sale', { key, price, src, who });
  if (me.region === 'lobby' && Math.hypot(me.x, me.z - 17) < 26) PV.sfx.coin();
  if (PV.canLevel(R) && !readyShown) { readyShown = true; PV.toast(`Seviye ${R.level + 1} için tüm hedefler tamam! Kontrol odasından ya da üstteki rozetten <b>seviye atla</b> ⭐`, '⭐', 'gold', 6); PV.sfx.level(); }
};
G.levelUp = () => {
  const R = G.room; if (!G.isHost || !PV.canLevel(R) || R.level >= PV.MAXLV) return false;
  R.level++; readyShown = false; G.saveCinema(); G.pushRoom(true);
  PV.Net.send({ t: 'fx', k: 'level', n: R.level }); PV.UI.levelUpFx(R.level);
  PV.UI.chatSys(`⭐ Sinema Seviye ${R.level} oldu! ${PV.LEVELS[R.level].perk.join(' · ')}`);
  return true;
};
G.buyUpgrade = (id, opt) => {
  const R = G.room, it = PV.MARKET.find(m => m.id === id); if (!it || !G.isHost) return false;
  if (R.level < it.req) { PV.sfx.error(); PV.toast(`Bu ürün Seviye ${it.req}'de açılır`, '🔒', 'err'); return false; }
  const cur = R.upg[id];
  if (it.max ? (cur || 0) >= it.max : it.multi ? false : cur) { PV.toast('Bunu zaten aldın 🙂', 'ℹ️'); return false; }
  const price = it.multi && R.upg.neonOwned ? 0 : it.price;
  if (R.coins < price) { PV.sfx.error(); PV.toast(`Kasada yeterli para yok (${price} 💰 gerekli)`, '💰', 'err'); return false; }
  R.coins -= price;
  if (it.max) R.upg[id] = (cur || 0) + 1; else if (it.multi) { R.upg.neon = opt || 'green'; R.upg.neonOwned = true; PV.applyNeonCss(R.upg.neon); } else R.upg[id] = true;
  G.saveCinema(); G.pushRoom(true); PV.sfx.kaching();
  PV.toast(`${it.icon} <b>${it.name}</b> sinemana eklendi!`, '🛒', 'gold');
  PV.UI.chatSys(`🛒 Moderatör yeni bir şey aldı: ${it.name}`);
  return true;
};

// ---------- satın alma (oyuncu) ----------
G.buyTicket = (salon, vip) => {
  const key = vip ? 'ticketV' : 'ticket', it = PV.ITEMS[key];
  if (!G.isHost) { if (PV.profile.coins < it.price) { PV.sfx.error(); PV.toast('Yeterli 💰 yok. Salonda film izleyerek kazanabilirsin!', '💰', 'err'); return false; } PV.profile.coins -= it.price; PV.saveProfile(); PV.Net.send({ t: 'buy', key, src: 'gise' }); }
  me.ticket = { salon, vip, sid: G.room.screen.id, punched: G.isHost }; relabelMe();
  me.av.hold('ticket'); setTimeout(() => { if (me.av && me.av.heldKey === 'ticket') me.av.hold(me.held || (G.isHost ? toolModel() : null)); }, 2200);
  PV.sfx.print(); PV.sfx.kaching(); PV.UI.ticketCard(); PV.UI.hud();
  PV.toast(G.isHost ? 'Personel bileti — sana bedava 😉' : `${W.SALONS[salon].name} biletin hazır! Bilet kontrolde kestirmeyi unutma ✂️`, '🎟');
  return true;
};
G.buyItem = (key, src) => {
  const it = PV.ITEMS[key];
  if (!G.isHost) { if (PV.profile.coins < it.price) { PV.sfx.error(); PV.toast('Yeterli 💰 yok.', '💰', 'err'); return false; } PV.profile.coins -= it.price; PV.saveProfile(); PV.Net.send({ t: 'buy', key, src }); }
  if (G.isHost) { me.tool = null; me.flash = false; PV.UI.bar(); }
  me.held = key; me.bites = 0; me.av.hold(key); PV.UI.holdCard(); PV.UI.hud();
  src === 'bufe' ? PV.sfx.kaching() : PV.sfx.vend();
  PV.toast(`${it.icon} ${it.name} senin! <span class="kbd">Q</span> ile ye/iç`, it.icon);
  return true;
};

// =========================================================
//  FİLM / MEDYA
// =========================================================
const M = G.media = { stream: null, objUrl: null, ytEl: null, ytTime: 0 };
V.addEventListener('error', () => { if (G.room && G.room.screen.kind === 'url') PV.toast('Bu video linki oynatılamadı. Doğrudan .mp4 linki (CORS izinli) ya da YouTube dene.', '⚠️', 'err', 5); });
V.addEventListener('ended', () => { if (G.isHost && G.room.screen.kind) G.stopFilm(true); });
M.loadFile = file => {
  if (!G.isHost || !file) return;
  if (M.objUrl) URL.revokeObjectURL(M.objUrl);
  M.objUrl = URL.createObjectURL(file); V.srcObject = null; V.crossOrigin = null; V.src = M.objUrl; V.load(); M.stream = null;
  const title = PV.$('c-title').value.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 40);
  G.setScreen({ kind: 'file', src: '', title, playing: false, t: 0 });
  PV.toast(`🎞️ <b>${PV.esc(title)}</b> projektöre yüklendi. Oynat'a bas!`, '🎬');
};
M.loadUrl = u => {
  if (!G.isHost || !u) return;
  const y = u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  const title = PV.$('c-title').value.trim() || (y ? 'YouTube gösterimi' : decodeURIComponent(u.split('/').pop().split('?')[0]).replace(/\.[^.]+$/, '').slice(0, 40) || 'Film');
  if (y) G.setScreen({ kind: 'yt', src: y[1], title, playing: false, t: 0 });
  else { V.srcObject = null; V.crossOrigin = 'anonymous'; V.src = u; V.load(); G.setScreen({ kind: 'url', src: u, title, playing: false, t: 0 }); }
};
G.setScreen = patch => { const s = G.room.screen; Object.assign(s, patch); if (patch.kind !== undefined) s.salon = s.salon || 1; G.pushRoom(true); M.apply(); };
M.captureForGuests = () => {
  if (M.stream || G.room.screen.kind !== 'file') return;
  try { M.stream = V.captureStream ? V.captureStream() : V.mozCaptureStream ? V.mozCaptureStream() : null; } catch (e) { M.stream = null; }
  if (M.stream) PV.Net.streamToAll(M.stream); else PV.toast('Tarayıcın video yayınını desteklemiyor; misafirler göremeyebilir. Chrome önerilir.', '⚠️', 'err', 5);
};
G.play = () => {
  const s = G.room.screen; if (!s.kind) return PV.toast('Önce bir film yükle 🎞️', '🎞️');
  s.playing = true; s.id++; s.started = Date.now(); G.room.brk = false;
  if (G.room.auto) { G.room.doors = false; G.room.light = 'off'; G.room.curtain = true; }
  if (s.kind === 'file' || s.kind === 'url') { V.play().then(() => M.captureForGuests()).catch(() => PV.toast('Tarayıcı oynatmayı engelledi — sayfaya bir kez tıklayıp tekrar dene.', '⚠️', 'err')); }
  if (s.kind === 'yt') M.yt('playVideo');
  G.room.stats.films = (G.room.stats.films || 0) + (s.t < 1 ? 1 : 0);
  G.pushRoom(true); M.apply();
  if (G.room.auto) PV.UI.chatSys('🎬 Film başlıyor! Kapılar kapandı, ışıklar söndü. İyi seyirler 🍿');
  PV.sfx.light();
};
G.pause = () => {
  const s = G.room.screen; if (!s.kind) return; s.playing = false; s.t = M.time();
  if (s.kind === 'yt') M.yt('pauseVideo'); else V.pause();
  if (G.room.auto) G.room.light = 'dim';
  G.pushRoom(true); M.apply();
};
G.stopFilm = ended => {
  const s = G.room.screen, id = s.salon; if (!s.kind) return;
  V.pause(); M.yt('stopVideo');
  Object.assign(s, { kind: null, src: '', playing: false, t: 0 });
  if (G.room.auto) { G.room.doors = true; G.room.light = 'open'; G.room.curtain = false; }
  G.room.brk = false; G.pushRoom(true); M.apply(); G.endFilmNPCs(id);
  PV.UI.chatSys(ended ? '🎬 Film bitti! Işıklar açılıyor. Yorumlarınızı "Film yorumları" sekmesine yazın ✍️' : '■ Gösterim sona erdi.');
};
G.seek = sec => { const s = G.room.screen; if (s.kind === 'yt') { M.yt('seekTo', [sec, true]); M.ytTime = sec; } else if (s.kind) { try { V.currentTime = Math.max(0, sec); } catch (e) {} } s.t = sec; G.pushRoom(true); };
M.time = () => G.room.screen.kind === 'yt' ? M.ytTime : V.currentTime || 0;
M.duration = () => G.room.screen.kind === 'yt' ? (M.ytDur || 0) : (isFinite(V.duration) ? V.duration : 0);
M.hostSync = () => { const s = G.room.screen; if (!s.kind) return; s.t = M.time(); PV.Net.send({ t: 'vsync', tm: s.t, pl: s.playing, id: s.id }); };
M.onSync = m => { const s = G.room.screen; if (!s.kind) return; if (s.kind === 'url') { if (Math.abs(V.currentTime - m.tm) > 2) try { V.currentTime = m.tm; } catch (e) {} } if (s.kind === 'yt' && Math.abs(M.ytTime - m.tm) > 3) M.yt('seekTo', [m.tm, true]); };
let lastKind = null, lastSrc = null;
M.apply = () => {
  const s = G.room.screen;
  if (s.kind !== lastKind || s.src !== lastSrc) {
    // kaynak değişti
    if (lastKind === 'yt' && s.kind !== 'yt') M.ytClose();
    if (!G.isHost) {
      if (s.kind === 'url') { V.srcObject = null; V.crossOrigin = 'anonymous'; V.src = s.src; V.load(); }
      else if (s.kind !== 'file') { V.removeAttribute('src'); V.srcObject = null; try { V.load(); } catch (e) {} }
    }
    if (!s.kind && G.isHost) { V.removeAttribute('src'); try { V.load(); } catch (e) {} M.stream = null; }
    if (s.kind === 'yt') M.ytOpen(s.src);
    lastKind = s.kind; lastSrc = s.src;
  }
  if (!G.isHost) {
    if (s.kind === 'url' || s.kind === 'file') { if (s.playing && V.paused && (V.src || V.srcObject)) V.play().catch(() => PV.UI.needClick()); if (!s.playing && !V.paused && s.kind === 'url') V.pause(); if (s.kind === 'url' && Math.abs((V.currentTime || 0) - s.t) > 2.5 && !s.playing) try { V.currentTime = s.t; } catch (e) {} }
    if (s.kind === 'yt') M.yt(s.playing ? 'playVideo' : 'pauseVideo');
  }
  PV.UI.screenChanged();
};
M.gotStream = stream => { V.crossOrigin = null; V.removeAttribute('src'); V.srcObject = stream; V.play().catch(() => PV.UI.needClick()); };
M.stop = hard => { try { V.pause(); if (hard) { V.removeAttribute('src'); V.srcObject = null; V.load(); } } catch (e) {} M.ytClose(); lastKind = lastSrc = null; M.stream = null; };
M.volumeByZone = () => {
  const s = G.room && G.room.screen; if (!s || !s.kind) return;
  const inSalon = me.region === 's' + s.salon || me.region === 'control' || PV.UI.bigOn();
  const v = (inSalon ? 1 : me.region === 'lobby' ? .12 : 0) * PV.settings.filmVol;
  V.volume = PV.clamp(v, 0, 1); V.muted = v === 0;
  if (s.kind === 'yt') { M.yt('setVolume', [Math.round(v * 100)]); }
  PV.UI.ytVisible(s.kind === 'yt' && (inSalon || PV.UI.bigOn()));
};
// YouTube (postMessage ile, ek kütüphane yok)
M.ytOpen = id => {
  const host = PV.$('yt-host'); host.innerHTML = '';
  const f = document.createElement('iframe'); const org = /^https?:/.test(location.origin) ? '&origin=' + encodeURIComponent(location.origin) : '';
  f.src = `https://www.youtube.com/embed/${id}?enablejsapi=1&autoplay=0&rel=0&playsinline=1&modestbranding=1${org}`;
  f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true; host.appendChild(f); M.ytEl = f;
  f.addEventListener('load', () => { M.yt('listening'); setTimeout(() => { M.yt('addEventListener', ['onStateChange']); if (G.room.screen.playing) M.yt('playVideo'); M.volumeByZone(); }, 600); });
};
M.ytClose = () => { PV.$('yt-host').innerHTML = ''; M.ytEl = null; PV.UI.ytVisible(false); };
M.yt = (func, args = []) => { if (!M.ytEl || !M.ytEl.contentWindow) return; const msg = func === 'listening' ? { event: 'listening', id: 1, channel: 'widget' } : { event: 'command', func, args }; try { M.ytEl.contentWindow.postMessage(JSON.stringify(msg), '*'); } catch (e) {} };
addEventListener('message', e => { if (!/youtube/.test(e.origin)) return; let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; } if (d && d.info) { if (typeof d.info.currentTime === 'number') M.ytTime = d.info.currentTime; if (typeof d.info.duration === 'number') M.ytDur = d.info.duration; } });

// ekran ışığı rengi (filmin ortalama rengi salona yansır)
const [gc, gx] = PV.canvas(8, 8);
function sampleGlow() { if (!W.videoReady) return; try { gx.drawImage(V, 0, 0, 8, 8); const d = gx.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4 * 255; W.glowColor.setRGB(r / n * 1.4, g / n * 1.4, b / n * 1.4); } catch (e) {} }

// ---------- odalar arası işlevler (moderatör) ----------
G.setLight = l => { G.room.light = l; G.pushRoom(true); PV.sfx.light(); };
G.setDoors = o => { G.room.doors = o; G.pushRoom(true); PV.sfx.door(); };
G.setCurtain = o => { G.room.curtain = o; G.pushRoom(true); };
G.setSalon = id => { if (!W.salonUnlocked(G.room, id)) return; G.room.screen.salon = id; G.pushRoom(true); };
G.toggleBreak = () => { G.room.brk = !G.room.brk; if (G.room.brk) { if (G.room.screen.playing) G.pause(); G.room.light = 'dim'; G.room.doors = true; PV.UI.chatSys('☕ Ara! Büfe açık, 10 dakika mola.'); } G.pushRoom(true); };
G.laser = () => { if (!G.room.upg.lasers) return PV.toast('Lazer şov sistemi marketten alınır 🔆', '🛒'); G.room.laser = Date.now() + 15000; G.pushRoom(true); PV.Net.send({ t: 'fx', k: 'laser' }); PV.toast('Lazer şov başladı! Salon 1\'e bak 🔆', '🔆'); };
G.announce = text => { text = String(text).trim().slice(0, 120); if (!text) return; PV.Net.send({ t: 'ann', text }); PV.UI.announce(text); };
})();
