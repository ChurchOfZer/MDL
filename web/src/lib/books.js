import { searchKey } from './format.js';

/** Whether a book is in a category, however it was typed ("rothbard" is "Rothbard"). */
export const inCategory = (book, name) => book.tags.some((t) => searchKey(t) === searchKey(name));

/** Every category in use, those with the most books first. */
export function categoriesOf(books) {
  const found = new Map();
  for (const b of books) {
    for (const t of b.tags) {
      const known = found.get(searchKey(t));
      if (known) known.count += 1; else found.set(searchKey(t), { name: t, count: 1 });
    }
  }
  return [...found.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr')).map((c) => c.name);
}
