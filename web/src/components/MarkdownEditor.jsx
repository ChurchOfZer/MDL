import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { Spinner, Tabs, useToast } from './ui.jsx';
import { Markdown } from './Markdown.jsx';
import { Icon } from './Icon.jsx';

/** Sends an image to the server; returns its address ("uploads/…"). */
export async function uploadImage(file) {
  const form = new FormData();
  form.append('file', file);
  return (await api('/admin/uploads', { method: 'POST', form })).url;
}

const TOOLS = [
  { icon: 'heading', label: 'Intertitre', wrap: ['\n## ', ''], line: true },
  { icon: 'bold', label: 'Gras', wrap: ['**', '**'] },
  { icon: 'italic', label: 'Italique', wrap: ['*', '*'] },
  { icon: 'link', label: 'Lien', wrap: ['[', '](https://)'] },
  { icon: 'quote', label: 'Citation', wrap: ['\n> ', ''], line: true },
  { icon: 'list', label: 'Liste', wrap: ['\n- ', ''], line: true },
];

export const toolClass = 'flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink';

/**
 * Markdown text area with a formatting toolbar, image upload (button, drop or paste) and a preview tab.
 * `extraTools(insert)` adds buttons to the toolbar; `insert(before, after, placeholder)` wraps the selection.
 */
export function MarkdownEditor({ id, value, onChange, label, placeholder, error, extraTools, minHeight = 'min-h-[28rem]' }) {
  const toast = useToast();
  const [tab, setTab] = useState('write');
  const [uploading, setUploading] = useState(false);
  const area = useRef(null);
  const imageInput = useRef(null);

  const insert = (before, after = '', fallback = '') => {
    const el = area.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const selected = value.slice(start, end) || fallback;
    onChange(value.slice(0, start) + before + selected + after + value.slice(end));
    requestAnimationFrame(() => {
      if (!area.current) return;
      area.current.focus();
      area.current.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const addImage = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      insert(`\n![${file.name.replace(/\.[^.]+$/, '')}](${await uploadImage(file)})\n`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const dropped = (files, e) => {
    const f = files?.[0];
    if (f?.type.startsWith('image/')) { e.preventDefault(); addImage(f); }
  };

  return (
    <div>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'write', label: 'Écrire' }, { value: 'preview', label: 'Aperçu' }]} />
          {tab === 'write' && (
            <div className="flex flex-wrap gap-0.5">
              {TOOLS.map((t) => (
                <button key={t.icon} type="button" title={t.label} aria-label={t.label} onClick={() => insert(t.wrap[0], t.wrap[1], t.line ? '' : 'texte')} className={toolClass}>
                  <Icon name={t.icon} />
                </button>
              ))}
              <button type="button" title="Insérer une image" aria-label="Insérer une image" onClick={() => imageInput.current.click()} className={toolClass}>
                {uploading ? <Spinner size={16} /> : <Icon name="image" />}
              </button>
              {extraTools?.(insert)}
              <input ref={imageInput} type="file" accept="image/*" className="hidden" onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          )}
        </div>
        {tab === 'write' ? (
          <textarea ref={area} id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
            onDrop={(e) => dropped(e.dataTransfer.files, e)} onPaste={(e) => dropped(e.clipboardData.files, e)}
            className={`block w-full resize-y bg-surface px-5 py-4 font-mono text-[0.9375rem] leading-relaxed text-ink outline-none ${minHeight}`}
            placeholder={placeholder} />
        ) : (
          <div className={`px-5 py-6 ${minHeight}`}>{value.trim() ? <Markdown source={value} /> : <p className="text-muted">Rien à afficher pour l'instant.</p>}</div>
        )}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
