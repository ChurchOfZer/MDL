import { Fragment, useMemo, useState } from 'react';
import { api, assetUrl } from '../lib/api.js';
import { bookText, categoriesOf, inAnyCategory } from '../lib/books.js';
import { matcher } from '../lib/format.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { Button, Empty, LoadError, PageHeader, Skeleton, Tabs, Toggles } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import { Markdown } from '../components/Markdown.jsx';

const LANGS = { fr: 'Français', en: 'Anglais' };
// Free up to the limits shown in the tooltips (checked in December 2026).
const TRANSLATORS = [
  { label: 'Google Traduction', url: 'https://translate.google.com/?sl=en&tl=fr&op=docs', limits: 'PDF de 300 pages et 10 Mo au maximum' },
  { label: 'DeepL', url: 'https://www.deepl.com/fr/translator/files', limits: 'Compte gratuit : 5 Mo et 100 000 caractères au maximum, environ 50 pages' },
];
const GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5';

export default function Library() {
  useTitle('Librairie');
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/books'), []);
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState('');
  const [chosen, setChosen] = useState([]); // categories, by key
  const books = data?.books;

  const found = useMemo(() => {
    const matches = matcher(query);
    return (books || []).filter((b) => matches(bookText(b)));
  }, [books, query]);
  const categories = useMemo(() => categoriesOf(books || []), [books]);
  // Books in the language AND in any of the chosen categories.
  const pick = (l, keys) => found.filter((b) => (!l || b.lang === l) && inAnyCategory(b, keys));
  const shown = pick(lang, chosen);
  const toggle = (key) => setChosen((now) => {
    if (!key) return []; // « Tous »
    return now.includes(key) ? now.filter((k) => k !== key) : [...now, key];
  });
  const essays = shown.filter((b) => b.category !== 'fiction');
  const fiction = shown.filter((b) => b.category === 'fiction');

  return (
    <div className="page">
      <PageHeader eyebrow="À lire" title="Librairie" actions={user?.is_admin && <Button to="/gestion/librairie" variant="secondary" icon="edit">Gérer les livres</Button>}>
        Des classiques et de quoi réfléchir, en français et en anglais.
        <Share path="librairie" title="La Librairie du Mouvement des Libertariens" className="mt-3" />
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <div className={GRID}>{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}</div>}
      {data?.texts.library_intro && <Markdown source={data.texts.library_intro} className="mb-10 !text-base" />}
      {books?.length === 0 && <Empty icon="book" title="Aucun livre pour l'instant" action={user?.is_admin && <Button to="/gestion/librairie" icon="plus">Ajouter un livre</Button>} />}
      {books?.length > 0 && (
        <>
          <div className="mb-8 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:gap-5">
              <div className="lg:shrink-0">
                <Tabs label="Langue" value={lang} onChange={setLang}
                  tabs={[['', 'Tous'], ...Object.entries(LANGS)].map(([value, label]) => ({ value, label, count: pick(value, chosen).length }))} />
                {/* w-0 + min-w-full: the text wraps under the languages instead of widening their column. */}
                <p className="mt-3 text-sm leading-relaxed text-muted lg:w-0 lg:min-w-full">
                  Si vous ne lisez pas l'anglais, une IA vous traduira le document{'\u00A0'}:{' '}
                  {TRANSLATORS.map((t, i) => (
                    <Fragment key={t.url}>{i > 0 && ' ou '}<a href={t.url} target="_blank" rel="noopener noreferrer" title={t.limits} className="link">{t.label}</a></Fragment>
                  ))}.
                </p>
              </div>
              {categories.length > 0 && (
                <Toggles label="Catégories" className="min-w-0 lg:flex-1 lg:flex-wrap lg:border-l lg:border-line lg:pl-5" values={chosen.length ? chosen : ['']} onToggle={toggle}
                  tabs={[{ value: '', label: 'Tous', count: pick(lang, []).length }, ...categories.map((c) => ({ value: c.key, label: c.label, green: !c.author, count: pick(lang, [c.key]).length }))]} />
              )}
            </div>
            <label className="relative block w-full max-w-sm">
              <span className="sr-only">Rechercher un livre</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="books-search" type="search" className="input pl-10" placeholder="Titre, auteur ou catégorie" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          {shown.length === 0 && <Empty icon="search" title="Aucun livre trouvé" />}
          {essays.length > 0 && <ul className={GRID}>{essays.map((b) => <Book key={b.id} book={b} />)}</ul>}
          {fiction.length > 0 && (
            <section className={essays.length > 0 ? 'mt-16' : ''}>
              <h2 className="mb-6 text-2xl font-bold">Fiction</h2>
              <ul className={GRID}>{fiction.map((b) => <Book key={b.id} book={b} />)}</ul>
            </section>
          )}
        </>
      )}
      {data?.texts.library_sources && (
        <section className="mt-16 border-t border-line pt-10">
          <Markdown source={data.texts.library_sources} className="!text-base" />
        </section>
      )}
    </div>
  );
}

function Book({ book }) {
  const content = (
    <>
      {/* Covers of every shape stand on the same shelf. */}
      <span className="flex aspect-[2/3] items-end justify-center">
        {book.cover
          ? <img src={assetUrl(book.cover)} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full rounded-md shadow-md ring-1 ring-line transition-transform duration-200 group-hover:-translate-y-1" />
          : <CoverText book={book} />}
      </span>
      <span className="mt-3 block font-semibold leading-snug group-hover:text-link">{book.title}</span>
      {book.subtitle && <span className="mt-0.5 block text-sm leading-snug text-muted">{book.subtitle}</span>}
      {book.author && <span className="mt-1 block text-sm">{book.author}</span>}
      <span className="mt-1.5 flex items-center gap-2 text-xs text-muted">
        <span className="rounded border border-line px-1.5 py-0.5 font-semibold uppercase" title={LANGS[book.lang]}>{book.lang}</span>
        {book.url && <span className="flex items-center gap-1 font-semibold text-link">Lire <Icon name="external" size={14} /></span>}
      </span>
    </>
  );
  return (
    <li className="min-w-0 [overflow-wrap:anywhere]">
      {book.url
        ? <a href={book.url} target="_blank" rel="noopener noreferrer" className="group block">{content}</a>
        : content}
    </li>
  );
}

/** Stands in for a missing cover. */
export function CoverText({ book }) {
  return (
    <span aria-hidden="true" className="flex h-full w-full flex-col justify-between rounded-md bg-brand p-4 text-white ring-1 ring-line">
      <span className="line-clamp-6 font-display text-lg font-bold leading-tight">{book.title}</span>
      <span className="line-clamp-2 text-sm opacity-80">{book.author}</span>
    </span>
  );
}
