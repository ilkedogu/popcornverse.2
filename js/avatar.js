/* =========================================================
   avatar.js — Stilize karakterler (kadın / erkek), personel üniforması,
   yüz ifadeleri, animasyonlar ve eldeki eşyalar
   ========================================================= */
(() => {
'use strict';
const PV = window.PV, T = THREE, X = THREEX;
const GC = new Map(), MC = new Map();
const geo = (k, f) => { let g = GC.get(k); if (!g) { g = f(); GC.set(k, g); } return g; };
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); let m = MC.get(k); if (!m) { m = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .62, metalness: 0 }, o)); MC.set(k, m); } return m; };
const basic = (c, mul = 1) => { const k = 'B' + c + mul; let m = MC.get(k); if (!m) { m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(mul), toneMapped: false }); MC.set(k, m); } return m; };
const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); if (p) p.add(o); return o; };
const cap = (r, l) => geo(`cap${r}_${l}`, () => new T.CapsuleGeometry(r, l, 6, 14));
const sph = (r, w = 22, h = 16) => geo(`s${r}_${w}`, () => new T.SphereGeometry(r, w, h));
const rbox = (w, h, d, r = .02) => geo(`rb${w}_${h}_${d}_${r}`, () => new X.RoundedBoxGeometry(w, h, d, 3, r));
const cyl = (a, b, h, s = 20) => geo(`c${a}_${b}_${h}_${s}`, () => new T.CylinderGeometry(a, b, h, s));
const tor = (r, t, a = Math.PI * 2, s = 24) => geo(`t${r}_${t}_${a}`, () => new T.TorusGeometry(r, t, 8, s, a));
const lathe = (k, pts, seg = 28, ps = 0, pl = Math.PI * 2) => geo('L' + k, () => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg, ps, pl); g.scale(1, 1, .7); g.computeVertexNormals(); return g; });
const shade = (hex, amt) => { const c = new T.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, PV.clamp(hsl.l + amt / 100, 0, 1)); return '#' + c.getHexString(); };
PV.shade = shade;

// ---------- seçenekler ----------
const A = PV.Avatar = {
  SKIN: ['#ffe2c9', '#f4c9a3', '#e2aa80', '#c78858', '#9a623e', '#68402a'],
  HAIRC: ['#17110e', '#3d2415', '#6e4022', '#a8692f', '#e6c065', '#e9e4da', '#b0272f', '#2fd27a', '#7c5cff', '#ff7eb6'],
  EYES: ['#4a2f19', '#2f6fd6', '#2c9a58', '#8d5a2b', '#59616d', '#8e44ad'],
  CLOTH: ['#39ff7f', '#0f1714', '#f1f5f2', '#1f6feb', '#e63946', '#ff9f1c', '#9b5de5', '#ff5fa2', '#2a9d8f', '#264653', '#f1c40f', '#6c757d', '#8b5e3c', '#152457'],
  PANTS: ['#1f3a5f', '#2b2b2b', '#3a5a8c', '#5b4636', '#101010', '#6c757d', '#e9e4da', '#0f4a2a', '#7a1f2b'],
  SHOES: ['#f2f2f2', '#111111', '#39ff7f', '#e63946', '#1f6feb', '#8b5e3c'],
  HAIR: { f: [['long', 'Uzun'], ['pony', 'At kuyruğu'], ['bun', 'Topuz'], ['bob', 'Küt'], ['braids', 'Örgülü'], ['curly', 'Kıvırcık']],
          m: [['short', 'Kısa'], ['spiky', 'Dikleşik'], ['side', 'Yana taralı'], ['curly', 'Kıvırcık'], ['buzz', 'Asker tıraşı'], ['mohawk', 'Mohikan']] },
  TOP: { f: [['tee', 'Tişört'], ['hoodie', 'Kapüşonlu'], ['jacket', 'Ceket'], ['dress', 'Elbise'], ['sweater', 'Kazak']],
         m: [['tee', 'Tişört'], ['hoodie', 'Kapüşonlu'], ['jacket', 'Ceket'], ['shirt', 'Gömlek'], ['sweater', 'Kazak']] },
  BOTTOM: { f: [['jeans', 'Kot'], ['skirt', 'Etek'], ['shorts', 'Şort']], m: [['jeans', 'Kot'], ['pants', 'Kumaş'], ['shorts', 'Şort']] },
  ACC: { f: [['none', 'Yok'], ['glasses', 'Gözlük'], ['sun', 'Güneş gözlüğü'], ['beanie', 'Bere'], ['cap', 'Şapka'], ['phones', 'Kulaklık'], ['earrings', 'Küpe'], ['bow', 'Toka']],
         m: [['none', 'Yok'], ['glasses', 'Gözlük'], ['sun', 'Güneş gözlüğü'], ['beanie', 'Bere'], ['cap', 'Şapka'], ['phones', 'Kulaklık'], ['beard', 'Sakal']] },
};
A.randomLook = (g, r = Math.random) => {
  const p = a => a[r() * a.length | 0]; g = g || (r() < .5 ? 'f' : 'm');
  return { gender: g, skin: p(A.SKIN), hair: p(A.HAIR[g])[0], hairColor: r() < .82 ? p(A.HAIRC.slice(0, 6)) : p(A.HAIRC), eye: p(A.EYES),
    top: p(A.TOP[g])[0], topColor: p(A.CLOTH), bottom: p(A.BOTTOM[g])[0], bottomColor: p(A.PANTS), shoes: p(A.SHOES), acc: r() < .5 ? 'none' : p(A.ACC[g])[0] };
};
A.fix = l => {
  l = Object.assign(A.randomLook(l && l.gender), l || {});
  const g = l.gender === 'm' ? 'm' : 'f'; l.gender = g;
  const ok = (list, v) => list.some(o => o[0] === v);
  if (!ok(A.HAIR[g], l.hair)) l.hair = A.HAIR[g][0][0];
  if (!ok(A.TOP[g], l.top)) l.top = 'tee';
  if (!ok(A.BOTTOM[g], l.bottom)) l.bottom = 'jeans';
  if (!ok(A.ACC[g], l.acc)) l.acc = 'none';
  return l;
};

