// Entry point. The page is complete HTML before this runs; this file adds behaviour.
import { applyConfig } from './config-apply.js';
import { initDesk } from './desk.js';
import { initBrief } from './brief.js';
import { initMotion, initLoupe, initVideos } from './motion.js';

const SITE = window.SITE || {};
const FEEDBACK = window.FEEDBACK || [];

applyConfig(document, SITE, FEEDBACK);
document.documentElement.classList.add('js');

initDesk();
initBrief(SITE);
initMotion();
initLoupe();
initVideos();

// The handshake scene needs WebGL. Show its scroll space early (it is far below the first
// screen, so nothing visible moves), and fetch the 3D code only when the visitor gets near it.
const meet = document.getElementById('meet');
if (meet) {
  let gl = null;
  try {
    const c = document.createElement('canvas');
    gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext(); // only a capability check
  } catch { gl = null; }
  if (gl) {
    meet.hidden = false;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      import('./meet.bundle.js').then((m) => m.init(meet)).catch((e) => { console.error('Could not load the handshake scene', e); meet.hidden = true; });
    }, { rootMargin: '1200px 0px' });
    io.observe(meet);
  }
}

// Miniatures load on demand: their code is fetched when they come near the screen.
const lazy = [
  ['#floor-tool', () => import('./floorplan.js')],
  ['#solar-tool', () => import('./solar.js')],
  ['#compare', () => import('./compare.js')],
];
const near = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    near.unobserve(en.target);
    const entry = lazy.find(([sel]) => en.target.matches(sel));
    entry[1]().then((m) => m.init(en.target)).catch((e) => console.error('Could not load', entry[0], e));
  }
}, { rootMargin: '400px 0px' });
for (const [sel] of lazy) {
  const el = document.querySelector(sel);
  if (el) near.observe(el);
}
