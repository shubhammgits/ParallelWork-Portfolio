// Captures real screenshots (and one short muted recording) of the live concept demos.
// Usage: npm run capture            (all)
//        node scripts/capture.mjs dyn cell   (only some)
//
// Output: raw PNG/WebM in .capture/ (git-ignored), then `node scripts/process-assets.mjs`
// crops and compresses them into src/assets/work/.
//
// What this script does to the live pages before capturing (documented in docs/ASSETS.md):
//   - waits for each page's loader to finish,
//   - hides floating client contact buttons (WhatsApp/phone), the host's badge and custom cursors,
//   - hides the fixed navigation bar so client logos stay out of the frame,
//   - never presses a send/WhatsApp/call button.
import { createRequire } from 'node:module';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.capture');
mkdirSync(OUT, { recursive: true });

export const SITES = {
  dyn: 'https://shubhammgits.github.io/Dyntella-/',
  romano: 'https://romanowebpage.netlify.app/',
  cell: 'https://shubhammgits.github.io/cellgenius/',
  nursery: 'https://shubhammgits.github.io/sai-hi-tech-nursery/',
  isuru: 'https://shubhammgits.github.io/isuru-furniture/',
  dmj: 'https://shubhammgits.github.io/DMJ-Creative-Kitchens/',
  grakx: 'https://shubhammgits.github.io/grakx-clothing/',
};

// Some sandboxes block cdn.jsdelivr.net. If a local copy of the same npm package exists
// (CAPTURE_CDN_DIR=/path/to/node_modules), serve it instead so pages render as published.
const CDN_DIR = process.env.CAPTURE_CDN_DIR;

const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

async function open(browser, url, vp, opts = {}) {
  const mobile = vp.width < 600;
  const ctx = await browser.newContext({
    viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile,
    reducedMotion: 'no-preference', ...opts,
  });
  if (CDN_DIR) {
    await ctx.route('https://cdn.jsdelivr.net/**', (route) => {
      const m = route.request().url().match(/cdn\.jsdelivr\.net\/npm\/(gsap|lenis|three)@[^/]+\/(.+)$/);
      const f = m && path.join(CDN_DIR, m[1], m[2]);
      if (f && existsSync(f)) return route.fulfill({ path: f, contentType: 'application/javascript' });
      return route.continue();
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => errors.push(String(e)));
  await page.waitForTimeout(5000); // loaders on these demos finish in 2–4 s
  return { ctx, page, errors };
}

// Hide contact actions, host badges, custom cursors and the fixed nav (logo) before a shot.
async function clean(page, { keepCursor = false, keepNav = false } = {}) {
  await page.evaluate(({ keepCursor, keepNav }) => {
    const hide = (el) => el.style.setProperty('visibility', 'hidden', 'important');
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      const txt = (el.textContent || '').trim();
      const isContact = el.matches('a[href*="wa.me"],a[href^="tel:"]') || el.querySelector('a[href*="wa.me"],a[href^="tel:"]') && r.width < 140;
      const isBadge = /Netlify/i.test(txt) && r.width < 400;
      const isCursor = ['cur', 'dot', 'cur2'].includes(el.id) || /cursor/i.test(el.className || '');
      const isNav = r.top < 90 && r.height < 130 && r.width > innerWidth * 0.5;
      if (isContact || isBadge || (isCursor && !keepCursor) || (isNav && !keepNav)) hide(el);
    }
  }, { keepCursor, keepNav });
}

async function scrollToText(page, text, offset = 90) {
  // Pinned, scroll-driven sections move content around while scrolling, so re-measure
  // the target after every step until it sits `offset` px below the top of the viewport.
  const rectTop = () => page.evaluate((text) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.textContent.includes(text)) {
        const r = n.parentElement.getBoundingClientRect();
        if (r.height > 0 && getComputedStyle(n.parentElement).visibility !== 'hidden') return r.top;
      }
    }
    return null;
  }, text);
  for (let i = 0; i < 60; i++) {
    const top = await rectTop();
    if (top === null) throw new Error('text not found: ' + text);
    const delta = top - offset;
    if (Math.abs(delta) < 6) break;
    await page.mouse.wheel(0, Math.sign(delta) * Math.min(400, Math.abs(delta)));
    await page.waitForTimeout(140);
  }
  await page.waitForTimeout(1600);
}

