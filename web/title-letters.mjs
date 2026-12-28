// Makes api/assets/title-letters.png and .json: the letters of the titles (Bricolage Grotesque, extra bold) and the logo,
// from which the API draws the picture of each conversation for social networks (api/lib/FlowPicture.php). PHP cannot read
// the font of the site itself: it is a variable font in WOFF2. Run it again only if the font or the logo changes:
//   node title-letters.mjs            needs Edge or Chrome
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '..', 'api', 'assets');
const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((f) => fs.existsSync(f));
if (!browser) throw new Error('Edge or Chrome not found');
const font = fs.readFileSync(path.join(here, 'public/conversations/_page/fonts/bricolage-grotesque-latin-wght-normal.woff2')).toString('base64');
const logo = fs.readFileSync(path.join(here, 'public', 'favicon.svg'), 'utf8').replace(/<rect[^>]*\/>/, '');

const letters = [...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)), ..."ÀÂÄÆÇÉÈÊËÎÏÔÖÙÛÜŸŒàâäæçéèêëîïôöùûüÿœñÑáíóú«»’‘“”–—…€·°×"];
const SIZE = 160, CELL_W = 220, CELL_H = 220, COLUMNS = 16, X = 30, BASE = 165; // each letter starts at X, on the line BASE, of its cell
const rows = Math.ceil(letters.length / COLUMNS), width = CELL_W * COLUMNS, height = CELL_H * rows + 240;

const page = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:D;src:url(data:font/woff2;base64,${font});font-weight:200 800}
*{margin:0}body{background:#000}canvas{display:block}#logo{position:absolute;left:0;top:${CELL_H * rows}px;width:240px;height:240px;background:#14191d}#logo svg{width:240px;height:240px}</style>
<canvas id="c" width="${width}" height="${height}"></canvas><div id="logo">${logo}</div><script id="d" type="application/json"></script><script>
const letters = ${JSON.stringify(letters)};
document.fonts.load('800 ${SIZE}px D', 'Aé').then(() => {
  const g = document.getElementById('c').getContext('2d', { alpha: false });
  g.font = '800 ${SIZE}px D'; g.fillStyle = '#fff';
  const w = (s) => g.measureText(s).width / ${SIZE}, round = (n) => Math.round(n * 1e4) / 1e4;
  const advance = { ' ': round(w(' ')) }, kern = {};
  letters.forEach((l, i) => { g.fillText(l, (i % ${COLUMNS}) * ${CELL_W} + ${X}, Math.floor(i / ${COLUMNS}) * ${CELL_H} + ${BASE}); advance[l] = round(w(l)); });
  for (const a of letters) for (const b of letters) { const k = round(w(a + b) - w(a) - w(b)); if (Math.abs(k) > 0.002) kern[a + b] = k; }
  document.getElementById('d').textContent = JSON.stringify({ size: ${SIZE}, cell: [${CELL_W}, ${CELL_H}], columns: ${COLUMNS}, x: ${X}, base: ${BASE}, logo: [0, ${CELL_H * rows}, 240], letters: letters.join(''), advance, kern, loaded: document.fonts.check('800 ${SIZE}px D') });
});</script>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mdl-letters-'));
try {
  const html = path.join(tmp, 'letters.html'), png = path.join(out, 'title-letters.png');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(html, page);
  const run = (what) => execFileSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--disable-lcd-text', '--force-device-scale-factor=1', `--user-data-dir=${path.join(tmp, 'profile')}`, `--window-size=${width},${height}`, '--virtual-time-budget=5000', what, pathToFileURL(html).href], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString();
  run(`--screenshot=${png}`);
  const json = run('--dump-dom').match(/<script id="d"[^>]*>([\s\S]+?)<\/script>/)?.[1];
  const data = JSON.parse(json);
  if (!data.loaded || data.advance.i === data.advance.M) throw new Error('The font was not loaded');
  delete data.loaded;
  fs.writeFileSync(path.join(out, 'title-letters.json'), JSON.stringify(data) + '\n');
  console.log(letters.length, 'letters,', Object.keys(data.kern).length, 'pairs,', Math.round(fs.statSync(png).size / 1024), 'KB');
} finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
