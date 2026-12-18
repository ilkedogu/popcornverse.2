/* =========================================================
   world.js — 3B sinema: lobi, gişe, büfe, otomatlar, bekleme koridoru,
   6 salon (VIP dahil) ve kontrol odası. Tüm dokular kodla çizilir.
   ========================================================= */
(() => {
'use strict';
const PV = window.PV, T = THREE, X = THREEX;
const W = PV.W = { regions: {}, col: {}, walkFn: {}, floorFn: {}, camBox: {}, inter: [], sits: [], anims: [], salons: {}, cdoors: {}, Q: {}, spots: {}, lightsOf: {} };
let R, S, CAM, COMP, BLOOM, ENV;
const NEON = [], DIMMERS = [];
W.neonHex = '#39ff7f';

// ---------- yardımcılar ----------
const GC = new Map();
const rb = (w, h, d, r = .05) => { const k = `${w}|${h}|${d}|${r}`; let g = GC.get(k); if (!g) { g = new X.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)); GC.set(k, g); } return g; };
const bx = (w, h, d) => { const k = `B${w}|${h}|${d}`; let g = GC.get(k); if (!g) { g = new T.BoxGeometry(w, h, d); GC.set(k, g); } return g; };
const mesh = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const box = (p, w, h, d, x, y, z, m, r = 0) => mesh(p, r ? rb(w, h, d, r) : bx(w, h, d), m, x, y + 0, z);
const cyl = (p, a, b, h, x, y, z, m, s = 24) => mesh(p, new T.CylinderGeometry(a, b, h, s), m, x, y, z);
const plane = (p, w, h, x, y, z, m, rx = 0, ry = 0) => { const o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z); o.rotation.set(rx, ry, 0); return o; };
const std = (c, r = .7, m = 0, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o));
const neon = (mul = 2.2, opts = {}) => { const m = new T.MeshBasicMaterial(Object.assign({ color: new T.Color(W.neonHex).multiplyScalar(mul) }, opts)); NEON.push({ m, mul }); return m; };
const glowC = (c, mul = 2) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(mul) });
const dimmer = (c, mul, salon) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(mul), side: T.DoubleSide }); DIMMERS.push({ m, c: new T.Color(c), mul, salon }); return m; };
const addCol = (reg, x0, x1, z0, z1) => (W.col[reg] = W.col[reg] || []).push({ x0, x1, z0, z1 });
const inter = o => { W.inter.push(o); return o; };
let glowTexC = null;
function glowSprite(p, x, y, z, s, color, op = .55) {
  if (!glowTexC) { const [c, g] = PV.canvas(128, 128), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.25, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); glowTexC = new T.CanvasTexture(c); }
  const m = new T.SpriteMaterial({ map: glowTexC, color: color || W.neonHex, transparent: true, opacity: op * .55, blending: T.AdditiveBlending, depthWrite: false });
  if (!color) NEON.push({ m, mul: 1, sprite: true });
  const s0 = new T.Sprite(m); s0.position.set(x, y, z); s0.scale.set(s, s, 1); p.add(s0); return s0;
}

// ---------- metin / tabela dokuları ----------
function textTex(text, o = {}) {
  const fs = o.fs || 110, font = `${o.w || 900} ${fs}px ${o.font || PV.FD}`;
  const [, m] = PV.canvas(8, 8); m.font = font; const tw = m.measureText(text).width;
  const w = Math.ceil(tw + fs * (o.bg ? 1.1 : .7)), h = Math.ceil(fs * 1.55), [c, x] = PV.canvas(w, h);
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (o.bg) { x.fillStyle = o.bg; PV.rr(x, 6, 6, w - 12, h - 12, h * .22); x.fill(); if (o.border) { x.strokeStyle = o.border; x.lineWidth = fs * .07; x.stroke(); } }
  if (o.glow) { x.shadowColor = o.glow; x.shadowBlur = fs * .3; x.fillStyle = o.color || '#fff'; x.fillText(text, w / 2, h / 2 + fs * .06); x.shadowBlur = fs * .12; }
  x.fillStyle = o.color || '#fff'; x.fillText(text, w / 2, h / 2 + fs * .06);
  return { tex: PV.tex(c), a: w / h };
}
function sign(p, text, x, y, z, ry, h, o = {}) {
  const { tex, a } = textTex(text, o);
  const m = o.neon ? neon(o.mul || 1.25, { map: tex, transparent: true, depthWrite: false }) : new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new T.Color(o.tint || '#ffffff').multiplyScalar(o.mul || 1) });
  const s = plane(p, h * a, h, x, y, z, m, 0, ry); return s;
}

// ---------- prosedürel dokular ----------
function texTerrazzo() {
  const [c, x] = PV.canvas(1024, 1024), r = PV.srand(42); x.fillStyle = '#0a0f0d'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 12000; i++) { const s = r() * 3 + .5, g = r(); x.fillStyle = g < .05 ? 'rgba(57,255,127,.55)' : `rgba(${140 + r() * 90 | 0},${150 + r() * 90 | 0},${140 + r() * 80 | 0},${.05 + r() * .16})`; x.fillRect(r() * 1024, r() * 1024, s, s); }
  x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 4; for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * 512, 0); x.lineTo(i * 512, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i * 512); x.lineTo(1024, i * 512); x.stroke(); }
  return PV.tex(c, [5, 4]);
}
function texCarpet(base = '#08110d', line = 'rgba(57,255,127,.10)') {
  const [c, x] = PV.canvas(512, 512), r = PV.srand(7); x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(255,255,255,${r() * .035})`; x.fillRect(r() * 512, r() * 512, 2, 2); }
  x.strokeStyle = line; x.lineWidth = 3;
  for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) { const cx = i * 256 + 128, cy = j * 256 + 128; x.beginPath(); x.moveTo(cx, cy - 110); x.lineTo(cx + 110, cy); x.lineTo(cx, cy + 110); x.lineTo(cx - 110, cy); x.closePath(); x.stroke(); x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.stroke(); }
  return PV.tex(c, [6, 18]);
}
function texAcoustic(base = '#0b1411') {
  const [c, x] = PV.canvas(256, 256), r = PV.srand(3); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${r() * .05})`; x.fillRect(r() * 256, r() * 256, 2, 2); }
  x.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 3, 256);
  return PV.tex(c, [8, 2]);
}
function texWood(a = '#2a1a10', b = '#1a0f08') {
  const [c, x] = PV.canvas(512, 512), r = PV.srand(11); x.fillStyle = a; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(0,0,0,${.05 + r() * .12})`; x.lineWidth = 1 + r() * 3; x.beginPath(); const y = r() * 512; x.moveTo(0, y); for (let k = 0; k <= 8; k++) x.lineTo(k * 64, y + Math.sin(k + i) * 6); x.stroke(); }
  x.fillStyle = b; for (let i = 0; i < 8; i++) x.fillRect(0, i * 64, 512, 2);
  return PV.tex(c, [4, 2]);
}
function texWallPanel() {
  const [c, x] = PV.canvas(512, 512); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#0a120e'); g.addColorStop(1, '#0e1814'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 0; i < 4; i++) x.fillRect(i * 128, 0, 4, 512);
  x.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 4; i++) x.fillRect(i * 128 + 4, 0, 2, 512);
  return PV.tex(c, [10, 1]);
}

// ---------- vizyondaki filmler (kurgusal) ----------
const FILMS = W.FILMS = [
  { t: 'NEON GECE', s: 'Şehir hiç uyumaz', g: 'Aksiyon', p: ['#02100a', '#0b4a2a', '#39ff7f'], art: 'city', r: '8.4' },
  { t: 'KAYIP YILDIZ', s: 'Evren seni çağırıyor', g: 'Bilim Kurgu', p: ['#050a1f', '#1b2a6b', '#3ef2ff'], art: 'planet', r: '8.9' },
  { t: 'İSTANBUL 2099', s: 'Boğaz\'da yeni bir şafak', g: 'Bilim Kurgu', p: ['#12051c', '#4a1a6b', '#ff3d9a'], art: 'skyline', r: '9.1' },
  { t: 'SESSİZ OKYANUS', s: 'Derinlerde bir sır', g: 'Dram', p: ['#03121a', '#08445a', '#7fe7ff'], art: 'ocean', r: '7.8' },
  { t: 'KUANTUM KALP', s: 'Aşkın fiziği', g: 'Romantik', p: ['#1a0610', '#5a1030', '#ff6fb0'], art: 'heart', r: '8.1' },
  { t: 'GÖLGE AVCISI', s: 'Karanlık seni izliyor', g: 'Gerilim', p: ['#080808', '#2a2a2a', '#ff4d5e'], art: 'shadow', r: '7.6' },
  { t: 'SÜPER MISIR', s: 'Patlamaya hazır!', g: 'Animasyon', p: ['#1a1204', '#7a520c', '#ffd166'], art: 'popcorn', r: '9.4' },
  { t: 'ZÜMRÜT DAĞ', s: 'Zirveye tek yol', g: 'Macera', p: ['#03140c', '#0f4a2a', '#c4ff3d'], art: 'mountain', r: '8.0' },
];
const POSTERS = [];
function posterTex(i) {
  if (POSTERS[i]) return POSTERS[i];
  const f = FILMS[i % FILMS.length], [c, x] = PV.canvas(400, 600), r = PV.srand(i * 31 + 5), [a, b, k] = f.p;
  const g = x.createLinearGradient(0, 0, 0, 600); g.addColorStop(0, a); g.addColorStop(.62, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, 400, 600);
  for (let j = 0; j < 120; j++) { x.fillStyle = `rgba(255,255,255,${r() * .6})`; x.fillRect(r() * 400, r() * 300, 1.5, 1.5); }
  x.save(); x.shadowColor = k; x.shadowBlur = 60;
  if (f.art === 'planet') { x.fillStyle = k; x.beginPath(); x.arc(200, 250, 120, 0, 7); x.fill(); x.shadowBlur = 0; x.strokeStyle = '#fff'; x.globalAlpha = .6; x.lineWidth = 4; x.beginPath(); x.ellipse(200, 250, 190, 38, -.3, 0, 7); x.stroke(); x.globalAlpha = 1; x.fillStyle = a; x.beginPath(); x.arc(240, 220, 120, 0, 7); x.fill(); }
  else if (f.art === 'heart') { x.fillStyle = k; x.beginPath(); x.moveTo(200, 360); x.bezierCurveTo(40, 250, 90, 110, 200, 180); x.bezierCurveTo(310, 110, 360, 250, 200, 360); x.fill(); x.shadowBlur = 0; x.strokeStyle = '#fff'; x.lineWidth = 2; for (let j = 0; j < 6; j++) { x.beginPath(); x.ellipse(200, 250, 40 + j * 22, 12 + j * 8, j, 0, 7); x.globalAlpha = .25; x.stroke(); } x.globalAlpha = 1; }
  else if (f.art === 'popcorn') { for (let j = 0; j < 9; j++) { x.fillStyle = '#fff1c4'; x.beginPath(); x.arc(200 + Math.cos(j * .7) * 80 * r(), 230 + Math.sin(j) * 60 * r(), 50 + r() * 30, 0, 7); x.fill(); } x.shadowBlur = 0; x.fillStyle = '#1a0f05'; x.beginPath(); x.arc(175, 240, 12, 0, 7); x.arc(225, 240, 12, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#1a0f05'; x.beginPath(); x.arc(200, 262, 24, .2, Math.PI - .2); x.stroke(); }
  else { x.fillStyle = k; x.beginPath(); x.arc(200, f.art === 'ocean' ? 200 : 250, f.art === 'shadow' ? 80 : 105, 0, 7); x.fill(); }
  x.restore();
  x.fillStyle = '#020403';
  if (f.art === 'city' || f.art === 'skyline') { for (let j = 0; j < 14; j++) { const w = 18 + r() * 30, h = 60 + r() * 170; x.fillRect(j * 30 - 10, 420 - h, w, h + 200); } if (f.art === 'skyline') { x.beginPath(); x.moveTo(140, 420); x.lineTo(140, 300); x.arc(200, 300, 60, Math.PI, 0); x.lineTo(260, 420); x.fill(); x.fillRect(125, 230, 8, 190); x.fillRect(267, 230, 8, 190); } x.fillStyle = k; for (let j = 0; j < 60; j++) x.fillRect(r() * 400, 260 + r() * 160, 3, 4); }
  else if (f.art === 'mountain' || f.art === 'planet') { x.beginPath(); x.moveTo(0, 470); for (let j = 0; j <= 8; j++) x.lineTo(j * 50, 330 + (j % 2 ? 40 : -20) + r() * 50); x.lineTo(400, 600); x.lineTo(0, 600); x.fill(); }
  else if (f.art === 'ocean') { for (let j = 0; j < 6; j++) { x.fillStyle = `rgba(0,10,16,${.5 + j * .1})`; x.beginPath(); x.moveTo(0, 340 + j * 30); for (let q = 0; q <= 20; q++) x.lineTo(q * 20, 340 + j * 30 + Math.sin(q * .8 + j) * 8); x.lineTo(400, 600); x.lineTo(0, 600); x.fill(); } }
  else if (f.art === 'shadow') { x.beginPath(); x.ellipse(200, 330, 36, 44, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(140, 600); x.quadraticCurveTo(150, 380, 200, 370); x.quadraticCurveTo(250, 380, 260, 600); x.fill(); }
  else { x.fillRect(0, 440, 400, 160); }
  const vg = x.createLinearGradient(0, 380, 0, 600); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.95)'); x.fillStyle = vg; x.fillRect(0, 380, 400, 220);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = k; x.shadowBlur = 24;
  const words = f.t.split(' '); x.font = `900 ${words.length > 1 ? 52 : 62}px ${PV.FD}`;
  words.forEach((w, j) => x.fillText(w, 200, 470 + j * 54 - (words.length - 1) * 24, 370));
  x.shadowBlur = 0; x.font = `700 18px ${PV.FB}`; x.fillStyle = k; x.fillText(f.s.toUpperCase(), 200, 560 - (words.length > 1 ? -6 : 18));
  x.fillStyle = 'rgba(255,255,255,.35)'; for (let j = 0; j < 3; j++) x.fillRect(60 + j * 4, 578 + j * 5, 280 - j * 8, 2);
  x.font = `800 16px ${PV.FD}`; x.fillStyle = k; x.textAlign = 'left'; x.fillText('★ ' + f.r, 18, 34);
  x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.75)'; x.fillText(f.g.toUpperCase(), 382, 34);
  x.strokeStyle = 'rgba(255,255,255,.15)'; x.lineWidth = 6; x.strokeRect(3, 3, 394, 594);
  return (POSTERS[i] = PV.tex(c));
}
W.posterTex = posterTex;

function texIdle(def) {
  const [c, x] = PV.canvas(1024, 576), g = x.createRadialGradient(512, 288, 20, 512, 288, 620); g.addColorStop(0, '#0b2417'); g.addColorStop(1, '#020604'); x.fillStyle = g; x.fillRect(0, 0, 1024, 576);
  x.strokeStyle = 'rgba(57,255,127,.12)'; x.lineWidth = 2; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(512, 288, 60 + i * 42, 0, 7); x.stroke(); }
  x.textAlign = 'center'; x.shadowColor = '#39ff7f'; x.shadowBlur = 30; x.fillStyle = '#39ff7f'; x.font = `900 92px ${PV.FD}`; x.fillText('POPCORNVERSE', 512, 270);
  x.shadowBlur = 0; x.fillStyle = '#e8fff2'; x.font = `800 40px ${PV.FD}`; x.fillText(def ? `${def.name.toUpperCase()} · ${def.sub.toUpperCase()}` : '', 512, 340);
  x.fillStyle = 'rgba(232,255,242,.6)'; x.font = `600 26px ${PV.FB}`; x.fillText('Moderatör kontrol odasından filmi başlattığında perde açılır', 512, 400);
  return PV.tex(c);
}
const [ytC, ytX] = PV.canvas(1024, 576); const ytTex = PV.tex(ytC);
function drawYT(title, t) {
  const x = ytX, g = x.createLinearGradient(0, 0, 1024, 576); g.addColorStop(0, '#120306'); g.addColorStop(1, '#03100a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 576);
  x.fillStyle = '#ff2d3c'; PV.rr(x, 432, 150, 160, 112, 30); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(492, 180); x.lineTo(546, 206); x.lineTo(492, 232); x.fill();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 46px ${PV.FD}`; x.fillText(title || 'YouTube gösterimi', 512, 340, 900);
  x.fillStyle = 'rgba(255,255,255,.65)'; x.font = `600 26px ${PV.FB}`; x.fillText('Film sağ üstteki oynatıcıda — büyük ekran için T tuşuna bas', 512, 392);
  for (let i = 0; i < 24; i++) { const h = 10 + Math.abs(Math.sin(t * 3 + i * .7)) * 60; x.fillStyle = '#39ff7f'; x.fillRect(332 + i * 15, 470 - h, 9, h); }
  ytTex.needsUpdate = true;
}
const [brC, brX] = PV.canvas(1024, 576); const brTex = PV.tex(brC);
function drawBreak(t) {
  const x = brX; x.fillStyle = '#04100a'; x.fillRect(0, 0, 1024, 576); x.textAlign = 'center';
  x.fillStyle = '#ffd166'; x.font = `900 120px ${PV.FD}`; x.shadowColor = '#ffd166'; x.shadowBlur = 30; x.fillText('ARA', 512, 290); x.shadowBlur = 0;
  x.fillStyle = '#e8fff2'; x.font = `700 34px ${PV.FB}`; x.fillText('Büfeye uğramak için harika bir zaman 🍿🥤', 512, 370);
  for (let i = 0; i < 3; i++) { x.fillStyle = (Math.floor(t * 2) % 3) === i ? '#39ff7f' : '#164d2c'; x.beginPath(); x.arc(472 + i * 40, 440, 10, 0, 7); x.fill(); }
  brTex.needsUpdate = true;
}

