/*
 * The cases of the page « Civilisation » (src/pages/Civilisation.jsx). Texts are [French, English].
 *   from, to     years on the timeline; no `to`: still going on. `before`: it began long before the timeline does.
 *   fact         [French figure, what it counts, English figure, what it counts]
 *   what, how    what happened, and how it worked without the state
 *   limits       what an honest opponent would answer: shown in full
 *   model        instead of limits, for a plain business: what it sells and what it lives on
 *   sources      [label, address], each one text or [French, English]; no address: a page of a book
 *   book         a book of the Bibliothèque to read on the subject, by number, or [on the French page, on the English one];
 *                or a book that is not in the Bibliothèque, as an object like those of the API
 *   talk         identifier of the conversation
 *   picks        things to go and see, shown with their picture: { name, news: [French, English] (optional), note, cover, url }
 */
import cortisol from '../assets/cortisol.webp';
import liberteParLeMarche from '../assets/liberte-par-le-marche.webp';
import pornoComa from '../assets/porno-coma.webp';
import tombworm from '../assets/tombworm.webp';

const VOLUNTARY = 'The Voluntary City (Beito, Gordon, Tabarrok)';
const WIKI = 'https://en.wikipedia.org/wiki/';

/** « The Market for Liberty » in French. */
const TANNEHILL_FR = { title: 'La Liberté par le Marché', author: 'Morris et Linda Tannehill, Éditions John Galt', lang: 'fr', cover: liberteParLeMarche, url: 'https://editions-johngalt.com/la-liberte-par-le-marche-morris-et-linda-tannehill/' };

export const THEMES = [
  { id: 'vivre', title: ['Vivre sans maître', 'Living without a master'], lead: ["Des peuples entiers s'en sont passés, parfois pendant des siècles.", 'Whole peoples did without one, sometimes for centuries.'] },
  { id: 'justice', title: ['Justice et sécurité', 'Justice and security'], lead: ["Le domaine « régalien » par excellence. Il a pourtant une longue histoire privée.", 'The state\'s own territory, or so we are told. Yet it has a long private history.'] },
  { id: 'entraide', title: ['Entraide et secours', 'Mutual aid and rescue'], lead: ["La solidarité, quand elle est volontaire, porte son vrai nom.", 'Solidarity, when it is voluntary, deserves its name.'] },
  { id: 'ecole', title: ['École et santé', 'Schools and health'], lead: ["Les parents et les patients n'ont pas attendu les ministères.", 'Parents and patients did not wait for ministries.'] },
  { id: 'services', title: ['Routes, courrier, monnaie', 'Roads, mail, money'], lead: ["« Sans l'État, qui ferait les routes ? » Des gens qui en ont besoin.", '"Without the state, who would build the roads?" People who need them.'] },
  { id: 'villes', title: ['Villes et voisinages', 'Towns and neighbourhoods'], lead: ['Vivre ensemble selon des règles que chacun a signées.', 'Living together under rules that everyone has signed.'] },
  { id: 'commun', title: ['Œuvres communes', 'Works in common'], lead: ["Des biens que tout le monde utilise, et que personne n'est forcé de payer.", 'Things that everyone uses, and that nobody is forced to pay for.'] },
];

