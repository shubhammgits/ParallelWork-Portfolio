// Dynatella miniature: one room, resizable by buttons, by dragging the corner, or by one tap
// ("Make it 5 × 3 m"). The request card mirrors the plan and never shows a price.
import { FP, fpSVG, m2 } from './fp-geometry.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const snap = (v) => Math.round(v * 2) / 2;
const clampL = (v) => Math.min(FP.maxL, Math.max(FP.minL, v));
const clampW = (v) => Math.min(FP.maxW, Math.max(FP.minW, v));

export function init(tool) {
  const svg = tool.querySelector('#fp-svg');
  const art = svg.querySelector('#fp-art');
  const title = svg.querySelector('#fp-title');
  const area = tool.querySelector('#fp-area');
  const lOut = tool.querySelector('#fp-l');
  const wOut = tool.querySelector('#fp-w');
  const five = tool.querySelector('#fp-five');
  const req = {
    size: tool.querySelector('[data-req="size"]'),
    area: tool.querySelector('[data-req="area"]'),
    total: tool.querySelector('[data-req="total"]'),
  };
  const status = tool.querySelector('#fp-status');
  const s = { l: 4, w: 3, raf: 0 };

  function paint(l, w) {
    art.innerHTML = fpSVG(l, w);
  }
  function sync() {
    const a = m2(s.l, s.w);
    area.textContent = a;
    lOut.textContent = `${s.l.toFixed(1)} m`;
    wOut.textContent = `${s.w.toFixed(1)} m`;
    req.size.textContent = `${s.l.toFixed(2)} × ${s.w.toFixed(2)} m`;
    req.area.textContent = `${a} m²`;
    req.total.textContent = `${a} m²`;
    title.textContent = `Floor plan of a living room, ${s.l} by ${s.w} metres, ${a} square metres.`;
    for (const b of tool.querySelectorAll('[data-fp]')) {
      const dim = b.dataset.fp, d = Number(b.dataset.d);
      const v = s[dim] + d;
      b.disabled = dim === 'l' ? v < FP.minL || v > FP.maxL : v < FP.minW || v > FP.maxW;
    }
    const isFive = s.l === 5 && s.w === 3;
    five.textContent = isFive ? 'Back to 4 × 3 m' : 'Make it 5 × 3 m';
    tool.classList.toggle('is-five', isFive);
  }
  function say() {
    status.textContent = `Living room ${s.l} by ${s.w} metres. Floor area ${m2(s.l, s.w)} square metres. The request shows the same.`;
  }
  function flash() {
    tool.classList.remove('is-changed'); void tool.offsetWidth; tool.classList.add('is-changed');
    clearTimeout(flash.t); flash.t = setTimeout(() => tool.classList.remove('is-changed'), 900);
  }

  function setSize(l, w, animate) {
    l = clampL(snap(l)); w = clampW(snap(w));
    cancelAnimationFrame(s.raf);
    if (!animate || reduce()) { s.l = l; s.w = w; paint(l, w); sync(); flash(); return; }
    const from = { l: s.l, w: s.w }, t0 = performance.now(), dur = 700;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    s.l = l; s.w = w; // target is the state; the drawing and the number catch up
    const fromArea = from.l * from.w, toArea = l * w;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p);
      const cl = from.l + (l - from.l) * e, cw = from.w + (w - from.w) * e;
      paint(cl, cw);
      area.textContent = (fromArea + (toArea - fromArea) * e).toFixed(2);
      if (p < 1) s.raf = requestAnimationFrame(step);
      else { paint(l, w); sync(); flash(); }
    };
    sync(); area.textContent = fromArea.toFixed(2);
    s.raf = requestAnimationFrame(step);
  }

  five.addEventListener('click', () => {
    const isFive = s.l === 5 && s.w === 3;
    setSize(isFive ? 4 : 5, 3, true); say();
  });
  for (const b of tool.querySelectorAll('[data-fp]')) {
    b.addEventListener('click', () => {
      const d = Number(b.dataset.d);
      if (b.dataset.fp === 'l') setSize(s.l + d, s.w, true); else setSize(s.l, s.w + d, true);
      say();
    });
  }

  // Drag the corner.
  let drag = null;
  const pt = (e) => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  };
  svg.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.fp-handle')) return;
    e.preventDefault(); drag = e.pointerId; svg.setPointerCapture(e.pointerId); tool.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag !== e.pointerId) return;
    const p = pt(e);
    const l = clampL(snap((p.x - FP.ox) / FP.k)), w = clampW(snap((p.y - FP.oy) / FP.k));
    if (l !== s.l || w !== s.w) { s.l = l; s.w = w; paint(l, w); sync(); }
  });
  const end = (e) => { if (drag !== e.pointerId) return; drag = null; tool.classList.remove('is-dragging'); flash(); say(); };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);

  tool.classList.add('is-live');
  paint(s.l, s.w); sync();
}
