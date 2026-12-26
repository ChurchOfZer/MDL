import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { useSession } from '../../lib/session.jsx';
import { fmtDate, plural } from '../../lib/format.js';
import { backupUrl, fmtSize, startDownload, uploadBackup } from '../../lib/backups.js';
import { Button, Confirm, Empty, Field, LoadError, Modal, Notice, PasswordInput, Skeleton, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

export default function BackupsAdmin() {
  useTitle('Sauvegardes');
  return <AdminOnly><BackupsPage /></AdminOnly>;
}

const KINDS = {
  complete: { label: 'Site complet', icon: 'monitor', text: 'Tout ce qu\'il faut pour remettre le site en ligne ailleurs : programme, pages, images et base de données.' },
  donnees: { label: 'Données seulement', icon: 'list', text: 'La base de données et les images envoyées. Bien plus léger : à faire avant un grand changement.' },
};
const ORIGINS = { import: 'Importée', safety: 'Avant restauration' };

const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const when = (iso) => `${fmtDate(iso)} à ${timeFmt.format(new Date(iso))}`;

function BackupsPage() {
  const toast = useToast();
  const { refresh } = useSession();
  const { data, error, loading, reload } = useLoad(() => api('/admin/backups'), []);
  const [restoring, setRestoring] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // result of the last restoration

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/admin/backups/${removing.id}`, { method: 'DELETE' });
      toast('Sauvegarde supprimée');
      setRemoving(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (error) return <LoadError error={error} onRetry={reload} />;
  if (loading && !data) return <Skeleton className="h-96" />;
  const { backups } = data;
  const size = backups.reduce((n, b) => n + b.size, 0);
  return (
    <div>
      <SectionHeader title="Sauvegardes">
        Une sauvegarde est une archive .zip à garder sur votre ordinateur. Elle permet de revenir en arrière ici, ou de remettre le site en ligne sur un autre hébergement : la marche à suivre est dans le fichier LISEZMOI.txt de l'archive.
      </SectionHeader>
      {done && <Restored result={done} onClose={() => setDone(null)} />}
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Create canBeComplete={data.can_be_complete} replaces={backups.length} onDone={reload} />
        <Import replaces={backups.length} onDone={reload} onRestore={setRestoring} />
      </div>
      <Notice tone="warning" className="mt-6">
        Une sauvegarde contient les adresses e-mail des membres, leurs candidatures et leurs mots de passe chiffrés. Gardez-la en lieu sûr. Le mot de passe de la base de données n'y est jamais.
      </Notice>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Sur le serveur</h2>
      {backups.length === 0 ? (
        <Empty icon="folder" title="Aucune sauvegarde">Créez la première ci-dessus.</Empty>
      ) : (
        <>
          <ul className="card divide-y divide-line">
            {backups.map((b) => (
              <li key={b.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{when(b.created_at)}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                    {KINDS[b.kind].label}, {fmtSize(b.size)}
                    {ORIGINS[b.origin] && <span className="pill pill-neutral">{ORIGINS[b.origin]}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a className="btn btn-secondary btn-sm" href={backupUrl(b.id)} download={`${b.id}.zip`}><Icon name="download" size={16} />Télécharger</a>
                  <Button variant="secondary" size="sm" icon="refresh" onClick={() => setRestoring(b)}>Restaurer</Button>
                  <Button variant="ghost" size="sm" icon="trash" onClick={() => setRemoving(b)} aria-label={`Supprimer la sauvegarde du ${when(b.created_at)}`} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">
            {fmtSize(size)} sur le serveur, qui ne garde que la dernière sauvegarde{backups.length > 1 && ' (et, après une restauration, l\'état d\'avant)'}. Conservez les archives téléchargées : vous pourrez les importer à nouveau.
          </p>
        </>
      )}

      <Confirm open={!!removing} title="Supprimer cette sauvegarde ?" confirmLabel="Supprimer" tone="danger" busy={busy} onConfirm={remove} onClose={() => setRemoving(null)}>
        <p>L'archive du {removing && when(removing.created_at)} sera effacée du serveur. Si vous ne l'avez pas téléchargée, elle sera perdue.</p>
      </Confirm>
      {restoring && (
        <RestoreModal backup={restoring} onClose={() => setRestoring(null)}
          onDone={(result) => { setRestoring(null); setDone(result); refresh(); reload(); window.scrollTo(0, 0); }} />
      )}
    </div>
  );
}

/** Said before the archive on the server is replaced, since it may not have been downloaded. */
function Replaces({ count }) {
  if (!count) return null;
  return <p className="text-sm text-muted">{count > 1 ? 'Remplacera les sauvegardes présentes sur le serveur.' : 'Remplacera la sauvegarde présente sur le serveur.'}</p>;
}

function Create({ canBeComplete, replaces, onDone }) {
  const toast = useToast();
  const [kind, setKind] = useState(canBeComplete ? 'complete' : 'donnees');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const create = async () => {
    setBusy(true);
    setMessage('');
    try {
      const { backup } = await api('/admin/backups', { method: 'POST', body: { kind } });
      toast('Sauvegarde créée, le téléchargement commence');
      startDownload(backup.id);
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
      onDone();
    }
  };

  return (
    <section className="card flex flex-col gap-5 p-6">
      <h2 className="text-lg font-semibold">Nouvelle sauvegarde</h2>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Contenu de la sauvegarde">
        {Object.entries(KINDS).map(([value, k]) => {
          const off = value === 'complete' && !canBeComplete;
          return (
            <label key={value} className={`flex flex-col gap-1.5 rounded-xl border p-4 has-focus-visible:outline-2 has-focus-visible:outline-primary ${kind === value ? 'border-primary bg-primary-soft' : 'border-line'} ${off ? 'opacity-60' : 'cursor-pointer'}`}>
              <input type="radio" name="kind" value={value} className="sr-only" checked={kind === value} disabled={off || busy} onChange={() => setKind(value)} />
              <span className="flex items-center gap-2 font-semibold"><Icon name={k.icon} size={18} />{k.label}</span>
              <span className="text-sm text-muted">{off ? 'Disponible seulement sur le site publié.' : k.text}</span>
            </label>
          );
        })}
      </div>
      {message && <Notice tone="error">{message}</Notice>}
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <Button icon="download" busy={busy} onClick={create}>Créer et télécharger</Button>
        {busy ? <p className="text-sm text-muted">Préparation de l'archive, quelques dizaines de secondes au plus…</p> : <Replaces count={replaces} />}
      </div>
    </section>
  );
}

function Import({ replaces, onDone, onRestore }) {
  const input = useRef(null);
  const abort = useRef(null);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState('');
  useEffect(() => () => abort.current?.abort(), []);

  const send = async (file) => {
    if (!file) return;
    setMessage('');
    setProgress(0);
    abort.current = new AbortController();
    try {
      const backup = await uploadBackup(file, { onProgress: setProgress, signal: abort.current.signal });
      if (backup) { onDone(); onRestore(backup); }
    } catch (e) {
      setMessage(e.message);
    } finally {
      setProgress(null);
    }
  };

  const percent = Math.round((progress || 0) * 100);
  return (
    <section className="card flex flex-col gap-5 p-6">
      <div>
        <h2 className="text-lg font-semibold">Importer une sauvegarde</h2>
        <p className="mt-1.5 text-sm text-muted">Choisissez une archive .zip téléchargée depuis cette page. Rien ne change sur le site avant que vous confirmiez la restauration.</p>
      </div>
      {message && <Notice tone="error">{message}</Notice>}
      <div className="mt-auto">
        <input ref={input} type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => { send(e.target.files[0]); e.target.value = ''; }} />
        {progress === null ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" icon="upload" onClick={() => input.current.click()}>Choisir une archive</Button>
            <Replaces count={replaces} />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Envoi de l'archive">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
            </div>
            <span className="w-10 text-right text-sm tabular-nums text-muted">{percent} %</span>
            <Button variant="ghost" size="sm" onClick={() => abort.current.abort()}>Arrêter</Button>
          </div>
        )}
      </div>
    </section>
  );
}

// What the confirmation compares, in the words of the site. Tables not listed here are restored too.
const CONTENT = [
  ['users', 'Membres'], ['account_requests', 'Candidatures'], ['attempts', 'Questionnaires passés'], ['questions', 'Questions'],
  ['posts', 'Articles'], ['wiki_pages', 'Pages du wiki'], ['books', 'Livres'], ['resources', 'Liens et boutique'],
  ['memes', 'Mèmes'], ['flows', 'Conversations'],
];

function RestoreModal({ backup, onClose, onDone }) {
  const { data, error, loading } = useLoad(() => api(`/admin/backups/${backup.id}`), [backup.id]);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const restore = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      onDone(await api(`/admin/backups/${backup.id}/restore`, { method: 'POST', body: { password } }));
    } catch (err) {
      setMessage(err.message);
      setBusy(false);
    }
  };

  const counts = Object.fromEntries((data?.tables || []).map((t) => [t.name, t]));
  return (
    <Modal open onClose={busy ? () => {} : onClose} title="Restaurer cette sauvegarde ?" footer={
      <>
        <Button variant="secondary" disabled={busy} onClick={onClose}>Annuler</Button>
        <Button type="submit" form="restore-form" variant="danger" busy={busy} disabled={!data || !password}>Restaurer</Button>
      </>
    }>
      {loading && <Skeleton className="h-64" />}
      {error && <Notice tone="error" title="Restauration impossible">{error.message}</Notice>}
      {data && (
        <form id="restore-form" onSubmit={restore} className="space-y-5 text-sm leading-relaxed">
          <p>Le contenu du site redevient celui du <strong>{when(backup.created_at)}</strong>. Ce qui a été ajouté ou modifié depuis disparaît du site.</p>
          <table className="w-full">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="py-2 font-medium">Contenu</th><th className="py-2 text-right font-medium">Aujourd'hui</th><th className="py-2 text-right font-medium">Sauvegarde</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {CONTENT.filter(([name]) => counts[name]).map(([name, label]) => {
                const { now, backup: then } = counts[name];
                return (
                  <tr key={name} className="border-b border-line">
                    <td className="py-1">{label}</td><td className="py-1 text-right">{now}</td>
                    <td className={`py-1 text-right ${now !== then ? 'font-semibold' : ''}`}>{then}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>L'état actuel est d'abord sauvegardé : vous pourrez y revenir, jusqu'à la prochaine sauvegarde.</li>
            <li>Les mots de passe redeviennent ceux de ce jour-là, et les membres devront se reconnecter.</li>
            <li>Seuls la base de données et les images changent. Le programme du site reste celui d'aujourd'hui.</li>
          </ul>
          {!data.keeps_session && (
            <Notice tone="warning" title="Vous serez déconnecté">Votre compte n'est pas administrateur dans cette sauvegarde. Seul un administrateur de cette époque pourra revenir dans la gestion.</Notice>
          )}
          <Field label="Votre mot de passe, pour confirmer" error={message} htmlFor="restore-password">
            <PasswordInput id="restore-password" autoComplete="current-password" value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </form>
      )}
    </Modal>
  );
}

function Restored({ result, onClose }) {
  return (
    <Notice tone="success" title="Sauvegarde restaurée" className="mb-6" action={<Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="Fermer" />}>
      L'état d'avant est dans la liste, sous « Avant restauration ».
      {result.images > 0 && ` ${plural(result.images, 'image remise en place', 'images remises en place')}.`}
      {result.skipped.length > 0 && ` Fichiers laissés de côté, car ce ne sont pas des images : ${result.skipped.join(', ')}.`}
    </Notice>
  );
}