// ---------- ortak malzemeler ----------
const MAT = W.MAT = {};
function initMats() {
  MAT.floorL = std('#ffffff', .42, .12, { map: texTerrazzo(), envMap: ENV, envMapIntensity: .3 });
  MAT.carpet = std('#ffffff', .95, 0, { map: texCarpet() });
  MAT.wall = std('#ffffff', .82, .05, { map: texWallPanel() });
  MAT.wallD = std('#0a100d', .85);
  MAT.ceil = std('#050807', .95);
  MAT.dark = std('#0a0f0d', .5, .2, { envMap: ENV, envMapIntensity: .4 });
  MAT.counter = std('#0b1410', .18, .35, { envMap: ENV, envMapIntensity: .9 });
  MAT.metal = std('#45524c', .32, .85, { envMap: ENV, envMapIntensity: 1 });
  MAT.chrome = std('#e3ebe6', .1, 1, { envMap: ENV, envMapIntensity: 1.3 });
  MAT.glass = std('#c8f0e0', .04, .2, { transparent: true, opacity: .1, envMap: ENV, envMapIntensity: .7, depthWrite: false });
  MAT.black = std('#030504', .6);
  MAT.white = std('#e8efe9', .45);
  MAT.wood = std('#ffffff', .55, 0, { map: texWood() });
  MAT.acou = std('#ffffff', .95, 0, { map: texAcoustic() });
  MAT.gold = std('#d8b04a', .28, 1, { envMap: ENV, envMapIntensity: 1.2 });
  MAT.pipe = std('#1b2420', .45, .7, { envMap: ENV, envMapIntensity: .6 });
  MAT.plant = std('#1d6b3a', .8); MAT.plant2 = std('#2f8f4f', .8); MAT.pot = std('#141a17', .4, .3, { envMap: ENV });
  MAT.hex1 = std('#0e4a2b', .9); MAT.hex2 = std('#1a2a22', .9); MAT.hexP = std('#5a1a4a', .9);
  MAT.neon = neon(1.55); MAT.neonS = neon(1.0); MAT.neonB = neon(1.95);
  MAT.warm = glowC('#ffd9a0', 1.6); MAT.cyan = glowC('#3ef2ff', 1.6); MAT.pink = glowC('#ff3d9a', 1.6); MAT.red = glowC('#ff3344', 2.0);
  MAT.popcorn = std('#fff0c4', .8);
}

// =========================================================
//  KURULUM
// =========================================================
W.init = canvas => {
  R = W.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = T.SRGBColorSpace;
  S = W.scene = new T.Scene(); S.background = new T.Color(0x020403); S.fog = new T.Fog(0x020403, 50, 150);
  CAM = W.camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, .08, 260);
  const pm = new T.PMREMGenerator(R); ENV = pm.fromScene(new X.RoomEnvironment(), .04).texture; pm.dispose();
  COMP = new X.EffectComposer(R); COMP.addPass(new X.RenderPass(S, CAM));
  BLOOM = new X.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .55, .42, .9); COMP.addPass(BLOOM); COMP.addPass(new X.OutputPass());
  initMats();
  buildLobby(); buildCorridor();
  for (let i = 1; i <= 6; i++) buildSalon(SALONS[i]);
  buildControl();
  W.flash = new T.SpotLight(0xfff2cc, 0, 28, .38, .5, 1.2); W.flash.position.set(0, -50, 0); S.add(W.flash); S.add(W.flash.target);
  S.add(new T.AmbientLight(0x9fffd0, .04));
  W.setQuality(PV.settings.gfx);
  W.show('lobby');
  return W;
};
W.setQuality = q => {
  W.q = q; const pr = q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'low' ? Math.min(devicePixelRatio, 1) * .8 : Math.min(devicePixelRatio, 1.25);
  R.setPixelRatio(pr); COMP.setPixelRatio(pr); W.resize();
};
W.resize = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); COMP.setSize(w, h); CAM.aspect = w / h; CAM.updateProjectionMatrix(); };
W.render = () => { if (W.q === 'low') R.render(S, CAM); else COMP.render(); };
function region(name) { if (!W.regions[name]) { const g = new T.Group(); g.name = name; S.add(g); W.regions[name] = g; } return W.regions[name]; }
function lights(reg, p, hemi, pts) {
  const h = new T.HemisphereLight(hemi[0], hemi[1], hemi[2]); p.add(h);
  const L = pts.map(([x, y, z, c, i, d]) => { const l = new T.PointLight(c, i, d || 40, 1.6); l.position.set(x, y, z); p.add(l); return l; });
  W.lightsOf[reg] = { hemi: h, pts: L, base: [hemi[2], ...pts.map(p => p[4])] }; return L;
}
W.show = reg => {
  W.cur = reg;
  for (const [k, g] of Object.entries(W.regions)) g.visible = k === reg || (reg === 'lobby' && k === 'corr') || (reg === 'control' && k === 's1') || (reg === 's1' && k === 'control');
};
W.visibleFor = (myReg, otherReg) => myReg === otherReg || (myReg === 'control' && otherReg === 's1');

