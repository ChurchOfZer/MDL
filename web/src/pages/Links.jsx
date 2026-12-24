import { api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { hostOf } from '../lib/format.js';
import { Button, Empty, LoadError, PageHeader, Skeleton } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

export default function Links() {
  useTitle('Liens');
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/resources').then((d) => d.resources), []);

  return (
    <div className="page max-w-4xl">
      <PageHeader eyebrow="Ressources" title="Liens" actions={user?.is_admin && <Button to="/gestion/liens" variant="secondary" icon="edit">Gérer les liens</Button>}>
        Une sélection de sites pour approfondir le droit naturel et l'économie autrichienne.
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && <div className="space-y-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>}
      {data?.length === 0 && <Empty icon="link" title="Aucun lien pour l'instant" />}
      {data?.length > 0 && (
        <ul className="space-y-3">
          {data.map((r) => (
            <li key={r.id}>
              {/* The preview sits above the text on a phone, on its left elsewhere. */}
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="card group flex flex-col gap-4 p-3 transition-colors hover:border-line-strong sm:flex-row sm:items-center sm:gap-6">
                <LinkPreview image={r.image} />
                <span className="flex min-w-0 flex-1 items-start gap-4 px-2 pb-2 sm:py-2 sm:pl-0">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold group-hover:text-link">{r.title}</span>
                      <span className="text-sm text-muted">{hostOf(r.url)}</span>
                    </span>
                    {r.description && <span className="mt-1 block text-sm leading-relaxed text-muted">{r.description}</span>}
                  </span>
                  <Icon name="external" className="mt-1 shrink-0 text-muted group-hover:text-link" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Image of the linked site (a 960 × 504 tile made by the server), or an icon in the same place when there is none. */
function LinkPreview({ image }) {
  return (
    <span className="flex aspect-[40/21] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft text-link sm:w-60">
      {image
        ? <img src={assetUrl(image)} alt="" width="960" height="504" loading="lazy" className="h-full w-full object-cover" />
        : <Icon name="link" size={28} />}
    </span>
  );
}
