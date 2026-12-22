// Das ruhige Bild der Pause: ein kleines Zimmer aus Pixeln, bei Tag oder bei Nacht. Der Begleiter sitzt auf seinem eigenen Platz.
const W = 148, H = 84;
const TAG = { wand: '#ecdcc6', wand2: '#e3cfb4', leiste: '#b08b68', boden: '#c79a6b', boden2: '#b98a5c', fuge: '#a67849', himmel: ['#bfe0ea', '#d3ebee', '#f3efd9'], wolke: '#fffdf4', huegel: '#a9c98a', huegel2: '#86b072', rahmen: '#8a5a3c', rahmen2: '#a97650', stoff: '#a84a5c', stoff2: '#8a3348', teppich: '#8f3a4d', teppich2: '#e2b871', teppich3: '#b05a68', licht: 'rgba(255,244,205,.30)', topf: '#c4683f', topf2: '#a04f2d', blatt: '#5f9a56', blatt2: '#3f7745', tasse: '#fffaf0', dampf: '#fffdf4' };
const NACHT = { wand: '#4a353c', wand2: '#423037', leiste: '#2c1f24', boden: '#5a3f38', boden2: '#513832', fuge: '#432d29', himmel: ['#1d2347', '#2a2f5c', '#46406f'], wolke: '#515a92', huegel: '#2c3a4e', huegel2: '#223042', rahmen: '#7a4f3a', rahmen2: '#946449', stoff: '#7a3346', stoff2: '#5e2436', teppich: '#6b2b3d', teppich2: '#b98c55', teppich3: '#83404f', licht: 'rgba(190,205,255,.10)', topf: '#9a5236', topf2: '#7a3f28', blatt: '#4d7a50', blatt2: '#335a3b', tasse: '#eadfce', dampf: '#b9a7a4' };
export function zimmer(g, dunkel, ruhig) {
  const c = document.createElement('canvas'), d = dunkel ? NACHT : TAG; c.width = W * g; c.height = H * g; c.style.width = W * g + 'px'; c.setAttribute('aria-hidden', 'true'); const x = c.getContext('2d');
  const b = (f, a, o, w, h) => { x.fillStyle = f; x.fillRect(Math.round(a) * g, Math.round(o) * g, Math.round(w) * g, Math.round(h) * g); };
  const oval = (f, cx, cy, a, h) => { for (let j = -h; j <= h; j++) { const e = Math.round(a * Math.sqrt(1 - (j / (h + .5)) ** 2)); b(f, cx - e, cy + j, e * 2 + 1, 1); } };
  function male(t) {
    b(d.wand, 0, 0, W, 60); for (let i = 5; i < W; i += 12) b(d.wand2, i, 0, 4, 56);
    b(d.leiste, 0, 56, W, 4); b(d.wand2, 0, 56, W, 1);
    for (let y = 60; y < H; y++) b(y % 8 === 3 ? d.fuge : y % 16 < 8 ? d.boden : d.boden2, 0, y, W, 1); for (let i = 0; i < 9; i++) b(d.fuge, (i * 37) % W, 60 + i % 3 * 8, 1, 7);
    // Fenster
    const fx = 14, fy = 8, fw = 46, fh = 36; b(d.rahmen, fx - 3, fy - 3, fw + 6, fh + 6); x.save(); x.beginPath(); x.rect(fx * g, fy * g, fw * g, fh * g); x.clip();
    d.himmel.forEach((f, i) => b(f, fx, fy + i * 12, fw, 13));
    if (dunkel) { for (let i = 0; i < 12; i++) if ((Math.floor(t / 900) + i * 5) % 9) b('#f6ecc8', fx + i * 17 % fw, fy + 1 + i * 7 % 20, 1, 1); oval('#f6ecc8', fx + 34, fy + 9, 5, 5); oval(d.himmel[0], fx + 36, fy + 8, 4, 4); }
    for (const [o, y, r, v] of [[4, 8, 5, 1400], [30, 15, 4, 2100]]) { const q = fx - 12 + (o + t / v) % (fw + 26); oval(d.wolke, q, fy + y, r + 2, 1); oval(d.wolke, q - 1, fy + y - 2, r - 1, 2); oval(d.wolke, q + 4, fy + y - 1, 3, 1); }
    for (let i = 0; i < fw; i++) { const u = 26 - Math.round(Math.sin(i / 9) * 3), v = 30 - Math.round(Math.sin(i / 6 + 2) * 2); b(d.huegel, fx + i, fy + u, 1, 40); b(d.huegel2, fx + i, fy + v, 1, 40); } b(d.rahmen, fx + 34, fy + 20, 1, 7); oval(d.huegel2, fx + 34, fy + 18, 3, 4); x.restore();
    b(d.rahmen2, fx + fw / 2 - 1, fy, 2, fh); b(d.rahmen2, fx, fy + 16, fw, 2); b(d.rahmen2, fx - 5, fy + fh + 2, fw + 10, 3); b(d.rahmen, fx - 5, fy + fh + 5, fw + 10, 1);
    b(d.rahmen, fx - 8, fy - 5, fw + 16, 2); for (const s of [0, 1]) for (let i = 0; i < 9; i++) { const l = 34 + (i % 3 === 1 ? 1 : 0); b(i % 3 === 2 ? d.stoff2 : d.stoff, s ? fx + fw + 5 - i : fx - 6 + i, fy - 3, 1, l + 8 - (i > 5 ? (i - 5) * 2 : 0)); }
    // Licht auf dem Boden
    x.fillStyle = d.licht; for (let i = 0; i < 16; i++) x.fillRect((24 + i) * g, (62 + i) * g, 44 * g, g);
    // Regal mit Büchern
    const rx = 98, ry = 25; let px = rx + 2; for (const [w, h, f, l] of [[4, 13, '#2f5d62', '#e9b65f'], [3, 15, '#dba556', '#842d41'], [5, 12, '#842d41', '#e9b65f'], [4, 14, '#f3e3bf', '#b05a4a'], [3, 11, '#cf5a3c', '#f3e3bf'], [5, 15, '#28414f', '#e9b65f'], [4, 12, '#8a4030', '#e9b65f']]) { b(f, px, ry - h, w, h); b(l, px, ry - h + 3, w, 1); b(l, px, ry - 3, w, 1); px += w + (w === 3 ? 1 : 0); } b(d.rahmen2, rx, ry, 38, 2); b(d.rahmen, rx, ry + 2, 38, 1); b(d.rahmen, rx + 4, ry + 3, 2, 3); b(d.rahmen, rx + 32, ry + 3, 2, 3);
    // Pflanze auf dem Boden
    const qx = 134, qy = 70, w = ruhig ? 0 : Math.round(Math.sin(t / 1700)); for (const [dx, h, k] of [[-7, 13, 0], [7, 14, 1], [-3, 21, 1], [4, 23, 0], [0, 27, 1]]) for (let i = 0; i < h; i++) { const e = Math.max(1, Math.round(Math.sin(i / h * Math.PI) * 3)); b(k ? d.blatt : d.blatt2, qx + dx * (i / h) ** 1.4 * 1.4 + (i > h * .6 ? w : 0) - e / 2, qy - 8 - i, e, 1); } b(d.topf, qx - 6, qy - 9, 13, 3); b(d.topf2, qx - 5, qy - 6, 11, 1); b(d.topf, qx - 5, qy - 5, 11, 8); b(d.topf2, qx + 3, qy - 5, 3, 8);
    // Teppich
    oval(d.teppich, 80, 73, 46, 8); oval(d.teppich2, 80, 73, 42, 6); oval(d.teppich, 80, 73, 40, 6); oval(d.teppich3, 80, 73, 33, 4);
    // Schemel mit Tee
    b(d.rahmen2, 33, 62, 19, 2); b(d.rahmen, 33, 64, 19, 1); b(d.rahmen, 35, 65, 2, 10); b(d.rahmen, 48, 65, 2, 10); b(d.tasse, 38, 56, 8, 6); b(d.tasse, 46, 57, 2, 1); b(d.tasse, 47, 58, 1, 2); b(d.tasse, 46, 60, 2, 1); b(d.stoff, 38, 58, 8, 1);
    if (!ruhig) for (let i = 0; i < 2; i++) { const q = (t / 2600 + i * .5) % 1; x.globalAlpha = .8 * (1 - q); for (let j = 0; j < 3; j++) b(d.dampf, 40 + i * 3 + Math.round(Math.sin(j + t / 500)), 54 - j - Math.round(q * 8), 1, 1); x.globalAlpha = 1; }
  }
  male(0); const uhr = ruhig ? 0 : setInterval(() => { if (!c.isConnected) return clearInterval(uhr); male(performance.now()); }, 160);
  return { el: c, W, H };
}