// =========================================================
//  LOBİ
// =========================================================
function buildLobby() {
  const g = region('lobby'), RG = 'lobby';
  W.walkFn.lobby = (x, z) => (x > -21.6 && x < 21.6 && z > .45 && z < 33.5) || (x > -8.6 && x < 8.6 && z > -61.55 && z < .6) || (x > -4.6 && x < 4.6 && z > -.6 && z < .8);
  W.floorFn.lobby = () => 0;
  W.camBox.lobby = (v) => { if (v.z > .5) { v.x = PV.clamp(v.x, -21.4, 21.4); v.z = PV.clamp(v.z, .7, 33.4); v.y = PV.clamp(v.y, .4, 8.6); } else { v.x = PV.clamp(v.x, -8.5, 8.5); v.z = PV.clamp(v.z, -61.5, .5); v.y = PV.clamp(v.y, .4, 6.6); } };
  // zemin & tavan
  plane(g, 44, 34, 0, 0, 17, MAT.floorL, -Math.PI / 2);
  plane(g, 44, 34, 0, 9, 17, MAT.ceil, Math.PI / 2);
  // duvarlar
  box(g, .4, 9, 34, -22.2, 4.5, 17, MAT.wall); box(g, .4, 9, 34, 22.2, 4.5, 17, MAT.wall);
  box(g, 17.4, 9, .4, -13.5, 4.5, -.2, MAT.wall); box(g, 17.4, 9, .4, 13.5, 4.5, -.2, MAT.wall); box(g, 10, 3.6, .4, 0, 7.2, -.2, MAT.wall);
  addCol(RG, -22.5, -4.75, -.45, .25); addCol(RG, 4.75, 22.5, -.45, .25);
  // ön cephe: cam duvar + otomatik kapılar + gece şehri
  box(g, 18.2, 9, .2, -12.9, 4.5, 34.1, MAT.glass); box(g, 18.2, 9, .2, 12.9, 4.5, 34.1, MAT.glass); box(g, 7.6, 3.8, .2, 0, 7.1, 34.1, MAT.glass);
  for (let x = -21; x <= 21; x += 3.5) if (Math.abs(x) > 3.6) box(g, .12, 9, .3, x, 4.5, 34.1, MAT.metal);
  box(g, 44, .3, .5, 0, 5.2, 34.1, MAT.metal);
  const dl = box(g, 3.8, 5.2, .1, -1.9, 2.6, 34.05, MAT.glass), dr = box(g, 3.8, 5.2, .1, 1.9, 2.6, 34.05, MAT.glass);
  [dl, dr].forEach(d => { box(d, .08, 5.2, .14, d === dl ? 1.86 : -1.86, 0, 0, MAT.neon); });
  addCol(RG, -22, -3.9, 33.7, 34.5); addCol(RG, 3.9, 22, 33.7, 34.5);
  let doorO = 0; W.anims.push((dt, t, ctx) => { const near = ctx.nearEntrance; doorO = PV.damp(doorO, near ? 1 : 0, 6, dt); dl.position.x = -1.9 - doorO * 3.4; dr.position.x = 1.9 + doorO * 3.4; });
  const [nc, nx] = PV.canvas(2048, 512); const ng = nx.createLinearGradient(0, 0, 0, 512); ng.addColorStop(0, '#02040a'); ng.addColorStop(1, '#0a1a14'); nx.fillStyle = ng; nx.fillRect(0, 0, 2048, 512);
  { const r = PV.srand(99); for (let i = 0; i < 46; i++) { const w = 30 + r() * 90, h = 80 + r() * 300, x0 = r() * 2048; nx.fillStyle = '#050a08'; nx.fillRect(x0, 512 - h, w, h); for (let k = 0; k < 20; k++) { nx.fillStyle = r() < .5 ? 'rgba(255,214,140,.7)' : 'rgba(57,255,127,.35)'; nx.fillRect(x0 + r() * w, 512 - r() * h, 3, 4); } } for (let i = 0; i < 70; i++) { const cx = r() * 2048, cy = 300 + r() * 200, rr = 6 + r() * 26, gg = nx.createRadialGradient(cx, cy, 0, cx, cy, rr); gg.addColorStop(0, r() < .5 ? 'rgba(255,200,120,.5)' : 'rgba(57,255,160,.4)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); nx.fillStyle = gg; nx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); } }
  plane(g, 80, 20, 0, 8, 46, new T.MeshBasicMaterial({ map: PV.tex(nc), fog: false }), 0, Math.PI);
  plane(g, 60, 14, 0, -.01, 40, std('#050807', .2, .3, { envMap: ENV }), -Math.PI / 2);
  sign(g, 'POPCORNVERSE', 0, 7.1, 33.8, Math.PI, 1.5, { neon: true, glow: '#fff', mul: 2.2 });
  // amblem
  const [ec, ex] = PV.canvas(1024, 1024); ex.translate(512, 512); ex.strokeStyle = '#fff'; ex.lineWidth = 14; ex.beginPath(); ex.arc(0, 0, 470, 0, 7); ex.stroke(); ex.lineWidth = 5; ex.beginPath(); ex.arc(0, 0, 420, 0, 7); ex.stroke();
  ex.font = `900 66px ${PV.FD}`; ex.fillStyle = '#fff'; ex.textAlign = 'center'; 'POPCORNVERSE · ONLINE SİNEMA · '.split('').forEach((ch, i, a) => { ex.save(); ex.rotate(i / a.length * Math.PI * 2); ex.fillText(ch, 0, -330); ex.restore(); });
  ex.font = `900 200px ${PV.FD}`; ex.fillText('PV', 0, 70);
  const em = plane(g, 5.6, 5.6, 0, .015, 27.6, neon(.55, { map: PV.tex(ec), transparent: true, depthWrite: false }), -Math.PI / 2); em.rotation.z = Math.PI;
  // ---------- merkez: dev patlamış mısır heykeli ----------
  const sc = new T.Group(); sc.position.set(0, 0, 18); g.add(sc); addCol(RG, -2.4, 2.4, 15.6, 20.4);
  cyl(sc, 2.3, 2.45, .5, 0, .25, 0, MAT.counter, 48); mesh(sc, new T.TorusGeometry(2.32, .05, 8, 80), MAT.neonB, 0, .5, 0).rotation.x = Math.PI / 2;
  mesh(sc, new T.TorusGeometry(2.46, .04, 8, 80), MAT.neon, 0, .03, 0).rotation.x = Math.PI / 2;
  const bk = new T.Group(); bk.position.y = .5; sc.add(bk);
  const stp = (() => { const [c, x] = PV.canvas(512, 32); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#06140c' : '#39ff7f'; x.fillRect(i * 32, 0, 32, 32); } return PV.tex(c); })();
  const bmat = std('#ffffff', .45, .1, { map: stp, envMap: ENV, envMapIntensity: .4 }); NEON.push({ tex: true });
  cyl(bk, 1.35, 1.0, 2.6, 0, 1.3, 0, bmat, 48);
  mesh(bk, new T.TorusGeometry(1.36, .09, 12, 60), MAT.neonB, 0, 2.62, 0).rotation.x = Math.PI / 2;
  { const r = PV.srand(21), ic = new T.IcosahedronGeometry(.3, 1), im = new T.InstancedMesh(ic, MAT.popcorn, 70), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    for (let i = 0; i < 70; i++) { const a = r() * 7, d = Math.sqrt(r()) * 1.25, h = 2.7 + (1 - d / 1.3) * .9 + r() * .3; e.set(r() * 3, r() * 3, r() * 3); q.setFromEuler(e); m4.compose(new T.Vector3(Math.cos(a) * d, h, Math.sin(a) * d), q, new T.Vector3(1, 1, 1).multiplyScalar(.7 + r() * .6)); im.setMatrixAt(i, m4); } bk.add(im); }
  const orbit = new T.Group(); orbit.position.y = 2.4; sc.add(orbit);
  { const r = PV.srand(4), ic = new T.IcosahedronGeometry(.16, 1); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, o = mesh(orbit, ic, MAT.popcorn, Math.cos(a) * (2.4 + r() * .8), (r() - .5) * 2.4, Math.sin(a) * (2.4 + r() * .8)); o.userData.ph = r() * 6; } }
  const ring1 = mesh(sc, new T.TorusGeometry(2.9, .025, 6, 90), MAT.neon, 0, 3.6, 0), ring2 = mesh(sc, new T.TorusGeometry(3.3, .02, 6, 90), MAT.neonS, 0, 4.6, 0);
  glowSprite(sc, 0, 4, 0, 9, null, .18);
  W.anims.push((dt, t) => { bk.rotation.y += dt * .35; orbit.rotation.y -= dt * .25; orbit.children.forEach(o => { o.position.y = Math.sin(t * 1.3 + o.userData.ph) * 1.1; o.rotation.x += dt; }); ring1.rotation.x = Math.PI / 2 + Math.sin(t * .7) * .25; ring1.rotation.y = t * .3; ring2.rotation.x = Math.PI / 2 + Math.cos(t * .5) * .3; ring2.rotation.z = t * .2; const s = 1 + (W.level || 1) * .06; sc.scale.setScalar(s * .9 + .1); });
  // ---------- tavan: borular, neon halkalar ----------
  for (let i = -3; i <= 3; i++) cyl(g, .16, .16, 34, i * 5.5, 8.4, 17, MAT.pipe, 12).rotation.x = Math.PI / 2;
  for (let z = 4; z < 34; z += 6) cyl(g, .07, .07, 44, 0, 8.7, z, MAT.pipe, 8).rotation.z = Math.PI / 2;
  [[-9, 7.2, 24], [9, 7.2, 24], [-9, 7.2, 10], [9, 7.2, 10], [0, 7.6, 30]].forEach(([x, y, z], i) => { mesh(g, new T.TorusGeometry(1.5, .05, 8, 60), i % 2 ? MAT.neon : MAT.warm, x, y, z).rotation.x = Math.PI / 2; cyl(g, .01, .01, 9 - y, x, y + (9 - y) / 2, z, MAT.metal, 4); glowSprite(g, x, y, z, 4.5, i % 2 ? null : '#ffd9a0', .25); });
  [-21.9, 21.9].forEach(x => { box(g, .06, .06, 33, x * .995, 8.6, 17, MAT.neon); box(g, .06, .06, 33, x * .995, .08, 17, MAT.neonS); for (const z of [3, 7, 32]) box(g, .05, 3.6, .05, x * .997, 2.2, z, MAT.neonS); });
  // ---------- GİŞE ----------
  box(g, 2.2, 1.15, 10.4, -16.6, .575, 17, MAT.counter, .12);
  box(g, .05, .05, 10.4, -15.48, 1.16, 17, MAT.neon);
  box(g, .04, 1.1, 10, -16.5, 1.75, 17, MAT.glass);
  [12.6, 17, 21.4].forEach(z => { cyl(g, .18, .18, .02, -16.45, 1.55, z, MAT.metal, 20).rotation.z = Math.PI / 2; });
  box(g, .06, .5, .7, -15.9, 1.42, 17.9, MAT.black, .02); plane(g, .62, .42, -15.86, 1.44, 17.9, glowC('#3ef2ff', .9), 0, Math.PI / 2);
  box(g, 1.2, 1.0, 10.4, -21.3, .5, 17, MAT.dark);
  addCol(RG, -22, -15.45, 11.75, 22.25);
  sign(g, 'BİLET GİŞESİ', -16.4, 4.1, 17, Math.PI / 2, 1.0, { neon: true, glow: '#fff' });
  glowSprite(g, -16.3, 4.1, 17, 6, null, .2);
  W.spots.cashier = { x: -18.4, z: 17, ry: Math.PI / 2 };
  // vizyondaki filmler duvarı
  sign(g, 'VİZYONDAKİ FİLMLER', -21.9, 6.75, 17.2, Math.PI / 2, .8, { neon: true, glow: '#fff', mul: 1.8 });
  for (let i = 0; i < 6; i++) { const z = 11.2 + i * 2.4; box(g, .16, 3.3, 2.2, -21.92, 4.05, z, MAT.black, .06); plane(g, 2.0, 3.0, -21.82, 4.05, z, new T.MeshBasicMaterial({ map: posterTex(i), color: new T.Color(.86, .86, .86) }), 0, Math.PI / 2); box(g, .04, 3.32, .04, -21.82, 4.05, z - 1.1, MAT.neonS); box(g, .04, 3.32, .04, -21.82, 4.05, z + 1.1, MAT.neonS); }
  inter({ region: RG, x: -14.6, z: 17, r: 1.7, kind: 'gise' });
  // bilet otomatları
  const [kc, kx] = PV.canvas(256, 384); { const g2 = kx.createLinearGradient(0, 0, 0, 384); g2.addColorStop(0, '#062a17'); g2.addColorStop(1, '#020a06'); kx.fillStyle = g2; kx.fillRect(0, 0, 256, 384); kx.fillStyle = '#39ff7f'; kx.font = `900 30px ${PV.FD}`; kx.textAlign = 'center'; kx.fillText('BİLET AL', 128, 60); kx.font = '70px sans-serif'; kx.fillText('🎟️', 128, 150); kx.font = `700 18px ${PV.FB}`; kx.fillStyle = '#cfe'; ['Salon seç', 'Koltuk tipi', 'Öde ve al'].forEach((s, i) => { kx.fillStyle = 'rgba(57,255,127,.15)'; PV.rr(kx, 28, 190 + i * 54, 200, 42, 10); kx.fill(); kx.fillStyle = '#dfe'; kx.fillText(s, 128, 217 + i * 54); }); }
  const kTex = PV.tex(kc);
  [26.3, 28.7].forEach((z, i) => {
    const k = new T.Group(); k.position.set(-21, 0, z); g.add(k);
    box(k, .9, 2.2, 1.0, 0, 1.1, 0, MAT.counter, .14); box(k, .92, .06, 1.02, 0, 2.2, 0, MAT.neonB);
    const sc2 = plane(k, .62, .92, .47, 1.5, 0, new T.MeshBasicMaterial({ map: kTex }), 0, Math.PI / 2); sc2.rotation.z = 0;
    box(k, .08, .06, .4, .47, .9, 0, MAT.neon); box(k, .05, .12, .25, .47, .72, 0, MAT.black);
    sign(k, 'OTOMAT', .47, 2.5, 0, Math.PI / 2, .3, { neon: true });
    inter({ region: RG, x: -19.4, z, r: 1.2, kind: 'kiosk', i });
  });
  addCol(RG, -21.6, -20.45, 25.7, 29.3);
  // seans panosu
  W.boardTex = PV.canvas(1024, 512); const boardT = PV.tex(W.boardTex[0]); W.boardTexT = boardT;
  box(g, .1, 2.7, 5.4, -21.95, 5.6, 27.5, MAT.black, .05); plane(g, 5.2, 2.6, -21.88, 5.6, 27.5, new T.MeshBasicMaterial({ map: boardT, color: new T.Color(.92, .92, .92) }), 0, Math.PI / 2);
  // ---------- BÜFE ----------
  box(g, 2.2, 1.15, 10.4, 16.6, .575, 17, MAT.counter, .12);
  box(g, .05, .05, 10.4, 15.48, 1.16, 17, MAT.neon);
  box(g, .04, .5, 10, 15.75, 1.45, 17, MAT.glass);
  box(g, 1.6, 1.0, 10.4, 21.1, .5, 17, MAT.dark); box(g, 1.62, .04, 10.42, 21.1, 1.0, 17, MAT.neonS);
  addCol(RG, 15.45, 22, 11.75, 22.25);
  sign(g, 'BÜFE', 16.4, 4.2, 17, -Math.PI / 2, 1.4, { neon: true, glow: '#fff' }); glowSprite(g, 16.3, 4.2, 17, 6, null, .2);
  W.spots.bufe = { x: 18.4, z: 17, ry: -Math.PI / 2 };
  // mısır makinesi
  const pmc = new T.Group(); pmc.position.set(21, 1.0, 13.6); g.add(pmc);
  box(pmc, 1.3, .2, 1.3, 0, .1, 0, MAT.black, .04); box(pmc, 1.3, 1.25, 1.3, 0, .82, 0, MAT.glass); box(pmc, 1.36, .28, 1.36, 0, 1.58, 0, std('#0d3d24', .3, .3, { envMap: ENV }), .08);
  box(pmc, 1.38, .05, 1.38, 0, 1.45, 0, MAT.neonB); sign(pmc, 'POPCORN', -.69, 1.6, 0, -Math.PI / 2, .2, { neon: true });
  { const r = PV.srand(8), ic = new T.IcosahedronGeometry(.07, 0), im = new T.InstancedMesh(ic, MAT.popcorn, 160), m4 = new T.Matrix4(); for (let i = 0; i < 160; i++) { m4.compose(new T.Vector3((r() - .5) * 1.15, .22 + r() * r() * .55, (r() - .5) * 1.15), new T.Quaternion().setFromEuler(new T.Euler(r() * 3, r() * 3, 0)), new T.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); } pmc.add(im); }
  const kettle = cyl(pmc, .22, .16, .2, 0, 1.18, 0, MAT.chrome, 16);
  const pl0 = new T.PointLight(0xffc870, 6, 3, 2); pl0.position.set(0, 1.1, 0); pmc.add(pl0);
  W.anims.push((dt, t) => { kettle.rotation.z = Math.sin(t * 10) * .12; });
  // içecek makinesi
  const dmc = new T.Group(); dmc.position.set(21.1, 1.0, 19.8); g.add(dmc);
  box(dmc, .9, 1.0, 1.8, 0, .5, 0, MAT.metal, .06);
  ['#c1121f', '#39ff7f', '#ffd166', '#3ef2ff'].forEach((c, i) => { box(dmc, .06, .26, .3, -.47, .72, -.6 + i * .4, glowC(c, 1.4), .02); cyl(dmc, .03, .03, .1, -.5, .45, -.6 + i * .4, MAT.chrome, 8); });
  // menü panoları
  const MENU = [['MISIR', ['popM', 'popL', 'nachos']], ['ATIŞTIRMALIK', ['hotdog', 'cotton', 'icecream']], ['İÇECEK', ['cola', 'lemon', 'ayran']]];
  MENU.forEach(([title, items], i) => {
    const [c, x] = PV.canvas(640, 384); const gg = x.createLinearGradient(0, 0, 0, 384); gg.addColorStop(0, '#04150c'); gg.addColorStop(1, '#010604'); x.fillStyle = gg; x.fillRect(0, 0, 640, 384);
    x.fillStyle = '#39ff7f'; x.font = `900 46px ${PV.FD}`; x.fillText(title, 34, 70); x.fillRect(34, 88, 120, 5);
    items.forEach((k, j) => { const it = PV.ITEMS[k]; x.font = '54px sans-serif'; x.fillText(it.icon, 34, 160 + j * 80); x.font = `800 34px ${PV.FB}`; x.fillStyle = '#eafff3'; x.fillText(it.name, 110, 150 + j * 80); x.font = `600 20px ${PV.FB}`; x.fillStyle = 'rgba(234,255,243,.55)'; x.fillText(it.d, 110, 176 + j * 80); x.font = `900 36px ${PV.FD}`; x.fillStyle = '#ffd166'; x.textAlign = 'right'; x.fillText(it.price + ' ₺', 606, 160 + j * 80); x.textAlign = 'left'; x.fillStyle = '#39ff7f'; });
    const z = 13.4 + i * 3.6; box(g, .12, 2.1, 3.4, 21.95, 4.3, z, MAT.black, .05); plane(g, 3.25, 1.95, 21.88, 4.3, z, new T.MeshBasicMaterial({ map: PV.tex(c), color: new T.Color(.88, .88, .88) }), 0, -Math.PI / 2);
  });
  inter({ region: RG, x: 14.6, z: 17, r: 1.7, kind: 'bufe' });
  // ---------- OTOMATLAR ----------
  const vend = (z, kind, title, items) => {
    const v = new T.Group(); v.position.set(21.25, 0, z); g.add(v);
    box(v, 1.2, 2.4, 1.3, 0, 1.2, 0, std(kind === 'vsnack' ? '#0d1a14' : '#0b1220', .3, .4, { envMap: ENV }), .1);
    const [c, x] = PV.canvas(256, 400); x.fillStyle = '#040b08'; x.fillRect(0, 0, 256, 400);
    for (let r0 = 0; r0 < 5; r0++) { x.fillStyle = 'rgba(57,255,127,.25)'; x.fillRect(10, 70 + r0 * 66, 236, 3); for (let c0 = 0; c0 < 4; c0++) { const it = PV.ITEMS[items[(r0 + c0) % items.length]]; x.font = '40px sans-serif'; x.textAlign = 'center'; x.fillText(it.icon, 42 + c0 * 58, 60 + r0 * 66); } }
    x.fillStyle = '#39ff7f'; x.font = `900 24px ${PV.FD}`; x.textAlign = 'center'; x.fillText(title, 128, 30);
    plane(v, .8, 1.5, -.61, 1.35, -.15, new T.MeshBasicMaterial({ map: PV.tex(c), color: new T.Color(.9, .9, .9) }), 0, -Math.PI / 2);
    box(v, .04, 1.56, .86, -.6, 1.35, -.15, MAT.glass);
    box(v, .06, .5, .26, -.62, 1.5, .42, MAT.black, .03); for (let i = 0; i < 9; i++) box(v, .03, .05, .05, -.65, 1.66 - (i / 3 | 0) * .1, .35 + (i % 3) * .07, i === 4 ? MAT.neon : MAT.metal);
    box(v, .06, .2, .8, -.62, .35, -.15, MAT.black, .03);
    [-.62, .62].forEach(s => box(v, .04, 2.3, .04, -.62, 1.2, s, MAT.neon));
    box(v, 1.24, .08, 1.34, 0, 2.42, 0, MAT.neonB);
    inter({ region: RG, x: 19.75, z, r: 1.2, kind });
  };
  vend(26.5, 'vsnack', 'SNACK', PV.SHOPS.vsnack.items); vend(29.0, 'vdrink', 'İÇECEK', PV.SHOPS.vdrink.items);
  addCol(RG, 20.6, 22, 25.8, 29.7);
  sign(g, 'OTOMATLAR', 21.9, 5.5, 27.75, -Math.PI / 2, .7, { neon: true, glow: '#fff' });
  // ---------- oturma adaları (altıgen pufflar) ----------
  const hexIsland = (reg, p, cx, cz, n = 3, rr = .78) => {
    const r = PV.srand(cx * 13 + cz * 7);
    cyl(p, .55, .55, .42, cx, .21, cz, MAT.black, 6);
    mesh(p, new T.TorusGeometry(.6, .025, 6, 6), MAT.neon, cx, .02, cz).rotation.x = Math.PI / 2;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .5, x = cx + Math.cos(a) * rr * 1.15, z = cz + Math.sin(a) * rr * 1.15;
      const m = cyl(p, .48, .5, .44, x, .22, z, i % 2 ? MAT.hex1 : MAT.hexP, 6); m.rotation.y = r() * 3; cyl(p, .5, .5, .06, x, .02, z, MAT.black, 6).rotation.y = m.rotation.y;
      W.sits.push({ region: reg, kind: 'ottoman', x, z, y: .44, ry: Math.atan2(x - cx, z - cz), taken: null, active: true }); }
    addCol(reg, cx - 1.35, cx + 1.35, cz - 1.35, cz + 1.35);
  };
  [[-9, 29.6], [9, 30.4], [-8.5, 6.6], [8.5, 6.6]].forEach(([x, z]) => hexIsland(RG, g, x, z));
  // ---------- bilet kontrol ----------
  const pod = new T.Group(); pod.position.set(2.85, 0, 2.0); g.add(pod);
  box(pod, 1.0, 1.15, .7, 0, .575, 0, MAT.counter, .1); box(pod, 1.02, .05, .72, 0, 1.15, 0, MAT.neonB); box(pod, .5, .02, .35, 0, 1.18, 0, glowC('#3ef2ff', .6));
  sign(pod, 'BİLET KONTROL', 0, .62, .36, 0, .18, { neon: true });
  addCol(RG, 2.3, 3.4, 1.6, 2.4);
  for (const sx of [-1.2, 1.2]) { for (let z = 1.4; z <= 9.9; z += 2.8) { cyl(g, .045, .06, 1.0, sx, .5, z, MAT.chrome, 12); cyl(g, .13, .15, .04, sx, .02, z, MAT.chrome, 16); mesh(g, new T.SphereGeometry(.06, 10, 8), MAT.neonB, sx, 1.02, z); }
    for (let z = 1.4; z < 9.9; z += 2.8) { const rp = mesh(g, new T.CylinderGeometry(.025, .025, 2.8, 8), MAT.neon, sx, .88, z + 1.4); rp.rotation.x = Math.PI / 2; }
    addCol(RG, sx - .07, sx + .07, 1.4, 9.8); }
  sign(g, 'SALONLAR  ▸  1 — 6', 0, 6.4, .05, 0, .8, { neon: true, glow: '#fff' });
  W.Q.check = []; for (let i = 0; i < 7; i++) W.Q.check.push([0, 2.4 + i * 1.3]);
  W.Q.gise = []; for (let i = 0; i < 6; i++) W.Q.gise.push([-14.6 + i * 1.45, 17]);
  W.Q.bufe = []; for (let i = 0; i < 6; i++) W.Q.bufe.push([14.6 - i * 1.45, 17]);
  W.Q.kiosk0 = [[-19.3, 26.3], [-17.9, 26.3], [-16.5, 26.3]]; W.Q.kiosk1 = [[-19.3, 28.7], [-17.9, 28.7], [-16.5, 28.7]];
  W.Q.vsnack = [[-0, 0]].map(() => [19.7, 26.5]).concat([[18.3, 26.5], [16.9, 26.5]]); W.Q.vdrink = [[19.7, 29.0], [18.3, 29.0], [16.9, 29.0]];
  // bitkiler
  [[-20.6, 32.6], [20.6, 32.6], [-20.8, 1.4], [20.8, 1.4], [-5.8, 1.2], [5.8, 1.2]].forEach(([x, z]) => {
    cyl(g, .42, .32, .8, x, .4, z, MAT.pot, 16); const r = PV.srand(x * 3 + z);
    for (let i = 0; i < 9; i++) { const l = mesh(g, new T.ConeGeometry(.12, 1.3 + r() * .6, 5), i % 2 ? MAT.plant : MAT.plant2, x + (r() - .5) * .3, 1.35 + r() * .3, z + (r() - .5) * .3); l.rotation.set((r() - .5) * 1.1, r() * 3, (r() - .5) * 1.1); }
    addCol(RG, x - .5, x + .5, z - .5, z + .5);
  });
  // neon halı (market)
  W.carpet = new T.Group(); g.add(W.carpet); W.carpet.visible = false;
  [-3.4, 3.4].forEach(x => box(W.carpet, .1, .02, 31, x, .012, 18, MAT.neonS));
  [-1.5, 1.5].forEach(x => box(W.carpet, .09, .02, 61, x, .012, -30.5, MAT.neonS));
  box(W.carpet, 6.8, .015, 31, 0, .006, 18, std('#0d3a22', .9)); box(W.carpet, 3, .015, 61, 0, .006, -30.5, std('#0d3a22', .9));
  // ışıklar
  lights('lobby', g, [0xe6efe9, 0x0a0e0c, .55], [[0, 7.6, 25, 0xffe2b8, 85, 40], [0, 7.6, 9, 0xeaf6ff, 70, 36], [-16, 6.5, 17, 0xd8ffe8, 34, 22], [16, 6.5, 17, 0xffd9a0, 40, 22]]);
}

// =========================================================
//  BEKLEME KORİDORU
// =========================================================
const CDOORS = [null, [-1, -10], [1, -10], [-1, -27], [1, -27], [-1, -44], [1, -44]];
function buildCorridor() {
  const g = region('corr'), RG = 'lobby';
  plane(g, 18, 62, 0, 0, -31, MAT.carpet, -Math.PI / 2);
  plane(g, 18, 62, 0, 7, -31, MAT.ceil, Math.PI / 2);
  const acW = std('#ffffff', .9, 0, { map: texAcoustic('#0a1310') }); acW.map.repeat.set(16, 2);
  box(g, .4, 7, 62, -9.2, 3.5, -31, acW); box(g, .4, 7, 62, 9.2, 3.5, -31, acW); box(g, 18.8, 7, .4, 0, 3.5, -62.2, MAT.wall);
  // tavan: borular & neon şeritler
  [-6, -2, 2, 6].forEach(x => cyl(g, .12, .12, 62, x, 6.6, -31, MAT.pipe, 10).rotation.x = Math.PI / 2);
  [-8.85, 8.85].forEach(x => { box(g, .06, .06, 62, x, 6.85, -31, MAT.neon); box(g, .05, .05, 62, x, .06, -31, MAT.neonS); });
  for (let z = -4; z > -60; z -= 8) { box(g, 6, .06, .3, 0, 6.85, z, MAT.warm); glowSprite(g, 0, 6.7, z, 3.5, '#ffd9a0', .18); }
  // salon kapıları
  for (let id = 1; id <= 6; id++) {
    const [sd, z] = CDOORS[id], x = sd * 8.98, ry = -sd * Math.PI / 2, d = new T.Group(); d.position.set(x, 0, z); d.rotation.y = ry; g.add(d);
    // d'nin yerel ekseni: +z koridora bakar
    plane(d, 3.2, 4.2, 0, 2.1, .02, std('#020403', 1));
    box(d, 3.6, .12, .12, 0, 4.27, .07, MAT.neon); box(d, .12, 4.3, .12, -1.73, 2.15, .07, MAT.neon); box(d, .12, 4.3, .12, 1.73, 2.15, .07, MAT.neon);
    const dm = std('#0b1712', .15, .4, { envMap: ENV, envMapIntensity: 1, transparent: true, opacity: .92 });
    const pl = box(d, 1.6, 4.1, .08, -.8, 2.05, .1, dm, .02), pr = box(d, 1.6, 4.1, .08, .8, 2.05, .1, dm, .02);
    box(pl, .05, 3.6, .1, .74, 0, 0, MAT.neon); box(pr, .05, 3.6, .1, -.74, 0, 0, MAT.neon);
    box(pl, .06, .6, .1, .6, 0, .06, MAT.chrome, .02); box(pr, .06, .6, .1, -.6, 0, .06, MAT.chrome, .02);
    const num = sign(d, String(id), 0, 5.35, .05, 0, 1.3, { neon: true, glow: '#fff', mul: 2.6 });
    // durum ekranı
    const [sc, sx] = PV.canvas(512, 128), st = PV.tex(sc);
    box(d, 2.6, .62, .08, 0, 4.72, .05, MAT.black, .03); plane(d, 2.5, .55, 0, 4.72, .1, new T.MeshBasicMaterial({ map: st, color: new T.Color(.95, .95, .95) }));
    // afiş
    const post = new T.MeshBasicMaterial({ map: posterTex(id - 1), color: new T.Color(.82, .82, .82) });
    box(d, 1.6, 2.4, .1, 2.9, 2.6, .05, MAT.black, .05); const pp = plane(d, 1.45, 2.2, 2.9, 2.6, .11, post);
    box(d, 1.62, .04, .12, 2.9, 3.82, .06, MAT.neonS); box(d, 1.62, .04, .12, 2.9, 1.38, .06, MAT.neonS);
    // kilit hologramı
    const lock = new T.Group(); lock.position.set(0, 2.2, .6); d.add(lock);
    mesh(lock, new T.TorusGeometry(.28, .07, 10, 24, Math.PI), glowC('#ff4d5e', 1.8), 0, .3, 0);
    box(lock, .8, .6, .14, 0, -.05, 0, glowC('#ff4d5e', 1.2), .08);
    W.cdoors[id] = { id, sd, x: x - sd * 1.35, z, pl, pr, open: 1, target: 1, sx, st, post: pp, lock, pulse: 0 };
    inter({ region: RG, x: x - sd * 1.35, z, r: 1.8, kind: 'door', salon: id });
  }
  // personel kapısı
  const sdg = new T.Group(); sdg.position.set(0, 0, -61.98); g.add(sdg);
  plane(sdg, 2.2, 3.6, 0, 1.8, .02, std('#0a0f0d', .3, .5, { envMap: ENV }));
  box(sdg, 2.5, .12, .12, 0, 3.66, .06, MAT.neonB); box(sdg, .12, 3.7, .12, -1.16, 1.85, .06, MAT.neonB); box(sdg, .12, 3.7, .12, 1.16, 1.85, .06, MAT.neonB);
  sign(sdg, 'KONTROL ODASI', 0, 4.55, .05, 0, .62, { neon: true, glow: '#fff' });
  sign(sdg, 'SADECE PERSONEL', 0, 4.0, .05, 0, .32, { tint: '#ffd166', mul: 1.5, w: 800 });
  W.onAir = sign(sdg, '● GÖSTERİMDE', 0, 5.3, .05, 0, .45, { tint: '#ff3344', mul: 2.4 }); W.onAir.visible = false;
  box(sdg, .3, .3, .1, .85, 1.5, .08, MAT.black, .04); W.keypad = box(sdg, .16, .08, .12, .85, 1.55, .1, glowC('#ff3344', 2));
  inter({ region: RG, x: 0, z: -60.6, r: 1.7, kind: 'staffdoor' });
  // bekleme adaları, banklar ve fragman ekranları
  W.trailerCanvases = [PV.canvas(512, 288), PV.canvas(512, 288)]; W.trailerTex = W.trailerCanvases.map(([c]) => PV.tex(c));
  const bench = (sd, z) => {
    const b = new T.Group(); b.position.set(sd * 8.35, 0, z); b.rotation.y = -sd * Math.PI / 2; g.add(b);
    box(b, 6, .42, .8, 0, .21, 0, std('#0e4a2b', .9), .1); box(b, 6, .9, .22, 0, .75, -.42, std('#0e4a2b', .9), .1); box(b, 6.1, .05, .85, 0, .03, 0, MAT.neon);
    for (let i = 0; i < 4; i++) W.sits.push({ region: RG, kind: 'bench', x: sd * 8.2, z: z - 2.2 + i * 1.47, y: .42, ry: -sd * Math.PI / 2, taken: null, active: true });
    addCol(RG, sd > 0 ? 7.8 : -9, sd > 0 ? 9 : -7.8, z - 3.1, z + 3.1);
    box(b, 5.0, 2.9, .12, 0, 4.1, -.5, MAT.black, .06);
    plane(b, 4.8, 2.7, 0, 4.1, -.43, new T.MeshBasicMaterial({ map: W.trailerTex[(z / 17 | 0) % 2 ? 0 : 1], color: new T.Color(.85, .85, .85) }));
    box(b, 5.02, .04, .14, 0, 5.57, -.47, MAT.neonS);
  };
  [-18.5, -35.5, -52.5].forEach(z => { bench(-1, z); bench(1, z); hexIsland(RG, g, 0, z, 4, .9); });
  function hexIsland(reg, p, cx, cz, n, rr) {
    cyl(p, .5, .5, .5, cx, .25, cz, MAT.counter, 20); mesh(p, new T.TorusGeometry(.52, .025, 6, 24), MAT.neon, cx, .5, cz).rotation.x = Math.PI / 2;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .4, x = cx + Math.cos(a) * rr * 1.25, z = cz + Math.sin(a) * rr * 1.25; cyl(p, .46, .48, .44, x, .22, z, i % 2 ? MAT.hex1 : MAT.hexP, 6); W.sits.push({ region: reg, kind: 'ottoman', x, z, y: .44, ry: Math.atan2(x - cx, z - cz), taken: null, active: true }); }
    addCol(reg, cx - 1.7, cx + 1.7, cz - 1.7, cz + 1.7);
  }
  lights('corr', g, [0xe6efe9, 0x0a0e0c, .0], [[0, 6, -14, 0xffe2b8, 60, 30], [0, 6, -40, 0xffe2b8, 60, 30], [0, 5.5, -58, 0xd8ffe8, 22, 16], [0, 6, -27, 0xeaf6ff, 24, 24]]);
}

// =========================================================
//  SALONLAR
// =========================================================
const SALONS = W.SALONS = [null,
  { id: 1, name: 'Salon 1', sub: 'Neon', rows: 8, per: 12, sp: .95, rowD: 2.3, rise: .42, Wd: 26, scr: 17, seat: 'std', theme: 'neon', unlock: 1, X0: 400 },
  { id: 2, name: 'Salon 2', sub: 'Zümrüt', rows: 6, per: 10, sp: .95, rowD: 2.3, rise: .42, Wd: 22, scr: 14, seat: 'std', theme: 'emerald', unlock: 2, X0: 600 },
  { id: 3, name: 'Salon 3', sub: 'Galaksi', rows: 6, per: 10, sp: .95, rowD: 2.3, rise: .42, Wd: 22, scr: 14, seat: 'std', theme: 'galaxy', unlock: 3, X0: 800 },
  { id: 4, name: 'Salon 4', sub: 'MEGA', rows: 9, per: 14, sp: .95, rowD: 2.3, rise: .45, Wd: 30, scr: 21, seat: 'std', theme: 'mega', unlock: 4, X0: 1000 },
  { id: 5, name: 'Salon 5', sub: 'Lounge', rows: 5, per: 5, sp: 1.9, rowD: 2.6, rise: .45, Wd: 22, scr: 14, seat: 'couple', theme: 'lounge', unlock: 5, X0: 1200 },
  { id: 6, name: 'Salon 6', sub: 'VIP', rows: 4, per: 6, sp: 1.65, rowD: 3.2, rise: .55, Wd: 22, scr: 14, seat: 'vip', theme: 'vip', unlock: 'vipSalon', X0: 1400 },
];
const THEMES = {
  neon:    { wall: '#0b1411', fab: '#0b2e1d', frame: '#0c100e', ceil: 'lines' },
  emerald: { wall: '#062019', fab: '#0f5a3a', frame: '#17140c', ceil: 'lines', gold: true },
  galaxy:  { wall: '#070a1c', fab: '#18205a', frame: '#0b0d1c', ceil: 'stars' },
  mega:    { wall: '#0d100f', fab: '#1c2420', frame: '#0a0b0b', ceil: 'lines' },
  lounge:  { wall: 'wood', fab: '#4a1430', frame: '#1a110c', ceil: 'lines', warm: true },
  vip:     { wall: 'wood', fab: '#2b1c14', frame: '#120c08', ceil: 'wave', warm: true, leather: true },
};
const mtx = (x, y, z, rx = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0)), new T.Vector3(1, 1, 1));
const merge = list => X.mergeGeometries(list.map(([g, m]) => { const c = g.index ? g.toNonIndexed() : g.clone(); c.applyMatrix4(m); return c; }), false);
const SEATGEO = {};
function seatGeo(type) {
  if (SEATGEO[type]) return SEATGEO[type];
  let fab, frame, led;
  if (type === 'std') {
    fab = merge([[rb(.6, .16, .58, .06), mtx(0, .42, .03)], [rb(.6, .8, .16, .07), mtx(0, .88, .33, .12)]]);
    frame = merge([[rb(.09, .09, .64, .03), mtx(-.355, .66, .1)], [rb(.09, .09, .64, .03), mtx(.355, .66, .1)], [rb(.06, .5, .42, .02), mtx(-.355, .37, .12)], [rb(.06, .5, .42, .02), mtx(.355, .37, .12)], [rb(.7, .1, .5, .03), mtx(0, .05, .15)]]);
    led = merge([[bx(.05, .014, .06), mtx(-.355, .712, -.17)], [bx(.05, .014, .06), mtx(.355, .712, -.17)]]);
  } else if (type === 'couple') {
    fab = merge([[rb(1.36, .17, .62, .07), mtx(0, .42, .03)], [rb(1.4, .86, .18, .08), mtx(0, .9, .35, .12)], [rb(.5, .3, .12, .05), mtx(-.34, .98, .24, .12)], [rb(.5, .3, .12, .05), mtx(.34, .98, .24, .12)]]);
    frame = merge([[rb(.11, .1, .66, .04), mtx(-.74, .66, .1)], [rb(.11, .1, .66, .04), mtx(.74, .66, .1)], [rb(.07, .5, .44, .02), mtx(-.74, .37, .12)], [rb(.07, .5, .44, .02), mtx(.74, .37, .12)], [rb(1.5, .1, .5, .03), mtx(0, .05, .15)]]);
    led = merge([[bx(.05, .014, .06), mtx(-.74, .713, -.18)], [bx(.05, .014, .06), mtx(.74, .713, -.18)], [bx(1.2, .012, .02), mtx(0, .1, -.12)]]);
  } else {
    fab = merge([[rb(.92, .4, .98, .1), mtx(0, .2, .05)], [rb(.72, .13, .7, .06), mtx(0, .46, -.02)], [rb(.86, .95, .26, .1), mtx(0, .86, .5, .38)], [rb(.5, .17, .15, .07), mtx(0, 1.26, .7, .38)], [rb(.17, .3, .98, .07), mtx(-.46, .53, .05)], [rb(.17, .3, .98, .07), mtx(.46, .53, .05)], [rb(.72, .1, .5, .05), mtx(0, .3, -.68, -.08)]]);
    frame = merge([[rb(.96, .05, 1.0, .02), mtx(0, .025, .05)]]);
    led = merge([[bx(.8, .015, .02), mtx(0, .06, -.47)], [bx(.04, .014, .3), mtx(-.46, .69, -.2)], [bx(.04, .014, .3), mtx(.46, .69, -.2)]]);
  }
  const g = X.mergeGeometries([fab, frame, led], true); SEATGEO[type] = g; return g;
}
const GHOST = neon(.6, { transparent: true, opacity: .035, depthWrite: false });

