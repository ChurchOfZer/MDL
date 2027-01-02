import { useMemo, useRef, useState } from 'react';
import { api, assetUrl } from '../../lib/api.js';
import { bookText, categoriesOf, isAuthor, tagKey, tagLabel } from '../../lib/books.js';
import { hostOf, matcher } from '../../lib/format.js';
import { useForm, useLoad, useTitle } from '../../lib/hooks.js';
import { Button, Confirm, Empty, Field, LoadError, Modal, Notice, Skeleton, Spinner, Tabs, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { MarkdownEditor } from '../../components/MarkdownEditor.jsx';
import { SaveStatus, SortableList, moved, useSavedOrder } from '../../components/SortableList.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

export default function LibraryAdmin() {
  useTitle('Bibliothèque');
  return <AdminOnly><LibraryPage /></AdminOnly>;
}

function LibraryPage() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useLoad(() => api('/books'), []);
  const { status, saveOrder } = useSavedOrder('/admin/books/order', reload);
  const [category, setCategory] = useState('livre');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [texts, setTexts] = useState(false);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const books = data?.books;
  const section = useMemo(() => (books || []).filter((b) => b.category === category), [books, category]);
  const searching = query.trim() !== '';
  const shown = useMemo(() => {
    const matches = matcher(query);
    return section.filter((b) => matches(bookText(b)));
  }, [section, query]);
  const count = (c) => (books || []).filter((b) => b.category === c).length;

  // The two sections are ordered separately but saved as one list.
  const reorder = (next) => {
    const others = books.filter((b) => b.category !== category);
    const all = category === 'livre' ? [...next, ...others] : [...others, ...next];
    setData((d) => ({ ...d, books: all }));
    saveOrder(all.map((b) => b.id));
  };

  return (
    <div>
      <SectionHeader title="Bibliothèque" actions={<>
        <SaveStatus status={status} />
        <Button variant="secondary" icon="edit" disabled={!data} onClick={() => setTexts(true)}>Textes de la page</Button>
        <Button icon="plus" onClick={() => setEditing({ title: '', subtitle: '', author: '', tags: [], url: '', lang: 'fr', category, cover: null })}>Ajouter un livre</Button>
      </>}>
        Les livres apparaissent sur la page « Bibliothèque » dans cet ordre. Pour le changer, faites glisser un livre, utilisez les flèches ou tapez sa nouvelle place. Un nouveau livre s'ajoute en tête de liste.
      </SectionHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-64" />}
      {data && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={category} onChange={setCategory} tabs={[{ value: 'livre', label: 'Livres', count: count('livre') }, { value: 'fiction', label: 'Fiction', count: count('fiction') }]} />
          <label className="relative block w-full max-w-sm sm:w-72">
            <span className="sr-only">Rechercher un livre</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="books-search" type="search" className="input pl-10" placeholder="Titre, auteur ou catégorie" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
      )}
      {data && shown.length === 0 && <Empty icon="book" title={searching ? 'Aucun livre trouvé' : 'Aucun livre'} />}
      {shown.length > 0 && (
        // While searching, only the place number moves a book: its neighbours on screen are not its real ones.
        <SortableList items={shown} onReorder={searching ? undefined : reorder} onEdit={setEditing} onDelete={setDel}>
          {(b) => (
            <>
              <Place index={section.indexOf(b)} count={section.length} title={b.title} onMove={(to) => reorder(moved(section, section.indexOf(b), to))} />
              <span className="flex h-16 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-sunken text-muted">
                {b.cover ? <img src={assetUrl(b.cover)} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain" /> : <Icon name="book" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{b.title} <span className="font-normal uppercase text-muted">· {b.lang}</span></p>
                {b.subtitle && <p className="line-clamp-1 text-sm text-muted">{b.subtitle}</p>}
                <p className="line-clamp-2 text-sm text-muted [overflow-wrap:anywhere]">{[b.author, b.url ? hostOf(b.url) : 'sans lien'].filter(Boolean).join(' · ')}</p>
                {b.tags.length > 0 && <p className="mt-1 flex flex-wrap gap-1">{b.tags.map((t) => <span key={t} className={`pill ${isAuthor(t) ? 'pill-neutral' : 'pill-green'}`}>{tagLabel(t)}</span>)}</p>}
              </div>
            </>
          )}
        </SortableList>
      )}
      {editing && <BookForm book={editing} categories={categoriesOf(books || [])} onClose={() => setEditing(null)} onSaved={(b) => { setEditing(null); setCategory(b.category); reload(); }} />}
      {texts && <TextsForm texts={data.texts} onClose={() => setTexts(false)} onSaved={(t) => { setTexts(false); setData((d) => ({ ...d, texts: t })); }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} busy={busy} tone="danger" confirmLabel="Supprimer" title="Supprimer le livre"
        onConfirm={async () => {
          setBusy(true);
          try { await api(`/admin/books/${del.id}`, { method: 'DELETE' }); toast('Livre supprimé'); setDel(null); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
        }}>
        <p>« {del?.title} » sera retiré de la Bibliothèque.</p>
      </Confirm>
    </div>
  );
}

/** The place of a book in its section, which can be typed: quicker than dragging in a long list. */
function Place({ index, count, title, onMove }) {
  const [draft, setDraft] = useState(null);
  const commit = () => {
    const to = Math.min(count, Math.max(1, parseInt(draft, 10))) - 1;
    setDraft(null);
    if (Number.isInteger(to) && to !== index) onMove(to);
  };
  return (
    <input type="text" inputMode="numeric" aria-label={`Place de « ${title} »`} title="Tapez une place, puis Entrée"
      className="h-9 w-11 shrink-0 rounded-lg border border-line bg-surface text-center text-sm tabular-nums text-muted focus:border-primary focus:text-ink focus:outline-none"
      value={draft ?? index + 1} onFocus={(e) => { setDraft(String(index + 1)); e.target.select(); }}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 5))} onBlur={() => draft !== null && commit()}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setDraft(null); }} />
  );
}

