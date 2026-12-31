import { Link } from 'react-router';
import { api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { fmtDate } from '../lib/format.js';
import { useLang } from '../lib/lang.jsx';
import { Mark } from '../components/Mark.jsx';
import { Button } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Share } from '../components/Share.jsx';

const STEPS = [
  { title: ['Candidature', 'Application'], text: ['Présentez-vous et dites ce qui vous amène. Un membre certifié peut aussi vous coopter.', 'Introduce yourself and say what brings you here. A certified member can also co-opt you.'], levels: { DN: 'beginner', EA: 'beginner' } },
  { title: ['Cooptation', 'Co-optation'], text: ['Les porte-parole examinent votre candidature : elle est acceptée à l\'unanimité.', 'The spokespersons examine your application: it takes a unanimous vote to accept it.'], levels: { DN: 'beginner', EA: 'beginner' } },
  { title: ['Questionnaires', 'Questionnaires'], text: ['Droit Naturel et École Autrichienne : validez « Bases Acquises », puis « Sait Analyser ».', 'Natural Law and Austrian School: pass "Knows the Basics", then "Can Analyze". The questions are in French.'], levels: { DN: 'BA', EA: 'BA' } },
  { title: ['Certification', 'Certification'], text: ['Les deux domaines validés font de vous un membre certifié, qui peut devenir porte-parole.', 'Passing both fields makes you a certified member, who can become a spokesperson.'], levels: { DN: 'SA', EA: 'SA' } },
];

/** A link in the text of the dark banner. `site`: a separate app in its own folder on the server, not a page of this one. */
function Go({ to: path, site, children }) {
  const { to: here } = useLang();
  const to = site ? path : here(path);
  const Tag = site ? 'a' : Link;
  return <Tag {...(site ? { href: to } : { to })} className="font-semibold text-white underline decoration-flame-2 decoration-2 underline-offset-4 hover:decoration-flame-3">{children}</Tag>;
}

function Manifesto() {
  return (
    <>
      <p>En 2012 renaissait une première fois le Mouvement des Libertariens en France, plus de dix ans après sa création par de célèbres pionniers tels que Bertrand Lemennicier. Hélas, il se perdit avec la création du Parti Libertarien.</p>
      <p>En 2026, nous relançons le Mouvement des Libertariens pour contribuer à donner un cadre clair et de référence à la doctrine de la Liberté héritée de ses grands auteurs : Murray Rothbard, <a href="https://bit.ly/hhh-democratie" target="_blank" rel="noopener noreferrer">Hans-Hermann Hoppe</a> et bien d'autres.</p>
      <h3>Motivations</h3>
      <p>La doctrine libertarienne est la seule pensée permettant à tout individu, homme, femme, occidental ou d'autre origine, d'envisager un avenir de Liberté, de Paix et de Prospérité pleines et entières, un réel avenir de Civilisation, sinon pour l'année qui vient, au moins pour ses enfants.</p>
      <p>Malgré des temps qui se troublent, parce que les sombres idées ayant signé le XXᵉ siècle ressurgissent, cette doctrine se développe un peu partout dans le monde. En 2023, l'élection jusqu'alors inimaginable d'un Président de la République se disant libertarien en Argentine a donné un puissant élan de visibilité à notre étiquette. Être « libertarien » est soudain devenu un objet de convoitise, d'étonnement, et de haine, aussi.</p>
      <p>En France, pourtant, si diverses initiatives, groupes et personnalités s'activent à promouvoir nos idées, la constellation libertarienne ne dispose pas de son panache blanc fédérateur : sa flamme n'a aucune Lady Liberty évidente d'où éclairer et guider les esprits neufs qui souhaiteraient nous rejoindre.</p>
      <p><strong>Le Mouvement des Libertariens aspire ainsi à devenir ce phare reconnu des libertariens francophones.</strong></p>
    </>
  );
}

