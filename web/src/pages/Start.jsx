import { useEffect } from 'react';
import { api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useLang } from '../lib/lang.jsx';
import { useSession } from '../lib/session.jsx';
import { Button, LoadError, PageHeader, Skeleton } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import { ASK_ID } from '../components/AskAI.jsx';
import { nbsp, pageUrl } from './Conversations.jsx';
import { CoverText } from './Library.jsx';

/*
 * « Par où commencer ? »: three paths through what the site already has. Texts are [French, English].
 * talks: identifiers of conversations (the English one ends with -en). books: [number of the book, why], in the language of
 * the page. Titles, covers and summaries come from the site: a conversation taken offline or a deleted book just disappears.
 */
const QUIZ = { title: ['Quiz', 'Quiz'], href: ['/QuizLiberal/', '/QuizLiberal/en/'], icon: 'target' };
const PATHS = [
  {
    id: 'curieux', icon: 'search',
    title: ['Curieux', 'Curious'],
    pick: ['Je découvre ces idées.', 'I am discovering these ideas.'],
    lead: ["Vous avez entendu le mot « libertarien », en bien ou en mal, et vous voulez savoir ce qu'il y a derrière.", 'You have heard the word "libertarian", as praise or as an insult, and you want to know what is behind it.'],
    first: { title: ['Situez-vous', 'Find out where you stand'], links: [{ ...QUIZ, text: ["64 questions, moins de 10 minutes : de l'étatiste à l'anarcho-capitaliste, où êtes-vous ?", '64 questions, less than 10 minutes: from statist to anarcho-capitalist, where are you?'] }] },
    talks: ['magie-blanche-marche', 'liberte-egoisme'],
    books: [
      [[168, "La vitre cassée, et tout ce que l'on oublie de compter."], [167, "Quand la loi protège la propriété, et quand elle la pille."], [17, 'Pour ceux que le mot inquiète encore.']],
      [[106, 'Look beyond the first effect, and at everyone: one lesson, many examples.'], [166, 'When the law protects property, and when it plunders it.'], [112, 'The libertarian manifesto, applied to schools, streets and courts.']],
    ],
    last: { title: ['Continuez avec nous', 'Carry on with us'], text: ["Nul besoin de tout savoir pour adhérer : les questionnaires viennent après.", 'You do not need to know everything to join: the questionnaires come later. The form is in French.'], join: true },
  },
  {
    id: 'sceptique', icon: 'ban',
    title: ['Sceptique', 'Sceptical'],
    pick: ["Sans l'État, ça ne marcherait pas.", 'Without the state, it would not work.'],
    lead: ["« Sans l'État, ça ne marcherait pas » : c'est la réaction la plus répandue, et la plus naturelle, puisque nous avons tous grandi avec lui. Commencez par les faits, puis découvrez nos principes, à votre rythme.", '"Without the state, it would not work": it is the most common reaction, and the most natural one, since we all grew up with the state. Start with the facts, then discover our principles, at your own pace.'],
    first: {
      title: ['Regardez les faits', 'Look at the facts'],
      links: [
        { title: ['Naufrages', 'Shipwrecks'], href: ['/Naufrages/', '/Naufrages/en/'], text: ['Dette, impôts, normes, inflation : 197 pays, année par année, depuis 1974.', 'Debt, taxes, regulations, inflation: 197 countries, year by year, since 1974.'] },
        { title: ['Guerres', 'Wars'], href: ['/Guerre/', '/Guerre/en/'], text: ["Morts, villes détruites, dépenses, et croissance de l'État, depuis 1945.", 'Deaths, destroyed cities, spending, and the growth of the state, since 1945.'] },
        { title: ['Civilisation', 'Civilization'], href: ['/civilisation', '/en/civilisation'], text: ["Des lois, des écoles, des routes, des secours sans l'État : 26 exemples, avec leurs limites.", 'Laws, schools, roads and rescue without the state: 26 examples, with their limits.'] },
      ],
    },
    talks: ['regalien-monopole', 'contrat-social-esclavage'],
    books: [
      [[158, 'Un économiste, un conservateur et un socialiste débattent, un soir après l\'autre.'], [3, "Ce que l'État est, ce qu'il n'est pas, et comment il se maintient."], [11, 'Protéger les personnes et les biens, sans monopole.']],
      [[51, 'The usual objections, answered one by one.'], [2, 'What the state is, what it is not, and how it preserves itself.'], [19, 'Does anyone have a right to command, and must anyone obey?']],
    ],
    last: { title: ['Il vous reste une objection ?', 'One objection left?'], text: ['Posez-la à votre IA : elle vous répondra à partir de nos arguments.', 'Put it to your AI: it will answer from our arguments.'], ask: true },
  },
  {
    id: 'convaincu', icon: 'shield',
    title: ['Déjà convaincu', 'Already convinced'],
    pick: ['Je veux approfondir et agir.', 'I want to go deeper and to act.'],
    lead: ["La liberté vous paraît une évidence. Reste à savoir la défendre jusqu'au bout, et avec d'autres.", 'Liberty seems obvious to you. What remains is to defend it all the way, and with others.'],
    first: { title: ['Vérifiez votre cohérence', 'Check your consistency'], links: [{ ...QUIZ, text: ['64 questions, moins de 10 minutes. Le sommet de la pyramide est moins fréquenté que vous ne le pensez.', '64 questions, less than 10 minutes. The top of the pyramid is less crowded than you think.'] }] },
    talks: ['argumentation-civilisation', 'droite-socialiste'],
    books: [
      [[120, 'Le tour de la doctrine et de ses auteurs.'], [9, 'Monarchie, démocratie, ordre naturel : la comparaison qui fâche.'], [13, 'La stratégie, du bas vers le haut.']],
      [[52, 'How a society without a state could work.'], [8, 'Monarchy, democracy, natural order: the comparison that offends.'], [7, 'Property, defended by economics and by ethics.']],
    ],
    last: { title: ['Rejoignez le mouvement', 'Join the movement'], text: ['La candidature prend deux minutes. Les questionnaires font ensuite de vous un membre certifié.', 'Applying takes two minutes. The questionnaires then make you a certified member. Both are in French.'], join: true },
  },
];

