import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { fmtDateTime, plural } from '../../lib/format.js';
import { check } from '../../lib/flows.js';
import { Button, Empty, Field, LoadError, Modal, Notice, Skeleton, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

export default function FlowsAdmin() {
  useTitle('Conversations');
  return <AdminOnly><Flows /></AdminOnly>;
}

/** The address of a quiz page, for links and for the editor's preview. */
export const pageUrl = (url) => new URL(url, window.location.origin).href;

function Flows() {
  const { data, error, loading, reload } = useLoad(() => api('/admin/flows').then((d) => d.flows), []);
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <SectionHeader title="Conversations" actions={<Button icon="plus" variant="secondary" onClick={() => setAdding(true)}>Ajouter une conversation</Button>}>
        Les quiz en forme de conversation, comme « Taxer, c'est voler ? ». Modifiez leurs questions, leurs réponses et l'étape qui suit chaque réponse : la page publique affiche la version enregistrée.
      </SectionHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-32" />}
      {data?.length === 0 && <Empty icon="nodes" title="Aucune conversation" action={<Button icon="plus" onClick={() => setAdding(true)}>Ajouter une conversation</Button>}>
        Une conversation se crée à partir du fichier conversation.json de sa page.
      </Empty>}
      {data?.length > 0 && (
        <ul className="card divide-y divide-line">
          {data.map((f) => (
            <li key={f.slug} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <Link to={`/gestion/conversations/${f.slug}`} className="font-semibold hover:text-link">{f.title}</Link>
                <p className="mt-0.5 text-sm text-muted">
                  {plural(f.steps, 'étape', 'étapes')} · page {f.url} · modifiée le {fmtDateTime(f.updated_at)}
                </p>
              </div>
              <div className="flex gap-1">
                <a href={pageUrl(f.url)} target="_blank" rel="noopener" className="btn btn-ghost btn-sm btn-icon" title="Voir la page" aria-label={`Voir la page de « ${f.title} »`}>
                  <Icon name="eye" size={16} />
                </a>
                <Button to={`/gestion/conversations/${f.slug}`} variant="ghost" size="sm" icon="edit" title="Modifier" aria-label={`Modifier « ${f.title} »`} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddFlow onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Creates a conversation from its page's conversation.json, or from a JSON file. */
function AddFlow({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [slug, setSlug] = useState('');
  const [url, setUrl] = useState('/');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setError('');
    setBusy(true);
    try {
      let config;
      if (file) {
        config = JSON.parse(await file.text());
      } else {
        const r = await fetch(new URL('conversation.json', pageUrl(url)), { cache: 'no-store' });
        if (!r.ok) throw new Error(`Aucun fichier conversation.json trouvé à l'adresse ${url} (erreur ${r.status}).`);
        config = await r.json();
      }
      const { errors } = check(config);
      if (errors.length) throw new Error(`Le fichier contient des erreurs : ${errors[0]}`);
      await api(`/admin/flows/${slug}`, { method: 'PUT', body: { config, url, note: file ? `Importé depuis ${file.name}` : 'Importé depuis la page' } });
      toast('Conversation ajoutée');
      navigate(`/gestion/conversations/${slug}`);
    } catch (e) {
      setError(e instanceof SyntaxError ? 'Ce fichier n\'est pas du JSON valide.' : e.message);
      setBusy(false);
    }
  };

  const slugOk = /^[a-z0-9][a-z0-9-]{0,63}$/.test(slug);
  return (
    <Modal open onClose={onClose} title="Ajouter une conversation" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button onClick={create} busy={busy} disabled={!slugOk || !url.trim()}>Ajouter</Button>
      </>
    }>
      <div className="space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Identifiant" htmlFor="flow-slug" hint="Lettres minuscules, chiffres et tirets, par exemple taxer-voler. La page le lit dans sa balise flow-api.">
          <input id="flow-slug" className="input" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="taxer-voler" autoComplete="off" />
        </Field>
        <Field label="Adresse de la page" htmlFor="flow-url" hint="Le dossier de la page sur ce site, par exemple /TaxerVoler/.">
          <input id="flow-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/TaxerVoler/" autoComplete="off" />
        </Field>
        <Field label="Fichier JSON (facultatif)" htmlFor="flow-file" hint="Sans fichier, le contenu vient du conversation.json de la page.">
          <input id="flow-file" type="file" accept=".json,application/json" className="input !h-auto py-2" onChange={(e) => setFile(e.target.files[0] || null)} />
        </Field>
      </div>
    </Modal>
  );
}