function buildSalon(def) {
  const id = def.id, reg = 's' + id, g = region(reg), th = THEMES[def.theme], X0 = def.X0;
  g.position.x = X0;
  const { rows, rowD, rise, Wd } = def, scrW = def.scr, scrH = scrW * 9 / 16, zS = -11, scrCY = 1.5 + scrH / 2, H = scrH + 3.4;
  const zB = (rows - 1) * rowD + rowD / 2 + 1.7, top = rows * rise, D = zB - zS;
  const info = W.salons[id] = { def, X0, reg, zS, zB, H, scrW, scrH, scrCY, top, rows: [], light: 1, lightT: 1, curtain: 0, curtainT: 0, beam: 0, beamT: 0, playing: false, mode: 'idle' };
  const fl = zl => zl < -rowD / 2 ? 0 : Math.min(rows, Math.floor((zl + rowD / 2) / rowD) + 1) * rise;
  W.floorFn[reg] = (x, z) => fl(z);
  W.walkFn[reg] = (x, z) => { const lx = x - X0; return lx > -Wd / 2 + .5 && lx < Wd / 2 - .5 && z > zS + 1.3 && z < zB - .45; };
  W.camBox[reg] = v => { v.x = PV.clamp(v.x, X0 - Wd / 2 + .4, X0 + Wd / 2 - .4); v.z = PV.clamp(v.z, zS + 2.2, zB - .3); v.y = PV.clamp(v.y, fl(v.z) + .35, H - .4); };
  // malzemeler
  const wallM = th.wall === 'wood' ? std('#ffffff', .6, 0, { map: texWood(def.theme === 'vip' ? '#2a1a10' : '#3a2016', '#140a05') }) : std('#ffffff', .92, 0, { map: texAcoustic(th.wall) });
  const floorM = std('#ffffff', .95, 0, { map: texCarpet(th.leather ? '#120b07' : '#070c0a', th.warm ? 'rgba(255,180,120,.12)' : 'rgba(57,255,127,.12)') });
  const tierM = std(th.leather ? '#140d08' : '#0a0f0d', .9);
  // zemin, tavan, duvarlar
  plane(g, Wd, D, 0, 0, (zS + zB) / 2, floorM, -Math.PI / 2);
  plane(g, Wd, D, 0, H, (zS + zB) / 2, std(th.ceil === 'stars' ? '#03040c' : '#050706', .95), Math.PI / 2);
  box(g, .4, H, D, -Wd / 2 - .2, H / 2, (zS + zB) / 2, wallM); box(g, .4, H, D, Wd / 2 + .2, H / 2, (zS + zB) / 2, wallM);
  box(g, Wd, H, .4, 0, H / 2, zS - .6, std('#020302', .95));
  // arka duvar (Salon 1'de kontrol odası penceresi)
  if (id === 1) {
    const Fy = info.Fy = top + 3.0, wy0 = Fy + .9, wy1 = Fy + 2.6;
    box(g, Wd, wy0, .4, 0, wy0 / 2, zB + .2, wallM); box(g, Wd, H - wy1, .4, 0, (H + wy1) / 2, zB + .2, wallM);
    box(g, Wd / 2 - 6.5, wy1 - wy0, .4, -(Wd / 2 + 6.5) / 2, (wy0 + wy1) / 2, zB + .2, wallM); box(g, Wd / 2 - 6.5, wy1 - wy0, .4, (Wd / 2 + 6.5) / 2, (wy0 + wy1) / 2, zB + .2, wallM);
    box(g, 13, wy1 - wy0, .05, 0, (wy0 + wy1) / 2, zB + .2, std('#d8fff0', .02, .1, { transparent: true, opacity: .035, envMap: ENV, envMapIntensity: .25, depthWrite: false }));
    box(g, 13.2, .06, .1, 0, wy0, zB, MAT.neon); box(g, 13.2, .06, .1, 0, wy1, zB, MAT.neon);
    info.port = new T.Vector3(-5, Fy + 1.75, zB);
  } else {
    box(g, Wd, H, .4, 0, H / 2, zB + .2, wallM);
    info.port = new T.Vector3(0, H - 2.2, zB);
    box(g, .9, .6, .2, 0, H - 2.2, zB - .05, MAT.black, .05); cyl(g, .16, .16, .1, 0, H - 2.2, zB - .14, glowC('#fff6d0', .5), 16).rotation.x = Math.PI / 2;
  }
  // basamaklar (kademeli zemin)
  for (let i = 0; i < rows; i++) {
    const z0 = i * rowD - rowD / 2, z1 = i === rows - 1 ? zB : z0 + rowD, h = (i + 1) * rise;
    box(g, Wd, h, z1 - z0, 0, h / 2, (z0 + z1) / 2, tierM);
    plane(g, Wd, z1 - z0, 0, h + .002, (z0 + z1) / 2, floorM, -Math.PI / 2);
    box(g, Wd - .2, .03, .05, 0, h - .03, z0 + .02, MAT.neonS);
    const aisle = def.per * def.sp / 2 + (def.seat === 'vip' ? .8 : .5);
    [-1, 1].forEach(s => { const ax = s * (aisle + 1.1); box(g, 2.0, rise / 2, .5, ax, h - rise * .25 + .001, z0 - .25 + .001, tierM); box(g, 1.9, .03, .04, ax, h - rise / 2 + .02, z0 - .48, MAT.warm); });
    info.rows.push({ z: i * rowD, y: h });
  }
  const aisleX = def.per * def.sp / 2 + (def.seat === 'vip' ? .8 : .5) + 1.1;
  info.aisleX = aisleX;
  // perde & ekran
  const sg = new T.PlaneGeometry(scrW, scrH, 40, 1), pos = sg.attributes.position; for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / (scrW / 2); pos.setZ(i, u * u * scrW * .045); } sg.computeVertexNormals();
  info.idleTex = texIdle(def);
  const screenM = info.screenMat = new T.MeshBasicMaterial({ map: info.idleTex, color: new T.Color(.92, .92, .92), toneMapped: true });
  const scr = mesh(g, sg, screenM, 0, scrCY, zS); info.screen = scr;
  box(g, scrW + 1.2, scrH + 1.2, .1, 0, scrCY, zS - .2, std('#000', 1));
  const fM = th.gold ? MAT.gold : MAT.neon;
  box(g, scrW + 1.4, .08, .08, 0, scrCY + scrH / 2 + .55, zS + .3, fM); box(g, scrW + 1.4, .08, .08, 0, scrCY - scrH / 2 - .55, zS + .3, fM);
  // perde (kadife, kıvrımlı)
  const cw = scrW / 2 + 1.3, ch = scrH + 2.4, cg = new T.PlaneGeometry(cw, ch, 60, 1), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 9) * .14); cg.computeVertexNormals();
  const vel = std(th.warm ? '#5a0f24' : '#0b4a2a', .88, 0, { side: T.DoubleSide, emissive: th.warm ? '#1a0308' : '#021a0c', emissiveIntensity: .6 });
  const cL = mesh(g, cg, vel, 0, scrCY + .3, zS + 1.4), cR = mesh(g, cg, vel, 0, scrCY + .3, zS + 1.4);
  info.curtains = { cL, cR, cw, outer: scrW / 2 + 1.3 };
  box(g, scrW + 3.2, 1.2, .6, 0, scrCY + scrH / 2 + 1.35, zS + 1.5, vel, .12); box(g, scrW + 3.2, .06, .06, 0, scrCY + scrH / 2 + .78, zS + 1.82, fM);
  // hoparlörler
  [-1, 1].forEach(s => { const sp = new T.Group(); sp.position.set(s * (Wd / 2 - .5), scrCY, zS + 2.2); g.add(sp); box(sp, .5, 2.4, .7, 0, 0, 0, MAT.black, .12); [.7, 0, -.7].forEach(y => cyl(sp, .17, .17, .05, s * -.26, y, 0, MAT.metal, 20).rotation.z = Math.PI / 2); });
  // projektör ışını
  const P = info.port.clone(), corners = [[-scrW / 2, scrH / 2], [scrW / 2, scrH / 2], [scrW / 2, -scrH / 2], [-scrW / 2, -scrH / 2]].map(([x, y]) => new T.Vector3(x, scrCY + y, zS + .3));
  const pc = [[-.12, .08], [.12, .08], [.12, -.08], [-.12, -.08]].map(([x, y]) => new T.Vector3(P.x + x, P.y + y, P.z - .1));
  const bgeo = new T.BufferGeometry(), vv = [], uu = [];
  for (let i = 0; i < 4; i++) { const a = pc[i], b = pc[(i + 1) % 4], c = corners[(i + 1) % 4], d = corners[i]; [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]].forEach(([p, u, v]) => { vv.push(p.x, p.y, p.z); uu.push(u, v); }); }
  bgeo.setAttribute('position', new T.Float32BufferAttribute(vv, 3)); bgeo.setAttribute('uv', new T.Float32BufferAttribute(uu, 2));
  const beamM = new T.ShaderMaterial({ uniforms: { uOp: { value: 0 }, uT: { value: 0 }, uC: { value: new T.Color(1, .96, .85) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uOp; uniform float uT; uniform vec3 uC; varying vec2 vUv; void main(){ float e=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x); float a=mix(1.,.25,vUv.y); float f=.88+.12*sin(uT*23.+vUv.y*30.); gl_FragColor=vec4(uC*e*a*f*uOp,1.); }' });
  mesh(g, bgeo, beamM); info.beamMat = beamM;
  const flare = glowSprite(g, P.x, P.y, P.z - .25, 2.2, '#fff6d8', 0); info.flare = flare;
  // toz parçacıkları
  const dn = 260, dg = new T.BufferGeometry(), dp = new Float32Array(dn * 3), dd = [];
  for (let i = 0; i < dn; i++) { const t = Math.random(), sx = (Math.random() - .5), sy = (Math.random() - .5); dd.push([t, sx, sy, Math.random()]); }
  dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.PointsMaterial({ color: 0xfff3d0, size: .06, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); g.add(dust);
  info.dust = { pts: dust, d: dd, P, C: new T.Vector3(0, scrCY, zS), sw: scrW, sh: scrH };
  // yan duvar süsleri: akustik paneller & aplikler
  const sconceM = dimmer(th.warm ? '#ffc070' : '#ffe0b0', 2.2, id);
  for (let z = zS + 4; z < zB - 1; z += 3.4) [-1, 1].forEach(s => {
    box(g, .2, 3.4, 2.6, s * (Wd / 2 - .1), 4.6 + fl(z) * .6, z, th.wall === 'wood' ? MAT.wood : std(th.wall, .95), .1);
    const sc = mesh(g, new T.CylinderGeometry(.16, .1, .5, 12, 1, true, 0, Math.PI), sconceM, s * (Wd / 2 - .02), 2.6 + fl(z), z); sc.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
  });
  [-1, 1].forEach(s => { box(g, .05, .05, D, s * (Wd / 2 - .03), H - .4, (zS + zB) / 2, MAT.neon); });
  // dekor: seviyeye göre açılan
  info.decor = {};
  const dWave = info.decor[2] = new T.Group(); g.add(dWave);
  [-1, 1].forEach(s => { for (let z = zS + 2.5; z < zB - .6; z += .55) { const dpt = .12 + .14 * (Math.sin(z * .55) * .5 + .5); box(dWave, dpt, H * .45, .32, s * (Wd / 2 - dpt / 2), H * .62, z, th.warm || th.wall === 'wood' ? MAT.wood : std('#0f2219', .7), .04); box(dWave, .03, .03, .3, s * (Wd / 2 - dpt), H * .62 + H * .225, z, MAT.neonS); } });
  const dLines = info.decor[3] = new T.Group(); g.add(dLines);
  [-1, 1].forEach(s => { for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 20; i++) { const z = zS + 2 + (D - 3) * i / 20; pts.push(new T.Vector3(s * (Wd / 2 - .08), 1.6 + k * .5 + Math.sin(i * .5 + k) * .35 + fl(z), z)); } mesh(dLines, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .025, 6), k === 1 ? MAT.cyan : MAT.neon); } });
  const dGold = info.decor[4] = new T.Group(); g.add(dGold);
  box(dGold, .14, scrH + 1.4, .14, -scrW / 2 - .7, scrCY, zS + .3, MAT.gold); box(dGold, .14, scrH + 1.4, .14, scrW / 2 + .7, scrCY, zS + .3, MAT.gold);
  for (let i = 0; i < 9; i++) [-1, 1].forEach(s => mesh(dGold, new T.SphereGeometry(.09, 10, 8), MAT.warm, s * (scrW / 2 + .7), scrCY - scrH / 2 + i * scrH / 8, zS + .42));
  // yıldızlı tavan
  const sn = 700, sgeo = new T.BufferGeometry(), sp = new Float32Array(sn * 3), sph = new Float32Array(sn);
  for (let i = 0; i < sn; i++) { sp[i * 3] = (Math.random() - .5) * (Wd - 1); sp[i * 3 + 1] = H - .05; sp[i * 3 + 2] = zS + Math.random() * D; sph[i] = Math.random() * 6.28; }
  sgeo.setAttribute('position', new T.BufferAttribute(sp, 3)); sgeo.setAttribute('ph', new T.BufferAttribute(sph, 1));
  const starM = new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute float ph; uniform float uT; varying float vA; void main(){ vA=.35+.65*(.5+.5*sin(uT*1.7+ph*3.)); vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=(2.+ph*.35)*(18./-mv.z)*3.; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vec3(1.,.97,.9)*vA*smoothstep(.5,0.,d)*1.6,1.); }' });
  const stars = new T.Points(sgeo, starM); g.add(stars); info.stars = stars; info.starM = starM;
  stars.visible = th.ceil === 'stars';
  if (th.ceil === 'lines') for (let k = -2; k <= 2; k++) box(g, .08, .05, D - 2, k * Wd / 6, H - .05, (zS + zB) / 2 + 1, k % 2 ? MAT.neonS : MAT.warm);
  if (th.ceil === 'wave') { // VIP dalgalı tavan kemerleri
    for (let z = zS + 3; z < zB; z += 2.6) { const pts = []; for (let i = 0; i <= 24; i++) { const x = -Wd / 2 + Wd * i / 24; pts.push(new T.Vector3(x, H - .9 - Math.sin(i / 24 * Math.PI) * .9 + Math.sin(i * .7 + z) * .25, z)); }
      const cv = new T.CatmullRomCurve3(pts); mesh(g, new T.TubeGeometry(cv, 60, .22, 8), MAT.wood); mesh(g, new T.TubeGeometry(cv, 60, .04, 6), MAT.warm).position.y = -.22; }
  }
  if (th.gold) [-1, 1].forEach(s => box(g, .06, .06, D, s * (Wd / 2 - .06), 1.2, (zS + zB) / 2, MAT.gold));
  // giriş kapısı (sağ duvar, ön kısım)
  const dz = -rowD / 2 - 3.2, door = new T.Group(); door.position.set(Wd / 2 - .02, 0, dz); door.rotation.y = -Math.PI / 2; g.add(door);
  plane(door, 2.6, 3.6, 0, 1.8, 0, std('#010201', 1));
  box(door, 2.9, .1, .1, 0, 3.65, .05, MAT.neonB); box(door, .1, 3.7, .1, -1.4, 1.85, .05, MAT.neonB); box(door, .1, 3.7, .1, 1.4, 1.85, .05, MAT.neonB);
  const sdm = std('#0b1712', .2, .4, { envMap: ENV }); const dpl = box(door, 1.3, 3.5, .06, -.65, 1.75, .08, sdm, .02), dpr = box(door, 1.3, 3.5, .06, .65, 1.75, .08, sdm, .02);
  sign(door, 'ÇIKIŞ', 0, 4.15, .06, 0, .42, { tint: '#39ff7f', mul: 2.6, glow: '#39ff7f' });
  info.door = { pl: dpl, pr: dpr, open: 1 };
  info.spawn = { x: X0 + Wd / 2 - 1.7, z: dz, ry: -Math.PI / 2 };
  inter({ region: reg, x: X0 + Wd / 2 - 1.1, z: dz, r: 1.7, kind: 'exit', salon: id });
  info.walkFront = rz => rz - (def.seat === 'vip' ? 1.15 : .8);
  info.entry = { x: X0 + Wd / 2 - 1.7, z: dz };
  // koltuklar
  info.seatType = def.seat; info.inst = []; W.layoutSeats(id, {}, 999);
  // ışıklar
  const L = lights(reg, g, [th.warm ? 0xffe0c0 : 0xc8ffe0, 0x0a0806, .9], [[-Wd / 4, H - 1, zB * .35, th.warm ? 0xffd2a0 : 0xffe8c8, 140, 38], [Wd / 4, H - 1, zB * .35, th.warm ? 0xffd2a0 : 0xffe8c8, 140, 38], [0, scrCY, zS + 6, 0xffffff, 0, 46], [0, H - 1.5, zB - 3, 0xffe8c8, 70, 30]]);
  info.glow = L[2];
}