export default function Start() {
  const { en, t, to } = useLang();
  useTitle(t('Par où commencer\u00A0?', 'Where to start'));
  const flows = useLoad(() => api(`/flows${en ? '?lang=en' : ''}`).then((d) => d.flows), [en]);
  const books = useLoad(() => api('/books').then((d) => d.books), []);
  const ready = !flows.loading && !books.loading;

  // The paths change height once loaded: the browser cannot go to the address's one (/commencer#sceptique) by itself.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (ready && PATHS.some((p) => p.id === id)) document.getElementById(id)?.scrollIntoView();
  }, [ready]);

  return (
    <div className="page">
      <PageHeader eyebrow={t('Trois parcours', 'Three paths')} title={t('Par où commencer\u00A0?', 'Where to start')}>
        {t("Le site est vaste. Dites-nous d'où vous partez, nous vous proposons un chemin en quatre étapes.", 'The site is large. Tell us where you are starting from, and we suggest a path in four steps.')}
        <Share path={to('/commencer').slice(1)} title={t('Par où commencer avec les idées libertariennes\u00A0?', 'Where to start with libertarian ideas')} className="mt-3" />
      </PageHeader>

      <nav aria-label={t('Choisir un parcours', 'Choose a path')}>
        <ul className="grid gap-4 sm:grid-cols-3">
          {PATHS.map((p) => (
            <li key={p.id} className="flex">
              <a href={`#${p.id}`} className="card group flex w-full items-center gap-4 p-5 transition-shadow hover:shadow-lg sm:flex-col sm:items-start">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sunken text-link"><Icon name={p.icon} size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-bold group-hover:text-link">{t(...p.title)}</span>
                  <span className="mt-1 block text-muted">{nbsp(t(...p.pick))}</span>
                </span>
                <Icon name="arrow-down" className="shrink-0 text-link" />
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {PATHS.map((p) => <Path key={p.id} path={p} flows={flows} books={books} />)}
    </div>
  );
}

function Path({ path, flows, books }) {
  const { en, t, to } = useLang();
  const { user } = useSession();
  const { id, title, lead, first, last } = path;
  const talks = path.talks.map((slug) => flows.data?.find((f) => f.slug === (en ? `${slug}-en` : slug))).filter(Boolean);
  const shelf = path.books[en ? 1 : 0].map(([number, why]) => ({ book: books.data?.find((b) => b.id === number), why })).filter((x) => x.book);
  const steps = [
    {
      title: t(...first.title),
      body: (
        <ul className={`grid gap-4 ${first.links.length > 1 ? 'sm:grid-cols-2 [&>li:nth-child(3)]:sm:col-span-2' : ''}`}>
          {first.links.map((l) => <li key={l.href[0]} className="flex"><Tile href={t(...l.href)} title={t(...l.title)} text={t(...l.text)} /></li>)}
        </ul>
      ),
    },
    (flows.loading || flows.error || talks.length > 0) && {
      title: t('Mettez vos objections à l\'épreuve', 'Put your objections to the test'),
      body: flows.error ? <LoadError error={flows.error} onRetry={flows.reload} />
        : flows.loading ? <div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
          : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {talks.map((c) => <li key={c.slug} className="flex"><Tile href={pageUrl(c.url)} title={c.title} text={c.summary} note={c.duration} /></li>)}
            </ul>
          ),
    },
    (books.loading || books.error || shelf.length > 0) && {
      title: t('Lisez, dans cet ordre', 'Read, in this order'),
      body: books.error ? <LoadError error={books.error} onRetry={books.reload} />
        : books.loading ? <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
          : <ol className="divide-y divide-line">{shelf.map(({ book, why }) => <Book key={book.id} book={book} why={why} />)}</ol>,
    },
    {
      title: nbsp(t(...last.title)),
      body: (
        <>
          <p className="max-w-xl text-muted">{nbsp(t(...last.text))}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {last.ask && <Button to={`${to('/conversations')}#${ASK_ID}`} iconRight="arrow-right">{t('Poser ma question', 'Ask my question')}</Button>}
            {last.join && (user
              ? <Button to="/espace" iconRight="arrow-right">{t('Mon espace', 'My space')}</Button>
              : <Button to="/adherer" iconRight="arrow-right">{t('Adhérer au mouvement', 'Join the movement')}</Button>)}
          </div>
        </>
      ),
    },
  ].filter(Boolean);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-14 grid gap-8 border-t border-line pt-10 sm:mt-20 sm:pt-14 lg:grid-cols-[17rem_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <p className="eyebrow">{t('Parcours', 'Path')}</p>
        <h2 id={`${id}-title`} className="mt-3 text-3xl font-bold sm:text-4xl">{t(...title)}</h2>
        <p className="mt-4 text-muted">{nbsp(t(...lead))}</p>
      </div>
      <ol className="min-w-0 space-y-10">
        {steps.map((s, i) => (
          <li key={s.title}>
            <h3 className="mb-4 flex items-center gap-3 text-xl font-semibold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-sm font-bold text-link tabular-nums">{i + 1}</span>
              {s.title}
            </h3>
            {s.body}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A page outside this app (Quiz, Naufrages, Guerres, a conversation): a plain link, not a router link. */
function Tile({ href, title, text, note }) {
  const { t } = useLang();
  return (
    <a href={href} className="card group flex w-full flex-col p-5 transition-shadow hover:shadow-lg">
      <span className="font-display text-xl font-bold group-hover:text-link">{nbsp(title)}</span>
      {text && <span className="mt-2 leading-relaxed text-muted">{nbsp(text)}</span>}
      <span className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-4 text-sm">
        <span className="inline-flex items-center gap-1 font-semibold text-link">{t('Ouvrir', 'Open')} <Icon name="arrow-right" size={16} /></span>
        {note && <span className="inline-flex items-center gap-1.5 text-muted"><Icon name="clock" size={15} />{note}</span>}
      </span>
    </a>
  );
}

export function Book({ book, why }) {
  const { t } = useLang();
  const content = (
    <>
      <span className="flex w-16 shrink-0 items-start sm:w-20">
        {book.cover
          ? <img src={assetUrl(book.cover)} alt="" loading="lazy" decoding="async" className="w-full rounded shadow-md ring-1 ring-line" />
          : <span className="block aspect-[2/3] w-full overflow-hidden text-[0.5rem] [&_*]:!text-[0.5rem] [&>span]:!p-1.5"><CoverText book={book} /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug group-hover:text-link">{book.title}</span>
        <span className="mt-0.5 block text-sm text-muted">{book.author}</span>
        <span className="mt-2 block leading-relaxed">{nbsp(why)}</span>
        {book.url && <span className="mt-2 flex items-center gap-1 text-sm font-semibold text-link">{t('Lire', 'Read')} <Icon name="external" size={14} /></span>}
      </span>
    </>
  );
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      {book.url
        ? <a href={book.url} target="_blank" rel="noopener noreferrer" className="group flex gap-5">{content}</a>
        : <div className="flex gap-5">{content}</div>}
    </li>
  );
}
