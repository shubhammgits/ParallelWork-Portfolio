// "We meet halfway": two original 3D figures, Shubham (left) and Anshul (right).
// Scroll moves them: they walk in, a blue measuring line between their hands counts down,
// they shake hands on the page's fold, then turn and walk on together to the next section.
//
// Source file. It is bundled (tree-shaken three.js) into src/js/meet.bundle.js by
// `npm run bundle` (also part of `npm run build`). Edit here, not in the bundle.
//
// Everything is built from primitives in code: no downloaded models, no faces.
// Rendering only happens while something changes; the loop stops when the scene settles.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  CapsuleGeometry, SphereGeometry, CircleGeometry, HemisphereLight, DirectionalLight, Vector3,
  Quaternion, CanvasTexture, BufferGeometry, LineBasicMaterial, Line, Float32BufferAttribute,
  NeutralToneMapping, SRGBColorSpace, MathUtils,
} from 'three';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));            // 0..1 within [a, b]
const ease = (t) => t * t * (3 - 2 * t);                         // smoothstep
const lerp = MathUtils.lerp;
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

// Timeline (scroll progress 0..1)
const T = {
  walkIn: [0.0, 0.36],
  turnIn: [0.34, 0.42],
  raise: [0.40, 0.48],
  shake: [0.48, 0.66],
  release: [0.66, 0.72],
  turnOut: [0.70, 0.80],
  walkOut: [0.78, 1.0],
};
export const PHASES = (p) => (p < T.raise[0] ? 'approach' : p < T.shake[0] ? 'reach' : p < T.release[0] ? 'shake' : p < T.walkOut[0] ? 'release' : 'walk-on');

// ---------- figure ----------
const LEN = { upper: 0.29, fore: 0.27, thigh: 0.44, shin: 0.44 };

function figure(colors) {
  const mat = (c, r = 0.82) => new MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const skin = mat(colors.skin, 0.7), top = mat(colors.top), legs = mat(colors.legs), shoe = mat(colors.shoe, 0.6), hair = mat(colors.hair, 0.9);
  const cap = (r, l, m) => new Mesh(new CapsuleGeometry(r, l, 6, 14), m);
  const ball = (r, m) => new Mesh(new SphereGeometry(r, 20, 14), m);

  const root = new Group();
  const body = new Group(); root.add(body);
  const pelvis = ball(0.15, legs); pelvis.scale.set(1.05, 0.7, 0.72); pelvis.position.y = 0.95; body.add(pelvis);

  const leg = (side) => {
    const hip = new Group(); hip.position.set(0.095 * side, 0.92, 0); body.add(hip);
    const thigh = cap(0.078, LEN.thigh - 0.12, legs); thigh.position.y = -LEN.thigh / 2; hip.add(thigh);
    const knee = new Group(); knee.position.y = -LEN.thigh; hip.add(knee);
    const shin = cap(0.064, LEN.shin - 0.1, legs); shin.position.y = -LEN.shin / 2; knee.add(shin);
    const ankle = new Group(); ankle.position.y = -LEN.shin; knee.add(ankle);
    const foot = cap(0.05, 0.13, shoe); foot.rotation.x = Math.PI / 2; foot.scale.set(1.15, 1, 0.75); foot.position.set(0, -0.005, 0.05); ankle.add(foot);
    return { hip, knee, ankle };
  };
  const L = { leg: leg(1) }, R = { leg: leg(-1) };

  const spine = new Group(); spine.position.y = 0.98; body.add(spine);
  const torso = cap(0.17, 0.26, top); torso.scale.set(1.18, 1, 0.74); torso.position.y = 0.22; spine.add(torso);
  const neck = new Group(); neck.position.y = 0.46; spine.add(neck);
  const neckMesh = cap(0.045, 0.05, skin); neckMesh.position.y = 0.03; neck.add(neckMesh);
  const head = new Group(); head.position.y = 0.155; neck.add(head);
  const skull = ball(0.112, skin); skull.scale.set(0.95, 1.12, 1.0); head.add(skull);
  const nose = ball(0.02, skin); nose.position.set(0, -0.01, 0.108); head.add(nose);
  for (const s of [1, -1]) { const ear = ball(0.024, skin); ear.scale.set(0.5, 1, 0.8); ear.position.set(0.106 * s, 0, -0.005); head.add(ear); }
  colors.hairStyle(head, hair, ball);

  const arm = (side) => {
    const shoulder = new Group(); shoulder.position.set(0.205 * side, 0.4, 0); spine.add(shoulder);
    const upper = cap(0.058, LEN.upper - 0.09, top); upper.position.y = -LEN.upper / 2; shoulder.add(upper);
    const elbow = new Group(); elbow.position.y = -LEN.upper; shoulder.add(elbow);
    const fore = cap(0.048, LEN.fore - 0.08, top); fore.position.y = -LEN.fore / 2 + 0.02; elbow.add(fore);
    const hand = ball(0.047, skin); hand.scale.set(0.85, 1.15, 1); hand.position.y = -LEN.fore; elbow.add(hand);
    return { shoulder, elbow, hand };
  };
  L.arm = arm(1); R.arm = arm(-1);
  return { root, body, spine, head, L, R };
}

