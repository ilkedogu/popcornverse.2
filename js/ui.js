/* =========================================================
   ui.js — ekran akışı (giriş → kayıt → odalar → sinema),
   karakter oluşturucu önizlemesi, HUD, sohbet, kontrol konsolu,
   market, büfe/otomat/gişe menüleri, harita, ayarlar
   ========================================================= */
(() => {
'use strict';
const PV = window.PV, $ = PV.$, $$ = PV.$$, A = PV.Avatar, W = PV.W, G = PV.G, N = PV.Net, T = THREE, V = PV.$('vid');
const UI = PV.UI = {};
let screen = 'splash';
const esc = PV.esc;

function showScreen(name) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + name));
  screen = name; $('game').hidden = name !== 'game';
  if (name === 'register') startPreview(); else stopPreview();
  if (name === 'rooms') renderRooms();
}

// =========================================================
//  AÇILIŞ
// =========================================================
PV.boot = async () => {
  try { await Promise.race([document.fonts.ready, PV.wait(2500)]); } catch (e) {}
  PV.applyNeonCss('green');
  $('tap-hint').classList.remove('loading'); $('tap-txt').textContent = 'Mısıra dokun ve sinemaya gir';
  const q = new URLSearchParams(location.search).get('oda'); if (q) UI.pendingCode = q.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  setupRegister(); setupRooms(); setupGame();
  PV.ready = true;
  if (window.__pvPending) UI.splashClick();
};
UI.splashClick = () => {
  if (UI._busy) return; UI._busy = true; PV.audio();
  const b = $('big-popcorn'); b.classList.add('popping'); PV.sfx.pop();
  PV.transition(PV.profile ? `Tekrar hoş geldin, ${PV.profile.name}!` : 'Hoş geldin!', () => { editMode = !!PV.profile && false; showScreen(PV.profile ? 'rooms' : 'register'); b.classList.remove('popping'); }, { sub: PV.profile ? 'Salonlar hazırlanıyor…' : 'Kayıt gişesine geçiliyor…' }).then(() => { UI._busy = false; });
};

// =========================================================
//  KAYIT / KARAKTER OLUŞTURUCU
// =========================================================
let draft = null, step = 0, editMode = false;
function newDraft() { return PV.profile ? JSON.parse(JSON.stringify({ name: PV.profile.name, genre: PV.profile.genre, look: PV.profile.look, gset: true })) : { name: '', genre: 'Bilim Kurgu', look: A.randomLook('f'), gset: false }; }
function setupRegister() {
  $('f-name').addEventListener('input', e => { draft.name = e.target.value.replace(/\s+/g, ' ').slice(0, 16); $('np-name').textContent = draft.name.trim() || 'İsimsiz Seyirci'; });
  $('f-genre').addEventListener('change', e => { draft.genre = e.target.value; $('np-sub').textContent = draft.genre + ' tutkunu'; });
  $$('#gender button').forEach(b => b.onclick = () => { PV.sfx.click(); draft.gset = true; if (draft.look.gender !== b.dataset.g) { draft.look = A.fix(Object.assign({}, draft.look, { gender: b.dataset.g, hair: A.HAIR[b.dataset.g][0][0] })); } renderReg(); rebuildPreview(); });
  $$('#steps button').forEach(b => b.onclick = () => { const s = +b.dataset.step; if (s > step && !validStep()) return; step = s; renderReg(); });
  $('btn-next').onclick = () => { if (!validStep()) return; if (step < 2) { step++; PV.sfx.click(); renderReg(); } else submitReg(); };
  $('btn-back').onclick = () => { if (step > 0) { step--; renderReg(); } };
  $('btn-rand').onclick = () => { PV.sfx.pop(); draft.look = A.randomLook(draft.look.gender); renderReg(); rebuildPreview(); if (PR && PR.av) PR.av.emote('cheer', 1.6); };
  $$('[data-pose]').forEach(b => b.onclick = () => { if (PR && PR.av) PR.av.emote(b.dataset.pose, 3); PV.sfx.blip(); });
}
function validStep() {
  if (step === 0) {
    if ((draft.name || '').trim().length < 2) { PV.sfx.error(); $('f-name').focus(); toastReg('Kullanıcı adın en az 2 harf olmalı'); return false; }
    if (!draft.gset) { PV.sfx.error(); toastReg('Karakterini seç: Kadın ya da Erkek'); return false; }
  }
  return true;
}
function toastReg(t) { const n = $('np-sub'); n.textContent = '⚠ ' + t; n.style.color = 'var(--gold)'; setTimeout(() => { n.style.color = ''; $('np-sub').textContent = draft.genre + ' tutkunu'; }, 2200); }
function swatches(el, colors, key) { el.innerHTML = ''; colors.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.title = c; if (draft.look[key] === c) b.className = 'on'; b.onclick = () => { draft.look[key] = c; PV.sfx.click(); renderReg(); rebuildPreview(); }; el.appendChild(b); }); }
function chips(el, opts, key) { el.innerHTML = ''; opts.forEach(([v, l]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (draft.look[key] === v ? ' on' : ''); b.textContent = l; b.onclick = () => { draft.look[key] = v; PV.sfx.click(); renderReg(); rebuildPreview(); if (PR && PR.av) PR.av.emote('wave', 1.2); }; el.appendChild(b); }); }
function renderReg() {
  const g = draft.look.gender;
  $$('#steps button').forEach((b, i) => { b.classList.toggle('on', i === step); b.classList.toggle('done', i < step); });
  $$('.step').forEach((s, i) => s.classList.toggle('on', i === step));
  $$('#gender button').forEach(b => b.classList.toggle('on', draft.gset && b.dataset.g === g));
  swatches($('sw-skin'), A.SKIN, 'skin'); chips($('ch-hair'), A.HAIR[g], 'hair'); swatches($('sw-haircol'), A.HAIRC, 'hairColor'); swatches($('sw-eye'), A.EYES, 'eye');
  chips($('ch-top'), A.TOP[g], 'top'); swatches($('sw-top'), A.CLOTH, 'topColor'); chips($('ch-bottom'), A.BOTTOM[g], 'bottom'); swatches($('sw-bottom'), A.PANTS, 'bottomColor'); swatches($('sw-shoe'), A.SHOES, 'shoes'); chips($('ch-acc'), A.ACC[g], 'acc');
  $('btn-back').hidden = step === 0;
  $('btn-next').textContent = step < 2 ? 'Devam →' : (editMode ? 'Kaydet ✓' : 'Kaydı Tamamla 🎟');
  $('np-name').textContent = (draft.name || '').trim() || 'İsimsiz Seyirci'; $('np-sub').textContent = draft.genre + ' tutkunu';
}
function openRegister(edit) {
  editMode = !!edit; draft = newDraft(); step = 0;
  $('f-name').value = draft.name; $('f-genre').value = draft.genre;
  renderReg();
}
function submitReg() {
  const p = PV.profile || { id: PV.uid(10), coins: 150, created: Date.now() };
  p.name = draft.name.trim().slice(0, 16); p.genre = draft.genre; p.look = A.fix(draft.look);
  PV.profile = p; PV.saveProfile(); PV.sfx.kaching();
  if (PR && PR.av) PR.av.emote('cheer', 2);
  PV.transition(editMode ? 'Karakterin güncellendi' : `Hoş geldin, ${p.name}!`, () => showScreen('rooms'), { sub: editMode ? '' : 'Biletin kesildi 🎟 · Hediye: 150 💰' });
}
// 3B önizleme
let PR = null;
function startPreview() {
  if (!draft) openRegister(false);
  if (!PR) {
    const cv = $('reg-cv'), r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.outputColorSpace = T.SRGBColorSpace;
    const s = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60);
    s.add(new T.HemisphereLight(0xe8fff2, 0x06140c, 1.4));
    const k = new T.DirectionalLight(0xffffff, 2.4); k.position.set(2.5, 4, 5); s.add(k);
    const rim = new T.DirectionalLight(0x39ff7f, 3); rim.position.set(-3, 3, -3); s.add(rim);
    const rim2 = new T.DirectionalLight(0x3ef2ff, 1.2); rim2.position.set(3, 1, -3); s.add(rim2);
    const plat = new T.Mesh(new T.CylinderGeometry(1.05, 1.15, .16, 64), new T.MeshStandardMaterial({ color: 0x07100b, roughness: .25, metalness: .5 })); plat.position.y = -.08; s.add(plat);
    const ring = new T.Mesh(new T.TorusGeometry(1.08, .025, 8, 96), new T.MeshBasicMaterial({ color: new T.Color(0x39ff7f).multiplyScalar(2) })); ring.rotation.x = Math.PI / 2; s.add(ring);
    const [gc, gx] = PV.canvas(256, 256), rg = gx.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(57,255,127,.55)'); rg.addColorStop(1, 'rgba(57,255,127,0)'); gx.fillStyle = rg; gx.fillRect(0, 0, 256, 256);
    const glow = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = .005; s.add(glow);
    const beam = new T.Mesh(new T.CylinderGeometry(.9, 1.1, 5, 48, 1, true), new T.MeshBasicMaterial({ color: 0x39ff7f, transparent: true, opacity: .05, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false })); beam.position.y = 2.5; s.add(beam);
    PR = { r, s, cam, cv, av: null, rot: .45, vr: 0, drag: null, on: false, last: 0, ring };
    cv.addEventListener('pointerdown', e => { PR.drag = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (PR.drag == null) return; PR.vr = (e.clientX - PR.drag) * .01; PR.rot += PR.vr; PR.drag = e.clientX; });
    cv.addEventListener('pointerup', () => { PR.drag = null; });
  }
  PR.on = true; rebuildPreview(); PR.last = performance.now(); requestAnimationFrame(prevLoop);
}
function stopPreview() { if (PR) PR.on = false; }
function rebuildPreview() { if (!PR) return; const em = PR.av && PR.av.st.emote; if (PR.av) PR.av.dispose(); PR.av = A.create(draft.look); PR.s.add(PR.av.g); if (em) PR.av.emote(em, 1.5); }
function prevLoop(now) {
  if (!PR || !PR.on) return; requestAnimationFrame(prevLoop);
  const dt = Math.min(.05, (now - PR.last) / 1000); PR.last = now;
  const w = PR.cv.clientWidth, h = PR.cv.clientHeight; if (PR.cv.width !== Math.floor(w * PR.r.getPixelRatio()) || PR.cv.height !== Math.floor(h * PR.r.getPixelRatio())) { PR.r.setSize(w, h, false); PR.cam.aspect = w / h; PR.cam.updateProjectionMatrix(); }
  const fit = PR.cam.aspect < .8 ? 8.6 : 6.6; PR.cam.position.set(0, 1.3, fit); PR.cam.lookAt(0, 1.02, 0);
  if (PR.drag == null) { PR.vr *= .92; PR.rot += PR.vr + dt * .35; }
  PR.av.g.rotation.y = PR.rot; PR.av.update(dt); PR.ring.material.color.setHSL(.39, 1, .55 + Math.sin(now / 400) * .08).multiplyScalar(1.8);
  PR.r.render(PR.s, PR.cam);
}

