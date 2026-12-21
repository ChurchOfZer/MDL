import { useEffect, useState } from 'react';
import { assetUrl } from '../../lib/api.js';
import { STEP_ID, makeId, plain, referencesTo } from '../../lib/flows.js';
import { Button, Confirm, Field, Notice, Switch, useToast } from '../../components/ui.jsx';
import { uploadImage } from '../../components/MarkdownEditor.jsx';
import { Icon } from '../../components/Icon.jsx';

/*
  Pieces of the conversation editor (Gestion › Conversations › one conversation): a step and everything in it.
  Every component gets a value and an onChange that receives the new value; nothing here talks to the API
  except image uploads.
*/

const move = (list, i, delta) => {
  const next = [...list];
  next.splice(i + delta, 0, next.splice(i, 1)[0]);
  return next;
};
const letter = (i) => String.fromCharCode(65 + i);
const stepName = (n) => (n ? n.label || n.id : '');

const MD_HINT = '*italique*, **gras**, [lien](https://…), {{variable}} pour la valeur d\'une variable.';

function MiniButton({ icon, label, onClick, disabled, tone }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label}
      className={`flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent ${tone === 'danger' ? 'hover:!text-danger' : ''}`}>
      <Icon name={icon} size={16} />
    </button>
  );
}

