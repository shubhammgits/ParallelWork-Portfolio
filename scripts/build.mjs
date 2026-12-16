// Builds the deployable site into dist/.
//   1. Re-renders the static first frames of the drawings into src/index.html.
//   2. Applies src/site.config.js to the HTML (name, people, projects, contact) so the page is
//      complete without JavaScript and the link preview uses the right title.
//   3. Copies only approved feedback (permissionToPublish === true) into dist/content/feedback.js.
//   4. Copies public assets. Never copies private/, docs/, scripts/ or portrait guides.
//   5. Checks the output for things that must not ship.
import { readFile, writeFile, mkdir, rm, cp, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { prerender } from './prerender.mjs';
import { bundle } from './bundle.mjs';
import { applyConfig, approvedFeedback } from '../src/js/config-apply.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

async function loadGlobal(file, name) {
  const code = await readFile(file, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: file });
  return sandbox.window[name];
}

await bundle();
await prerender();
const SITE = await loadGlobal(path.join(SRC, 'site.config.js'), 'SITE');
const FEEDBACK = await loadGlobal(path.join(SRC, 'content/feedback.js'), 'FEEDBACK');
const approved = approvedFeedback(FEEDBACK).map((f) => ({
  quote: f.quote.trim(), person: f.person.trim(), business: f.business || '', project: f.project || '',
  context: f.context || '', permissionToPublish: true, publicLink: f.publicLink || '',
}));

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

// HTML
const html = await readFile(path.join(SRC, 'index.html'), 'utf8');
const dom = new JSDOM(html);
const doc = dom.window.document;
applyConfig(doc, SITE, approved);

const name = SITE.studio?.name || 'Parallel Work';
const people = SITE.studio?.people || '';
const title = people ? `${name} / ${people}` : name;
const meta = (sel, attr, value) => { const el = doc.querySelector(sel); if (el) el.setAttribute(attr, value); };
meta('meta[property="og:title"]', 'content', title);
meta('meta[property="og:site_name"]', 'content', name);
let siteUrl = String(SITE.siteUrl || '').trim();
if (siteUrl) {
  if (!siteUrl.endsWith('/')) siteUrl += '/';
  meta('meta[property="og:image"]', 'content', new URL('assets/og.jpg', siteUrl).href);
  const head = doc.head;
  const ogUrl = doc.createElement('meta'); ogUrl.setAttribute('property', 'og:url'); ogUrl.setAttribute('content', siteUrl);
  const canon = doc.createElement('link'); canon.rel = 'canonical'; canon.href = siteUrl;
  head.append(ogUrl, canon);
}
await writeFile(path.join(DIST, 'index.html'), '<!doctype html>\n' + doc.documentElement.outerHTML + '\n');

// Static files
for (const dir of ['css', 'js', 'assets']) await cp(path.join(SRC, dir), path.join(DIST, dir), { recursive: true });
await cp(path.join(SRC, 'site.config.js'), path.join(DIST, 'site.config.js'));
await mkdir(path.join(DIST, 'content'), { recursive: true });
await writeFile(path.join(DIST, 'content/feedback.js'),
  `// Built from src/content/feedback.js: approved entries only.\nwindow.FEEDBACK = ${JSON.stringify(approved, null, 2)};\n`);
// Portraits: copy only image files that the config actually uses.
for (const p of SITE.people || []) {
  if (!p.portrait) continue;
  const from = path.join(SRC, p.portrait);
  const st = await stat(from).catch(() => null);
  if (!st) { console.warn(`! portrait for ${p.name} not found at src/${p.portrait}; the letter is shown instead`); continue; }
  await mkdir(path.dirname(path.join(DIST, p.portrait)), { recursive: true });
  await cp(from, path.join(DIST, p.portrait));
}
await writeFile(path.join(DIST, '.nojekyll'), '');
await writeFile(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\n');

// Checks: fail the build on anything that must not ship.
const problems = [];
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(f)); else out.push(f);
  }
  return out;
}
const files = await walk(DIST);
let bytes = 0;
for (const f of files) {
  const rel = path.relative(DIST, f);
  bytes += (await stat(f)).size;
  if (/(^|\/)(private|docs|scripts|node_modules)(\/|$)/.test(rel)) problems.push(`private path shipped: ${rel}`);
  if (/\.(md)$/.test(rel)) problems.push(`markdown shipped: ${rel}`);
  if (!/\.(html|js|css|txt|svg)$/.test(rel)) continue;
  const text = await readFile(f, 'utf8');
  if (/\bTODO\b|\bFIXME\b|lorem ipsum/i.test(text)) problems.push(`placeholder text in ${rel}`);
  if (/gtag\(|googletagmanager|google-analytics|plausible\.io|clarity\.ms|fbq\(/.test(text)) problems.push(`analytics in ${rel}`);
  // Client numbers seen in the demos must never appear here (we hide them in all captures).
  if (/260\s?750\s?247\s?230|263\s?787\s?398\s?968|263\s?772\s?570\s?630/.test(text)) problems.push(`client phone number in ${rel}`);
}
const shippedFeedback = await loadGlobal(path.join(DIST, 'content/feedback.js'), 'FEEDBACK');
if (shippedFeedback.some((f) => f.permissionToPublish !== true)) problems.push('unapproved feedback in dist');

console.log(`Built dist/: ${files.length} files, ${(bytes / 1024).toFixed(0)} KB`);
console.log(`Studio name: ${name}. Approved feedback entries: ${approved.length}.`);
const contact = SITE.contact || {};
const missing = [];
const allWa = [contact.whatsapp, ...(SITE.people || []).map((p) => p.whatsapp)].filter((v) => String(v || '').replace(/\D/g, '').length >= 8);
const allMail = [contact.email, ...(SITE.people || []).map((p) => p.email)].filter((v) => String(v || '').trim());
if (!allWa.length) missing.push('a WhatsApp number (people[].whatsapp or contact.whatsapp)');
if (!allMail.length) missing.push('an email (people[].email or contact.email)');
console.log(`Contact: ${allWa.length} WhatsApp number(s), ${allMail.length} email(s).`);
if (!siteUrl) missing.push('site address (siteUrl), needed for the WhatsApp link preview image');
if (missing.length) console.log(`Note: not configured yet: ${missing.join('; ')}.${!allWa.length && !allMail.length ? ' The page hides contact links and offers "Copy brief".' : ''}`);
if (problems.length) { console.error('Build checks failed:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('Build checks passed.');