// =========================================================
//  ODALAR
// =========================================================
function setupRooms() {
  $('btn-edit').onclick = () => { openRegister(true); PV.transition('Kostüm odası', () => showScreen('register'), { short: true }); };
  $('btn-logout').onclick = () => UI.confirm('Profili sil?', 'Bu tarayıcıdaki karakterin, cüzdanın ve sinema kaydın silinecek.', 'Evet, sil', () => { PV.store.del('cinema_' + PV.profile.id); PV.store.del('profile'); PV.profile = null; openRegister(false); PV.transition('Yeni bilet', () => showScreen('register'), { short: true }); });
  $('f-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
  $('f-code').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
  $('f-room').addEventListener('keydown', e => { if (e.key === 'Enter') hostRoom(); });
  $('btn-host').onclick = hostRoom; $('btn-join').onclick = joinRoom;
}
function renderRooms() {
  const p = PV.profile; if (!p) return;
  $('me-ava').textContent = p.name[0].toUpperCase(); $('me-name').textContent = p.name; $('me-coins').textContent = PV.nf(p.coins); $('me-genre').textContent = p.genre;
  const c = PV.loadCinema(), s = c.stats;
  $('save-box').innerHTML = `<div><b>SV ${c.level}</b><small>Seviye</small></div><div><b>${PV.nf(c.coins)}</b><small>Kasa 💰</small></div><div><b>${s.tickets}</b><small>Bilet</small></div><div><b>${s.popcorn + s.drinks + s.snacks}</b><small>Büfe satışı</small></div>`;
  if (!$('f-room').value) $('f-room').placeholder = `${p.name}'in Sineması`;
  const rec = PV.store.get('recent', []);
  $('recent-list').innerHTML = rec.length ? rec.map(r => `<button class="chip" data-code="${esc(r.code)}">${esc(r.code)} · ${esc(r.name).slice(0, 18)}</button>`).join('') : '<span style="color:var(--dim);font-size:.85rem">Henüz yok</span>';
  $$('#recent-list [data-code]').forEach(b => b.onclick = () => { $('f-code').value = b.dataset.code; $('f-code').focus(); });
  if (UI.pendingCode) { $('f-code').value = UI.pendingCode; UI.pendingCode = null; setTimeout(() => { $('f-code').focus(); PV.toast('Davet linkiyle geldin — oda kodu hazır, "Salona Katıl"a bas!', '🎟'); }, 600); }
}
function addRecent(code, name) { const r = PV.store.get('recent', []).filter(x => x.code !== code); r.unshift({ code, name, t: Date.now() }); PV.store.set('recent', r.slice(0, 6)); }
function newRoom(name, code, c) { return { name, code, host: PV.profile.name, level: c.level, coins: c.coins, stats: c.stats, upg: c.upg, light: 'open', doors: true, curtain: false, auto: true, brk: false, laser: 0, screen: { salon: 1, kind: null, src: '', title: '', playing: false, t: 0, id: 0 }, ver: 0 }; }
async function hostRoom() {
  const btn = $('btn-host'); if (btn.disabled) return; PV.audio();
  btn.disabled = true; btn.textContent = 'Oda açılıyor… 📡';
  const name = ($('f-room').value.trim() || `${PV.profile.name}'in Sineması`).slice(0, 24);
  const res = await N.host(PV.code());
  btn.disabled = false; btn.textContent = 'Odayı Kur ve Gir 🍿';
  const room = newRoom(name, res.code || 'ÇEVRİMDIŞI', PV.loadCinema());
  if (res.offline) PV.toast(`Çevrimiçi sunucuya ulaşılamadı (${esc(res.reason)}). Oda çevrimdışı açılıyor — tek başına oynayabilirsin.`, '📡', 'err', 6);
  else addRecent(res.code, name);
  PV.applyNeonCss(room.upg.neon || 'green');
  enterGame({ host: true, room });
}
async function joinRoom() {
  const code = $('f-code').value.trim().toUpperCase(); PV.audio();
  if (code.length !== 6) { PV.sfx.error(); $('f-code').focus(); return PV.toast('Oda kodu 6 karakter olmalı', '🎟', 'err'); }
  const btn = $('btn-join'); if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Bağlanıyor… 📡';
  const res = await N.join(code);
  btn.disabled = false; btn.textContent = 'Salona Katıl →';
  if (res.error) { PV.sfx.error(); return PV.toast(esc(res.error), '😢', 'err', 6); }
  addRecent(code, res.room.name);
  PV.applyNeonCss((res.room.upg && res.room.upg.neon) || 'green');
  enterGame({ host: false, room: res.room, players: res.players });
}
function enterGame(opts) {
  PV.transition(opts.host ? 'Sinemanı açıyoruz' : opts.room.name, () => {
    if (!W.renderer) W.init($('world'));
    showScreen('game'); W.resize();
    G.start(opts);
    if (!opts.host) { (opts.players || []).forEach(p => G.addRemote(p.id, { name: p.name, look: A.fix(p.look), staff: p.staff })); G.media.apply(); N.flush(); }
    enterHud(opts);
  }, { sub: opts.host ? 'Projektör ısınıyor, mısırlar patlıyor…' : 'Salona giriliyor…' });
}
UI.exitRoom = () => {
  PV.transition('Odadan çıkılıyor', () => { G.stop(); N.leave(); UI.closeAll(); UI.toggleBig(false); showScreen('rooms'); }, { short: true });
};
UI.hostLeft = () => {
  UI.modal(`<h3><span class="ic">🎬</span>Moderatör ayrıldı</h3><p class="sub">Oda kapandı. Başka bir odaya katılabilir ya da kendi sinemanı açabilirsin.</p><button class="btn primary big" id="hl-ok" style="width:100%">Odalara dön</button>`, el => { el.querySelector('#hl-ok').onclick = () => { UI.closeAll(); UI.exitRoom(); }; }, true);
};

// =========================================================
//  OYUN HUD
// =========================================================
let promptCache = null;
function setupGame() {
  $('rc-code').onclick = copyInvite; $('b-inv').onclick = copyInvite;
  $('b-map').onclick = () => UI.openMap();
  $('b-market').onclick = () => UI.openMarket();
  $('b-big').onclick = () => UI.toggleBig();
  $('b-set').onclick = () => UI.openSettings();
  $('b-help').onclick = () => { $('help').hidden = !$('help').hidden; PV.settings.help = !$('help').hidden; PV.saveSettings(); };
  $('help-x').onclick = () => { $('help').hidden = true; PV.settings.help = false; PV.saveSettings(); };
  $('b-exit').onclick = () => UI.confirm('Odadan çıkılsın mı?', G.isHost ? 'Moderatör çıkınca oda kapanır ve herkes ayrılır. Sinema kaydın (seviye, kasa) saklanır.' : 'İstediğin zaman aynı kodla geri dönebilirsin.', 'Çık', UI.exitRoom);
  $('lvl').onclick = () => UI.openLevel();
  // sohbet
  $$('.ch-tabs [data-tab]').forEach(b => b.onclick = () => { chatTab = b.dataset.tab; $$('.ch-tabs [data-tab]').forEach(x => x.classList.toggle('on', x === b)); b.textContent = b.textContent.replace(/ •$/, ''); renderChat(); $('ci').placeholder = chatTab === 'y' ? 'Film hakkında yorum yaz… (dakikası eklenir)' : 'Salona bir şey yaz…'; });
  $('ch-min').onclick = () => { $('chat').classList.toggle('min'); $('ch-min').textContent = $('chat').classList.contains('min') ? '▴' : '▾'; };
  $('cf').onsubmit = e => { e.preventDefault(); const t = $('ci').value.trim(); if (t) sendChat(t); $('ci').value = ''; $('ci').blur(); $('world').focus(); };
  $('ci').addEventListener('keydown', e => { if (e.key === 'Escape') $('ci').blur(); });
  // büyük ekran
  $('big-x').onclick = () => UI.toggleBig(false);
  $('yt-big').onclick = () => UI.toggleBig(); $('yt-x').onclick = () => { $('ytmini').hidden = true; ytHidden = true; };
  $('big-reacts').innerHTML = REACTS.map(e => `<button class="emo" data-e="${e}">${e}</button>`).join('');
  $$('#big-reacts [data-e]').forEach(b => b.onclick = () => sendReact(b.dataset.e));
  setupCtrl(); setupTouch();
  addEventListener('resize', () => { if (W.renderer) W.resize(); });
}
// dokunmatik ekranlar için sanal joystick + etkileşim butonu
function setupTouch() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const j = document.createElement('div'); j.id = 'joy'; j.innerHTML = '<i></i>'; $('game').appendChild(j);
  const a = document.createElement('button'); a.id = 'act'; a.textContent = 'E'; $('game').appendChild(a);
  const knob = j.firstChild; let id = null, cx = 0, cy = 0;
  const set = (dx, dy) => { const k = G.keys; k.KeyW = dy < -.35; k.KeyS = dy > .35; k.KeyA = dx < -.35; k.KeyD = dx > .35; k.ShiftLeft = Math.hypot(dx, dy) > .95; };
  j.addEventListener('pointerdown', e => { id = e.pointerId; const r = j.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; j.setPointerCapture(id); });
  j.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; set(dx, dy); });
  const end = e => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; set(0, 0); };
  j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  a.onclick = () => G.interact();
}
function enterHud(opts) {
  $('rc-name').textContent = G.room.name; $('rc-code').textContent = N.online ? N.code : 'ÇEVRİMDIŞI';
  $('b-market').hidden = !G.isHost; $('help-host').hidden = !G.isHost; $('help').hidden = !PV.settings.help;
  chatLog.g = []; chatLog.y = []; renderChat();
  if (innerWidth <= 640) { $('chat').classList.add('min'); $('ch-min').textContent = '▴'; }
  UI.bar(); UI.ticketCard(); UI.holdCard(); UI.hud(); UI.screenChanged();
  if (G.isHost) {
    UI.chatSys(`🎬 "${G.room.name}" açıldı. Sen bu sinemanın moderatörüsün.`);
    setTimeout(() => PV.toast('Kontrol odası koridorun sonunda. Gişe ve büfe satışlarıyla seviye atla! ⭐', '🎛', '', 5.5), 900);
    if (N.online) setTimeout(() => PV.toast(`Oda kodun: <b>${N.code}</b> — 🔗 ile davet linkini kopyala`, '🔗', 'gold', 6), 3200);
  } else {
    UI.chatSys(`🍿 ${G.room.name} salonuna hoş geldin! Gişeden bilet al → bilet kontrolden geç → salonuna gir.`);
    setTimeout(() => PV.toast('Önce sol taraftaki gişeden bilet al 🎟', '🎟', '', 4.5), 900);
  }
}
function copyInvite() {
  if (!N.online) return PV.toast('Oda çevrimdışı açıldı; davet linki yok. Siteyi internete yükleyip tekrar oda kur.', '📡', 'err', 5);
  const link = N.inviteLink();
  const done = () => PV.toast(`Davet linki kopyalandı! Kod: <b>${N.code}</b>${location.protocol === 'file:' ? '<br><small>Not: linkin arkadaşlarında açılması için siteyi internete yüklemelisin.</small>' : ''}`, '🔗', 'gold', 5);
  (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(done).catch(() => { prompt('Davet linkini kopyala:', link); });
}
const REACTS = ['😂', '😱', '👏', '❤️', '🍿', '🔥'];
UI.bar = () => {
  let h = '';
  if (G.isHost) h += [[null, '✋', 'El', 1], ['punch', '✂️', 'Zımba', 2], ['flash', '🔦', 'Fener', 3]].map(([t, e, l, k]) => `<button class="slot ${G.me.tool === t ? 'on' : ''}" data-tool="${t || ''}" title="${l} (${k})"><span class="k">${k}</span>${e}<span class="lbl">${l}</span></button>`).join('') + '<span class="sep"></span>';
  h += [['wave', '👋', 'Z'], ['clap', '👏', 'X'], ['dance', '🕺', 'C'], ['cheer', '🙌', 'V']].map(([n, e, k]) => `<button class="emo" data-emote="${n}" title="${k}">${e}</button>`).join('');
  h += '<span class="sep"></span>' + REACTS.map(e => `<button class="emo" data-e="${e}">${e}</button>`).join('');
  $('bar').innerHTML = h;
  $$('#bar [data-tool]').forEach(b => b.onclick = () => G.setTool(b.dataset.tool || null));
  $$('#bar [data-emote]').forEach(b => b.onclick = () => G.emote(b.dataset.emote));
  $$('#bar [data-e]').forEach(b => b.onclick = () => sendReact(b.dataset.e));
};
UI.ticketCard = (punchAnim) => {
  const box = $('ticket-box'), tk = G.me.ticket;
  if (G.isHost) { box.innerHTML = `<div class="ticket punched"><small>Personel kartı</small><b>${esc(PV.profile.name)}</b><span class="tk-s">Moderatör · Kontrol odası yetkisi</span><br><span class="tk-stat">✂️ ZIMBA · 🔦 FENER</span><div class="tk-stub">👔</div></div>`; return; }
  if (!tk) { box.innerHTML = ''; return; }
  const d = W.SALONS[tk.salon];
  box.innerHTML = `<div class="ticket ${tk.punched ? 'punched' : ''}" ${punchAnim ? '' : 'style="animation:none"'}><small>PopcornVerse · ${tk.vip ? 'VIP' : 'Standart'}</small><b>${d.name} · ${d.sub}</b><span class="tk-s">${esc(G.room.screen.title || 'Seans: bu gece')}</span><br><span class="tk-stat">${tk.punched ? '✓ KESİLDİ' : 'KESİLMEDİ — bilet kontrole git'}</span><div class="tk-stub">${tk.salon}</div></div>`;
};
UI.holdCard = () => {
  const box = $('hold-box'), k = G.me.held;
  if (!k) { box.innerHTML = ''; return; }
  const it = PV.ITEMS[k]; box.innerHTML = `<div class="hold-card glass"><span>${it.icon}</span><div>${esc(it.name)}<br><small style="color:var(--mute)"><span class="kbd">Q</span> ye/iç · <span class="kbd">G</span> bırak</small></div></div>`;
};
UI.hud = () => {
  if (!G.room) return; const R = G.room;
  $('coin-n').textContent = PV.nf(G.isHost ? R.coins : PV.profile.coins); $('hud-coins').title = G.isHost ? 'Sinema kasası' : 'Cüzdanın';
  $('lvl-num').textContent = R.level;
  const pr = PV.levelProgress(R); $('lvl-fg').style.strokeDashoffset = 113 * (1 - pr);
  const req = PV.levelReq(R.level);
  $('lvl-req').innerHTML = req ? [['tickets', '🎟'], ['popcorn', '🍿'], ['drinks', '🥤']].map(([k, e]) => `<span class="${R.stats[k] >= req[k] ? 'ok' : ''}">${e} ${Math.min(R.stats[k], req[k])}/${req[k]}</span>`).join('') : '<span class="ok">⭐ Efsane sinema · MAX</span>';
  $('lvl').classList.toggle('ready', G.isHost && PV.canLevel(R));
  $('rc-on').textContent = '👥 ' + N.count();
  $('rc-net').textContent = N.online ? '● çevrimiçi' : '● çevrimdışı'; $('rc-net').style.color = N.online ? 'var(--neon)' : 'var(--gold)';
};
UI.hudTick = () => {
  if (!G.started) return; const me = G.me;
  $('zone-name').textContent = G.regName(me.region, me.x, me.z);
  if (ctrlOpen()) ctrlLive();
  if (bigOn) { const s = G.room.screen; $('big-time').textContent = s.kind && s.kind !== 'yt' ? `${PV.fmt(V.currentTime)} / ${PV.fmt(G.media.duration())}` : s.playing ? '● Oynatılıyor' : 'Duraklatıldı'; }
};
UI.prompt = html => { if (html === promptCache) return; promptCache = html; const p = $('prompt'); if (!html) { p.hidden = true; return; } p.innerHTML = html; p.hidden = false; };

// ---------- sohbet ----------
const chatLog = { g: [], y: [] }; let chatTab = 'g';
function msgHTML(m) {
  if (m.sys) return `<div class="msg sys">${esc(m.m)}</div>`;
  if (m.ann) return `<div class="msg ann">📢 ${esc(m.m)}</div>`;
  const st = m.id === 'host' || (m.id === 'me' && G.isHost);
  return `<div class="msg">${m.ft != null ? `<span class="ft">${PV.fmt(m.ft)}</span>` : ''}<b class="${st ? 'st' : ''}">${st ? '👔 ' : ''}${esc(m.n || '?')}:</b> ${esc(m.m)}</div>`;
}
function renderChat() { $('msgs').innerHTML = chatLog[chatTab].map(msgHTML).join('') || `<div class="msg sys">${chatTab === 'y' ? 'Film hakkında ilk yorumu sen yaz! Yorumlara filmin o anki dakikası eklenir.' : 'Henüz mesaj yok.'}</div>`; $('msgs').scrollTop = 1e6; }
UI.addChat = m => {
  const tab = m.tab === 'y' ? 'y' : 'g'; chatLog[tab].push(m); if (chatLog[tab].length > 150) chatLog[tab].shift();
  if (tab === chatTab) { const box = $('msgs'); if (chatLog[tab].length === 1) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', msgHTML(m)); box.scrollTop = 1e6; }
  else { const b = $$('.ch-tabs [data-tab]').find(x => x.dataset.tab === tab); if (b && !/•$/.test(b.textContent)) b.textContent += ' •'; }
  if (!m.sys && !m.ann) {
    const av = m.id === 'me' ? G.me.av : (G.remotes.get(m.id) || {}).av;
    if (av) av.say(tab === 'y' ? '🎬 ' + m.m : m.m);
    if (m.id !== 'me') PV.sfx.msg();
  }
};
UI.chatSys = t => UI.addChat({ sys: true, m: t, tab: 'g' });
function sendChat(t) {
  const s = G.room.screen, o = { t: 'chat', m: t.slice(0, 160), tab: chatTab, ft: chatTab === 'y' && s.kind ? Math.floor(G.media.time()) : null };
  UI.addChat(Object.assign({}, o, { id: 'me', n: PV.profile.name })); N.send(o);
}
UI.focusChat = () => { $('chat').classList.remove('min'); $('ci').focus(); };
function sendReact(e) { UI.react({ id: 'me', e }); N.send({ t: 'react', e }); }
UI.react = m => {
  const av = m.id === 'me' ? G.me.av : (G.remotes.get(m.id) || {}).av;
  if (av) av.say(m.e, 2200, true);
  const r = m.id === 'me' ? G.me : G.remotes.get(m.id);
  if (!r || r.region === G.me.region || bigOn) PV.floatEmoji(m.e, bigOn ? 20 + Math.random() * 60 : null);
};

// ---------- duyuru, seviye kutlaması ----------
UI.announce = text => {
  const a = $('announce'); a.innerHTML = `<div><small>📢 SALON ANONSU</small>${esc(text)}</div>`; PV.sfx.chime();
  UI.addChat({ ann: true, m: text, tab: 'g' }); clearTimeout(UI._annT); UI._annT = setTimeout(() => a.innerHTML = '', 6000);
};
UI.levelUpFx = n => {
  const box = $('levelup'); box.hidden = false; $('lu-n').textContent = n; $('lu-t').textContent = (PV.LEVELS[n] ? PV.LEVELS[n].perk.slice(0, 2).join(' · ') : '') + ' ✨';
  PV.sfx.level(); const cv = $('lu-cv'), x = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const P = []; for (let i = 0; i < 220; i++) P.push({ x: Math.random() * cv.width, y: -Math.random() * cv.height * .6, vx: (Math.random() - .5) * 120, vy: 140 + Math.random() * 260, r: Math.random() * 6, vr: (Math.random() - .5) * 10, c: ['#39ff7f', '#c4ff3d', '#ffd166', '#ff3d9a', '#3ef2ff', '#fff1c4'][i % 6], w: 6 + Math.random() * 8 });
  let t0 = performance.now(), last = t0;
  const f = now => { const dt = (now - last) / 1000; last = now; x.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); x.restore(); }); if (now - t0 < 3600) requestAnimationFrame(f); else box.hidden = true; };
  requestAnimationFrame(f);
};
UI.needClick = () => { if (UI._nc) return; UI._nc = true; PV.toast('Filmin sesi için ekrana bir kez tıkla 🔊', '🔊', 'gold', 5); addEventListener('pointerdown', () => { UI._nc = false; V.play().catch(() => {}); G.media.apply(); }, { once: true }); };

