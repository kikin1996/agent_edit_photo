// Build a dilated inpainting mask (white = edit) from polygons.
// Usage: node polygon-mask.js <out.pgm> <width> <height> <padPx> '<[[[x,y],...], ...]>'
// Convert to PNG afterwards: ffmpeg -i out.pgm -vf "format=gray,dilation,dilation" mask.png
const fs = require('fs');
const [, , out, Ws, Hs, pads, json] = process.argv;
const W = +Ws, H = +Hs, pad = +pads;
const polys = JSON.parse(json);

function pip(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i], [d, e] = p[j];
    if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c;
  }
  return c;
}

const m = Buffer.alloc(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (polys.some(p => pip(p, x, y))) m[y * W + x] = 255;

// coarse square dilation (step 3); the ffmpeg dilation pass closes the gaps
const d = Buffer.alloc(W * H);
for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) {
  if (!m[y * W + x]) continue;
  for (let yy = Math.max(0, y - pad); yy <= Math.min(H - 1, y + pad); yy += 3)
    for (let xx = Math.max(0, x - pad); xx <= Math.min(W - 1, x + pad); xx += 3) d[yy * W + xx] = 255;
}
fs.writeFileSync(out, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), d]));
console.log('mask written', out);
