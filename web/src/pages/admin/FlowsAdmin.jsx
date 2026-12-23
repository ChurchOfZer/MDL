import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BASE, api } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { fmtDateTime, plural } from '../../lib/format.js';
import { check, makeId, newScript, plain } from '../../lib/flows.js';
import { Button, Confirm, Empty, Field, LoadError, Modal, Notice, Skeleton, Tabs, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

/** Where the browser keeps the unsaved changes of a conversation. */
export const draftKey = (slug) => `mdl.flow-draft.${slug}`;

export default function FlowsAdmin() {
  useTitle('Conversations');
  return <AdminOnly><Flows /></AdminOnly>;
}

/** The full address of a conversation's page, for links and for the editor's preview. */
export const pageUrl = (url) => new URL(url.startsWith('/conversations/') ? BASE + url.slice(1) : url, window.location.origin).href;

function Flows() {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api('/admin/flows').then((d) => d.flows), []);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/admin/flows/${del.slug}`, { method: 'DELETE' });
      try { localStorage.removeItem(draftKey(del.slug)); } catch { /* storage unavailable */ }
      toast('Conversation supprimée');
      setDel(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader title="Conversations" actions={<Button icon="plus" onClick={() => setAdding(true)}>Nouvelle conversation</Button>}>
        Les quiz en forme de conversation, comme « Taxer, c'est voler ? ». Chacun a sa page, qui affiche la version enregistrée. Les brouillons ne sont visibles que des administrateurs.
      </SectionHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-32" />}
      {data?.length === 0 && <Empty icon="nodes" title="Aucune conversation" action={<Button icon="plus" onClick={() => setAdding(true)}>Créer la première</Button>} />}
      {data?.length > 0 && (
        <ul className="card divide-y divide-line">
          {data.map((f) => (
            <li key={f.slug} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1 basis-full [overflow-wrap:anywhere] sm:basis-0">
                <Link to={`/gestion/conversations/${f.slug}`} className="font-semibold hover:text-link">{f.title}</Link>
                <p className="mt-0.5 text-sm text-muted">
                  {plural(f.steps, 'étape', 'étapes')} · page {f.url} · modifiée le {fmtDateTime(f.updated_at)}
                </p>
              </div>
              <span className={`pill max-sm:mr-auto ${f.published ? 'pill-green' : 'pill-yellow'}`}>{f.published ? 'Publiée' : 'Brouillon'}</span>
              <div className="flex gap-1">
                <a href={pageUrl(f.url)} target="_blank" rel="noopener" className="btn btn-ghost btn-sm btn-icon" title="Voir la page" aria-label={`Voir la page de « ${f.title} »`}>
                  <Icon name="eye" size={16} />
                </a>
                <Button to={`/gestion/conversations/${f.slug}`} variant="ghost" size="sm" icon="edit" title="Modifier" aria-label={`Modifier « ${f.title} »`} />
                {!f.published && <Button variant="ghost" size="sm" icon="trash" title="Supprimer" aria-label={`Supprimer « ${f.title} »`} onClick={() => setDel(f)} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddFlow taken={(data || []).map((f) => f.slug)} onClose={() => setAdding(false)} />}
      <Confirm open={!!del} onClose={() => setDel(null)} busy={busy} tone="danger" confirmLabel="Supprimer" title="Supprimer la conversation" onConfirm={remove}>
        <p>« {del?.title} » sera supprimée définitivement, avec toutes ses versions enregistrées.</p>
      </Confirm>
    </div>
  );
}

const SOURCES = [
  { value: 'new', label: 'Vide' },
  { value: 'file', label: 'Fichier JSON' },
  { value: 'page', label: 'Page existante' },
];
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * Creates a conversation: from scratch or from a JSON file, as a draft on the automatic page; or for a page that
 * already has its own folder on the server, from the conversation.json it ships with (then it is online at once).
 */
function AddFlow({ taken, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [source, setSource] = useState('new');
  const [title, setTitle] = useState('');
  const [typedSlug, setTypedSlug] = useState(null); // null: follows the title
  const [url, setUrl] = useState('/');
  const [file, setFile] = useState(null);
  const [script, setScript] = useState(null); // the script read from the file
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const name = source === 'file' ? plain(script?.meta?.title) : source === 'new' ? title.trim() : '';
  const slug = typedSlug ?? (name ? makeId(name, new Set(taken), 'conversation') : '');
  const slugError = !slug ? '' : !SLUG.test(slug) ? 'Lettres minuscules, chiffres et tirets seulement.' : taken.includes(slug) ? 'Une conversation porte déjà cet identifiant.' : '';
  const ready = slug && !slugError && (source === 'new' ? name : source === 'file' ? script : url.trim().length > 1);

  const firstError = (config) => { const { errors } = check(config); return errors.length ? `Le fichier contient des erreurs : ${errors[0]}` : ''; };

  const pickFile = async (f) => {
    setFile(f);
    setScript(null);
    setError('');
    if (!f) return;
    try {
      const config = JSON.parse(await f.text());
      const problem = firstError(config);
      if (problem) setError(problem); else setScript(config);
    } catch {
      setError('Ce fichier n\'est pas du JSON valide.');
    }
  };

  const create = async (e) => {
    e?.preventDefault();
    if (!ready || busy) return;
    setError('');
    setBusy(true);
    try {
      const body = { create: true };
      if (source === 'new') Object.assign(body, { config: newScript(name), note: 'Création' });
      else if (source === 'file') Object.assign(body, { config: script, note: `Importé depuis ${file.name}` });
      else {
        const r = await fetch(new URL('conversation.json', pageUrl(url)), { cache: 'no-store' });
        const config = r.ok ? await r.json().catch(() => null) : null;
        if (!config) throw new Error(`Aucun fichier conversation.json trouvé à l'adresse ${url}.`);
        const problem = firstError(config);
        if (problem) throw new Error(problem);
        Object.assign(body, { config, url, note: 'Importé depuis la page' });
      }
      await api(`/admin/flows/${slug}`, { method: 'PUT', body });
      toast(source === 'page' ? 'Conversation ajoutée' : 'Brouillon créé');
      navigate(`/gestion/conversations/${slug}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Nouvelle conversation" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button onClick={create} busy={busy} disabled={!ready}>{source === 'page' ? 'Ajouter' : 'Créer le brouillon'}</Button>
      </>
    }>
      <form onSubmit={create} className="space-y-5">
        <Tabs tabs={SOURCES} value={source} onChange={(v) => { setSource(v); setError(''); }} />
        {error && <Notice tone="error">{error}</Notice>}
        {source === 'new' && (
          <Field label="Titre" htmlFor="flow-title">
            <input id="flow-title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : L'État est-il nécessaire ?" autoComplete="off" />
          </Field>
        )}
        {source === 'file' && (
          <Field label="Fichier" htmlFor="flow-file" hint="Un fichier téléchargé depuis l'onglet JSON d'une conversation, par exemple pour la copier.">
            <input id="flow-file" type="file" accept=".json,application/json" className="input !h-auto py-2" onChange={(e) => pickFile(e.target.files[0] || null)} />
          </Field>
        )}
        {source === 'page' && (
          <Field label="Adresse de la page" htmlFor="flow-url" hint="Pour une page qui a déjà son dossier sur le serveur, comme /TaxerVoler/. Le contenu vient de son conversation.json, et la conversation est en ligne aussitôt.">
            <input id="flow-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/TaxerVoler/" autoComplete="off" />
          </Field>
        )}
        <Field label="Identifiant" htmlFor="flow-slug" error={slugError}
          hint={source === 'page' ? 'Celui que la page indique dans sa balise flow-api.' : <>Adresse de la page : <span className="font-semibold [overflow-wrap:anywhere]">{pageUrl(`/conversations/${slug || '…'}`).replace(/^https?:\/\//, '').replace('%E2%80%A6', '…')}</span>. Elle ne changera plus.</>}>
          <input id="flow-slug" className="input" value={slug} maxLength={64} onChange={(e) => setTypedSlug(e.target.value.toLowerCase() || null)} autoComplete="off" />
        </Field>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