// =========================================================
//  MODALLAR
// =========================================================
UI.modal = (html, init, sticky) => {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal glass">${sticky ? '' : '<button class="close" aria-label="Kapat">✕</button>'}${html}</div>`;
  $('modal-root').appendChild(bg);
  const close = () => { bg.remove(); };
  if (!sticky) { bg.querySelector('.close').onclick = close; bg.addEventListener('pointerdown', e => { if (e.target === bg) close(); }); }
  bg.close = close; if (init) init(bg.querySelector('.modal'), close); PV.sfx.blip();
  G.keys = {};
  return bg;
};
UI.blocking = () => $('modal-root').children.length > 0;
UI.closeAll = () => { $('modal-root').innerHTML = ''; ctrlHide(); };
UI.escape = () => { const m = $('modal-root').lastElementChild; if (m && m.close) return m.close(); if (bigOn) return UI.toggleBig(false); if (ctrlOpen()) return ctrlHide(); document.activeElement && document.activeElement.blur(); };
UI.confirm = (title, text, yes, fn) => UI.modal(`<h3>${esc(title)}</h3><p class="sub">${esc(text)}</p><div class="row"><button class="btn" data-x>Vazgeç</button><button class="btn primary" data-y>${esc(yes)}</button></div>`, (el, close) => { el.querySelector('[data-x]').onclick = close; el.querySelector('[data-y]').onclick = () => { close(); fn(); }; });
const isOpen = id => !!$('modal-root').querySelector(`[data-m="${id}"]`);

