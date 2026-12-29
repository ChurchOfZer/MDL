import { useEffect, useMemo, useRef, useState } from 'react';
import { api, assetUrl } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { plural, searchKey } from '../../lib/format.js';
import { MAX_FILES, filesFromDrop, filesFromInput, sortOut, suggestAlbums, titleOf } from '../../lib/memes.js';
import { Button, Confirm, Empty, Field, LoadError, Modal, Notice, Skeleton, Spinner, Switch, Tabs, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

export default function MemesAdmin() {
  useTitle('Mèmes');
  return <AdminOnly><MemesPage /></AdminOnly>;
}

const images = (n) => plural(n, 'image', 'images');

function MemesPage() {
  const { data, error, loading, reload } = useLoad(() => api('/memes'), []);
  return (
    <div>
      <SectionHeader title="Mèmes Libres" actions={<Button to="/memes" variant="secondary" icon="eye">Voir la galerie</Button>}>
        Les images envoyées ici paraissent aussitôt dans la galerie publique. Un dossier devient un album ; un album sans image disparaît.
      </SectionHeader>
      <Uploader albums={data?.albums || []} onDone={reload} />
      <datalist id="meme-album-names">{data?.albums.map((a) => <option key={a.id} value={a.name} />)}</datalist>
      <div className="mt-10">
        {error && <LoadError error={error} onRetry={reload} />}
        {loading && !data && <Skeleton className="h-64" />}
        {data && <Collection data={data} reload={reload} />}
      </div>
    </div>
  );
}

// ---- Sending ------------------------------------------------------------------

const PARALLEL = 3;

/**
 * Choose files or folders, check the album of each folder, send. Images go one per request, three at a time:
 * a failure only concerns its own image, and sending a folder again skips the images already in the gallery.
 */
function Uploader({ albums, onDone }) {
  const [groups, setGroups] = useState([]); // [{ folder, album, files }]
  const [left, setLeft] = useState(null); // what the last choice left out: { tooBig, others }
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const [run, setRun] = useState(null); // { total, done, added, duplicates, left: [{ job, error }], active }
  const [message, setMessage] = useState('');
  const fileInput = useRef(null);
  const folderInput = useRef(null);
  const stop = useRef(false);
  const sending = !!run?.active;

  useEffect(() => {
    stop.current = false;
    return () => { stop.current = true; };
  }, []);
  useEffect(() => {
    if (!sending) return undefined;
    const warn = (e) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [sending]);

  const total = groups.reduce((n, g) => n + g.files.length, 0);

  const add = (items) => {
    const { images: found, tooBig, others } = sortOut(items);
    setLeft({ tooBig, others, none: found.length === 0 });
    setMessage('');
    setRun(null);
    if (!found.length) return;
    setGroups((current) => {
      const byFolder = new Map(current.map((g) => [g.folder, g]));
      const names = suggestAlbums([...new Set(found.map((f) => f.folder))].filter(Boolean));
      for (const { file, folder } of found) {
        const g = byFolder.get(folder) || { folder, album: names[folder] || '', files: [] };
        // The same file chosen twice counts once.
        if (!g.files.some((f) => f.name === file.name && f.size === file.size)) byFolder.set(folder, { ...g, files: [...g.files, file] });
      }
      return [...byFolder.values()];
    });
  };

  const onDrop = async (e) => {
    e.preventDefault();
    setOver(false);
    if (sending) return;
    setReading(true);
    try {
      add(await filesFromDrop(e.dataTransfer));
    } catch {
      setMessage('Ce dossier n\'a pas pu être lu. Essayez le bouton « Choisir un dossier ».');
    } finally {
      setReading(false);
    }
  };

  /** Sends { file, album, position } jobs. The albums are looked up again on a retry: one left empty has been deleted. */
  const send = async (jobs, before) => {
    stop.current = false;
    const names = [...new Set(jobs.map((j) => j.album).filter(Boolean))];
    const batch = await api('/admin/memes/batch', { method: 'POST', body: { count: jobs.length, albums: names } });
    const albumIds = Object.fromEntries(names.map((n, i) => [n, batch.albums[i]]));
    jobs = jobs.map((job, i) => ({ ...job, position: job.position ?? batch.position + i }));
    const queue = [...jobs];
    setGroups([]);
    setLeft(null);
    setReading(false);
    setRun({ ...before, total: before.done + jobs.length, left: [], active: true });
    const worker = async () => {
      while (queue.length && !stop.current) {
        const job = queue.shift();
        const form = new FormData();
        form.append('file', job.file);
        form.append('title', titleOf(job.file.name));
        form.append('position', job.position);
        if (job.album) form.append('album_id', albumIds[job.album]);
        try {
          const { duplicate } = await api('/admin/memes', { method: 'POST', form });
          setRun((r) => ({ ...r, done: r.done + 1, added: r.added + (duplicate ? 0 : 1), duplicates: r.duplicates + (duplicate ? 1 : 0) }));
        } catch (err) {
          // Signed out: the other images would fail the same way.
          if (err.status === 401 || err.status === 403) stop.current = true;
          setRun((r) => ({ ...r, left: [...r.left, { job, error: err.message }] }));
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (names.length) await api('/admin/meme-albums/tidy', { method: 'POST', body: { ids: [...new Set(batch.albums)] } }).catch(() => {});
    setRun((r) => ({ ...r, active: false, left: [...r.left, ...queue.map((job) => ({ job, error: null }))] }));
    onDone();
  };

  const start = async (jobs, before) => {
    setMessage('');
    setReading(true);
    try {
      await send(jobs, before);
    } catch (e) {
      setMessage(e.fields?.albums || e.message);
    } finally {
      setReading(false);
    }
  };
  const sendGroups = () => {
    if (total > MAX_FILES) { setMessage(`${MAX_FILES} images au maximum par envoi.`); return; }
    start(groups.flatMap((g) => g.files.map((file) => ({ file, album: g.album.trim() }))), { done: 0, added: 0, duplicates: 0 });
  };

  const update = (folder, album) => setGroups((gs) => gs.map((g) => (g.folder === folder ? { ...g, album } : g)));

  return (
    <section aria-label="Envoyer des images">
      <div onDragOver={(e) => { e.preventDefault(); if (!sending) setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={onDrop}
        className={`card border-dashed p-5 transition-colors sm:p-7 ${over ? '!border-primary bg-primary-soft' : '!border-line-strong'}`}>
        {sending ? <Progress run={run} onStop={() => { stop.current = true; }} /> : (
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sunken text-muted">{reading ? <Spinner size={22} /> : <Icon name="upload" size={22} />}</span>
            <p className="font-semibold">Glissez des images ou des dossiers ici</p>
            <p className="mt-1 text-sm text-muted">JPG, PNG, GIF ou WebP, 20 Mo maximum par image. Les sous-dossiers sont inclus.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="secondary" icon="image" disabled={reading} onClick={() => fileInput.current.click()}>Choisir des images</Button>
              <Button variant="secondary" icon="folder" disabled={reading} onClick={() => folderInput.current.click()}>Choisir un dossier</Button>
            </div>
          </div>
        )}
        <input ref={fileInput} type="file" multiple hidden accept="image/jpeg,image/png,image/gif,image/webp" aria-label="Images à envoyer"
          onChange={(e) => { add(filesFromInput(e.target.files)); e.target.value = ''; }} />
        <input ref={folderInput} type="file" multiple hidden webkitdirectory="" aria-label="Dossier à envoyer"
          onChange={(e) => { add(filesFromInput(e.target.files)); e.target.value = ''; }} />
      </div>

      {message && <Notice tone="error" className="mt-4">{message}</Notice>}
      {left && (left.none || left.tooBig.length > 0 || left.others > 0) && (
        <Notice tone="warning" className="mt-4">
          {left.none && <p>Aucune image à envoyer dans cette sélection.</p>}
          {left.others > 0 && <p>{plural(left.others, 'fichier ignoré : ce n\'est pas', 'fichiers ignorés : ce ne sont pas')} {left.others > 1 ? 'des images prises' : 'une image prise'} en charge.</p>}
          {left.tooBig.length > 0 && <p>Plus de 20 Mo, non {left.tooBig.length > 1 ? 'retenues' : 'retenue'} : {left.tooBig.join(', ')}</p>}
        </Notice>
      )}

      {groups.length > 0 && (
        <div className="card mt-4">
          <ul className="divide-y divide-line">
            {groups.map((g) => {
              const exists = albums.some((a) => searchKey(a.name) === searchKey(g.album.trim()));
              return (
                <li key={g.folder} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                  <Icon name={g.folder ? 'folder' : 'image'} className="text-muted" />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate font-semibold" title={g.folder}>{g.folder || 'Images seules'}</p>
                    <p className="text-sm text-muted">{images(g.files.length)}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">Album</span>
                    <input className="input !h-10 w-52" list="meme-album-names" maxLength={120} placeholder="Sans album" value={g.album} onChange={(e) => update(g.folder, e.target.value)} />
                  </label>
                  <span className="w-20 text-xs text-muted">{!g.album.trim() ? '' : exists ? 'existant' : 'nouveau'}</span>
                  <Button variant="ghost" size="sm" icon="trash" aria-label={`Retirer ${g.folder || 'les images seules'} de l'envoi`} title="Retirer" onClick={() => setGroups((gs) => gs.filter((x) => x !== g))} />
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3.5 sm:px-5">
            <Button variant="ghost" onClick={() => { setGroups([]); setLeft(null); }}>Annuler</Button>
            <Button icon="upload" busy={reading} onClick={sendGroups}>Envoyer {images(total)}</Button>
          </div>
        </div>
      )}

      {run && !run.active && <Summary run={run} busy={reading} onRetry={() => start(run.left.map((l) => l.job), run)} />}
    </section>
  );
}

function Progress({ run, onStop }) {
  const seen = run.done + run.left.length;
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p className="font-semibold" role="status">Envoi en cours : {seen} / {run.total}</p>
        <Button variant="secondary" size="sm" onClick={onStop}>Arrêter</Button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Envoi des images" aria-valuemin={0} aria-valuemax={run.total} aria-valuenow={seen}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(100 * seen) / run.total}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted">Restez sur cette page jusqu'à la fin de l'envoi.</p>
    </div>
  );
}

function Summary({ run, busy, onRetry }) {
  const failed = run.left.filter((l) => l.error);
  const unsent = run.left.length - failed.length;
  return (
    <Notice tone={run.left.length ? 'warning' : 'success'} className="mt-4" title={run.added ? `${images(run.added)} ${run.added > 1 ? 'ajoutées' : 'ajoutée'}` : 'Aucune nouvelle image'}
      action={run.left.length > 0 && <Button variant="secondary" size="sm" icon="refresh" busy={busy} onClick={onRetry}>{failed.length ? 'Réessayer' : 'Reprendre'} ({run.left.length})</Button>}>
      {run.duplicates > 0 && <p>{plural(run.duplicates, 'image était déjà dans la galerie et a été passée', 'images étaient déjà dans la galerie et ont été passées')}.</p>}
      {unsent > 0 && <p>{plural(unsent, 'image n\'a pas été envoyée', 'images n\'ont pas été envoyées')}.</p>}
      {failed.length > 0 && (
        <ul className="mt-1 max-h-48 overflow-y-auto">
          {failed.map(({ job, error }) => <li key={job.position}><span className="font-semibold">{job.file.name}</span> : {error}</li>)}
        </ul>
      )}
    </Notice>
  );
}

// ---- Collection ---------------------------------------------------------------

const ALL = 'all';
const NONE = 'none';

function Collection({ data, reload }) {
  const toast = useToast();
  const { albums, memes } = data;
  const [tab, setTab] = useState(ALL);
  const [selected, setSelected] = useState(() => new Set());
  const [dialog, setDialog] = useState(null); // 'move' | 'delete' | 'rename' | 'delete-album' | { meme }
  const [busy, setBusy] = useState(false);
  const last = useRef(-1);

  const album = albums.find((a) => a.id === tab);
  const view = album || tab === NONE ? tab : ALL; // the album shown may have just been deleted
  const shown = useMemo(() => memes.filter((m) => view === ALL || (view === NONE ? m.album_id === null : m.album_id === view)), [memes, view]);
  const loose = memes.filter((m) => m.album_id === null).length;
  const ids = shown.filter((m) => selected.has(m.id)).map((m) => m.id);

  const clear = () => { setSelected(new Set()); last.current = -1; };
  const show = (value) => { setTab(value); clear(); };

  // Shift + click extends the selection from the last image clicked.
  const toggle = (i, extend) => {
    const from = extend && last.current >= 0 ? Math.min(last.current, i) : i;
    const to = extend && last.current >= 0 ? Math.max(last.current, i) : i;
    const on = !selected.has(shown[i].id);
    setSelected((s) => {
      const next = new Set(s);
      for (let k = from; k <= to; k++) { if (on) next.add(shown[k].id); else next.delete(shown[k].id); }
      return next;
    });
    last.current = i;
  };

  /** Runs an action from a dialog; if it worked, closes it (or opens \`then\` instead) and refreshes the page. */
  const act = async (fn, done, then = null) => {
    setBusy(true);
    try {
      const { emptied = [] } = await fn();
      const gone = emptied.length ? `. ${emptied.length > 1 ? 'Albums vides supprimés' : 'Album vide supprimé'} : ${emptied.join(', ')}` : '';
      if (!then) toast(done + gone); // the next image showing up says it was saved
      setDialog(then);
      clear();
      await reload();
      return null;
    } catch (e) {
      toast(e.message, 'error');
      return e;
    } finally {
      setBusy(false);
    }
  };

  const moveTo = (name) => act(async () => {
    let albumId = null;
    if (name) {
      albumId = albums.find((a) => searchKey(a.name) === searchKey(name))?.id
        ?? (await api('/admin/meme-albums', { method: 'POST', body: { name } })).id;
    }
    return api('/admin/memes/move', { method: 'PUT', body: { ids, album_id: albumId } });
  }, name ? `${images(ids.length)} dans « ${name} »` : `${images(ids.length)} sans album`);

  if (!memes.length && !albums.length) return <Empty icon="image" title="La galerie est vide">Les images envoyées apparaîtront ici.</Empty>;

  return (
    <section aria-label="Images de la galerie">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <Tabs className="flex-wrap" value={view} onChange={show} tabs={[
          { value: ALL, label: 'Tout', count: memes.length },
          ...albums.map((a) => ({ value: a.id, label: a.name, count: a.count })),
          ...(loose && albums.length ? [{ value: NONE, label: 'Sans album', count: loose }] : []),
        ]} />
        {album && (
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="sm" icon="edit" onClick={() => setDialog('rename')}>Renommer l'album</Button>
            <Button variant="secondary" size="sm" icon="trash" onClick={() => setDialog('delete-album')}>Supprimer l'album</Button>
          </div>
        )}
      </div>

      <div className="sticky top-16 z-20 -mx-2 mb-3 flex min-h-12 flex-wrap items-center gap-2 bg-bg px-2 py-2">
        {ids.length > 0 ? (
          <>
            <span className="mr-1 text-sm font-semibold" role="status">{plural(ids.length, 'image sélectionnée', 'images sélectionnées')}</span>
            <Button size="sm" variant="secondary" icon="folder" onClick={() => setDialog('move')}>Changer d'album</Button>
            <Button size="sm" variant="danger-soft" icon="trash" onClick={() => setDialog('delete')}>Supprimer</Button>
            {ids.length < shown.length && <Button size="sm" variant="ghost" onClick={() => setSelected(new Set(shown.map((m) => m.id)))}>Tout sélectionner</Button>}
            <Button size="sm" variant="ghost" onClick={clear}>Désélectionner</Button>
          </>
        ) : shown.length > 0 && (
          <>
            <Button size="sm" variant="ghost" icon="check" onClick={() => setSelected(new Set(shown.map((m) => m.id)))}>Tout sélectionner</Button>
            <span className="text-sm text-muted">Cliquez sur les images pour les sélectionner.</span>
          </>
        )}
      </div>

      {shown.length === 0 && <Empty icon="image" title="Aucune image dans cet album" />}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((m, i) => {
          const on = selected.has(m.id);
          return (
            <li key={m.id} className="min-w-0">
              <button type="button" aria-pressed={on} aria-label={`Sélectionner « ${m.title} »`} onClick={(e) => toggle(i, e.shiftKey)}
                className={`relative block aspect-square w-full select-none overflow-hidden rounded-xl bg-sunken ring-2 transition-shadow ${on ? 'ring-primary' : 'ring-transparent hover:ring-line-strong'}`}>
                <img src={assetUrl(m.thumb)} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" draggable={false} />
                <span className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border ${on ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface/90 text-transparent'}`}><Icon name="check" size={15} strokeWidth={3} /></span>
              </button>
              <div className="mt-1 flex items-center gap-1">
                <div className="min-w-0 flex-1 text-xs text-muted">
                  <p className="truncate" title={m.title}>{m.title}</p>
                  <p className={`truncate ${m.description ? '' : 'italic opacity-70'}`} title={m.description || undefined}>{m.description || 'Sans description'}</p>
                </div>
                <Button variant="ghost" size="sm" icon="edit" aria-label={`Modifier « ${m.title} »`} title="Titre et description" onClick={() => setDialog({ meme: m })} />
              </div>
            </li>
          );
        })}
      </ul>

      <NameDialog open={dialog === 'move'} title="Changer d'album" label="Album" initial="" optional busy={busy} onClose={() => setDialog(null)} onSave={moveTo}
        list="meme-album-names" confirmLabel="Déplacer" hint="Un album existant ou un nouveau nom. Laissez vide pour ne mettre les images dans aucun album." />
      <NameDialog open={dialog === 'rename'} title="Renommer l'album" label="Nom de l'album" initial={album?.name} english={album?.name_en} busy={busy} onClose={() => setDialog(null)}
        onSave={(name, name_en) => act(() => api(`/admin/meme-albums/${album.id}`, { method: 'PUT', body: { name, name_en } }), 'Album renommé')} />
      {dialog?.meme && (
        <MemeDialog key={dialog.meme.id} meme={dialog.meme} next={shown[shown.findIndex((m) => m.id === dialog.meme.id) + 1]} busy={busy} onClose={() => setDialog(null)}
          onSave={(body, next) => act(() => api(`/admin/memes/${dialog.meme.id}`, { method: 'PUT', body }), 'Image enregistrée', next && { meme: next })} />
      )}
      <Confirm open={dialog === 'delete'} onClose={() => setDialog(null)} busy={busy} tone="danger" confirmLabel="Supprimer" title={`Supprimer ${images(ids.length)}`}
        onConfirm={() => act(() => api('/admin/memes/delete', { method: 'POST', body: { ids } }), ids.length > 1 ? 'Images supprimées' : 'Image supprimée')}>
        <p>{ids.length > 1 ? 'Elles seront supprimées' : 'Elle sera supprimée'} définitivement de la galerie et du serveur.</p>
      </Confirm>
      <DeleteAlbum open={dialog === 'delete-album'} album={album} busy={busy} onClose={() => setDialog(null)}
        onConfirm={(withImages) => act(() => api(`/admin/meme-albums/${album.id}`, { method: 'DELETE', body: { images: withImages } }), 'Album supprimé')} />
    </section>
  );
}

/** english: the name in English, for a second field; without it, there is only one. */
function NameDialog({ open, title, label, initial = '', english, hint, list, optional, maxLength = 120, confirmLabel = 'Enregistrer', busy, onSave, onClose }) {
  const [value, setValue] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setValue(initial); setOther(english || ''); setError(''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (e) => {
    e?.preventDefault();
    if (!optional && !value.trim()) { setError('Ce champ est requis.'); return; }
    const failure = await onSave(value.trim(), other.trim());
    if (failure) setError(failure.message);
  };
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={<>
      <Button variant="secondary" onClick={onClose}>Annuler</Button>
      <Button busy={busy} onClick={save}>{confirmLabel}</Button>
    </>}>
      <form onSubmit={save}>
        <Field label={label} htmlFor="meme-name" error={error} hint={hint}>
          <input id="meme-name" className="input" list={list} maxLength={maxLength} autoComplete="off" value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} />
        </Field>
        {english !== undefined && (
          <Field label="En anglais (facultatif)" htmlFor="meme-name-en" className="mt-5" hint="Pour la page anglaise. Vide, elle montre le nom français.">
            <input id="meme-name-en" className="input" lang="en" maxLength={maxLength} autoComplete="off" value={other} onChange={(e) => setOther(e.target.value)} />
          </Field>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

/** Title and description of an image. « Enregistrer et suivante » goes through an album without leaving the window. */
function MemeDialog({ meme, next, busy, onSave, onClose }) {
  const [title, setTitle] = useState(meme.title);
  const [description, setDescription] = useState(meme.description);
  const [errors, setErrors] = useState({});
  // The window puts the cursor in its first field; the title is usually right already, so go to the description.
  useEffect(() => { const t = setTimeout(() => document.getElementById('meme-description')?.focus(), 0); return () => clearTimeout(t); }, []);
  const save = async (then) => {
    if (busy) return;
    if (!title.trim()) { setErrors({ title: 'Ce champ est requis.' }); return; }
    const failure = await onSave({ title: title.trim(), description: description.trim() }, then);
    if (failure) setErrors(failure.fields || {});
  };
  return (
    <Modal open onClose={onClose} title="Modifier l'image" footer={<>
      <Button variant="secondary" onClick={onClose}>Annuler</Button>
      {next && <Button variant="secondary" disabled={busy} onClick={() => save(next)}>Enregistrer et suivante</Button>}
      <Button busy={busy} onClick={() => save(null)}>Enregistrer</Button>
    </>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(null); }}>
        <img src={assetUrl(meme.thumb)} alt="" className="mx-auto max-h-56 rounded-lg border border-line object-contain" />
        <Field label="Titre" htmlFor="meme-title" error={errors.title}>
          <input id="meme-title" className="input" maxLength={200} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="meme-description" error={errors.description} hint="Facultative. Affichée sous l'image, et prise en compte par la recherche : texte de l'image, personnes, thèmes…">
          <textarea id="meme-description" className="input" rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}

function DeleteAlbum({ open, album, busy, onConfirm, onClose }) {
  const [withImages, setWithImages] = useState(false);
  useEffect(() => { if (open) setWithImages(false); }, [open]);
  return (
    <Confirm open={open} onClose={onClose} busy={busy} tone="danger" confirmLabel={withImages ? 'Supprimer album et images' : 'Supprimer l\'album'} title={`Supprimer « ${album?.name} »`} onConfirm={() => onConfirm(withImages)}>
      {album?.count > 0
        ? <Switch id="delete-album-images" checked={withImages} onChange={setWithImages} label={`Supprimer aussi ${album.count > 1 ? `ses ${album.count} images` : 'son image'}`}
            description={withImages ? 'Elles seront effacées définitivement du serveur.' : 'Sinon, elles restent dans la galerie, sans album.'} />
        : <p>Cet album est vide.</p>}
    </Confirm>
  );
}