// Short cropped hair for Shubham, a fuller side-parted crop for Anshul (generic, not a likeness).
const hairS = (head, m, ball) => {
  const h = ball(0.12, m); h.scale.set(0.98, 0.7, 1.02); h.position.set(0, 0.05, -0.012); head.add(h);
};
const hairA = (head, m, ball) => {
  const h = ball(0.122, m); h.scale.set(1.0, 0.78, 1.04); h.position.set(0, 0.055, -0.014); head.add(h);
  const s = ball(0.07, m); s.scale.set(1.2, 0.6, 1); s.position.set(0.045, 0.1, 0.05); head.add(s);
};

// Rest/walk pose. phase in radians; amount 0 = standing, 1 = full stride.
function pose(f, phase, amount) {
  const s = Math.sin(phase), c = Math.cos(phase);
  f.L.leg.hip.rotation.x = -s * 0.48 * amount;
  f.R.leg.hip.rotation.x = s * 0.48 * amount;
  f.L.leg.knee.rotation.x = (0.08 + 0.62 * Math.max(0, c)) * amount;
  f.R.leg.knee.rotation.x = (0.08 + 0.62 * Math.max(0, -c)) * amount;
  f.L.leg.ankle.rotation.x = -f.L.leg.knee.rotation.x * 0.35 - f.L.leg.hip.rotation.x * 0.4;
  f.R.leg.ankle.rotation.x = -f.R.leg.knee.rotation.x * 0.35 - f.R.leg.hip.rotation.x * 0.4;
  f.L.arm.shoulder.rotation.set(s * 0.34 * amount, 0, 0.07);
  f.R.arm.shoulder.rotation.set(-s * 0.34 * amount, 0, -0.07);
  f.L.arm.elbow.rotation.set(-0.18 - 0.12 * amount * Math.max(0, -s), 0, 0);
  f.R.arm.elbow.rotation.set(-0.18 - 0.12 * amount * Math.max(0, s), 0, 0);
  f.body.position.y = (0.026 * (1 - Math.abs(s)) - 0.013) * amount;
  f.spine.rotation.set(0.035 * amount, -s * 0.06 * amount, 0);
  f.head.rotation.set(0, s * 0.04 * amount, 0);
}

