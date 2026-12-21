import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { fmtShort, searchKey } from '../../lib/format.js';
import { Button, Confirm, Empty, LoadError, Skeleton, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

export default function WikiAdmin() {
  useTitle('Wiki');
  return <AdminOnly><WikiPages /></AdminOnly>;
}

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

function WikiPages() {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api('/wiki').then((d) => d.pages), []);
  const [query, setQuery] = useState('');
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const shown = useMemo(() => {
    const q = searchKey(query);
    return (data || []).filter((p) => !q || searchKey(`${p.keyword} ${p.title}`).includes(q));
  }, [data, query]);

  return (
    <div>
      <SectionHeader title="Wiki" actions={<>
        <Button to="/wiki" variant="secondary" icon="eye">Voir le wiki</Button>
        <Button to="/gestion/wiki/nouveau" icon="plus">Nouvelle page</Button>
      </>}>
        Chaque page a un mot-clé dans le sommaire, un texte, des images et des poignées vers d'autres pages. Les brouillons ne sont visibles que des administrateurs.
      </SectionHeader>
      {data?.length > 0 && (
        <label className="relative mb-5 block max-w-sm">
          <span className="sr-only">Rechercher une page</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="wiki-admin-search" className="input pl-10" placeholder="Titre ou mot-clé" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-64" />}
      {data?.length === 0 && <Empty icon="nodes" title="Aucune page" action={<Button to="/gestion/wiki/nouveau" icon="plus">Créer la première</Button>} />}
      {data?.length > 0 && shown.length === 0 && <Empty icon="search" title="Aucune page trouvée" />}
      {shown.length > 0 && (
        <ul className="card divide-y divide-line">
          {shown.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <Link to={`/gestion/wiki/${p.id}`} className="font-semibold hover:text-link">{p.keyword}</Link>
                {p.keyword !== p.title && <span className="text-muted"> · {p.title}</span>}
                <p className="mt-0.5 text-sm text-muted">
                  {plural(p.images, 'image', 'images')} · {plural(p.handles, 'poignée', 'poignées')} · {plural(p.incoming, 'page y mène', 'pages y mènent')} · modifiée le {fmtShort(p.updated_at)}
                </p>
              </div>
              <span className={`pill ${p.published ? 'pill-green' : 'pill-yellow'}`}>{p.published ? 'Publiée' : 'Brouillon'}</span>
              <div className="flex gap-1">
                <Button to={`/wiki/${p.slug}`} variant="ghost" size="sm" icon="eye" aria-label={`Voir « ${p.keyword} »`} title="Voir" />
                <Button to={`/gestion/wiki/${p.id}`} variant="ghost" size="sm" icon="edit" aria-label={`Modifier « ${p.keyword} »`} title="Modifier" />
                <Button variant="ghost" size="sm" icon="trash" aria-label={`Supprimer « ${p.keyword} »`} title="Supprimer" onClick={() => setDel(p)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!del} onClose={() => setDel(null)} busy={busy} tone="danger" confirmLabel="Supprimer" title="Supprimer la page"
        onConfirm={async () => {
          setBusy(true);
          try { await api(`/admin/wiki/${del.id}`, { method: 'DELETE' }); toast('Page supprimée'); setDel(null); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
        }}>
        <p>« {del?.title} » sera supprimée définitivement, avec ses poignées.</p>
        {del?.incoming > 0 && <p className="mt-2">{del.incoming > 1 ? `Les ${del.incoming} poignées` : 'La poignée'} d'autres pages qui y {del.incoming > 1 ? 'mènent seront retirées' : 'mène sera retirée'} aussi.</p>}
      </Confirm>
    </div>
  );
}