// ---------- büfe / otomat ----------
UI.openShop = kind => {
  const S = PV.SHOPS[kind];
  UI.modal(`<div data-m="shop"></div><h3><span class="ic">${S.icon}</span>${S.title}</h3><p class="sub">${S.sub}</p>
    <div class="wallet">${G.isHost ? '👔 Personelsin — ürünler sana ikram, satışa sayılmaz.' : `Cüzdanın: <span class="coins">💰 ${PV.nf(PV.profile.coins)}</span><small style="color:var(--mute);margin-left:auto">Her alışveriş sinemanın seviyesine katkı sağlar</small>`}</div>
    <div class="shop-grid">${S.items.map(k => { const it = PV.ITEMS[k]; return `<button class="item" data-k="${k}"><span class="cat">${{ popcorn: 'mısır', drinks: 'içecek', snacks: 'atıştırmalık' }[it.cat]}</span><span class="em">${it.icon}</span><b>${it.name}</b><div class="desc">${it.d || ''}</div><span class="pr">${G.isHost ? 'İKRAM' : it.price + ' 💰'}</span></button>`; }).join('')}</div>`,
  (el, close) => { el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (G.buyItem(b.dataset.k, kind)) close(); }); });
};
// ---------- bilet ----------
UI.openTicket = kind => {
  const R = G.room; let sel = R.screen.kind && W.salonUnlocked(R, R.screen.salon) ? R.screen.salon : 1;
  const render = el => {
    const vip = sel === 6, it = PV.ITEMS[vip ? 'ticketV' : 'ticket'];
    el.querySelector('.salon-pick').innerHTML = [1, 2, 3, 4, 5, 6].map(i => { const d = W.SALONS[i], un = W.salonUnlocked(R, i), now = R.screen.kind && R.screen.salon === i; return `<button data-s="${i}" class="${sel === i ? 'on' : ''}" ${un ? '' : 'disabled'}><b>${d.name}</b><small>${d.sub}${un ? '' : ' · 🔒'}</small>${now ? `<br><span class="now">● ${R.screen.playing ? 'ŞİMDİ GÖSTERİMDE' : 'FİLM HAZIR'}</span>` : ''}</button>`; }).join('');
    el.querySelector('.salon-pick').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { sel = +b.dataset.s; PV.sfx.click(); render(el); });
    el.querySelector('#tk-buy').textContent = G.isHost ? 'Personel biletini al 👔' : `${vip ? 'VIP ' : ''}Bileti Al · ${it.price} 💰`;
    el.querySelector('#tk-info').innerHTML = `<div class="ticket" style="animation:none;width:100%"><small>PopcornVerse · ${vip ? 'VIP · yatarak izle' : 'Standart'}</small><b>${W.SALONS[sel].name} · ${W.SALONS[sel].sub}</b><span class="tk-s">${R.screen.kind && R.screen.salon === sel ? esc(R.screen.title) : 'Bu gece · serbest koltuk'}</span><div class="tk-stub">${sel}</div></div>`;
  };
  UI.modal(`<div data-m="ticket"></div><h3><span class="ic">🎟</span>${kind === 'kiosk' ? 'Bilet Otomatı' : 'Bilet Gişesi'}</h3><p class="sub">${kind === 'kiosk' ? 'Dokun, seç, yazdır. Sıra beklemeden!' : 'Ayşe sana yardımcı oluyor 😊 Salonunu seç.'}</p>
    <div class="salon-pick"></div><div class="tk-preview" id="tk-info"></div>${G.isHost ? '' : `<div class="wallet" style="margin-top:14px">Cüzdanın: <span class="coins">💰 ${PV.nf(PV.profile.coins)}</span></div>`}
    <button class="btn primary big" id="tk-buy" style="width:100%;margin-top:14px"></button>`,
  (el, close) => { render(el); el.querySelector('#tk-buy').onclick = () => { if (G.buyTicket(sel, sel === 6)) close(); }; });
};
// ---------- seviye ----------
function levelHTML(R) {
  const lv = R.level, req = PV.levelReq(lv), s = R.stats, nx = PV.LEVELS[lv + 1];
  const rows = req ? [['tickets', '🎟', 'Bilet satışı'], ['popcorn', '🍿', 'Patlamış mısır'], ['drinks', '🥤', 'İçecek']].map(([k, e, l]) => `<div class="req-row"><span class="em">${e}</span><div><div style="font-size:.82rem;margin-bottom:5px">${l}</div><div class="prog"><i style="width:${Math.min(100, s[k] / req[k] * 100)}%"></i></div></div><span class="n">${Math.min(s[k], req[k])}/${req[k]}</span></div>`).join('') : '<p class="sub">Sinemanın en yüksek seviyesindesin! 🏆</p>';
  const cap = 20 + (lv - 1) * 5 + (R.upg.seats || 0) * 5;
  return `<div class="lv-head"><div class="lv-big">${lv}<small>SEVİYE</small></div><div><h3 style="margin:0">${esc(R.name)}</h3><p class="sub" style="margin:6px 0 0">Salon 1 kapasitesi: <b style="color:var(--neon)">${cap} koltuk</b> · Kasa: <b style="color:var(--gold)">${PV.nf(R.coins)} 💰</b></p></div></div>
    <div class="stat-strip"><div><b>${s.tickets}</b><small>BİLET</small></div><div><b>${s.popcorn}</b><small>MISIR</small></div><div><b>${s.drinks}</b><small>İÇECEK</small></div><div><b>${s.snacks}</b><small>ATIŞTIRMALIK</small></div></div>
    ${req ? `<h6 style="font:800 .72rem var(--fd);letter-spacing:.16em;color:var(--mute);margin-bottom:12px">SEVİYE ${lv + 1} HEDEFLERİ</h6>` : ''}<div class="req">${rows}</div>
    ${nx ? `<h6 style="font:800 .72rem var(--fd);letter-spacing:.16em;color:var(--mute)">SEVİYE ${lv + 1} ÖDÜLLERİ</h6><div class="perks">${nx.perk.map(p => `<div>✨ ${esc(p)}</div>`).join('')}</div>` : ''}
    ${G.isHost && req ? `<button class="btn primary big" id="lv-up" style="width:100%" ${PV.canLevel(R) ? '' : 'disabled'}>${PV.canLevel(R) ? `⭐ Seviye ${lv + 1}'e yükselt!` : 'Hedefleri tamamla — müşterilere satış yap'}</button>` : ''}
    ${!G.isHost ? '<p class="sub" style="margin-top:8px">Gişeden ve büfeden yaptığın her alışveriş bu sinemanın büyümesine yardım eder 💚</p>' : ''}`;
}
UI.openLevel = () => UI.modal(`<div data-m="level"></div><div id="lv-body">${levelHTML(G.room)}</div>`, (el, close) => bindLevel(el, close));
function bindLevel(el, close) { const b = el.querySelector('#lv-up'); if (b) b.onclick = () => { if (G.levelUp()) close && close(); }; }
// ---------- market ----------
UI.openMarket = () => {
  if (!G.isHost) return PV.toast('Market sadece moderatöre açık', '🛒');
  UI.modal(`<div data-m="market"></div><div id="mk-body"></div>`, el => renderMarket(el));
};
function renderMarket(el) {
  const R = G.room, body = el.querySelector('#mk-body');
  body.innerHTML = `<h3><span class="ic">🛒</span>Sinema Marketi</h3><p class="sub">Kasadaki parayla sinemanı büyüt: koltuk ekle, VIP salonu aç, dekorla.</p>
    <div class="wallet">Kasa: <span class="coins">💰 ${PV.nf(R.coins)}</span><small style="margin-left:auto;color:var(--mute)">Seviye ${R.level}</small></div>
    <div class="shop-grid mk-grid">${PV.MARKET.map(m => {
      const lock = R.level < m.req, cnt = R.upg[m.id], owned = m.max ? cnt >= m.max : m.multi ? false : !!cnt;
      const extra = m.multi ? `<div style="display:flex;gap:6px;justify-content:center;margin:6px 0 8px">${m.multi.map(c => `<span data-neon="${c}" style="width:22px;height:22px;border-radius:50%;background:${PV.NEONS[c]};box-shadow:0 0 10px ${PV.NEONS[c]};cursor:pointer;outline:${R.upg.neon === c ? '2px solid #fff' : 'none'};outline-offset:2px"></span>`).join('')}</div>` : '';
      const pr = lock ? `🔒 Seviye ${m.req}` : owned ? '✓ Sahipsin' : m.multi && R.upg.neonOwned ? 'Renk seç (ücretsiz)' : `${m.price} 💰${m.max ? ` · ${cnt || 0}/${m.max}` : ''}`;
      return `<button class="item ${lock ? 'locked' : ''} ${owned ? 'owned' : ''}" data-mk="${m.id}"><span class="em">${m.icon}</span><b>${m.name}</b><div class="desc">${m.d}</div>${extra}<span class="pr">${pr}</span></button>`; }).join('')}</div>`;
  body.querySelectorAll('[data-mk]').forEach(b => b.onclick = e => { const id = b.dataset.mk; if (id === 'neon') { const c = e.target.dataset && e.target.dataset.neon; if (!c) return PV.toast('Bir renk seç ↑', '🎨'); G.buyUpgrade('neon', c); } else G.buyUpgrade(id); renderMarket(el); });
}
// ---------- harita ----------
UI.openMap = () => {
  const R = G.room, P = [
    ['🏛️', 'Lobi', 'Giriş ve dev mısır heykeli', () => G.go('lobby', 0, 29, Math.PI, 'Lobi')],
    ['🎟', 'Bilet Gişesi', 'Ayşe ve vizyondaki filmler', () => G.go('lobby', -12.5, 19.5, -Math.PI / 2, 'Bilet Gişesi')],
    ['🤖', 'Bilet Otomatı', 'Sırasız bilet', () => G.go('lobby', -17, 27.5, -Math.PI / 2, 'Bilet Otomatı')],
    ['🍿', 'Büfe', 'Mısır, nachos, içecek', () => G.go('lobby', 12.5, 19.5, Math.PI / 2, 'Büfe')],
    ['🥤', 'Otomatlar', 'Atıştırmalık & içecek', () => G.go('lobby', 18, 27.7, Math.PI / 2, 'Otomatlar')],
    ['✂️', 'Bilet Kontrol', 'Salonlara giriş noktası', () => G.go('lobby', 3.6, 6, Math.PI, 'Bilet Kontrol')],
    ['🛋️', 'Bekleme Salonu', 'Uzun koridor, fragmanlar', () => G.go('lobby', 3.4, -6, Math.PI, 'Bekleme Salonu')],
  ];
  for (let i = 1; i <= 6; i++) { const d = W.SALONS[i], cd = W.cdoors[i], un = W.salonUnlocked(R, i); P.push([un ? '🎬' : '🔒', `${d.name} kapısı`, d.sub + (un ? '' : ' · kilitli'), () => G.go('lobby', cd.x, cd.z, cd.sd < 0 ? -Math.PI / 2 : Math.PI / 2, `${d.name} kapısı`)]); }
  if (G.isHost) P.push(['🎛', 'Kontrol Odası', 'Projektör, ışıklar, market', () => G.go('control', W.ctrlSpawn.x, W.ctrlSpawn.z, W.ctrlSpawn.ry, 'Kontrol Odası')]);
  UI.modal(`<h3><span class="ic">🗺️</span>Harita</h3><p class="sub">Bir yere dokun, mısır patlasın, oradasın.</p><div class="shop-grid">${P.map((p, i) => `<button class="item" data-p="${i}"><span class="em" style="font-size:2rem">${p[0]}</span><b>${p[1]}</b><div class="desc">${p[2]}</div></button>`).join('')}</div>`,
    (el, close) => el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { close(); P[+b.dataset.p][3](); }));
};
// ---------- ayarlar ----------
UI.openSettings = () => {
  const S = PV.settings;
  UI.modal(`<h3><span class="ic">⚙️</span>Ayarlar</h3><p class="sub">Tercihlerin bu tarayıcıda saklanır.</p>
    <div class="set-row"><div>Ses efektleri<small>Mısır patlaması, kasa, kapılar…</small></div><button class="switch ${S.sound ? 'on' : ''}" id="s-snd"></button></div>
    <div class="set-row"><div>Efekt sesi</div><input type="range" id="s-vol" min="0" max="1" step=".05" value="${S.vol}" style="max-width:200px"></div>
    <div class="set-row"><div>Film sesi</div><input type="range" id="s-fvol" min="0" max="1" step=".05" value="${S.filmVol}" style="max-width:200px"></div>
    <div class="set-row"><div>Grafik kalitesi<small>Düşük: parlama efekti kapalı, daha akıcı</small></div><div class="seg" id="s-gfx">${[['low', 'Düşük'], ['mid', 'Dengeli'], ['high', 'Yüksek']].map(([k, l]) => `<button data-g="${k}" class="${S.gfx === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="set-row" style="border:0"><div>Kontrol ipuçları</div><button class="switch ${S.help ? 'on' : ''}" id="s-help"></button></div>`,
  el => {
    el.querySelector('#s-snd').onclick = e => { S.sound = !S.sound; e.target.classList.toggle('on', S.sound); PV.saveSettings(); PV.audio(); PV.sfx.blip(); };
    el.querySelector('#s-vol').oninput = e => { S.vol = +e.target.value; PV.saveSettings(); PV.audio(); };
    el.querySelector('#s-fvol').oninput = e => { S.filmVol = +e.target.value; PV.saveSettings(); G.media.volumeByZone(); };
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { S.gfx = b.dataset.g; PV.saveSettings(); W.setQuality(S.gfx); el.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === b)); });
    el.querySelector('#s-help').onclick = e => { S.help = !S.help; e.target.classList.toggle('on', S.help); $('help').hidden = !S.help; PV.saveSettings(); };
  });
};