// ---------- yüz dokusu (ifadeler) ----------
const FC = new Map();
function faceTex(l, ex) {
  const k = [l.eye, l.hairColor, l.gender, ex].join('|'); if (FC.has(k)) return FC.get(k);
  const [c, x] = PV.canvas(256, 188), f = l.gender === 'f', EY = 82, EX = [86, 170], dark = '#2a1810';
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.fillStyle = f ? 'rgba(255,105,140,.34)' : 'rgba(255,120,110,.16)';
  [[56, 120], [200, 120]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 21, 11, 0, 0, 7); x.fill(); });
  if (ex === 'blink' || ex === 'happy') {
    x.strokeStyle = dark; x.lineWidth = 6.5;
    EX.forEach(e => { x.beginPath(); if (ex === 'blink') { x.moveTo(e - 18, EY + 4); x.quadraticCurveTo(e, EY + 11, e + 18, EY + 4); } else { x.moveTo(e - 18, EY + 8); x.quadraticCurveTo(e, EY - 14, e + 18, EY + 8); } x.stroke(); });
  } else {
    const b = ex === 'wow' ? 1.14 : 1;
    EX.forEach((e, i) => {
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(e, EY, 21 * b, 26 * b, 0, 0, 7); x.fill();
      const g = x.createRadialGradient(e - 2, EY, 2, e, EY + 3, 15 * b); g.addColorStop(0, shade(l.eye, 22)); g.addColorStop(1, shade(l.eye, -22));
      x.fillStyle = g; x.beginPath(); x.arc(e, EY + 4, 16 * b, 0, 7); x.fill();
      x.fillStyle = '#0a0604'; x.beginPath(); x.arc(e, EY + 5, 8 * b, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(e + 5, EY - 4, 4.8, 0, 7); x.fill(); x.beginPath(); x.arc(e - 5, EY + 9, 2.3, 0, 7); x.fill();
      x.strokeStyle = dark; x.lineWidth = f ? 6 : 4.5; x.beginPath(); x.ellipse(e, EY, 22 * b, 27 * b, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
      if (f) { const s = i ? 1 : -1; x.lineWidth = 3.5; x.beginPath(); x.moveTo(e + s * 17, EY - 12); x.lineTo(e + s * 26, EY - 19); x.moveTo(e + s * 11, EY - 18); x.lineTo(e + s * 17, EY - 27); x.stroke(); }
    });
  }
  // kaşlar
  x.strokeStyle = shade(l.hairColor, -8); x.lineWidth = f ? 5 : 7;
  const by = ex === 'wow' ? EY - 44 : EY - 36;
  EX.forEach((e, i) => { const s = i ? 1 : -1; x.beginPath(); if (ex === 'angry') { x.moveTo(e - s * 16, by + 8); x.lineTo(e + s * 16, by - 4); } else { x.moveTo(e - 16, by + 3); x.quadraticCurveTo(e, by - 6, e + 16, by + 3); } x.stroke(); });
  // burun
  x.strokeStyle = 'rgba(120,60,40,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(123, 112); x.quadraticCurveTo(128, 117, 133, 112); x.stroke();
  // ağız
  const mc = f ? '#b23a4c' : '#6b2a22';
  if (ex === 'happy') { x.fillStyle = '#5a1d18'; x.beginPath(); x.moveTo(108, 132); x.quadraticCurveTo(128, 160, 148, 132); x.closePath(); x.fill(); x.fillStyle = '#ff7f8f'; x.beginPath(); x.ellipse(128, 147, 9, 5, 0, 0, 7); x.fill(); }
  else if (ex === 'wow') { x.fillStyle = '#4a1612'; x.beginPath(); x.ellipse(128, 140, 9, 12, 0, 0, 7); x.fill(); }
  else { x.strokeStyle = mc; x.lineWidth = f ? 5.5 : 5; x.beginPath(); x.moveTo(113, 134); x.quadraticCurveTo(128, 145, 143, 134); x.stroke(); }
  const t = PV.tex(c); FC.set(k, t); return t;
}

// ---------- isim etiketi & konuşma balonu ----------
function labelTex(name, o) {
  const [c, x] = PV.canvas(512, 112);
  x.font = `800 44px ${PV.FB}`; const icon = o.icon || '', staffW = o.staff ? 186 : 0;
  const tw = Math.min(330, x.measureText(name).width), iw = icon ? 52 : 0, w = tw + iw + staffW + 54, X0 = (512 - w) / 2;
  x.fillStyle = 'rgba(4,10,7,.86)'; PV.rr(x, X0, 16, w, 80, 40); x.fill();
  x.strokeStyle = o.host ? '#ffd166' : 'rgba(57,255,127,.7)'; x.lineWidth = 4; x.stroke();
  let cx = X0 + 26;
  if (o.staff) { x.fillStyle = '#39ff7f'; PV.rr(x, cx - 10, 28, 178, 56, 28); x.fill(); x.fillStyle = '#03200f'; x.font = `900 24px ${PV.FD}`; x.textBaseline = 'middle'; x.fillText('PERSONEL', cx + 6, 57, 150); cx += 186; }
  x.font = `800 44px ${PV.FB}`; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(name, cx, 58, 330); cx += tw + 10;
  if (icon) { x.font = '40px sans-serif'; x.fillText(icon, cx, 60); }
  return PV.tex(c);
}
function bubbleTex(text, emoji) {
  const [c, x] = PV.canvas(512, 200);
  if (emoji) { x.font = '120px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 96); return PV.tex(c); }
  x.font = `700 36px ${PV.FB}`;
  const words = String(text).split(/\s+/), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (x.measureText(t).width > 430 && lines[lines.length - 1]) { if (lines.length === 3) { lines[2] += '…'; break; } lines.push(w); } else lines[lines.length - 1] = t; }
  const w = Math.min(470, Math.max(...lines.map(l => x.measureText(l).width)) + 50), h = lines.length * 44 + 34, X0 = (512 - w) / 2, Y0 = 170 - h;
  x.fillStyle = 'rgba(255,255,255,.96)'; PV.rr(x, X0, Y0, w, h, 26); x.fill(); x.beginPath(); x.moveTo(236, 169); x.lineTo(256, 196); x.lineTo(276, 169); x.fill();
  x.fillStyle = '#0a1a10'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, 256, Y0 + 39 + i * 44));
  return PV.tex(c);
}
let shadowTex = null;
function shadowMat() {
  if (!shadowTex) { const [c, x] = PV.canvas(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); shadowTex = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); }
  return shadowTex;
}

