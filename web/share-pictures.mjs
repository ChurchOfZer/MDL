// Makes public/partage/<page>.jpg, the pictures social networks show under a link. Run it after changing PAGES in share.mjs:
//   node share-pictures.mjs            all of them; add names to make only those (en-blog blog…)
// It needs Edge or Chrome, and the internet for the fonts if they are not installed
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAME, PAGES, PAGES_EN, nameEn } from './share.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'public', 'partage');
const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((f) => fs.existsSync(f));
if (!browser) throw new Error('Edge or Chrome not found');
// The fonts of the site, from node_modules (npm ci) or from the Naufrages folder next to this project.
const font = (...files) => { const f = files.map((x) => path.join(here, x)).find((x) => fs.existsSync(x)); if (!f) throw new Error(`Font not found: ${files[0]}`); return `data:font/woff2;base64,${fs.readFileSync(f).toString('base64')}`; };
const display = font('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2', '../../Naufrages/polices/bricolage-grotesque-latin-wght-normal.woff2');
const sans = font('node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2', '../../Naufrages/polices/ibm-plex-sans-latin-500-normal.woff2');
const logo = fs.readFileSync(path.join(here, 'public', 'favicon.svg'), 'utf8').replace(/<rect[^>]*\/>/, '');

const card = ({ eyebrow, title, text }) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(${display});font-weight:200 800}@font-face{font-family:S;src:url(${sans})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#14191d;color:#fff;font-family:S,"Segoe UI",sans-serif;position:relative;overflow:hidden}
main{position:absolute;left:72px;top:0;bottom:12px;width:660px;display:flex;flex-direction:column;justify-content:center}
.e{font-size:26px;letter-spacing:.08em;text-transform:uppercase;color:#f6911e}h1{font:700 ${title.length > 24 ? 74 : title.length > 12 ? 86 : 108}px/1.03 D;margin:20px 0 26px;text-wrap:balance}
.t{font-size:33px;line-height:1.35;color:#c9d2da}.s{position:absolute;left:72px;bottom:44px;font-size:25px;color:#98a6b2}
.l{position:absolute;right:28px;top:78px;width:430px;height:430px}.l svg{width:100%;height:100%}
i{position:absolute;left:0;right:0;bottom:0;height:12px;background:linear-gradient(90deg,#ee4127,#f6911e,#ffde00)}</style>
<main><p class="e">${eyebrow}</p><h1>${title}</h1><p class="t">${text}</p></main><p class="s">libertarien.net</p><div class="l">${logo}</div><i></i>`;

// With a photo: the picture fills the card, the title is over its darkened left side.
const photoCard = ({ eyebrow, title, photo, over, at = '28%' }) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(${display});font-weight:200 800}@font-face{font-family:S;src:url(${sans})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#080a08;color:#fff;font-family:S,"Segoe UI",sans-serif;position:relative;overflow:hidden;text-shadow:0 2px 12px #080a08}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${at} 50%}
b{position:absolute;inset:0;background:linear-gradient(rgba(8,10,8,.5),transparent 45%),linear-gradient(90deg,rgba(8,10,8,.82),rgba(8,10,8,.66) 32%,rgba(8,10,8,.08) 48%,transparent)}
main{position:absolute;left:56px;top:48px;width:900px}.e{font-size:28px;letter-spacing:.08em;text-transform:uppercase;color:#ffb347}
h1{font:700 128px/1 D;letter-spacing:-.02em;margin:14px 0 20px}.t{font-size:40px;line-height:1.25;width:520px;text-wrap:balance}
.s{position:absolute;left:56px;bottom:42px;display:flex;align-items:center;gap:16px;font-size:28px}.s svg{width:64px;height:64px}
i{position:absolute;left:0;right:0;bottom:0;height:12px;background:linear-gradient(90deg,#ee4127,#f6911e,#ffde00)}</style>
<img src="data:image/webp;base64,${fs.readFileSync(path.join(here, 'src', 'assets', photo)).toString('base64')}"><b></b>
<main><p class="e">${eyebrow}</p><h1>${title}</h1><p class="t">${over}</p></main><p class="s">${logo}libertarien.net</p><i></i>`;

// With a picture to show whole (the home page): at its full height on the right, the title beside it.
const wholeCard = ({ eyebrow, title, whole }) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(${display});font-weight:200 800}@font-face{font-family:S;src:url(${sans})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#080a08;color:#fff;font-family:S,"Segoe UI",sans-serif;position:relative;overflow:hidden;text-shadow:0 2px 12px #080a08}
img{position:absolute;right:0;top:0;height:618px;mask-image:linear-gradient(90deg,transparent,#000 24%)}
main{position:absolute;left:48px;top:52px;width:500px}.e{font-size:21px;letter-spacing:.07em;text-transform:uppercase;color:#ffb347;white-space:nowrap}
h1{font:700 64px/1.05 D;letter-spacing:-.02em;margin:18px 0 0}
.s{position:absolute;left:48px;bottom:42px;display:flex;align-items:center;gap:16px;font-size:28px}.s svg{width:64px;height:64px}
i{position:absolute;left:0;right:0;bottom:0;height:12px;background:linear-gradient(90deg,#ee4127,#f6911e,#ffde00)}</style>
<img src="data:image/webp;base64,${fs.readFileSync(path.join(here, 'src', 'assets', whole)).toString('base64')}">
<main><p class="e">${eyebrow}</p><h1>${title}</h1></main><p class="s">${logo}libertarien.net</p><i></i>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mdl-share-'));
fs.mkdirSync(out, { recursive: true });
try {
  const all = [...Object.entries(PAGES), ...Object.entries(PAGES_EN).map(([page, p]) => [nameEn(page), p])], only = process.argv.slice(2);
  for (const [page, p] of all.filter(([page]) => !only.length || only.includes(page))) {
    const html = path.join(tmp, `${page}.html`), png = path.join(tmp, `${page}.png`), jpg = path.join(out, `${page}.jpg`);
    fs.writeFileSync(html, (p.whole ? wholeCard : p.photo ? photoCard : card)({ ...p, eyebrow: p.eyebrow || NAME }));
    execFileSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${path.join(tmp, 'profile')}`, '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${png}`, pathToFileURL(html).href], { stdio: 'ignore' });
    // .NET, part of Windows, turns the PNG into a lighter JPEG.
    execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Drawing; $i=[Drawing.Image]::FromFile('${png}'); $c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'}; $p=New-Object Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]90); $i.Save('${jpg}',$c,$p); "$($i.Width)x$($i.Height)"; $i.Dispose()`], { stdio: 'inherit' });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
