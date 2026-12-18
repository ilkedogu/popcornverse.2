/* =========================================================
   core.js — yardımcılar, kayıt (localStorage), ses efektleri, bildirimler
   ========================================================= */
(() => {
'use strict';
const PV = window.PV = window.PV || {};
PV.T = window.THREE; PV.X = window.THREEX;

// ---------- küçük yardımcılar ----------
PV.$ = id => document.getElementById(id);
PV.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];
PV.rand = (a, b) => a + Math.random() * (b - a);
PV.pick = a => a[Math.random() * a.length | 0];
PV.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
PV.lerp = (a, b, t) => a + (b - a) * t;
PV.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
PV.angDamp = (a, b, k, dt) => { let d = b - a; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * (1 - Math.exp(-k * dt)); };
PV.uid = (n = 8) => { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.random() * c.length | 0]; return s; };
PV.code = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += c[Math.random() * c.length | 0]; return s; };
PV.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
PV.fmt = s => { s = Math.max(0, s | 0); const h = s / 3600 | 0, m = (s % 3600) / 60 | 0, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
PV.srand = seed => { let s = (Math.abs(seed | 0) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
PV.wait = ms => new Promise(r => setTimeout(r, ms));
PV.nf = n => Math.round(n).toLocaleString('tr-TR');

// ---------- olay yolu ----------
const bus = {};
PV.on = (ev, fn) => (bus[ev] = bus[ev] || []).push(fn);
PV.emit = (ev, ...a) => (bus[ev] || []).forEach(f => { try { f(...a); } catch (e) { console.error(e); } });

// ---------- kalıcı kayıt ----------
PV.store = {
  get(k, d) { try { const v = localStorage.getItem('pv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pv_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('pv_' + k); } catch (e) {} },
};
PV.settings = Object.assign({ sound: true, vol: .7, gfx: 'mid', filmVol: 1, help: true }, PV.store.get('settings', {}));
PV.saveSettings = () => PV.store.set('settings', PV.settings);

PV.profile = PV.store.get('profile', null);
PV.saveProfile = () => PV.store.set('profile', PV.profile);

// Moderatörün sinema kaydı (seviye, kasa, satışlar, satın alınanlar)
PV.defaultCinema = () => ({ level: 1, coins: 120, stats: { tickets: 0, popcorn: 0, drinks: 0, snacks: 0, punched: 0, films: 0 }, upg: { seats: 0, vipRow: false, vipSalon: false, stars: false, carpet: false, turbo: false, lasers: false, couple: false, neon: 'green' } });
PV.loadCinema = () => { const d = PV.defaultCinema(), s = PV.store.get('cinema_' + (PV.profile ? PV.profile.id : 'x'), null); if (!s) return d; return { level: s.level || 1, coins: s.coins ?? d.coins, stats: Object.assign(d.stats, s.stats), upg: Object.assign(d.upg, s.upg) }; };
PV.saveCinema = c => PV.store.set('cinema_' + (PV.profile ? PV.profile.id : 'x'), { level: c.level, coins: c.coins, stats: c.stats, upg: c.upg });

// ---------- seviye tablosu ----------
PV.LEVELS = [
  null,
  { req: null, perk: ['Salon 1 · 20 koltuk', 'Gişe, büfe, otomatlar'] },
  { req: { tickets: 5, popcorn: 5, drinks: 5 }, perk: ['+5 koltuk (Salon 1)', 'Salon 2 açılır', 'Akustik dalga paneller', 'Daha çok müşteri'] },
  { req: { tickets: 15, popcorn: 12, drinks: 12 }, perk: ['+5 koltuk', 'Salon 3 · Galaksi', 'Neon yan duvarlar', 'Lobi hologramı büyür'] },
  { req: { tickets: 30, popcorn: 24, drinks: 24 }, perk: ['+5 koltuk', 'Salon 4 · MEGA ekran', 'Altın perde çerçevesi', 'Yoğun müşteri akışı'] },
  { req: { tickets: 50, popcorn: 40, drinks: 40 }, perk: ['+5 koltuk', 'Salon 5 · Lounge (çift kişilik)', 'Yıldız tavan Salon 1\'de', 'Efsane sinema rozeti'] },
];
PV.MAXLV = 5;

// ---------- ürünler ----------
PV.ITEMS = {
  ticket:   { name: 'Sinema Bileti', icon: '🎟️', cat: 'ticket', price: 30 },
  ticketV:  { name: 'VIP Bilet', icon: '👑', cat: 'ticket', price: 60 },
  popM:     { name: 'Patlamış Mısır', icon: '🍿', cat: 'popcorn', price: 18, model: 'popcorn', d: 'Orta boy, tereyağlı' },
  popL:     { name: 'Mega Mısır', icon: '🍿', cat: 'popcorn', price: 25, model: 'popcornL', d: 'Büyük kova, karamelli' },
  nachos:   { name: 'Nachos', icon: '🧀', cat: 'snacks', price: 22, model: 'nachos', d: 'Peynir soslu' },
  hotdog:   { name: 'Sosisli', icon: '🌭', cat: 'snacks', price: 20, model: 'hotdog', d: 'Hardal & ketçap' },
  cotton:   { name: 'Pamuk Şeker', icon: '🍭', cat: 'snacks', price: 15, model: 'cotton', d: 'Pembe bulut' },
  icecream: { name: 'Dondurma', icon: '🍦', cat: 'snacks', price: 16, model: 'icecream', d: 'Külahta iki top' },
  cola:     { name: 'Kola', icon: '🥤', cat: 'drinks', price: 12, model: 'cup', col: '#2b0f08', d: 'Buzlu, pipetli' },
  lemon:    { name: 'Limonata', icon: '🍋', cat: 'drinks', price: 12, model: 'cup', col: '#f6e27a', d: 'Taze sıkım' },
  ayran:    { name: 'Ayran', icon: '🥛', cat: 'drinks', price: 10, model: 'cup', col: '#ffffff', d: 'Köpüklü' },
  chips:    { name: 'Cips', icon: '🥔', cat: 'snacks', price: 10, model: 'bag', col: '#ffb703', d: 'Klasik tuzlu' },
  choco:    { name: 'Çikolata', icon: '🍫', cat: 'snacks', price: 8, model: 'bar', col: '#5a2d14', d: 'Fındıklı' },
  gummy:    { name: 'Ayıcık Şeker', icon: '🐻', cat: 'snacks', price: 9, model: 'bag', col: '#ff3d9a', d: 'Meyveli' },
  cookie:   { name: 'Kurabiye', icon: '🍪', cat: 'snacks', price: 7, model: 'bag', col: '#c58b4b', d: 'Çikolata parçacıklı' },
  water:    { name: 'Su', icon: '💧', cat: 'drinks', price: 5, model: 'bottle', col: '#8fd8ff', d: '0,5 L' },
  soda:     { name: 'Gazoz', icon: '🫧', cat: 'drinks', price: 8, model: 'can', col: '#39ff7f', d: 'Limonlu' },
  energy:   { name: 'Enerji İçeceği', icon: '⚡', cat: 'drinks', price: 14, model: 'can', col: '#151515', d: 'Gece seansı için' },
  colacan:  { name: 'Kutu Kola', icon: '🥫', cat: 'drinks', price: 9, model: 'can', col: '#c1121f', d: '330 ml' },
};
PV.SHOPS = {
  bufe:  { title: 'Büfe', icon: '🍿', sub: 'Taze patlamış mısır, sıcak atıştırmalıklar ve soğuk içecekler', items: ['popM', 'popL', 'nachos', 'hotdog', 'cotton', 'icecream', 'cola', 'lemon', 'ayran'] },
  vsnack:{ title: 'Atıştırmalık Otomatı', icon: '🍫', sub: 'Çikolata, cips ve şekerlemeler', items: ['chips', 'choco', 'gummy', 'cookie'] },
  vdrink:{ title: 'İçecek Otomatı', icon: '🥤', sub: 'Buz gibi kutular', items: ['water', 'soda', 'energy', 'colacan'] },
};

// ---------- market ----------
PV.MARKET = [
  { id: 'seats',    icon: '💺', name: '+5 Koltuk', d: 'Salon 1\'e yeni koltuk sırası ekler', price: 150, max: 4, req: 1 },
  { id: 'vipRow',   icon: '🛋️', name: 'VIP Yatar Koltuklar', d: 'Salon 1\'in ön sırası deri yatar koltuk olur', price: 420, req: 2 },
  { id: 'vipSalon', icon: '👑', name: 'VIP Salon (Salon 6)', d: 'Yatarak izlemeli lüks salonu açar', price: 800, req: 2 },
  { id: 'couple',   icon: '💞', name: 'Çift Kişilik Koltuklar', d: 'Salon 1\'in en arka sırası loveseat olur', price: 360, req: 2 },
  { id: 'stars',    icon: '✨', name: 'Yıldızlı Tavan', d: 'Salon 1 tavanına fiber optik yıldızlar', price: 260, req: 1 },
  { id: 'carpet',   icon: '🟩', name: 'Neon Halı', d: 'Lobiden salonlara parlayan yol', price: 160, req: 1 },
  { id: 'turbo',    icon: '⚙️', name: 'Turbo Mısır Makinesi', d: 'Daha çok müşteri, büfede +%50 kazanç', price: 300, req: 1 },
  { id: 'lasers',   icon: '🔆', name: 'Lazer Şov Sistemi', d: 'Kontrol odasından lazer gösterisi', price: 340, req: 2 },
  { id: 'neon',     icon: '🎨', name: 'Neon Renk Paketi', d: 'Sinemanın neon rengini değiştir', price: 180, req: 1, multi: ['green', 'cyan', 'purple', 'pink', 'gold'] },
];
PV.NEONS = { green: '#39ff7f', cyan: '#3ef2ff', purple: '#b26bff', pink: '#ff3d9a', gold: '#ffc94a' };
PV.applyNeonCss = key => {
  const hex = PV.NEONS[key] || PV.NEONS.green, n = parseInt(hex.slice(1), 16);
  document.documentElement.style.setProperty('--neon', hex);
  document.documentElement.style.setProperty('--neon-rgb', `${n >> 16},${(n >> 8) & 255},${n & 255}`);
};

// ---------- SES (Web Audio ile sentezlenir, dosya yok) ----------
let AC = null, master = null;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.connect(AC.destination); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  master.gain.value = PV.settings.sound ? PV.settings.vol : 0;
  return AC;
}
PV.audio = ac;
function tone(f, d, type = 'sine', v = .2, slide = 0, delay = 0) {
  const c = ac(); if (!c || !PV.settings.sound) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
}
let noiseBuf = null;
function noise(d, v = .2, freq = 2000, q = 1, type = 'bandpass', delay = 0) {
  const c = ac(); if (!c || !PV.settings.sound) return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + d + .05);
}
PV.sfx = {
  click() { tone(880, .05, 'triangle', .08); },
  hover() { tone(1400, .03, 'sine', .03); },
  pop(delay = 0) { noise(.06, .35, 1400 + Math.random() * 2400, 2, 'bandpass', delay); tone(500 + Math.random() * 500, .05, 'triangle', .06, 200, delay); },
  bigpop() { noise(.4, .6, 900, .7, 'lowpass'); tone(140, .35, 'sine', .4, 50); for (let i = 0; i < 16; i++) this.pop(.05 + Math.random() * .5); },
  whoosh() { noise(.5, .18, 600, .6, 'bandpass'); },
  kaching() { tone(1318, .12, 'square', .07); tone(1760, .35, 'square', .07, 0, .08); noise(.12, .15, 5000, 1, 'highpass', .02); },
  punch() { noise(.05, .5, 3500, 2, 'highpass'); tone(180, .08, 'square', .12, 90); noise(.03, .3, 1500, 3, 'bandpass', .06); },
  door() { noise(.7, .14, 400, .8, 'lowpass'); tone(90, .5, 'sine', .08, 60); },
  chime() { tone(880, 1.2, 'sine', .18); tone(659, 1.6, 'sine', .18, 0, .45); },
  level() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .5, 'triangle', .12, 0, i * .11)); tone(1568, 1.2, 'sine', .1, 0, .6); },
  eat() { for (let i = 0; i < 3; i++) noise(.06, .3, 2500 + Math.random() * 1500, 1.5, 'bandpass', i * .09); },
  slurp() { noise(.35, .12, 900, 4, 'bandpass'); tone(300, .3, 'sine', .05, 500); },
  error() { tone(220, .12, 'square', .07); tone(170, .2, 'square', .07, 0, .12); },
  blip() { tone(1200, .06, 'sine', .07, 1800); },
  msg() { tone(1046, .08, 'sine', .06); tone(1568, .12, 'sine', .05, 0, .06); },
  light() { tone(260, .15, 'triangle', .06, 180); },
  flash() { noise(.03, .3, 4000, 3, 'highpass'); },
  coin() { tone(1567, .07, 'square', .05); tone(2093, .14, 'square', .05, 0, .06); },
  vend() { tone(220, .5, 'sawtooth', .04, 180); noise(.2, .25, 300, 1, 'lowpass', .5); tone(1300, .1, 'sine', .06, 0, .75); },
  print() { for (let i = 0; i < 6; i++) noise(.04, .15, 3000, 4, 'bandpass', i * .07); },
};
PV.sfx.ui = () => PV.sfx.click();

// ---------- bildirim ----------
PV.toast = (text, icon = '🍿', cls = '', life = 3.4) => {
  const box = PV.$('toasts'); if (!box) return;
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.style.setProperty('--life', life + 's');
  d.innerHTML = `<span class="ti">${icon}</span><span>${text}</span>`;
  box.appendChild(d); while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => d.remove(), life * 1000 + 450);
};

// ---------- uçan emoji ----------
PV.floatEmoji = (e, x) => {
  const box = PV.$('floaters'); if (!box) return;
  const d = document.createElement('div'); d.className = 'floater'; d.textContent = e;
  d.style.left = (x != null ? x : 30 + Math.random() * 40) + '%'; d.style.setProperty('--dx', (Math.random() - .5) * 160 + 'px');
  box.appendChild(d); setTimeout(() => d.remove(), 2900);
};

// ---------- canvas yardımcıları (doku üretimi) ----------
PV.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
PV.rr = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
PV.tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
PV.FD = '"Unbounded","Plus Jakarta Sans",system-ui,sans-serif';
PV.FB = '"Plus Jakarta Sans",system-ui,sans-serif';
})();
