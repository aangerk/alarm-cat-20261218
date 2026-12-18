// World's Worst Alarm Clock: Wake the Cat
// One caption-free funny image -> /output/entry.png (1024x1024).
// The gag: a tiny twin-bell alarm clock throws its whole body into a
// tug-of-war, hauling the blanket off a giant orange cat -- whose one
// lazy paw pins the blanket down while it sleeps on, blissfully.
// No text, letters or numerals anywhere in the picture.
// Deterministic procedural illustration, Node stdlib only: no network,
// no clock, seeded pseudo-randomness for grain only.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024, H = 1024;
const px = new Uint8ClampedArray(W * H * 4);
type RGB = [number, number, number];
const C = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;

function blend(x: number, y: number, col: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4, ia = 1 - a;
  px[i] = col[0] * a + px[i] * ia;
  px[i + 1] = col[1] * a + px[i + 1] * ia;
  px[i + 2] = col[2] * a + px[i + 2] * ia;
  px[i + 3] = 255;
}

type Fill = RGB | [RGB, RGB];
interface Opt { a?: number; stroke?: RGB; sw?: number; gradY?: [number, number]; }
function paint(bbox: [number, number, number, number], sdf: (x: number, y: number) => number, fill: Fill, o: Opt = {}) {
  const [x0, y0, x1, y1] = bbox.map(Math.floor) as [number, number, number, number];
  const alpha = o.a ?? 1, sw = o.sw ?? 0;
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      const d = sdf(x + 0.5, y + 0.5);
      const cov = clamp01(0.5 - d);
      if (cov <= 0) continue;
      let col: RGB;
      if (Array.isArray(fill[0])) {
        const [gy0, gy1] = o.gradY ?? [y0, y1];
        col = mix(fill[0] as RGB, fill[1] as RGB, clamp01((y - gy0) / Math.max(1, gy1 - gy0)));
      } else col = fill as RGB;
      if (o.stroke && d > -sw) col = o.stroke;
      blend(x, y, col, cov * alpha);
    }
}
const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0) => ({
  bbox: (() => { const ex = Math.hypot(rx * Math.cos(rot), ry * Math.sin(rot)) + 2, ey = Math.hypot(rx * Math.sin(rot), ry * Math.cos(rot)) + 2; return [cx - ex, cy - ey, cx + ex, cy + ey] as [number, number, number, number]; })(),
  sdf: (x: number, y: number) => {
    const dx = x - cx, dy = y - cy, cs = Math.cos(rot), sn = Math.sin(rot);
    const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
    return (Math.hypot(u, v) - 1) * Math.min(rx, ry);
  },
});
const rrect = (x: number, y: number, w: number, h: number, r: number) => ({
  bbox: [x - 2, y - 2, x + w + 2, y + h + 2] as [number, number, number, number],
  sdf: (pxx: number, pyy: number) => {
    const qx = Math.abs(pxx - (x + w / 2)) - (w / 2 - r);
    const qy = Math.abs(pyy - (y + h / 2)) - (h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  },
});
function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = clamp01(((x - ax) * dx + (y - ay) * dy) / L);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}
const capsule = (ax: number, ay: number, bx: number, by: number, r: number) => ({
  bbox: [Math.min(ax, bx) - r - 2, Math.min(ay, by) - r - 2, Math.max(ax, bx) + r + 2, Math.max(ay, by) + r + 2] as [number, number, number, number],
  sdf: (x: number, y: number) => segDist(x, y, ax, ay, bx, by) - r,
});
type Pt = [number, number];
const poly = (pts: Pt[]) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return {
    bbox: [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2] as [number, number, number, number],
    sdf: (x: number, y: number) => {
      let inside = false, d = 1e9;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        d = Math.min(d, segDist(x, y, xi, yi, xj, yj));
      }
      return inside ? -d : d;
    },
  };
};
function blob(pts: Pt[], seg = 14): Pt[] {
  const out: Pt[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < seg; s++) {
      const t = s / seg, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as Pt);
    }
  }
  return out;
}
function draw(s: { bbox: [number, number, number, number]; sdf: (x: number, y: number) => number }, fill: Fill, o: Opt = {}) {
  paint(s.bbox, s.sdf, fill, o);
}
function line(pts: Pt[], r: number, fill: Fill, o: Opt = {}) {
  for (let i = 0; i + 1 < pts.length; i++) draw(capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r), fill, o);
}
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, r: number, fill: Fill, o: Opt = {}) {
  const pts: Pt[] = [];
  for (let i = 0; i <= 28; i++) { const a = a0 + (a1 - a0) * i / 28; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  line(pts, r, fill, o);
}
let seed = 20261218;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

const INK = C("#33302e");

// ---------- dawn bedroom, kept empty so the gag owns the frame ----------
draw(rrect(-4, -4, W + 8, H + 8, 0), [C("#fdeeda"), C("#f7cfa4")], { gradY: [0, H] });
draw(ell(512, 470, 600, 540), C("#fff6e0"), { a: 0.35 });
// low morning sun, top left, saying "wake-up time" without words
draw(ell(150, 140, 118, 118), C("#ffd76e"), { a: 0.28 });
draw(ell(150, 140, 82, 82), C("#ffcf5c"));
draw(ell(150, 140, 82, 82), C("#ffe29a"), { a: 0.45 });
for (let i = 0; i < 8; i++) {
  const a = i * Math.PI / 4 + 0.4;
  line([[150 + Math.cos(a) * 100, 140 + Math.sin(a) * 100], [150 + Math.cos(a) * 128, 140 + Math.sin(a) * 128]], 7, C("#f2b95e"), { a: 0.8 });
}
// floor + rug
draw(rrect(-4, 842, W + 8, 186, 0), [C("#c98d5e"), C("#a96f42")], { gradY: [842, 1024] });
for (let y = 892; y < 1024; y += 44) line([[0, y], [W, y]], 3, C("#8a5636"), { a: 0.4 });
draw(ell(430, 940, 380, 58), C("#e88f7a"), { a: 0.55 });
draw(ell(430, 940, 300, 42), C("#f2a68e"), { a: 0.55 });

// ---------- bed (right two-thirds) ----------
draw(ell(660, 884, 370, 34), C("#7a4a28"), { a: 0.3 });
// headboard
draw(rrect(884, 352, 104, 470, 44), [C("#a96f42"), C("#8a5636")], { gradY: [352, 822], stroke: C("#6e4226"), sw: 5 });
draw(rrect(906, 392, 60, 380, 28), C("#96603a"), { a: 0.8 });
// mattress + sheet
draw(rrect(330, 716, 660, 128, 40), [C("#fff6e8"), C("#f1dfc2")], { gradY: [716, 844], stroke: C("#d9c39a"), sw: 5 });
draw(rrect(330, 716, 660, 34, 17), C("#ffffff"), { a: 0.75 });
// pillow the cat has claimed entirely
draw(poly(blob([[618, 668], [640, 578], [742, 538], [872, 548], [946, 606], [930, 690], [820, 722], [680, 716]], 8)),
  [C("#ffffff"), C("#f3e3c8")], { gradY: [538, 722], stroke: C("#dcc49e"), sw: 5 });

// ---------- the giant orange cat, sunk in blissful sleep ----------
// tail first (curls round the front later), then the great loaf body
draw(ell(688, 606, 302, 196, -0.05), [C("#f59a3c"), C("#e07f24")], { gradY: [410, 802], stroke: C("#b85f14"), sw: 6 });
draw(ell(688, 560, 262, 140, -0.05), C("#ffb35c"), { a: 0.55 });      // sunlit back
draw(ell(716, 686, 196, 96), C("#ffe3bd"), { a: 0.9 });               // cream belly
// body stripes
for (const [sx, sy, sr] of [[500, 500, 0.5], [566, 462, 0.35], [640, 444, 0.15], [906, 540, -0.5]] as const)
  draw(ell(sx, sy, 16, 52, sr), C("#d96f16"), { a: 0.75 });
// ears
draw(poly([[668, 428], [646, 322], [742, 368]]), C("#f59a3c"), { stroke: C("#b85f14"), sw: 6 });
draw(poly([[678, 404], [668, 350], [718, 376]]), C("#ffb3a0"));
draw(poly([[872, 404], [918, 306], [952, 420]]), C("#f59a3c"), { stroke: C("#b85f14"), sw: 6 });
draw(poly([[888, 390], [912, 340], [932, 402]]), C("#ffb3a0"));
// head: huge, round, utterly at peace
draw(ell(792, 486, 168, 148), [C("#ffa245"), C("#ec8627")], { gradY: [338, 634], stroke: C("#b85f14"), sw: 6 });
draw(ell(792, 446, 128, 92), C("#ffb35c"), { a: 0.6 });
draw(ell(792, 556, 104, 70), C("#ffe9cb"), { a: 0.95 });              // muzzle / chin cream
for (const sx of [742, 792, 842]) draw(ell(sx, 372, 13, 34, (sx - 792) / 160), C("#d96f16"), { a: 0.8 }); // forehead stripes
// closed happy eyes: thick downward arcs, the face of refusal
arc(724, 478, 34, 26, Math.PI * 0.12, Math.PI * 0.88, 10, INK);
arc(862, 478, 34, 26, Math.PI * 0.12, Math.PI * 0.88, 10, INK);
// nose + tiny contented mouth
draw(poly([[778, 532], [806, 532], [792, 550]]), C("#e2604f"));
arc(778, 552, 15, 12, Math.PI * 0.05, Math.PI * 0.95, 5, INK);
arc(806, 552, 15, 12, Math.PI * 0.05, Math.PI * 0.95, 5, INK);
draw(ell(676, 536, 30, 17), C("#ff9d8a"), { a: 0.65 });                // blush
draw(ell(908, 536, 30, 17), C("#ff9d8a"), { a: 0.65 });
// whiskers, relaxed and drooping
for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
  line([[792 + s * 52, 538 + i * 14], [792 + s * 168, 522 + i * 26]], 4, C("#fff6e8"), { a: 0.9 });
// sleep bubbles drifting up (circles only -- no letters)
for (const [bx, by, br, ba] of [[884, 268, 17, 0.95], [928, 206, 26, 0.85], [952, 128, 38, 0.7]] as const) {
  draw(ell(bx, by, br, br), C("#ffffff"), { a: ba, stroke: C("#d9c39a"), sw: 3 });
  draw(ell(bx - br * 0.32, by - br * 0.32, br * 0.3, br * 0.3), C("#ffffff"), { a: 0.9 });
}

// ---------- the blanket, stretched taut in the tug-of-war ----------
// One corner is hauled far left into the clock's hands; the rest still
// covers the cat. The long taut triangle IS the joke's arrow.
const blanket = blob([
  [334, 602], [476, 638], [640, 638], [830, 656], [982, 690],
  [982, 838], [760, 852], [520, 846], [404, 800], [348, 706],
], 6);
draw(poly(blanket), [C("#4fa8a0"), C("#357a72")], { gradY: [624, 852], stroke: C("#26594f"), sw: 6 });
// blanket stripes + stitched dots (pattern, not text)
for (const off of [64, 124])
  line([[420, 668 + off * 0.55], [600, 692 + off * 0.62], [800, 700 + off * 0.6], [972, 724 + off * 0.55]], 13, C("#ffc94f"), { a: 0.85 });
for (let i = 0; i < 10; i++)
  draw(ell(560 + rnd() * 400, 720 + rnd() * 110, 6, 6), C("#ffffff"), { a: 0.3 });
// tension creases radiating from the gripped corner: one long anchor
// line to the pinning paw, plus shorter parallels
line([[352, 612], [612, 678]], 8, C("#26594f"), { a: 0.55 });
for (const [ex, ey] of [[600, 716], [560, 760], [500, 800]] as const)
  line([[344, 632], [ex, ey]], 5, C("#26594f"), { a: 0.45 });
line([[668, 606], [624, 668]], 40, C("#f59a3c"));                       // foreleg reaching down
line([[668, 606], [624, 668]], 40, C("#b85f14"), { a: 0.18 });
// the cat's one lazy paw, pinning the blanket down without waking
draw(ell(612, 690, 86, 44, -0.18), [C("#ffa245"), C("#ec8627")], { gradY: [646, 734], stroke: C("#b85f14"), sw: 5 });
for (let i = 0; i < 3; i++) line([[560 + i * 34, 706], [552 + i * 34, 728]], 6, C("#b85f14"), { a: 0.8 }); // toe lines
draw(ell(612, 672, 58, 24, -0.18), C("#ffb35c"), { a: 0.6 });
// striped tail draped over the blanket's front edge, tip flicking
arc(880, 812, 120, 52, Math.PI * 0.95, Math.PI * 1.72, 30, C("#f59a3c"));
arc(880, 812, 120, 52, Math.PI * 0.95, Math.PI * 1.72, 30, C("#b85f14"), { a: 0.25 });
for (const a of [1.08, 1.28, 1.48]) {
  const tx = 880 + Math.cos(a * Math.PI) * 120, ty = 812 + Math.sin(a * Math.PI) * 52;
  line([[tx - 8, ty - 16], [tx + 8, ty + 16]], 11, C("#d96f16"), { a: 0.85 });
}
draw(ell(762, 772, 22, 22), C("#ffe3bd"), { stroke: C("#b85f14"), sw: 4 }); // cream tail tip

// ---------- the world's worst alarm clock, giving it EVERYTHING ----------
// slipping feet + dust first (behind the body)
draw(ell(112, 856, 74, 18), C("#7a4a28"), { a: 0.3 });
for (const [dx, dy, dr] of [[70, 828, 26], [118, 842, 34], [292, 836, 28], [332, 848, 20]] as const)
  draw(ell(dx, dy, dr, dr * 0.55), C("#ffffff"), { a: 0.5 });          // skid dust
// legs braced, feet sliding backwards
line([[168, 672], [116, 812]], 24, C("#8f3527"));
line([[252, 672], [292, 800]], 24, C("#8f3527"));
draw(ell(100, 828, 48, 21, -0.14), C("#c6503f"), { stroke: C("#7d2b1e"), sw: 5 });
draw(ell(306, 816, 48, 21, 0.1), C("#c6503f"), { stroke: C("#7d2b1e"), sw: 5 });
for (const [sx, sy] of [[52, 806], [44, 836], [348, 792]] as const)     // skid marks
  line([[sx, sy], [sx + 44, sy + 4]], 6, C("#8a5636"), { a: 0.55 });
// (arms + gripping hands are drawn last, on top of body and blanket)
// bells, ringing themselves ragged
line([[140, 452], [104, 402]], 13, C("#8f3527"));
line([[282, 452], [320, 402]], 13, C("#8f3527"));
draw(ell(96, 384, 62, 44, -0.55), [C("#ffd76e"), C("#e8a83c")], { gradY: [340, 428], stroke: C("#b97f2a"), sw: 5 });
draw(ell(328, 384, 62, 44, 0.55), [C("#ffd76e"), C("#e8a83c")], { gradY: [340, 428], stroke: C("#b97f2a"), sw: 5 });
draw(ell(80, 366, 26, 14, -0.55), C("#ffffff"), { a: 0.65 });
draw(ell(312, 366, 26, 14, 0.55), C("#ffffff"), { a: 0.65 });
line([[212, 428], [212, 386]], 11, C("#8f3527"));                       // hammer stalk
draw(ell(212, 376, 21, 21), C("#c6503f"), { stroke: C("#7d2b1e"), sw: 4 });
// ringing motion arcs round both bells
for (const [cx, cy, s] of [[96, 384, -1], [328, 384, 1]] as const)
  for (const rr of [82, 112])
    arc(cx, cy, rr, rr * 0.82, s < 0 ? Math.PI * 0.72 : Math.PI * -0.28, s < 0 ? Math.PI * 1.28 : Math.PI * 0.28, 9, C("#e2604f"), { a: rr === 82 ? 0.95 : 0.55 });
// body, leaning back with the strain
draw(ell(212, 566, 138, 138), [C("#e2604f"), C("#c0452f")], { gradY: [428, 704], stroke: C("#8f3527"), sw: 7 });
draw(ell(212, 566, 112, 112), [C("#fff8ea"), C("#f7e8c8")], { gradY: [454, 678], stroke: C("#d9c39a"), sw: 4 });
draw(ell(160, 492, 52, 34, -0.5), C("#ffffff"), { a: 0.5 });            // sheen
// tick dots only -- no numerals, no letters
for (let i = 0; i < 12; i++) {
  const a = i * Math.PI / 6;
  draw(ell(212 + Math.cos(a) * 94, 566 + Math.sin(a) * 94, i % 3 === 0 ? 8 : 5, i % 3 === 0 ? 8 : 5), C("#8a6a4a"));
}
// short hands tucked at the top of the dial, clear of the shouting face
line([[212, 500], [212, 462]], 9, C("#33302e"));
line([[212, 500], [244, 482]], 9, C("#33302e"));
draw(ell(212, 500, 10, 10), C("#c6503f"), { stroke: C("#8f3527"), sw: 3 });
// squeezed-shut shouting eyes (><) and angled brows
line([[142, 512], [176, 530]], 11, INK); line([[176, 530], [142, 548]], 11, INK);
line([[282, 512], [248, 530]], 11, INK); line([[248, 530], [282, 548]], 11, INK);
line([[138, 492], [180, 506]], 10, INK);
line([[286, 492], [244, 506]], 10, INK);
// wide-open shouting mouth
draw(ell(212, 624, 36, 42), C("#7d2b1e"), { stroke: C("#5e1f14"), sw: 4 });
draw(ell(212, 648, 24, 16), C("#ff9d8a"));
draw(rrect(188, 588, 48, 16, 7), C("#ffffff"));                         // top teeth
draw(ell(132, 596, 24, 15), C("#ff9d8a"), { a: 0.8 });                  // effort flush
draw(ell(292, 596, 24, 15), C("#ff9d8a"), { a: 0.8 });
// sweat flying off in every direction
for (const [sx, sy, sr] of [[66, 500, 0.7], [44, 588, 1.1], [86, 660, 0.5], [356, 500, -0.7], [368, 596, -1.0]] as const) {
  draw(poly(blob([[sx, sy - 26], [sx + 15, sy + 8], [sx, sy + 22], [sx - 15, sy + 8]], 6)), C("#7ec8e3"), { a: 0.95 });
  draw(ell(sx - 5, sy + 4, 5, 8, sr), C("#ffffff"), { a: 0.85 });
}
// vibration ticks round the whole straining body
for (const [vx, vy, va] of [[52, 440, -0.8], [372, 440, 0.8], [40, 716, -0.4]] as const)
  line([[vx, vy], [vx + Math.sin(va) * 40, vy - Math.cos(va) * 40]], 9, C("#e2604f"), { a: 0.7 });

// arms and gripping hands ON TOP of body and blanket corner, so the
// tug-of-war connection reads at a glance. Hands are staggered along
// the blanket edge (never stacked) so they cannot read as a digit.
line([[292, 570], [342, 600]], 22, C("#c6503f"));
line([[292, 628], [360, 650]], 22, C("#b8452f"));
draw(ell(352, 604, 31, 27, -0.25), C("#fff3da"), { stroke: C("#c9a86f"), sw: 4 });
draw(ell(372, 654, 27, 24, 0.2), C("#fff3da"), { stroke: C("#c9a86f"), sw: 4 });
for (let i = 0; i < 3; i++) line([[340 + i * 14, 584 + i * 4], [352 + i * 13, 612 + i * 3]], 6, C("#c9a86f"));
for (let i = 0; i < 3; i++) line([[360 + i * 13, 638 - i * 2], [370 + i * 12, 664 - i * 2]], 6, C("#c9a86f"));

// warm vignette + gentle grain, posterised so the PNG stays small
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const dx = (x - 512) / 660, dy = (y - 500) / 660;
  const v = clamp01((dx * dx + dy * dy - 0.55) * 0.5);
  const i = (y * W + x) * 4, g = (rnd() - 0.5) * 3;
  px[i] = Math.round((px[i] * (1 - v * 0.3) + g) / 4) * 4;
  px[i + 1] = Math.round((px[i + 1] * (1 - v * 0.32) + g) / 4) * 4;
  px[i + 2] = Math.round((px[i + 2] * (1 - v * 0.28) + g) / 4) * 4;
}