// Koltuk yerleşimi (seviye / market yükseltmesine göre yeniden kurulur)
W.layoutSeats = (id, upg, cap) => {
  const info = W.salons[id], def = info.def, g = W.regions[info.reg], th = THEMES[def.theme];
  info.inst.forEach(m => { g.remove(m); m.dispose(); }); info.inst = [];
  W.sits = W.sits.filter(s => s.salon !== id);
  const seats = [], rowsN = def.rows;
  for (let i = 0; i < rowsN; i++) {
    let type = def.seat, per = def.per, sp = def.sp;
    if (id === 1 && upg.vipRow && i === 0) { type = 'vip'; sp = 1.3; per = Math.floor(def.per * def.sp / sp); }
    if (id === 1 && upg.couple && i === rowsN - 1) { type = 'couple'; sp = 1.9; per = Math.floor(def.per * def.sp / sp); }
    const r = info.rows[i];
    for (let j = 0; j < per; j++) { const x = (j - (per - 1) / 2) * sp; seats.push({ type, x, z: r.z, y: r.y, row: i, special: type !== def.seat, pref: Math.abs(i - rowsN * .55) * 1.3 + Math.abs(x) * .3 }); }
  }
  seats.sort((a, b) => (b.special - a.special) || a.pref - b.pref);
  let people = 0; seats.forEach(s => { s.on = people < cap; people += s.type === 'couple' ? 2 : 1; });
  const mats = t => {
    const fab = t === 'vip' ? std('#2b1c14', .42, .05, { envMap: ENV, envMapIntensity: .3 }) : std(th.fab, .85, 0, { emissive: th.fab, emissiveIntensity: .12 });
    return [fab, std(th.frame, .4, .5, { envMap: ENV, envMapIntensity: .4 }), MAT.neonB];
  };
  ['std', 'vip', 'couple'].forEach(t => {
    const list = seats.filter(s => s.type === t); if (!list.length) return;
    const on = list.filter(s => s.on), off = list.filter(s => !s.on), geo = seatGeo(t), m4 = new T.Matrix4();
    if (on.length) { const im = new T.InstancedMesh(geo, mats(t), on.length); on.forEach((s, i) => { m4.makeTranslation(s.x, s.y, s.z); im.setMatrixAt(i, m4); }); g.add(im); info.inst.push(im); }
    if (off.length) { const im = new T.InstancedMesh(geo, GHOST, off.length); off.forEach((s, i) => { m4.makeTranslation(s.x, s.y, s.z); im.setMatrixAt(i, m4); }); g.add(im); info.inst.push(im); }
  });
  // VIP lamba masaları
  if (seats.some(s => s.type === 'vip')) {
    const vipRows = [...new Set(seats.filter(s => s.type === 'vip').map(s => s.row))];
    const tm = new T.InstancedMesh(new T.CylinderGeometry(.16, .18, .55, 14), std('#1a110a', .4, .3), 60), lm = new T.InstancedMesh(new T.CylinderGeometry(.09, .12, .16, 14), dimmer('#ffcc88', 2, id), 60); let n = 0;
    vipRows.forEach(rw => { const rs = seats.filter(s => s.row === rw && s.type === 'vip').sort((a, b) => a.x - b.x); for (let k = 0; k < rs.length - 1 && n < 60; k++) { const x = (rs[k].x + rs[k + 1].x) / 2; tm.setMatrixAt(n, new T.Matrix4().makeTranslation(x, rs[k].y + .275, rs[k].z + .15)); lm.setMatrixAt(n, new T.Matrix4().makeTranslation(x, rs[k].y + .7, rs[k].z + .15)); n++; } });
    tm.count = lm.count = n; g.add(tm, lm); info.inst.push(tm, lm);
  }
  // çarpışma (koltuk sıraları) ve oturma noktaları
  const reg = info.reg; W.col[reg] = (W.col[reg] || []).filter(c => !c.seat);
  for (let i = 0; i < rowsN; i++) {
    const rs = seats.filter(s => s.row === i); if (!rs.length) continue;
    const xs = rs.map(s => s.x), half = rs[0].type === 'couple' ? .8 : rs[0].type === 'vip' ? .5 : .4, back = rs[0].type === 'vip' ? .85 : .55, front = rs[0].type === 'vip' ? .95 : .3;
    W.col[reg].push({ seat: true, x0: info.X0 + Math.min(...xs) - half, x1: info.X0 + Math.max(...xs) + half, z0: info.rows[i].z - front, z1: info.rows[i].z + back });
  }
  seats.filter(s => s.on).forEach(s => {
    const offs = s.type === 'couple' ? [-.34, .34] : [0], rec = s.type === 'vip';
    offs.forEach(o => W.sits.push({ region: reg, salon: id, kind: s.type, x: info.X0 + s.x + o, z: s.z + (rec ? .12 : .1), y: s.y + (rec ? .52 : .5), ry: Math.PI, recline: rec, row: s.row, fx: info.X0 + s.x + o, fz: s.z - (rec ? 1.1 : .72), taken: null, active: true }));
  });
  info.capacity = Math.min(cap, people); info.maxPeople = people;
  return people;
};

