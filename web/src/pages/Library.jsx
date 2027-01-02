import { Fragment, useMemo, useState } from 'react';
import { api, assetUrl } from '../lib/api.js';
import { bookText, categoriesOf, inAnyCategory, tagNames } from '../lib/books.js';
import { matcher } from '../lib/format.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useLang } from '../lib/lang.jsx';
import { useSession } from '../lib/session.jsx';
import { Button, Empty, LoadError, PageHeader, Skeleton, Tabs, Toggles } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import { Markdown } from '../components/Markdown.jsx';
import banner from '../assets/librairie.webp';

const LANGS = { fr: ['Français', 'French'], en: ['Anglais', 'English'] };
// Free up to the limits shown in the tooltips (checked in December 2026).
const TRANSLATORS = [
  { label: ['Google Traduction', 'Google Translate'], url: ['https://translate.google.com/?sl=en&tl=fr&op=docs', 'https://translate.google.com/?sl=fr&tl=en&op=docs'], limits: ['PDF de 300 pages et 10 Mo au maximum', 'PDF of up to 300 pages and 10 MB'] },
  { label: ['DeepL', 'DeepL'], url: ['https://www.deepl.com/fr/translator/files', 'https://www.deepl.com/en/translator/files'], limits: ['Compte gratuit : 5 Mo et 100 000 caractères au maximum, environ 50 pages', 'Free account: up to 5 MB and 100,000 characters, about 50 pages'] },
];
const GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6';

export default function Library() {
  const { en, t, to } = useLang();
  useTitle(t('Bibliothèque', 'Library'));
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/books'), []);
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState('');
  const [chosen, setChosen] = useState([]); // categories, by key
  const books = data?.books;
  // A text without an English version shows in French.
  const text = (name) => (en && data?.texts[`${name}_en`]) || data?.texts[name];
  const names = useMemo(() => (en ? tagNames(data?.texts.library_tags_en) : {}), [en, data]);

  const found = useMemo(() => {
    const matches = matcher(query);
    return (books || []).filter((b) => matches(bookText(b, names)));
  }, [books, query, names]);
  const categories = useMemo(() => categoriesOf(books || [], names), [books, names]);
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
    <>
    <header className="banner page-wide">
      <img src={banner} className="banner-library" width="1904" height="640" alt="" fetchPriority="high" />
      <div className="page">
        <div className="lg:max-w-[36rem]">
          <PageHeader eyebrow={t('À lire', 'To read')} title={t('Bibliothèque', 'Library')}>
            <span className="block text-balance">{t('Des classiques et de quoi réfléchir, en téléchargement libre, en français et en anglais.', 'Classics and food for thought, free to download, in French and in English.')}</span>
            <Share path={to('/librairie').slice(1)} title={t('La Bibliothèque du Mouvement des Libertariens', 'The Library of the Mouvement des Libertariens')} className="mt-3" />
            {user?.is_admin && <p className="mt-4"><Button to="/gestion/librairie" variant="secondary" icon="edit">Gérer les livres</Button></p>}
          </PageHeader>
        </div>
      </div>
    </header>

    <div className="page page-wide pt-10 sm:pt-14">
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <div className={GRID}>{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}</div>}
      {text('library_intro') && <Markdown source={text('library_intro')} className="mb-10 !text-base lg:!max-w-none lg:columns-2 lg:gap-12 [&>*]:break-inside-avoid" />}
      {books?.length === 0 && <Empty icon="book" title={t('Aucun livre pour l\'instant', 'No book yet')} action={user?.is_admin && <Button to="/gestion/librairie" icon="plus">Ajouter un livre</Button>} />}
      {books?.length > 0 && (
        <>
          <div className="mb-8 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:gap-5">
              <div className="lg:shrink-0">
                <Tabs label={t('Langue', 'Language')} value={lang} onChange={setLang}
                  tabs={[['', t('Tous', 'All')], ...Object.entries(LANGS).map(([value, label]) => [value, t(...label)])].map(([value, label]) => ({ value, label, count: pick(value, chosen).length }))} />
                {/* w-0 + min-w-full: the text wraps under the languages instead of widening their column. */}
                <p className="mt-3 text-sm leading-relaxed text-muted lg:w-0 lg:min-w-full">
                  {t('Si vous ne lisez pas l\'anglais, une IA vous traduira le document\u00A0:', 'If you do not read French, an AI will translate the document for you:')}{' '}
                  {TRANSLATORS.map(({ label, url, limits }, i) => (
                    <Fragment key={label[0]}>{i > 0 && t(' ou ', ' or ')}<a href={t(...url)} target="_blank" rel="noopener noreferrer" title={t(...limits)} className="link">{t(...label)}</a></Fragment>
                  ))}.
                </p>
              </div>
              {categories.length > 0 && (
                <Toggles label={t('Catégories', 'Categories')} className="min-w-0 lg:flex-1 lg:flex-wrap lg:border-l lg:border-line lg:pl-5" values={chosen.length ? chosen : ['']} onToggle={toggle}
                  tabs={[{ value: '', label: t('Tous', 'All'), count: pick(lang, []).length }, ...categories.map((c) => ({ value: c.key, label: c.label, green: !c.author, count: pick(lang, [c.key]).length }))]} />
              )}
            </div>
            <label className="relative block w-full max-w-sm">
              <span className="sr-only">{t('Rechercher un livre', 'Search for a book')}</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="books-search" type="search" className="input pl-10" placeholder={t('Titre, auteur ou catégorie', 'Title, author or category')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          {shown.length === 0 && <Empty icon="search" title={t('Aucun livre trouvé', 'No book found')} />}
          {essays.length > 0 && <ul className={GRID}>{essays.map((b) => <Book key={b.id} book={b} />)}</ul>}
          {fiction.length > 0 && (
            <section className={essays.length > 0 ? 'mt-16' : ''}>
              <h2 className="mb-6 text-2xl font-bold">{t('Fiction', 'Fiction')}</h2>
              <ul className={GRID}>{fiction.map((b) => <Book key={b.id} book={b} />)}</ul>
            </section>
          )}
        </>
      )}
      {text('library_sources') && (
        <section className="mt-16 border-t border-line pt-10">
          <Markdown source={text('library_sources')} className="!text-base" />
        </section>
      )}
    </div>
    </>
  );
}

function Book({ book }) {
  const { t } = useLang();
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
        <span className="rounded border border-line px-1.5 py-0.5 font-semibold uppercase" title={t(...LANGS[book.lang])}>{book.lang}</span>
        {book.url && <span className="flex items-center gap-1 font-semibold text-link">{t('Lire', 'Read')} <Icon name="external" size={14} /></span>}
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
