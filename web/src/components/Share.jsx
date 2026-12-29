import { useLang } from '../lib/lang.jsx';

/**
 * « Partager » : links to the social networks. The row itself is public/partager.js, shared with the pages that are not
 * part of this app (conversations, Quiz, Naufrages). path: the page to share, from the root of the site.
 */
export function Share({ path, title, className = '' }) {
  const { lang } = useLang();
  const address = new URL(import.meta.env.BASE_URL + path, window.location.origin).href;
  return <div className={className}><mdl-partage key={lang} adresse={address} titre={title} /></div>;
}
