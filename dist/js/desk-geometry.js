// Line drawing of a reception desk (counter with ledge) in oblique projection.
// Pure function: returns SVG markup, so the same code renders the static first frame
// (scripts/prerender.mjs) and every live frame in the browser.
import { fmt } from './units.js';

export const DEPTH = 700;   // mm, sample
export const HEIGHT = 1050; // mm, sample
export const MIN_W = 1200;
export const MAX_W = 2400;

export const LAYOUTS = {
  wide:    { vbw: 720, vbh: 372, s: 0.22,  x0: 76, floor: 296, fs: 15, dimGap: 30 },
  compact: { vbw: 420, vbh: 268, s: 0.128, x0: 44, floor: 196, fs: 15, dimGap: 24 },
};

const r = (n) => Math.round(n * 10) / 10;

export function geometry(widthMM, layout = 'wide') {
  const L = LAYOUTS[layout];
  const W = widthMM * L.s, H = HEIGHT * L.s;
  const k = 0.42, a = (32 * Math.PI) / 180;
  const dx = DEPTH * L.s * k * Math.cos(a), dy = DEPTH * L.s * k * Math.sin(a);
  const ledgeT = 36 * L.s, over = 26 * L.s, plinth = 80 * L.s, inset = 24 * L.s;
  const ledgeD = 320 * L.s * k;
  const ldx = ledgeD * Math.cos(a), ldy = ledgeD * Math.sin(a);
  return { L, W, H, dx, dy, ledgeT, over, plinth, inset, ldx, ldy, x0: L.x0, fl: L.floor };
}

export function deskSVG(widthMM, unit = 'mm', layout = 'wide') {
  const g = geometry(widthMM, layout);
  const { L, W, H, dx, dy, ledgeT, over, plinth, inset, ldx, ldy, x0, fl } = g;
  const top = fl - H;                    // top of ledge
  const bodyTop = top + ledgeT;          // top of front panel
  const x1 = x0 + W;
  const panels = Math.max(2, Math.round(widthMM / 450));
  let joints = '';
  for (let i = 1; i < panels; i++) {
    const x = r(x0 + (W * i) / panels);
    joints += `<line pathLength="1" x1="${x}" y1="${r(bodyTop + 2)}" x2="${x}" y2="${r(fl - plinth)}"/>`;
  }
  const grooveY = r(bodyTop + 44 * L.s);

  const desk = `
  <g class="d-faces">
    <polygon pathLength="1" class="d-body-top" points="${r(x0)},${r(bodyTop)} ${r(x0 + dx)},${r(bodyTop - dy)} ${r(x1 + dx)},${r(bodyTop - dy)} ${r(x1)},${r(bodyTop)}"/>
    <polygon pathLength="1" class="d-top" points="${r(x0 - over)},${r(top)} ${r(x0 - over + ldx)},${r(top - ldy)} ${r(x1 + over + ldx)},${r(top - ldy)} ${r(x1 + over)},${r(top)}"/>
    <polygon pathLength="1" class="d-side" points="${r(x1)},${r(bodyTop)} ${r(x1 + dx)},${r(bodyTop - dy)} ${r(x1 + dx)},${r(fl - dy)} ${r(x1)},${r(fl)}"/>
    <polygon pathLength="1" class="d-side" points="${r(x1 + over)},${r(top)} ${r(x1 + over + ldx)},${r(top - ldy)} ${r(x1 + over + ldx)},${r(top - ldy + ledgeT)} ${r(x1 + over)},${r(top + ledgeT)}"/>
    <rect pathLength="1" class="d-front" x="${r(x0)}" y="${r(bodyTop)}" width="${r(W)}" height="${r(fl - plinth - bodyTop)}"/>
    <rect pathLength="1" class="d-ledge" x="${r(x0 - over)}" y="${r(top)}" width="${r(W + 2 * over)}" height="${r(ledgeT)}"/>
    <rect pathLength="1" class="d-plinth" x="${r(x0 + inset)}" y="${r(fl - plinth)}" width="${r(W - 2 * inset)}" height="${r(plinth)}"/>
  </g>
  <g class="d-lines">${joints}<line pathLength="1" x1="${r(x0)}" y1="${grooveY}" x2="${r(x1)}" y2="${grooveY}"/></g>`;

  // Dimension lines (the accent colour is reserved for measurements).
  const tick = (x, y) => `<line class="tick" x1="${r(x - 5)}" y1="${r(y + 5)}" x2="${r(x + 5)}" y2="${r(y - 5)}"/>`;
  const wy = fl + L.dimGap;
  const hx = x0 - (layout === 'wide' ? 40 : 26);
  const widthDim = `
  <g class="dim dim-w">
    <line x1="${r(x0)}" y1="${r(fl + 6)}" x2="${r(x0)}" y2="${r(wy + 8)}"/>
    <line x1="${r(x1)}" y1="${r(fl + 6)}" x2="${r(x1)}" y2="${r(wy + 8)}"/>
    <line x1="${r(x0)}" y1="${r(wy)}" x2="${r(x1)}" y2="${r(wy)}"/>
    ${tick(x0, wy)}${tick(x1, wy)}
    <text class="dim-label dim-label-w" x="${r(x0 + W / 2)}" y="${r(wy + L.fs + 8)}" text-anchor="middle" font-size="${L.fs + 2}">${fmt(widthMM, unit)}</text>
  </g>`;
  const heightDim = `
  <g class="dim dim-h">
    <line x1="${r(x0 - 6 - over)}" y1="${r(top)}" x2="${r(hx - 8)}" y2="${r(top)}"/>
    <line x1="${r(x0 - 6)}" y1="${r(fl)}" x2="${r(hx - 8)}" y2="${r(fl)}"/>
    <line x1="${r(hx)}" y1="${r(top)}" x2="${r(hx)}" y2="${r(fl)}"/>
    ${tick(hx, top)}${tick(hx, fl)}
    <text class="dim-label" x="${r(hx - 9)}" y="${r((top + fl) / 2)}" text-anchor="middle" font-size="${L.fs}" transform="rotate(-90 ${r(hx - 9)} ${r((top + fl) / 2)})">${fmt(HEIGHT, unit)}</text>
  </g>`;
  const ex = x1 + over + 10, ey = top;
  const depthDim = `
  <g class="dim dim-d">
    <line x1="${r(ex)}" y1="${r(ey + 2)}" x2="${r(ex + dx)}" y2="${r(ey + 2 - dy)}"/>
    ${tick(ex, ey + 2)}${tick(ex + dx, ey + 2 - dy)}
    <text class="dim-label" x="${r(ex + dx + 8)}" y="${r(ey - dy + 6)}" font-size="${L.fs}">${fmt(DEPTH, unit)}</text>
  </g>`;

  const handle = `
  <g class="handle" transform="translate(${r(x1)} ${r(wy)})">
    <rect class="handle-hit" x="-22" y="${r(-(wy - top) - 6)}" width="44" height="${r(wy - top + 30)}"/>
    <circle class="handle-ring" r="13"/>
    <circle class="handle-dot" r="5.5"/>
  </g>`;

  const floor = `<line class="floor" x1="${layout === 'wide' ? 20 : 10}" y1="${fl}" x2="${L.vbw - (layout === 'wide' ? 20 : 10)}" y2="${fl}"/>`;
  return `${floor}${desk}${heightDim}${depthDim}${widthDim}${handle}`;
}

export function deskTitle(widthMM, unit) {
  return `Line drawing of a reception desk, ${fmt(widthMM, unit)} wide, ${fmt(DEPTH, unit)} deep and ${fmt(HEIGHT, unit)} high.`;
}