// =========================================================
//  BÜYÜK EKRAN (SİNEMA MODU)
// =========================================================
let bigOn = false, ytHidden = false;
UI.bigOn = () => bigOn;
UI.toggleBig = force => {
  bigOn = force === undefined ? !bigOn : !!force;
  const s = G.room ? G.room.screen : {}, yt = s.kind === 'yt';
  $('big').classList.toggle('on', bigOn && !yt);
  $('ytmini').classList.toggle('full', bigOn && yt);
  if (bigOn && yt) { $('ytmini').hidden = false; ytHidden = false; }
  if (bigOn) PV.sfx.whoosh();
  UI.screenChanged(); if (G.started) G.media.volumeByZone();
};
UI.ytVisible = on => { if (bigOn && G.room.screen.kind === 'yt') { $('ytmini').hidden = false; return; } $('ytmini').hidden = !on || ytHidden; };
UI.screenChanged = () => {
  if (!G.room) return; const s = G.room.screen, has = !!s.kind && s.kind !== 'yt';
  $('big-nosrc').hidden = has; V.style.visibility = has ? 'visible' : 'hidden';
  $('big-title').textContent = s.title || 'PopcornVerse';
  if (s.kind !== 'yt') $('ytmini').classList.remove('full');
  if (ctrlOpen()) renderCtrl();
};

