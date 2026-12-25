import { count } from "../../i18n";
import type { Sources } from "./en";

const homes = (n: number) => count("fr", n, "logement", "logements");
/** A date for "le": the first of a month is "1er". */
const day = (text: string) => text.replace(/^1 /, "1er ");
export const fr: Sources = {
  title: "Sources et méthodes de calcul", description: "L’annonceur de chaque logement, et la façon dont DeepHome calcule le soleil, le bruit, le temps de trajet, le coût et la note.",
  lead: "Chaque logement vient de l’organisme qui l’attribue, et un lien y renvoie. Le reste est notre propre calcul, à partir de cartes ouvertes. Voici comment nous procédons, et où sont les limites.",
  nav: "Sur cette page", parts: { homes: "Sources des logements", sun: "Ensoleillement", noise: "Bruit", travel: "Temps de trajet", cost: "Coût mensuel", fit: "Note d’adéquation", licences: "Licences" }, weak: "Limites",
  homes: {
    how: "Nous demandons à chaque annonceur ses logements disponibles et ne gardons que les faits\u00a0: adresse, prix, surface, étage et personnes qui peuvent candidater. Nous ne reprenons ni photos ni textes. Un logement quitte DeepHome quand son annonceur le retire ou quand le dernier jour pour candidater est passé.",
    checked: (n, when) => `${homes(n)}, ${n < 2 ? "vérifié" : "vérifiés"} le ${day(when)}`,
    groups: "Les logements réservés aux étudiants, aux seniors ou aux ménages sous plafond de revenus restent masqués tant que vous n’avez pas dit que vous en faites partie. À Helsinki et à New York, chaque logement a un plafond de revenus. Vous pouvez donc y décrire votre foyer et ne voir que les logements auxquels vous pouvez candidater. Ce chiffre reste dans votre navigateur et ne change jamais l’ordre. Aucun annonceur ne paie pour figurer ici ou pour être mieux classé.",
  },
  sun: {
    how: "Nous prenons dans des cartes ouvertes les bâtiments autour du logement et leur hauteur, puis nous plaçons le soleil là où il se trouve réellement ce jour-là. Toutes les dix minutes, nous regardons depuis les fenêtres de chaque côté du bâtiment, à l’étage du logement, et nous vérifions si un autre bâtiment fait obstacle. Les heures qui restent sont vos heures de soleil.",
    days: ["21 décembre", "21 mars", "21 juin"], shadows: (home, date) => `Ombres autour de ${home} le ${date}`, example: home => `${home}, à dix heures du matin, heure solaire. Le bâtiment marqué est celui du logement.`,
    weak: ["Les annonceurs indiquent rarement l’orientation d’un logement. Nous donnons tous les côtés, et vous demandez lequel est le vôtre.", "Les heures valent par ciel dégagé. Les nuages, les arbres, les collines et le balcon du dessus ne sont pas pris en compte.", "La hauteur de certains bâtiments ne figure sur aucune carte. Nous supposons alors la hauteur habituelle du voisinage, et nous le disons.", "Quand l’étage n’est pas indiqué, nous en prenons un au milieu du bâtiment."],
  },
  noise: {
    how: "C’est une estimation, pas une mesure. Chaque type de route et de voie ferrée a un niveau sonore habituel. Nous le réduisons selon la distance au bâtiment, selon la hauteur de l’étage et quand un autre bâtiment se trouve entre les deux. Le résultat va de calme à bruyant.",
    weak: ["Le calcul repose sur le type de route, pas sur la circulation réelle.", "Il porte sur le côté le plus proche de la route. Une pièce sur cour peut être bien plus calme.", "Les voisins, les bars, les avions, les chantiers et la qualité des fenêtres n’y figurent pas."],
  },
  travel: {
    how: "Les minutes sont comptées de porte à porte, en transports en commun\u00a0: la marche jusqu’à l’arrêt, l’attente, le trajet et la marche à l’arrivée. Nous lisons les horaires publiés, demandons une arrivée entre huit et neuf heures un mardi matin ordinaire, et donnons la réponse du milieu. Un bus qui passe deux fois par heure vous coûte donc son temps d’attente.",
    without: "Quand nous n’avons pas d’horaires pour un trajet, son temps est estimé à partir de la distance. Les distances jusqu’aux supermarchés, aux parcs et aux écoles sont la ligne droite plus un quart, car les rues ne sont pas droites.",
    weak: ["Les retards, les trains bondés et les stations fermées ne figurent pas dans les horaires.", "Le soir et le week-end, les départs sont moins nombreux et les trajets plus longs.", "Les fortes pentes et les rues qui obligent à faire un détour prennent plus de temps que nous n’en comptons.", "Un commerce ou un arrêt a pu ouvrir ou fermer depuis la dernière mise à jour de la carte."],
  },
  cost: {
    how: "Le coût mensuel comprend le loyer et les charges indiqués par l’annonceur, plus un abonnement de transport, sauf si vous pouvez aller à pied. Tout ce que nous ajoutons est signalé comme une estimation.",
    pass: (amount, source) => `Abonnement de transport\u00a0: ${amount} par mois. Source\u00a0: ${source}.`, power: (amount, source) => `Électricité\u00a0: ${amount} par mois et par mètre carré. Source\u00a0: ${source}.`, loan: rate => `Les logements à vendre sont comparés avec un intérêt de ${rate} sur le prix total.`,
    things: "Pour savoir ce que coûte un balcon ou dix mètres carrés de plus, nous comparons les loyers d’aujourd’hui au même endroit, toutes choses égales par ailleurs. Nous n’affichons un prix que si les logements sont assez nombreux et si la réponse est nettement au-dessus de zéro, et toujours avec sa fourchette.",
    weak: ["L’électricité n’est comptée que là où une source est nommée ci-dessus. Partout ailleurs, elle s’ajoute.", "Vos habitudes, votre contrat et votre assurance n’y figurent pas.", "Un logement peut être plus cher pour une raison qu’aucun annonceur n’indique, comme son état ou sa vue."],
  },
  fit: {
    how: "La note dit à quel point un logement répond à ce que vous avez demandé, de 0 à 100. Chaque souhait reçoit des points selon les faits ci-dessus, et les souhaits auxquels vous tenez le plus comptent davantage. Un logement qui échoue sur un souhait que vous avez exprimé perd plus encore, et ne peut donc pas se rattraper ailleurs. L’espace et un trajet court comptent un peu pour tout le monde. Vous pouvez toujours voir ces éléments, les modifier ou les retirer.",
    picks: "Le plus adapté est celui qui a la meilleure note dans votre budget. Le meilleur compromis est le point à partir duquel une note un peu plus haute commence à coûter beaucoup plus cher, parmi les logements qui atteignent au moins quatre cinquièmes de la meilleure note.",
    weak: ["Un fait que personne n’indique compte comme moyen, ni pour le logement ni contre lui. Il devient une question à poser pendant la visite.", "Aucun chiffre ne dit ce que l’on ressent dans un logement. Allez le voir."],
    never: "DeepHome n’utilise jamais la criminalité, l’origine ethnique, les revenus ou d’autres faits de ce genre sur les voisins, même si on le lui demande. Ils disent peu de chose d’un logement et font du tort aux gens.",
  },
  licences: {
    map: "Bâtiments, rues et eau\u00a0: © <a>les contributeurs d’OpenStreetMap</a>, sous licence <b>Open Database Licence</b>.",
    places: "Bâtiments et lieux\u00a0: <a>Overture Maps Foundation</a> et les sources qu’elle cite, les lieux pour la plupart sous licence <b>CDLA Permissive 2.0</b>.",
    sweden: "Horaires en Suède\u00a0: Samtrafiken i Sverige, GTFS Regional, <a>CC0</a>, par l’intermédiaire de <b>Mobility Database</b>.",
    helsinki: "Horaires à Helsinki\u00a0: © Helsinki Region Transport HSL 2026, <a>CC BY 4.0</a>. Nous en avons tiré des temps de trajet.",
    newyork: "Horaires à New York\u00a0: données de la <a>Metropolitan Transportation Authority</a>. La MTA n’accorde pas de licence pour ces temps de trajet et ne les vérifie pas.",
    edmonton: "Horaires à Edmonton\u00a0: City of Edmonton, selon ses <a>conditions sur les données ouvertes</a>.",
    homes: (place, publisher) => `${place}\u00a0: logements publiés par <a>${publisher}</a>.`, terms: "Conditions d’utilisation",
    earlier: "Les logements enregistrés depuis notre ancienne liste canadienne contiennent des informations sous licence Open Government Licence de <a>Toronto</a>, <b>Vancouver</b> et <c>Winnipeg</c>.",
    end: "Les annonceurs ne cautionnent pas DeepHome. Si un fait est inexact, écrivez-nous à <a>info@deephome.ca</a>.",
  },
};
