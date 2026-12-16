// Scroll and pointer motion. Every effect answers something the visitor does and comes to rest.
// - The margin rule draws downward as a case scrolls in: the hero's seam carrying on as the margin.
// - Frames unmask once, from the seam side.
// - On fine pointers, a loupe magnifies contact-sheet frames, like reading a proof sheet.
// With reduced motion none of this runs and everything is shown in its final state.
export function initMotion() {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  root.classList.add('motion');

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  const rules = [...document.querySelectorAll('[data-rule]')];
  let queued = false;
  const update = () => {
    queued = false;
    const vh = innerHeight;
    for (const el of rules) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) { if (r.bottom < 0) el.style.setProperty('--draw', '1'); continue; }
      const p = Math.min(1, Math.max(0, (vh * 0.92 - r.top) / Math.max(1, r.height * 0.9)));
      el.style.setProperty('--draw', p.toFixed(3));
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

export function initLoupe() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const lens = document.createElement('div');
  lens.className = 'loupe';
  lens.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lens);
  const Z = 2.2;
  for (const frame of document.querySelectorAll('[data-loupe]')) {
    const img = frame.querySelector('img');
    if (!img) continue;
    frame.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !frame.querySelector('img')) return;
      lens.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      lens.classList.add('is-on');
    });
    frame.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = img.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) { lens.classList.remove('is-on'); return; }
      lens.classList.add('is-on');
      lens.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      lens.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
      lens.style.backgroundPosition = `${-(x * Z) + 80}px ${-(y * Z) + 80}px`;
    });
    frame.addEventListener('pointerleave', () => lens.classList.remove('is-on'));
  }
}

// Short muted recordings load only when the visitor asks for them.
export function initVideos() {
  for (const btn of document.querySelectorAll('[data-video]')) {
    btn.addEventListener('click', () => {
      const frame = btn.closest('.frame');
      const img = frame.querySelector('img');
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.controls = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.poster = btn.dataset.poster || '';
      v.width = img ? img.width : 960; v.height = img ? img.height : 504;
      v.setAttribute('aria-label', btn.dataset.label || 'Muted recording');
      const src = document.createElement('source');
      src.src = btn.dataset.video; src.type = 'video/mp4';
      v.appendChild(src);
      const holder = frame.querySelector('.frame-media');
      holder.textContent = '';
      holder.appendChild(v);
      frame.classList.add('has-video');
      btn.remove();
      v.play().catch(() => {});
      v.focus();
    }, { once: true });
  }
}
