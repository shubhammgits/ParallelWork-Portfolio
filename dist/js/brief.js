// "What do customers keep asking you?" → an editable brief for us.
// Our contact details come from site.config.js only (each person's whatsapp/email, plus an
// optional shared studio contact). We never ask for, store or use the visitor's phone number.
// If none of our details are configured, only "Copy brief" shows.
export const digits = (s) => String(s || '').replace(/\D/g, '');
export const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());

export function composeBrief({ studio, business, question, detail }) {
  const lines = [`Hello ${studio},`, '', `Business: ${business}`, `What customers keep asking: ${question}`];
  if (detail) lines.push(`Detail: ${detail}`);
  lines.push('', 'Could you show us how our website could answer this?');
  return lines.join('\n');
}

// Everyone who can receive a brief, in config order: the shared studio number first if set,
// then each person with a number. Emails are collected the same way and sent as one message.
export function recipients(site = {}) {
  const wa = [];
  const mail = [];
  const c = site.contact || {};
  if (digits(c.whatsapp).length >= 8) wa.push({ name: '', number: digits(c.whatsapp) });
  if (validEmail(c.email)) mail.push(c.email.trim());
  for (const p of site.people || []) {
    if (digits(p.whatsapp).length >= 8) wa.push({ name: p.name || '', number: digits(p.whatsapp) });
    if (validEmail(p.email)) mail.push(p.email.trim());
  }
  return { wa, mail: [...new Set(mail)] };
}

export function whatsappUrl(number, text) {
  const n = digits(number);
  return n.length >= 8 ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : '';
}

export function initBrief(site = {}) {
  const form = document.getElementById('brief-form');
  if (!form) return;
  const business = form.querySelector('#b-business');
  const detail = form.querySelector('#b-detail');
  const qGroup = form.querySelector('#b-question');
  const out = document.getElementById('brief-out');
  const text = document.getElementById('brief-text');
  const waList = document.getElementById('brief-wa');
  const mail = document.getElementById('brief-mail');
  const copy = document.getElementById('brief-copy');
  const status = document.getElementById('brief-status');
  const noContact = document.getElementById('brief-nocontact');
  const studio = (site.studio && site.studio.name) || 'Parallel Work';
  const who = recipients(site);
  const hasWa = who.wa.length > 0;
  const email = who.mail.join(',');
  mail.textContent = who.mail.length > 1 ? 'Email it to us both' : 'Email it';
  // One WhatsApp button per person; the text is the same brief for each.
  const waLinks = who.wa.map((r) => {
    const a = document.createElement('a');
    a.className = 'btn btn-primary';
    a.target = '_blank'; a.rel = 'noopener';
    a.dataset.number = r.number;
    a.textContent = r.name ? `Send to ${r.name} on WhatsApp` : 'Send on WhatsApp';
    waList.appendChild(a);
    return a;
  });

  const err = (field, msg) => {
    const box = document.getElementById(field + '-err');
    const input = field === 'b-question' ? qGroup : document.getElementById(field);
    box.textContent = msg || '';
    box.hidden = !msg;
    if (field === 'b-question') qGroup.toggleAttribute('aria-invalid', !!msg);
    else input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  };
  const chosen = () => form.querySelector('input[name="question"]:checked');

  function links() {
    const t = text.value.trim();
    waList.hidden = !hasWa;
    mail.hidden = !email;
    noContact.hidden = hasWa || !!email;
    for (const a of waLinks) a.href = whatsappUrl(a.dataset.number, t);
    if (email) {
      const subject = `Website brief: ${business.value.trim() || 'my business'}`;
      mail.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(t)}`;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const b = business.value.trim();
    const q = chosen();
    const ok1 = err('b-business', b.length < 2 ? 'Add your business name, or what you sell and where.' : '');
    const ok2 = err('b-question', q ? '' : 'Choose the question customers ask most, or "Something else".');
    if (!ok1) { business.focus(); return; }
    if (!ok2) { form.querySelector('input[name="question"]').focus(); return; }
    let question = q.value;
    if (q.value === 'Something else') question = detail.value.trim() ? 'Something else (see detail)' : 'Something else';
    text.value = composeBrief({ studio, business: b, question, detail: detail.value.trim().replace(/\s+/g, ' ') });
    out.hidden = false;
    out.classList.remove('is-new'); void out.offsetWidth; out.classList.add('is-new');
    links();
    status.textContent = 'Brief written. You can edit it before sending.';
    // Bring the whole brief into view below the sticky header, then put the cursor in it.
    out.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    text.focus({ preventScroll: true });
  });
  business.addEventListener('input', () => { if (business.getAttribute('aria-invalid') === 'true') err('b-business', business.value.trim().length < 2 ? 'Add your business name, or what you sell and where.' : ''); });
  form.addEventListener('change', (e) => { if (e.target.name === 'question') err('b-question', ''); });
  text.addEventListener('input', links);

  copy.addEventListener('click', async () => {
    const t = text.value;
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch { /* fall back below */ }
    if (!ok) {
      text.focus(); text.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    status.textContent = ok ? 'Brief copied.' : 'Copy did not work in this browser. Select the text above and copy it by hand.';
  });
}
