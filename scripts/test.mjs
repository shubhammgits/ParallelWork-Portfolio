// End-to-end checks for the built site (dist/), served under a subfolder like GitHub Pages.
// Usage: npm run build && npm test
// Writes docs/test-results.json and screenshots to docs/test-screens/.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'docs/test-screens');
await mkdir(SHOTS, { recursive: true });
const PORT = 5199;
const BASE = '/ParallelWork-Portfolio/';
const URL0 = `http://localhost:${PORT}${BASE}`;
const CHECK_EXTERNAL = !process.argv.includes('--offline');

const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), path.join(ROOT, 'dist'), String(PORT)], {
  stdio: 'ignore', env: { ...process.env, BASE_PATH: BASE },
});
await new Promise((r) => setTimeout(r, 700));

const results = [];
const rec = (group, name, pass, detail = '') => {
  results.push({ group, name, pass: !!pass, detail: String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail ? '  — ' + detail : ''}`);
};
const shot = async (page, name, opts = {}) => {
  const buf = await page.screenshot(opts);
  let img = sharp(buf);
  const { height } = await img.metadata();
  if (height > 16000) img = img.resize({ height: 16000 }); // WebP's size limit (long full-page shots)
  await img.webp({ quality: 70 }).toFile(path.join(SHOTS, name + '.webp'));
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();

async function open(vp, extra = {}) {
  const mobile = vp.width < 700;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, ...extra });
  const page = await ctx.newPage();
  const log = { errors: [], failed: [], external: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => log.failed.push(`failed ${r.url()}`));
  page.on('request', (r) => { if (!r.url().startsWith(`http://localhost:${PORT}`) && !r.url().startsWith('data:')) log.external.push(r.url()); });
  return { ctx, page, log };
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());

try {
  // ---------- 1. Viewports: load, overflow, clipping, images, screenshots ----------
  for (const vp of [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    const g = `viewport ${vp.width}`;
    const { ctx, page, log } = await open(vp);
    await page.goto(URL0, { waitUntil: 'networkidle' });
    await wait(2600);
    await shot(page, `first-screen-${vp.width}`);
    // Measured before anything below the fold has loaded: a too-wide element here makes phones zoom out.
    const w0 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
    rec(g, 'Page is exactly screen-wide on first load (no zoom-out)', w0.sw <= vp.width + 1 && w0.iw <= vp.width + 1, `layout width ${w0.iw}, content ${w0.sw}, screen ${vp.width}`);
    const first = await page.evaluate(() => {
      const vis = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), w: r.width }; };
      return { h1: vis('#hero-title'), nav: [...document.querySelectorAll('.nav a')].map((a) => { const r = a.getBoundingClientRect(); return r.right <= innerWidth && r.width > 0; }),
        tryBtn: vis('#try-desk'), work: vis('.hero-actions a[href="#work"]'), credit: vis('.byline'), vh: innerHeight };
    });
    rec(g, 'Work, About and Contact visible in the header', first.nav.length === 3 && first.nav.every(Boolean));
    rec(g, 'Headline and studio credit on the first screen', first.h1.top < first.vh && first.credit.bottom < first.vh, `credit bottom ${first.credit.bottom}px of ${first.vh}`);
    rec(g, '"Try the desk" and "See our work" on the first screen', first.tryBtn.bottom <= first.vh && first.work.bottom <= first.vh, `buttons end at ${first.tryBtn.bottom}px of ${first.vh}`);
    // scroll through the page so lazy images and miniatures load
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += Math.round(vp.height * 0.7)) { await page.evaluate((y) => scrollTo(0, y), y); await wait(160); }
    await wait(1200);
    const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
    rec(g, 'No horizontal page overflow after scrolling everything in', over.sw <= vp.width + 1 && over.iw <= vp.width + 1, `scrollWidth ${over.sw}, layout width ${over.iw}, screen ${vp.width}`);
    const clipped = await page.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('main *, header *, footer *')) {
        if (el.closest('.strip, .defs, .sr-only, svg, .loupe')) continue;
        // Inside a box that clips its overflow, an element cannot push the page wider.
        let clippedBy = el.parentElement;
        while (clippedBy && !/(hidden|clip)/.test(getComputedStyle(clippedBy).overflowX)) clippedBy = clippedBy.parentElement;
        if (clippedBy && clippedBy !== document.documentElement && clippedBy !== document.body) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > innerWidth + 1 || r.left < -1) bad.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`);
        if (/^(P|H1|H2|H3|H4|BUTTON|A|LABEL|SPAN|DD|DT|LI)$/.test(el.tagName) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') bad.push(`text clipped in ${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}"`);
      }
      return bad.slice(0, 8);
    });
    rec(g, 'No element pushed outside the viewport or clipped', clipped.length === 0, clipped.join('; '));
    const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
    const broken = imgs.filter((i) => !i.ok).map((i) => i.src);
    rec(g, `All ${imgs.length} images loaded after scrolling`, broken.length === 0, broken.join(', '));
    rec(g, 'No console errors', log.errors.length === 0, log.errors.slice(0, 3).join(' | '));
    rec(g, 'No failed or 4xx requests (subfolder base path)', log.failed.length === 0, log.failed.slice(0, 3).join(' | '));
    rec(g, 'No requests to any other host', log.external.length === 0, log.external.slice(0, 3).join(' | '));
    await page.evaluate(() => scrollTo(0, 0)); await wait(600);
    await shot(page, `full-page-${vp.width}`, { fullPage: true });
    await ctx.close();
  }

  // ---------- 2. Desk on desktop: buttons, keyboard, units, drag, Try the desk ----------
  {
    const g = 'desk 1440';
    const { ctx, page, log } = await open({ width: 1440, height: 900 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(2400);
    rec(g, 'Starts at 1600 mm in both views', (await text(page, '#desk-readout')) === '1600 mm' && (await text(page, '[data-msg="width"]')) === '1600 mm');
    rec(g, 'Owner side starts folded shut', (await page.getAttribute('.hero', 'data-fold')) === 'closed');
    await page.click('[data-desk-step="50"]'); await wait(900);
    rec(g, '+ button: 1650 mm in drawing, readout and message', (await text(page, '#desk-readout')) === '1650 mm' && (await text(page, '[data-msg="width"]')) === '1650 mm' && (await text(page, '.dim-label-w')) === '1650 mm');
    rec(g, 'First change opens the fold', (await page.getAttribute('.hero', 'data-fold')) === 'open');
    await page.focus('#desk-width'); await page.keyboard.press('ArrowRight'); await wait(200);
    rec(g, 'Arrow key on the slider: 1700 mm', (await text(page, '[data-msg="width"]')) === '1700 mm');
    await page.keyboard.press('End'); await wait(200);
    rec(g, 'End key: 2400 mm (maximum)', (await text(page, '[data-msg="width"]')) === '2400 mm', await page.getAttribute('#desk-width', 'aria-valuetext'));
    rec(g, '+ is disabled at the maximum', await page.$eval('[data-desk-step="50"]', (b) => b.disabled));
    await page.click('.units label:nth-child(3)'); await wait(200); // cm (legend is child 1)
    rec(g, 'Units to cm: both views say 240 cm, depth 70 cm', (await text(page, '#desk-readout')) === '240 cm' && (await text(page, '[data-msg="width"]')) === '240 cm' && (await text(page, '[data-msg="depth"]')) === '70 cm');
    await page.click('.units label:nth-child(4)'); await wait(200);
    rec(g, 'Units to inches: 94.5 in in both views', (await text(page, '[data-msg="width"]')) === '94.5 in' && (await text(page, '.dim-label-w')) === '94.5 in');
    await page.click('.units label:nth-child(2)'); await wait(200);
    const h = await page.$eval('.handle-dot', (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x - 160, h.y, { steps: 8 }); await page.mouse.up(); await wait(300);
    const afterDrag = await text(page, '[data-msg="width"]');
    rec(g, 'Dragging the handle narrows the desk, message follows', afterDrag !== '2400 mm' && afterDrag === (await text(page, '#desk-readout')), afterDrag);
    const before = Number((await text(page, '[data-msg="width"]')).split(' ')[0]);
    await page.click('#try-desk'); await wait(1200);
    const afterTry = Number((await text(page, '[data-msg="width"]')).split(' ')[0]);
    rec(g, 'Try the desk changes the width in both views', afterTry !== before && (await text(page, '#desk-readout')) === `${afterTry} mm`, `${before} → ${afterTry} mm`);
    await page.click('#fold-toggle'); await wait(300);
    rec(g, 'Fold toggle closes and reports state', (await page.getAttribute('.hero', 'data-fold')) === 'closed' && (await page.getAttribute('#fold-toggle', 'aria-expanded')) === 'false');
    await page.click('#fold-toggle'); await wait(900);
    await shot(page, 'desk-desktop-after-try');
    rec(g, 'Simulation made no outside request', log.external.length === 0, log.external.join(', '));
    rec(g, 'Live region announces the width', (await text(page, '#desk-status')).includes('millimetres'));
    await ctx.close();
  }

  // ---------- 3. Desk on a phone: one tap switches, Try the desk, touch drag ----------
  {
    const g = 'desk 390 touch';
    const { ctx, page } = await open({ width: 390, height: 844 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(2400);
    const vis = (sel) => page.$eval(sel, (e) => getComputedStyle(e).display !== 'none');
    rec(g, 'Starts on the customer view', (await vis('#pane-customer')) && !(await vis('#pane-owner')));
    await page.tap('[data-view-btn="owner"]'); await wait(500);
    rec(g, 'One tap shows the owner view', (await vis('#pane-owner')) && !(await vis('#pane-customer')) && (await page.getAttribute('[data-view-btn="owner"]', 'aria-pressed')) === 'true');
    await page.tap('[data-view-btn="customer"]'); await wait(500);
    await page.tap('#try-desk'); await wait(1800);
    rec(g, 'Try the desk animates, then shows the owner view with the new width', (await page.getAttribute('.hero', 'data-view')) === 'owner' && (await text(page, '[data-msg="width"]')) === '1900 mm', await text(page, '[data-msg="width"]'));
    await shot(page, 'desk-phone-after-try');
    await page.tap('[data-view-btn="customer"]'); await wait(500);
    // Real touch drag through the DevTools protocol.
    const cdp = await ctx.newCDPSession(page);
    const h = await page.$eval('.handle-dot', (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tp = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: h.y, id: 1 }] });
    await tp('touchStart', h.x); for (let i = 1; i <= 8; i++) { await tp('touchMove', h.x - i * 12); await wait(30); } await tp('touchEnd', h.x - 96); await wait(400);
    const w = await text(page, '[data-msg="width"]');
    rec(g, 'Touch drag on the handle changes the width', w !== '1900 mm', w);
    await ctx.close();
  }

  // ---------- 4. Miniatures, compare ----------
  {
    const g = 'miniatures';
    const { ctx, page, log } = await open({ width: 1440, height: 900 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(1500);
    const jsBefore = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /floorplan|solar|compare/.test(n)));
    rec(g, 'Miniature code is not loaded with the first screen', jsBefore.length === 0, jsBefore.join(', '));
    await page.$eval('#floor-tool', (e) => e.scrollIntoView({ block: 'center' })); await wait(1500);
    rec(g, 'Floor plan loads on demand', await page.$eval('#floor-tool', (e) => e.classList.contains('is-live')));
    rec(g, 'Starts 4 × 3 m = 12.00 m²', (await text(page, '#fp-area')) === '12.00');
    await page.click('#fp-five'); await wait(1100);
    rec(g, '“Make it 5 × 3 m”: area 15.00 m², request says 15.00 m²', (await text(page, '#fp-area')) === '15.00' && (await text(page, '[data-req="total"]')) === '15.00 m²' && (await text(page, '[data-req="size"]')) === '5.00 × 3.00 m');
    rec(g, 'Request keeps “not a price”', (await text(page, '.req-price dd')).startsWith('Not in the request'));
    await shot(page, 'floorplan-15', { clip: await page.$eval('#floor-tool', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 900 - r.y) }; }) });
    await page.click('[data-fp="w"][data-d="0.5"]'); await wait(1000);
    rec(g, 'Width + : 5 × 3.5 = 17.50 m²', (await text(page, '#fp-area')) === '17.50');
    const c = await page.$eval('.fp-dot', (d) => { const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 70, c.y - 40, { steps: 6 }); await page.mouse.up(); await wait(300);
    rec(g, 'Dragging the corner changes the area', (await text(page, '#fp-area')) !== '17.50', await text(page, '#fp-area'));

    await page.$eval('#solar-tool', (e) => e.scrollIntoView({ block: 'center' })); await wait(1500);
    rec(g, 'Solar list starts at 310 W', (await text(page, '#sol-total')) === '310 W');
    await page.click('#solar-tool li[data-name="Kettle"] label'); await wait(300);
    rec(g, 'Ticking the kettle: 2.31 kW and a heavy-load note', (await text(page, '#sol-total')) === '2.31 kW' && !(await page.$eval('#sol-heavy', (e) => e.hidden)));
    await page.click('#solar-tool li[data-name="LED lights"] [data-step="1"]'); await wait(200);
    rec(g, 'Light count + : list shows × 7', (await page.$eval('#sol-list', (e) => e.textContent)).includes('LED lights × 7'));

    await page.$eval('#compare', (e) => e.scrollIntoView({ block: 'center' })); await wait(1500);
    rec(g, 'Before/after fold loads on demand', await page.$eval('#compare', (e) => e.classList.contains('is-ready')));
    await page.click('[data-split="0"]'); await wait(1000);
    rec(g, '“Show the request” moves the fold to 0%', (await page.$eval('#compare', (e) => e.style.getPropertyValue('--split'))) === '0%');
    await page.focus('.cmp-range'); await page.keyboard.press('ArrowRight'); await wait(100);
    rec(g, 'Arrow key moves the fold', (await page.$eval('.cmp-range', (e) => e.value)) === '1');
    // Short muted recording loads only when asked; loupe follows a mouse over the frames.
    const vidBefore = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('.mp4')));
    rec(g, 'Trowel recording not downloaded until asked', !vidBefore);
    await page.$eval('.frame-lead', (e) => e.scrollIntoView({ block: 'center' })); await wait(1400);
    await page.click('.frame-lead .play'); await wait(1800);
    const v = await page.$eval('.frame-lead video', (v) => ({ muted: v.muted, ready: v.readyState, src: v.currentSrc, playing: !v.paused || v.ended, controls: v.controls }));
    rec(g, 'Play the trowel: muted video with controls loads and plays', v.muted && v.ready >= 2 && v.controls && v.src.endsWith('dynatella-trowel.mp4'), JSON.stringify(v));
    const f = await page.$eval('.strip .frame:nth-child(3) img', (i) => { const r = i.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(f.x - 40, f.y); await page.mouse.move(f.x, f.y, { steps: 4 }); await wait(300);
    rec(g, 'Loupe appears over a contact-sheet frame on mouse hover', await page.$eval('.loupe', (l) => l.classList.contains('is-on')));
    await shot(page, 'loupe', { clip: { x: Math.max(0, f.x - 300), y: Math.max(0, f.y - 200), width: 600, height: 400 } });
    rec(g, 'No console errors in miniatures', log.errors.length === 0, log.errors.join(' | '));
    await ctx.close();
  }

  // ---------- 4b. Handshake scene (3D, scroll-driven) ----------
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const g = `handshake ${vp.width}`;
    const { ctx, page, log } = await open(vp);
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(1500);
    const early = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('meet.bundle')));
    rec(g, '3D code is not loaded with the first screen', !early);
    await page.$eval('#meet', (e) => e.scrollIntoView()); await wait(3000);
    rec(g, 'Scene loads when the About section is near', await page.$eval('#meet', (e) => e.classList.contains('is-live')));
    // Scroll to a progress value; re-measure first because content above can settle after loading.
    const at = async (pr) => {
      const y = await page.evaluate((pr) => {
        const t = document.querySelector('.meet-track'), st = document.querySelector('.meet-stage');
        const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 56;
        return t.getBoundingClientRect().top + scrollY - bar + pr * (t.offsetHeight - st.offsetHeight);
      }, pr);
      await page.evaluate((y) => scrollTo(0, y), y); await wait(1500);
      return page.evaluate(() => ({
        phase: document.querySelector('.meet-stage').dataset.phase,
        mm: parseInt(document.querySelector('.meet-dim').textContent, 10),
        dim: getComputedStyle(document.querySelector('.meet-dim')).opacity,
        note: getComputedStyle(document.querySelector('.meet-note')).opacity,
        names: [...document.querySelectorAll('.meet-name')].map((n) => n.textContent.trim()),
      }));
    };
    const marks = [0.12, 0.28, 0.45, 0.57, 0.7, 0.93];
    const seq = [];
    for (const pr of marks) {
      seq.push(await at(pr));
      if (pr === 0.57) {
        const clip = await page.$eval('.meet-stage', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: Math.max(0, r.y), width: r.width, height: Math.min(r.height, innerHeight - Math.max(0, r.y)) }; });
        const buf = await page.screenshot({ clip });
        const stats = await sharp(buf).stats();
        rec(g, 'The figures are actually drawn (canvas is not blank)', stats.channels[0].stdev > 8, `pixel spread ${stats.channels[0].stdev.toFixed(1)}`);
        await sharp(buf).webp({ quality: 72 }).toFile(path.join(SHOTS, `handshake-${vp.width}.webp`));
      }
    }
    const phases = seq.map((x) => x.phase);
    rec(g, 'Scroll plays approach → reach → shake → release → walk on', JSON.stringify(phases) === JSON.stringify(['approach', 'approach', 'reach', 'shake', 'release', 'walk-on']), phases.join(' → '));
    rec(g, 'Blue measurement between their hands counts down', seq[0].mm > seq[1].mm && seq[1].mm > seq[2].mm && seq[0].dim === '1' && seq[3].dim === '0', `${seq[0].mm} → ${seq[1].mm} → ${seq[2].mm} mm`);
    rec(g, '“0 mm apart” shows only during the handshake', seq[3].note === '1' && seq[1].note === '0' && seq[5].note === '0');
    rec(g, 'Names come from the config', seq[0].names.join(',') === 'Shubham,Anshul');
    const back = await at(0.12);
    rec(g, 'Scrolling back up reverses it', back.phase === 'approach');
    rec(g, 'No console errors', log.errors.length === 0, log.errors.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // ---------- 5. Brief: validation, copy, WhatsApp text decoded (never sent) ----------
  {
    const g = 'brief';
    const { ctx, page, log: log0 } = await open({ width: 1440, height: 900 }, { permissions: ['clipboard-read', 'clipboard-write'] });
    await page.goto(URL0 + '#contact', { waitUntil: 'networkidle' }); await wait(1200);
    await page.click('#brief-form button[type="submit"]'); await wait(200);
    rec(g, 'Empty submit: business error shown and focused', !(await page.$eval('#b-business-err', (e) => e.hidden)) && (await page.evaluate(() => document.activeElement.id)) === 'b-business' && (await page.getAttribute('#b-business', 'aria-invalid')) === 'true', await text(page, '#b-business-err'));
    await page.fill('#b-business', 'Hill tours, Shillong');
    await page.click('#brief-form button[type="submit"]'); await wait(200);
    rec(g, 'No question chosen: question error shown', !(await page.$eval('#b-question-err', (e) => e.hidden)), await text(page, '#b-question-err'));
    await page.click('.chips label:nth-child(4)');
    await page.fill('#b-detail', 'Most people ask on WhatsApp which weekends are free.');
    await page.click('#brief-form button[type="submit"]'); await wait(400);
    const brief = await page.$eval('#brief-text', (e) => e.value);
    rec(g, 'Brief written with business, question and detail', brief.includes('Business: Hill tours, Shillong') && brief.includes('Which dates or times are free?') && brief.includes('Detail: Most people ask'));
    // Our two numbers and emails come from site.config.js. Links are read and decoded, never opened.
    const waLinks = await page.$$eval('#brief-wa a', (as) => as.map((a) => ({ label: a.textContent, href: a.href, hidden: a.closest('[hidden]') !== null })));
    rec(g, 'One WhatsApp button for each of us', waLinks.length === 2 && waLinks[0].label === 'Send to Shubham on WhatsApp' && waLinks[1].label === 'Send to Anshul on WhatsApp' && waLinks.every((l) => !l.hidden), waLinks.map((l) => l.label).join(' | '));
    const nums = waLinks.map((l) => new URL(l.href).pathname);
    rec(g, 'WhatsApp links go to our two configured numbers only', nums[0] === '/918743025203' && nums[1] === '/919868595497', nums.join(', '));
    rec(g, 'Decoded WhatsApp text equals the brief exactly, for both', waLinks.every((l) => new URL(l.href).searchParams.get('text') === brief));
    const mail0 = await page.getAttribute('#brief-mail', 'href');
    rec(g, 'Email goes to both of us, with subject and body', mail0.startsWith('mailto:shubhamm18.work@gmail.com,anshulrajput338@gmail.com?') && (await text(page, '#brief-mail')) === 'Email it to us both' && new URLSearchParams(new URL(mail0).search).get('body') === brief);
    rec(g, '“Paste into the chat” hint hidden when contacts exist', await page.$eval('#brief-nocontact', (e) => e.hidden));
    await page.click('#brief-copy'); await wait(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    rec(g, 'Copy brief puts the exact text on the clipboard', clip === brief, await text(page, '#brief-status'));
    await page.fill('#brief-text', brief + '\nEdited line.'); await wait(100);
    const edited = await page.$$eval('#brief-wa a', (as) => as.map((a) => a.href));
    rec(g, 'Editing the brief updates both WhatsApp links', edited.every((h) => new URL(h).searchParams.get('text').endsWith('Edited line.')));
    const direct = await page.$$eval('#direct-list a', (as) => as.map((a) => a.getAttribute('href')));
    rec(g, 'Direct contact lists both of us', JSON.stringify(direct) === JSON.stringify(['https://wa.me/918743025203', 'mailto:shubhamm18.work@gmail.com', 'https://wa.me/919868595497', 'mailto:anshulrajput338@gmail.com']), direct.join(', '));
    rec(g, 'Nothing was sent: no request left this machine', log0.external.length === 0, log0.external.join(', '));
    await shot(page, 'brief-with-contacts', { clip: await page.$eval('#contact', (e) => { const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, r.y), width: 1440, height: 900 - Math.max(0, r.y) }; }) });
    await writeFile(path.join(ROOT, 'docs/whatsapp-decoded-sample.txt'), edited.map((h) => `Link: ${h}\n\nDecoded text:\n${new URL(h).searchParams.get('text')}\n`).join('\n---\n\n'));
    await ctx.close();

    // Same page with every contact removed from the config: only "Copy brief" remains.
    const { ctx: c2, page: p2 } = await open({ width: 390, height: 844 });
    const cfg = await readFile(path.join(ROOT, 'dist/site.config.js'), 'utf8');
    await p2.route('**/site.config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: cfg + "\nwindow.SITE.contact = {}; for (const p of window.SITE.people) { p.whatsapp = ''; p.email = ''; }\n" }));
    await p2.goto(URL0 + '#contact', { waitUntil: 'networkidle' }); await wait(1200);
    await p2.fill('#b-business', 'Hill tours, Shillong');
    await p2.click('.chips label:nth-child(2)');
    await p2.fill('#b-detail', 'Our own number is 98765 43210, please do not use it.');
    await p2.click('#brief-form button[type="submit"]'); await wait(400);
    rec(g, 'Without contacts: no WhatsApp or email, “Copy brief” and the hint shown', (await p2.$eval('#brief-wa', (e) => e.hidden)) && (await p2.$eval('#brief-mail', (e) => e.hidden)) && !(await p2.$eval('#brief-nocontact', (e) => e.hidden)) && (await p2.$$eval('a[href*="wa.me"]', (as) => as.length)) === 0);
    rec(g, 'A number typed by the visitor never becomes a link', !(await p2.$$eval('a[href]', (as) => as.some((a) => a.href.includes('9876543210')))));
    await c2.close();
  }

  // ---------- 6. Keyboard only ----------
  {
    const g = 'keyboard';
    const { ctx, page } = await open({ width: 1440, height: 900 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(2400);
    const seq = [];
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('Tab');
      seq.push(await page.evaluate(() => {
        const a = document.activeElement; const cs = getComputedStyle(a);
        const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
        const label = a.getAttribute('aria-label') || a.textContent.trim().slice(0, 24) || a.id || a.name;
        return { tag: a.tagName.toLowerCase(), id: a.id, label, ring, type: a.type || '' };
      }));
    }
    const names = seq.map((s) => s.id || s.label);
    rec(g, 'First Tab reaches “Skip to our work”', seq[0].label === 'Skip to our work');
    rec(g, 'Tab reaches nav, desk buttons, slider, units, fold toggle, Try the desk and See our work',
      ['desk-width', 'try-desk', 'fold-toggle'].every((id) => names.includes(id)) && seq.some((s) => s.label.startsWith('Make the desk narrower')) && seq.some((s) => s.type === 'radio') && seq.some((s) => s.label === 'See our work'), names.join(' → '));
    const ringless = seq.filter((s) => !s.ring && s.tag !== 'input');
    rec(g, 'Every focused control shows a visible focus ring', ringless.length === 0, ringless.map((s) => s.label).join(', '));
    await page.focus('#try-desk'); await page.keyboard.press('Enter'); await wait(1200);
    rec(g, 'Enter on “Try the desk” works', (await text(page, '[data-msg="width"]')) === '1900 mm');
    await page.focus('.skip'); await page.keyboard.press('Enter'); await wait(800);
    rec(g, 'Skip link jumps to the work', (await page.evaluate(() => location.hash)) === '#work');
    // Brief form by keyboard only
    await page.focus('#b-business'); await page.keyboard.type('Keyboard test');
    await page.keyboard.press('Tab'); await page.keyboard.press('Space'); // first radio
    await page.keyboard.press('Tab'); await page.keyboard.type('Detail');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await wait(400);
    rec(g, 'Brief can be completed with the keyboard alone', (await page.$eval('#brief-out', (e) => !e.hidden)) && (await page.evaluate(() => document.activeElement.id)) === 'brief-text');
    await ctx.close();
  }

  // ---------- 7. Reduced motion ----------
  {
    const g = 'reduced motion';
    const { ctx, page } = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(1200);
    rec(g, 'No scroll animation layer (html.motion absent)', !(await page.evaluate(() => document.documentElement.classList.contains('motion'))));
    rec(g, 'No draw-in intro on the desk', !(await page.$eval('.hero', (e) => e.classList.contains('desk-intro'))));
    rec(g, 'Owner message is not shown folded', (await page.$eval('.flap', (e) => getComputedStyle(e).transform)) === 'none');
    await page.click('[data-desk-step="50"]'); await wait(60);
    rec(g, 'Width changes instantly, without a tween', (await text(page, '[data-msg="width"]')) === '1650 mm');
    await page.$eval('.strip', (e) => e.scrollIntoView()); await wait(300);
    rec(g, 'Contact-sheet frames visible without reveal masks', await page.$eval('.strip .frame', (e) => getComputedStyle(e, '::before').content === 'none' || getComputedStyle(e, '::before').transform === 'none'));
    await shot(page, 'reduced-motion-strip');
    await page.$eval('#meet', (e) => e.scrollIntoView()); await wait(3000);
    const still = await page.evaluate(() => ({ still: document.querySelector('#meet').classList.contains('is-still'), phase: document.querySelector('.meet-stage').dataset.phase,
      pinned: document.querySelector('.meet-track').offsetHeight > document.querySelector('.meet-stage').offsetHeight + 4 }));
    rec(g, 'Handshake scene: one still frame of the handshake, no scroll-pinning', still.still && still.phase === 'shake' && !still.pinned, JSON.stringify(still));
    await ctx.close();
  }

  // ---------- 8. Without JavaScript (opening must be usable before scripts) ----------
  {
    const g = 'no JavaScript';
    const { ctx, page } = await open({ width: 390, height: 844 }, { javaScriptEnabled: false });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(600);
    const s = await page.evaluate(() => ({
      h1: document.querySelector('#hero-title').textContent.replace(/\s+/g, ' ').trim(),
      desk: !!document.querySelector('#desk .d-front'),
      owner: getComputedStyle(document.querySelector('#pane-owner')).display !== 'none',
      msg: document.querySelector('[data-msg="width"]').textContent,
      fp: !!document.querySelector('#fp-svg .fp-room'),
      both: getComputedStyle(document.querySelector('.cmp-after')).display !== 'none' && getComputedStyle(document.querySelector('.cmp-before')).display !== 'none',
    }));
    rec(g, 'Headline, drawing and owner message all present', s.h1.startsWith('Your customer picks a desk.') && s.desk && s.owner && s.msg === '1600 mm');
    rec(g, 'Floor plan first frame and both compare sides present', s.fp && s.both);
    await shot(page, 'no-js-390', { fullPage: false });
    await ctx.close();
  }

  // ---------- 9. Feedback: empty public default, approved-only rendering ----------
  {
    const g = 'feedback';
    const { ctx, page } = await open({ width: 1440, height: 900 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(600);
    rec(g, 'Public default: no quotes section, “Try the work” shown', (await page.$eval('#feedback', (e) => e.hidden)) && !(await page.$eval('#try-work', (e) => e.hidden)));
    rec(g, 'No star ratings or quote marks anywhere', !(await page.evaluate(() => /★|☆|5\/5|rating/i.test(document.body.innerText))));
    await page.route('**/content/feedback.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.FEEDBACK = [
      { quote: 'Unapproved words', person: 'A', business: 'B', project: 'C', context: 'D', permissionToPublish: false },
      { quote: 'Approved test words', person: 'Test Person', business: 'Test Co', project: 'Test site', context: 'Test, 2027', permissionToPublish: true, publicLink: 'https://example.com/' }];` }));
    await page.reload({ waitUntil: 'networkidle' }); await wait(600);
    const fbText = await page.$eval('#feedback', (e) => e.innerText);
    rec(g, 'Only the approved entry renders; “Try the work” steps aside', fbText.includes('Approved test words') && !fbText.includes('Unapproved') && (await page.$eval('#try-work', (e) => e.hidden)));
    await ctx.close();
  }

  // ---------- 10. Links and back navigation ----------
  {
    const g = 'links';
    const { ctx, page } = await open({ width: 1440, height: 900 });
    await page.goto(URL0, { waitUntil: 'networkidle' }); await wait(800);
    const links = await page.$$eval('a[href]', (as) => as.filter((a) => !a.hidden && a.offsetParent !== null || a.classList.contains('skip')).map((a) => a.getAttribute('href')));
    const internal = [...new Set(links.filter((h) => h.startsWith('#')))];
    const missing = await page.evaluate((ids) => ids.filter((h) => !document.getElementById(h.slice(1))), internal);
    rec(g, `All ${internal.length} in-page links have targets`, missing.length === 0, missing.join(', '));
    // wa.me links are ours and are never opened by the tests.
    const external = [...new Set(links.filter((h) => /^https?:/.test(h) && !/wa\.me/.test(h)))];
    if (CHECK_EXTERNAL) {
      // Checked with the browser itself (same network path a visitor's browser uses).
      for (const h of external) {
        const p = await ctx.newPage();
        const res = await p.goto(h, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
        const title = res ? await p.title() : '';
        rec(g, `Live link responds: ${h}`, !!res && res.status() === 200, res ? `HTTP ${res.status()}, “${title.slice(0, 60)}”` : 'no response');
        await p.close();
      }
    } else rec(g, 'External links (skipped with --offline)', true, external.join(', '));
    const contactLinks = links.filter((h) => /wa\.me|^tel:|^mailto:/.test(h));
    const ours = ['https://wa.me/918743025203', 'https://wa.me/919868595497', 'mailto:shubhamm18.work@gmail.com', 'mailto:anshulrajput338@gmail.com'];
    rec(g, 'Every contact link on the page is one of ours (no client or visitor numbers)', contactLinks.length > 0 && contactLinks.every((h) => ours.includes(h)), [...new Set(contactLinks)].join(', '));
    await page.click('.hero-actions a[href="#work"]'); await wait(1200);
    const afterClick = await page.evaluate(() => ({ hash: location.hash, y: scrollY }));
    await page.goBack(); await wait(1200);
    const afterBack = await page.evaluate(() => ({ hash: location.hash, y: scrollY }));
    rec(g, '“See our work” then Back returns to the top', afterClick.hash === '#work' && afterBack.hash === '' && afterBack.y < 300, `scrollY ${afterClick.y} → ${afterBack.y}`);
    if (CHECK_EXTERNAL) {
      await page.$eval('[data-project-link="dynatella"]', (a) => a.scrollIntoView({ block: 'center' })); await wait(400);
      await Promise.all([page.waitForNavigation({ timeout: 30000 }).catch(() => {}), page.click('.case-body [data-project-link="dynatella"]')]);
      const away = page.url();
      await page.goBack({ waitUntil: 'networkidle' }).catch(() => {}); await wait(1500);
      rec(g, 'Opening a demo then Back returns to the portfolio', away.includes('shubhammgits.github.io') && page.url().startsWith(URL0) && await page.isVisible('#hero-title'), `${away} → ${page.url()}`);
    }
    await ctx.close();
  }

  // ---------- 11. Slow mobile loading ----------
  {
    const g = 'slow mobile';
    const { ctx, page } = await open({ width: 390, height: 844 });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    // Roughly "Slow 4G / fast 3G": 400 ms RTT, 1.6 Mbps down, CPU 4× slower.
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now();
    await page.goto(URL0, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title', { state: 'visible' });
    const tH1 = Date.now() - t0;
    await page.waitForLoadState('load');
    const tLoad = Date.now() - t0;
    const m = await page.evaluate(() => {
      const paint = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
      const res = performance.getEntriesByType('resource');
      const nav = performance.getEntriesByType('navigation')[0];
      const size = (r) => r.transferSize || r.encodedBodySize || 0;
      const bytes = res.reduce((t, r) => t + size(r), 0) + (nav ? nav.transferSize : 0);
      const critical = res.filter((r) => r.initiatorType !== 'img').reduce((t, r) => t + size(r), 0) + (nav ? nav.transferSize : 0);
      const imgBytes = res.filter((r) => r.initiatorType === 'img').reduce((t, r) => t + size(r), 0);
      return { fcp: paint ? Math.round(paint.startTime) : null, bytes, critical, imgBytes, count: res.length, images: res.filter((r) => r.initiatorType === 'img').length };
    });
    rec(g, 'First contentful paint under 4 s on a slow connection', m.fcp !== null && m.fcp < 4000, `FCP ${m.fcp} ms, headline visible after ${tH1} ms, load event ${tLoad} ms`);
    rec(g, 'Opening needs under 250 KB (HTML, CSS, JS, fonts; compressed like a real host)', m.critical < 250 * 1024, `${(m.critical / 1024).toFixed(0)} KB before images; total at load ${(m.bytes / 1024).toFixed(0)} KB incl. ${m.images} below-the-fold images the browser fetched early (${(m.imgBytes / 1024).toFixed(0)} KB)`);
    await wait(1500);
    await page.tap('[data-desk-step="50"]'); await wait(1200);
    rec(g, 'Desk works on the throttled phone', (await text(page, '[data-msg="width"]')) === '1650 mm');
    await ctx.close();
  }

  // ---------- 12. Output hygiene ----------
  {
    const g = 'dist';
    const exists = async (p) => access(path.join(ROOT, 'dist', p)).then(() => true, () => false);
    rec(g, 'private/ is not in dist', !(await exists('private')) && !(await exists('private/feedback-editor.html')));
    rec(g, 'Portrait guides are not in dist', !(await exists('portraits/README.md')) && !(await exists('portraits/crop-guide-4x5.svg')));
    const fb = await readFile(path.join(ROOT, 'dist/content/feedback.js'), 'utf8');
    rec(g, 'dist feedback file is empty or approved-only', /window\.FEEDBACK = \[\];/.test(fb) || !/"permissionToPublish": false/.test(fb));
    const html = await readFile(path.join(ROOT, 'dist/index.html'), 'utf8');
    rec(g, 'All asset paths are relative (work under any subfolder)', !/(src|href)="\/(?!\/)/.test(html));
    rec(g, 'No “Oh wow” private demo reply anywhere in the public build', !/oh wow/i.test(html) && !/how much for full website/i.test(html));
  }
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.pass);
await writeFile(path.join(ROOT, 'docs/test-results.json'), JSON.stringify({ ranAt: new Date().toISOString(), base: BASE, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Details: docs/test-results.json, screenshots: docs/test-screens/`);
process.exitCode = failed.length ? 1 : 0;
