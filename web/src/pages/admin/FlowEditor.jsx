import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../lib/api.js';
import { useLoad, useTitle } from '../../lib/hooks.js';
import { fmtDateTime, plural, searchKey } from '../../lib/format.js';
import { check, makeId, plain, renameStep, stepOfMessage, stepsByStage, variablesOf, withSiteImages } from '../../lib/flows.js';
import { Button, Confirm, Empty, Field, LoadError, Notice, Skeleton, Spinner, Switch, Tabs, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly } from './AdminLayout.jsx';
import { draftKey, pageUrl } from './FlowsAdmin.jsx';
import { BlocksEditor, StepEditor, StepSelect } from './FlowParts.jsx';

/*
  Gestion › Conversations › one conversation. The whole script is edited as a draft in the browser (kept in
  localStorage until saved, so a closed tab loses nothing), checked as you type with the rules the server
  applies, and tried in the real page with « Tester » (the page, opened with ?apercu, shows the draft).
  « Enregistrer » saves it: the quiz page reads the saved version at every visit. The « Publiée » switch says whether
  visitors see the page; it acts at once and does not touch the script.
*/

export default function FlowEditor() {
  return <AdminOnly><Editor /></AdminOnly>;
}

const stepName = (n) => (n ? n.label || n.id : '');