export const CASES = [
  {
    id: 'zomia', theme: 'vivre', from: 900, to: 1945, before: true, talk: 'theoreme-regression-politique', book: 25,
    title: ['Zomia, les montagnes insoumises', 'Zomia, the unruled hills'],
    where: ["Hautes terres d'Asie du Sud-Est", 'Highlands of Southeast Asia'], dates: ['Deux millénaires, jusque vers 1945', 'Two millennia, until about 1945'],
    fact: ['2,5 M km²', "de montagnes hors d'atteinte des États", '2.5 M km²', 'of hills beyond the reach of states'],
    what: ["Pendant près de deux mille ans, des peuples des collines ont fui l'impôt, la corvée et la conscription des royaumes des vallées. L'anthropologue James C. Scott y voit un choix, et non un retard.", 'For almost two thousand years, hill peoples fled the taxes, forced labour and conscription of the valley kingdoms. The anthropologist James C. Scott sees this as a choice, not as backwardness.'],
    how: ["Des villages mobiles, des cultures faciles à cacher et difficiles à taxer, comme les tubercules, des chefs sans pouvoir durable. Celui que son chef opprimait partait plus haut.", 'Villages that could move, crops easy to hide and hard to tax, such as root crops, and chiefs with no lasting power. Anyone oppressed by a chief moved further up.'],
    limits: ["Certains de ces peuples razziaient des esclaves. La thèse de Scott reste discutée par d'autres spécialistes de la région.", 'Some of these peoples raided for slaves. Scott\'s thesis is still debated by other specialists of the region.'],
    sources: [['James C. Scott, The Art of Not Being Governed (Yale, 2009)', null]],
  },
  {
    id: 'irlande', theme: 'vivre', from: 900, to: 1607, before: true, talk: 'regalien-monopole', book: 112,
    title: ["L'Irlande médiévale", 'Medieval Ireland'],
    where: ['Irlande', 'Ireland'], dates: ['Du VIIᵉ siècle au début du XVIIᵉ', '7th to early 17th century'],
    fact: ['Mille ans', 'de droit dit par des juristes, sans police', 'A thousand years', 'of law stated by jurists, with no police'],
    what: ["L'Irlande gaélique avait des dizaines de petits rois, mais aucun n'était souverain : la loi ne venait pas d'eux. Elle était l'affaire de juristes de métier, les brehons, qui l'ont mise par écrit dès le VIIᵉ siècle.", 'Gaelic Ireland had dozens of petty kings, but none was sovereign: the law did not come from them. It was the business of professional jurists, the brehons, who put it in writing from the 7th century on.'],
    how: ["Ni police ni huissiers : des garants faisaient tenir parole. Chaque contrat avait les siens, qui devaient faire payer le débiteur, ou payer à sa place. Un tort se réparait par un dédommagement à la victime. Et le roi ne pouvait décider la guerre ou la paix qu'au nom de l'assemblée.", 'No police and no bailiffs: sureties made people keep their word. Each contract had its own, who had to make the debtor pay, or pay instead. A wrong was made good by compensating the victim. And the king could only decide on war or peace on behalf of the assembly.'],
    limits: ["Une société de rangs : le dédommagement dépendait du statut de la victime, et l'esclavage y a duré jusque vers 1200. À partir de 1169, la conquête anglaise a imposé peu à peu sa propre loi, qui a supplanté celle des brehons au XVIIᵉ siècle.", 'A society of ranks: compensation depended on the status of the victim, and slavery lasted until about 1200. From 1169, the English conquest gradually imposed its own law, which replaced that of the brehons in the 17th century.'],
    sources: [['Joseph Peden, Journal of Libertarian Studies, 1977', 'https://mises.org/journal-libertarian-studies/property-rights-celtic-irish-law'], [['Wikipedia, le droit', 'Wikipedia, the law'], `${WIKI}Early_Irish_law`], [['Wikipedia, la société', 'Wikipedia, the society'], `${WIKI}Gaelic_Ireland`]],
  },
  {
    id: 'islande', theme: 'vivre', from: 930, to: 1262, talk: 'regalien-monopole', book: 159,
    title: ["L'Islande médiévale", 'Medieval Iceland'],
    where: ['Islande', 'Iceland'], dates: ['930 – 1262', '930 – 1262'],
    fact: ['332 ans', 'avec des lois, mais ni roi ni police', '332 years', 'with laws, but no king and no police'],
    what: ["Des colons partis de Norvège ont vécu plus de trois siècles sous une loi commune et des tribunaux, sans roi, sans armée et sans pouvoir exécutif.", 'Settlers who had left Norway lived for more than three centuries under a common law and courts, with no king, no army and no executive.'],
    how: ["Chaque homme libre choisissait son chef, le goði, et pouvait en changer. L'assemblée annuelle, l'Althing, disait le droit. La victime faisait exécuter le jugement, et pouvait vendre sa créance à plus fort qu'elle : le pauvre avait donc aussi un défenseur.", 'Every free man chose his chief, the goði, and could change. The yearly assembly, the Althing, stated the law. The victim enforced the judgment, and could sell the claim to someone stronger: so the poor had a champion too.'],
    limits: ["L'esclavage y a existé jusqu'au début du XIIᵉ siècle. Au XIIIᵉ, quelques familles ont accaparé les charges de chef : une guerre civile a suivi, puis la soumission au roi de Norvège.", 'Slavery existed there until the early 12th century. In the 13th, a few families took over the chieftaincies: civil war followed, then submission to the king of Norway.'],
    sources: [['David Friedman, Journal of Legal Studies, 1979', 'http://www.daviddfriedman.com/Academic/Iceland/Iceland.html'], ['Wikipedia', `${WIKI}Icelandic_Commonwealth`]],
  },
  {
    id: 'cospaia', theme: 'vivre', from: 1440, to: 1826, talk: 'taxer-voler', book: [120, 28],
    title: ['Cospaia, la république oubliée', 'Cospaia, the forgotten republic'],
    where: ['Italie centrale', 'Central Italy'], dates: ['1440 – 1826', '1440 – 1826'],
    fact: ['386 ans', "sans impôt, ni armée, ni prison", '386 years', 'with no taxes, no army and no prison'],
    what: ["En 1440, le pape et Florence tracent leur frontière le long d'un ruisseau, sans voir qu'il y en a deux. Entre les deux, environ 250 habitants se déclarent libres, et le restent près de quatre siècles.", 'In 1440, the Pope and Florence drew their border along a stream, without noticing that there were two. Between them, some 250 inhabitants declared themselves free, and remained so for almost four centuries.'],
    how: ["Les anciens et les chefs de famille se réunissaient pour régler les affaires communes. Le village a prospéré en cultivant l'un des premiers tabacs d'Italie, malgré l'interdiction du pape. Sa devise : « Perpetua et firma libertas ».", 'The elders and heads of families met to settle common matters. The village prospered by growing some of the first tobacco in Italy, despite the Pope\'s ban. Its motto: "Perpetua et firma libertas".'],
    limits: ["Un village de 3 km², que ses voisins laissaient en paix. Il était aussi devenu un refuge de contrebandiers, ce qui a servi de motif à son partage en 1826.", 'A village of 3 km², which its neighbours left in peace. It had also become a haven for smugglers, which served as a reason to divide it in 1826.'],
    sources: [['Wikipédia', 'https://fr.wikipedia.org/wiki/R%C3%A9publique_de_Cospaia'], ['Wikipedia', `${WIKI}Republic_of_Cospaia`]],
  },
  {
    id: 'acadie', theme: 'vivre', from: 1650, to: 1755, talk: 'etat-mafia', book: [3, 2],
    title: ["L'Acadie française", 'French Acadia'],
    where: ['Baie de Fundy, Canada', 'Bay of Fundy, Canada'], dates: ['Années 1650 – 1755', '1650s – 1755'],
    fact: ['13 000', 'habitants en 1755, contre 400 en 1671', '13,000', 'inhabitants in 1755, up from 400 in 1671'],
    what: ["Ballottés entre la France et l'Angleterre, les Acadiens se disaient neutres et s'administraient eux-mêmes. Avec leurs voisins, les Mi'kmaq, ils ont choisi le commerce plutôt que la guerre. D'après l'économiste Vincent Geloso, cette société presque sans État vivait mieux que le Québec et rivalisait avec la Nouvelle-Angleterre.", "Tossed between France and England, the Acadians called themselves neutral and ran their own affairs. With their neighbours, the Mi'kmaq, they chose trade over war. According to the economist Vincent Geloso, this society almost without a state lived better than Quebec and rivalled New England."],
    how: ["Ils décidaient par consensus, et la paroisse servait de cadre. Avec des digues bâties en commun, ils ont gagné leurs terres sur la mer au lieu de les prendre aux Mi'kmaq. En 1720, l'officier britannique Paul Mascarene se plaint de ceux des Mines : ils rient des ordres reçus et se conduisent comme s'ils n'obéissaient à « aucun gouvernement ».", 'They decided by consensus, within the parish. With dykes built together, they won their land from the sea instead of taking it from the Mi\'kmaq. In 1720, the British officer Paul Mascarene complained about those of Minas: they laughed at the orders they were sent, and put themselves "upon the footing of obeying no Government".'],
    limits: ["Il y avait des seigneurs et un gouverneur, mais leur autorité pesait peu hors du fort. Une partie des Acadiens a pris les armes dans les guerres entre les deux empires. Et pour Vincent Geloso, une société riche et sans État attire la conquête : à partir de 1755, l'armée britannique a brûlé leurs maisons et déporté environ 10 000 d'entre eux.", 'There were seigneurs and a governor, but their authority carried little weight outside the fort. Some Acadians took up arms in the wars between the two empires. And for Vincent Geloso, a society that is rich and stateless invites conquest: from 1755, the British army burned their houses and deported about 10,000 of them.'],
    sources: [['Rosolino Candela, Vincent Geloso, « Trade or raid », Public Choice, 2021', 'https://link.springer.com/article/10.1007/s11127-020-00853-y'], ['Vincent Geloso, Louis Rouanet, « Ethnogenesis and statelessness », 2023', 'https://link.springer.com/article/10.1007/s10657-023-09767-8'], [['Vincent Geloso sur X, le niveau de vie', 'Vincent Geloso on X, living standards'], 'https://x.com/VincentGeloso/status/2020300787113459958'], [['Vincent Geloso sur X, la conquête', 'Vincent Geloso on X, the conquest'], 'https://x.com/VincentGeloso/status/1516101218266923010'], [["L'Encyclopédie canadienne, l'Acadie", 'The Canadian Encyclopedia, Acadia'], ['https://thecanadianencyclopedia.ca/fr/article/histoire-de-lacadie', 'https://thecanadianencyclopedia.ca/en/article/history-of-acadia']], [["L'Encyclopédie canadienne, la déportation", 'The Canadian Encyclopedia, the deportation'], ['https://thecanadianencyclopedia.ca/fr/article/la-deportation-des-acadiens', 'https://thecanadianencyclopedia.ca/en/article/la-deportation-des-acadiens']], [['Archives de la Nouvelle-Écosse, le rapport de 1720 (PDF, 92 Mo)', 'Nova Scotia Archives, the 1720 report (PDF, 92 MB)'], 'https://archives.novascotia.ca/pdf/library/SelectionsPublicDocumentsNovaScotia-F100N85v1.pdf']],
  },
  {
    id: 'middle-ground', theme: 'vivre', from: 1650, to: 1815, talk: 'argumentation-civilisation', book: [37, 23],
    title: ["Le « Middle Ground »", 'The Middle Ground'],
    where: ['Grands Lacs, Nouvelle-France', 'Great Lakes, New France'], dates: ['1650 – 1815', '1650 – 1815'],
    fact: ['165 ans', "d'accords entre peuples qu'aucun ne dominait", '165 years', 'of agreements between peoples, none of whom ruled the others'],
    what: ["Autour des Grands Lacs, Français et Amérindiens ont vécu, commercé et fondé des familles ensemble, alors qu'aucun ne pouvait imposer sa loi à l'autre.", 'Around the Great Lakes, the French and the Native peoples lived, traded and founded families together, while neither could impose its law on the other.'],
    how: ["Il fallait convaincre : alliances, cadeaux, mariages, et des compensations négociées après un meurtre plutôt qu'une vengeance. L'historien Richard White a donné son nom à ce terrain d'entente.", 'People had to persuade one another: alliances, gifts, marriages, and negotiated compensation after a killing instead of revenge. The historian Richard White gave this common ground its name.'],
    limits: ["Il y a eu des guerres, et des captifs réduits en esclavage. L'équilibre s'est rompu quand un État, les États-Unis, est devenu assez fort pour s'imposer.", 'There were wars, and captives held as slaves. The balance broke when one state, the United States, became strong enough to impose itself.'],
    sources: [['Richard White, The Middle Ground (Cambridge)', 'https://www.cambridge.org/core/books/middle-ground/2AD6238E79D70CA5425BD3646D4B6CA8'], ['Isabelle Falardeau, « Le Middleground » (Néovillage)', 'https://neovillage.org/nouvelles/middleground-la-metisse/']],
  },
  {
    id: 'far-west', theme: 'vivre', from: 1841, to: 1890, talk: 'regalien-monopole', book: 26,
    title: ['Le Far West, le vrai', 'The real Wild West'],
    where: ['Ouest des États-Unis', 'American West'], dates: ['Années 1840 – 1890', '1840s – 1890'],
    fact: ['1866', "première loi minière fédérale, 18 ans après la ruée vers l'or", '1866', 'first federal mining law, 18 years after the gold rush began'],
    what: ["Le cinéma a retenu les duels. Les économistes Terry Anderson et P. J. Hill ont retrouvé surtout des contrats : ceux des convois de pionniers, des camps de mineurs, des éleveurs et des fermiers.", 'The movies kept the gunfights. The economists Terry Anderson and P. J. Hill mostly found contracts: those of the wagon trains, the mining camps, the cattlemen and the farmers.'],
    how: ["Les convois votaient une constitution avant le départ. Les mineurs fixaient la taille des concessions et jugeaient les vols en assemblée. Les associations d'éleveurs tenaient le registre des marques, les clubs de colons celui des terres.", 'Wagon trains adopted a constitution before leaving. Miners set the size of claims and tried thefts in assembly. Cattlemen\'s associations kept the register of brands, and settlers\' claims clubs that of the land.'],
    limits: ["Ces règles liaient les colons entre eux. Les Amérindiens, eux, ont été spoliés, et surtout par l'armée fédérale, comme le montre le même livre. La justice des camps pouvait aussi être expéditive.", 'These rules bound settlers among themselves. The Native peoples were dispossessed, mostly by the federal army, as the same book shows. Camp justice could also be summary.'],
    sources: [["Terry L. Anderson, Peter J. Hill, The Not So Wild, Wild West (Stanford, 2004)", null]],
  },
  {
    id: 'gendarmes-prives', theme: 'justice', from: 1750, to: 1850, talk: 'regalien-monopole', book: 22,
    title: ["Les associations contre le crime", 'The associations against crime'],
    where: ['Angleterre', 'England'], dates: ['1750 – 1850', '1750 – 1850'],
    fact: ['4 000', "associations, peut-être, en un siècle", '4,000', 'associations, perhaps, in a century'],
    what: ["Avant la police publique, des voisins, commerçants et fermiers anglais cotisaient à des « associations pour la poursuite des criminels ».", 'Before the public police, English neighbours, shopkeepers and farmers paid into "associations for the prosecution of felons".'],
    how: ["Une cotisation annuelle payait les avis de recherche, les récompenses, l'avocat et le procès, parfois des patrouilles. À la fois assurance, enquêteur et dissuasion : les membres s'engageaient à poursuivre, sans arrangement avec le voleur.", 'A yearly fee paid for notices, rewards, the lawyer and the trial, sometimes for patrols. Insurance, investigator and deterrent in one: members undertook to prosecute, with no private deal with the thief.'],
    limits: ["Elles passaient par les tribunaux du roi, et servaient d'abord leurs membres. Leur nombre exact est inconnu ; l'historien Mark Koyama en a identifié 534 par leur nom.", 'They went through the king\'s courts, and served their members first. Their exact number is unknown; the historian Mark Koyama has identified 534 by name.'],
    sources: [['Mark Koyama, Journal of Legal Studies, 2012', 'https://mason.gmu.edu/~mkoyama2/About_files/Koyama12b.pdf'], [`Stephen Davies, ${VOLUNTARY}, ch. 7`, null]],
  },
  {
    id: 'arbitrage', theme: 'justice', from: 1923, talk: 'regalien-monopole', book: 21,
    title: ["L'arbitrage commercial", 'Commercial arbitration'],
    where: ['Monde entier', 'Worldwide'], dates: ["Depuis 1923 pour la cour de la CCI", 'Since 1923 for the ICC court'],
    fact: ['299 Md $', "de litiges confiés à la seule CCI", 'US$299 bn', 'in disputes entrusted to the ICC alone'],
    what: ["Quand deux entreprises de pays différents se disputent, elles choisissent souvent un juge privé. La Chambre de commerce internationale (CCI) a reçu 881 affaires en 2025, de 147 pays et territoires.", 'When two companies from different countries fall out, they often choose a private judge. The International Chamber of Commerce (ICC) received 881 cases in 2025, from 147 jurisdictions.'],
    how: ["Le contrat désigne d'avance l'arbitre et la loi. Un arbitre partial ou lent perd ses clients. Les marchands du Moyen Âge réglaient déjà leurs litiges entre eux, dans les foires et les ports.", 'The contract names the arbitrator and the law in advance. A biased or slow arbitrator loses customers. Medieval merchants already settled disputes among themselves, at fairs and in ports.'],
    limits: ["Si le perdant refuse de payer, ce sont des tribunaux d'État qui font exécuter la sentence, dans les 172 parties à la convention de New York. Et les historiens débattent de l'ampleur du droit marchand médiéval.", 'If the loser refuses to pay, state courts enforce the award, in the 172 parties to the New York Convention. And historians debate how far the medieval law merchant really went.'],
    sources: [[['CCI, statistiques', 'ICC, statistics'], 'https://iccwbo.org/dispute-resolution/resources/icc-dispute-resolution-statistics/'], [['Convention de New York', 'New York Convention'], 'https://www.newyorkconvention.org/contracting-states'], [`Bruce Benson, ${VOLUNTARY}, ch. 6`, null]],
  },
  {
    id: 'diamantaires', theme: 'justice', from: 1931, talk: 'argumentation-civilisation', book: [TANNEHILL_FR, 52],
    title: ['Les diamantaires de New York', 'The diamond dealers of New York'],
    where: ['New York', 'New York'], dates: ['Depuis 1931', 'Since 1931'],
    fact: ["Une poignée de main", 'suffit à conclure une vente', 'A handshake', 'is enough to close a sale'],
    what: ["Des pierres valant des fortunes changent de main sur une poignée de main et deux mots, « mazal u'bracha ». Les membres du Diamond Dealers Club s'engagent à porter leurs litiges devant ses arbitres.", 'Stones worth fortunes change hands on a handshake and two words, "mazal u\'bracha". Members of the Diamond Dealers Club undertake to bring their disputes to its arbitrators.'],
    how: ["Tout repose sur la réputation. Celui qui n'exécute pas la décision risque l'expulsion, et son nom circule : dans ce métier, sans la confiance, on ne vend plus rien.", 'Everything rests on reputation. Anyone who ignores a ruling risks expulsion, and the name gets around: in this trade, without trust, you sell nothing.'],
    limits: ["Un petit monde où chacun se connaît, longtemps soudé par la religion et la famille : le modèle ne se copie pas tel quel.", 'A small world where everyone knows everyone, long bound by religion and family: the model cannot be copied as it is.'],
    sources: [['Lisa Bernstein, Journal of Legal Studies, 1992', 'https://www.journals.uchicago.edu/doi/10.1086/467902']],
  },
  {
    id: 'ebay', theme: 'justice', from: 1995, talk: 'magie-blanche-marche', book: 50,
    title: ["Les litiges d'eBay", 'The disputes of eBay'],
    where: ['En ligne', 'Online'], dates: ['Depuis 1995', 'Since 1995'],
    fact: ['60 millions', 'de litiges par an, en 2010', '60 million', 'disputes a year, in 2010'],
    what: ["Comment acheter à un inconnu, à l'autre bout du monde ? Par des notes laissées par les autres, et par un règlement des litiges rapide. En 2010, 90 % étaient résolus sans intervention humaine.", 'How do you buy from a stranger on the other side of the world? Through ratings left by others, and through quick dispute resolution. In 2010, 90% were solved with no human involved.'],
    how: ["Acheteur et vendeur s'expliquent d'abord entre eux, guidés par un logiciel. Le site ne tranche qu'en dernier recours. Une bonne réputation vaut de l'argent : chacun a intérêt à la garder.", 'Buyer and seller first talk it over, guided by software. The site only rules as a last resort. A good reputation is worth money: everyone has an interest in keeping it.'],
    limits: ["Ces chiffres viennent de l'entreprise et datent de 2010. La plateforme est à la fois juge et commerçant.", 'These figures come from the company and date from 2010. The platform is both judge and merchant.'],
    sources: [[['Colin Rule, présentation, 2010 (PDF)', 'Colin Rule, slides, 2010 (PDF)'], 'https://archives.gov/files/ogis/events-presentations/acus-colin.pdf']],
  },
  {
    id: 'secours-mutuel', theme: 'entraide', from: 1750, to: 1935, talk: 'magie-noire-etat', book: 18,
    title: ['Les sociétés de secours mutuel', 'The friendly societies'],
    where: ['Royaume-Uni, États-Unis', 'United Kingdom, United States'], dates: ['XVIIIᵉ siècle – années 1930', '18th century – 1930s'],
    fact: ['3 sur 4', "travailleurs déjà couverts avant l'assurance obligatoire", '3 out of 4', 'workers already covered before compulsory insurance'],
    what: ["Quand Londres impose l'assurance maladie à 12 millions de personnes en 1911, au moins 9 millions en ont déjà une, estime l'historien David Green. Aux États-Unis, vers 1920, environ un homme adulte sur trois appartenait à une loge fraternelle.", 'When London imposed health insurance on 12 million people in 1911, at least 9 million already had some, the historian David Green estimates. In the United States, around 1920, about one adult man in three belonged to a fraternal lodge.'],
    how: ["Des ouvriers cotisaient ensemble contre la maladie, le chômage et le décès. Ils élisaient leurs responsables, et engageaient un médecin : aux États-Unis, environ 2 dollars par an, une journée de salaire. On recevait de ses pairs, sans guichet ni humiliation.", 'Workers paid in together against sickness, unemployment and death. They elected their officers and hired a doctor: in the United States, about 2 dollars a year, one day\'s wage. You received from your peers, with no counter and no humiliation.'],
    limits: ["Les plus pauvres en étaient souvent absents, et beaucoup de loges choisissaient leurs membres selon l'origine ou le sexe. Le chiffre de Green comprend une estimation des sociétés non déclarées.", 'The very poor were often left out, and many lodges chose members by origin or sex. Green\'s figure includes an estimate of unregistered societies.'],
    sources: [['David Green, Reinventing Civil Society (PDF)', 'https://www.civitas.org.uk/pdf/cw17.pdf'], ['Mises Institute, « Welfare Before the Welfare State »', 'https://mises.org/library/welfare-welfare-state'], [[`${VOLUNTARY}, ch. 8 et 9`, `${VOLUNTARY}, ch. 8 and 9`], null]],
  },
  {
    id: 'sauveteurs', theme: 'entraide', from: 1824, talk: 'magie-blanche-marche', book: 136,
    title: ['Les sauveteurs en mer', 'The lifeboat crews'],
    where: ['Royaume-Uni et Irlande', 'United Kingdom and Ireland'], dates: ['Depuis 1824', 'Since 1824'],
    fact: ['146 700', 'vies sauvées par la RNLI', '146,700', 'lives saved by the RNLI'],
    what: ["Depuis deux siècles, la Royal National Lifeboat Institution secourt les naufragés avec des équipages en grande majorité bénévoles. En 2025 : plus de 9 000 sorties et 272 vies sauvées.", 'For two centuries, the Royal National Lifeboat Institution has rescued people at sea with crews who are mostly volunteers. In 2025: more than 9,000 launches and 272 lives saved.'],
    how: ["Des dons et des legs paient 238 stations et plus de 400 canots. En 1854, l'association accepte une subvention publique ; elle y renonce quinze ans plus tard, parce que le ministère voulait s'en mêler.", 'Donations and legacies pay for 238 stations and more than 400 lifeboats. In 1854, the charity accepted a public subsidy; it gave it up fifteen years later, because the ministry wanted a say.'],
    limits: ["Les garde-côtes, un service public, reçoivent les alertes et coordonnent les secours.", 'The coastguard, a public service, receives the alerts and coordinates rescues.'],
    sources: [[['RNLI, bilan 2025', 'RNLI, 2025 figures'], 'https://rnli.org/news-and-media/2026/april/14/new-stats-reveal-rnli-lifeboat-crews-launched-over-9000-times-last-year'], ['Wikipedia', `${WIKI}Royal_National_Lifeboat_Institution`]],
  },
  {
    id: 'cajun-navy', theme: 'entraide', from: 2005, talk: 'liberte-egoisme', book: 16,
    title: ['La « Cajun Navy »', 'The Cajun Navy'],
    where: ['Louisiane, Texas', 'Louisiana, Texas'], dates: ['Depuis 2005', 'Since 2005'],
    fact: ['Des milliers', 'de sinistrés secourus par leurs voisins', 'Thousands', 'of flood victims rescued by their neighbours'],
    what: ["Après l'ouragan Katrina, des propriétaires de bateaux de pêche partent chercher les gens sur les toits. Ils reviennent en 2016 pour les inondations de Louisiane, puis en 2017 au Texas pour Harvey.", 'After Hurricane Katrina, owners of fishing boats set out to fetch people from the rooftops. They came back in 2016 for the Louisiana floods, then in 2017 in Texas for Harvey.'],
    how: ["Personne ne les convoque. Ils se répartissent les appels au secours avec des applications gratuites de radio et de localisation, et viennent avec leur bateau, leur essence et leurs provisions.", 'Nobody calls them up. They share out the calls for help with free radio and location apps, and bring their own boats, fuel and supplies.'],
    limits: ["Le nombre de personnes secourues repose sur des estimations. Les secours publics, militaires compris, étaient là aussi.", 'The number of people rescued rests on estimates. Public rescuers, the military included, were there too.'],
    sources: [['Wikipedia', `${WIKI}Cajun_Navy`]],
  },
  {
    id: 'ecole-avant-etat', theme: 'ecole', from: 1800, to: 1870, talk: 'magie-noire-etat', book: 148,
    title: ["L'école avant l'État", 'Schools before the state'],
    where: ['Angleterre et pays de Galles', 'England and Wales'], dates: ["Jusqu'en 1870", 'Until 1870'],
    fact: ['95 %', "des enfants scolarisés avant l'école publique", '95%', 'of children in school before public schools'],
    what: ["En 1861, une commission royale constate que presque tous les enfants vont à l'école, pendant six ans au plus. L'école d'État n'arrive qu'en 1870. L'économiste E. G. West estime qu'à cette date 93 % des jeunes qui en sortaient savaient lire.", 'In 1861, a royal commission found that almost every child went to school, for up to six years. State schools only came in 1870. The economist E. G. West estimates that by then 93% of school leavers could read.'],
    how: ["Les parents, y compris ouvriers, payaient l'essentiel des frais ; les Églises et les donateurs complétaient. Même dans les écoles subventionnées, les deux tiers de l'argent venaient d'ailleurs que de l'État.", 'Parents, including workers, paid most of the fees; churches and donors made up the rest. Even in subsidised schools, two thirds of the money came from elsewhere than the state.'],
    limits: ["De petites subventions existaient depuis 1833. Les partisans de la loi de 1870 avançaient des chiffres bien plus bas, et des historiens en débattent encore. La scolarité était courte et inégale.", 'Small subsidies had existed since 1833. Supporters of the 1870 act put forward much lower figures, and historians still argue about it. Schooling was short and uneven.'],
    sources: [[`James Tooley, ${VOLUNTARY}, ch. 10, p. 227-229`, null]],
  },
  {
    id: 'ecoles-bas-prix', theme: 'ecole', from: 2000, talk: 'justice-sociale-marche-libre', book: 100,
    title: ['Les écoles privées des pauvres', 'The private schools of the poor'],
    where: ['Inde, Ghana, Nigeria', 'India, Ghana, Nigeria'], dates: ['Étudiées depuis 2000', 'Studied since 2000'],
    fact: ['65 %', "des écoliers des bidonvilles d'Hyderabad", '65%', 'of schoolchildren in the slums of Hyderabad'],
    what: ["Dans les quartiers les plus pauvres d'Hyderabad, le chercheur James Tooley a compté 918 écoles : 65 % des élèves allaient dans le privé, souvent dans des écoles que l'administration ne connaissait même pas.", 'In the poorest districts of Hyderabad, the researcher James Tooley counted 918 schools: 65% of pupils went to private ones, often schools the authorities did not even know about.'],
    how: ["Des habitants ouvrent une école dans une maison, pour quelques dollars par mois. Si le maître ne vient pas, les parents partent. À Delhi, les élèves de ces écoles non reconnues obtenaient 42 % en mathématiques, contre 25 % dans le public.", 'Local people open a school in a house, for a few dollars a month. If the teacher does not turn up, parents leave. In Delhi, pupils of these unrecognised schools scored 42% in mathematics, against 25% in government schools.'],
    limits: ["L'étude date de 2005, et son auteur a lui-même investi ensuite dans des écoles à bas prix. Une partie de l'écart peut venir des familles, plus motivées.", 'The study dates from 2005, and its author later invested in low-cost schools himself. Part of the gap may come from the families, who are more motivated.'],
    sources: [['James Tooley, Pauline Dixon, Cato Institute, 2005', 'https://www.cato.org/white-paper/private-education-good-poor-study-private-schools-serving-poor-low-income-countries'], ['James Tooley, Imprisoned in India (2016)', null]],
  },
  {
    id: 'clinique', theme: 'ecole', from: 1997, talk: 'magie-blanche-marche', book: 96,
    title: ['La clinique aux prix affichés', 'The clinic that posts its prices'],
    where: ['Oklahoma City', 'Oklahoma City'], dates: ['Depuis 1997', 'Since 1997'],
    fact: ['1 hausse', 'de prix depuis 1997, selon la clinique', '1 increase', 'in prices since 1997, according to the clinic'],
    what: ["Au Surgery Center of Oklahoma, fondé par deux médecins, le prix d'une opération est sur le site, tout compris, depuis 2009. Dans un hôpital américain, le connaître d'avance relève souvent de l'exploit.", 'At the Surgery Center of Oklahoma, founded by two doctors, the price of an operation has been on the website, all included, since 2009. In an American hospital, finding it out in advance is often a feat.'],
    how: ["Le patient paie directement, sans assureur ni programme public entre le chirurgien et lui. Une opération de hernie y coûtait environ 3 500 dollars, contre 15 000 et plus dans un grand hôpital pour un patient sans assurance, selon un auteur interrogé par Tom Woods.", 'The patient pays directly, with no insurer and no public programme in between. A hernia operation cost about 3,500 dollars there, against 15,000 and more in a large hospital for an uninsured patient, according to an author interviewed by Tom Woods.'],
    limits: ["Il s'agit d'opérations programmées, et non d'urgences ou de maladies longues. Les comparaisons viennent de partisans de ce modèle.", 'These are planned operations, not emergencies or long illnesses. The comparisons come from supporters of the model.'],
    sources: [['Surgery Center of Oklahoma', 'https://surgerycenterok.com/about/'], ['Reason, 2012', 'https://reason.com/2012/11/15/the-obamacare-revolt-oklahoma-doctors-fi/'], [['Tom Woods, entretiens sur la santé (livre numérique), ch. 5 et 6', 'Tom Woods, interviews on health care (e-book), ch. 5 and 6'], null]],
  },
  {
    id: 'banques-libres', theme: 'services', from: 1716, to: 1845, talk: 'manquer-monnaie', book: 146,
    title: ["Les banques libres d'Écosse", 'The free banks of Scotland'],
    where: ['Écosse', 'Scotland'], dates: ['1716 – 1845', '1716 – 1845'],
    fact: ['4 fois moins', "de faillites qu'en Angleterre", '4 times fewer', 'bank failures than in England'],
    what: ["Pendant plus d'un siècle, des banques écossaises concurrentes ont émis leurs propres billets, sans banque centrale. Le taux de faillite y était de 4 pour mille par an, contre 18 en Angleterre.", 'For more than a century, competing Scottish banks issued their own notes, with no central bank. Their failure rate was 4 per thousand a year, against 18 in England.'],
    how: ["Chaque banque acceptait les billets des autres et les lui rapportait contre de l'or. Celle qui en imprimait trop était vite rappelée à l'ordre.", 'Each bank accepted the others\' notes and brought them back for gold. A bank that printed too many was quickly called to order.'],
    limits: ["Cette réussite est discutée jusque chez les libertariens : pour Murray Rothbard, ces banques s'appuyaient en fait sur la Banque d'Angleterre, et suspendaient parfois le paiement en or.", 'This success is disputed even among libertarians: for Murray Rothbard, these banks actually leaned on the Bank of England, and sometimes suspended payment in gold.'],
    sources: [['Murray Rothbard, « The Myth of Free Banking in Scotland » (PDF)', 'https://cdn.mises.org/rae2_1_15_2.pdf'], [['Cato Institute, histoire de la banque libre', 'Cato Institute, history of free banking'], 'https://www.cato.org/blog/what-you-should-know-about-free-banking-history']],
  },
  {
    id: 'routes', theme: 'services', from: 1792, to: 1850, talk: 'magie-blanche-marche', book: 135,
    title: ['Les routes à péage américaines', 'The American turnpikes'],
    where: ['États-Unis', 'United States'], dates: ['1792 – milieu du XIXᵉ siècle', '1792 – mid-19th century'],
    fact: ['1 562', 'compagnies de routes créées avant 1846', '1,562', 'road companies founded before 1846'],
    what: ["La jeune Amérique manquait de routes, et ses États d'argent pour les faire. Des compagnies privées s'en sont chargées, à commencer par Philadelphie–Lancaster en 1792.", 'Young America lacked roads, and its states lacked the money to build them. Private companies took it on, starting with Philadelphia–Lancaster in 1792.'],
    how: ["Commerçants et fermiers achetaient des actions, en sachant qu'elles rapporteraient peu : la route enrichissait leur ville. La pression des voisins faisait le reste.", 'Merchants and farmers bought shares, knowing that they would pay little: the road enriched their town. Peer pressure did the rest.'],
    limits: ["Il fallait une autorisation de l'État, qui fixait les péages. Beaucoup de compagnies n'ont jamais bâti leur route, ou ont fini par l'abandonner.", 'A state charter was required, and it set the tolls. Many companies never built their road, or ended up abandoning it.'],
    sources: [['Daniel Klein, John Majewski, EH.net', 'https://eh.net/encyclopedia/turnpikes-and-toll-roads-in-nineteenth-century-america/'], ['Walter Block, The Privatization of Roads and Highways', null], [`Daniel Klein, ${VOLUNTARY}, ch. 4`, null]],
  },
  {
    id: 'spooner', theme: 'services', from: 1844, to: 1851, talk: 'etat-mafia', book: 160,
    title: ['La poste de Lysander Spooner', 'Lysander Spooner\'s mail'],
    where: ['Boston, New York', 'Boston, New York'], dates: ['1844 – 1851', '1844 – 1851'],
    fact: ['3 fois moins', 'cher que la poste publique', '3 times cheaper', 'than the public mail'],
    what: ["Poster une lettre de Boston à New York coûtait 18¾ cents. Le juriste libertarien avant l'heure Lysander Spooner fonde l'American Letter Mail Company et la porte pour 6¼ cents.", 'Sending a letter from Boston to New York cost 18¾ cents. Lysander Spooner, a jurist and a libertarian ahead of his time, founded the American Letter Mail Company and carried it for 6¼ cents.'],
    how: ["Des agents prenaient le train ou le bateau avec leur sac. Sous la concurrence, la poste publique a dû baisser ses tarifs.", 'Agents took the train or the boat with their bag. Under competition, the public mail had to lower its prices.'],
    limits: ["L'entreprise n'a pas perdu face à un meilleur service : le Congrès a renforcé le monopole public et l'a fait fermer en 1851. On ne saura donc jamais si elle aurait desservi tout le pays.", 'The company did not lose to a better service: Congress strengthened the public monopoly and forced it to close in 1851. So we will never know whether it would have served the whole country.'],
    sources: [['Wikipedia', `${WIKI}American_Letter_Mail_Company`]],
  },
  {
    id: 'bitcoin', theme: 'services', from: 2009, talk: 'inflation-escroquerie', book: 48,
    title: ['Bitcoin', 'Bitcoin'],
    where: ['En ligne', 'Online'], dates: ['Depuis 2009', 'Since 2009'],
    fact: ['0', 'banque centrale', '0', 'central bank'],
    what: ["Bitcoin est davantage un système de paiement distribué qu'une monnaie : depuis janvier 2009, on s'y envoie de la valeur d'un bout à l'autre du monde, sans banque au milieu, et personne n'en crée les unités à volonté. Son premier bloc, daté du 3 janvier, cite la une du Times sur le sauvetage des banques par l'État.", 'Bitcoin is a distributed payment system more than a currency: since January 2009, people have used it to send value across the world with no bank in between, and nobody can create its units at will. Its first block, dated 3 January, quotes the front page of The Times on the state bailing out the banks.'],
    how: ["Des milliers d'ordinateurs vérifient les mêmes comptes, selon des règles publiques. On les change en convainquant les autres utilisateurs, jamais par décret.", 'Thousands of computers check the same accounts, under public rules. They change by persuading the other users, never by decree.'],
    limits: ["Son cours varie fortement, et on s'en sert encore plus pour épargner que pour payer. Le Salvador lui a donné cours légal en 2021, puis a largement fait marche arrière en 2025.", 'Its price swings widely, and people still use it more to save than to pay. El Salvador made it legal tender in 2021, then largely backed out in 2025.'],
    sources: [['bitcoin.org', ['https://bitcoin.org/fr/', 'https://bitcoin.org/en/']], ['Wikipedia', `${WIKI}Bitcoin`]],
  },
  {
    id: 'saint-louis', theme: 'villes', from: 1867, talk: 'justice-sociale-marche-libre', book: 18,
    title: ['Les rues privées de Saint-Louis', 'The private streets of St. Louis'],
    where: ['Missouri', 'Missouri'], dates: ['Depuis 1867', 'Since 1867'],
    fact: ['47', 'rues privées tracées par un seul géomètre', '47', 'private streets laid out by a single surveyor'],
    what: ["À Saint-Louis, les riverains sont devenus propriétaires de leur rue. Entre 1867 et 1905, le géomètre Julius Pitzman en a dessiné environ 47, avec leurs arbres, leurs égouts et leur éclairage.", 'In St. Louis, residents became the owners of their street. Between 1867 and 1905, the surveyor Julius Pitzman laid out about 47 of them, with their trees, sewers and lighting.'],
    how: ["Chaque acte de vente contient les règles de la rue. Les propriétaires élisent trois commissaires, qui entretiennent tout grâce à une cotisation fixée d'avance. L'urbanisme public a ensuite repris nombre de ces idées.", 'Each deed contains the rules of the street. The owners elect three commissioners, who maintain everything with a fee set in advance. Public planning later took up many of these ideas.'],
    limits: ["Les premières étaient des enclaves de gens aisés, et certaines ont décliné, faute de pouvoir changer des règles qui exigeaient l'unanimité. D'autres, plus modestes, ont suivi.", 'The first ones were enclaves of the well-off, and some declined because rules requiring unanimity could not be changed. Others, more modest, followed.'],
    sources: [[`David Beito, ${VOLUNTARY}, ch. 3, p. 48-49`, null]],
  },
  {
    id: 'coproprietes', theme: 'villes', from: 1970, talk: 'contrat-social-esclavage', book: 61,
    title: ['Les associations de propriétaires', 'Homeowners\' associations'],
    where: ['États-Unis', 'United States'], dates: ['En plein essor depuis 1970', 'Growing fast since 1970'],
    fact: ['78 millions', "d'habitants sous un contrat de voisinage", '78 million', 'residents under a neighbourhood contract'],
    what: ["Près d'un Américain sur quatre vit dans l'une des 373 000 associations qui gèrent rues, parcs, piscines ou sécurité. Elles n'étaient que 10 000 en 1970.", 'Almost one American in four lives in one of the 373,000 associations that manage streets, parks, pools or security. There were only 10,000 in 1970.'],
    how: ["Le règlement se lit et se signe avant d'acheter : voilà un « contrat social » que l'on peut refuser. Si la cotisation est trop chère ou le service mauvais, la valeur des maisons baisse, et les propriétaires réagissent.", 'You read and sign the rules before buying: here is a "social contract" that you can refuse. If the fee is too high or the service poor, house prices fall, and the owners react.'],
    limits: ["Certaines sont tatillonnes, et des communes imposent leur création aux promoteurs pour se décharger de leurs dépenses. Les chiffres viennent de la fondation du secteur.", 'Some are petty, and some towns force developers to create them in order to shed their own costs. The figures come from the industry\'s own foundation.'],
    sources: [['Foundation for Community Association Research, 2025', 'https://foundation.caionline.org/publications/factbook/statistical-review/'], [[`${VOLUNTARY}, ch. 11 à 14`, `${VOLUNTARY}, ch. 11 to 14`], null]],
  },
  {
    id: 'prospera', theme: 'villes', from: 2017, talk: 'contrat-social-esclavage', book: 93,
    title: ['Próspera, ville par contrat', 'Próspera, a city by contract'],
    where: ['Roatán, Honduras', 'Roatán, Honduras'], dates: ['Depuis 2017', 'Since 2017'],
    fact: ['10,8 Md $', "réclamés à l'État qui a changé la règle", 'US$10.8 bn', 'claimed from the state that changed the rules'],
    what: ["Sur une île du Honduras, une société privée bâtit une ville où l'on entre en signant un contrat, avec des impôts faibles et des arbitres au lieu des tribunaux. C'est l'essai le plus abouti de l'idée de « ville privée libre » de Titus Gebel.", 'On an island of Honduras, a private company is building a city that you join by signing a contract, with low taxes and arbitrators instead of courts. It is the most advanced attempt at the "free private city" described by Titus Gebel.'],
    how: ["Le résident connaît d'avance le prix et les services promis. L'exploitant ne peut pas changer le contrat tout seul, et il perd ses clients s'il déçoit.", 'Residents know the price and the promised services in advance. The operator cannot change the contract on its own, and loses its customers if it disappoints.'],
    limits: ["Le Honduras a abrogé la loi qui l'autorisait en 2022, et sa Cour suprême l'a jugée inconstitutionnelle en 2024. Des voisins craignent pour leurs terres. La ville continue, et le litige est devant un tribunal arbitral international.", 'Honduras repealed the law that allowed it in 2022, and its Supreme Court ruled it unconstitutional in 2024. Some neighbours fear for their land. The city carries on, and the dispute is before an international arbitration tribunal.'],
    sources: [['Wikipedia', `${WIKI}Pr%C3%B3spera`], ['Titus Gebel, Free Private Cities (2018)', null]],
  },
  {
    id: 'neo-villages', theme: 'villes', from: 2026, talk: 'argumentation-civilisation', book: [175, 177],
    title: ['Les néo-villages du Québec', 'The neo-villages of Quebec'],
    where: ['Québec', 'Quebec'], dates: ['En ce moment', 'Right now'],
    fact: ['Décembre 2026', 'une coopérative rachète sa station-service', 'December 2026', 'a cooperative buys its petrol station'],
    what: ["Des villages reprennent leurs affaires en main. À Ripon, la coopérative rachète la station-service et son garage, en partie grâce à des obligations souscrites par les habitants. En Lanaudière, des bénévoles installent un réseau de messages qui se passe d'Internet, de téléphonie et du réseau électrique.", 'Villages are taking matters into their own hands. In Ripon, the cooperative is buying the petrol station and its garage, partly with bonds bought by residents. In Lanaudière, volunteers are installing a message network that needs no Internet, phone network or power grid.'],
    how: ["On commence par ce qui manque au village, avec ceux qui veulent. Le site Néovillage relie ces initiatives entre elles, au nom d'une « souveraineté collaborative ».", 'You start with what the village lacks, with those who are willing. The Néovillage website connects these initiatives, in the name of a "collaborative sovereignty".'],
    limits: ["Ces projets débutent, et vivent sous les lois du Québec et du Canada. Rendez-vous dans dix ans.", 'These projects are just starting, and live under the laws of Quebec and Canada. Let us meet again in ten years.'],
    sources: [['Néovillage', 'https://neovillage.org/'], ['Ripon', 'https://neovillage.org/nouvelles/station-service-ripon/'], ['Lanaudière', 'https://neovillage.org/nouvelles/meshcore-lanaudiere/']],
  },
  {
    id: 'rainey', theme: 'commun', from: 1950, to: 1999, talk: 'libertariens-ecologistes', book: 73,
    title: ['Le pétrole et les oiseaux', 'Oil and birds'],
    where: ['Réserve Rainey, Louisiane', 'Rainey Sanctuary, Louisiana'], dates: ['Années 1950 – 1999', '1950s – 1999'],
    fact: ['25 M $', "de redevances rendues à la nature", 'US$25 M', 'in royalties given back to nature'],
    what: ["La Société Audubon combat les forages dans les réserves publiques. Dans la sienne, 26 000 acres (105 km²) de marais, elle en a autorisé pendant près de cinquante ans, et l'argent a servi à protéger d'autres terres.", 'The Audubon Society fights drilling in public refuges. In its own, 26,000 acres of marsh, it allowed some for almost fifty years, and the money went to protect more land.'],
    how: ["Propriétaire, elle pesait le gain et le risque, et fixait ses conditions : pas de forage à la saison des nids. Quand une terre est à tout le monde, on se bat pour la contrôler ; quand elle est à quelqu'un, on négocie.", 'As the owner, it weighed the gain and the risk, and set its terms: no drilling in the nesting season. When land belongs to everyone, people fight to control it; when it belongs to someone, they negotiate.'],
    limits: ["Tous les propriétaires ne sont pas amis des oiseaux. L'exemple montre ce que permet la propriété, sans garantir ce que chacun en fera.", 'Not every owner is a friend of birds. The example shows what ownership makes possible, without guaranteeing what each owner will do.'],
    sources: [["Shawn Regan, FEE Essential Guide to Protecting the Environment, p. 25-27", null]],
  },
  {
    id: 'internet', theme: 'commun', from: 1986, talk: 'propriete-intellectuelle', book: 124,
    title: ["Les règles d'Internet", 'The rules of the Internet'],
    where: ['Monde entier', 'Worldwide'], dates: ['Depuis 1986', 'Since 1986'],
    fact: ['0', 'membre, 0 vote, 0 obligation', '0', 'members, 0 votes, 0 obligations'],
    what: ["Le courriel et le Web fonctionnent partout grâce à des normes que nul n'est forcé d'appliquer. L'IETF, qui en publie l'essentiel, n'a ni membres ni votes : y participe qui veut.", 'Email and the Web work everywhere thanks to standards that nobody is forced to apply. The IETF, which publishes most of the core ones, has no members and no votes: anyone may take part.'],
    how: ["Sa devise, due à David Clark en 1992 : « Nous rejetons les rois, les présidents et le vote. Nous croyons au consensus approximatif et au code qui marche. » Une norme s'impose parce qu'elle est utile.", 'Its motto, by David Clark in 1992: "We reject: kings, presidents and voting. We believe in: rough consensus and running code." A standard wins because it is useful.'],
    limits: ["Internet est né d'un réseau financé par l'armée américaine, et de grandes entreprises y pèsent lourd aujourd'hui.", 'The Internet was born from a network funded by the US military, and large companies carry a lot of weight in it today.'],
    sources: [['IETF, RFC 7282', 'https://datatracker.ietf.org/doc/html/rfc7282']],
  },
  {
    id: 'wikipedia', theme: 'commun', from: 2001, talk: 'propriete-intellectuelle', book: [108, 110],
    title: ['Wikipédia', 'Wikipedia'],
    where: ['En ligne', 'Online'], dates: ['Depuis 2001', 'Since 2001'],
    fact: ['2,8 millions', "d'articles en français, écrits par des bénévoles", '7.3 million', 'articles in English, written by volunteers'],
    what: ["La plus grande encyclopédie de l'histoire n'a pas de ministère. Son fondateur, Jimmy Wales, dit s'être inspiré de l'économiste Friedrich Hayek : le savoir est dispersé, et personne ne peut le rassembler d'en haut.", 'The largest encyclopedia in history has no ministry. Its founder, Jimmy Wales, says he was inspired by the economist Friedrich Hayek: knowledge is scattered, and nobody can gather it from above.'],
    how: ["Chacun peut corriger, chacun peut annuler. Les règles sont écrites par ceux qui contribuent, et les dons suffisent à payer les serveurs.", 'Anyone can correct, anyone can undo. The rules are written by those who contribute, and donations pay for the servers.'],
    limits: ["Sur les sujets politiques, ses articles reflètent les opinions de ses contributeurs les plus assidus. À lire en vérifiant les sources, comme le reste.", 'On political subjects, its articles reflect the opinions of its most assiduous contributors. To be read while checking the sources, like everything else.'],
    sources: [[['Statistiques de Wikipédia', 'Wikipedia statistics'], ['https://fr.wikipedia.org/wiki/Sp%C3%A9cial:Statistiques', `${WIKI}Special:Statistics`]], ['Reason, « Wikipedia and Beyond », 2007', 'https://reason.com/2007/05/30/wikipedia-and-beyond/']],
  },
  {
    id: 'musique', theme: 'commun', from: 2008, talk: 'propriete-intellectuelle', book: 109,
    title: ['La musique indépendante', 'Independent music'],
    where: ['En ligne', 'Online'], dates: ['Depuis 2008 pour Bandcamp', 'Since 2008 for Bandcamp'],
    fact: ['1,87 Md $', 'versés par le public aux artistes et à leurs labels sur Bandcamp', 'US$1.87 bn', 'paid by fans to artists and their labels on Bandcamp'],
    what: ["Créer n'attend ni subvention, ni quota, ni autorisation. Un groupe enregistre, met sa musique en ligne sur un site comme Bandcamp et fixe son prix. Souvent, il la donne, ou laisse chacun payer ce qu'il veut.", 'Creation waits for no subsidy, no quota and no permission. A band records, puts its music online on a site like Bandcamp and sets its price. Often, it gives the music away, or lets everyone pay what they want.'],
    picks: [
      { name: 'TombWorm', news: ['Nouvel album : New Worm Order', 'New album: New Worm Order'], note: ['Death metal, prix libre', 'Death metal, name your price'], cover: tombworm, url: 'https://tombworm.bandcamp.com/album/new-worm-order-2' },
      { name: 'CortisoL', note: ['Doom et grindcore, gratuit', 'Doom and grindcore, free'], cover: cortisol, url: 'https://cortisoldoom.bandcamp.com/' },
      { name: 'Porno Coma', note: ['Metal expérimental, gratuit ou prix libre', 'Experimental metal, free or name your price'], cover: pornoComa, url: 'https://pornocoma.bandcamp.com/' },
    ],
    how: ["Offrir ses morceaux permet de se faire connaître, ou simplement de partager. Ceux qui aiment paient, et peuvent donner plus que le prix demandé. Aucun comité ne décide de ce qui mérite d'exister.", 'Giving songs away is a way to become known, or simply to share. Those who like them pay, and can give more than the asking price. No committee decides what deserves to exist.'],
    model: ["Bandcamp est une entreprise commerciale. Elle rend un service d'intermédiaire entre celui qui joue et celui qui écoute, et vit de la commission qu'elle perçoit sur chaque vente : en général 15 % sur la musique numérique. Tous frais déduits, 82 % en moyenne vont à l'artiste ou à son label. Elle ne gagne de l'argent que si l'artiste en gagne. Chacun y trouve son compte, et personne n'est forcé d'y entrer ni d'y rester.", 'Bandcamp is a commercial company. It provides a service as an intermediary between those who play and those who listen, and lives on the commission it takes on each sale: generally 15% on digital music. After all fees, 82% on average goes to the artist or their label. It only makes money if the artist does. Everyone benefits, and nobody is forced to join or to stay.'],
    sources: [[['Bandcamp, présentation', 'Bandcamp, about'], 'https://bandcamp.com/about'], [['Bandcamp, commissions', 'Bandcamp, fees'], 'https://get.bandcamp.help/en/articles/15263193-what-are-bandcamp-s-fees'], ['Wikipedia', `${WIKI}Bandcamp`]],
  },
];