async function scrollToSel(page, sel, offset = 0) {
  for (let i = 0; i < 80; i++) {
    const top = await page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().top : null; }, sel);
    if (top === null) throw new Error('selector not found: ' + sel);
    const delta = top - offset;
    if (Math.abs(delta) < 6) break;
    await page.mouse.wheel(0, Math.sign(delta) * Math.min(400, Math.abs(delta)));
    await page.waitForTimeout(140);
  }
  await page.waitForTimeout(1600);
}

// Jump (rather than wheel) to an element: used where a pinned section covers the target while scrolling.
async function jumpTo(page, sel, offset = 0) {
  for (let i = 0; i < 4; i++) {
    await page.evaluate(({ sel, offset }) => {
      const e = document.querySelector(sel);
      scrollTo(0, e.getBoundingClientRect().top + scrollY - offset);
    }, { sel, offset });
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(1200);
}

async function boxOfText(page, text, minW = 300, minH = 200) {
  return page.evaluate(({ text, minW, minH }) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.includes(text)) continue;
      let el = n.parentElement;
      while (el && el !== document.body) {
        const r = el.getBoundingClientRect();
        if (r.width >= minW && r.height >= minH) return { x: r.left, y: r.top, width: r.width, height: r.height };
        el = el.parentElement;
      }
    }
    return null;
  }, { text, minW, minH });
}

const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, name + '.png'), ...(clip ? { clip } : {}) });

