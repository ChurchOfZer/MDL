import { Link, useParams } from 'react-router';
import { api, assetUrl } from '../lib/api.js';
import { noBreak } from '../lib/typo.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { fmtDate } from '../lib/format.js';
import { useLang } from '../lib/lang.jsx';
import { Button, Empty, LoadError, PageHeader, Skeleton } from '../components/ui.jsx';
import { Markdown } from '../components/Markdown.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';
import NotFound from './NotFound.jsx';

export function BlogList() {
  useTitle('Blog');
  const { en, t, to } = useLang();
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api(`/posts${en ? '?lang=en' : ''}`).then((d) => d.posts), [en]);
  const [first, ...rest] = data || [];

  return (
    <div className="page">
      <PageHeader eyebrow={t('Articles', 'Articles')} title="Blog" actions={user?.is_admin && <Button to="/gestion/articles/nouveau" icon="plus">Nouvel article</Button>}>
        {t('Analyses, lectures et nouvelles du mouvement.', 'Analysis, readings and news of the movement.')}
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && <div className="grid gap-5 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}
      {data && data.length === 0 && <Empty icon="book" title={t('Aucun article pour l\'instant', 'No article yet')}>{t('Les premiers articles arrivent bientôt.', 'The first articles are coming soon.')}</Empty>}
      {first && (
        <div className="space-y-5">
          <Link to={to(`/blog/${first.slug}`)} className="card group grid overflow-hidden transition-shadow hover:shadow-lg md:grid-cols-2">
            {first.cover_url
              ? <img src={assetUrl(first.cover_url)} alt="" className="aspect-[16/10] h-full w-full object-cover" />
              : <div className="hidden bg-brand md:flex md:items-center md:justify-center"><div className="flame-rule w-2/3" /></div>}
            <div className="flex flex-col p-6 sm:p-8">
              <PostMeta post={first} />
              <h2 className="mt-3 text-2xl font-bold group-hover:text-link sm:text-3xl">{noBreak(first.title)}</h2>
              <p className="mt-3 text-muted">{noBreak(first.excerpt)}</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-6 font-semibold text-link">{t('Lire l\'article', 'Read the article')} <Icon name="arrow-right" size={16} /></span>
            </div>
          </Link>
          {rest.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((p) => (
                <Link key={p.id} to={to(`/blog/${p.slug}`)} className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
                  {p.cover_url && <img src={assetUrl(p.cover_url)} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />}
                  <div className="flex flex-1 flex-col p-5">
                    <PostMeta post={p} />
                    <h3 className="mt-2 text-lg font-semibold group-hover:text-link">{noBreak(p.title)}</h3>
                    <p className="mt-2 line-clamp-3 text-sm text-muted">{noBreak(p.excerpt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PostMeta({ post }) {
  const { lang } = useLang();
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
      {!post.published && <span className="pill pill-yellow">Brouillon</span>}
      <span>{fmtDate(post.created_at, lang)}</span>
      {post.author && <><span aria-hidden="true">·</span><span>{post.author}</span></>}
    </p>
  );
}

export function PostPage() {
  const { slug } = useParams();
  const { en, t, to } = useLang();
  const { user } = useSession();
  const { data: post, error, loading, reload } = useLoad(() => api(`/posts/${encodeURIComponent(slug)}${en ? '?lang=en' : ''}`).then((d) => d.post), [slug, en]);
  useTitle(post?.title || 'Blog');

  if (error?.status === 404) {
    return (
      <NotFound title={t('Article introuvable', 'No English version')}>
        {en ? <>This article has not been translated, or is no longer online. <Link to={`/blog/${slug}`} className="link">See it in French</Link></> : 'Cet article n\'existe pas ou n\'est plus publié.'}
      </NotFound>
    );
  }
  return (
    <article className="page max-w-3xl pb-8 pt-8 sm:pt-12">
      <div className="flex items-center justify-between gap-3">
        <Link to={to('/blog')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><Icon name="arrow-left" size={16} />Blog</Link>
        {user?.is_admin && post && <Button to={`/gestion/articles/${post.id}`} variant="secondary" size="sm" icon="edit">Modifier</Button>}
      </div>
      {error && <div className="mt-8"><LoadError error={error} onRetry={reload} /></div>}
      {loading && <div className="mt-10 space-y-4"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-64" /></div>}
      {post && (
        <>
          <header className="mt-8">
            <PostMeta post={post} />
            <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">{noBreak(post.title)}</h1>
          </header>
          {post.cover_url && <img src={assetUrl(post.cover_url)} alt="" className="mt-8 w-full rounded-2xl" />}
          <Markdown source={post.body} className="mt-10" />
          {post.published && <Share path={to(`/blog/${post.slug}`).slice(1)} title={post.title} className="mt-12 border-t border-line pt-6 text-muted" />}
        </>
      )}
    </article>
  );
}