/** To go further: numbers of books of the Bibliothèque, for each language of the page. */
export const SHELF = [
  [
    [157, "L'un des tout premiers à imaginer la sécurité rendue par des entreprises en concurrence. En français, 1899."],
    [18, 'La source de plusieurs des cas ci-dessus : rues, routes, police, écoles, mutuelles. En anglais.'],
    [16, "Pourquoi le marché engendre la générosité, et pourquoi l'État l'étouffe. En anglais."],
    [93, "Le mode d'emploi de la ville par contrat. En anglais."],
    [52, 'À quoi pourrait ressembler une société entière sans État. En anglais.'],
    [137, "Et là où aucun État n'est encore allé : l'espace. En anglais."],
  ],
  [
    [18, 'The source of several of the cases above: streets, roads, police, schools, mutual aid.'],
    [52, 'What a whole society without a state could look like.'],
    [16, 'Why the market breeds generosity, and why the state smothers it.'],
    [93, 'The handbook of the city by contract.'],
    [50, 'How property alone lets order emerge, field by field.'],
    [137, 'And where no state has gone yet: space.'],
  ],
];

/*
 * « Faire sécession chez soi »: the section that follows the examples, after the articles of Stéphane Geyres (Lettres de
 * Libéralie, in French). In our own words, and short: several are for paying subscribers, so the page only says what each is about.
 * paid: the article is for paying subscribers.
 */
