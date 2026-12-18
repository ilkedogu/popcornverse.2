/* =========================================================
   net.js — Online odalar (PeerJS / WebRTC)
   Moderatör = oda sahibi (yıldız topoloji). Misafirler moderatöre bağlanır,
   moderatör mesajları herkese dağıtır. Yüklenen mp4 dosyası canlı olarak
   misafirlere video akışı halinde gönderilir.
   ========================================================= */
(() => {
'use strict';
const PV = window.PV;
const PREFIX = 'popcornverse-v2-';
const N = PV.Net = { peer: null, conns: new Map(), calls: new Map(), conn: null, online: false, isHost: false, code: null, myId: null, buf: [] };
// Test/özel sunucu için: ?peer=host:port (yoksa ücretsiz PeerJS bulut sunucusu kullanılır)
const PQ = new URLSearchParams(location.search).get('peer');
const POPTS = PQ ? { host: PQ.split(':')[0], port: +(PQ.split(':')[1] || 443), path: '/pv', secure: location.protocol === 'https:', debug: 0 } : { debug: 0 };
const clean = (s, n = 16) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').slice(0, n);
const G = () => PV.G;

// ---------------- MODERATÖR ----------------
N.host = code => new Promise(resolve => {
  N.reset(); N.isHost = true;
  if (!window.Peer) return resolve({ offline: true, reason: 'PeerJS yüklenemedi' });
  let done = false; const fin = r => { if (!done) { done = true; resolve(r); } };
  const tryCode = (c, attempt) => {
    let p; try { p = new Peer(PREFIX + c.toLowerCase(), POPTS); } catch (e) { return fin({ offline: true, reason: e.message }); }
    p.on('open', id => { if (done) { p.destroy(); return; } N.peer = p; N.code = c; N.myId = id; N.online = true; fin({ code: c }); });
    p.on('error', e => {
      if (e.type === 'unavailable-id' && attempt < 5 && !N.online) { p.destroy(); tryCode(PV.code(), attempt + 1); return; }
      if (!N.online) { p.destroy(); fin({ offline: true, reason: e.type }); return; }
      console.warn('[net]', e.type); if (e.type === 'network' || e.type === 'server-error') PV.toast('Sunucu bağlantısı koptu, yeniden deneniyor…', '📡', 'err');
    });
    p.on('connection', c => hostConn(c));
    p.on('disconnected', () => { if (N.online && N.peer === p) setTimeout(() => { try { p.reconnect(); } catch (e) {} }, 1500); });
  };
  tryCode(code, 0);
  setTimeout(() => fin({ offline: true, reason: 'zaman aşımı' }), 9000);
});
function hostConn(c) {
  c.on('open', () => { N.conns.set(c.peer, c); });
  c.on('data', m => { try { onHost(c, m); } catch (e) { console.error(e); } });
  const drop = () => {
    if (!N.conns.has(c.peer)) return; N.conns.delete(c.peer);
    const r = G().remotes.get(c.peer); if (r) PV.UI.chatSys(`👋 ${r.name} salondan ayrıldı`);
    G().removeRemote(c.peer); bc({ t: 'leave', id: c.peer });
    const call = N.calls.get(c.peer); if (call) { try { call.close(); } catch (e) {} N.calls.delete(c.peer); }
    PV.UI.hud();
  };
  c.on('close', drop); c.on('error', drop);
}
function bc(m, except) { N.conns.forEach((c, id) => { if (id !== except && c.open) { try { c.send(m); } catch (e) {} } }); }
function onHost(c, m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  const id = c.peer, g = G();
  if (!g.started) return;
  switch (m.t) {
    case 'hello': {
      const info = { name: clean(m.name) || 'Misafir', look: PV.Avatar.fix(m.look), staff: false };
      const players = [{ id: 'host', name: PV.profile.name, look: PV.profile.look, staff: true }];
      g.remotes.forEach(r => players.push({ id: r.id, name: r.name, look: r.look, staff: r.staff }));
      c.send({ t: 'welcome', id, room: g.room, players });
      g.addRemote(id, info); bc({ t: 'join', id, name: info.name, look: info.look }, id);
      PV.UI.chatSys(`🎟 ${info.name} sinemaya geldi!`); PV.sfx.msg(); PV.UI.hud();
      if (g.media.stream) callPeer(id, g.media.stream);
      break; }
    case 'p': { if (!g.remotes.has(id)) return; m.id = id; g.remoteState(id, m); bc(m, id); break; }
    case 'chat': { const r = g.remotes.get(id); if (!r) return; const o = { t: 'chat', id, n: r.name, m: clean(m.m, 160), tab: m.tab === 'y' ? 'y' : 'g', ft: typeof m.ft === 'number' ? m.ft : null }; PV.UI.addChat(o); bc(o, id); break; }
    case 'react': { const o = { t: 'react', id, e: clean(m.e, 4) }; PV.UI.react(o); bc(o, id); break; }
    case 'emote': { const r = g.remotes.get(id); if (r) r.av.emote(clean(m.e, 8)); bc({ t: 'emote', id, e: clean(m.e, 8) }, id); break; }
    case 'eat': { const r = g.remotes.get(id); if (r) r.av.eat(); bc({ t: 'eat', id }, id); break; }
    case 'buy': { if (PV.ITEMS[m.key]) { g.sell(m.key, clean(m.src, 8), id); const r = g.remotes.get(id); PV.emit('guestBuy', r && r.name, m.key); } break; }
  }
}
function callPeer(id, stream) {
  if (!N.peer || !stream) return;
  const old = N.calls.get(id); if (old) { try { old.close(); } catch (e) {} }
  try { const call = N.peer.call(id, stream); N.calls.set(id, call); } catch (e) { console.warn(e); }
}
N.streamToAll = stream => { N.conns.forEach((c, id) => callPeer(id, stream)); };

// ---------------- MİSAFİR ----------------
N.join = code => new Promise(resolve => {
  N.reset(); N.isHost = false;
  if (!window.Peer) return resolve({ error: 'Bağlantı kütüphanesi yüklenemedi (internetini kontrol et).' });
  let done = false; const fin = r => { if (!done) { done = true; resolve(r); } };
  let p; try { p = new Peer(POPTS); } catch (e) { return fin({ error: e.message }); }
  N.peer = p;
  p.on('open', myId => {
    N.myId = myId;
    const c = p.connect(PREFIX + code.toLowerCase(), { reliable: true }); N.conn = c;
    c.on('open', () => c.send({ t: 'hello', name: PV.profile.name, look: PV.profile.look }));
    c.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'welcome') { N.online = true; N.code = code; fin({ room: m.room, players: m.players || [], myId: m.id }); return; }
      if (!G().started) { N.buf.push(m); return; }
      try { onGuest(m); } catch (e) { console.error(e); }
    });
    c.on('close', () => { if (!done) fin({ error: 'Oda kapandı.' }); else if (N.online) { N.online = false; PV.UI.hostLeft(); } });
    c.on('error', () => {});
  });
  p.on('call', call => { call.answer(); call.on('stream', s => G().media.gotStream(s)); });
  p.on('error', e => { if (!done) fin({ error: e.type === 'peer-unavailable' ? 'Bu kodla açık bir oda bulunamadı. Kodu kontrol et ya da moderatörün odada olduğundan emin ol.' : 'Bağlantı hatası: ' + e.type }); else console.warn('[net]', e.type); });
  setTimeout(() => fin({ error: 'Bağlantı zaman aşımına uğradı. Moderatörün odası açık mı?' }), 14000);
});
N.flush = () => { const b = N.buf; N.buf = []; b.forEach(m => { try { onGuest(m); } catch (e) { console.error(e); } }); };
function onGuest(m) {
  const g = G();
  switch (m.t) {
    case 'join': g.addRemote(m.id, { name: clean(m.name), look: PV.Avatar.fix(m.look), staff: false }); PV.UI.chatSys(`🎟 ${clean(m.name)} sinemaya geldi!`); PV.UI.hud(); break;
    case 'leave': { const r = g.remotes.get(m.id); if (r) PV.UI.chatSys(`👋 ${r.name} salondan ayrıldı`); g.removeRemote(m.id); PV.UI.hud(); break; }
    case 'p': if (m.id === N.myId) return; if (!g.remotes.has(m.id)) return; g.remoteState(m.id, m); break;
    case 'room': { const prevLv = g.room.level; g.room = m.room; PV.W.applyRoom(g.room); g.media.apply(); PV.UI.hud(); PV.UI.refreshPanels(); if (g.room.upg && g.room.upg.neon) PV.applyNeonCss(g.room.upg.neon); break; }
    case 'npc': g.applyNPCs(m.a || []); break;
    case 'nsay': { const n = g.npcs.find(q => q.id === m.id); if (n) n.av.say(clean(m.e, 4), 2200, true); break; }
    case 'chat': PV.UI.addChat(m); break;
    case 'react': PV.UI.react(m); break;
    case 'emote': { const r = g.remotes.get(m.id); if (r) r.av.emote(clean(m.e, 8)); break; }
    case 'eat': { const r = g.remotes.get(m.id); if (r) r.av.eat(); break; }
    case 'punch': if (m.target === N.myId) g.gotPunched(); else { const r = g.remotes.get(m.target); if (r) { r.tk = 2; g.burst(r.av.g, '#39ff7f', 12, 1.3, 1.6); } } break;
    case 'ann': PV.UI.announce(clean(m.text, 120)); break;
    case 'fx': if (m.k === 'level') PV.UI.levelUpFx(m.n); if (m.k === 'laser') PV.toast('Lazer şov Salon 1\'de başladı! 🔆', '🔆'); break;
    case 'vsync': g.media.onSync(m); break;
    case 'sold': PV.toast(m.text, '💰'); break;
  }
}

