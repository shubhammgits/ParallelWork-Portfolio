// Floor plan drawing for the Dynatella miniature (original code, styled after the demo's colours).
export const FP = { vbw: 600, vbh: 430, k: 62, ox: 74, oy: 58, minL: 2, maxL: 8, minW: 2, maxW: 5.5 };
const r = (n) => Math.round(n * 10) / 10;
export const m2 = (l, w) => (Math.round(l * w * 100) / 100).toFixed(2);

export function fpSVG(l, w, name = 'Living room') {
  const { k, ox, oy, vbw, vbh } = FP;
  const W = l * k, H = w * k, x1 = ox + W, y1 = oy + H;
  let grid = '';
  for (let x = ox % k; x < vbw; x += k / 2) grid += `<line x1="${r(x)}" y1="0" x2="${r(x)}" y2="${vbh}"/>`;
  for (let y = oy % k; y < vbh; y += k / 2) grid += `<line x1="0" y1="${r(y)}" x2="${vbw}" y2="${r(y)}"/>`;
  const tick = (x, y) => `<line x1="${r(x - 4)}" y1="${r(y + 4)}" x2="${r(x + 4)}" y2="${r(y - 4)}"/>`;
  return `
  <g class="fp-grid">${grid}</g>
  <rect class="fp-room" x="${ox}" y="${oy}" width="${r(W)}" height="${r(H)}"/>
  <g class="fp-dim">
    <line x1="${ox}" y1="${oy - 24}" x2="${r(x1)}" y2="${oy - 24}"/>${tick(ox, oy - 24)}${tick(x1, oy - 24)}
    <text x="${r(ox + W / 2)}" y="${oy - 33}" text-anchor="middle">${l.toFixed(2)} m</text>
    <line x1="${ox - 24}" y1="${oy}" x2="${ox - 24}" y2="${r(y1)}"/>${tick(ox - 24, oy)}${tick(ox - 24, y1)}
    <text x="${ox - 33}" y="${r(oy + H / 2)}" text-anchor="middle" transform="rotate(-90 ${ox - 33} ${r(oy + H / 2)})">${w.toFixed(2)} m</text>
  </g>
  <text class="fp-name" x="${r(ox + W / 2)}" y="${r(oy + H / 2 - 6)}" text-anchor="middle">${name}</text>
  <text class="fp-m2" x="${r(ox + W / 2)}" y="${r(oy + H / 2 + 22)}" text-anchor="middle">${m2(l, w)} m²</text>
  <g class="fp-handle" transform="translate(${r(x1)} ${r(y1)})">
    <circle class="fp-hit" r="26"/><circle class="fp-dot" r="9"/>
  </g>`;
}
