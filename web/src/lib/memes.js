import { searchKey } from './format.js';

export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 5000;
const IMAGE_NAME = /\.(jpe?g|jfif|png|gif|webp)$/i;

const byName = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' }).compare;

/** Files chosen with a file or folder input: [{ file, folder }], folder being "" for loose files. */
export function filesFromInput(list) {
  return [...list].map((file) => ({ file, folder: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') }));
}

/** Same, from a drop: folders are read with everything inside them. Call it directly in the drop handler. */
export async function filesFromDrop(dataTransfer) {
  // The browser empties the list once the handler returns: read the entries before any await.
  const entries = [...dataTransfer.items].filter((i) => i.kind === 'file').map((i) => i.webkitGetAsEntry?.() || i.getAsFile());
  const found = [];
  const visit = async (entry, folder) => {
    if (entry instanceof File) {
      found.push({ file: entry, folder });
    } else if (entry?.isFile) {
      found.push({ file: await new Promise((ok, no) => { entry.file(ok, no); }), folder });
    } else if (entry?.isDirectory) {
      const reader = entry.createReader();
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      // readEntries gives at most 100 entries per call, then an empty list.
      for (;;) {
        const batch = await new Promise((ok, no) => { reader.readEntries(ok, no); });
        if (!batch.length) break;
        for (const child of batch) await visit(child, path);
      }
    }
  };
  for (const entry of entries) await visit(entry, '');
  return found;
}

/** Keeps the images, in natural order (2 before 10), and says what was left out. */
export function sortOut(items) {
  const images = [];
  const tooBig = [];
  let others = 0;
  for (const item of items) {
    if (!IMAGE_NAME.test(item.file.name) || item.file.name.startsWith('.')) others += 1;
    else if (item.file.size > MAX_BYTES) tooBig.push(item.file.name);
    else images.push(item);
  }
  images.sort((a, b) => byName(a.folder, b.folder) || byName(a.file.name, b.file.name));
  return { images, tooBig, others };
}

/** "mon_image-01.png" -> "mon image-01" */
export function titleOf(fileName) {
  return fileName.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Sans titre';
}

/**
 * Album suggested for each folder: its own name, or its whole path when two folders have the same name
 * ("2021/Divers" and "2022/Divers"). Returns { [folder]: name }.
 */
export function suggestAlbums(folders) {
  const leaf = (f) => f.split('/').pop();
  const count = {};
  for (const f of folders) count[searchKey(leaf(f))] = (count[searchKey(leaf(f))] || 0) + 1;
  return Object.fromEntries(folders.map((f) => [f, (count[searchKey(leaf(f))] > 1 ? f.split('/').join(' / ') : leaf(f)).slice(-120).trim()]));
}

// The same letters however they are typed: accents, case, curly or straight apostrophes, œ or oe.
const plainText = (s) => searchKey(s).replace(/[’ʼ]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae');

/** The images whose title and description contain every word of the search, in any order. */
export function searchMemes(memes, query) {
  const words = plainText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return memes;
  return memes.filter((m) => {
    const text = plainText(`${m.title}\n${m.description}`);
    return words.every((w) => text.includes(w));
  });
}

/**
 * Places images of any shape in columns of equal width, each one in the shortest column.
 * Returns { tiles: [{ left, top, width, height }], height }. Very tall images are cut to `maxRatio`.
 */
export function masonry(items, { width, columns, gap, maxRatio = 2 }) {
  const w = (width - gap * (columns - 1)) / columns;
  const heights = Array(columns).fill(0);
  const tiles = items.map((m) => {
    const c = heights.indexOf(Math.min(...heights));
    const tile = { left: c * (w + gap), top: heights[c], width: w, height: w * Math.min(maxRatio, m.height / m.width) };
    heights[c] += tile.height + gap;
    return tile;
  });
  return { tiles, height: Math.max(0, Math.max(...heights) - gap) };
}