function ManifestoInEnglish() {
  return (
    <>
      <p>In 2012 the Mouvement des Libertariens was reborn a first time in France, more than ten years after it was founded by famous pioneers such as Bertrand Lemennicier. Alas, it lost its way with the creation of the Parti Libertarien.</p>
      <p>In 2026 we are relaunching the Mouvement des Libertariens to help give a clear framework of reference to the doctrine of Liberty inherited from its great authors: Murray Rothbard, <a href="https://bit.ly/hhh-democratie" target="_blank" rel="noopener noreferrer">Hans-Hermann Hoppe</a> and many others.</p>
      <h3>Motivations</h3>
      <p>Libertarian doctrine is the only school of thought that allows every individual, man or woman, Western or of any other origin, to look forward to a future of full and complete Liberty, Peace and Prosperity, a real future of Civilization, if not for the coming year, at least for their children.</p>
      <p>Even as times grow troubled, because the dark ideas that marked the 20th century are resurfacing, this doctrine is spreading almost everywhere in the world. In 2023, the election in Argentina of a president calling himself a libertarian, unimaginable until then, brought our label a powerful surge of visibility. Being a "libertarian" suddenly became an object of envy, of astonishment, and of hatred too.</p>
      <p>In France, however, although various initiatives, groups and public figures are busy promoting our ideas, the libertarian constellation has no white plume to rally behind: its flame has no obvious Lady Liberty from which to light the way and guide the fresh minds who would like to join us.</p>
      <p><strong>The Mouvement des Libertariens thus aspires to become that recognized beacon of French-speaking libertarians.</strong></p>
    </>
  );
}

