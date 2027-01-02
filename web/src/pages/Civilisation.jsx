import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useLang } from '../lib/lang.jsx';
import { CASES, SECESSION, SHELF, THEMES } from '../lib/civilisation.js';
import { Button, LoadError, PageHeader, Skeleton, Tabs } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import { nbsp, pageUrl } from './Conversations.jsx';
import { CoverText } from './Library.jsx';
import { Book } from './Start.jsx';
import banner from '../assets/civilisation.webp';

/*
 * « Civilisation »: the positive counterpart of Naufrages and Guerres. What people have built without a state, or in spite of
 * it. The cases are in src/lib/civilisation.js; the books and conversations come from the site, and just disappear if removed.
 */
const ARTICLE = { path: '/blog/la-liberte-est-une-utopie-elle-n-a-historiquement-pas-existe-vraiment', title: ['« La liberté est une utopie » : vraiment ?', '"Liberty is a utopia": really?'] };
const FIGURES = ['cospaia', 'secours-mutuel', 'sauveteurs', 'coproprietes', 'wikipedia'];
const REASONS = [
  { title: ['La propriété', 'Property'], text: ["Ce qui est à quelqu'un est entretenu, et se négocie au lieu de se conquérir.", 'What belongs to someone is looked after, and is negotiated instead of conquered.'], talk: 'libertariens-ecologistes' },
  { title: ['Le contrat', 'Contract'], text: ["Des règles que l'on peut lire, signer, refuser, et quitter.", 'Rules that you can read, sign, refuse, and leave.'], talk: 'contrat-social-esclavage' },
  { title: ['La concurrence', 'Competition'], text: ["Un juge, une école ou une route qui déçoit perd ses clients.", 'A judge, a school or a road that disappoints loses its customers.'], talk: 'regalien-monopole' },
  { title: ['La réputation', 'Reputation'], text: ["Tenir parole rapporte, plus sûrement que la peur du gendarme.", 'Keeping your word pays, more surely than fear of the police.'], talk: 'magie-blanche-marche' },
];
const NOW = new Date().getFullYear();

