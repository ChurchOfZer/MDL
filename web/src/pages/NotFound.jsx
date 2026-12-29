import { Button } from '../components/ui.jsx';
import { Mark } from '../components/Mark.jsx';
import { useTitle } from '../lib/hooks.js';
import { useLang } from '../lib/lang.jsx';

export default function NotFound({ title: own, children }) {
  const { t, to } = useLang();
  const title = own || t('Page introuvable', 'Page not found');
  useTitle(title);
  return (
    <div className="page flex flex-col items-center py-24 text-center">
      <Mark size={72} />
      <h1 className="mt-6 text-3xl font-bold">{title}</h1>
      <p className="mt-3 max-w-md text-muted">{children || t('Cette adresse ne mène nulle part. Elle a peut-être changé avec la nouvelle version du site.', 'This address leads nowhere. It may have changed with the new version of the site.')}</p>
      <Button to={to('/')} className="mt-8" icon="arrow-left" variant="secondary">{t('Retour à l\'accueil', 'Back to the home page')}</Button>
    </div>
  );
}