function BookForm({ book, categories, onClose, onSaved }) {
  const toast = useToast();
  const { cover: savedCover, id, ...fields } = book;
  const form = useForm({ ...fields, url: book.url || '', tags: book.tags.join(', ') });
  const tags = form.values.tags.split(',').map((t) => t.trim()).filter(Boolean);
  // Those not in the field yet, written as they are typed: "_Hoppe", "Économie".
  const others = categories.filter((c) => !tags.some((t) => tagKey(t) === c.key)).map((c) => ({ ...c, tag: c.author ? `_${c.label}` : c.label }));
  const addTag = (name) => form.setValues((v) => ({ ...v, tags: [...tags, name].join(', ') }));
  // The server reduces the chosen file and returns it as a data: address; it is stored when the book is saved.
  const [cover, setCover] = useState(savedCover);
  const [reading, setReading] = useState(false);
  const [coverError, setCoverError] = useState('');
  const fileRef = useRef(null);

  const choose = async (file) => {
    if (!file) return;
    setReading(true);
    setCoverError('');
    try {
      const body = new FormData();
      body.append('file', file);
      setCover((await api('/admin/books/cover', { method: 'POST', form: body })).cover);
    } catch (e) {
      setCoverError(e.message);
    } finally {
      setReading(false);
    }
  };
  const save = form.submit(async (v) => {
    const body = cover === savedCover ? v : { ...v, cover };
    const { book: saved } = await api(id ? `/admin/books/${id}` : '/admin/books', { method: id ? 'PUT' : 'POST', body });
    toast(id ? 'Livre enregistré' : 'Livre ajouté');
    onSaved(saved);
  });
  const error = coverError || form.errors.cover;

  return (
    <Modal open onClose={onClose} title={id ? 'Modifier le livre' : 'Ajouter un livre'} footer={
      <><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={save} busy={form.busy} disabled={reading}>Enregistrer</Button></>
    }>
      <form onSubmit={save} className="space-y-5" noValidate>
        {form.message && Object.keys(form.errors).length === 0 && <Notice tone="error">{form.message}</Notice>}
        <Field label="Titre" error={form.errors.title} htmlFor="title"><input className="input" {...form.field('title')} /></Field>
        <Field label="Sous-titre (facultatif)" error={form.errors.subtitle} htmlFor="subtitle"><input className="input" {...form.field('subtitle')} /></Field>
        <Field label="Auteur" error={form.errors.author} htmlFor="author"><input className="input" {...form.field('author')} /></Field>
        <Field label="Catégorie (facultatif)" error={form.errors.tags} htmlFor="tags" hint="Séparez par des virgules. Un auteur commence par _ (_Hoppe) ; sans _, c'est une vraie catégorie (Économie), affichée en vert après les auteurs.">
          <input className="input" autoComplete="off" placeholder="_Hoppe, Économie" {...form.field('tags')} />
          {others.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Catégories existantes">
              {others.map((c) => (
                <button key={c.key} type="button" className={`pill ${c.author ? 'pill-neutral' : 'pill-green'} hover:text-ink`} aria-label={`Ajouter ${c.label}`}
                  onClick={() => addTag(c.tag)}><Icon name="plus" size={12} />{c.tag}</button>
              ))}
            </div>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Langue" error={form.errors.lang} htmlFor="lang">
            <select className="input" {...form.field('lang')}><option value="fr">Français</option><option value="en">Anglais</option></select>
          </Field>
          <Field label="Rubrique" error={form.errors.category} htmlFor="category">
            <select className="input" {...form.field('category')}><option value="livre">Livres</option><option value="fiction">Fiction</option></select>
          </Field>
        </div>
        <Field label="Lien (facultatif)" error={form.errors.url} htmlFor="url" hint="Où lire, télécharger ou acheter le livre. Sans lien, le livre est affiché sans être cliquable.">
          <input className="input" type="url" inputMode="url" placeholder="https://" {...form.field('url')} />
        </Field>
        <div>
          <p className="label">Couverture</p>
          <div className="flex items-center gap-4">
            <div className="relative flex h-36 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sunken text-center text-sm text-muted">
              {cover ? <img src={assetUrl(cover)} alt="Couverture" className="h-full w-full object-contain" /> : !reading && "Pas d'image"}
              {reading && <span className="absolute inset-0 flex items-center justify-center bg-surface/80" role="status" aria-label="Lecture de l'image"><Spinner size={18} /></span>}
            </div>
            <div className="flex flex-col items-start gap-2">
              <Button variant="secondary" size="sm" icon="upload" disabled={reading} onClick={() => fileRef.current.click()}>Choisir un fichier</Button>
              {cover && <Button variant="ghost" size="sm" icon="trash" disabled={reading} onClick={() => { setCover(null); setCoverError(''); }}>Retirer</Button>}
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" tabIndex={-1} aria-label="Fichier de la couverture"
            onChange={(e) => { const file = e.target.files[0]; e.target.value = ''; choose(file); }} />
          {error && <p className="field-error">{error}</p>}
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function TextsForm({ texts, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm(texts);
  const [lang, setLang] = useState('fr');
  const [intro, sources] = lang === 'en' ? ['library_intro_en', 'library_sources_en'] : ['library_intro', 'library_sources'];
  const set = (name) => (value) => form.setValues((v) => ({ ...v, [name]: value }));
  const save = form.submit(async (v) => {
    const d = await api('/admin/books/texts', { method: 'PUT', body: v });
    toast('Textes enregistrés');
    onSaved(d.texts);
  });
  return (
    <Modal open onClose={onClose} size="lg" title="Textes de la page Bibliothèque" footer={
      <><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={save} busy={form.busy}>Enregistrer</Button></>
    }>
      <div className="space-y-6">
        {form.message && Object.keys(form.errors).length === 0 && <Notice tone="error">{form.message}</Notice>}
        <Tabs label="Langue des textes" value={lang} onChange={setLang} tabs={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'Anglais' }]} />
        {lang === 'en' && <p className="hint">Un texte laissé vide s'affiche en français sur la page anglaise.</p>}
        <div>
          <p className="label">Au-dessus des livres</p>
          <MarkdownEditor key={intro} id={intro} label="Texte au-dessus des livres" value={form.values[intro]} onChange={set(intro)} error={form.errors[intro]} minHeight="min-h-[10rem]" />
        </div>
        <div>
          <p className="label">En dessous des livres</p>
          <MarkdownEditor key={sources} id={sources} label="Texte en dessous des livres" value={form.values[sources]} onChange={set(sources)} error={form.errors[sources]} minHeight="min-h-[18rem]" />
        </div>
        {lang === 'en' && (
          <Field label="Catégories en anglais" error={form.errors.library_tags_en} htmlFor="library_tags_en" hint="Une par ligne : Économie = Economics. Une catégorie absente de cette liste garde son nom français.">
            <textarea className="input" rows={8} {...form.field('library_tags_en')} />
          </Field>
        )}
      </div>
    </Modal>
  );
}