// Two-bone IK for the right arm towards a world target, blended with the current pose by w.
const _v = new Vector3(), _s = new Vector3(), _d = new Vector3(), _n = new Vector3(), _u = new Vector3(), _e = new Vector3(), _f = new Vector3();
const _q = new Quaternion(), _qp = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), DOWN = new Vector3(0, -1, 0);
function reach(f, target, w) {
  if (w <= 0) return;
  const { shoulder, elbow } = f.R.arm;
  f.root.updateMatrixWorld(true);
  shoulder.getWorldPosition(_s);
  _d.subVectors(target, _s);
  const a = LEN.upper, b = LEN.fore;
  const dist = Math.min(_d.length(), (a + b) * 0.985);
  _d.normalize();
  // Bend in the plane of (target direction, down), elbow pointing down and back.
  _n.crossVectors(_d, DOWN).normalize();
  const alpha = Math.acos(MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
  _u.copy(_d).applyAxisAngle(_n, alpha);                 // upper arm direction (world)
  _e.copy(_s).addScaledVector(_u, a);                     // elbow position
  _v.copy(_s).addScaledVector(_d, dist);                  // reachable target
  _f.subVectors(_v, _e).normalize();                      // forearm direction (world)
  shoulder.parent.getWorldQuaternion(_qp);
  _qa.setFromUnitVectors(DOWN, _u.clone().applyQuaternion(_qp.clone().invert()));
  const shoulderWorld = _qp.clone().multiply(_qa);
  _qb.setFromUnitVectors(DOWN, _f.clone().applyQuaternion(shoulderWorld.invert()));
  shoulder.quaternion.slerp(_qa, w);
  elbow.quaternion.slerp(_qb, w);
}

function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function init(section) {
  const stage = section.querySelector('.meet-stage');
  const canvas = section.querySelector('.meet-canvas');
  const names = { s: section.querySelector('[data-who="s"]'), a: section.querySelector('[data-who="a"]') };
  const dimEl = section.querySelector('.meet-dim');
  const noteEl = section.querySelector('.meet-note');
  const seamEl = section.querySelector('.meet-seam');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    section.hidden = true; // no WebGL: the rest of the page is unaffected
    return;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new HemisphereLight(0xfff3e3, 0x2a241f, 1.6));
  const key = new DirectionalLight(0xfff0dc, 2.4); key.position.set(-3, 5, 4); scene.add(key);
  const fill = new DirectionalLight(0xffe9d2, 0.7); fill.position.set(4, 2, 5); scene.add(fill);
  const rim = new DirectionalLight(0xa4dded, 2.0); rim.position.set(2.5, 3, -4); scene.add(rim);

  const S = figure({ skin: 0xa77a5c, top: 0xe8e0d2, legs: 0x5a524a, shoe: 0x2a2521, hair: 0x1d1714, hairStyle: hairS });
  const A = figure({ skin: 0x9c6f52, top: 0x6f8996, legs: 0x3d4a54, shoe: 0x2a2521, hair: 0x1d1714, hairStyle: hairA });
  scene.add(S.root, A.root);

  const blobTex = blobTexture();
  const blob = () => { const m = new Mesh(new CircleGeometry(0.42, 32), new MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(1.35, 1, 1); m.position.y = 0.002; scene.add(m); return m; };
  const blobS = blob(), blobA = blob();

  // Floor line and the blue measuring line between the two right hands.
  const floor = new Line(new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-30, 0, 0, 30, 0, 0], 3)), new LineBasicMaterial({ color: 0x3b352e }));
  scene.add(floor);
  const measureGeo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  const measure = new Line(measureGeo, new LineBasicMaterial({ color: 0xa4dded, transparent: true, depthTest: false }));
  measure.renderOrder = 2; scene.add(measure);

  // ---------- layout ----------
  let W = 1, H = 1, seamX = 0.5, edgeL = -3, edgeR = 3;
  const hitPlane = (ndcX) => {
    const v = new Vector3(ndcX, -0.2, 0.5).unproject(camera).sub(camera.position).normalize();
    const t = -camera.position.z / v.z;
    return camera.position.x + v.x * t;
  };
  function layout() {
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // Keep at least 2.3 m of floor in view on narrow screens.
    const halfFov = MathUtils.degToRad(camera.fov / 2);
    const distForWidth = 2.3 / (2 * Math.tan(halfFov) * camera.aspect);
    const dist = Math.max(5.2, distForWidth);
    camera.position.set(0, 1.2, dist);
    camera.lookAt(0, 0.93, 0);
    // On wide screens the hands meet on the page's fold (the margin rule); on phones, in the middle.
    const rule = document.querySelector('#about .sg > .margin');
    const wide = matchMedia('(min-width: 1000px)').matches && rule;
    seamX = wide ? rule.getBoundingClientRect().left - r.left : W / 2;
    camera.setViewOffset(W, H, W / 2 - seamX, 0, W, H);
    camera.updateProjectionMatrix();
    seamEl.hidden = !wide;
    seamEl.style.left = `${seamX}px`;
    edgeL = hitPlane(-1); edgeR = hitPlane(1);
    draw(state.shown);
  }

  // ---------- choreography ----------
  const MEET = { s: new Vector3(-0.36, 0, -0.17), a: new Vector3(0.44, 0, 0.17) };
  const yawFace = { s: Math.PI / 2, a: -Math.PI / 2 };
  const yawGreet = { s: Math.PI / 2 - 0.3, a: -Math.PI / 2 + 0.3 };
  const STRIDE = 1.15;
  const target = new Vector3(), hs = new Vector3(), ha = new Vector3(), mid = new Vector3();

  function place(f, x, z, yaw, walkDist, walkAmt) {
    f.root.position.set(x, 0, z);
    f.root.rotation.y = yaw;
    pose(f, (walkDist / STRIDE) * Math.PI * 2, walkAmt);
  }

  function draw(p) {
    // Approach
    const wi = seg(p, ...T.walkIn), ein = ease(wi);
    const startS = edgeL - 0.7, startA = edgeR + 0.7;
    let xs = lerp(startS, MEET.s.x, ein), xa = lerp(startA, MEET.a.x, ein);
    let zs = MEET.s.z, za = MEET.a.z;
    let distS = Math.abs(xs - startS), distA = Math.abs(xa - startA);
    let walkAmt = wi < 1 ? Math.min(1, wi * 10, (1 - wi) * 7 + 0.15) : 0;
    // Turn towards each other, then towards the camera a little.
    const ti = ease(seg(p, ...T.turnIn));
    let yawS = lerp(yawFace.s, yawGreet.s, ti), yawA = lerp(yawFace.a, yawGreet.a, ti);
    // Walk on: both turn to face the next section (to the right) and leave together.
    const to = ease(seg(p, ...T.turnOut)), wo = seg(p, ...T.walkOut), ewo = wo * wo * (1.6 - 0.6 * wo);
    if (to > 0) {
      yawS = lerpAngle(yawS, Math.PI / 2, to);
      yawA = lerpAngle(yawA, Math.PI / 2, to);
      zs = lerp(zs, -0.42, to); za = lerp(za, 0.28, to);
    }
    if (wo > 0) {
      const endX = edgeR + 1.4;
      const nxs = lerp(MEET.s.x, endX, ewo), nxa = lerp(MEET.a.x, endX + 0.5, ewo);
      distS = nxs - MEET.s.x; distA = nxa - MEET.a.x;
      xs = nxs; xa = nxa;
      walkAmt = Math.min(1, wo * 8);
    }
    place(S, xs, zs, yawS, distS, walkAmt);
    place(A, xa, za, yawA, distA, walkAmt);

    // Reach and shake: both right hands go to one point between their shoulders.
    const w = ease(seg(p, ...T.raise)) * (1 - ease(seg(p, ...T.release)));
    const sh = seg(p, ...T.shake);
    const shakeAmp = Math.sin(sh * Math.PI); // swells and settles
    S.root.updateMatrixWorld(true); A.root.updateMatrixWorld(true);
    S.R.arm.shoulder.getWorldPosition(hs); A.R.arm.shoulder.getWorldPosition(ha);
    target.addVectors(hs, ha).multiplyScalar(0.5);
    target.y = 1.06 + Math.sin(sh * Math.PI * 6) * 0.045 * shakeAmp;
    reach(S, target, w); reach(A, target, w);
    if (w > 0) {
      const lean = 0.06 * w;
      S.spine.rotation.x += lean; A.spine.rotation.x += lean;
      const nod = Math.sin(sh * Math.PI * 3) * 0.06 * shakeAmp;
      S.head.rotation.x = nod; A.head.rotation.x = -nod * 0.8;
    }

    blobS.position.set(xs, 0.002, zs); blobA.position.set(xa, 0.002, za);

    // Measuring line between the two right hands.
    scene.updateMatrixWorld(true);
    S.R.arm.hand.getWorldPosition(hs); A.R.arm.hand.getWorldPosition(ha);
    const gap = Math.max(0, hs.distanceTo(ha) - 0.09);
    const pos = measureGeo.attributes.position;
    pos.setXYZ(0, hs.x, hs.y, hs.z); pos.setXYZ(1, ha.x, ha.y, ha.z); pos.needsUpdate = true;
    const showMeasure = p < T.raise[1] && gap > 0.03 && p > 0.02;
    measure.visible = showMeasure;

    renderer.render(scene, camera);

    // HTML overlays: names under the figures, the measurement, the hand note.
    const project = (v) => { const q = v.clone().project(camera); return [(q.x * 0.5 + 0.5) * W, (-q.y * 0.5 + 0.5) * H]; };
    const nameAlpha = 1 - ease(seg(p, 0.7, 0.8));
    for (const [k, f] of [['s', S], ['a', A]]) {
      const [x, y] = project(new Vector3(f.root.position.x, 0, f.root.position.z));
      names[k].style.transform = `translate(${x.toFixed(1)}px, ${(y + 14).toFixed(1)}px) translateX(-50%)`;
      names[k].style.opacity = String(nameAlpha * (x > -40 && x < W + 40 ? 1 : 0));
    }
    mid.addVectors(hs, ha).multiplyScalar(0.5);
    const [mx, my] = project(mid);
    dimEl.textContent = `${Math.round(gap * 1000)} mm`;
    dimEl.style.transform = `translate(${mx.toFixed(1)}px, ${(my - 30).toFixed(1)}px) translateX(-50%)`;
    dimEl.style.opacity = showMeasure ? '1' : '0';
    const [tx, ty] = project(new Vector3(target.x, 2.02, target.z));
    noteEl.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) translateX(-50%) rotate(-4deg)`;
    noteEl.style.opacity = p > T.shake[0] - 0.01 && p < T.release[0] ? '1' : '0';

    stage.dataset.phase = PHASES(p);
    stage.dataset.progress = p.toFixed(3);
  }

  // ---------- scroll ----------
  const state = { target: 0, shown: 0, raf: 0, last: 0 };
  const track = section.querySelector('.meet-track');
  function progressFromScroll() {
    const r = track.getBoundingClientRect();
    const range = r.height - stage.getBoundingClientRect().height;
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 56;
    return range > 0 ? clamp01((bar - r.top) / range) : 0.56;
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - (state.last || now)) / 1000); state.last = now;
    const k = 1 - Math.exp(-dt * 9);
    state.shown += (state.target - state.shown) * k;
    if (Math.abs(state.target - state.shown) < 0.0005) state.shown = state.target;
    draw(state.shown);
    if (state.shown !== state.target) state.raf = requestAnimationFrame(tick);
    else { state.raf = 0; state.last = 0; }
  }
  function onScroll() {
    state.target = progressFromScroll();
    if (!state.raf) state.raf = requestAnimationFrame(tick);
  }

  if (reduce) {
    // One still frame of the handshake. No scroll-linked motion.
    state.target = state.shown = 0.6;
    section.classList.add('is-still');
  } else {
    addEventListener('scroll', onScroll, { passive: true });
    state.target = state.shown = progressFromScroll();
  }
  new ResizeObserver(() => layout()).observe(stage);
  section.classList.add('is-live');
  layout();
  // Test hook: jump to a progress value without scrolling (used by scripts/test.mjs).
  section.meetDraw = (p) => { state.target = state.shown = p; draw(p); };
}
