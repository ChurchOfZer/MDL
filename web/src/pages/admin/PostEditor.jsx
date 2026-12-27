import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, assetUrl } from '../../lib/api.js';
import { useTitle } from '../../lib/hooks.js';
import { Button, Field, Notice, Spinner, Switch, useToast } from '../../components/ui.jsx';
import { MarkdownEditor, uploadImage } from '../../components/MarkdownEditor.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly } from './AdminLayout.jsx';

export default function PostEditor() {
  return <AdminOnly><Editor /></AdminOnly>;
}

function Editor() {
  const { id } = useParams();
  const isNew = !id;
  useTitle(isNew ? 'Nouvel article' : 'Modifier l\'article');
  const navigate = useNavigate();
  const toast = useToast();
  const [post, setPost] = useState(isNew ? { title: '', body: '', cover_url: '', published: true } : null);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const coverInput = useRef(null);

  useEffect(() => {
    if (isNew) return;
    api(`/posts/${id}`).then((d) => setPost({ ...d.post, cover_url: d.post.cover_url || '' })).catch((e) => setLoadError(e.message));
  }, [id, isNew]);

  const addCover = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setPost((p) => ({ ...p, cover_url: url }));
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const body = { title: post.title, body: post.body, cover_url: post.cover_url || null, published: post.published };
      const res = await api(isNew ? '/admin/posts' : `/admin/posts/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      setErrors({});
      toast(post.published ? 'Article publié' : 'Brouillon enregistré');
      if (isNew) navigate(`/gestion/articles/${res.post.id}`, { replace: true });
    } catch (e) {
      setErrors(e.fields || {});
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <Notice tone="error">{loadError}</Notice>;
  if (!post) return <div className="flex justify-center py-16 text-muted"><Spinner /></div>;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button to="/gestion/articles" variant="ghost" icon="arrow-left">Articles</Button>
        <div className="flex flex-wrap items-center gap-4">
          <Switch id="published" checked={post.published} onChange={(v) => setPost((p) => ({ ...p, published: v }))} label="Publié" />
          {!isNew && post.published && <Button to={`/blog/${post.slug}`} variant="secondary" icon="eye">Voir</Button>}
          <Button onClick={save} busy={busy}>{isNew ? 'Créer' : 'Enregistrer'}</Button>
        </div>
      </div>
      {message && <Notice tone="error" className="mb-5">{message}</Notice>}
      <div className="space-y-5">
        <Field error={errors.title} htmlFor="post-title">
          <input id="post-title" className="input !h-14 font-display !text-2xl font-bold" placeholder="Titre de l'article" value={post.title} onChange={(e) => setPost({ ...post, title: e.target.value })} aria-label="Titre" />
        </Field>

        <div className="card flex flex-wrap items-center gap-4 p-4">
          {post.cover_url
            ? <img src={assetUrl(post.cover_url)} alt="Image de couverture" className="h-20 w-32 rounded-lg object-cover" />
            : <span className="flex h-20 w-32 items-center justify-center rounded-lg bg-sunken text-muted"><Icon name="image" size={24} /></span>}
          <div className="flex-1">
            <p className="text-sm font-semibold">Image de couverture</p>
            <p className="text-sm text-muted">Facultative. Affichée en tête de l'article, dans la liste du blog et sur les réseaux sociaux quand on partage l'article.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon="upload" busy={uploading} onClick={() => coverInput.current.click()}>{post.cover_url ? 'Changer' : 'Choisir'}</Button>
            {post.cover_url && <Button variant="ghost" size="sm" icon="x" onClick={() => setPost({ ...post, cover_url: '' })} aria-label="Retirer l'image" />}
          </div>
          <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(e) => { addCover(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        <MarkdownEditor id="post-body" label="Contenu de l'article" value={post.body} error={errors.body}
          onChange={(body) => setPost((p) => ({ ...p, body }))}
          placeholder={'Écrivez en Markdown.\n\n## Un intertitre\n\nUn paragraphe avec du **gras** et un [lien](https://exemple.org).\n\n> Une citation\n\nGlissez ou collez une image pour l\'insérer.'} />
      </div>
    </div>
  );
}
