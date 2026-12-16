// CellGenius miniature: tick appliances, see the list the installer receives.
// It adds up typical running watts only. It does not size a system: the demo itself says
// CellGenius confirms the size after a site visit, and this page keeps that line.
const fmtW = (w) => (w >= 1000 ? `${(w / 1000).toLocaleString('en', { maximumFractionDigits: 2 })} kW` : `${w} W`);

export function init(tool) {
  const rows = [...tool.querySelectorAll('[data-app]')];
  const total = tool.querySelector('#sol-total');
  const list = tool.querySelector('#sol-list');
  const heavy = tool.querySelector('#sol-heavy');
  const empty = tool.querySelector('#sol-empty');
  const status = tool.querySelector('#sol-status');

  function read() {
    return rows.map((row) => {
      const box = row.querySelector('input[type="checkbox"]');
      const q = row.querySelector('[data-qty]');
      return {
        row, box, q,
        name: row.dataset.name,
        w: Number(row.dataset.w),
        heavy: row.dataset.heavy === '1',
        on: box.checked,
        qty: Number(q.textContent) || 1,
      };
    });
  }
  function sync(announce) {
    const items = read();
    const on = items.filter((i) => i.on);
    const sum = on.reduce((t, i) => t + i.w * i.qty, 0);
    total.textContent = fmtW(sum);
    list.innerHTML = '';
    for (const i of on) {
      const li = document.createElement('li');
      li.textContent = `${i.name} × ${i.qty} (${fmtW(i.w)}${i.qty > 1 ? ' each' : ''})`;
      list.appendChild(li);
    }
    empty.hidden = on.length > 0;
    heavy.hidden = !on.some((i) => i.heavy);
    for (const i of items) {
      i.row.classList.toggle('is-on', i.on);
      for (const b of i.row.querySelectorAll('[data-step]')) {
        b.disabled = !i.on || (Number(b.dataset.step) < 0 ? i.qty <= 1 : i.qty >= 12);
      }
    }
    tool.classList.remove('is-changed'); void tool.offsetWidth; tool.classList.add('is-changed');
    if (announce) status.textContent = `${on.length} appliances ticked. Running together: ${fmtW(sum)}.`;
  }
  for (const row of rows) {
    row.querySelector('input[type="checkbox"]').addEventListener('change', () => sync(true));
    for (const b of row.querySelectorAll('[data-step]')) {
      b.addEventListener('click', () => {
        const q = row.querySelector('[data-qty]');
        q.textContent = String(Math.min(12, Math.max(1, Number(q.textContent) + Number(b.dataset.step))));
        sync(true);
      });
    }
  }
  tool.classList.add('is-live');
  sync(false);
}