function downloadJson(config, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2) + '\n'], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Editor() {
  const { slug } = useParams();
  const toast = useToast();
  const [flow, setFlow] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState('');
  const [loadError, setLoadError] = useState(null);
  const [tab, setTab] = useState('steps');
  const [current, setCurrent] = useState(null);
  const [testing, setTesting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [recovered, setRecovered] = useState(null);
  const [askDiscard, setAskDiscard] = useState(false);
  useTitle(flow ? `Conversation · ${flow.title}` : 'Conversation');

  const load = useCallback(() => {
    setLoadError(null);
    api(`/admin/flows/${slug}`).then(({ flow: f }) => {
      setFlow(f);
      setDraft(f.config);
      const json = JSON.stringify(f.config);
      setSaved(json);
      setCurrent((c) => (c && f.config.nodes.some((n) => n.id === c) ? c : f.config.start));
      try {
        const stored = JSON.parse(localStorage.getItem(draftKey(slug)) || 'null');
        if (stored && stored.base === f.revision && JSON.stringify(stored.config) !== json) setRecovered(stored);
        else localStorage.removeItem(draftKey(slug));
      } catch { /* storage unavailable */ }
    }).catch(setLoadError);
  }, [slug]);
  useEffect(load, [load]);

  const json = useMemo(() => (draft ? JSON.stringify(draft) : ''), [draft]);
  const dirty = !!draft && json !== saved;
  const result = useMemo(() => (draft ? check(draft) : { errors: [], warnings: [] }), [draft]);
  const variables = useMemo(() => (draft ? variablesOf(draft) : []), [draft]);
  const pageBase = flow ? pageUrl(flow.url) : window.location.href;

  // Keep the unsaved draft in this browser, and warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty || !flow) return undefined;
    const t = setTimeout(() => {
      try { localStorage.setItem(draftKey(slug), JSON.stringify({ base: flow.revision, at: new Date().toISOString(), config: draft })); } catch { /* full or unavailable */ }
    }, 600);
    const onLeave = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onLeave);
    return () => { clearTimeout(t); window.removeEventListener('beforeunload', onLeave); };
  }, [dirty, draft, flow, slug]);

  // `fn` changes a copy of the draft in place, or returns a new one.
  const update = useCallback((fn) => setDraft((d) => { const c = structuredClone(d); return fn(c) || c; }), []);

  const problemsByStep = useMemo(() => {
    const map = {};
    const add = (message, error) => { const id = stepOfMessage(message); if (id) (map[id] ||= []).push({ message, error }); };
    result.errors.forEach((m) => add(m, true));
    result.warnings.forEach((m) => add(m, false));
    return map;
  }, [result]);

  const newStep = (label, stage) => {
    const ids = new Set(draft.nodes.map((n) => n.id));
    const id = makeId(label || 'nouvelle-etape', ids);
    const step = { id, label: label || 'Nouvelle étape', ...(stage ? { stage } : {}), ask: '', choices: [] };
    update((c) => { c.nodes.push(step); });
    toast(`Étape « ${step.label} » ajoutée`);
    return id;
  };
  const go = (id) => { setTab('steps'); setCurrent(id); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const showTab = (t) => { setTab(t); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const save = async () => {
    setBusy(true);
    setSaveError('');
    try {
      const r = await api(`/admin/flows/${slug}`, { method: 'PUT', body: { config: draft, note: note.trim(), base_revision: flow.revision } });
      setFlow(r.flow);
      setSaved(JSON.stringify(draft));
      setNote('');
      try { localStorage.removeItem(draftKey(slug)); } catch { /* ignore */ }
      toast(r.flow.published ? 'Enregistré : la page publique affiche cette version' : 'Brouillon enregistré');
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const publish = async (published) => {
    setSwitching(true);
    try {
      await api(`/admin/flows/${slug}/published`, { method: 'PUT', body: { published } });
      setFlow((f) => ({ ...f, published }));
      toast(!published ? 'Repassée en brouillon : les visiteurs ne la voient plus' : dirty ? 'Publiée, dans sa version enregistrée' : 'Conversation publiée');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSwitching(false);
    }
  };

  if (loadError) {
    return loadError.status === 404
      ? <Empty icon="nodes" title="Conversation introuvable" action={<Button to="/gestion/conversations" icon="arrow-left" variant="secondary">Conversations</Button>} />
      : <LoadError error={loadError} onRetry={load} />;
  }
  if (!draft) return <Skeleton className="h-96" />;

  const step = draft.nodes.find((n) => n.id === current) || draft.nodes[0];
  const nErrors = result.errors.length;
  const nWarnings = result.warnings.length;

  return (
    <div className={testing ? 'lg:pr-[27rem]' : ''}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link to="/gestion/conversations" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
            <Icon name="arrow-left" size={14} />Conversations
          </Link>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{plain(draft.meta?.title) || flow.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {flow.published ? 'Page publique' : 'Page, visible des administrateurs seulement'} : <a href={pageBase} target="_blank" rel="noopener" className="font-semibold text-link hover:underline">{flow.url}</a>
            {' '}· enregistrée le {fmtDateTime(flow.updated_at)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {!flow.own_page && <Switch id="flow-published" checked={flow.published} disabled={switching} onChange={publish} label="Publiée" />}
          <Button variant={testing ? 'primary' : 'secondary'} icon="eye" onClick={() => setTesting((t) => !t)} aria-pressed={testing}>
            {testing ? 'Masquer l\'aperçu' : 'Tester'}
          </Button>
        </div>
      </div>

      {recovered && (
        <Notice tone="warning" className="mb-5" title="Brouillon non enregistré" action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => { setDraft(recovered.config); setRecovered(null); }}>Reprendre le brouillon</Button>
            <Button size="sm" variant="secondary" onClick={() => { localStorage.removeItem(draftKey(slug)); setRecovered(null); }}>L'effacer</Button>
          </div>
        }>
          Des modifications faites dans ce navigateur le {fmtDateTime(recovered.at)} n'ont pas été enregistrées.
        </Notice>
      )}

      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[
        { value: 'steps', label: 'Étapes', count: draft.nodes.length },
        { value: 'meta', label: 'Accueil et fin' },
        { value: 'stages', label: 'Parties', count: (draft.stages || []).length },
        { value: 'check', label: 'Vérification', count: nErrors + nWarnings },
        { value: 'history', label: 'Historique' },
        { value: 'json', label: 'JSON' },
      ]} />

      {tab === 'steps' && (
        <div className={`grid gap-6 ${testing ? '2xl:grid-cols-[17rem_minmax(0,1fr)]' : 'lg:grid-cols-[17rem_minmax(0,1fr)]'}`}>
          <StepList wide={testing ? '2xl' : 'lg'} config={draft} current={step?.id} problems={problemsByStep} onPick={setCurrent}
            onAdd={() => setCurrent(newStep('', step?.stage))} />
          <div className="min-w-0">
            <div className={`mb-4 flex gap-2 ${testing ? '2xl:hidden' : 'lg:hidden'}`}>
              <StepSelect id="step-pick" value={step?.id} config={draft} className="flex-1" onChange={(v) => v && setCurrent(v)}
                onNew={() => setCurrent(newStep('', step?.stage))} />
            </div>
            {step && (
              <StepEditor key={step.id} config={draft} step={step} problems={problemsByStep[step.id] || []} variables={variables} pageBase={pageBase}
                onChange={(ns) => update((c) => { const i = c.nodes.findIndex((n) => n.id === step.id); if (i >= 0) c.nodes[i] = ns; })}
                onRename={(from, to) => { setDraft((d) => renameStep(d, from, to)); setCurrent(to); }}
                onRemove={(id) => { update((c) => { c.nodes = c.nodes.filter((n) => n.id !== id); }); setCurrent(draft.start !== id ? draft.start : draft.nodes.find((n) => n.id !== id)?.id); }}
                onSetStart={(id) => update((c) => { c.start = id; })}
                onGo={go} onNewStep={(label) => newStep(label, step.stage)} />
            )}
          </div>
        </div>
      )}
      {tab === 'meta' && <MetaEditor config={draft} update={update} variables={variables} pageBase={pageBase} />}
      {tab === 'stages' && <StagesEditor config={draft} update={update} />}
      {tab === 'check' && <CheckView config={draft} result={result} onGo={go} />}
      {tab === 'history' && (
        <HistoryView slug={slug} flow={flow} pageBase={pageBase} dirty={dirty}
          onLoad={(config, when) => { setDraft(config); setTab('steps'); toast(`Version du ${when} chargée : enregistrez pour la rétablir`); }} />
      )}
      {tab === 'json' && <JsonView draft={draft} slug={slug} pageBase={pageBase} onApply={(c) => { setDraft(c); toast('JSON appliqué au brouillon'); }} />}

      <div className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-t-2xl sm:border-x">
        {saveError && <Notice tone="error" className="mb-3">{saveError}</Notice>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="mr-auto flex items-center gap-2 text-sm" role="status">
            {nErrors > 0 ? (
              <button type="button" className="flex items-center gap-2 font-semibold text-danger hover:underline" onClick={() => showTab('check')}>
                <Icon name="alert" size={16} />{plural(nErrors, 'erreur à corriger', 'erreurs à corriger')}
              </button>
            ) : dirty ? (
              <span className="flex items-center gap-2 font-semibold text-accent-ink"><span className="h-2 w-2 rounded-full bg-accent" />Modifications non enregistrées</span>
            ) : (
              <span className="flex items-center gap-2 text-muted"><Icon name="check" size={16} />Tout est enregistré</span>
            )}
            {nErrors === 0 && nWarnings > 0 && (
              <button type="button" className="text-muted hover:text-ink hover:underline" onClick={() => showTab('check')}>· {plural(nWarnings, 'point à vérifier', 'points à vérifier')}</button>
            )}
          </p>
          {dirty && (
            <>
              <input aria-label="Note de version (facultative)" className="input !h-9 min-w-48 flex-1 sm:max-w-72" placeholder="Note de version (facultative)" value={note}
                maxLength={200} onChange={(e) => setNote(e.target.value)} />
              <Button variant="ghost" size="sm" onClick={() => setAskDiscard(true)}>Annuler les modifications</Button>
            </>
          )}
          <Button onClick={save} busy={busy} disabled={!dirty || nErrors > 0}>Enregistrer</Button>
        </div>
      </div>

      {testing && <Tester flow={flow} draft={draft} blocked={nErrors > 0} onClose={() => setTesting(false)} />}
      <Confirm open={askDiscard} onClose={() => setAskDiscard(false)} title="Annuler les modifications" tone="danger" confirmLabel="Tout annuler"
        onConfirm={() => { setDraft(JSON.parse(saved)); setAskDiscard(false); try { localStorage.removeItem(draftKey(slug)); } catch { /* ignore */ } }}>
        <p>Le brouillon revient à la version enregistrée le {fmtDateTime(flow.updated_at)}. Les modifications non enregistrées sont perdues.</p>
      </Confirm>
    </div>
  );
}

/** The steps, by part, with a search box. Shown beside the step editor on large screens. */
function StepList({ wide, config, current, problems, onPick, onAdd }) {
  const [query, setQuery] = useState('');
  const q = searchKey(query);
  const groups = stepsByStage(config).map((g) => ({
    ...g,
    steps: g.steps.filter((n) => !q || searchKey(`${n.label} ${n.id} ${n.ask || ''}`).includes(q)),
  }));
  return (
    <aside className={wide === '2xl' ? 'hidden 2xl:block' : 'hidden lg:block'}>
      <div className="sticky top-20 max-h-[calc(100vh-7rem)] overflow-y-auto pb-24 pr-1">
        <label className="relative mb-3 block">
          <span className="sr-only">Rechercher une étape</span>
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !h-9 pl-9 text-sm" placeholder="Rechercher" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <nav aria-label="Étapes de la conversation" className="space-y-4">
          {groups.map((g) => (g.steps.length > 0 || !q) && (
            <div key={g.stage?.id || '_none'}>
              <p className="eyebrow mb-1 px-2">{g.stage ? plain(g.stage.label) : 'Sans partie'}</p>
              <ul>
                {g.steps.map((n) => {
                  const p = problems[n.id] || [];
                  const bad = p.some((x) => x.error);
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => onPick(n.id)} aria-current={n.id === current ? 'true' : undefined}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${n.id === current ? 'bg-ink font-semibold text-bg' : 'hover:bg-sunken'}`}>
                        <span className="min-w-0 flex-1 truncate">{stepName(n)}</span>
                        {config.start === n.id && <span title="Étape de départ" className="text-xs font-bold opacity-70">Départ</span>}
                        {n.end && <span title="Étape de fin" className="text-xs font-bold opacity-70">Fin</span>}
                        {p.length > 0 && <span title={bad ? 'Erreur' : 'À vérifier'} className={`h-2 w-2 shrink-0 rounded-full ${bad ? 'bg-danger' : 'bg-warning'}`} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <Button variant="secondary" size="sm" icon="plus" className="mt-4 w-full" onClick={onAdd}>Ajouter une étape</Button>
      </div>
    </aside>
  );
}

/** The real quiz page, opened with ?apercu, which shows every change of the draft at once. */
function Tester({ flow, draft, blocked, onClose }) {
  const frame = useRef(null);
  const [ready, setReady] = useState(false);
  const target = useMemo(() => {
    const u = new URL(pageUrl(flow.url));
    u.searchParams.set('apercu', '');
    return u;
  }, [flow.url]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source === frame.current?.contentWindow && e.data?.type === 'flow-preview-ready') setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  const send = useCallback((restart) => {
    frame.current?.contentWindow?.postMessage({ type: 'flow-preview', config: draft, restart }, target.origin);
  }, [draft, target.origin]);
  useEffect(() => {
    if (!ready || blocked) return undefined;
    const t = setTimeout(() => send(false), 250);
    return () => clearTimeout(t);
  }, [ready, blocked, send]);

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-line bg-surface shadow-2xl sm:w-[26rem]" aria-label="Aperçu de la conversation">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Aperçu</p>
          <p className="text-xs text-muted">Le brouillon tel que les visiteurs le verront. Rien n'est enregistré.</p>
        </div>
        <Button variant="secondary" size="sm" icon="refresh" disabled={!ready || blocked} onClick={() => send(true)}>Recommencer</Button>
        <Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="Fermer l'aperçu" />
      </div>
      {blocked && <Notice tone="warning" className="m-3">L'aperçu reprendra quand les erreurs seront corrigées.</Notice>}
      <div className="relative flex-1">
        {!ready && <div className="absolute inset-0 flex items-center justify-center text-muted"><Spinner /></div>}
        <iframe ref={frame} src={target.href} title="Aperçu de la conversation" className="h-full w-full border-0 bg-bg" />
      </div>
    </aside>
  );
}

function StringList({ id, value, onChange, placeholder, addLabel }) {
  const list = Array.isArray(value) ? value : [];
  const write = (next) => onChange(next.length ? next : undefined);
  return (
    <div>
      <ul className="space-y-2">
        {list.map((s, i) => (
          <li key={i} className="flex gap-2">
            <input id={i === 0 ? id : undefined} aria-label={`${addLabel} ${i + 1}`} className="input flex-1" value={s} placeholder={placeholder}
              onChange={(e) => write(list.map((x, j) => (j === i ? e.target.value : x)))} />
            <Button variant="ghost" icon="x" aria-label={`Retirer : ${s || addLabel}`} onClick={() => write(list.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" icon="plus" className="mt-1" onClick={() => write([...list, ''])}>{addLabel}</Button>
    </div>
  );
}

function MetaEditor({ config, update, variables, pageBase }) {
  const m = config.meta || {};
  const set = (key, v) => update((c) => {
    c.meta ||= {};
    if (v === undefined || v === '') delete c.meta[key]; else c.meta[key] = v;
  });
  const setIn = (key, sub, v) => update((c) => {
    c.meta ||= {};
    const o = { ...(c.meta[key] || {}) };
    if (v === '') delete o[sub]; else o[sub] = v;
    if (Object.keys(o).length) c.meta[key] = o; else delete c.meta[key];
  });
  const text = (key, label, hint, rows) => (
    <Field label={label} htmlFor={`meta-${key}`} hint={hint}>
      {rows
        ? <textarea id={`meta-${key}`} className="input" rows={rows} value={m[key] || ''} onChange={(e) => set(key, e.target.value)} />
        : <input id={`meta-${key}`} className="input" value={m[key] || ''} onChange={(e) => set(key, e.target.value)} />}
    </Field>
  );
  const about = Array.isArray(m.about) ? m.about : [];
  const setAbout = (list) => set('about', list.length ? list : undefined);

  return (
    <div className="max-w-3xl space-y-6">
      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Page d'accueil</h2>
        {text('title', 'Titre', 'Mettez un mot en *italique* pour le faire ressortir.')}
        {text('eyebrow', 'Surtitre')}
        {text('lead', 'Introduction', null, 3)}
        <Field label="Étiquettes" htmlFor="meta-pills" hint="Courtes informations sous l'introduction.">
          <StringList id="meta-pills" value={m.pills} onChange={(v) => set('pills', v)} placeholder="Moins de 5 minutes" addLabel="Ajouter une étiquette" />
        </Field>
        {text('startLabel', 'Bouton pour commencer')}
        {text('howTitle', 'Titre du mode d\'emploi')}
        <Field label="Mode d'emploi" htmlFor="meta-how">
          <StringList id="meta-how" value={m.how} onChange={(v) => set('how', v)} addLabel="Ajouter un point" />
        </Field>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-semibold">Questions fréquentes</h2>
          <p className="text-sm text-muted">Les rubriques dépliables sous la page d'accueil.</p>
        </div>
        {about.map((a, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="mb-3 flex gap-2">
              <input aria-label={`Titre de la rubrique ${i + 1}`} className="input flex-1 font-semibold" value={a.title || ''}
                onChange={(e) => setAbout(about.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <Button variant="ghost" icon="arrow-up" aria-label="Monter" disabled={i === 0} onClick={() => { const l = [...about]; l.splice(i - 1, 0, l.splice(i, 1)[0]); setAbout(l); }} />
              <Button variant="ghost" icon="trash" aria-label={`Supprimer la rubrique ${i + 1}`} onClick={() => setAbout(about.filter((_, j) => j !== i))} />
            </div>
            <BlocksEditor id={`about-${i}`} value={a.say} config={config} variables={variables} pageBase={pageBase}
              onChange={(v) => setAbout(about.map((x, j) => { if (j !== i) return x; const { say, ...rest } = x; return v ? { ...rest, say: v } : rest; }))} />
          </div>
        ))}
        <Button variant="secondary" size="sm" icon="plus" onClick={() => setAbout([...about, { title: 'Nouvelle rubrique', say: [{ text: '' }] }])}>Ajouter une rubrique</Button>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-semibold">Page de fin</h2>
          <p className="text-sm text-muted">Le titre et le texte de fin se règlent dans chaque étape de fin.</p>
        </div>
        {text('endEyebrow', 'Surtitre de la page de fin')}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Lien vers la suite : surtitre" htmlFor="meta-next-eyebrow">
            <input id="meta-next-eyebrow" className="input" value={m.next?.eyebrow || ''} onChange={(e) => setIn('next', 'eyebrow', e.target.value)} />
          </Field>
          <Field label="Lien vers la suite : adresse" htmlFor="meta-next-url">
            <input id="meta-next-url" className="input" value={m.next?.url || ''} placeholder="/QuizLiberal/" onChange={(e) => setIn('next', 'url', e.target.value)} />
          </Field>
        </div>
        <Field label="Lien vers la suite : texte" htmlFor="meta-next-title" hint="Sans texte ni adresse, le lien n'est pas affiché.">
          <input id="meta-next-title" className="input" value={m.next?.title || ''} onChange={(e) => setIn('next', 'title', e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Partage : adresse" htmlFor="meta-share-url" hint="Facultative : sinon, celle de la page.">
            <input id="meta-share-url" className="input" value={m.share?.url || ''} placeholder={pageBase} onChange={(e) => setIn('share', 'url', e.target.value)} />
          </Field>
          <Field label="Partage : message" htmlFor="meta-share-text">
            <input id="meta-share-text" className="input" value={m.share?.text || ''} onChange={(e) => setIn('share', 'text', e.target.value)} />
          </Field>
        </div>
      </section>
    </div>
  );
}

function StagesEditor({ config, update }) {
  const stages = config.stages || [];
  const count = (id) => config.nodes.filter((n) => n.stage === id).length;
  const write = (fn) => update((c) => { c.stages = fn([...(c.stages || [])]); });
  return (
    <div className="max-w-2xl">
      <p className="mb-4 text-sm text-muted">La barre de progression du quiz a un segment par partie, dans cet ordre. Chaque étape appartient à une partie (réglée dans l'étape).</p>
      <ul className="card divide-y divide-line">
        {stages.map((s, i) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <span className="w-6 text-center text-sm font-semibold text-muted">{i + 1}</span>
            <input aria-label={`Nom de la partie ${i + 1}`} className="input min-w-40 flex-1" value={s.label || ''}
              onChange={(e) => write((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <span className="w-24 text-sm text-muted">{plural(count(s.id), 'étape', 'étapes')}</span>
            <Button variant="ghost" size="sm" icon="arrow-up" aria-label="Monter" disabled={i === 0} onClick={() => write((l) => { l.splice(i - 1, 0, l.splice(i, 1)[0]); return l; })} />
            <Button variant="ghost" size="sm" icon="arrow-down" aria-label="Descendre" disabled={i === stages.length - 1} onClick={() => write((l) => { l.splice(i + 1, 0, l.splice(i, 1)[0]); return l; })} />
            <Button variant="ghost" size="sm" icon="trash" aria-label={`Supprimer la partie ${i + 1}`} disabled={count(s.id) > 0}
              title={count(s.id) > 0 ? 'Déplacez d\'abord ses étapes dans une autre partie' : 'Supprimer'} onClick={() => write((l) => l.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" icon="plus" className="mt-3"
        onClick={() => write((l) => [...l, { id: makeId('partie', new Set(l.map((x) => x.id)), 'partie'), label: 'Nouvelle partie' }])}>Ajouter une partie</Button>
    </div>
  );
}

/** Errors, warnings, and the whole conversation on one page: each step, its answers and where they lead. */
function CheckView({ config, result, onGo }) {
  const byId = new Map(config.nodes.map((n) => [n.id, n]));
  const answers = config.nodes.reduce((t, n) => t + (n.choices || []).length, 0);
  const ends = config.nodes.filter((n) => n.end).length;
  const Item = ({ message, tone }) => {
    const id = stepOfMessage(message);
    return (
      <li className="flex items-start gap-2 text-sm">
        <Icon name={tone === 'error' ? 'alert' : 'info'} size={16} className={`mt-0.5 shrink-0 ${tone === 'error' ? 'text-danger' : 'text-warning'}`} />
        <span className="flex-1">{message}</span>
        {id && byId.has(id) && <Button variant="ghost" size="sm" onClick={() => onGo(id)}>Ouvrir</Button>}
      </li>
    );
  };
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">{plural(config.nodes.length, 'étape', 'étapes')} · {plural(answers, 'réponse', 'réponses')} · {plural(ends, 'étape de fin', 'étapes de fin')}</p>
      {result.errors.length === 0 && result.warnings.length === 0 && <Notice tone="success">Aucun problème détecté : chaque étape existe, chaque réponse mène quelque part et chaque étape est accessible.</Notice>}
      {result.errors.length > 0 && (
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 font-semibold">{plural(result.errors.length, 'erreur', 'erreurs')} à corriger avant d'enregistrer</h2>
          <ul className="space-y-2">{result.errors.map((m, i) => <Item key={i} message={m} tone="error" />)}</ul>
        </section>
      )}
      {result.warnings.length > 0 && (
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 font-semibold">{plural(result.warnings.length, 'point', 'points')} à vérifier</h2>
          <ul className="space-y-2">{result.warnings.map((m, i) => <Item key={i} message={m} tone="warning" />)}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-1 text-lg font-semibold">Plan de la conversation</h2>
        <p className="mb-4 text-sm text-muted">Chaque étape et l'étape où mène chacune de ses réponses. Les conditions ne sont pas prises en compte ici : essayez les parcours avec « Tester ».</p>
        {stepsByStage(config).map((g) => (
          <div key={g.stage?.id || '_none'} className="mb-6">
            <p className="eyebrow mb-2">{g.stage ? plain(g.stage.label) : 'Sans partie'}</p>
            <ul className="card divide-y divide-line">
              {g.steps.map((n) => (
                <li key={n.id} className="px-4 py-3">
                  <button type="button" className="font-semibold hover:text-link" onClick={() => onGo(n.id)}>{stepName(n)}</button>
                  {config.start === n.id && <span className="pill pill-green ml-2">Départ</span>}
                  {n.end && <span className="pill pill-flame ml-2">Fin</span>}
                  {n.ask && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{plain(n.ask)}</p>}
                  <ul className="mt-2 space-y-1">
                    {(n.choices || []).map((c, i) => (
                      <li key={c.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-semibold text-muted">{String.fromCharCode(65 + i)}</span>
                        <span className="min-w-0 max-w-xl truncate">{plain(c.label)}</span>
                        <Icon name="arrow-right" size={14} className="self-center text-muted" />
                        {byId.has(c.next) ? <button type="button" className="text-link hover:underline" onClick={() => onGo(c.next)}>{stepName(byId.get(c.next))}</button> : <span className="text-danger">« {c.next} » manquante</span>}
                        {c.if && <span className="pill pill-orange !h-5">sous condition</span>}
                      </li>
                    ))}
                    {n.next && (
                      <li className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
                        <span>{(n.choices || []).length ? 'Sinon' : n.nextLabel || 'Continuer'}</span>
                        <Icon name="arrow-right" size={14} className="self-center" />
                        {byId.has(n.next) ? <button type="button" className="text-link hover:underline" onClick={() => onGo(n.next)}>{stepName(byId.get(n.next))}</button> : <span className="text-danger">« {n.next} » manquante</span>}
                      </li>
                    )}
                    {(n.redirects || []).map((r, i) => (
                      <li key={`r${i}`} className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
                        <span>Renvoi {i + 1}</span>
                        <Icon name="arrow-right" size={14} className="self-center" />
                        {byId.has(r.go) ? <button type="button" className="text-link hover:underline" onClick={() => onGo(r.go)}>{stepName(byId.get(r.go))}</button> : <span className="text-danger">« {r.go} » manquante</span>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

function HistoryView({ slug, flow, pageBase, dirty, onLoad }) {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api(`/admin/flows/${slug}/revisions`).then((d) => d.revisions), [slug, flow.revision]);
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(0);
  const fetchRevision = async (r) => {
    setBusy(r.id);
    try { return (await api(`/admin/flows/${slug}/revisions/${r.id}`)).revision; } catch (e) { toast(e.message, 'error'); return null; } finally { setBusy(0); }
  };
  const load = async (r) => {
    const rev = await fetchRevision(r);
    if (rev) onLoad(rev.config, fmtDateTime(rev.created_at));
  };
  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-sm text-muted">Chaque enregistrement est conservé. Chargez une version dans l'éditeur pour la revoir ou la tester, puis enregistrez-la pour la rétablir.</p>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data && (
        <ul className="card divide-y divide-line">
          {data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {fmtDateTime(r.created_at)}
                  {r.id === flow.revision && <span className="pill pill-green ml-2">Publiée</span>}
                </p>
                <p className="text-sm text-muted">{[r.author || 'Import', r.note, `${(Math.round(r.size / 100) / 10).toLocaleString('fr-FR')} ko`].filter(Boolean).join(' · ')}</p>
              </div>
              <Button variant="ghost" size="sm" icon="download" aria-label="Télécharger en JSON" title="Télécharger en JSON"
                onClick={async () => { const rev = await fetchRevision(r); if (rev) downloadJson(withSiteImages(rev.config, pageBase), `${slug}-${rev.created_at.slice(0, 16).replace(/[:T]/g, '-')}.json`); }} />
              <Button variant="secondary" size="sm" busy={busy === r.id} onClick={() => (dirty ? setAsking(r) : load(r))}>Charger</Button>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!asking} onClose={() => setAsking(null)} title="Remplacer le brouillon" tone="danger" confirmLabel="Remplacer"
        onConfirm={() => { const r = asking; setAsking(null); load(r); }}>
        <p>Vos modifications non enregistrées seront remplacées par la version du {fmtDateTime(asking?.created_at)}.</p>
      </Confirm>
    </div>
  );
}

function JsonView({ draft, slug, pageBase, onApply }) {
  const [text, setText] = useState(() => JSON.stringify(draft, null, 2));
  const [error, setError] = useState('');
  useEffect(() => { setText(JSON.stringify(draft, null, 2)); }, [draft]);
  const apply = (raw) => {
    setError('');
    let c;
    try { c = JSON.parse(raw); } catch (e) { setError(`JSON invalide : ${e.message}`); return; }
    const { errors } = check(c);
    if (errors.length) { setError(`${plural(errors.length, 'erreur', 'erreurs')} : ${errors.slice(0, 3).join(' ')}`); return; }
    onApply(c);
  };
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-muted">Le script complet, pour l'enregistrer ailleurs ou le modifier en une fois. Le format est décrit dans le fichier flow-engine.js de la page. Pour copier la conversation : téléchargez-le, puis « Nouvelle conversation », « Fichier JSON ».</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon="download" onClick={() => downloadJson(withSiteImages(draft, pageBase), `${slug}.json`)}>Télécharger le brouillon</Button>
        <label className="btn btn-secondary cursor-pointer">
          <Icon name="upload" size={18} />Importer un fichier
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) apply(await f.text()); }} />
        </label>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <textarea aria-label="Script JSON" className="input min-h-[32rem] font-mono text-xs" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
      <Button onClick={() => apply(text)} disabled={text === JSON.stringify(draft, null, 2)}>Appliquer au brouillon</Button>
    </div>
  );
}