// ---------------- ORTAK GÖNDERİM ----------------
N.send = m => {
  if (!N.online) return;
  if (N.isHost) { m.id = 'host'; if (m.t === 'chat') m.n = PV.profile.name; bc(m); }
  else if (N.conn && N.conn.open) { try { N.conn.send(m); } catch (e) {} }
};
N.sendState = () => {
  if (!N.online) return; const g = G(), me = g.me; if (!me.av) return;
  if (N.isHost && !N.conns.size) return;
  const m = { t: 'p', r: me.region, x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), ry: +me.ry.toFixed(2), s: me.sit ? (me.sit.recline ? 2 : 1) : 0, tk: g.isHost ? 0 : me.ticket ? (me.ticket.punched ? 2 : 1) : 0, h: me.av.heldKey || null, fl: me.flash ? 1 : 0, tool: g.isHost ? me.tool : null };
  N.send(m);
};
N.sendNPCs = () => { if (N.online && N.isHost && N.conns.size) bc({ t: 'npc', a: G().npcSnapshot() }); };
N.sendRoom = () => { if (N.online && N.isHost && N.conns.size) bc({ t: 'room', room: G().room }); };
N.punch = target => { if (N.online && N.isHost) bc({ t: 'punch', target }); };
N.count = () => G().remotes.size + 1;
N.inviteLink = () => { const base = location.href.split('?')[0].split('#')[0]; return base + '?oda=' + (N.code || ''); };
N.reset = () => {
  N.calls.forEach(c => { try { c.close(); } catch (e) {} }); N.calls.clear();
  N.conns.forEach(c => { try { c.close(); } catch (e) {} }); N.conns.clear();
  if (N.conn) { try { N.conn.close(); } catch (e) {} N.conn = null; }
  if (N.peer) { try { N.peer.destroy(); } catch (e) {} N.peer = null; }
  N.online = false; N.code = null; N.buf = [];
};
N.leave = () => N.reset();
addEventListener('beforeunload', () => N.reset());
})();