const LETTERS = 'https://liberalie.substack.com/p/';
export const SECESSION = {
  book: [13, 8], talk: 'contrat-social-esclavage',
  law: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur',
  poem: `${LETTERS}la-secession-danse`,
  steps: [
    {
      title: ['Convaincre, porte après porte', 'Convince, door by door'],
      text: ["Rien ne s'impose : chaque voisin garde le droit de dire non. On commence donc par cinq ou six curieux, et on prend le temps qu'il faut.", 'Nothing is imposed: every neighbour keeps the right to say no. So you start with five or six curious people, and take the time it needs.'],
      article: 'Introduction', url: `${LETTERS}faire-secession-chez-soi-introduction`,
    },
    {
      title: ['Reprendre un service à la fois', 'Take back one service at a time'],
      text: ["Voirie, sécurité, poubelles, espaces verts : ce que les habitants organisent eux-mêmes, ils peuvent demander à ne plus le payer en impôts. Une association les réunit, un manifeste invite d'autres quartiers à suivre.", 'Streets, security, refuse, green spaces: what residents organize themselves, they can ask to stop paying for in taxes. An association brings them together, and a manifesto invites other neighbourhoods to follow.'],
      article: 'Les Motivations', url: `${LETTERS}faire-secession-chez-soi-les-motivations`,
    },
    {
      title: ["S'inspirer de l'hôtel", 'Learn from the hotel'],
      text: ["Un hôtel ou un paquebot loge, sert et protège ses clients selon un contrat. Et si une entreprise en faisait autant pour un quartier ?", 'A hotel or a cruise ship houses, serves and protects its guests under a contract. What if a company did the same for a neighbourhood?'],
      article: 'La piste hôtelière', url: `${LETTERS}faire-secession-chez-soi-la-piste`, paid: true,
    },
    {
      title: ['Négocier en paix', 'Negotiate in peace'],
      text: ["Se séparer n'est pas se battre. L'article propose un cadre de négociation, qui commence chez le maire.", 'Parting is not fighting. The article proposes a framework for negotiation, which starts with the mayor.'],
      article: 'Négociation & Constitution', url: `${LETTERS}faire-secession-negociation-and-constitution`, paid: true,
    },
    {
      title: ['Choisir sa forme', 'Choose a form'],
      text: ['Entreprise, coopérative ou association : qui possède, qui décide, qui protège ? Et laquelle résiste le mieux au retour du politique ?', 'Company, cooperative or association: who owns, who decides, who protects? And which one best resists the return of politics?'],
      article: 'Les Formes de Communautés', url: `${LETTERS}faire-secession-les-formes-de-communautes`, paid: true,
    },
  ],
};
