// "Try the work": a fold you move between the usual chat and the finished request.
// Drag anywhere on it, use the arrow keys on its slider, or press one of the two buttons.
export function init(el) {
  const range = el.querySelector('.cmp-range');
  const buttons = [...el.parentElement.querySelectorAll('[data-split]')];
  el.classList.add('is-ready');

  const set = (v, animate) => {
    v = Math.max(0, Math.min(100, Math.round(v)));
    el.classList.toggle('is-animating', !!animate);
    el.style.setProperty('--split', `${v}%`);
    range.value = String(v);
    range.setAttribute('aria-valuetext',
      v >= 96 ? 'Showing the usual chat' : v <= 4 ? 'Showing the request' : `Fold at ${v} percent: chat on the left, request on the right`);
    for (const b of buttons) b.setAttribute('aria-pressed', String(Number(b.dataset.split) === v));
  };
  range.addEventListener('input', () => set(Number(range.value), false));
  for (const b of buttons) b.addEventListener('click', () => set(Number(b.dataset.split), true));
  el.addEventListener('transitionend', () => el.classList.remove('is-animating'));
  // On narrow screens half-and-half cuts both sides mid-word, so start on the usual chat.
  set(matchMedia('(max-width: 699px)').matches ? 100 : 50, false);
}
