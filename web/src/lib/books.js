import { searchKey } from './format.js';

/*
 * Categories of a book, as typed in its form: "_Hoppe" is an author, "Économie" a category proper.
 * The underscore is never shown to visitors. "_Hoppe", "Hoppe" and "hoppe" are one and the same.
 */
export const isAuthor = (tag) => tag.startsWith('_');
export const tagLabel = (tag) => tag.replace(/^_+\s*/, '');
export const tagKey = (tag) => searchKey(tagLabel(tag));

/** The categories in English, from the text written in Gestion: "Économie = Economics", one per line → { economie: 'Economics' }. */
export function tagNames(text) {
  return Object.fromEntries((text || '').split('\n').map((l) => l.split('=').map((x) => x.trim())).filter(([a, b]) => a && b).map(([a, b]) => [tagKey(a), b]));
}

/** What the search looks into. names: other names of the categories (see tagNames). */
export const bookText = (b, names = {}) => [b.title, b.subtitle, b.author, ...b.tags.flatMap((t) => [tagLabel(t), names[tagKey(t)] || ''])].join('\n');

/** Whether a book is in at least one of these categories (keys). None chosen: every book is. */
export const inAnyCategory = (book, keys) => keys.length === 0 || book.tags.some((t) => keys.includes(tagKey(t)));

/** Every category in use, [{ key, label, author }]: authors, then the others, those with the most books first. names: see tagNames. */
export function categoriesOf(books, names = {}) {
  const found = new Map();
  for (const b of books) {
    for (const t of b.tags) {
      const c = found.get(tagKey(t)) || { key: tagKey(t), label: names[tagKey(t)] || tagLabel(t), author: false, count: 0 };
      c.count += 1;
      c.author ||= isAuthor(t); // one book with the underscore is enough
      found.set(c.key, c);
    }
  }
  return [...found.values()].sort((a, b) => b.author - a.author || b.count - a.count || a.label.localeCompare(b.label, 'fr'));
}
