// Writes the first frame of the two drawings into the HTML so the page is complete before JS runs.
// Run after changing js/desk-geometry.js or js/fp-geometry.js (npm run build runs it too).
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deskSVG } from '../src/js/desk-geometry.js';
import { fpSVG } from '../src/js/fp-geometry.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function prerender(file = path.join(ROOT, 'src/index.html')) {
  let html = await readFile(file, 'utf8');
  const put = (name, svg) => {
    const re = new RegExp(`(<!-- ${name}:static -->)[\\s\\S]*?(<!-- /${name}:static -->)`);
    if (!re.test(html)) throw new Error('marker missing: ' + name);
    html = html.replace(re, `$1${svg.replace(/\n\s*/g, '')}$2`);
  };
  put('desk', deskSVG(1600, 'mm', 'wide'));
  put('fp', fpSVG(4, 3));
  await writeFile(file, html);
}
if (import.meta.url === `file://${process.argv[1]}`) {
  await prerender();
  console.log('prerendered desk and floor plan into src/index.html');
}
