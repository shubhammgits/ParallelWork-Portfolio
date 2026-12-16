// Generates the link preview image (1200 × 630) from the real page: it opens the hero,
// presses "Try the desk" like a visitor, hides the chrome, and photographs the result.
// Output: src/assets/og.jpg. Run `npm run build` afterwards.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 5191;

const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), path.join(ROOT, 'src'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
try {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2400);
  await page.click('#try-desk');
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    document.documentElement.classList.add('og-capture');
    document.querySelector('.hero').style.minHeight = '630px';
    scrollTo(0, 0);
  });
  await page.waitForTimeout(900);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await sharp(png).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(ROOT, 'src/assets/og.jpg'));
  console.log('wrote src/assets/og.jpg');
  await browser.close();
} finally {
  server.kill();
}