// ---------- eşyalar ----------
let stripeTex = null;
function stripes() { if (stripeTex) return stripeTex; const [c, x] = PV.canvas(128, 16); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#06140c' : '#39ff7f'; x.fillRect(i * 16, 0, 16, 16); } stripeTex = PV.tex(c); return stripeTex; }
const POPM = () => mat('#fff1c8', { roughness: .8 });
function itemModel(key) {
  const g = new T.Group(), it = PV.ITEMS[key] || {}, m = it.model || key;
  if (m === 'popcorn' || m === 'popcornL') {
    const s = m === 'popcornL' ? 1.3 : 1;
    const b = mesh(cyl(.085 * s, .06 * s, .17 * s, 18), new T.MeshStandardMaterial({ map: stripes(), roughness: .5 }), g, 0, .085 * s, 0);
    const r = PV.srand(7); for (let i = 0; i < 9; i++) { const a = r() * 7, d = r() * .06 * s; mesh(geo('ico', () => new T.IcosahedronGeometry(.028, 0)), POPM(), g, Math.cos(a) * d, .17 * s + r() * .04 * s, Math.sin(a) * d).scale.setScalar(s * (0.8 + r() * .5)); }
  } else if (m === 'cup') {
    mesh(cyl(.052, .04, .17, 16), mat('#f4f7f5', { roughness: .4 }), g, 0, .085, 0);
    mesh(cyl(.0525, .048, .05, 16), basic('#39ff7f', 1.6), g, 0, .09, 0);
    mesh(cyl(.056, .056, .012, 16), mat('#e9eeeb'), g, 0, .175, 0);
    const s = mesh(cyl(.006, .006, .12, 6), basic('#39ff7f', 1.4), g, .015, .22, 0); s.rotation.z = -.2;
  } else if (m === 'nachos') {
    mesh(rbox(.17, .035, .13, .01), mat('#111'), g, 0, .018, 0);
    const r = PV.srand(3); for (let i = 0; i < 7; i++) { const t = mesh(geo('tri', () => new T.CylinderGeometry(.045, .045, .008, 3)), mat('#f2c14e'), g, (r() - .5) * .1, .045 + r() * .02, (r() - .5) * .06); t.rotation.set(r() * .6, r() * 3, r() * .6); }
    mesh(cyl(.026, .022, .03, 12), mat('#ffb000', { roughness: .3 }), g, .055, .05, .03);
  } else if (m === 'hotdog') {
    const b = mesh(cap(.032, .1), mat('#d9a05b'), g, 0, .04, 0); b.rotation.z = Math.PI / 2;
    const s = mesh(cap(.02, .13), mat('#a53a24', { roughness: .4 }), g, 0, .07, 0); s.rotation.z = Math.PI / 2;
    mesh(rbox(.12, .006, .01, .003), mat('#ffd400'), g, 0, .092, 0);
  } else if (m === 'cotton') {
    mesh(cyl(.004, .004, .2, 6), mat('#fff'), g, 0, .1, 0);
    const r = PV.srand(5); for (let i = 0; i < 6; i++) mesh(sph(.05, 12, 10), mat('#ff9ccf', { roughness: 1 }), g, (r() - .5) * .07, .24 + (r() - .5) * .06, (r() - .5) * .07);
  } else if (m === 'icecream') {
    const c = mesh(cyl(.036, .004, .12, 12), mat('#d8a15e'), g, 0, .06, 0);
    mesh(sph(.037, 12, 10), mat('#ff8fb8'), g, 0, .13, 0); mesh(sph(.034, 12, 10), mat('#9ff5c8'), g, 0, .18, 0);
  } else if (m === 'bag') {
    mesh(rbox(.11, .15, .045, .02), mat(it.col || '#ffb703', { roughness: .35, metalness: .3 }), g, 0, .075, 0);
    mesh(rbox(.112, .018, .02, .006), mat('#cfd6d2', { metalness: .6, roughness: .3 }), g, 0, .155, 0);
    mesh(cyl(.03, .03, .005, 16), mat('#fff'), g, 0, .08, .024).rotation.x = Math.PI / 2;
  } else if (m === 'bar') {
    mesh(rbox(.06, .14, .02, .006), mat('#5a2d14'), g, 0, .07, 0); mesh(rbox(.063, .08, .022, .006), mat('#c1121f', { metalness: .4, roughness: .3 }), g, 0, .04, 0);
  } else if (m === 'bottle') {
    mesh(cyl(.03, .03, .16, 14), new T.MeshStandardMaterial({ color: '#9fdcff', transparent: true, opacity: .55, roughness: .1 }), g, 0, .08, 0);
    mesh(cyl(.014, .02, .03, 12), mat('#9fdcff'), g, 0, .175, 0); mesh(cyl(.015, .015, .015, 12), mat('#1f6feb'), g, 0, .195, 0);
  } else if (m === 'can') {
    mesh(cyl(.032, .032, .11, 16), mat(it.col || '#c1121f', { metalness: .6, roughness: .3 }), g, 0, .055, 0);
    mesh(cyl(.028, .032, .01, 16), mat('#cfd6d2', { metalness: .9, roughness: .2 }), g, 0, .115, 0);
  } else if (m === 'ticket') {
    const [c, x] = PV.canvas(128, 64); x.fillStyle = '#39ff7f'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#04160b'; x.font = `900 22px ${PV.FD}`; x.fillText('ADMIT', 14, 30); x.fillText('ONE', 14, 54); x.setLineDash([4, 4]); x.strokeStyle = '#04160b'; x.lineWidth = 3; x.beginPath(); x.moveTo(98, 0); x.lineTo(98, 64); x.stroke();
    const t = mesh(geo('tk', () => new T.PlaneGeometry(.14, .07)), new T.MeshBasicMaterial({ map: PV.tex(c), side: T.DoubleSide }), g, 0, .04, 0);
  } else if (m === 'punch') {
    mesh(rbox(.05, .07, .15, .015), mat('#1a1f1c', { metalness: .6, roughness: .3 }), g, 0, 0, .04);
    mesh(rbox(.052, .02, .1, .008), basic('#39ff7f', 1.5), g, 0, .04, .04);
    mesh(rbox(.04, .05, .06, .01), mat('#c9d1cc', { metalness: .9, roughness: .2 }), g, 0, -.03, .11);
  } else if (m === 'flash') {
    const b = new T.Group(); g.add(b);
    mesh(cyl(.022, .02, .17, 14), mat('#151a17', { metalness: .5, roughness: .4 }), b, 0, -.02, 0);
    mesh(cyl(.034, .023, .05, 16), mat('#2a332e', { metalness: .8, roughness: .3 }), b, 0, -.13, 0);
    const lens = mesh(cyl(.03, .03, .006, 16), basic('#fff6d0', 1), b, 0, -.157, 0); g.userData.lens = lens;
    mesh(rbox(.012, .04, .012, .004), basic('#39ff7f', 1.6), b, 0, .01, .022);
    const cone = new T.Mesh(geo('flcone', () => { const c = new T.ConeGeometry(.9, 5, 24, 1, true); c.translate(0, -2.5, 0); return c; }), new T.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: .09, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    cone.position.y = -.16; cone.rotation.x = Math.PI; cone.scale.y = -1; cone.visible = false; b.add(cone); g.userData.cone = cone;
  }
  return g;
}
PV.itemModel = itemModel;

// ---------- KARAKTER ----------
const PELVIS = .83, HEAD = 1.2;
A.SIT = PELVIS - .1;
const P_TORSO = { m: [[0, .06], [.17, .06], [.175, .14], [.17, .24], [.19, .34], [.215, .43], [.205, .5], [.15, .555], [.07, .58], [0, .585]],
                  f: [[0, .06], [.155, .06], [.145, .14], [.135, .22], [.16, .31], [.177, .39], [.17, .47], [.12, .53], [.06, .555], [0, .56]] };
const P_HIPS = { m: [[0, -.1], [.15, -.1], [.175, -.04], [.18, .04], [.172, .1], [0, .1]], f: [[0, -.1], [.17, -.1], [.192, -.04], [.186, .04], [.158, .1], [0, .1]] };

class Avatar {
  constructor(look, opts = {}) {
    this.look = look = A.fix(look); this.opts = opts; this.staff = !!opts.staff;
    this.g = new T.Group(); this.t = Math.random() * 10; this.seed = Math.random() * 100;
    this.st = { speed: 0, sit: null, emote: null, emoteT: 0, eatT: 0, punchT: 0, air: false, tool: null };
    this.expr = 'idle'; this.exprT = 0; this.blinkT = 2 + Math.random() * 3; this.ph = 0;
    this.build();
  }
  build() {
    const l = this.look, f = l.gender === 'f', s = this.staff, g = this.g;
    const skin = mat(l.skin, { roughness: .55 });
    const topC = s ? '#111714' : (l.top === 'shirt' ? l.topColor : l.topColor), top = mat(topC, { roughness: .7 });
    const botC = s ? '#0c0f0d' : (l.top === 'dress' ? l.topColor : l.bottomColor), bot = mat(botC, { roughness: .75 });
    const hairM = mat(l.hairColor, { roughness: .42, metalness: .05 });
    const shoeM = mat(s ? '#0b0b0b' : l.shoes, { roughness: .45 });
    const body = this.body = new T.Group(); g.add(body);
    const pelvis = this.pelvis = new T.Group(); pelvis.position.y = PELVIS; body.add(pelvis);
    // gölge
    const sh = mesh(geo('shadow', () => new T.CircleGeometry(.42, 24)), shadowMat(), g, 0, .015, 0); sh.rotation.x = -Math.PI / 2; this.shadow = sh;
    // kalça / etek
    const dress = !s && l.top === 'dress', skirt = !s && l.bottom === 'skirt' && !dress;
    mesh(lathe('hip' + l.gender, P_HIPS[l.gender]), dress ? top : bot, pelvis);
    if (dress) mesh(lathe('dress2', [[0, -.43], [.32, -.43], [.29, -.32], [.21, -.05], [.15, .1]], 30), top, pelvis);
    if (skirt && !dress) mesh(lathe('skirt2', [[0, -.23], [.27, -.23], [.22, -.05], [.17, .08]], 30), bot, pelvis);
    // bacaklar
    const shorts = !s && (l.bottom === 'shorts' || skirt || dress);
    const legU = shorts ? (l.bottom === 'shorts' && !dress ? bot : skin) : bot, legL = shorts ? skin : bot;
    this.legs = [1, -1].map(sd => {
      const hip = new T.Group(); hip.position.set(sd * .095, -.02, 0); pelvis.add(hip);
      mesh(cap(f ? .076 : .082, .22), legU, hip, 0, -.17, 0);
      const knee = new T.Group(); knee.position.y = -.37; hip.add(knee);
      mesh(sph(.068, 12, 10), legL, knee);
      mesh(cap(.064, .24), legL, knee, 0, -.18, 0);
      mesh(rbox(.125, .09, .26, .038), shoeM, knee, 0, -.385, .045);
      mesh(rbox(.13, .026, .27, .01), mat(s ? '#222' : '#f3f3f3'), knee, 0, -.425, .045);
      return { hip, knee };
    });
    // gövde
    const spine = this.spine = new T.Group(); pelvis.add(spine);
    mesh(lathe('torso' + l.gender, P_TORSO[l.gender]), top, spine);
    mesh(cyl(.056, .062, .14, 14), skin, spine, 0, .62, 0);
    this.buildTop(spine, top, skin);
    // kollar
    const fullSleeve = s || ['hoodie', 'jacket', 'shirt', 'sweater'].includes(l.top);
    this.arms = [1, -1].map(sd => {
      const sh = new T.Group(); sh.position.set(sd * (f ? .215 : .235), .49, 0); sh.rotation.z = sd * .08; spine.add(sh);
      mesh(sph(f ? .07 : .078, 14, 12), top, sh, 0, -.02, 0);
      mesh(cap(f ? .054 : .06, .17), top, sh, 0, -.13, 0);
      const el = new T.Group(); el.position.y = -.265; sh.add(el);
      mesh(sph(f ? .05 : .055, 10, 8), fullSleeve ? top : skin, el);
      mesh(cap(f ? .047 : .051, .14), fullSleeve ? top : skin, el, 0, -.1, 0);
      if (fullSleeve) mesh(cyl(.055, .055, .03, 12), mat(shade(topC, -12)), el, 0, -.19, 0);
      const hand = mesh(sph(.06, 14, 12), skin, el, 0, -.245, .005); hand.scale.set(1, 1.1, .85);
      const hold = new T.Group(); hold.position.set(0, -.27, .035); el.add(hold);
      return { sh, el, hold };
    });
    if (!fullSleeve && l.top !== 'dress') this.arms.forEach(a => { a.sh.children[1].material = top; });
    if (l.top === 'dress' || l.top === 'tee') this.arms.forEach(a => { const up = a.sh.children[1]; up.material = skin; mesh(cap(f ? .059 : .065, .06), top, a.sh, 0, -.06, 0); });
    // kafa
    const head = this.head = new T.Group(); head.position.y = .83; head.scale.setScalar(HEAD); spine.add(head);
    const hm = mesh(sph(.2, 32, 24), skin, head); hm.scale.set(1, 1.07, .98);
    this.faceMat = new T.MeshStandardMaterial({ map: faceTex(l, 'idle'), transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 });
    mesh(geo('face', () => new T.SphereGeometry(.2016, 32, 18, Math.PI / 2 - .9, 1.8, Math.PI * .3, Math.PI * .42)), this.faceMat, hm);
    [1, -1].forEach(sd => { const e = mesh(sph(.045, 12, 10), skin, head, sd * .198, -.01, -.005); e.scale.set(.55, 1, .8); });
    this.buildHair(head, hairM, l, s);
    this.buildAcc(head, l, s);
    this.handR = this.arms[1].hold;
  }
  buildTop(sp, top, skin) {
    const l = this.look, f = l.gender === 'f';
    if (this.staff) {
      const vest = mat('#0d3d24', { roughness: .55 });
      mesh(lathe('vest' + l.gender, P_TORSO[l.gender].slice(1, 8).map(p => [p[0] * 1.06, p[1]]), 28, .38, Math.PI * 2 - .76), vest, sp).material.side = T.DoubleSide;
      const tr = basic('#39ff7f', 1.8);
      [-1, 1].forEach(s => { const b = mesh(rbox(.012, .36, .012, .004), tr, sp, s * .06, .3, f ? .125 : .135); b.rotation.x = -.06; });
      mesh(rbox(.3, .014, .014, .005), tr, sp, 0, .1, .118).visible = false;
      [-1, 1].forEach(s => { const b = mesh(geo('bow', () => new T.ConeGeometry(.032, .05, 4)), basic('#39ff7f', 1.6), sp, s * .028, .565, .085); b.rotation.z = s * Math.PI / 2; });
      mesh(rbox(.075, .036, .01, .006), mat('#f1f5f2'), sp, .1, .42, f ? .148 : .158);
      mesh(rbox(.075, .01, .012, .003), basic('#39ff7f', 1.5), sp, .1, .408, f ? .149 : .159);
      return;
    }
    if (l.top === 'hoodie') {
      const h = mesh(tor(.13, .055), top, sp, 0, .53, -.09); h.rotation.x = Math.PI / 2.4;
      mesh(rbox(.2, .085, .03, .02), mat(shade(l.topColor, -10)), sp, 0, .2, f ? .125 : .13);
      [-1, 1].forEach(s => mesh(cyl(.006, .006, .11, 6), mat('#f1f1f1'), sp, s * .04, .46, f ? .135 : .145));
    } else if (l.top === 'jacket') {
      mesh(rbox(.085, .4, .02, .01), mat('#f1f5f2'), sp, 0, .32, f ? .118 : .13);
      [-1, 1].forEach(s => { const p = mesh(rbox(.05, .16, .012, .006), mat(shade(l.topColor, -14)), sp, s * .07, .46, f ? .122 : .136); p.rotation.z = s * .35; });
    } else if (l.top === 'shirt') {
      [.42, .32, .22].forEach(y => mesh(sph(.012, 8, 6), mat('#f4f4f4'), sp, 0, y, .132));
      [-1, 1].forEach(s => { const c = mesh(rbox(.07, .03, .05, .01), mat(shade(l.topColor, 10)), sp, s * .045, .575, .04); c.rotation.z = s * -.45; });
    } else if (l.top === 'sweater') {
      mesh(tor(.15, .02), mat(shade(l.topColor, -12)), sp, 0, .085, 0).rotation.x = Math.PI / 2;
      mesh(tor(.068, .018), mat(shade(l.topColor, -12)), sp, 0, .575, 0).rotation.x = Math.PI / 2;
      mesh(tor(.19, .012), mat(shade(l.topColor, 18)), sp, 0, .36, 0).rotation.x = Math.PI / 2;
    } else {
      mesh(tor(.068, .014), mat(shade(l.topColor, -14)), sp, 0, .57, 0).rotation.x = Math.PI / 2;
      if (l.top === 'tee') { const r = mesh(tor(.042, .009), basic(l.topColor === '#39ff7f' ? '#0f1714' : '#39ff7f', 1.3), sp, 0, .37, f ? .152 : .152); }
    }
  }
  buildHair(h, m, l, staff) {
    const H = l.hair, cap0 = geo('hcap', () => new T.SphereGeometry(.216, 32, 14, 0, Math.PI * 2, 0, Math.PI * .37));
    const back = geo('hback', () => new T.SphereGeometry(.216, 28, 12, Math.PI, Math.PI, Math.PI * .3, Math.PI * .42));
    const add = (g, x = 0, y = 0, z = 0) => mesh(g, m, h, x, y, z);
    if ((H === 'buzz' || H === 'mohawk') && !staff) {
      const thin = mat(shade(l.hairColor, 4), { roughness: .9 });
      mesh(geo('hbuzz', () => new T.SphereGeometry(.206, 28, 12, 0, Math.PI * 2, 0, Math.PI * .4)), thin, h);
      mesh(geo('hbuzzb', () => new T.SphereGeometry(.206, 24, 10, Math.PI, Math.PI, Math.PI * .3, Math.PI * .38)), thin, h);
      if (H === 'mohawk') for (let i = 0; i < 6; i++) { const a = -.2 + i * .32, c = add(geo('mh', () => new T.ConeGeometry(.04, .14, 8)), 0, Math.cos(a) * .22, Math.sin(a) * .22 * -1 + .06); c.rotation.x = -a + .3; }
      return;
    }
    const fringe = geo('fringe', () => new T.SphereGeometry(.224, 28, 8, Math.PI / 2 - 1.05, 2.1, Math.PI * .1, Math.PI * .29));
    if (staff) { add(back); }
    else { add(cap0); add(back); }
    if (staff) { /* şapka altında sadece ense saçı */ }
    else if (H === 'short') { const f = add(fringe); f.scale.set(1, .92, 1); f.rotation.z = -.12; }
    else if (H === 'spiky' && !staff) { const r = PV.srand(4); for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = .08 + r() * .1, c = add(geo('spk', () => new T.ConeGeometry(.05, .16, 8)), Math.cos(a) * d, .17 + r() * .03, Math.sin(a) * d - .02); c.rotation.set(Math.sin(a) * .6 - .2, 0, -Math.cos(a) * .6); } const f = add(sph(.11, 14, 10), 0, .15, .12); f.scale.set(1.6, .45, .8); }
    else if (H === 'side') { const f = add(fringe); f.rotation.z = .22; const sw = add(sph(.1, 14, 10), -.08, .16, .1); sw.scale.set(1.5, .5, .8); sw.rotation.z = .4; }
    else if (H === 'curly' && !staff) { const r = PV.srand(9); for (let i = 0; i < 22; i++) { const a = r() * 6.28, el = r() * 1.25, R = .2; add(sph(.062, 10, 8), Math.cos(a) * Math.sin(el) * R, Math.cos(el) * R + .03, Math.sin(a) * Math.sin(el) * R - .015 - (Math.sin(a) > .5 ? .04 : 0)); } if (l.gender === 'f') { const b = add(cap(.16, .14), 0, -.12, -.09); b.scale.set(1.15, 1, .7); } }
    else if (H === 'long') { const b = add(cap(.17, .34), 0, -.22, -.075); b.scale.set(1.06, 1, .55); [-1, 1].forEach(s => { const st = add(cap(.05, .3), s * .165, -.14, .05); st.rotation.z = s * .08; }); add(fringe).rotation.z = -.1; }
    else if (H === 'pony') { const p = add(cap(.065, .28), 0, -.08, -.27); p.rotation.x = .55; mesh(tor(.05, .018), mat('#39ff7f', { emissive: '#0b4d24' }), h, 0, .04, -.215).rotation.x = Math.PI / 2 - .5; add(fringe); }
    else if (H === 'bun' && !staff) { add(sph(.1, 16, 12), 0, .2, -.1); mesh(tor(.07, .016), mat('#ff3d9a'), h, 0, .15, -.07).rotation.x = Math.PI / 2 - .6; }
    else if (H === 'bob') { add(geo('bob', () => new T.SphereGeometry(.236, 30, 16, Math.PI / 2 + .72, Math.PI * 2 - 1.44, Math.PI * .18, Math.PI * .45))).material.side = T.DoubleSide; add(fringe); }
    else if (H === 'braids') { [-1, 1].forEach(s => { for (let i = 0; i < 6; i++) add(sph(.042 - i * .002, 10, 8), s * (.17 + i * .008), -.1 - i * .065, .02 + i * .012); mesh(sph(.022, 8, 6), mat('#39ff7f'), h, s * .215, -.5, .09); }); add(fringe); }
    if (staff) { // personel şapkası
      const c = mat('#0b0f0d', { roughness: .5 });
      mesh(geo('scap', () => new T.SphereGeometry(.228, 28, 12, 0, Math.PI * 2, 0, Math.PI * .45)), c, h, 0, .02, 0);
      const v = mesh(rbox(.25, .02, .15, .01), c, h, 0, .085, .24); v.rotation.x = .18;
      mesh(rbox(.252, .008, .01, .003), basic('#39ff7f', 1.8), h, 0, .086, .313).rotation.x = .18;
      const lg = mesh(geo('slogo', () => new T.CircleGeometry(.035, 16)), basic('#39ff7f', 1.6), h, 0, .2, .148); lg.rotation.x = -.62;
    }
  }
  buildAcc(h, l, staff) {
    const A0 = staff && (l.acc === 'cap' || l.acc === 'beanie') ? 'none' : l.acc, dk = mat('#14110f', { roughness: .3, metalness: .4 });
    if (A0 === 'glasses' || A0 === 'sun') {
      [-1, 1].forEach(s => { mesh(tor(.052, .009), dk, h, s * .073, .015, .2); if (A0 === 'sun') mesh(geo('lens', () => new T.CircleGeometry(.05, 18)), new T.MeshStandardMaterial({ color: '#0b0b0b', roughness: .05, metalness: .8 }), h, s * .073, .015, .201); const arm = mesh(rbox(.01, .01, .19), dk, h, s * .195, .02, .1); });
      mesh(rbox(.04, .01, .01), dk, h, 0, .025, .205);
    } else if (A0 === 'beanie') {
      const bm = mat(shade(l.topColor, -6), { roughness: .95 });
      mesh(geo('bean', () => new T.SphereGeometry(.226, 28, 12, 0, Math.PI * 2, 0, Math.PI * .4)), bm, h, 0, .04, 0);
      mesh(tor(.2, .03, Math.PI * 2, 32), bm, h, 0, .1, 0).rotation.x = Math.PI / 2;
      mesh(sph(.05, 10, 8), mat('#f1f5f2', { roughness: 1 }), h, 0, .27, 0);
    } else if (A0 === 'cap') {
      const cm = mat(l.topColor === '#0f1714' ? '#39ff7f' : l.topColor, { roughness: .6 });
      mesh(geo('cap', () => new T.SphereGeometry(.226, 28, 12, 0, Math.PI * 2, 0, Math.PI * .4)), cm, h, 0, .035, 0);
      const v = mesh(rbox(.24, .02, .14, .01), cm, h, 0, .1, .235); v.rotation.x = .1;
    } else if (A0 === 'phones') {
      const pm = mat('#111', { roughness: .3, metalness: .5 });
      mesh(tor(.235, .018, Math.PI, 24), pm, h, 0, .02, 0);
      [-1, 1].forEach(s => { const e = mesh(cyl(.068, .068, .06, 18), basic('#39ff7f', 1.3), h, s * .225, -.01, 0); e.rotation.z = Math.PI / 2; mesh(cyl(.07, .07, .05, 18), pm, h, s * .245, -.01, 0).rotation.z = Math.PI / 2; });
    } else if (A0 === 'earrings') {
      [-1, 1].forEach(s => mesh(tor(.018, .005), mat('#ffd166', { metalness: 1, roughness: .2 }), h, s * .2, -.07, .01));
    } else if (A0 === 'bow') {
      [-1, 1].forEach(s => { const b = mesh(geo('bowh', () => new T.ConeGeometry(.04, .07, 4)), mat('#ff3d9a'), h, .11 + s * .035, .19, .06); b.rotation.z = s * Math.PI / 2; });
    } else if (A0 === 'beard') {
      mesh(geo('beard', () => new T.SphereGeometry(.207, 28, 10, Math.PI / 2 - 1.15, 2.3, Math.PI * .63, Math.PI * .22)), mat(l.hairColor, { roughness: .95 }), h).scale.set(1, 1.07, .98);
    }
  }
  // ---------- API ----------
  hold(key) {
    if (this.heldKey === key) return; this.heldKey = key;
    if (this.held) { this.handR.remove(this.held); this.held = null; }
    if (key) { this.held = itemModel(key); this.handR.add(this.held); }
  }
  setFlash(on) { if (this.held && this.held.userData.cone) { this.held.userData.cone.visible = on; this.held.userData.lens.material = basic(on ? '#fff6d0' : '#555', on ? 3 : 1); } }
  label(name, o = {}) {
    const key = name + JSON.stringify(o); if (this._lk === key) return; this._lk = key;
    if (this.lbl) { this.lbl.material.map.dispose(); this.lbl.material.dispose(); this.g.remove(this.lbl); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: labelTex(name, o), transparent: true, depthTest: false, color: new T.Color(.8, .8, .8) }));
    s.scale.set(1.7, .37, 1); s.position.y = 2.28; s.renderOrder = 10; this.g.add(s); this.lbl = s;
  }
  say(text, ms = 4200, emoji = false) {
    if (this.bub) { this.bub.material.map.dispose(); this.bub.material.dispose(); this.g.remove(this.bub); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: bubbleTex(text, emoji), transparent: true, depthTest: false, color: new T.Color(.84, .84, .84) }));
    s.scale.set(emoji ? 1.2 : 2.1, emoji ? .47 : .82, 1); s.position.y = emoji ? 2.7 : 2.92; s.renderOrder = 11; this.g.add(s); this.bub = s; this.bubT = ms / 1000;
    if (emoji) { if (/😱|😮|😲/.test(text)) this.express('wow', 2); else if (/😂|❤️|👏|🔥|🍿|🥳/.test(text)) this.express('happy', 2); else if (/😠|😤/.test(text)) this.express('angry', 2); }
  }
  emote(name, dur = 2.6) { this.st.emote = name; this.st.emoteT = dur; if (name === 'dance' || name === 'cheer' || name === 'wave') this.express('happy', dur); }
  express(e, d = 1.6) { this.expr = e; this.exprT = d; this.faceMat.map = faceTex(this.look, e); }
  eat() { this.st.eatT = 1.3; }
  punch() { this.st.punchT = .35; }
  update(dt) {
    const s = this.st, t = (this.t += dt);
    // ifade & göz kırpma
    if (this.exprT > 0) { this.exprT -= dt; if (this.exprT <= 0) this.express('idle', 0); }
    else { this.blinkT -= dt; if (this.blinkT < 0) { this.faceMat.map = faceTex(this.look, 'blink'); if (this.blinkT < -.13) { this.faceMat.map = faceTex(this.look, 'idle'); this.blinkT = 2.2 + Math.random() * 3.5; } } }
    if (this.bub) { this.bubT -= dt; if (this.bubT <= 0) { this.bub.material.map.dispose(); this.bub.material.dispose(); this.g.remove(this.bub); this.bub = null; } }
    if (s.emoteT > 0) { s.emoteT -= dt; if (s.emoteT <= 0) s.emote = null; }
    if (s.eatT > 0) s.eatT -= dt; if (s.punchT > 0) s.punchT -= dt;
    // hedef açılar
    let hL = 0, hR = 0, kL = 0, kR = 0, aLx = 0, aRx = 0, aLz = .08, aRz = -.08, eL = -.12, eR = -.12, spX = 0, spY = 0, hdX = 0, hdY = 0, bY = 0, bRY = 0;
    const sit = s.sit, sp = s.speed;
    if (sit) {
      const rec = sit === 'recline';
      hL = hR = rec ? -1.25 : -1.52; kL = kR = rec ? .55 : 1.48; aLx = aRx = rec ? -.25 : -.5; eL = eR = rec ? -.6 : -.78; aLz = .2; aRz = -.2;
      spX = rec ? -.42 : -.04; hdX = rec ? .32 : .02; hdY = Math.sin(t * .3 + this.seed) * .15;
    } else if (s.air) {
      hL = -.6; hR = -.2; kL = .9; kR = .5; aLz = .6; aRz = -.6; aLx = aRx = -.3;
    } else if (sp > .05) {
      this.ph += dt * (6.2 + sp * 3.4); const w = Math.sin(this.ph), amp = .62 * Math.min(1.25, sp);
      hL = w * amp; hR = -w * amp; kL = Math.max(0, w) * amp * 1.35 + .05; kR = Math.max(0, -w) * amp * 1.35 + .05;
      aLx = -w * amp * .85; aRx = w * amp * .85; eL = eR = sp > 1.3 ? -1.15 : -.35;
      bY = Math.abs(Math.sin(this.ph)) * .045 * Math.min(1, sp); spX = sp > 1.3 ? .16 : .05; spY = -w * .06;
    } else {
      spX = Math.sin(t * 1.7) * .012; hdY = Math.sin(t * .45 + this.seed) * .28 * (Math.sin(t * .13 + this.seed) > .3 ? 1 : 0); hdX = Math.sin(t * .7) * .03;
      aLz = .08 + Math.sin(t * 1.7) * .015; aRz = -aLz;
    }
    // elde eşya
    const tool = s.tool;
    if (tool === 'flash') { aRx = -1.25; eR = -.15; aRz = -.05; }
    else if (this.heldKey && !sit) { aRx = sp > .05 ? aRx * .3 - .3 : -.35; eR = -1.05; aRz = -.06; }
    else if (this.heldKey && sit) { aRx = -.7; eR = -.9; }
    // duygu hareketleri
    const em = s.emote;
    if (em === 'wave') { aRz = -2.75 + Math.sin(t * 12) * .28; aRx = -.15; eR = -.35; hdY = -.15; }
    else if (em === 'cheer') { aLz = 2.75; aRz = -2.75; eL = eR = -.2; aLx = aRx = -.1; if (!sit) bY += Math.abs(Math.sin(t * 7)) * .16; }
    else if (em === 'clap') { aLx = aRx = -1.25; const c = Math.sin(t * 17) * .16; aLz = -.42 + c; aRz = .42 - c; eL = eR = -.65; }
    else if (em === 'dance' && !sit) { bRY = Math.sin(t * 4) * .5; bY += Math.abs(Math.sin(t * 8)) * .08; aLz = 1.4 + Math.sin(t * 8) * .9; aRz = -(1.4 - Math.sin(t * 8) * .9); eL = eR = -1.1; hL = Math.sin(t * 8) * .22; kL = Math.max(0, Math.sin(t * 8)) * .5; hR = -hL * .5; kR = Math.max(0, -Math.sin(t * 8)) * .5; hdY = Math.sin(t * 4) * .2; }
    else if (em === 'dance' && sit) { aLz = 1 + Math.sin(t * 8) * .6; aRz = -(1 + Math.cos(t * 8) * .6); hdY = Math.sin(t * 4) * .3; }
    if (s.eatT > 0) { const k = Math.sin(Math.min(1, (1.3 - s.eatT) / 1.3) * Math.PI); aRx = PV.lerp(aRx, -1.2, k); eR = PV.lerp(eR, -2.05, k); aRz = PV.lerp(aRz, .25, k); hdX = PV.lerp(hdX, .1, k); }
    if (s.punchT > 0) { aRx = -1.5; eR = -.05; }
    // yumuşak geçiş
    const k = 14, J = this, d = (o, p, v) => { o[p] = PV.damp(o[p], v, k, dt); };
    d(J.legs[0].hip.rotation, 'x', hL); d(J.legs[1].hip.rotation, 'x', hR); d(J.legs[0].knee.rotation, 'x', kL); d(J.legs[1].knee.rotation, 'x', kR);
    d(J.arms[0].sh.rotation, 'x', aLx); d(J.arms[1].sh.rotation, 'x', aRx); d(J.arms[0].sh.rotation, 'z', aLz); d(J.arms[1].sh.rotation, 'z', aRz);
    d(J.arms[0].el.rotation, 'x', eL); d(J.arms[1].el.rotation, 'x', eR);
    d(J.spine.rotation, 'x', spX); d(J.spine.rotation, 'y', spY); d(J.head.rotation, 'x', hdX); d(J.head.rotation, 'y', hdY);
    d(J.body.position, 'y', bY); d(J.body.rotation, 'y', bRY);
    if (this.held && tool !== 'flash' && tool !== 'punch') this.held.rotation.x = -(J.arms[1].sh.rotation.x + J.arms[1].el.rotation.x) * (s.eatT > 0 ? .55 : 1);
    else if (this.held) this.held.rotation.x = 0;
    this.shadow.visible = !sit;
  }
  dispose() { this.g.traverse(o => { if (o.isSprite) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); this.faceMat.dispose(); if (this.g.parent) this.g.parent.remove(this.g); }
}
A.Avatar = Avatar;
A.create = (look, opts) => new Avatar(look, opts);
A.npcLook = seed => { const r = PV.srand(seed); return A.randomLook(r() < .5 ? 'f' : 'm', r); };
})();
