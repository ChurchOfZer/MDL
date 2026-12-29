import { api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { hostOf } from '../lib/format.js';
import { useLang } from '../lib/lang.jsx';
import { SECTIONS } from '../lib/resources.js';
import { Button, Empty, LoadError, PageHeader, Skeleton } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

/** The pages « Liens » and « Boutique ». */
export default function Links({ section = 'liens' }) {
  const { en, t } = useLang();
  const { icon, manage, ...texts } = SECTIONS[section];
  const [title, eyebrow, intro, empty] = [texts.title, texts.eyebrow, texts.intro, texts.empty].map((x) => t(...x));
  useTitle(title);
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api(`/resources?section=${section}`).then((d) => d.resources), [section]);

  return (
    <div className="page max-w-4xl">
      <PageHeader eyebrow={eyebrow} title={title} actions={user?.is_admin && <Button to={`/gestion/${section}`} variant="secondary" icon="edit">{manage}</Button>}>
        {intro}
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && <div className="space-y-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>}
      {data?.length === 0 && <Empty icon={icon} title={empty} />}
      {data?.length > 0 && (
        <ul className="space-y-3">
          {data.map((r) => (
            <li key={r.id}>
              {/* The preview sits above the text on a phone, on its left elsewhere. */}
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="card group flex flex-col gap-4 p-3 transition-colors hover:border-line-strong sm:flex-row sm:items-center sm:gap-6">
                <LinkPreview image={r.image} icon={icon} />
                <span className="flex min-w-0 flex-1 items-start gap-4 px-2 pb-2 sm:py-2 sm:pl-0">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold group-hover:text-link">{(en && r.title_en) || r.title}</span>
                      <span className="text-sm text-muted">{hostOf(r.url)}</span>
                    </span>
                    {r.description && <span className="mt-1 block text-sm leading-relaxed text-muted">{(en && r.description_en) || r.description}</span>}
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
function LinkPreview({ image, icon }) {
  return (
    <span className="flex aspect-[40/21] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft text-link sm:w-60">
      {image
        ? <img src={assetUrl(image)} alt="" width="960" height="504" loading="lazy" className="h-full w-full object-cover" />
        : <Icon name={icon} size={28} />}
    </span>
  );
}
