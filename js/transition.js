/* =========================================================
   transition.js — Patlamış mısır geçiş ekranı
   Kova sallanır → patlar → mısırlar ekranı doldurur → yeni ekran → mısırlar dökülür
   ========================================================= */
(() => {
'use strict';
const PV = window.PV;
const box = PV.$('loader'), cv = PV.$('ld-cv'), txt = PV.$('ld-text');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() { DPR = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * DPR | 0; cv.height = H * DPR | 0; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }

// ---------- mısır sprite'ları ----------
const SPR = [];
function makeSprite(seed) {
  const r = PV.srand(seed * 9173 + 11), [c, x] = PV.canvas(180, 180), n = 5 + (r() * 3 | 0), blobs = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = i === 0 ? 0 : 24 + r() * 20; blobs.push([90 + Math.cos(a) * d, 90 + Math.sin(a) * d, i === 0 ? 40 : 21 + r() * 15]); }
  x.fillStyle = '#c4882f'; blobs.forEach(b => { x.beginPath(); x.arc(b[0], b[1], b[2] + 3.5, 0, 7); x.fill(); });
  blobs.forEach(b => { const g = x.createRadialGradient(b[0] - b[2] * .35, b[1] - b[2] * .4, b[2] * .08, b[0], b[1], b[2]); g.addColorStop(0, '#fffef7'); g.addColorStop(.55, '#ffeec0'); g.addColorStop(1, '#ecbc5c'); x.fillStyle = g; x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill(); });
  x.fillStyle = 'rgba(243,190,70,.45)'; for (let i = 0; i < 3; i++) { const b = blobs[r() * n | 0]; x.beginPath(); x.ellipse(b[0] + b[2] * .2, b[1] + b[2] * .25, b[2] * .4, b[2] * .22, r() * 3, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.85)'; const b0 = blobs[0]; x.beginPath(); x.ellipse(b0[0] - 12, b0[1] - 16, 11, 5, -.6, 0, 7); x.fill();
  if (r() < .7) { x.fillStyle = '#9a4f16'; const b = blobs[1 + (r() * (n - 1) | 0)]; x.beginPath(); x.ellipse(b[0] + b[2] * .4, b[1] + b[2] * .5, 7, 4, r() * 3, 0, 7); x.fill(); }
  return c;
}
function sprites() { if (!SPR.length) for (let i = 0; i < 10; i++) SPR.push(makeSprite(i + 1)); return SPR; }

// ---------- kova ----------
function drawBucket(cx, cy, s, rot, squash, open) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s * (1 + squash * .25), s * (1 - squash * .3));
  const tw = 120, bw = 86, h = 230, top = -h * .55, bot = h * .45;
  // gölge
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(0, bot + 14, bw * 1.1, 16, 0, 0, 7); ctx.fill();
  // mısır tepesi (arka)
  const sp = sprites(), tops = [[-88, -18, .62], [88, -16, .6], [-50, -44, .7], [48, -46, .72], [0, -62, .78], [-20, -20, .6], [26, -22, .62]];
  if (open < 1) tops.forEach((p, i) => { const S = 150 * p[2]; ctx.drawImage(sp[i % sp.length], p[0] - S / 2, top + p[1] - S / 2 + 10, S, S); });
  // gövde
  ctx.beginPath(); ctx.moveTo(-tw, top); ctx.lineTo(tw, top); ctx.lineTo(bw, bot); ctx.quadraticCurveTo(0, bot + 16, -bw, bot); ctx.closePath();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#06140c'; ctx.fillRect(-tw - 10, top - 10, tw * 2 + 20, h + 40);
  for (let i = -6; i <= 6; i += 2) { ctx.beginPath(); ctx.moveTo(i * 22 - 11, top); ctx.lineTo(i * 22 + 11, top); ctx.lineTo(i * 16 + 8, bot + 20); ctx.lineTo(i * 16 - 8, bot + 20); ctx.closePath(); ctx.fillStyle = '#39ff7f'; ctx.fill(); }
  const gl = ctx.createLinearGradient(-tw, 0, tw, 0); gl.addColorStop(0, 'rgba(0,0,0,.55)'); gl.addColorStop(.35, 'rgba(255,255,255,.12)'); gl.addColorStop(.6, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = gl; ctx.fillRect(-tw - 10, top - 10, tw * 2 + 20, h + 40);
  ctx.restore();
  // etiket rozeti
  ctx.fillStyle = '#04110a'; ctx.strokeStyle = '#39ff7f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 18, 46, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#39ff7f'; ctx.font = `900 34px ${PV.FD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PV', 0, 20);
  // ağız kenarı
  ctx.fillStyle = '#0b2a17'; ctx.strokeStyle = '#39ff7f'; ctx.lineWidth = 6; PV.rr(ctx, -tw - 10, top - 12, tw * 2 + 20, 24, 12); ctx.fill(); ctx.stroke();
  // mısır tepesi (ön)
  if (open < 1) [[-64, -6, .55], [64, -4, .56], [0, -12, .6]].forEach((p, i) => { const S = 150 * p[2]; ctx.drawImage(sp[(i + 4) % sp.length], p[0] - S / 2, top + p[1] - S / 2, S, S); });
  ctx.restore();
  return top;
}

// ---------- ana akış ----------
let queue = Promise.resolve();
PV.transition = (label, mid, opts = {}) => {
  const run = () => play(label, mid, opts);
  queue = queue.then(run, run);
  return queue;
};
PV.transitionBusy = false;

function play(label, mid, opts) {
  return new Promise(resolve => {
    PV.transitionBusy = true;
    resize(); sprites();
    const short = !!opts.short, I = short ? .42 : .95, E = short ? .55 : .78, R = short ? .55 : .7;
    const sub = opts.sub || (short ? '' : 'Mısırlar patlıyor…');
    txt.innerHTML = `${PV.esc(label || '')}${sub ? `<small>${PV.esc(sub)}</small>` : ''}`;
    box.classList.add('on'); box.classList.remove('covered');
    const P = [], hop = [], sp = SPR, cx = W / 2, cy = H * .56, S = Math.min(W, H) / 620;
    let phase = 0, t0 = performance.now(), last = t0, popped = false, midDone = false, coverAt = 0, revealAt = 0, nextPop = 0;
    const diag = Math.hypot(W, H);
    const spawn = (n, spread) => { for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * spread, sp0 = (.55 + Math.random() * .9) * diag;
      P.push({ x: cx + (Math.random() - .5) * 160 * S, y: cy - 120 * S, vx: Math.cos(a) * sp0, vy: Math.sin(a) * sp0, s: (26 + Math.random() * 30) * S, g: 1.6 + Math.random() * 1.6, max: (.12 + Math.random() * .28) * diag, r: Math.random() * 6, vr: (Math.random() - .5) * 9, k: sp[Math.random() * sp.length | 0], ay: 0 });
    } };
    function frame(now) {
      const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
      const t = Math.max(0, (now - t0) / 1000);
      ctx.clearRect(0, 0, W, H);
      // 0) giriş: kova gelir ve sallanır
      let back = 0, fill = 0;
      if (phase === 0) {
        back = Math.min(1, t / .3) * .9;
        const k = Math.min(1, t / (I * .45)), ease = 1 - Math.pow(1 - k, 3) * Math.cos(k * 4.5) * (1 - k);
        const shake = t > I * .4 ? Math.sin(t * 46) * .09 * ((t - I * .4) / (I * .6)) : 0;
        ctx.fillStyle = `rgba(3,8,5,${back})`; ctx.fillRect(0, 0, W, H);
        glow(cx, cy, Math.max(1, 260 * S * ease), Math.max(0, .35 * ease));
        drawBucket(cx, cy + (1 - ease) * H * .6, S * ease, shake, 0, 0);
        if (t > I * .35 && t > nextPop) { nextPop = t + .05 + Math.random() * .12 * (1 - t / I); PV.sfx.pop(); hop.push({ x: cx + (Math.random() - .5) * 140 * S, y: cy - 130 * S, vx: (Math.random() - .5) * 300, vy: -400 - Math.random() * 350, s: 34 * S, r: 0, k: sp[Math.random() * sp.length | 0] }); }
        if (t >= I) { phase = 1; t0 = now; PV.sfx.bigpop(); spawn(short ? 150 : 220, 2.8); popped = true; }
      }
      // 1) patlama: mısırlar büyüyerek ekranı doldurur
      else if (phase === 1) {
        back = .9; fill = Math.max(0, Math.min(1, (t - E * .45) / (E * .55)));
        if (t < .28) spawn(short ? 10 : 14, 3.4);
        ctx.fillStyle = `rgba(3,8,5,${back})`; ctx.fillRect(0, 0, W, H);
        if (t < .25) { ctx.fillStyle = `rgba(255,245,210,${.75 * (1 - t / .25)})`; ctx.fillRect(0, 0, W, H); }
        drawBucket(cx, cy + t * 900, S * (1 + t), 0, Math.max(0, 1 - t * 4), 1);
        cream(fill);
        if (t >= E) { phase = 2; t0 = now; box.classList.add('covered'); coverAt = now;
          Promise.resolve().then(() => mid && mid()).catch(e => console.error(e)).finally(() => { midDone = true; }); }
      }
      // 2) kaplı: yeni ekran arkada hazırlanıyor
      else if (phase === 2) {
        cream(1);
        if (midDone && now - coverAt > (short ? 120 : 380)) { phase = 3; t0 = now; box.classList.remove('covered'); PV.sfx.whoosh(); P.forEach(p => { p.vy = -200 - Math.random() * 500; p.vx *= .2; p.ay = 3200 + Math.random() * 1500; }); }
      }
      // 3) açılış: mısırlar aşağı dökülür
      else if (phase === 3) {
        cream(Math.max(0, 1 - t / (R * .45)));
        if (t >= R) { box.classList.remove('on', 'covered'); ctx.clearRect(0, 0, W, H); PV.transitionBusy = false; resolve(); return; }
      }
      // parçacıklar
      for (const h of hop) { h.vy += 1600 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.r += dt * 6; draw(h); }
      for (const p of P) {
        if (phase === 3) { p.vy += p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        else { p.vx *= Math.pow(.18, dt); p.vy *= Math.pow(.18, dt); p.vy += 140 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s = Math.min(p.max, p.s * (1 + p.g * dt * 1.6)); }
        p.r += p.vr * dt * (phase === 2 ? .1 : 1); draw(p);
      }
      requestAnimationFrame(frame);
    }
    function draw(p) { if (p.y - p.s > H + 50) return; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.drawImage(p.k, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore(); }
    function cream(a) { if (a <= 0) return; const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, diag / 2); g.addColorStop(0, `rgba(255,246,214,${a})`); g.addColorStop(1, `rgba(244,206,120,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    function glow(x, y, r, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2); g.addColorStop(0, `rgba(57,255,127,${a})`); g.addColorStop(1, 'rgba(57,255,127,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    requestAnimationFrame(frame);
  });
}
addEventListener('resize', () => { if (box.classList.contains('on')) resize(); });
})();
