// Property outline: B&W outside, colour inside, brand-green line hidden behind occluders (3D look)
const fs = require('fs');
const [,, dir, color, outName, debug] = process.argv;
const W = 3110, H = 2345;
const img = fs.readFileSync(dir + '/clean.raw');
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const LC = hex(color);

const TL = [919, 969], TR = [1758, 828], BR = [2171, 1373], BL = [1176, 1590];
const poly = [TL, TR, BR, BL];
const edges = [[TL, TR, 'top'], [TR, BR, 'right'], [BR, BL, 'bottom'], [BL, TL, 'left']];

function pip(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
  const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function segDist(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1];
  let t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy); t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }

// hand-traced occluders (buildings inside the plot)
const garage = [[952, 960], [1110, 930], [1176, 1042], [1166, 1084], [1010, 1115], [970, 1082], [956, 1020]];
const garageHide = [[940, 940], [1118, 910], [1182, 1042], [1010, 1115], [952, 1020]];
const carportHide = [[1664, 835], [1768, 815], [1800, 900], [1692, 912]];
const carport = [[1670, 862], [1762, 846], [1798, 900], [1692, 912]];
const roof = [[1508, 912], [1832, 906], [1882, 1092], [1550, 1146]];
const lift = (p, d) => p.map(([x, y], i) => [x, y]); // shapes used as-is for colour
const hideBuild = [garage, carport];
const hideOnly = [garageHide, carportHide];

const N = W * H;
const occ = new Uint8Array(N), inside = new Uint8Array(N);
for (let y = 700; y < 1700; y++) for (let x = 850; x < 2250; x++) {
  const k = y * W + x; if (pip(poly, x, y)) inside[k] = 1;
  for (const b of hideBuild) if (pip(b, x, y)) occ[k] = 1;
  // vegetation crossing the right/bottom edges
  const dR = segDist(x, y, TR, BR), dB = segDist(x, y, BR, BL);
  if (Math.min(dR, dB) <= 34) {
    const i = k * 3, r = img[i], g = img[i + 1], bl = img[i + 2], lum = 0.3 * r + 0.59 * g + 0.11 * bl;
    if (g >= r - 4 && g >= bl && g - Math.min(r, bl) > 10 && lum < 100) occ[k] = 2;
  }
}
// clean vegetation mask: majority filter 7x7 (2 passes)
for (let pass = 0; pass < 2; pass++) {
  const src = Uint8Array.from(occ);
  for (let y = 703; y < 1697; y++) for (let x = 853; x < 2247; x++) {
    const k = y * W + x; if (src[k] === 1) continue;
    let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (src[k + j * W + i] === 2) n++;
    occ[k] = n >= 25 ? 2 : 0;
  }
}
// a line pixel is hidden behind buildings (hideOnly) or behind a tree crown spanning the edge
const ctr = [(TL[0]+TR[0]+BR[0]+BL[0])/4, (TL[1]+TR[1]+BR[1]+BL[1])/4];
function veg(x, y) { x = Math.round(x); y = Math.round(y); return occ[y * W + x] === 2; }
function hidden(x, y) {
  for (const p of hideOnly) if (pip(p, x, y)) return true;
  for (const [a, b, nm] of (process.env.VEG ? edges : [])) { if (nm !== 'right' && nm !== 'bottom') continue;
    if (segDist(x, y, a, b) > 12) continue;
    const dx = b[0]-a[0], dy = b[1]-a[1], L = Math.hypot(dx, dy); let nx = -dy/L, ny = dx/L;
    if ((ctr[0]-x)*nx + (ctr[1]-y)*ny < 0) { nx = -nx; ny = -ny; }
    let inV = 0, outV = 0; for (const o of [12, 18, 24]) { if (veg(x+nx*o, y+ny*o)) inV++; if (veg(x-nx*o, y-ny*o)) outV++; }
    if (inV >= 2 && outV >= 2) return true; }
  return false; }
function crossing(x, y) { for (const [a, b, nm] of edges) { if (nm !== 'right' && nm !== 'bottom') continue; const d = segDist(x, y, a, b); if (d > 30) continue;
  const dx=b[0]-a[0], dy=b[1]-a[1]; let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy); t=Math.max(0,Math.min(1,t)); if (hidden(a[0]+t*dx, a[1]+t*dy)) return true; } return false; }
// line coverage (anti-aliased), thickness px
const T = 9, HALO = 2.2;
const out = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const k = y * W + x, i = k * 3, r = img[i], g = img[i + 1], b = img[i + 2];
  const colourOn = inside[k] || occ[k] === 1 || (occ[k] === 2 && crossing(x, y));
  let R = r, G = g, B = b;
  if (!colourOn) { const l = 0.299 * r + 0.587 * g + 0.114 * b; R = G = B = l; }
  if (y > 750 && y < 1680 && x > 860 && x < 2240 && !(occ[k] === 1) && !hidden(x, y)) {
    let d = 1e9; for (const [a, c] of edges) d = Math.min(d, segDist(x, y, a, c));
    const core = Math.max(0, Math.min(1, T / 2 + 0.5 - d));
    const halo = Math.max(0, Math.min(1, T / 2 + HALO + 0.5 - d)) - core;
    if (halo > 0) { R += (255 - R) * halo * 0.9; G += (255 - G) * halo * 0.9; B += (255 - B) * halo * 0.9; }
    if (core > 0) { R += (LC[0] - R) * core; G += (LC[1] - G) * core; B += (LC[2] - B) * core; }
  }
  if (debug && occ[k] && (inside[k] || colourOn)) { R = occ[k] === 1 ? 255 : 0; G = occ[k] === 2 ? 255 : 0; B = 255; }
  out[i] = Math.round(R); out[i + 1] = Math.round(G); out[i + 2] = Math.round(B);
}
fs.writeFileSync(dir + '/' + outName, out);
console.log('ok', outName);
