// Crops and compresses the raw captures in .capture/ into src/assets/work/.
// Crop boxes are in CSS pixels of the captured viewport (images were taken at 2x).
// Every crop keeps client logos, phone numbers and contact buttons out of frame (see docs/ASSETS.md).
import sharp from 'sharp';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IN = path.join(ROOT, '.capture');
const OUT = path.join(ROOT, 'src/assets/work');
mkdirSync(OUT, { recursive: true });

const D = 2; // device scale factor used by capture.mjs
// name: [source, crop {x,y,w,h} in CSS px or null for full frame, output width in px, quality]
const JOBS = {
  'dynatella-trowel':   ['dyn-trowel-d', null, 1600, 72],
  'dynatella-plan':     ['dyn-plan-d', null, 1100, 78],
  'dynatella-quote':    ['dyn-quote-d', { x: 741, y: 191, w: 596, h: 560 }, 1000, 80],
  'dynatella-hero-m':   ['dyn-hero-m', { x: 0, y: 0, w: 390, h: 780 }, 640, 74],
  'dynatella-plan-m':   ['dyn-plan-m', { x: 0, y: 0, w: 390, h: 780 }, 640, 78],
  'romano-designer':    ['romano-designer-d', { x: 0, y: 0, w: 1440, h: 840 }, 1600, 78],
  'romano-designer-m':  ['romano-designer-m', { x: 0, y: 0, w: 390, h: 780 }, 640, 78],
  'cellgenius-hero':    ['cell-hero-d', { x: 0, y: 0, w: 1440, h: 860 }, 1600, 74],
  'cellgenius-planner': ['cell-planner-d', { x: 0, y: 0, w: 1440, h: 860 }, 1600, 78],
  'cellgenius-planner-m': ['cell-planner-m', { x: 0, y: 0, w: 390, h: 844 }, 640, 78],
  'nursery-shades':     ['nursery-shades-d', { x: 60, y: 110, w: 660, h: 640 }, 900, 78],
  'isuru-width':        ['isuru-width-d', { x: 40, y: 60, w: 1360, h: 820 }, 900, 76],
  'dmj-planner':        ['dmj-planner-d', { x: 90, y: 100, w: 1260, h: 790 }, 900, 78],
  'grakx-tool':         ['grakx-tool-d', { x: 90, y: 100, w: 1260, h: 790 }, 900, 78],
};

for (const [name, [src, crop, width, quality]] of Object.entries(JOBS)) {
  const file = path.join(IN, src + '.png');
  if (!existsSync(file)) { console.warn('missing capture', src); continue; }
  let img = sharp(file);
  if (crop) img = img.extract({ left: crop.x * D, top: crop.y * D, width: crop.w * D, height: crop.h * D });
  const outFile = path.join(OUT, name + '.webp');
  const info = await img.resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(outFile);
  console.log(name.padEnd(22), info.width + '×' + info.height, (info.size / 1024).toFixed(0) + ' KB');
}

// Trowel clip: encoded with ffmpeg (see README > Updating screenshots), poster converted here.
const vid = path.join(IN, 'video');
if (existsSync(path.join(vid, 'trowel.mp4'))) {
  copyFileSync(path.join(vid, 'trowel.mp4'), path.join(OUT, 'dynatella-trowel.mp4'));
  const info = await sharp(path.join(vid, 'poster.png')).webp({ quality: 72 }).toFile(path.join(OUT, 'dynatella-trowel-poster.webp'));
  console.log('dynatella-trowel-poster', info.width + '×' + info.height, (info.size / 1024).toFixed(0) + ' KB');
}
