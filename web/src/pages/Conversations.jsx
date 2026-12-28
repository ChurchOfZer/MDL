import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { fmtShort, matcher, plural } from '../lib/format.js';
import { Button, Empty, LoadError, PageHeader, Skeleton, Tabs } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import { AskAI, ASK_ID } from '../components/AskAI.jsx';

const nbsp = (s) => s.replace(/ ([?!:;=»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
// The page of a conversation is written by the API, not by this app: plain links, not router links.
const pageUrl = (url) => (url.startsWith('/conversations/') ? import.meta.env.BASE_URL + url.slice(1) : url);

const SORTS = [{ value: 'date', label: 'Plus récentes' }, { value: 'title', label: 'Titre' }];
const byTitle = (a, b) => a.title.localeCompare(b.title, 'fr');
const byDate = (a, b) => b.published_at.localeCompare(a.published_at) || byTitle(a, b);
// Titles can hold soft hyphens (« Protection-nisme »), which nobody types.
const textOf = (c) => `${c.title} ${c.author} ${c.summary}`.replace(/\u00ad/g, '');

/** Every published conversation (Gestion › Conversations), with its presentation: see Flows::menu() in the API. */
export default function Conversations() {
  useTitle('Conversations');
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/flows').then((d) => d.flows), []);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('date');
  const shown = useMemo(() => {
    const matches = matcher(query);
    return (data || []).filter((c) => matches(textOf(c))).sort(sort === 'date' ? byDate : byTitle);
  }, [data, query, sort]);

  return (
    <div className="page">
      <PageHeader eyebrow="Conversations simulées" title="Conversations" actions={user?.is_admin && <Button to="/gestion/conversations" variant="secondary" icon="edit">Gérer les conversations</Button>}>
        Une affirmation qui dérange, un aimable bot, et vos objections. À chaque réponse, la discussion prend un autre chemin. Rien de ce que vous répondez n’est envoyé.
        {!error && data?.length !== 0 && (
          <p className="mt-3"><a href={`#${ASK_ID}`} className="link inline-flex items-center gap-1.5 font-semibold">Continuez la conversation avec votre IA <Icon name="arrow-down" size={16} /></a></p>
        )}
        <Share path="conversations" title="Les conversations du Mouvement des Libertariens" className="mt-3" />
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-64" /><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}
      {data?.length === 0 && <Empty icon="nodes" title="Aucune conversation pour l’instant" />}
      {data?.length > 0 && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <label className="relative block w-full max-w-sm">
              <span className="sr-only">Rechercher une conversation</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="conversations-search" type="search" className="input pl-10" placeholder="Titre ou description" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted" aria-hidden="true">Trier{'\u00A0'}:</span>
              <Tabs label="Trier les conversations" value={sort} onChange={setSort} tabs={SORTS} />
            </div>
          </div>
          <p role="status" className="sr-only">{query.trim() && plural(shown.length, 'conversation trouvée', 'conversations trouvées')}</p>
          {shown.length === 0 && <Empty icon="search" title="Aucune conversation trouvée" action={<Button variant="secondary" onClick={() => setQuery('')}>Effacer la recherche</Button>} />}
          {shown.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((c) => <li key={c.slug} className="flex"><Tile conversation={c} /></li>)}
            </ul>
          )}
        </>
      )}
      {data?.length > 0 && <AskAI className="mt-10" />}
    </div>
  );
}

function Tile({ conversation: { title, url, author, summary, duration, published_at } }) {
  return (
    <a href={pageUrl(url)} className="card group flex w-full flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <span className="flame-rule block" aria-hidden="true" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h2 className="text-2xl font-bold group-hover:text-link">{nbsp(title)}</h2>
        <p className="mt-2 text-sm text-muted">{author && `${author} · `}<time dateTime={published_at} className="whitespace-nowrap">{fmtShort(published_at)}</time></p>
        {summary && <p className="mt-4 leading-relaxed">{nbsp(summary)}</p>}
        <span className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-6 text-sm">
          <span className="inline-flex items-center gap-1 font-semibold text-link">Commencer <Icon name="arrow-right" size={16} /></span>
          {duration && <span className="inline-flex items-center gap-1.5 text-muted"><Icon name="clock" size={15} />{duration}</span>}
        </span>
      </div>
    </a>
  );
}