// =========================================================
//  KONTROL ODASI (Salon 1'in arkasında, yüksekte)
// =========================================================
function buildControl() {
  const s1 = W.salons[1], g = region('control'), X0 = s1.X0, zB = s1.zB, Fy = s1.Fy, RG = 'control';
  g.position.set(X0, 0, 0);
  const z0 = zB + .4, z1 = zB + 8.4, x0 = -8, x1 = 8, H = 4.2;
  W.floorFn.control = () => Fy;
  W.walkFn.control = (x, z) => { const lx = x - X0; return lx > x0 + .4 && lx < x1 - .4 && z > z0 + .35 && z < z1 - .35; };
  W.camBox.control = v => { v.x = PV.clamp(v.x, X0 + x0 + .3, X0 + x1 - .3); v.z = PV.clamp(v.z, z0 + .25, z1 - .25); v.y = PV.clamp(v.y, Fy + .5, Fy + H - .3); };
  const zc = (z0 + z1) / 2;
  plane(g, 16, 8, 0, Fy, zc, std('#ffffff', .4, .2, { map: texCarpet('#0a0d0c', 'rgba(57,255,127,.08)'), envMap: ENV, envMapIntensity: .2 }), -Math.PI / 2);
  plane(g, 16, 8, 0, Fy + H, zc, std('#060908', .9), Math.PI / 2);
  const foam = (() => { const [c, x] = PV.canvas(256, 256); x.fillStyle = '#0c1210'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X1 = i * 64, Y1 = j * 64, gg = x.createLinearGradient(X1, Y1, X1 + 64, Y1 + 64); gg.addColorStop(0, '#16201c'); gg.addColorStop(1, '#050806'); x.fillStyle = gg; x.beginPath(); x.moveTo(X1 + 32, Y1 + 4); x.lineTo(X1 + 60, Y1 + 32); x.lineTo(X1 + 32, Y1 + 60); x.lineTo(X1 + 4, Y1 + 32); x.fill(); } return std('#ffffff', 1, 0, { map: PV.tex(c, [6, 2]) }); })();
  box(g, .3, H, 8.4, x0 - .15, Fy + H / 2, zc, foam); box(g, .3, H, 8.4, x1 + .15, Fy + H / 2, zc, foam); box(g, 16.6, H, .3, 0, Fy + H / 2, z1 + .15, foam);
  box(g, 16, .1, .1, 0, Fy + H - .05, z0 + .05, MAT.neon); box(g, .08, .08, 8, x0 + .05, Fy + .05, zc, MAT.neonS); box(g, .08, .08, 8, x1 - .05, Fy + .05, zc, MAT.neonS);
  // konsol masası (yay şeklinde)
  const [cc, cx] = PV.canvas(1024, 256); W.consoleCanvas = [cc, cx];
  const drawConsole = (t, on) => { cx.fillStyle = '#060b09'; cx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 16; i++) { cx.fillStyle = '#121b17'; cx.fillRect(30 + i * 34, 40, 10, 170); const v = .5 + .5 * Math.sin(t * (on ? 3 : .3) + i); cx.fillStyle = '#39ff7f'; cx.fillRect(22 + i * 34, 60 + v * 120, 26, 14); }
    for (let i = 0; i < 24; i++) { cx.fillStyle = (Math.sin(t * 4 + i * 1.7) > .3) ? ['#39ff7f', '#ffd166', '#ff3d9a', '#3ef2ff'][i % 4] : '#1a2420'; cx.beginPath(); cx.arc(620 + (i % 8) * 48, 60 + (i / 8 | 0) * 60, 15, 0, 7); cx.fill(); }
    cx.strokeStyle = '#39ff7f'; cx.lineWidth = 3; cx.beginPath(); for (let i = 0; i < 120; i++) cx.lineTo(600 + i * 3.3, 230 - Math.abs(Math.sin(t * 5 + i * .3)) * (on ? 40 : 6)); cx.stroke(); };
  drawConsole(0, false); const consoleT = PV.tex(cc);
  const desk = new T.Group(); desk.position.set(.5, Fy, z0 + 1.0); g.add(desk);
  [[-2.9, .28], [0, 0], [2.9, -.28]].forEach(([x, r]) => { const seg = new T.Group(); seg.position.x = x; seg.rotation.y = r; desk.add(seg);
    box(seg, 2.9, .82, 1.0, 0, .41, 0, MAT.counter, .08); const tp = box(seg, 2.9, .06, .8, 0, .88, -.04, std('#ffffff', .4, .2, { map: consoleT, emissive: '#ffffff', emissiveMap: consoleT, emissiveIntensity: 1.4 })); tp.rotation.x = .28; box(seg, 2.92, .04, .04, 0, .82, .5, MAT.neonB); });
  W.anims.push((dt, t, ctx) => { if (ctx.region !== 'control') return; drawConsole(t, ctx.playing); consoleT.needsUpdate = true; });
  addCol(RG, X0 - 4.4, X0 + 5.4, z0 - .2, z0 + 1.75);
  inter({ region: RG, x: X0 + .5, z: z0 + 2.45, r: 1.7, kind: 'console' });
  // koltuk
  const ch = new T.Group(); ch.position.set(X0 + .5, Fy, z0 + 2.2); g.add(ch);
  cyl(ch, .3, .3, .03, 0, .05, 0, MAT.metal, 5); cyl(ch, .03, .03, .45, 0, .28, 0, MAT.chrome, 8); box(ch, .6, .12, .55, 0, .52, 0, std('#111', .5), .05); box(ch, .58, .75, .1, 0, .95, .28, std('#111', .5), .05); box(ch, .6, .04, .12, 0, 1.32, .28, MAT.neon);
  // projektör
  const pj = new T.Group(); pj.position.set(-5, Fy, z0 + 1.0); g.add(pj);
  cyl(pj, .45, .55, 1.0, 0, .5, 0, MAT.metal, 20); box(pj, 1.0, .75, 1.7, 0, 1.38, 0, std('#1a201d', .35, .8, { envMap: ENV }), .12);
  const lens = cyl(pj, .18, .22, .5, 0, 1.4, -1.05, MAT.chrome, 20); lens.rotation.x = Math.PI / 2; cyl(pj, .15, .15, .02, 0, 1.4, -1.31, glowC('#fff6d0', 1), 20).rotation.x = Math.PI / 2;
  const reels = []; [-.45, .55].forEach(z => { const rl = new T.Group(); rl.position.set(0, 2.35, z); pj.add(rl); const disc = cyl(rl, .58, .58, .06, 0, 0, 0, MAT.chrome, 32); disc.rotation.z = Math.PI / 2; for (let k = 0; k < 3; k++) { const sp = box(rl, .08, 1.0, .1, .04, 0, 0, MAT.black); sp.rotation.x = k * Math.PI / 3; } cyl(rl, .12, .12, .1, 0, 0, 0, MAT.neonB, 16).rotation.z = Math.PI / 2; reels.push(rl); });
  box(pj, .04, .6, .02, .06, 2.05, .05, MAT.black);
  addCol(RG, X0 - 5.75, X0 - 4.25, z0 - .2, z0 + 2.0);
  W.anims.push((dt, t, ctx) => { if (ctx.playing) reels.forEach(r => r.rotation.x -= dt * 3.5); });
  // monitör duvarı (CCTV)
  W.cctv = [];
  const mon = (i, z, y, label) => {
    const fr = box(g, .14, 1.0, 1.7, x1 - .12, y, z, MAT.black, .05);
    const rt = new T.WebGLRenderTarget(384, 216); rt.texture.colorSpace = T.SRGBColorSpace;
    const scm = new T.MeshBasicMaterial({ map: i === 3 ? null : rt.texture, color: new T.Color(.85, 1, .9) });
    const scp = plane(g, 1.58, .89, x1 - .2, y, z, scm, 0, -Math.PI / 2);
    const [oc, ox] = PV.canvas(384, 216), ot = PV.tex(oc); plane(g, 1.58, .89, x1 - .21, y, z, new T.MeshBasicMaterial({ map: ot, transparent: true, depthWrite: false }), 0, -Math.PI / 2);
    W.cctv.push({ rt, mat: scm, oc, ox, ot, label, i });
  };
  mon(0, z0 + 2.2, Fy + 2.45, 'CAM 01 · LOBİ'); mon(1, z0 + 4.0, Fy + 2.45, 'CAM 02 · KORİDOR'); mon(2, z0 + 2.2, Fy + 1.4, 'CAM 03 · SALON 1'); mon(3, z0 + 4.0, Fy + 1.4, 'PROGRAM');
  addCol(RG, X0 + x1 - .5, X0 + x1, z0 + 1, z0 + 5);
  W.cctvCams = [
    (() => { const c = new T.PerspectiveCamera(62, 16 / 9, .2, 120); c.position.set(20, 8, 33); c.lookAt(0, 1, 14); return { c, reg: 'lobby' }; })(),
    (() => { const c = new T.PerspectiveCamera(58, 16 / 9, .2, 120); c.position.set(7.5, 6.2, -1); c.lookAt(-1, .5, -40); return { c, reg: 'lobby' }; })(),
    (() => { const c = new T.PerspectiveCamera(64, 16 / 9, .2, 120); c.position.set(X0 + s1.def.Wd / 2 - 1.2, s1.H - 1.4, s1.zS + 2.5); c.lookAt(X0 - 2, 1.5, s1.zB * .55); return { c, reg: 's1' }; })(),
  ];
  // raf, sunucu, hologram, market terminali
  for (let k = 0; k < 3; k++) { box(g, .5, .04, 3, x0 + .3, Fy + 1 + k * .75, z0 + 4.5, MAT.metal); for (let n = 0; n < 5; n++) { const cn = cyl(g, .22, .22, .09, x0 + .3, Fy + 1.24 + k * .75, z0 + 3.35 + n * .58, n === 2 && k === 1 ? MAT.neonS : n % 2 ? MAT.chrome : MAT.metal, 24); cn.rotation.z = Math.PI / 2; } }
  addCol(RG, X0 + x0, X0 + x0 + .6, z0 + 2.9, z0 + 6.1);
  const rack = new T.Group(); rack.position.set(x0 + .7, Fy, z1 - .8); g.add(rack); box(rack, .9, 2.3, .9, 0, 1.15, 0, MAT.black, .06);
  const leds = []; for (let i = 0; i < 24; i++) leds.push(box(rack, .04, .04, .04, .46, .4 + (i / 4 | 0) * .3, -.3 + (i % 4) * .2, i % 3 ? MAT.neonB : MAT.red));
  W.anims.push((dt, t, ctx) => { if (ctx.region === 'control') leds.forEach((l, i) => l.visible = Math.sin(t * (3 + i % 5) + i * 9) > -.2); });
  addCol(RG, X0 + x0, X0 + x0 + 1.25, z1 - 1.3, z1);
  const holo = new T.Group(); holo.position.set(-3.6, Fy, z1 - 2.6); g.add(holo);
  cyl(holo, .55, .62, .5, 0, .25, 0, MAT.counter, 32); mesh(holo, new T.TorusGeometry(.56, .03, 6, 40), MAT.neonB, 0, .5, 0).rotation.x = Math.PI / 2;
  const [hc, hx] = PV.canvas(256, 256); W.holoCanvas = [hc, hx]; W.holoTex = PV.tex(hc);
  const hp = plane(holo, 1.2, 1.2, 0, 1.55, 0, new T.MeshBasicMaterial({ map: W.holoTex, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, color: new T.Color(1.6, 1.6, 1.6) }));
  const hr = mesh(holo, new T.TorusGeometry(.7, .015, 6, 60), MAT.neon, 0, 1.55, 0);
  glowSprite(holo, 0, 1.1, 0, 2.5, null, .25);
  W.anims.push((dt, t) => { hp.rotation.y = t * .8; hr.rotation.x = Math.PI / 2 + Math.sin(t) * .4; hr.rotation.y = t; hp.position.y = 1.55 + Math.sin(t * 1.5) * .06; });
  addCol(RG, X0 - 4.3, X0 - 2.9, z1 - 3.3, z1 - 1.9);
  inter({ region: RG, x: X0 - 3.6, z: z1 - 1.5, r: 1.4, kind: 'holo' });
  const mk = new T.Group(); mk.position.set(3.2, Fy, z1 - .05); g.add(mk);
  const [mc, mx] = PV.canvas(512, 320); { const gg = mx.createLinearGradient(0, 0, 0, 320); gg.addColorStop(0, '#0a2a18'); gg.addColorStop(1, '#020805'); mx.fillStyle = gg; mx.fillRect(0, 0, 512, 320); mx.fillStyle = '#39ff7f'; mx.font = `900 54px ${PV.FD}`; mx.textAlign = 'center'; mx.fillText('MARKET', 256, 110); mx.font = '80px sans-serif'; mx.fillText('🛒', 256, 220); mx.font = `700 24px ${PV.FB}`; mx.fillStyle = '#cfe'; mx.fillText('Koltuk · VIP · Dekor · Şov', 256, 284); }
  box(mk, 1.9, 1.25, .1, 0, 1.75, -.05, MAT.black, .05); plane(mk, 1.8, 1.12, 0, 1.75, -.11, new T.MeshBasicMaterial({ map: PV.tex(mc), color: new T.Color(.95, .95, .95) }), 0, Math.PI);
  box(mk, 1.94, .05, .12, 0, 2.39, -.06, MAT.neonB);
  inter({ region: RG, x: X0 + 3.2, z: z1 - 1.2, r: 1.3, kind: 'market' });
  // GÖSTERİMDE tabelası, saat, çıkış kapısı
  W.onAirIn = sign(g, '● GÖSTERİMDE', 0, Fy + 3.45, z0 + .08, 0, .45, { tint: '#ff3344', mul: 2.6 }); W.onAirIn.visible = false;
  const [kc2, kx2] = PV.canvas(256, 256); W.clock = [kc2, kx2, PV.tex(kc2)];
  plane(g, .9, .9, x0 + .02, Fy + 3.0, z0 + 1.6, new T.MeshBasicMaterial({ map: W.clock[2], transparent: true }), 0, Math.PI / 2);
  const ex = new T.Group(); ex.position.set(5.6, Fy, z1 - .02); ex.rotation.y = Math.PI; g.add(ex);
  plane(ex, 1.8, 2.9, 0, 1.45, 0, std('#0b1210', .3, .5, { envMap: ENV })); box(ex, 2.1, .08, .08, 0, 2.95, .03, MAT.neonB); box(ex, .08, 2.95, .08, -.95, 1.48, .03, MAT.neonB); box(ex, .08, 2.95, .08, .95, 1.48, .03, MAT.neonB);
  sign(ex, 'ÇIKIŞ · KORİDOR', 0, 3.3, .02, 0, .3, { neon: true });
  inter({ region: RG, x: X0 + 5.6, z: z1 - 1.0, r: 1.3, kind: 'ctrlexit' });
  W.ctrlSpawn = { x: X0 + 2.6, z: z0 + 4.4, ry: Math.PI };
  const lamp = new T.Group(); lamp.position.set(3.6, Fy + .88, z0 + .7); g.add(lamp); cyl(lamp, .12, .14, .04, 0, .02, 0, MAT.metal, 16); const arm = cyl(lamp, .015, .015, .55, 0, .3, 0, MAT.metal, 6); cyl(lamp, .02, .14, .16, 0, .6, -.08, MAT.warm, 16);
  lights('control', g, [0xc8ffe0, 0x050806, .5], [[0, Fy + 3.6, zc + 1, 0xffe2c0, 30, 14], [-5, Fy + 2.6, z0 + 2.5, 0x9fffc8, 14, 9], [6, Fy + 3, zc, 0xd0e8ff, 14, 10], [3.6, Fy + 1.4, z0 + .9, 0xffc880, 6, 4]]);
}

