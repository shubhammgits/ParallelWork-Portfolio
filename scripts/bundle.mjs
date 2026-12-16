// Bundles scene/meet.js with only the parts of three.js it uses into src/js/meet.bundle.js.
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function bundle() {
  const r = await build({
    entryPoints: [path.join(ROOT, 'scene/meet.js')],
    outfile: path.join(ROOT, 'src/js/meet.bundle.js'),
    bundle: true, format: 'esm', minify: true, target: ['es2020'], legalComments: 'eof', metafile: true, logLevel: 'warning',
  });
  const bytes = Object.values(r.metafile.outputs)[0].bytes;
  console.log(`bundled scene/meet.js → src/js/meet.bundle.js (${(bytes / 1024).toFixed(0)} KB, three.js MIT)`);
}
if (import.meta.url === `file://${process.argv[1]}`) await bundle();