export default function Civilisation() {
  const { en, t, to } = useLang();
  useTitle(t('Civilisation', 'Civilization'));
  const [when, setWhen] = useState('all');
  const [open, setOpen] = useState(() => new Set());
  const flows = useLoad(() => api(`/flows${en ? '?lang=en' : ''}`).then((d) => d.flows), [en]);
  const books = useLoad(() => api('/books').then((d) => d.books), []);
  const bookOf = (ref) => (typeof ref === 'object' ? ref : books.data?.find((b) => b.id === ref));
  const shown = CASES.filter((c) => when === 'all' || (when === 'now') === !c.to);
  const talkOf = (slug) => flows.data?.find((f) => f.slug === (en ? `${slug}-en` : slug));

  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  // /civilisation#islande: the case opens, whether the address was typed, shared or clicked in the timeline.
  useEffect(() => {
    const go = () => {
      const id = window.location.hash.slice(1);
      const c = CASES.find((x) => x.id === id);
      if (id === 'secession') requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
      if (!c) return;
      setWhen((w) => (w === 'all' || (w === 'now') === !c.to ? w : 'all'));
      setOpen((s) => new Set(s).add(id));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [books.loading]); // again once the covers are there: they move the page

  return (
    <>
    <header className="banner page-wide">
      <img src={banner} width="1904" height="640" alt="" fetchPriority="high" />
      <div className="page">
        <div className="lg:max-w-[36rem]">
          <PageHeader eyebrow={t('Paix et prospérité', 'Peace and prosperity')} title={t('Civilisation', 'Civilization')}>
            <p>{nbsp(t("Naufrages et Guerres montrent ce que les États détruisent. Voici ce que les hommes bâtissent quand ils s'entendent librement, sans l'État : des lois, des secours, des écoles, des routes, des villes. Pas des paradis, des preuves. Il ne tient qu'à nous de poursuivre sur cette voie.",
              'Shipwrecks and Wars show what states destroy. Here is what people build when they agree freely, without the state: laws, rescue, schools, roads, towns. Not paradises, but proof. It is up to us to carry on along this path.'))}</p>
            <Share path={to('/civilisation').slice(1)} title={t('Civilisation : ce que les hommes bâtissent sans l\'État', 'Civilization: what people build without the state')} className="mt-3" />
            <p className="mt-4"><a href="#secession" className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline">{t('Et chez soi ? Faire sécession', 'And at home? Seceding')} <Icon name="arrow-down" size={16} /></a></p>
          </PageHeader>
        </div>
      </div>
    </header>

    <div className="page page-wide pt-10 sm:pt-14">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-5">
        {FIGURES.map((id) => {
          const c = CASES.find((x) => x.id === id);
          return (
            <li key={id} className="bg-surface last:col-span-2 lg:last:col-span-1">
              <a href={`#${id}`} className="group block h-full p-5 sm:p-6">
                <span className="block font-display text-2xl font-bold sm:text-3xl lg:text-2xl xl:text-3xl">{nbsp(c.fact[en ? 2 : 0])}</span>
                <span className="mt-1.5 block text-sm text-muted">{nbsp(c.fact[en ? 3 : 1])}</span>
                <span className="mt-3 block text-sm font-semibold text-link group-hover:underline">{t(...c.title)}</span>
              </a>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="frise" className="mt-14 sm:mt-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="frise" className="text-2xl font-bold sm:text-3xl">{t('Onze siècles sans permission', 'Eleven centuries without permission')}</h2>
            <p className="mt-2 text-muted">{t('Choisissez une ligne pour lire son histoire.', 'Pick a line to read its story.')}</p>
          </div>
          <Tabs label={t('Époque', 'Period')} value={when} onChange={setWhen} tabs={[
            { value: 'all', label: t('Tout', 'All'), count: CASES.length },
            { value: 'past', label: t('Hier', 'Past'), count: CASES.filter((c) => c.to).length },
            { value: 'now', label: t("Aujourd'hui", 'Today'), count: CASES.filter((c) => !c.to).length },
          ]} />
        </div>
        <Timeline cases={shown} />
      </section>

      {THEMES.map((theme) => {
        const list = shown.filter((c) => c.theme === theme.id);
        return list.length > 0 && (
          <section key={theme.id} aria-labelledby={`theme-${theme.id}`} className="mt-14 grid gap-6 border-t border-line pt-10 sm:mt-20 sm:pt-14 lg:grid-cols-[17rem_1fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id={`theme-${theme.id}`} className="text-2xl font-bold sm:text-3xl">{t(...theme.title)}</h2>
              <p className="mt-3 text-muted">{nbsp(t(...theme.lead))}</p>
            </div>
            <div className="min-w-0 divide-y divide-line">
              {list.map((c) => (
                <Case key={c.id} c={c} open={open.has(c.id)} onToggle={() => toggle(c.id)}
                  talk={talkOf(c.talk)} loading={books.loading}
                  book={bookOf(Array.isArray(c.book) ? c.book[en ? 1 : 0] : c.book)} />
              ))}
            </div>
          </section>
        );
      })}

      <section aria-labelledby="pourquoi" className="mt-14 rounded-2xl bg-brand p-6 text-white sm:mt-20 sm:p-10">
        <h2 id="pourquoi" className="text-2xl font-bold sm:text-3xl">{t('Pourquoi ça marche', 'Why it works')}</h2>
        <p className="mt-3 max-w-2xl text-white/75">{nbsp(t("Ces histoires n'ont ni la même époque ni le même continent. Elles reposent pourtant sur les quatre mêmes piliers.", 'These stories share neither era nor continent. Yet they rest on the same four pillars.'))}</p>
        <ul className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
          {REASONS.map((r) => {
            const talk = talkOf(r.talk);
            return (
              <li key={r.talk} className="border-l-2 border-flame-2 pl-5">
                <h3 className="text-xl font-semibold">{t(...r.title)}</h3>
                <p className="mt-1.5 text-white/75">{nbsp(t(...r.text))}</p>
                {talk && <a href={pageUrl(talk.url)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline decoration-flame-2 decoration-2 underline-offset-4 hover:decoration-flame-3">{nbsp(talk.title)} <Icon name="arrow-right" size={15} /></a>}
              </li>
            );
          })}
        </ul>
      </section>

      <Secession talk={talkOf(SECESSION.talk)} book={books.data?.find((b) => b.id === SECESSION.book[en ? 1 : 0])} loading={books.loading} />

      <section aria-labelledby="lire" className="mt-14 grid gap-8 sm:mt-20 lg:grid-cols-[17rem_1fr] lg:gap-16">
        <div>
          <h2 id="lire" className="text-2xl font-bold sm:text-3xl">{t('Pour aller plus loin', 'To go further')}</h2>
          <p className="mt-3 text-muted">{t('Six livres de la Bibliothèque, et un article de notre blog.', 'Six books from the Library, and an article from our blog.')}</p>
          <Link to={to(ARTICLE.path)} className="mt-4 inline-flex items-start gap-1.5 font-semibold text-link hover:underline">{nbsp(t(...ARTICLE.title))} <Icon name="arrow-right" size={16} className="mt-1 shrink-0" /></Link>
        </div>
        {books.error ? <LoadError error={books.error} onRetry={books.reload} />
          : books.loading ? <div className="grid gap-6 sm:grid-cols-2"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
            : (
              <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3 [&>li]:!py-4">
                {SHELF[en ? 1 : 0].map(([id, why]) => ({ why, book: books.data.find((b) => b.id === id) })).filter((x) => x.book)
                  .map(({ book, why }) => <Book key={book.id} book={book} why={why} />)}
              </ul>
            )}
      </section>

      <section className="card mt-14 flex flex-col items-start gap-5 p-6 sm:mt-20 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="text-xl font-bold">{t('Vous connaissez un autre exemple\u00A0?', 'Do you know another example?')}</h2>
          <p className="mt-1 text-muted">{t('Un lieu, une époque, une source : écrivez-nous, nous le vérifierons et nous l\'ajouterons.', 'A place, a period, a source: write to us, we will check it and add it.')}</p>
        </div>
        <Button to="/contact" iconRight="arrow-right">{t('Le proposer', 'Suggest it')}</Button>
      </section>
    </div>
    </>
  );
}

/**
 * One line per case, on one linear scale. The name sits where the bar leaves room: in it, after it or before it, so that
 * everything fits on a phone. Orange: still going on.
 */
const START = 900, TICKS = [1000, 1200, 1400, 1600, 1800, 2000];
const at = (year) => ((year - START) / (NOW - START)) * 100;

function Timeline({ cases }) {
  const { t } = useLang();
  const rows = useMemo(() => [...cases].sort((a, b) => a.from - b.from || (a.to || NOW) - (b.to || NOW)), [cases]);
  return (
    <div className="card mt-6 px-3 pb-3 pt-4 sm:px-6 sm:pb-5">
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-sm bg-link" />{t('Terminé', 'Over')}</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-sm bg-accent" />{t("Encore vivant aujourd'hui", 'Still alive today')}</span>
      </p>
      <div className="relative mt-4 pb-6">
        {TICKS.map((y) => (
          <span key={y} aria-hidden="true" className="absolute inset-y-0 border-l border-line" style={{ left: `${at(y)}%` }}>
            <span className="absolute bottom-0 left-0 -translate-x-1/2 bg-surface px-1 text-xs tabular-nums text-muted">{y}</span>
          </span>
        ))}
        <ol className="relative">
          {rows.map((c) => {
            const left = at(c.from), right = at(c.to || NOW), after = right < 50, inside = right - left > 60;
            const name = <span className="truncate text-[13px] font-medium leading-6 group-hover:underline sm:text-sm sm:leading-6">{t(...c.title)}</span>;
            return (
              <li key={c.id}>
                <a href={`#${c.id}`} title={`${t(...c.title)} · ${t(...c.dates)}`} className="group relative block h-7 rounded hover:bg-sunken/70">
                  <span aria-hidden="true" className={`absolute top-1/2 h-2.5 -translate-y-1/2 rounded-sm ${c.to ? 'bg-link' : 'bg-accent'}`}
                    style={{ left: `${left}%`, width: `max(6px, ${right - left}%)`, ...(right > 99 && right - left < 2 ? { left: 'auto', right: 0 } : {}), ...(c.before ? { maskImage: 'linear-gradient(to right, transparent, #000 12%)' } : {}) }} />
                  <span className="absolute inset-y-0 flex items-center" style={inside ? { left: '3%', right: 0 } : after ? { left: `calc(${right}% + 8px)`, right: 0 } : { left: 0, right: `calc(${100 - left}% + 8px)`, justifyContent: 'flex-end' }}>
                    <span className="flex min-w-0 max-w-full bg-surface px-1 group-hover:bg-transparent">{name}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Case({ c, open, onToggle, talk, book, loading }) {
  const { en, t } = useLang();
  const panel = `${c.id}-detail`;
  return (
    <article id={c.id} aria-labelledby={`${c.id}-title`} className="grid gap-x-8 gap-y-4 py-8 first:pt-0 last:pb-0 sm:grid-cols-[1fr_11rem] sm:grid-rows-[auto_1fr] xl:grid-cols-[1fr_21.5rem]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <span className={`h-2.5 w-2.5 rounded-sm ${c.to ? 'bg-link' : 'bg-accent'}`} aria-hidden="true" />
          <span>{t(...c.where)}</span><span aria-hidden="true">·</span><span className="tabular-nums">{t(...c.dates)}</span>
        </p>
        <h3 id={`${c.id}-title`} className="mt-1.5 text-xl font-bold sm:text-2xl">{nbsp(t(...c.title))}</h3>
        <p className="mt-3 leading-relaxed">{nbsp(t(...c.what))}</p>
        {c.picks && (
          <ul className="mt-5 grid max-w-[34rem] grid-cols-3 gap-3 sm:gap-5">
            {c.picks.map((p) => (
              <li key={p.name} className="min-w-0">
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="group block">
                  <img src={p.cover} width="360" height="360" alt="" loading="lazy" decoding="async" className="w-full rounded-lg shadow-md ring-1 ring-line transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none" />
                  <span className="mt-2.5 block font-semibold leading-snug group-hover:text-link">{p.name}</span>
                  {p.news && <span className="mt-0.5 block text-sm font-semibold leading-snug">{nbsp(t(...p.news))}</span>}
                  <span className="mt-0.5 block text-sm leading-snug text-muted">{nbsp(t(...p.note))}</span>
                  <span className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-link">{t('Écouter', 'Listen')} <Icon name="external" size={14} /></span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid content-start gap-5 sm:row-span-2 xl:grid-cols-[11rem_9rem] xl:gap-6">
        <p className="self-start border-l-2 border-line-strong pl-4">
          <span className="block font-display text-2xl font-bold leading-tight">{nbsp(c.fact[en ? 2 : 0])}</span>
          <span className="mt-1 block text-sm text-muted">{nbsp(c.fact[en ? 3 : 1])}</span>
        </p>
        {loading ? <Skeleton className="h-24 w-16 sm:h-36 sm:w-24" /> : book && <Cover book={book} />}
      </div>
      <div className="min-w-0 sm:col-start-1">
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className="inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:underline">
          {open ? t('Replier', 'Close') : c.model ? t('Comment, modèle et sources', 'How, model and sources') : t('Comment, limites et sources', 'How, limits and sources')}
          <Icon name="chevron-down" size={16} className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div id={panel} className="mt-4 space-y-5 leading-relaxed">
            <Part title={t('Comment', 'How')}>{nbsp(t(...c.how))}</Part>
            {c.model && <Part title={t('Le modèle', 'The model')}>{nbsp(t(...c.model))}</Part>}
            {c.limits && <Part title={t('Limites', 'Limits')}>{nbsp(t(...c.limits))}</Part>}
            <div className="text-sm">
              <h4 className="font-semibold">{t('Sources', 'Sources')}</h4>
              <ul className="mt-1 space-y-1 text-muted">
                {c.sources.map((s) => s.map((x) => (Array.isArray(x) ? t(...x) : x))).map(([label, url]) => (
                  <li key={label}>{url ? <a href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-link">{nbsp(label)}</a> : nbsp(label)}</li>
                ))}
              </ul>
            </div>
            {talk && <p className="text-sm font-semibold text-link"><a href={pageUrl(talk.url)} className="inline-flex items-center gap-1.5 hover:underline"><Icon name="nodes" size={16} />{t('En discuter', 'Discuss it')}{t(' : ', ': ')}{nbsp(talk.title)}</a></p>}
          </div>
        )}
      </div>
    </article>
  );
}

/** « Et chez soi ? »: the examples are the past and elsewhere, this is what a neighbourhood can start now. */
function Secession({ talk, book, loading }) {
  const { en, t } = useLang();
  const out = { target: '_blank', rel: 'noopener noreferrer' };
  return (
    <section id="secession" aria-labelledby="secession-title" className="mt-14 grid gap-8 sm:mt-20 lg:grid-cols-[17rem_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 id="secession-title" className="text-2xl font-bold sm:text-3xl">{t('Faire sécession, chez soi', 'Seceding, at home')}</h2>
        <p className="mt-3 text-muted">{nbsp(t("Et si l'exemple suivant était votre quartier ?", 'What if the next example were your neighbourhood?'))}</p>
        <div className="mt-6">{loading ? <Skeleton className="h-24 w-16 sm:h-36 sm:w-24" /> : book && <Cover book={book} />}</div>
      </div>
      <div className="min-w-0">
        <p className="max-w-[52rem] text-lg leading-relaxed">{nbsp(t("Stéphane Geyres habite un lotissement d'environ 280 maisons, en région parisienne. Des propriétaires, un règlement que chacun a accepté, une association pour gérer l'ensemble : l'essentiel d'une petite communauté libre est déjà là. Depuis juin 2025, ses Lettres de Libéralie racontent comment la mener, sans violence, jusqu'à la sécession.",
          'Stéphane Geyres lives on an estate of some 280 houses, near Paris. Owners, rules that everyone accepted, an association to run the whole: most of a small free community is already there. Since June 2025, his Lettres de Libéralie (in French) have told how to lead it, without violence, to secession.'))}</p>
        <div className="mt-8 grid gap-x-12 border-b border-line xl:grid-cols-2">
          <ol className="contents">
            {SECESSION.steps.map((s, i) => (
              <li key={s.url} className="grid grid-cols-[2rem_1fr] content-start gap-x-3 border-t border-line py-5">
                <span aria-hidden="true" className="font-display text-xl font-bold tabular-nums text-accent">{i + 1}</span>
                <div className="min-w-0">
                  <h3 className="text-xl font-semibold">{t(...s.title)}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{nbsp(t(...s.text))}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <a href={s.url} {...out} className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline">{t("Lire l'article : ", 'Read the article: ')}{s.article} <Icon name="external" size={14} /></a>
                    {s.paid && <span className="inline-flex items-center gap-1 text-muted"><Icon name="lock" size={14} />{t('pour les abonnés payants', 'for paying subscribers')}</span>}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t border-line py-5 leading-relaxed">
            <h3 className="text-xl font-semibold">{t('Limites', 'Limits')}</h3>
            <p className="mt-1 text-muted">{nbsp(t("Le projet débute. En France, aucune loi ne permet à un quartier de se séparer de l'État : ", 'The project is just starting. In France, no law lets a neighbourhood part from the state: '))}<a href={SECESSION.law} {...out} className="underline decoration-line-strong underline-offset-2 hover:text-link">{t('la Constitution', 'the Constitution')}</a>{nbsp(t(" déclare la République « indivisible ». D'où cette méthode : gagner d'abord en autonomie, et être nombreux à le faire.", ' declares the Republic "indivisible". Hence this method: first gain autonomy, and be many to do so.'))}</p>
          </div>
        </div>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-link">
          {talk && <a href={pageUrl(talk.url)} className="inline-flex items-center gap-1.5 hover:underline"><Icon name="nodes" size={16} />{t('En discuter : ', 'Discuss it: ')}{nbsp(talk.title)}</a>}
          <a href={SECESSION.poem} {...out} className="inline-flex items-center gap-1.5 hover:underline"><Icon name="quote" size={16} />{t('En poésie : « La Sécession danse », de Virginie', 'As a poem: "La Sécession danse", by Virginie')}{en ? ' (in French)' : ''}</a>
        </p>
      </div>
    </section>
  );
}

/** The book to read on the subject: its cover, with the title beside it on a phone and under it otherwise. */
function Cover({ book }) {
  const { en, t } = useLang();
  const Tag = book.url ? 'a' : 'div';
  return (
    <Tag {...(book.url ? { href: book.url, target: '_blank', rel: 'noopener noreferrer' } : {})} className="group flex items-start gap-4 sm:flex-col sm:gap-2.5">
      <span className="block w-16 shrink-0 sm:w-24">
        {book.cover
          ? <img src={assetUrl(book.cover)} alt="" loading="lazy" decoding="async" className="w-full rounded shadow-md ring-1 ring-line" />
          : <span className="block aspect-[2/3] w-full overflow-hidden text-[0.5rem] [&_*]:!text-[0.5rem] [&>span]:!p-1.5"><CoverText book={book} /></span>}
      </span>
      <span className="min-w-0 text-sm leading-snug">
        <span className="block text-muted">{t('À lire', 'To read')}{!en && book.lang === 'en' ? ' (en anglais)' : ''}</span>
        <span className="mt-0.5 block font-semibold group-hover:text-link">{nbsp(book.title)}</span>
        <span className="mt-0.5 block text-muted">{book.author}</span>
      </span>
    </Tag>
  );
}

function Part({ title, children }) {
  return <div><h4 className="font-semibold">{title}</h4><p className="mt-1 text-muted">{children}</p></div>;
}