// ---------- PNG encode + gate self-check ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};
for (let y = 0; y < H; y++) {
  const row = y * W * 4, up = row - W * 4, out = y * (1 + W * 4);
  let bestType = 0, bestScore = Infinity;
  const cand = [Buffer.alloc(W * 4), Buffer.alloc(W * 4), Buffer.alloc(W * 4)];
  for (let i = 0; i < W * 4; i++) {
    const v = px[row + i], a = i >= 4 ? px[row + i - 4] : 0, b = y ? px[up + i] : 0, c = y && i >= 4 ? px[up + i - 4] : 0;
    cand[0][i] = (v - a) & 255; cand[1][i] = (v - b) & 255; cand[2][i] = (v - paeth(a, b, c)) & 255;
  }
  [1, 2, 4].forEach((type, k) => {
    let score = 0;
    for (const byte of cand[k]) score += byte < 128 ? byte : 256 - byte;
    if (score < bestScore) { bestScore = score; bestType = type; cand[k].copy(raw, out + 1); }
  });
  raw[out] = bestType;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
// Gate: whole PNG, exactly 1024x1024 (cap is 1024x1024), at most 1 MiB.
if (png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024) throw new Error("gate: dimensions");
if (png.length > 1048576) throw new Error(`gate: ${png.length} bytes > 1 MiB`);
if (png[0] !== 137 || png[1] !== 80 || png[2] !== 78 || png[3] !== 71) throw new Error("gate: not a PNG");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png ${W}x${H} ${png.length} bytes -> ${join(outDir, "entry.png")}`);