// =========================================================
//  KONTROL ODASI KONSOLU
// =========================================================
const ctrlOpen = () => !$('ctrl').hidden;
UI.openCtrl = () => { if (!G.isHost) return; if (G.me.region !== 'control') return PV.toast('Konsol kontrol odasında 🎛', '🎛'); $('ctrl').hidden = false; document.body.classList.add('ctrl-open'); renderCtrl(); PV.sfx.blip(); };
const ctrlHide = () => { $('ctrl').hidden = true; document.body.classList.remove('ctrl-open'); };
function setupCtrl() {
  $('c-close').onclick = () => ctrlHide();
  $$('#c-tabs [data-pane]').forEach(b => b.onclick = () => { $$('#c-tabs [data-pane]').forEach(x => x.classList.toggle('on', x === b)); $$('.c-pane').forEach(p => p.classList.toggle('on', p.dataset.pane === b.dataset.pane)); PV.sfx.click(); renderCtrl(); });
  const file = $('c-file'), drop = $('c-drop');
  file.onchange = () => { if (file.files[0]) G.media.loadFile(file.files[0]); file.value = ''; };
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) G.media.loadFile(f); });
  $('c-urlgo').onclick = () => { const u = $('c-url').value.trim(); if (!u) return PV.toast('Bir link yapıştır', '🔗'); G.media.loadUrl(u); $('c-url').value = ''; };
  $('c-url').addEventListener('keydown', e => { if (e.key === 'Enter') $('c-urlgo').click(); });
  $('c-title').addEventListener('change', e => { if (G.room.screen.kind) { G.room.screen.title = e.target.value.trim().slice(0, 40); G.pushRoom(true); } });
  $('c-pp').onclick = () => G.room.screen.playing ? G.pause() : G.play();
  $('c-stop').onclick = () => G.stopFilm();
  $('c-rew').onclick = () => G.seek(G.media.time() - 10); $('c-fwd').onclick = () => G.seek(G.media.time() + 10);
  $('c-seek').addEventListener('input', e => { seeking = true; const d = G.media.duration(); if (d) $('c-t0').textContent = PV.fmt(e.target.value / 1000 * d); });
  $('c-seek').addEventListener('change', e => { seeking = false; const d = G.media.duration(); if (d) G.seek(e.target.value / 1000 * d); });
  $('tg-auto').onclick = () => { G.room.auto = !G.room.auto; G.pushRoom(true); PV.sfx.click(); };
  $$('#c-lights [data-l]').forEach(b => b.onclick = () => G.setLight(b.dataset.l));
  $('tg-doors').onclick = () => G.setDoors(!G.room.doors);
  $('tg-curtain').onclick = () => G.setCurtain(!G.room.curtain);
  $('c-laser').onclick = () => G.laser(); $('c-break').onclick = () => G.toggleBreak();
  $('c-vu').innerHTML = '<i></i>'.repeat(18);
  const pre = ['Filmimiz birazdan başlıyor, lütfen yerlerinize geçin 🎬', 'Büfemizde taze patlamış mısır var! 🍿', 'Lütfen telefonlarınızı sessize alın 📵', 'Ara verdik, 10 dakika sonra devam 🥤', 'Bu gecenin VIP salonu açıldı 👑'];
  $('c-presets').innerHTML = pre.map((p, i) => `<button class="chip" data-p="${i}">${esc(p.slice(0, 26))}…</button>`).join('');
  $$('#c-presets [data-p]').forEach(b => b.onclick = () => { $('c-ann').value = pre[+b.dataset.p]; });
  $('c-annsend').onclick = () => { const t = $('c-ann').value.trim(); if (!t) return PV.toast('Anons metni yaz', '📢'); G.announce(t); $('c-ann').value = ''; };
}
let seeking = false;
function renderCtrl() {
  if (!ctrlOpen() || !G.room) return; const R = G.room, s = R.screen;
  $('c-rec').classList.toggle('on', !!s.playing);
  $('c-status').textContent = s.playing ? `GÖSTERİMDE · ${W.SALONS[s.salon].name.toUpperCase()}` : s.kind ? 'FİLM YÜKLÜ · HAZIR' : 'PROJEKTÖR HAZIR';
  $('c-live').hidden = !s.playing; $('c-eq').hidden = !s.playing;
  $('c-now').querySelector('small').textContent = s.kind ? (s.playing ? '● ŞİMDİ OYNATILIYOR' : 'DURAKLATILDI') : 'PERDE KAPALI';
  $('c-now').querySelector('b').textContent = s.kind ? (s.title || 'Film') : 'Bir film seç';
  $('c-src').textContent = s.kind === 'file' ? '📁 DOSYA · CANLI YAYIN' : s.kind === 'url' ? '🔗 LİNK' : s.kind === 'yt' ? '▶ YOUTUBE' : '';
  $('c-pp').textContent = s.playing ? '⏸' : '▶';
  $('c-salons').innerHTML = [1, 2, 3, 4, 5, 6].map(i => { const d = W.SALONS[i], un = W.salonUnlocked(R, i); return `<button data-s="${i}" class="${s.salon === i ? 'on' : ''}" ${un ? '' : 'disabled'}><b>${d.name}</b><small>${d.sub}${un ? '' : ' · 🔒'}</small></button>`; }).join('');
  $$('#c-salons [data-s]').forEach(b => b.onclick = () => { if (s.playing) return PV.toast('Salon değiştirmek için önce gösterimi durdur', '■'); G.setSalon(+b.dataset.s); });
  $('tg-auto').classList.toggle('on', !!R.auto);
  $$('#c-lights [data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === R.light));
  $('tg-doors').classList.toggle('on', !!R.doors); $('c-door-s').textContent = R.doors ? 'Açık — seyirciler girebilir' : 'Kapalı — gösterim modu';
  const cur = !!(s.kind || R.curtain); $('tg-curtain').classList.toggle('on', cur); $('c-cur-s').textContent = cur ? 'Açık' : 'Kapalı';
  $('c-laser-lock').textContent = R.upg.lasers ? 'HAZIR' : 'MARKET';
  const inS = G.npcs.filter(n => n.region === 's' + s.salon).length + [...G.remotes.values()].filter(r => r.region === 's' + s.salon).length;
  $('c-stat').innerHTML = [['Projektör', s.playing ? 'g' : s.kind ? 'y' : '', s.playing ? 'Çalışıyor' : s.kind ? 'Hazır' : 'Beklemede'], ['Kapılar', R.doors ? 'g' : 'r', R.doors ? 'Açık' : 'Kapalı'], ['Işıklar', R.light === 'open' ? 'y' : R.light === 'dim' ? 'y' : 'g', { open: 'Açık', dim: 'Loş', off: 'Karanlık' }[R.light]], ['Seyirci', inS ? 'g' : '', `${inS} kişi · ${W.SALONS[s.salon].name}`], ['Yayın', G.media.stream ? 'g' : '', G.media.stream ? `${N.conns.size} misafire` : 'Yok'], ['Kapasite', 'g', `${W.salons[1].capacity} koltuk (S1)`]].map(([l, c, v]) => `<div class="st"><span class="led ${c}"></span>${l}: <b style="margin-left:auto">${esc(v)}</b></div>`).join('');
  if ($$('.c-pane').find(p => p.dataset.pane === 'level' && p.classList.contains('on'))) { $('c-level').innerHTML = levelHTML(R); bindLevel($('c-level')); }
  ctrlLive();
}
function ctrlLive() {
  const s = G.room.screen, d = G.media.duration(), t = G.media.time();
  $('c-t1').textContent = PV.fmt(d); if (!seeking) { $('c-t0').textContent = PV.fmt(t); $('c-seek').value = d ? t / d * 1000 : 0; }
  $$('#c-vu i').forEach((b, i) => b.style.height = (s.playing ? 12 + Math.random() * 85 * (1 - Math.abs(i - 9) / 14) : 6) + '%');
}
UI.refreshPanels = () => {
  if (ctrlOpen()) renderCtrl();
  const lv = $('modal-root').querySelector('[data-m="level"]'); if (lv) { const m = lv.closest('.modal'); m.querySelector('#lv-body').innerHTML = levelHTML(G.room); bindLevel(m, () => m.parentElement.close()); }
  const mk = $('modal-root').querySelector('[data-m="market"]'); if (mk) renderMarket(mk.closest('.modal'));
};
PV.on('sale', ({ key, price, src, who }) => { if (who && G.remotes.get(who)) PV.toast(`${esc(G.remotes.get(who).name)} ${PV.ITEMS[key].icon} ${PV.ITEMS[key].name} aldı · kasa <b>+${price}</b>`, '💰', 'gold', 2.6); });
})();