const jobs = {
  async dyn(browser) {
    // Desktop: trowel part of the slab so the before/after is visible in one frame.
    let { ctx, page } = await open(browser, SITES.dyn, DESK);
    await clean(page, { keepCursor: true });
    for (let y = 120; y < 880; y += 36) {
      for (let x = 0; x <= 860; x += 70) await page.mouse.move(x, y, { steps: 2 });
    }
    await page.mouse.move(820, 520, { steps: 6 });
    await page.waitForTimeout(600);
    await shot(page, 'dyn-trowel-d');
    await scrollToText(page, 'Add each room', 40);
    await clean(page);
    await shot(page, 'dyn-calc-d');
    const plan = await boxOfText(page, 'Drag a corner', 500, 420);
    if (plan) await shot(page, 'dyn-plan-d', { x: plan.x, y: Math.max(0, plan.y), width: plan.width, height: Math.min(plan.height, DESK.height - Math.max(0, plan.y)) });
    await scrollToText(page, 'For Dynatella', 560);
    await clean(page);
    await shot(page, 'dyn-quote-d');
    await ctx.close();

    ({ ctx, page } = await open(browser, SITES.dyn, PHONE));
    await clean(page);
    await page.touchscreen.tap(60, 400).catch(() => {});
    await shot(page, 'dyn-hero-m');
    await scrollToText(page, 'Add each room', 20);
    await clean(page);
    await shot(page, 'dyn-calc-m');
    await scrollToText(page, 'Total floor area', 380);
    await clean(page);
    await shot(page, 'dyn-plan-m');
    await ctx.close();

    // Short muted recording of the trowel (desktop). Encoded later by process-assets.mjs.
    const vdir = path.join(OUT, 'video');
    mkdirSync(vdir, { recursive: true });
    ({ ctx, page } = await open(browser, SITES.dyn, { width: 1280, height: 720 }, {
      deviceScaleFactor: 1, recordVideo: { dir: vdir, size: { width: 1280, height: 720 } },
    }));
    await clean(page, { keepCursor: true });
    const t0 = Date.now();
    await page.mouse.move(40, 200);
    for (let row = 0; row < 9; row++) {
      const y = 150 + row * 64;
      const xs = row % 2 ? [1240, 40] : [40, 1240];
      await page.mouse.move(xs[0], y, { steps: 8 });
      await page.mouse.move(xs[1], y + 20, { steps: 40 });
    }
    await page.waitForTimeout(800);
    writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify({ sweepStartMs: t0 }));
    const v = page.video();
    await ctx.close();
    if (v) writeFileSync(path.join(vdir, 'trowel-path.txt'), await v.path());
  },

  async romano(browser) {
    let { ctx, page } = await open(browser, SITES.romano, DESK);
    await clean(page);
    await shot(page, 'romano-hero-d');
    await scrollToText(page, 'Choose a design', 60);
    await clean(page);
    await shot(page, 'romano-designer-d');
    await scrollToText(page, 'Your quote request', 260);
    await clean(page);
    await shot(page, 'romano-request-d');
    await ctx.close();

    ({ ctx, page } = await open(browser, SITES.romano, PHONE));
    await clean(page);
    await shot(page, 'romano-hero-m');
    await scrollToText(page, 'Set your measurements', 40);
    await clean(page);
    await shot(page, 'romano-designer-m');
    await ctx.close();
  },

  async cell(browser) {
    let { ctx, page } = await open(browser, SITES.cell, DESK);
    await clean(page);
    await shot(page, 'cell-hero-d');
    await jumpTo(page, '#planner', -40);
    // Tick a few appliances the way a visitor would: press "+" on each card.
    const add = (id, times = 1) => page.evaluate(({ id, times }) => {
      const plus = document.querySelector(`#aps .ap[data-id="${id}"] .pl`);
      for (let i = 0; i < times && plus; i++) plus.click();
      return !!plus;
    }, { id, times });
    const tab = (name) => page.evaluate((name) => {
      const b = [...document.querySelectorAll('#tabs button')].find((x) => x.textContent.includes(name));
      if (b) b.click(); return !!b;
    }, name);
    console.log('cell ticks', await add('fridge'), await add('kettle'));
    await tab('Living'); await page.waitForTimeout(500);
    console.log('cell ticks', await add('tv'), await add('lights', 6), await add('router'));
    await page.waitForTimeout(800);
    await jumpTo(page, '#planner', -150);
    await clean(page);
    await shot(page, 'cell-planner-d');
    await ctx.close();

    ({ ctx, page } = await open(browser, SITES.cell, PHONE));
    await clean(page);
    await shot(page, 'cell-hero-m');
    await jumpTo(page, '#aps', 120);
    await page.evaluate(() => { const p = document.querySelector('#aps .ap[data-id="fridge"] .pl'); p && p.click(); });
    await page.waitForTimeout(800);
    await clean(page);
    await shot(page, 'cell-planner-m');
    await ctx.close();
  },

  async nursery(browser) {
    const { ctx, page } = await open(browser, SITES.nursery, DESK);
    await scrollToText(page, 'Ten rose shades', 120);
    await clean(page);
    await shot(page, 'nursery-shades-d');
    await ctx.close();
  },

  async isuru(browser) {
    const { ctx, page } = await open(browser, SITES.isuru, DESK);
    await scrollToText(page, 'Stretch it', 60);
    await page.waitForTimeout(1500);
    await clean(page);
    await shot(page, 'isuru-width-d');
    await ctx.close();
  },

  async dmj(browser) {
    const { ctx, page } = await open(browser, SITES.dmj, DESK);
    await scrollToText(page, 'Draw it once', 60);
    await clean(page);
    await shot(page, 'dmj-planner-d');
    await ctx.close();
  },

  async grakx(browser) {
    const { ctx, page } = await open(browser, SITES.grakx, DESK);
    await scrollToText(page, 'Choose the garment', 240);
    await clean(page);
    await shot(page, 'grakx-tool-d');
    await ctx.close();
  },
};

const only = process.argv.slice(2);
const browser = await chromium.launch();
for (const [k, fn] of Object.entries(jobs)) {
  if (only.length && !only.includes(k)) continue;
  const t = Date.now();
  try { await fn(browser); console.log('captured', k, ((Date.now() - t) / 1000).toFixed(1) + 's'); }
  catch (e) { console.error('FAILED', k, e.message); process.exitCode = 1; }
}
await browser.close();
