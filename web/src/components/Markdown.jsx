import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { BASE, assetUrl } from '../lib/api.js';
import { noBreak } from '../lib/typo.js';

marked.setOptions({ gfm: true, breaks: true });

// External links open in a new tab; everything is sanitized before reaching the page.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && /^https?:/i.test(node.getAttribute('href') || '')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
  if (node.tagName === 'IMG') {
    node.setAttribute('loading', 'lazy');
    // Uploaded images are stored relative to the site folder ("uploads/…").
    if (node.getAttribute('src')) node.setAttribute('src', assetUrl(node.getAttribute('src')));
  }
});

// No orphan quotation marks or punctuation signs; code keeps its exact spaces.
DOMPurify.addHook('uponSanitizeElement', (node) => {
  if (node.nodeType === 3 && !node.parentElement?.closest('pre, code')) {
    const text = noBreak(node.data);
    if (text !== node.data) node.data = text;
  }
});

// A YouTube address alone in its paragraph becomes a player. Runs after the sanitizer (which removes every iframe):
// only the 11-character video id is taken from the text. A link with its own wording stays a link.
const VIDEO = /<p><a [^>]*href="https:\/\/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})(?:[?&][^"]*)?"[^>]*>https?:[^<]*<\/a><\/p>/g;
const withVideos = (html) => html.replace(VIDEO, (_, id) => `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`);

export function Markdown({ source, className = '' }) {
  const navigate = useNavigate();
  const html = useMemo(() => withVideos(DOMPurify.sanitize(marked.parse(source || ''))), [source]);

  // A link to another page of the site (e.g. "/wiki/propriete") opens inside the app instead of reloading it.
  const onClick = (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    const url = new URL(a.getAttribute('href'), window.location.href);
    const base = BASE.replace(/\/$/, '');
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${base}/`)) return;
    const path = url.pathname.slice(base.length);
    // Served outside the app: files, conversation pages and the separate pages in their own folders.
    if (/^\/(api|uploads|conversations|QuizLiberal|TaxerVoler|Naufrages|Guerre)(\/|$)/i.test(path)) return;
    e.preventDefault();
    navigate(path + url.search + url.hash);
  };

  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
  return <div className={`prose-mdl ${className}`} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}
