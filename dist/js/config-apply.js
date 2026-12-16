// Applies site.config.js and content/feedback.js to the page.
// Runs in the browser (app.js) and at build time on a jsdom document (scripts/build.mjs),
// so it uses plain DOM calls only and writes text with textContent, never innerHTML.
export const STATUSES = ['Concept demo', 'Commissioned', 'Launched'];

export function safeUrl(u) {
  if (typeof u !== 'string' || !u.trim()) return '';
  try {
    const url = new URL(u.trim());
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

export function approvedFeedback(list) {
  return (Array.isArray(list) ? list : []).filter((f) =>
    f && f.permissionToPublish === true &&
    typeof f.quote === 'string' && f.quote.trim() &&
    typeof f.person === 'string' && f.person.trim());
}

export function applyConfig(doc, site = {}, feedback = []) {
  const studio = site.studio || {};
  const setText = (sel, v) => { if (v) doc.querySelectorAll(sel).forEach((n) => { n.textContent = v; }); };
  setText('[data-bind="studio.name"]', studio.name);
  setText('[data-bind="studio.people"]', studio.people);
  if (studio.name) {
    doc.title = studio.people ? `${studio.name} / ${studio.people}` : studio.name;
    doc.querySelectorAll('[data-bind-label="studio.name"]').forEach((n) => n.setAttribute('aria-label', `${studio.name}, back to top`));
  }

  // People: names, roles, bios, links, portraits.
  for (const p of site.people || []) {
    for (const el of doc.querySelectorAll(`[data-person="${p.id}"]`)) {
      el.querySelectorAll('[data-bind="person.name"]').forEach((n) => { if (p.name) n.textContent = p.name; });
      el.querySelectorAll('[data-bind="person.role"]').forEach((n) => { n.textContent = p.role || ''; n.hidden = !p.role; });
      el.querySelectorAll('[data-bind="person.bio"]').forEach((n) => { n.textContent = p.bio || ''; n.hidden = !p.bio; });
      el.querySelectorAll('[data-bind="person.links"]').forEach((ul) => {
        ul.textContent = '';
        for (const l of p.links || []) {
          const href = safeUrl(l && l.url);
          if (!href || !l.label) continue;
          const li = doc.createElement('li');
          const a = doc.createElement('a');
          a.href = href; a.textContent = l.label; a.rel = 'me noopener';
          li.appendChild(a); ul.appendChild(li);
        }
        ul.hidden = !ul.children.length;
      });
      const frame = el.querySelector('.portrait');
      if (frame && p.portrait && !frame.querySelector('img')) {
        const img = doc.createElement('img');
        img.src = p.portrait;
        img.alt = `Portrait of ${p.name}`;
        img.width = 1600; img.height = 2000;
        img.loading = 'lazy'; img.decoding = 'async';
        if (p.portraitPosition) img.style.objectPosition = p.portraitPosition;
        frame.appendChild(img);
        frame.classList.add('has-photo');
      }
    }
  }

  // Projects: visibility, status label, public link.
  for (const [id, cfg] of Object.entries(site.projects || {})) {
    if (cfg && cfg.visible === false) {
      doc.querySelectorAll(`[data-project="${id}"]`).forEach((n) => n.remove());
      continue;
    }
    const status = STATUSES.includes(cfg && cfg.status) ? cfg.status : 'Concept demo';
    doc.querySelectorAll(`[data-project-status="${id}"]`).forEach((n) => { n.textContent = status; });
    const href = safeUrl(cfg && cfg.url);
    doc.querySelectorAll(`[data-project-link="${id}"]`).forEach((a) => {
      if (href) a.href = href; else a.remove();
    });
  }

  // Direct contact links in the contact section (only what is configured).
  const digitsOf = (v) => String(v || '').replace(/\D/g, '');
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
  const rows = [];
  const studioContact = site.contact || {};
  if (digitsOf(studioContact.whatsapp).length >= 8 || isEmail(studioContact.email)) rows.push({ name: studio.name || 'Studio', whatsapp: studioContact.whatsapp, email: studioContact.email });
  for (const p of site.people || []) if (digitsOf(p.whatsapp).length >= 8 || isEmail(p.email)) rows.push(p);
  const list = doc.getElementById('direct-list');
  const direct = doc.getElementById('direct-contact');
  if (list) {
    list.textContent = '';
    for (const r of rows) {
      const li = doc.createElement('li');
      const name = doc.createElement('span');
      name.className = 'direct-name';
      name.textContent = r.name;
      li.appendChild(name);
      if (digitsOf(r.whatsapp).length >= 8) {
        const a = doc.createElement('a');
        a.className = 'link'; a.href = `https://wa.me/${digitsOf(r.whatsapp)}`; a.rel = 'noopener';
        a.textContent = `WhatsApp ${String(r.whatsapp).trim()}`;
        li.appendChild(a);
      }
      if (isEmail(r.email)) {
        const a = doc.createElement('a');
        a.className = 'link'; a.href = `mailto:${String(r.email).trim()}`;
        a.textContent = String(r.email).trim();
        li.appendChild(a);
      }
      list.appendChild(li);
    }
  }
  if (direct) direct.hidden = rows.length === 0;

  // Feedback: only individually approved entries; otherwise "Try the work" stays.
  const approved = approvedFeedback(feedback);
  const fb = doc.getElementById('feedback');
  const tryWork = doc.getElementById('try-work');
  if (fb) {
    const list = fb.querySelector('[data-bind="feedback.list"]');
    if (approved.length && list) {
      list.textContent = '';
      for (const f of approved) {
        const fig = doc.createElement('figure');
        fig.className = 'quote';
        const q = doc.createElement('blockquote');
        const p = doc.createElement('p');
        p.textContent = f.quote.trim();
        q.appendChild(p);
        const cap = doc.createElement('figcaption');
        const who = doc.createElement('strong');
        who.textContent = f.person.trim();
        cap.appendChild(who);
        const meta = [f.business, f.project, f.context].filter((x) => typeof x === 'string' && x.trim()).join(', ');
        if (meta) cap.appendChild(doc.createTextNode(`, ${meta}`));
        const link = safeUrl(f.publicLink);
        if (link) {
          cap.appendChild(doc.createTextNode(' '));
          const a = doc.createElement('a');
          a.href = link; a.textContent = 'See the project'; a.rel = 'noopener';
          cap.appendChild(a);
        }
        fig.append(q, cap);
        list.appendChild(fig);
      }
      fb.hidden = false;
      if (tryWork) tryWork.hidden = true;
    } else {
      fb.hidden = true;
      if (tryWork) tryWork.hidden = false;
    }
  }
}
