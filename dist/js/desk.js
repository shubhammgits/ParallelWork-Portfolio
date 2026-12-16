// Hero: the desk on the customer's side, the enquiry on the owner's side, and the fold between.
// Works with slider, − / + buttons, arrow keys, dragging the width handle, and "Try the desk".
// Simulation only: nothing here sends a message or opens WhatsApp.
import { deskSVG, deskTitle, MIN_W, MAX_W, DEPTH, HEIGHT, LAYOUTS } from './desk-geometry.js';
import { fmt, spoken, UNITS } from './units.js';

const STEP = 50;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => matchMedia('(max-width: 999px)').matches;

export function initDesk(root = document) {
  const hero = root.querySelector('.hero');
  const svg = root.querySelector('#desk');
  if (!hero || !svg) return;
  const art = svg.querySelector('#desk-art');
  const title = svg.querySelector('#desk-title');
  const stage = root.querySelector('.desk-stage');
  const slider = root.querySelector('#desk-width');
  const readout = root.querySelector('#desk-readout');
  const steps = [...root.querySelectorAll('[data-desk-step]')];
  const unitInputs = [...root.querySelectorAll('input[name="unit"]')];
  const msg = {
    width: root.querySelector('[data-msg="width"]'),
    depth: root.querySelector('[data-msg="depth"]'),
    height: root.querySelector('[data-msg="height"]'),
  };
  const widthRow = root.querySelector('[data-msg-row="width"]');
  const status = root.querySelector('#desk-status');
  const foldBtn = root.querySelector('#fold-toggle');
  const tryBtn = root.querySelector('#try-desk');
  const viewBtns = [...root.querySelectorAll('[data-view-btn]')];

  const state = {
    width: Number(slider.value) || 1600,
    unit: (unitInputs.find((i) => i.checked) || {}).value || 'mm',
    layout: 'wide',
    touched: false,
    tween: 0,
  };

  hero.classList.add('is-live');
  // Desktop starts with the owner's page folded shut; the first change opens it.
  setFold(narrow() ? 'open' : 'closed', false);
  setView('customer', false);

  // ---------- rendering ----------
  function pickLayout() {
    const w = stage.getBoundingClientRect().width;
    return w && w < 560 ? 'compact' : 'wide';
  }
  function render() {
    const L = LAYOUTS[state.layout];
    svg.setAttribute('viewBox', `0 0 ${L.vbw} ${L.vbh}`);
    art.innerHTML = deskSVG(state.width, state.unit, state.layout);
    title.textContent = deskTitle(state.width, state.unit);
  }
  function syncText() {
    const u = state.unit;
    readout.value = fmt(state.width, u);
    readout.textContent = fmt(state.width, u);
    slider.value = String(Math.round(state.width / STEP) * STEP);
    slider.setAttribute('aria-valuetext', spoken(state.width, u));
    msg.width.textContent = fmt(state.width, u);
    msg.depth.textContent = fmt(DEPTH, u);
    msg.height.textContent = fmt(HEIGHT, u);
    for (const b of steps) {
      const dir = Number(b.dataset.deskStep) < 0 ? 'narrower' : 'wider';
      b.setAttribute('aria-label', `Make the desk ${dir} (${UNITS[u].step})`);
      b.disabled = dir === 'narrower' ? state.width <= MIN_W : state.width >= MAX_W;
    }
  }
  function flash() {
    for (const el of [widthRow, readout]) {
      if (!el) continue;
      el.classList.remove('is-changed');
      void el.offsetWidth; // restart the highlight so each change is visible
      el.classList.add('is-changed');
    }
    clearTimeout(flash.t);
    flash.t = setTimeout(() => {
      widthRow && widthRow.classList.remove('is-changed');
      readout.classList.remove('is-changed');
    }, 900);
  }
  function announce() {
    status.textContent = `Width ${spoken(state.width, state.unit)}. The owner's message shows the same width.`;
  }

  function firstTouch() {
    if (state.touched) return;
    state.touched = true;
    hero.classList.add('is-touched');
    hero.classList.remove('desk-intro');
    if (!narrow()) setFold('open');
  }

  function setWidth(mm, { animate = false, done } = {}) {
    const to = Math.min(MAX_W, Math.max(MIN_W, Math.round(mm / STEP) * STEP));
    cancelAnimationFrame(state.tween);
    if (!animate || reduce()) {
      const changed = to !== state.width;
      state.width = to;
      render(); syncText();
      if (changed) flash();
      done && done();
      return;
    }
    const from = state.width, t0 = performance.now(), dur = 650;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      state.width = from + (to - from) * ease(p);
      render();
      readout.textContent = fmt(Math.round(state.width / 10) * 10, state.unit);
      if (p < 1) state.tween = requestAnimationFrame(tick);
      else { state.width = to; render(); syncText(); flash(); done && done(); }
    };
    state.tween = requestAnimationFrame(tick);
  }

  // ---------- fold (desktop) and view switch (phones) ----------
  function setFold(mode, animate = true) {
    hero.dataset.fold = mode;
    hero.classList.toggle('no-anim', !animate);
    if (foldBtn) {
      foldBtn.setAttribute('aria-expanded', String(mode === 'open'));
      foldBtn.querySelector('span').textContent = mode === 'open' ? 'Fold it shut' : 'Open the fold';
    }
  }
  function setView(view, animate = true) {
    hero.dataset.view = view;
    hero.classList.toggle('no-anim', !animate);
    for (const b of viewBtns) b.setAttribute('aria-pressed', String(b.dataset.viewBtn === view));
  }

  // ---------- inputs ----------
  slider.addEventListener('input', () => { firstTouch(); setWidth(Number(slider.value)); });
  slider.addEventListener('change', announce);
  for (const b of steps) {
    b.addEventListener('click', () => {
      firstTouch();
      setWidth(state.width + Number(b.dataset.deskStep), { animate: true, done: announce });
    });
  }
  for (const i of unitInputs) {
    i.addEventListener('change', () => {
      if (!i.checked) return;
      firstTouch();
      state.unit = i.value;
      render(); syncText(); flash(); announce();
    });
  }
  foldBtn && foldBtn.addEventListener('click', () => {
    state.touched = true; hero.classList.add('is-touched');
    setFold(hero.dataset.fold === 'open' ? 'closed' : 'open');
  });
  for (const b of viewBtns) {
    b.addEventListener('click', () => { firstTouch(); setView(b.dataset.viewBtn); });
  }
  tryBtn && tryBtn.addEventListener('click', () => {
    firstTouch();
    const target = state.width + 300 <= MAX_W ? state.width + 300 : 1600;
    const phone = narrow();
    if (phone && hero.dataset.view === 'owner') setView('customer');
    if (!phone) setFold('open');
    setWidth(target, {
      animate: true,
      done: () => {
        announce();
        // On phones, show the other side of the fold once the drawing has changed.
        if (phone) setTimeout(() => setView('owner'), reduce() ? 0 : 380);
      },
    });
  });

  // Drag the width handle (pointer capture on the <svg>, which is never re-rendered).
  let drag = null;
  const toSvgX = (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse()).x;
  };
  svg.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.handle')) return;
    e.preventDefault();
    firstTouch();
    const L = LAYOUTS[state.layout];
    drag = { id: e.pointerId, off: toSvgX(e) - (L.x0 + state.width * L.s) };
    svg.setPointerCapture(e.pointerId);
    hero.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const L = LAYOUTS[state.layout];
    setWidth((toSvgX(e) - drag.off - L.x0) / L.s);
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    hero.classList.remove('is-dragging');
    announce();
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // Re-layout when the drawing area changes size (phone ⇄ desktop, rotation).
  const ro = new ResizeObserver(() => {
    const next = pickLayout();
    if (next !== state.layout) { state.layout = next; render(); }
  });
  ro.observe(stage);
  matchMedia('(max-width: 999px)').addEventListener('change', (e) => {
    if (e.matches) setFold('open', false);
    else setFold(state.touched ? 'open' : 'closed', false);
  });

  state.layout = pickLayout();
  render(); syncText();
  if (!reduce()) {
    hero.classList.add('desk-intro');
    setTimeout(() => hero.classList.remove('desk-intro'), 2200);
  }
}