// =========================================================
//  ÇALIŞMA ZAMANI
// =========================================================
W.blocked = (reg, x, z, r = .34) => {
  const wf = W.walkFn[reg]; if (wf && !wf(x, z)) return true;
  const L = W.col[reg]; if (L) for (const c of L) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
  return false;
};
W.floorY = (reg, x, z) => (W.floorFn[reg] ? W.floorFn[reg](x, z) : 0);
W.clampCam = (reg, v) => { const f = W.camBox[reg]; if (f) f(v); };

// oda durumunu sahneye uygula
W.applyRoom = (room, opts = {}) => {
  const lv = W.level = room.level, upg = room.upg || {};
  // seviye dekorları
  for (let i = 1; i <= 6; i++) { const s = W.salons[i]; if (!s) continue; Object.entries(s.decor).forEach(([k, grp]) => { grp.visible = i === 1 ? lv >= +k : (i === 4 || i === 2 ? +k <= 4 : +k === 2); }); }
  W.salons[1].stars.visible = !!upg.stars || lv >= 5;
  W.carpet.visible = !!upg.carpet;
  // kapasite / koltuk düzeni (Salon 1)
  const cap = 20 + (lv - 1) * 5 + (upg.seats || 0) * 5, key = [cap, !!upg.vipRow, !!upg.couple].join();
  if (W._s1key !== key) { W._s1key = key; W.layoutSeats(1, upg, cap); }
  if (upg.neon && W._neon !== upg.neon) { W._neon = upg.neon; W.setNeon(PV.NEONS[upg.neon] || PV.NEONS.green); }
  // salon durumları
  const sc = room.screen || {}, playing = !!(sc.kind && sc.playing);
  for (let i = 1; i <= 6; i++) {
    const s = W.salons[i], active = sc.salon === i, unlocked = W.salonUnlocked(room, i);
    s.screening = active && !!sc.kind; s.playing = active && playing; s.brk = active && !!room.brk;
    s.curtainT = s.screening ? 1 : (active && room.curtain ? 1 : 0);
    s.beamT = s.playing ? 1 : 0;
    const L = active ? room.light : 'open';
    s.lightT = L === 'open' ? (active ? 1 : .8) : L === 'dim' ? .28 : .03;
    const dOpen = active ? room.doors : true; s.doorT = dOpen ? 1 : 0;
    const cd = W.cdoors[i]; cd.target = unlocked && dOpen ? 1 : 0; cd.unlocked = unlocked; cd.lock.visible = !unlocked;
    drawDoorStatus(cd, room, i, unlocked, active && !!sc.kind, playing && active);
    s.mode = s.brk ? 'break' : s.screening ? (sc.kind === 'yt' ? 'yt' : 'video') : 'idle';
    s.title = sc.title;
  }
  W.onAir.visible = W.onAirIn.visible = playing;
  W.keypad.material.color.set(playing ? '#ff3344' : '#39ff7f').multiplyScalar(2);
  W.room = room; drawBoard(room); drawHolo(room);
};
W.salonUnlocked = (room, i) => { const u = SALONS[i].unlock; return typeof u === 'number' ? room.level >= u : !!(room.upg && room.upg[u]); };
function drawDoorStatus(cd, room, i, unlocked, scr, playing) {
  const x = cd.sx, k = [unlocked, scr, playing, room.screen && room.screen.title, room.level].join();
  if (cd._k === k) return; cd._k = k;
  x.clearRect(0, 0, 512, 128); x.fillStyle = '#030805'; x.fillRect(0, 0, 512, 128); x.textBaseline = 'middle';
  const col = !unlocked ? '#ff4d5e' : playing ? '#ff3d9a' : scr ? '#ffd166' : '#39ff7f';
  x.fillStyle = col; x.beginPath(); x.arc(40, 64, 14, 0, 7); x.fill();
  x.font = `900 34px ${PV.FD}`; x.fillText(!unlocked ? 'KİLİTLİ' : playing ? 'GÖSTERİMDE' : scr ? 'BEKLEMEDE' : 'AÇIK', 70, 46);
  x.font = `700 24px ${PV.FB}`; x.fillStyle = '#cfe';
  const u = SALONS[i].unlock;
  x.fillText(!unlocked ? (typeof u === 'number' ? `Seviye ${u}'te açılır` : 'Marketten açılır') : scr ? (room.screen.title || 'Film') : SALONS[i].sub + ' salonu', 70, 92, 430);
  cd.st.needsUpdate = true;
}
function drawBoard(room) {
  const [c, x] = W.boardTex, now = new Date(), k = [room.level, room.screen && room.screen.salon, room.screen && room.screen.title, room.screen && room.screen.playing, now.getMinutes()].join();
  if (W._bk === k) return; W._bk = k;
  x.fillStyle = '#020805'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#39ff7f'; x.font = `900 48px ${PV.FD}`; x.fillText('SEANSLAR', 36, 70);
  x.textAlign = 'right'; x.fillStyle = '#ffd166'; x.font = `800 40px ${PV.FD}`; x.fillText(now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), 990, 70); x.textAlign = 'left';
  for (let i = 1; i <= 6; i++) {
    const y = 110 + (i - 1) * 66, un = W.salonUnlocked(room, i), sc = room.screen && room.screen.salon === i && room.screen.kind;
    x.fillStyle = i % 2 ? 'rgba(57,255,127,.06)' : 'rgba(0,0,0,0)'; x.fillRect(20, y, 984, 60);
    x.fillStyle = un ? '#eafff3' : '#4a5a52'; x.font = `800 30px ${PV.FD}`; x.fillText('S' + i, 40, y + 42);
    x.font = `700 30px ${PV.FB}`; x.fillText(sc ? (room.screen.title || 'Özel gösterim') : FILMS[(i + 1) % FILMS.length].t, 130, y + 42, 560);
    x.font = `800 28px ${PV.FD}`; x.fillStyle = !un ? '#ff4d5e' : sc ? (room.screen.playing ? '#ff3d9a' : '#ffd166') : '#39ff7f';
    x.fillText(!un ? 'KİLİTLİ' : sc ? (room.screen.playing ? '● ŞİMDİ' : 'BEKLİYOR') : ['19:30', '20:15', '21:00', '21:45', '22:30', '23:15'][i - 1], 760, y + 42);
  }
  W.boardTexT.needsUpdate = true;
}
function drawHolo(room) {
  const [c, x] = W.holoCanvas, k = room.level + '|' + JSON.stringify(room.stats); if (W._hk === k) return; W._hk = k;
  x.clearRect(0, 0, 256, 256); x.textAlign = 'center'; x.fillStyle = '#39ff7f'; x.font = `900 120px ${PV.FD}`; x.fillText(String(room.level), 128, 150);
  x.font = `800 22px ${PV.FD}`; x.fillText('SEVİYE', 128, 190);
  x.strokeStyle = '#39ff7f'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 118, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (PV.levelProgress ? PV.levelProgress(room) : 0)); x.stroke();
  W.holoTex.needsUpdate = true;
}
W.setNeon = hex => { W.neonHex = hex; const c = new T.Color(hex); NEON.forEach(n => { if (n.tex) return; if (n.sprite) n.m.color.copy(c); else n.m.color.copy(c).multiplyScalar(n.mul); }); GHOST.color.copy(c).multiplyScalar(.5); };