export default function Home() {
  useTitle('');
  const { lang, en, t, to } = useLang();
  const { user } = useSession();
  const posts = useLoad(() => api(`/posts${en ? '?lang=en' : ''}`).then((d) => d.posts.filter((p) => p.published).slice(0, 3)), [en]);

  return (
    <>
      <section className="relative overflow-hidden bg-brand text-white">
        <div className="page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.2fr_.8fr] lg:py-24">
          <div>
            <p className="eyebrow !text-white/55">{t('Mouvement des Libertariens · relancé en 2026', 'Mouvement des Libertariens · relaunched in 2026')}</p>
            <h1 className="mt-5 text-[2.6rem] font-bold leading-[1.02] sm:text-6xl lg:text-[4.25rem]">
              {t('Le phare des libertariens', 'The beacon of French-speaking')} <span className="bg-gradient-to-r from-flame-1 via-flame-2 to-flame-3 bg-clip-text text-transparent">{t('francophones.', 'libertarians.')}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">
              {t('Un cadre clair et de référence pour la doctrine de la Liberté, héritée de Murray Rothbard, de Hans-Hermann Hoppe et d\'autres grands auteurs.',
                'A clear framework of reference for the doctrine of Liberty, inherited from Murray Rothbard, Hans-Hermann Hoppe and other great authors.')}
            </p>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/75">
              {en
                ? <>Find out where you stand in 64 questions with the <Go to="/QuizLiberal/en/" site>Quiz</Go>, put your objections to the test in the <Go to="/conversations">Conversations</Go>, see in <Go to="/Naufrages/en/" site>Shipwrecks</Go> what politics has cost 197 countries since 1974 and in <Go to="/Guerre/en/" site>Wars</Go> what states have destroyed since 1945, then discover in <Go to="/civilisation">Civilization</Go> what people build without them.</>
                : <>Situez-vous en 64 questions avec le <Go to="/QuizLiberal/" site>Quiz</Go>, mettez vos objections à l'épreuve dans les <Go to="/conversations">Conversations</Go>, mesurez dans <Go to="/Naufrages/" site>Naufrages</Go> ce que la politique a coûté à 197 pays depuis 1974 et dans <Go to="/Guerre/" site>Guerres</Go> ce que les États ont détruit depuis 1945, puis découvrez dans <Go to="/civilisation">Civilisation</Go> ce que les hommes bâtissent sans eux.</>}
            </p>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/75">
              {en
                ? <>To go further: the articles of the <Go to="/blog">Blog</Go>, the classics of the <Go to="/librairie">Library</Go>, the <Go to="/memes">Free Memes</Go> to share, our <Go to="/liens">Links</Go> and the <Go to="/boutique">Shop</Go>.</>
                : <>Pour aller plus loin : les articles du <Go to="/blog">Blog</Go>, les classiques de la <Go to="/librairie">Librairie</Go>, les <Go to="/memes">Mèmes Libres</Go> à partager, nos <Go to="/liens">Liens</Go> et la <Go to="/boutique">Boutique</Go>.</>}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button variant="accent" size="lg" to={to('/commencer')} iconRight="arrow-right">{t('Par où commencer\u00A0?', 'Where to start')}</Button>
              <a href="#manifeste" className="btn btn-on-dark btn-lg">{t('Lire le manifeste', 'Read the manifesto')}</a>
              {user
                ? <Button variant="on-dark" size="lg" to="/espace">{t('Mon espace', 'My space')}</Button>
                : <Button variant="on-dark" size="lg" to="/adherer">{t('Adhérer au mouvement', 'Join the movement')}</Button>}
            </div>
            <Share path={en ? 'en' : ''} title={t('Mouvement des Libertariens : le phare des libertariens francophones', 'Mouvement des Libertariens: the beacon of French-speaking libertarians')} className="mt-8 text-white/75" />
          </div>
          <div className="flex justify-center lg:justify-end">
            <Mark size={null} plate={false} ignite className="w-56 sm:w-72 lg:w-[23rem]" label={t('Insigne du Mouvement des Libertariens', 'Badge of the Mouvement des Libertariens')} />
          </div>
        </div>
        <div className="flame-rule" />
      </section>

      <section id="manifeste" className="page grid gap-10 py-16 sm:py-24 lg:grid-cols-[17rem_1fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">{t('Manifeste', 'Manifesto')}</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{t('Pourquoi un mouvement', 'Why a movement')}</h2>
          <p className="mt-4 text-muted">{t('Radicale, anarchiste et capitaliste à la fois : la doctrine libertarienne mérite un repère fédérateur en France.', 'Radical, anarchist and capitalist all at once: libertarian doctrine deserves a rallying point in France.')}</p>
        </div>
        <div className="prose-mdl">
          {en ? <ManifestoInEnglish /> : <Manifesto />}
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="page py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">{t('Le parcours', 'The path')}</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{t('De la candidature à la certification', 'From application to certification')}</h2>
            <p className="mt-4 text-muted">{t('Votre insigne évolue avec vos niveaux : la moitié haute de chaque anneau correspond au Droit Naturel, la moitié basse à l\'École Autrichienne. Les porte-parole portent l\'insigne entièrement embrasé.',
              'Your badge changes with your levels: the upper half of each ring stands for Natural Law, the lower half for the Austrian School. Spokespersons wear the badge fully ablaze.')}</p>
          </div>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title[0]} className="flex flex-col rounded-2xl border border-line bg-bg p-5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-muted tabular-nums">{t('Étape', 'Step')} {i + 1}</span>
                  <Mark size={44} levels={s.levels} />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{t(...s.title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{t(...s.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {posts.data?.length > 0 && (
        <section className="page py-16 sm:py-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Blog</p>
              <h2 className="mt-3 text-3xl font-bold">{t('Derniers articles', 'Latest articles')}</h2>
            </div>
            <Link to={to('/blog')} className="link hidden text-sm font-semibold sm:inline">{t('Tous les articles', 'All articles')}</Link>
          </div>
          <div className={`mt-8 grid gap-5 ${['', 'md:grid-cols-2 lg:w-2/3', 'md:grid-cols-2', 'md:grid-cols-3'][posts.data.length]}`}>
            {posts.data.map((p) => (
              <Link key={p.id} to={to(`/blog/${p.slug}`)} className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
                {p.cover_url && <img src={assetUrl(p.cover_url)} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />}
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-muted">{fmtDate(p.created_at, lang)}</p>
                  <h3 className="mt-2 text-lg font-semibold group-hover:text-link">{p.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-muted">{p.excerpt}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-link">{t('Lire', 'Read')} <Icon name="arrow-right" size={16} /></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!user && (
        <section className="page pb-4">
          <div className="flex flex-col items-start gap-6 rounded-2xl bg-brand px-6 py-10 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">{t('Prêt à rejoindre le mouvement ?', 'Ready to join the movement?')}</h2>
              <p className="mt-2 text-white/70">{t('La candidature prend deux minutes. Les porte-parole vous répondent par email.', 'Applying takes two minutes. The spokespersons answer by email. The form is in French.')}</p>
            </div>
            <Button variant="accent" size="lg" to="/adherer" iconRight="arrow-right">{t('Déposer ma candidature', 'Apply')}</Button>
          </div>
        </section>
      )}
    </>
  );
}
