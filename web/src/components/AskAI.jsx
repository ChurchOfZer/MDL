import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { APPS, EXAMPLES, promptFor } from '../lib/ask.js';
import { Button } from './ui.jsx';
import { Icon } from './Icon.jsx';

const MAX = 500;
/** For links to the form: /conversations#votre-ia. */
export const ASK_ID = 'votre-ia';

/**
 * « Demandez à votre IA »: a question, and one button per AI app. The app opens in a new tab with the question and the
 * addresses of our arguments. The text is copied too, for the apps (or the days) where the question does not show up.
 */
export function AskAI({ className = '' }) {
  const id = useId();
  const section = useRef(null);
  const input = useRef(null);
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState(null); // { error, text }
  const [texts, setTexts] = useState(null);
  const asked = question.trim();
  const site = new URL(import.meta.env.BASE_URL, window.location.origin).href;
  const prompt = asked ? promptFor(asked, texts || [], site) : '';

  // The form appears after the conversations are loaded, too late for the browser to go to it by itself.
  useEffect(() => { if (window.location.hash === `#${ASK_ID}`) section.current?.scrollIntoView(); }, []);

  // To choose which arguments to point to. Without them, the question still goes with the list of all.
  const load = () => { if (!texts) { setTexts([]); api('/arguments/mots').then((d) => setTexts(d.texts), () => {}); } };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      return true;
    } catch {
      return false; // refused by the browser: the text can still be selected below
    }
  };
  const needsQuestion = (event) => {
    if (asked) return false;
    event.preventDefault();
    setStatus({ error: true, text: 'Écrivez d’abord votre question.' });
    input.current?.focus();
    return true;
  };
  const open = (event, name) => {
    if (needsQuestion(event)) return;
    copy().then((ok) => setStatus({ text: ok ? `${name} s’ouvre dans un nouvel onglet. Si votre question n’y apparaît pas, collez-la : le texte est copié.` : `${name} s’ouvre dans un nouvel onglet.` }));
  };
  const copyOnly = async (event) => {
    if (needsQuestion(event)) return;
    const ok = await copy();
    setStatus(ok ? { text: 'Texte copié. Collez-le dans l’IA de votre choix.' } : { error: true, text: 'Copie impossible : ouvrez « Voir le texte envoyé » et copiez-le.' });
  };
  const edit = (text) => { load(); setQuestion(text); setStatus(null); };

  return (
    <section id={ASK_ID} ref={section} className={`card p-5 sm:p-6 ${className}`} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-2xl font-bold">Une question ? Demandez à votre IA</h2>
      <p className="mt-2 text-muted">Elle vous répondra en libertarien, à partir de nos arguments.</p>

      <label htmlFor={`${id}-question`} className="sr-only">Votre question</label>
      <textarea
        id={`${id}-question`} ref={input} className="input mt-4 min-h-20" rows={2} maxLength={MAX} value={question} placeholder={EXAMPLES[0]}
        aria-describedby={`${id}-status`} aria-invalid={status?.error && !asked ? true : undefined} onFocus={load} onChange={(e) => edit(e.target.value)}
      />
      {!asked && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <span className="text-muted">Par exemple :</span>
          {EXAMPLES.map((e) => <button key={e} type="button" className="link text-left" onClick={() => { edit(e); input.current?.focus(); }}>{e.replace(/ \?/, '\u00A0?')}</button>)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {APPS.map(({ name, url }, i) => (
          <a
            key={name} href={asked ? url + encodeURIComponent(prompt) : url.split('?')[0]} target="_blank" rel="noopener noreferrer"
            className={`btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}`} onClick={(e) => open(e, name)}
          >
            {name}<Icon name="external" size={16} />
          </a>
        ))}
        <Button variant="ghost" icon="copy" onClick={copyOnly}>Copier le texte</Button>
      </div>
      <p id={`${id}-status`} role="status" className={status ? `mt-3 text-sm ${status.error ? 'text-danger' : ''}` : ''}>{status?.text}</p>

      {asked && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-link">Voir le texte envoyé</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-sunken p-4 font-sans">{prompt}</pre>
        </details>
      )}
      <p className="mt-3 text-sm text-muted">
        Votre question part chez l’IA que vous choisissez, pas chez nous. Une IA peut se tromper : vérifiez dans <a className="link" href={`${import.meta.env.BASE_URL}arguments`}>nos arguments en texte intégral</a>.
      </p>
    </section>
  );
}