// video kaynağı
W.setVideo = el => { if (!W.vidTex) { W.vidTex = new T.VideoTexture(el); W.vidTex.colorSpace = T.SRGBColorSpace; } return W.vidTex; };
W.videoReady = false;
W.glowColor = new T.Color(1, 1, 1);

// CCTV
let cctvI = 0;
W.renderCCTV = () => {
  const cam = W.cctvCams[cctvI % 3], mon = W.cctv[cctvI % 3]; cctvI++;
  const vis = {}; for (const [k, g] of Object.entries(W.regions)) { vis[k] = g.visible; g.visible = k === cam.reg || (cam.reg === 'lobby' && k === 'corr'); }
  R.setRenderTarget(mon.rt); R.render(S, cam.c); R.setRenderTarget(null);
  for (const [k, g] of Object.entries(W.regions)) g.visible = vis[k];
};
function drawCCTVOverlay(t) {
  const time = new Date().toLocaleTimeString('tr-TR');
  W.cctv.forEach(m => { const x = m.ox; x.clearRect(0, 0, 384, 216); x.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < 216; y += 3) x.fillRect(0, y, 384, 1);
    x.font = `800 15px ${PV.FD}`; x.fillStyle = '#e8fff2'; x.fillText(m.label, 12, 22); x.textAlign = 'right'; x.fillText(time, 372, 22); x.textAlign = 'left';
    if (Math.floor(t * 2) % 2) { x.fillStyle = '#ff3344'; x.beginPath(); x.arc(16, 200, 6, 0, 7); x.fill(); x.fillStyle = '#ff7a85'; x.fillText('REC', 28, 205); }
    x.strokeStyle = 'rgba(57,255,127,.5)'; x.lineWidth = 2; x.strokeRect(3, 3, 378, 210); m.ot.needsUpdate = true; });
}
function drawClock() {
  const [c, x, t] = W.clock, d = new Date(); x.clearRect(0, 0, 256, 256); x.translate(128, 128);
  x.fillStyle = '#050a07'; x.beginPath(); x.arc(0, 0, 120, 0, 7); x.fill(); x.strokeStyle = '#39ff7f'; x.lineWidth = 6; x.stroke();
  for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); x.fillStyle = '#39ff7f'; x.fillRect(-3, -110, 6, 18); x.restore(); }
  const hand = (a, l, w, c2) => { x.save(); x.rotate(a); x.strokeStyle = c2; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 12); x.lineTo(0, -l); x.stroke(); x.restore(); };
  hand((d.getHours() % 12 + d.getMinutes() / 60) * Math.PI / 6, 60, 8, '#eafff3'); hand(d.getMinutes() * Math.PI / 30, 90, 5, '#eafff3'); hand(d.getSeconds() * Math.PI / 30, 96, 2, '#ff3d9a');
  x.setTransform(1, 0, 0, 1, 0, 0); t.needsUpdate = true;
}
function drawTrailers(t) {
  W.trailerCanvases.forEach(([c, x], i) => {
    const f = FILMS[(Math.floor(t / 6) + i * 3) % FILMS.length], k = (t % 6) / 6, [a, b, col] = f.p;
    const g = x.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 512, 288);
    x.save(); x.globalAlpha = .9; x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 40; x.beginPath(); x.arc(256 + Math.sin(t * .7 + i) * 120, 140 + Math.cos(t * .5) * 30, 50 + k * 40, 0, 7); x.fill(); x.restore();
    for (let j = 0; j < 30; j++) { x.fillStyle = `rgba(255,255,255,${.2 + .2 * Math.sin(t * 3 + j)})`; x.fillRect((j * 97 + t * 60 * (1 + j % 3)) % 512, (j * 53) % 288, 2, 2); }
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, 512, 34); x.fillRect(0, 254, 512, 34);
    x.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 2); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `900 40px ${PV.FD}`; x.shadowColor = col; x.shadowBlur = 18; x.fillText(f.t, 256, 160); x.shadowBlur = 0;
    x.font = `700 16px ${PV.FB}`; x.fillText(k < .5 ? 'FRAGMAN' : 'ÇOK YAKINDA · POPCORNVERSE', 256, 196); x.globalAlpha = 1; x.textAlign = 'left';
    W.trailerTex[i].needsUpdate = true;
  });
}

// her kare
let accT = 0, acc2 = 0;
const tmpV = new T.Vector3();
W.update = (dt, t, ctx) => {
  const reg = ctx.region;
  for (const a of W.anims) a(dt, t, ctx);
  accT += dt; acc2 += dt;
  if (acc2 > .5) { acc2 = 0; if (reg === 'control') { drawCCTVOverlay(t); drawClock(); } if (W.room) drawBoard(W.room); }
  if (reg === 'lobby' && accT > .08) { accT = 0; drawTrailers(t); }
  // koridor kapıları
  for (let i = 1; i <= 6; i++) { const d = W.cdoors[i], want = d.pulse > 0 ? 1 : d.target; d.pulse -= dt; const o0 = d.open; d.open = PV.damp(d.open, want, 5, dt); d.pl.position.x = -.8 - d.open * 1.55; d.pr.position.x = .8 + d.open * 1.55; if (Math.abs(o0 - want) > .5 && Math.abs(d.open - want) < .5 && reg === 'lobby') PV.sfx.door(); }
  // salonlar
  for (let i = 1; i <= 6; i++) {
    const s = W.salons[i]; const vis = W.regions[s.reg].visible;
    s.light = PV.damp(s.light, s.lightT, 1.6, dt); s.curtain = PV.damp(s.curtain, s.curtainT, 1.1, dt); s.beam = PV.damp(s.beam, s.beamT, 2, dt);
    const dO = s.door.open = PV.damp(s.door.open, s.door.pulse > 0 ? 1 : s.doorT ?? 1, 4, dt); s.door.pulse = (s.door.pulse || 0) - dt;
    if (!vis) continue;
    s.door.pl.position.x = -.65 - dO * 1.25; s.door.pr.position.x = .65 + dO * 1.25;
    const Lr = W.lightsOf[s.reg], l = s.light; Lr.hemi.intensity = Lr.base[0] * l; Lr.pts[0].intensity = Lr.base[1] * l * l; Lr.pts[1].intensity = Lr.base[2] * l * l; Lr.pts[3].intensity = Lr.base[4] * l * l;
    const vidOn = s.mode === 'video' && W.videoReady;
    Lr.pts[2].intensity = s.screening ? (s.mode === 'video' ? 70 : 40) * (1 - l * .6) * Math.max(.15, s.curtain) : 0;
    if (vidOn) Lr.pts[2].color.lerp(W.glowColor, .1); else Lr.pts[2].color.set(s.mode === 'yt' ? 0xff6070 : 0xc8ffe0);
    const c = s.curtains, sc0 = 1 - .84 * s.curtain; c.cL.scale.x = c.cR.scale.x = sc0; c.cL.position.x = -c.outer + c.cw * sc0 / 2; c.cR.position.x = c.outer - c.cw * sc0 / 2;
    s.beamMat.uniforms.uOp.value = s.beam * (.06 + .2 * (1 - l)); s.beamMat.uniforms.uT.value = t; s.flare.material.opacity = s.beam * .9;
    const D = s.dust; D.pts.material.opacity = s.beam * .7 * (1 - l * .7);
    if (s.beam > .02) { const a = D.pts.geometry.attributes.position.array; D.d.forEach((q, k) => { q[0] = (q[0] + dt * .004 * (1 + q[3])) % 1; const tt = q[0]; tmpV.copy(D.P).lerp(D.C, tt); a[k * 3] = tmpV.x + q[1] * D.sw * tt * .9; a[k * 3 + 1] = tmpV.y + q[2] * D.sh * tt * .9 + Math.sin(t * .5 + k) * .05; a[k * 3 + 2] = tmpV.z; }); D.pts.geometry.attributes.position.needsUpdate = true; }
    s.starM.uniforms.uT.value = t;
    const want = s.mode === 'video' ? (W.videoReady && W.vidTex ? W.vidTex : s.idleTex) : s.mode === 'yt' ? ytTex : s.mode === 'break' ? brTex : s.idleTex;
    if (s.screenMat.map !== want) { s.screenMat.map = want; s.screenMat.needsUpdate = true; }
    if (s.mode === 'yt') drawYT(s.title, t); if (s.mode === 'break') drawBreak(t);
  }
  DIMMERS.forEach(d => { const s = W.salons[d.salon], l = s ? Math.max(.04, s.light) : 1; d.m.color.copy(d.c).multiplyScalar(d.mul * l); });
  // program monitörü
  if (reg === 'control' && W.cctv) { const pm = W.cctv[3].mat, w = W.salons[1].screenMat.map; if (pm.map !== w) { pm.map = w; pm.needsUpdate = true; } }
};
})();