function Section({ title, hint, children, actions, id }) {
  return (
    <section className="card p-4 sm:p-5" aria-labelledby={id}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={id} className="text-base font-semibold">{title}</h3>
          {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A select of the steps, grouped by part. `allowNone` adds an empty choice; `onNew` adds "Nouvelle étape…". */
export function StepSelect({ id, value, onChange, config, allowNone, noneLabel = '— Aucune —', onNew, className = '' }) {
  const stages = config.stages || [];
  const groups = [...stages.map((s) => ({ label: plain(s.label), steps: config.nodes.filter((n) => n.stage === s.id) })),
    { label: 'Sans partie', steps: config.nodes.filter((n) => !stages.some((s) => s.id === n.stage)) }].filter((g) => g.steps.length);
  const missing = value && !config.nodes.some((n) => n.id === value);
  return (
    <select id={id} className={`input ${className}`} value={value ?? ''} aria-invalid={missing || (!allowNone && !value) ? 'true' : undefined}
      onChange={(e) => {
        if (e.target.value === '__new__') onNew();
        else onChange(e.target.value || undefined);
      }}>
      {(allowNone || !value) && <option value="">{allowNone ? noneLabel : '— Choisir une étape —'}</option>}
      {missing && <option value={value}>« {value} » (n'existe pas)</option>}
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.steps.map((n) => <option key={n.id} value={n.id}>{stepName(n)}{n.end ? ' (fin)' : ''}</option>)}
        </optgroup>
      ))}
      {onNew && <option value="__new__">+ Nouvelle étape…</option>}
    </select>
  );
}

/** Conditions that must all hold. `value` is a list or undefined (no condition). */
export function ConditionsEditor({ id, value, onChange, config, variables, here }) {
  const list = Array.isArray(value) ? value : [];
  const set = (i, c) => onChange(list.map((x, j) => (j === i ? c : x)));
  const kind = (c) => (typeof c.visits === 'string' ? 'visits' : c.not ? 'not' : 'var');
  return (
    <div className="rounded-xl bg-sunken/60 p-3">
      <p className="mb-2 text-sm font-semibold">Seulement si {list.length > 1 ? 'toutes ces conditions sont remplies' : 'cette condition est remplie'} :</p>
      <ul className="space-y-2">
        {list.map((c, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <select aria-label={`Type de la condition ${i + 1}`} className="input !w-auto" value={kind(c)}
              onChange={(e) => {
                const k = e.target.value;
                if (k === 'visits') set(i, { visits: here || config.start, min: 2 });
                else set(i, { var: c.var || variables[0] || '', ...(k === 'not' ? { not: true } : {}) });
              }}>
              <option value="var">La variable est définie</option>
              <option value="not">La variable n'est pas définie</option>
              <option value="visits">Nombre de passages par une étape</option>
            </select>
            {kind(c) !== 'visits' ? (
              <input aria-label={`Variable de la condition ${i + 1}`} className="input !w-48" list={`${id}-vars`} value={c.var || ''} placeholder="nom_de_variable"
                onChange={(e) => set(i, { ...c, var: e.target.value.replace(/[^\w-]/g, '') })} aria-invalid={!c.var ? 'true' : undefined} />
            ) : (
              <>
                <StepSelect id={`${id}-step-${i}`} value={c.visits} config={config} className="!w-auto max-w-64" onChange={(v) => set(i, { ...c, visits: v })} />
                <label className="flex items-center gap-1.5 text-sm">au moins
                  <input type="number" min="0" className="input !w-20 tabular-nums" value={c.min ?? ''} placeholder="—"
                    onChange={(e) => { const { min, ...rest } = c; set(i, e.target.value === '' ? rest : { ...rest, min: Number(e.target.value) }); }} />
                </label>
                <label className="flex items-center gap-1.5 text-sm">au plus
                  <input type="number" min="0" className="input !w-20 tabular-nums" value={c.max ?? ''} placeholder="—"
                    onChange={(e) => { const { max, ...rest } = c; set(i, e.target.value === '' ? rest : { ...rest, max: Number(e.target.value) }); }} />
                </label>
              </>
            )}
            <MiniButton icon="x" label={`Retirer la condition ${i + 1}`} onClick={() => { const next = list.filter((_, j) => j !== i); onChange(next.length ? next : undefined); }} />
          </li>
        ))}
      </ul>
      <datalist id={`${id}-vars`}>{variables.map((v) => <option key={v} value={v} />)}</datalist>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" icon="plus" onClick={() => onChange([...list, { var: variables[0] || '' }])}>Ajouter une condition</Button>
        {list.length === 0 && <Button variant="ghost" size="sm" icon="x" onClick={() => onChange(undefined)}>Pas de condition</Button>}
      </div>
      <p className="hint">Un passage compte chaque arrivée sur l'étape, celle en cours comprise : « au moins 2 » veut dire « à partir du deuxième passage ».</p>
    </div>
  );
}

/** Variables set when an answer is chosen: {name: true | false | "text"}. */
export function VarsEditor({ id, value, onChange, variables }) {
  const rows = Object.entries(value || {});
  const write = (next) => onChange(next.length ? Object.fromEntries(next) : undefined);
  const kind = (v) => (v === true ? 'true' : v === false || v === null || v === '' ? 'false' : 'text');
  return (
    <div>
      <ul className="space-y-2">
        {rows.map(([k, v], i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <input aria-label={`Nom de la variable ${i + 1}`} className="input !w-44" list={`${id}-vars`} value={k} placeholder="nom_de_variable"
              onChange={(e) => write(rows.map((r, j) => (j === i ? [e.target.value.replace(/[^\w-]/g, ''), r[1]] : r)))} aria-invalid={!k ? 'true' : undefined} />
            <select aria-label={`Valeur de la variable ${i + 1}`} className="input !w-auto" value={kind(v)}
              onChange={(e) => write(rows.map((r, j) => (j === i ? [r[0], { true: true, false: false, text: '' + (typeof v === 'string' ? v : '') }[e.target.value]] : r)))}>
              <option value="true">devient définie</option>
              <option value="false">est effacée</option>
              <option value="text">prend le texte…</option>
            </select>
            {kind(v) === 'text' && (
              <input aria-label={`Texte de la variable ${i + 1}`} className="input min-w-40 flex-1" value={v} placeholder="les subventions aux entreprises"
                onChange={(e) => write(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))} />
            )}
            <MiniButton icon="x" label={`Retirer la variable ${i + 1}`} onClick={() => write(rows.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <datalist id={`${id}-vars`}>{variables.map((v) => <option key={v} value={v} />)}</datalist>
      <Button variant="ghost" size="sm" icon="plus" className="mt-1" onClick={() => write([...rows, ['', true]])}>Ajouter une variable</Button>
    </div>
  );
}

/** Text blocks shown by the bot: text, quotation or image, each with optional conditions. */
export function BlocksEditor({ id, value, onChange, config, variables, here, pageBase, label = 'bloc' }) {
  const toast = useToast();
  const list = Array.isArray(value) ? value : [];
  const [uploading, setUploading] = useState(-1);
  const write = (next) => onChange(next.length ? next : undefined);
  const set = (i, b) => write(list.map((x, j) => (j === i ? b : x)));
  const typeOf = (b) => (typeof b.image === 'string' ? 'image' : typeof b.quote === 'string' ? 'quote' : 'text');
  const NAMES = { text: 'Texte', quote: 'Citation', image: 'Image' };
  const imageSrc = (src) => { try { return new URL(src, pageBase).href; } catch { return ''; } };

  const upload = async (i, file) => {
    if (!file) return;
    setUploading(i);
    try {
      // Stored as a path from the site root, so the quiz page (in its own folder) finds it too.
      const url = new URL(assetUrl(await uploadImage(file)), window.location.origin).pathname;
      set(i, { ...list[i], image: url });
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUploading(-1);
    }
  };

  return (
    <div className="space-y-3">
      {list.map((b, i) => {
        const t = typeOf(b);
        const bid = `${id}-${i}`;
        return (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="pill pill-neutral">{NAMES[t]} {i + 1}</span>
              {b.if && <span className="pill pill-orange">Sous condition</span>}
              <div className="ml-auto flex">
                <MiniButton icon="target" label={b.if ? 'Retirer les conditions' : 'Afficher seulement sous condition'} onClick={() => { const { if: _, ...rest } = b; set(i, b.if ? rest : { ...b, if: [{ var: variables[0] || '' }] }); }} />
                <MiniButton icon="arrow-up" label="Monter" disabled={i === 0} onClick={() => write(move(list, i, -1))} />
                <MiniButton icon="arrow-down" label="Descendre" disabled={i === list.length - 1} onClick={() => write(move(list, i, 1))} />
                <MiniButton icon="trash" tone="danger" label={`Supprimer ce ${label}`} onClick={() => write(list.filter((_, j) => j !== i))} />
              </div>
            </div>
            {t === 'text' && (
              <textarea id={bid} aria-label={`${NAMES[t]} ${i + 1}`} className="input" rows={3} value={b.text} onChange={(e) => set(i, { ...b, text: e.target.value })} />
            )}
            {t === 'quote' && (
              <div className="space-y-2">
                <textarea id={bid} aria-label={`Citation ${i + 1}`} className="input" rows={3} value={b.quote} onChange={(e) => set(i, { ...b, quote: e.target.value })} />
                <input aria-label={`Auteur de la citation ${i + 1}`} className="input" placeholder="Auteur (facultatif)" value={b.by || ''}
                  onChange={(e) => { const { by, ...rest } = b; set(i, e.target.value ? { ...rest, by: e.target.value } : rest); }} />
              </div>
            )}
            {t === 'image' && (
              <div className="flex flex-wrap items-start gap-3">
                {b.image && <img src={imageSrc(b.image)} alt="" className="h-20 w-32 shrink-0 rounded-lg border border-line bg-black object-contain" />}
                <div className="min-w-56 flex-1 space-y-2">
                  <div className="flex gap-2">
                    <input id={bid} aria-label={`Adresse de l'image ${i + 1}`} className="input flex-1" placeholder="images/exemple.png ou https://…" value={b.image}
                      onChange={(e) => set(i, { ...b, image: e.target.value })} aria-invalid={!b.image ? 'true' : undefined} />
                    <label className={`btn btn-secondary shrink-0 cursor-pointer ${uploading === i ? 'pointer-events-none opacity-60' : ''}`}>
                      <Icon name="upload" size={18} /><span className="hidden sm:inline">Envoyer</span>
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(i, e.target.files[0])} />
                    </label>
                  </div>
                  <input aria-label={`Description de l'image ${i + 1}`} className="input" placeholder="Description pour les lecteurs d'écran (facultative)" value={b.alt || ''}
                    onChange={(e) => { const { alt, ...rest } = b; set(i, e.target.value ? { ...rest, alt: e.target.value } : rest); }} />
                </div>
              </div>
            )}
            {b.if !== undefined && (
              <div className="mt-2">
                <ConditionsEditor id={`${bid}-if`} value={b.if} config={config} variables={variables} here={here}
                  onChange={(v) => { const { if: _, ...rest } = b; set(i, v ? { ...rest, if: v } : rest); }} />
              </div>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1">
        <Button variant="ghost" size="sm" icon="plus" onClick={() => write([...list, { text: '' }])}>Texte</Button>
        <Button variant="ghost" size="sm" icon="quote" onClick={() => write([...list, { quote: '' }])}>Citation</Button>
        <Button variant="ghost" size="sm" icon="image" onClick={() => write([...list, { image: '' }])}>Image</Button>
      </div>
      {list.length > 0 && <p className="hint !mt-1">{MD_HINT}</p>}
    </div>
  );
}

/** One answer of a step, folded to one line until opened. */
function ChoiceEditor({ step, choice, index, count, open, onToggle, onChange, onMove, onRemove, onDuplicate, onGo, onNewStep, config, variables, pageBase }) {
  const c = choice;
  const cid = `choice-${step.id}-${index}`;
  const target = config.nodes.find((n) => n.id === c.next);
  const patch = (key, v) => { const { [key]: _, ...rest } = c; onChange(v === undefined ? rest : { ...rest, [key]: v }); };
  return (
    <li className={`rounded-xl border ${open ? 'border-line-strong' : 'border-line'}`}>
      <div className="flex items-start gap-2 p-2.5">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${cid}-body`}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-lg p-1 text-left hover:bg-sunken">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sunken text-xs font-bold">{letter(index)}</span>
          <span className="min-w-0 flex-1">
            <span className={`block ${open ? '' : 'line-clamp-2'} text-sm font-medium`}>{plain(c.label) || <em className="text-danger">Réponse sans texte</em>}</span>
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <Icon name="arrow-right" size={14} />
              {target ? stepName(target) : <span className="font-semibold text-danger">{c.next ? `« ${c.next} » n'existe pas` : 'aucune étape choisie'}</span>}
              {c.once && <span className="pill pill-neutral !h-5">une seule fois</span>}
              {c.if && <span className="pill pill-orange !h-5">sous condition</span>}
              {c.set && <span className="pill pill-blue !h-5">variables</span>}
              {c.reply && <span className="pill pill-neutral !h-5">réaction</span>}
            </span>
          </span>
          <Icon name="chevron-down" size={18} className={`mt-1 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <div className="flex shrink-0 flex-col sm:flex-row">
          <MiniButton icon="arrow-up" label="Monter" disabled={index === 0} onClick={() => onMove(-1)} />
          <MiniButton icon="arrow-down" label="Descendre" disabled={index === count - 1} onClick={() => onMove(1)} />
        </div>
      </div>
      {open && (
        <div id={`${cid}-body`} className="space-y-4 border-t border-line p-3 sm:p-4">
          <Field label="Texte de la réponse" htmlFor={`${cid}-label`} hint={MD_HINT}>
            <textarea id={`${cid}-label`} className="input !min-h-16" rows={2} value={c.label || ''} onChange={(e) => onChange({ ...c, label: e.target.value })}
              aria-invalid={!String(c.label || '').trim() ? 'true' : undefined} />
          </Field>
          <Field label="Mène à l'étape" htmlFor={`${cid}-next`}>
            <div className="flex gap-2">
              <StepSelect id={`${cid}-next`} value={c.next} config={config} className="flex-1" onChange={(v) => onChange({ ...c, next: v })}
                onNew={() => onChange({ ...c, next: onNewStep(plain(c.label).slice(0, 60)) })} />
              {target && <Button variant="secondary" icon="arrow-right" onClick={() => onGo(target.id)} title="Ouvrir cette étape" aria-label="Ouvrir cette étape" />}
            </div>
          </Field>
          <Switch id={`${cid}-once`} checked={!!c.once} onChange={(v) => patch('once', v ? true : undefined)} label="Une seule fois"
            description="La réponse disparaît quand le visiteur revient sur l'étape après l'avoir choisie." />
          <div>
            <p className="label">Réaction du bot à cette réponse</p>
            <p className="hint !mt-0 mb-2">Affichée en haut de l'étape suivante, avant son propre texte.</p>
            <BlocksEditor id={`${cid}-reply`} value={c.reply} onChange={(v) => patch('reply', v)} config={config} variables={variables} here={step.id} pageBase={pageBase} />
          </div>
          <div>
            <p className="label">Variables</p>
            <p className="hint !mt-0 mb-2">Retenues pour la suite : une condition peut les tester, et un texte peut afficher leur valeur avec {'{{nom}}'}.</p>
            <VarsEditor id={`${cid}-set`} value={c.set} onChange={(v) => patch('set', v)} variables={variables} />
          </div>
          {c.if !== undefined
            ? <ConditionsEditor id={`${cid}-if`} value={c.if} onChange={(v) => patch('if', v)} config={config} variables={variables} here={step.id} />
            : <Button variant="ghost" size="sm" icon="target" onClick={() => patch('if', [{ var: variables[0] || '' }])}>Proposer cette réponse seulement sous condition</Button>}
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-muted">Identifiant et actions</summary>
            <div className="mt-3 space-y-3">
              <Field label="Identifiant de la réponse" htmlFor={`${cid}-id`} hint="Sert à retrouver le parcours des visiteurs : le changer les fait reprendre un peu plus tôt.">
                <input id={`${cid}-id`} className="input" value={c.id} onChange={(e) => onChange({ ...c, id: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                  aria-invalid={!c.id ? 'true' : undefined} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon="copy" onClick={onDuplicate}>Dupliquer</Button>
                <Button variant="danger-soft" size="sm" icon="trash" onClick={onRemove}>Supprimer la réponse</Button>
              </div>
            </div>
          </details>
        </div>
      )}
    </li>
  );
}

/** Everything about one step. */
export function StepEditor({ config, step, problems, onChange, onRename, onRemove, onGo, onNewStep, onSetStart, variables, pageBase }) {
  const toast = useToast();
  const [open, setOpen] = useState(() => new Set());
  const [newId, setNewId] = useState(step.id);
  const [askDelete, setAskDelete] = useState(false);
  useEffect(() => { setNewId(step.id); setOpen(new Set()); }, [step.id]);

  const s = step;
  const sid = `step-${s.id}`;
  const patch = (key, v) => { const { [key]: _, ...rest } = s; onChange(v === undefined || v === '' ? rest : { ...rest, [key]: v }); };
  const choices = s.choices || [];
  const setChoices = (list) => patch('choices', list.length ? list : undefined);
  const refs = referencesTo(config, s.id);
  const incoming = refs.filter((r) => r.kind !== 'condition' && r.kind !== 'start');
  const toggle = (i) => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const idTaken = newId !== s.id && config.nodes.some((n) => n.id === newId);
  const idOk = STEP_ID.test(newId) && !idTaken;

  const addChoice = () => {
    const id = makeId('reponse', new Set(choices.map((c) => c.id)), 'reponse');
    setChoices([...choices, { id, label: '', next: undefined, once: true }]);
    setOpen((o) => new Set(o).add(choices.length));
  };

  return (
    <div className="space-y-4">
      {problems.length > 0 && (
        <Notice tone={problems.some((p) => p.error) ? 'error' : 'warning'} title={problems.some((p) => p.error) ? 'À corriger avant d\'enregistrer' : 'À vérifier'}>
          <ul className="list-disc space-y-0.5 pl-5">{problems.map((p, i) => <li key={i}>{p.message}</li>)}</ul>
        </Notice>
      )}

      <Section id={`${sid}-id`} title="L'étape" actions={
        <div className="flex flex-wrap gap-1.5">
          {config.start === s.id && <span className="pill pill-green">Départ</span>}
          {s.end && <span className="pill pill-flame">Fin</span>}
        </div>
      }>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Titre" htmlFor={`${sid}-label`} hint="Pour s'y retrouver dans l'éditeur ; affiché dans « Votre parcours » si l'étape n'a pas de question.">
            <input id={`${sid}-label`} className="input" value={s.label || ''} onChange={(e) => patch('label', e.target.value)} />
          </Field>
          <Field label="Partie" htmlFor={`${sid}-stage`} hint="La barre de progression du quiz montre la partie en cours.">
            <select id={`${sid}-stage`} className="input" value={s.stage || ''} onChange={(e) => patch('stage', e.target.value)}>
              <option value="">— Aucune —</option>
              {(config.stages || []).map((st) => <option key={st.id} value={st.id}>{plain(st.label)}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <Switch id={`${sid}-start`} checked={config.start === s.id} disabled={config.start === s.id} onChange={() => onSetStart(s.id)}
            label="Étape de départ" description={config.start === s.id ? 'La conversation commence ici.' : 'Faire commencer la conversation ici.'} />
          <Switch id={`${sid}-end`} checked={!!s.end} onChange={(v) => patch('end', v ? true : undefined)}
            label="Étape de fin" description="Affiche la page de fin : titre, texte, partage et lien vers la suite." />
        </div>
        {s.end && (
          <Field className="mt-4" label="Titre de la page de fin" htmlFor={`${sid}-title`}>
            <input id={`${sid}-title`} className="input" value={s.title || ''} onChange={(e) => patch('title', e.target.value)} placeholder="Merci d'avoir participé." />
          </Field>
        )}
      </Section>

      <Section id={`${sid}-say`} title="Ce que dit le bot" hint="Affiché au-dessus de la question, après la réaction à la réponse précédente.">
        <BlocksEditor id={`${sid}-say`} value={s.say} onChange={(v) => patch('say', v)} config={config} variables={variables} here={s.id} pageBase={pageBase} />
        <details className="mt-4" open={!!s.sayAgain}>
          <summary className="cursor-pointer text-sm font-semibold text-muted">Texte différent quand le visiteur revient sur l'étape</summary>
          <div className="mt-3">
            <BlocksEditor id={`${sid}-again`} value={s.sayAgain} onChange={(v) => patch('sayAgain', v)} config={config} variables={variables} here={s.id} pageBase={pageBase} />
          </div>
        </details>
      </Section>

      {!s.end && (
        <Section id={`${sid}-ask`} title="Question" hint="Sans question, une étape avec une seule suite s'affiche avec un simple bouton « Continuer ».">
          <textarea id={`${sid}-ask-input`} aria-label="Question" className="input !min-h-16" rows={2} value={s.ask || ''} onChange={(e) => patch('ask', e.target.value)} />
          <Field className="mt-3" label="Question quand le visiteur revient (facultative)" htmlFor={`${sid}-askagain`}>
            <textarea id={`${sid}-askagain`} className="input !min-h-16" rows={2} value={s.askAgain || ''} onChange={(e) => patch('askAgain', e.target.value)} />
          </Field>
        </Section>
      )}

      {!s.end && (
        <Section id={`${sid}-choices`} title={`Réponses (${choices.length})`} hint="Dans l'ordre d'affichage. Chaque réponse mène à une étape."
          actions={choices.length > 1 && <Button variant="ghost" size="sm" onClick={() => setOpen(open.size ? new Set() : new Set(choices.map((_, i) => i)))}>{open.size ? 'Tout replier' : 'Tout déplier'}</Button>}>
          {choices.length > 0 && (
            <ul className="space-y-2">
              {choices.map((c, i) => (
                <ChoiceEditor key={`${c.id}-${i}`} step={s} choice={c} index={i} count={choices.length} open={open.has(i)} onToggle={() => toggle(i)}
                  config={config} variables={variables} pageBase={pageBase} onGo={onGo} onNewStep={onNewStep}
                  onChange={(nc) => setChoices(choices.map((x, j) => (j === i ? nc : x)))}
                  onMove={(d) => { setChoices(move(choices, i, d)); setOpen(new Set()); }}
                  onRemove={() => { setChoices(choices.filter((_, j) => j !== i)); setOpen(new Set()); }}
                  onDuplicate={() => {
                    const id = makeId(c.id, new Set(choices.map((x) => x.id)), 'reponse');
                    setChoices([...choices.slice(0, i + 1), { ...structuredClone(c), id }, ...choices.slice(i + 1)]);
                    setOpen(new Set([i + 1]));
                  }} />
              ))}
            </ul>
          )}
          <Button variant="secondary" size="sm" icon="plus" className="mt-3" onClick={addChoice}>Ajouter une réponse</Button>
        </Section>
      )}

      {!s.end && (
        <Section id={`${sid}-next`} title="Quand aucune réponse n'est proposée"
          hint="Par exemple quand toutes ont déjà été choisies, ou qu'aucune n'a sa condition remplie : le visiteur voit alors un bouton qui mène à cette étape.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Étape suivante" htmlFor={`${sid}-nextstep`}>
              <div className="flex gap-2">
                <StepSelect id={`${sid}-nextstep`} value={s.next} config={config} allowNone noneLabel="— Aucune (la conversation s'arrête) —" className="flex-1"
                  onChange={(v) => patch('next', v)} onNew={() => patch('next', onNewStep(''))} />
                {s.next && config.nodes.some((n) => n.id === s.next) && <Button variant="secondary" icon="arrow-right" onClick={() => onGo(s.next)} title="Ouvrir cette étape" aria-label="Ouvrir cette étape" />}
              </div>
            </Field>
            {s.next && (
              <Field label="Texte du bouton" htmlFor={`${sid}-nextlabel`}>
                <input id={`${sid}-nextlabel`} className="input" value={s.nextLabel || ''} placeholder="Continuer" onChange={(e) => patch('nextLabel', e.target.value)} />
              </Field>
            )}
          </div>
        </Section>
      )}

      <Section id={`${sid}-redirects`} title="Renvois automatiques"
        hint="Vérifiés à l'arrivée sur l'étape, dans l'ordre : le premier dont les conditions sont remplies envoie le visiteur à une autre étape, sans afficher celle-ci.">
        {(s.redirects || []).length > 0 && (
          <ul className="space-y-3">
            {s.redirects.map((r, i) => (
              <li key={i} className="rounded-xl border border-line p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">Renvoi {i + 1} : aller à</span>
                  <StepSelect id={`${sid}-redirect-${i}`} value={r.go} config={config} className="!w-auto min-w-48 flex-1"
                    onChange={(v) => patch('redirects', s.redirects.map((x, j) => (j === i ? { ...x, go: v } : x)))} />
                  <MiniButton icon="trash" tone="danger" label={`Supprimer le renvoi ${i + 1}`}
                    onClick={() => { const next = s.redirects.filter((_, j) => j !== i); patch('redirects', next.length ? next : undefined); }} />
                </div>
                <ConditionsEditor id={`${sid}-redirect-${i}-if`} value={r.if || []} config={config} variables={variables} here={s.id}
                  onChange={(v) => patch('redirects', s.redirects.map((x, j) => { if (j !== i) return x; const { if: _, ...rest } = x; return v ? { ...rest, if: v } : rest; }))} />
              </li>
            ))}
          </ul>
        )}
        <Button variant="ghost" size="sm" icon="plus" className="mt-2"
          onClick={() => patch('redirects', [...(s.redirects || []), { if: [{ visits: s.id, min: 2 }], go: config.start }])}>Ajouter un renvoi</Button>
      </Section>

      <Section id={`${sid}-in`} title="Ce qui mène ici" hint={incoming.length ? null : (config.start === s.id ? 'C\'est l\'étape de départ.' : 'Aucune réponse ne mène à cette étape : les visiteurs ne la verront pas.')}>
        {incoming.length > 0 && (
          <ul className="space-y-1">
            {incoming.map((r, i) => (
              <li key={i}>
                <button type="button" className="flex items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-sunken" onClick={() => onGo(r.step)}>
                  <Icon name="arrow-left" size={14} className="shrink-0 text-muted" />{r.text}
                </button>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-muted">Identifiant et suppression</summary>
          <div className="mt-3 space-y-4">
            <Field label="Identifiant de l'étape" htmlFor={`${sid}-newid`}
              error={newId !== s.id && !STEP_ID.test(newId) ? 'Lettres minuscules, chiffres, tirets et soulignés, sans espace.' : idTaken ? 'Une autre étape a déjà cet identifiant.' : ''}
              hint="Renommer met à jour toutes les réponses et conditions qui y renvoient. Les visiteurs en cours de route reprendront un peu plus tôt.">
              <div className="flex gap-2">
                <input id={`${sid}-newid`} className="input flex-1" value={newId} onChange={(e) => setNewId(e.target.value.toLowerCase())} />
                <Button variant="secondary" disabled={newId === s.id || !idOk} onClick={() => { onRename(s.id, newId); toast('Étape renommée'); }}>Renommer</Button>
              </div>
            </Field>
            <div>
              <Button variant="danger-soft" size="sm" icon="trash" onClick={() => setAskDelete(true)}>Supprimer l'étape</Button>
            </div>
          </div>
        </details>
      </Section>

      <Confirm open={askDelete} onClose={() => setAskDelete(false)} title="Supprimer l'étape" tone="danger" confirmLabel="Supprimer"
        onConfirm={() => { setAskDelete(false); onRemove(s.id); }}>
        <p>« {stepName(s)} » sera retirée du brouillon. Rien n'est publié avant d'enregistrer.</p>
        {refs.length > 0 && (
          <>
            <p className="mt-2">Ces éléments y renvoient et seront à corriger avant de pouvoir enregistrer :</p>
            <ul className="mt-1 list-disc pl-5">{refs.slice(0, 8).map((r, i) => <li key={i}>{r.text}</li>)}{refs.length > 8 && <li>et {refs.length - 8} autres</li>}</ul>
          </>
        )}
      </Confirm>
    </div>
  );
}
