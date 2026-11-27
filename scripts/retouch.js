// Local retouch: seamless clone (054) and smooth wall fill (203). Raw RGB24 in/out.
const fs = require('fs');
const [,, job, inRaw, outRaw, W, H] = process.argv;
const w = +W, h = +H;
const img = fs.readFileSync(inRaw);
const out = Buffer.from(img);

function pip(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function bbox(poly, pad) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  return [Math.max(0, Math.min(...xs) - pad), Math.max(0, Math.min(...ys) - pad),
          Math.min(w - 1, Math.max(...xs) + pad), Math.min(h - 1, Math.max(...ys) + pad)];
}
// binary mask + box-blurred (3 passes) mask in bbox
function masks(poly, r) {
  const [x0, y0, x1, y1] = bbox(poly, 3 * r + 4);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const bin = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) bin[y * bw + x] = pip(poly, x + x0, y + y0) ? 1 : 0;
  let a = Float32Array.from(bin), t = new Float32Array(bw * bh);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < bh; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * bw + Math.min(bw - 1, Math.max(0, x))];
      for (let x = 0; x < bw; x++) { t[y * bw + x] = s / (2 * r + 1);
        s += a[y * bw + Math.min(bw - 1, x + r + 1)] - a[y * bw + Math.max(0, x - r)]; } }
    for (let x = 0; x < bw; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(bh - 1, Math.max(0, y)) * bw + x];
      for (let y = 0; y < bh; y++) { a[y * bw + x] = s / (2 * r + 1);
        s += t[Math.min(bh - 1, y + r + 1) * bw + x] - t[Math.max(0, y - r) * bw + x]; } }
  }
  return { x0, y0, bw, bh, bin, blur: a };
}
const px = (x, y, c) => img[(y * w + x) * 3 + c];
const avg3 = (x, y, c) => { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += px(x + dx, y + dy, c); return s / 9; };
// inverse-distance interpolation of per-sample values
function idw(samples, x, y) {
  let ws = 0, v = [0, 0, 0];
  for (const s of samples) { const d2 = (s.x - x) ** 2 + (s.y - y) ** 2 + 1; const wt = 1 / (d2 * d2);
    ws += wt; v[0] += wt * s.v[0]; v[1] += wt * s.v[1]; v[2] += wt * s.v[2]; }
  return v.map(q => q / ws);
}
function ringSamples(m, accept, step) {
  const S = []; let k = 0;
  for (let y = 1; y < m.bh - 1; y++) for (let x = 1; x < m.bw - 1; x++) {
    const i = y * m.bw + x, b = m.blur[i];
    if (m.bin[i] === 0 && b > 0 && b < 0.04 && (k++ % step === 0)) {
      const X = x + m.x0, Y = y + m.y0; if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue;
      if (accept(X, Y)) S.push({ x: X, y: Y });
    }
  }
  return S;
}
function noise() { return (Math.random() + Math.random() + Math.random() - 1.5) * 2; }

// seamless clone: fill poly from image shifted by (dx,dy), boundary-corrected
function cloneFill(poly, dx, dy, r) {
  const m = masks(poly, r);
  const S = ringSamples(m, () => true, 3).map(s => ({ x: s.x, y: s.y,
    v: [0, 1, 2].map(c => Math.max(-45, Math.min(45, avg3(s.x, s.y, c) - avg3(s.x + dx, s.y + dy, c)))) }));
  console.log('clone samples', S.length);
  for (let y = 0; y < m.bh; y++) for (let x = 0; x < m.bw; x++) {
    const a = Math.min(1, m.blur[y * m.bw + x] * 2); if (a <= 0) continue;
    const X = x + m.x0, Y = y + m.y0, corr = idw(S, X, Y);
    for (let c = 0; c < 3; c++) {
      const v = px(X + dx, Y + dy, c) + corr[c];
      const o = (Y * w + X) * 3 + c; out[o] = Math.round(Math.max(0, Math.min(255, out[o] * (1 - a) + v * a)));
    }
  }
}
// smooth fill from accepted boundary only (flat painted wall)
function wallFill(poly, accept, r) {
  const m = masks(poly, r);
  const S = ringSamples(m, accept, 2).map(s => ({ x: s.x, y: s.y, v: [0, 1, 2].map(c => avg3(s.x, s.y, c)) }));
  console.log('wall samples', S.length);
  for (let y = 0; y < m.bh; y++) for (let x = 0; x < m.bw; x++) {
    const a = Math.min(1, m.blur[y * m.bw + x] * 2); if (a <= 0) continue;
    const X = x + m.x0, Y = y + m.y0, v = idw(S, X, Y), n = noise();
    for (let c = 0; c < 3; c++) { const o = (Y * w + X) * 3 + c;
      out[o] = Math.round(Math.max(0, Math.min(255, out[o] * (1 - a) + (v[c] + n) * a))); }
  }
}
const T = (pts, ox, oy) => pts.map(([x, y]) => [x + ox, y + oy]);

if (job === '054') {
  const O = [3500, 2650];
  const g1 = T([[295,55],[330,68],[370,80],[485,90],[548,116],[608,250],[592,262],[282,244],[270,95]], ...O);
  const g2 = T([[30,442],[232,316],[385,326],[392,304],[485,304],[592,318],[684,342],[734,468],[728,505],[652,510],[644,562],[604,618],[556,618],[328,566],[148,476],[34,456]], ...O);
  cloneFill(g2, 0, 330, 8);
  cloneFill(g1, 0, 580, 8);
} else if (job === '203') {
  const O = [0, 2200];
  const rad = [[0,925],[25,900],[95,800],[170,700],[232,600],[300,500],[362,400],[422,300],[472,200],[500,128]];
  const poly = T([[528,88],[445,168],[348,262],[238,382],[148,482],[58,562],[0,592], ...rad], ...O);
  const radAbs = T(rad, ...O).sort((a, b) => a[1] - b[1]);
  const xr = y => { for (let i = 0; i < radAbs.length - 1; i++) { const [xa, ya] = radAbs[i], [xb, yb] = radAbs[i + 1];
      if (y >= ya && y <= yb) return xa + (xb - xa) * (y - ya) / (yb - ya); } return y < radAbs[0][1] ? 600 : -1; };
  wallFill(poly, (X, Y) => X < xr(Y) - 12, 3);
}
fs.writeFileSync(outRaw, out);
console.log('done', job);
