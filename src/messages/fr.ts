/** French. "Vous", a hard space before : ; ? ! and inside « », and « Note » for fit, because the word stands in a chart. */
import { count } from "../i18n";
import { number, quoted } from "../i18n/say";
import type { Messages } from "./en";

const homes = (n: number) => count("fr", n, "logement", "logements"), people = (n: number) => count("fr", n, "personne", "personnes");
/** "au 3e étage", "au rez-de-chaussée", without the "au". */
const floorName = (floor: number) => floor <= 0 ? "rez-de-chaussée" : `${floor === 1 ? "1er" : `${floor}e`} étage`;
/** "à Helsinki", "dans la région de Stockholm". The engine writes the name of a region with a capital. */
const at = (place: string) => place.startsWith("Région ") ? `dans la r${place.slice(1)}` : `à ${place}`;
/** A date for "le": the first of a month is "1er". */
const day = (text: string) => text.replace(/^1 /, "1er ");
/** "de KTH", "d’Aalto University", but "de University of Alberta", which starts with the sound of "you". */
const de = (name: string) => /^(?!univ)[aeiouàâéèêëîïôöùûüœå]/i.test(name) ? `d’${name}` : `de ${name}`;
const said = (name: string) => quoted(name, "fr");
const comma = (hours: string) => hours.replace(".", ",");

export const fr: Messages = {
  homes, people,
  list: items => items.join(", "),
  within: (place, country) => `${place}, ${country}`,
  skip: "Aller au contenu",
  title: "Recherche de logement en langage courant",
  description: "Dites ce que vous attendez d’un logement. DeepHome détermine ce qui y répondrait vraiment, ce que cela coûte et quels logements disponibles aujourd’hui l’offrent.",
  header: { restart: "DeepHome, recommencer", nav: "Compte", saved: "Enregistrés", signIn: "Se connecter", account: "Compte", language: "Langue", toDark: "Passer en mode sombre", toLight: "Passer en mode clair" },
  footer: { nav: "À propos de DeepHome", sources: "Sources", terms: "Conditions", privacy: "Confidentialité", contact: "Contact" },
  start: {
    title: "Trouvez le logement qui vous convient vraiment",
    lead: "Dites-le à votre façon. DeepHome détermine ce qui y répondrait vraiment, ce que cela coûte et quels logements l’offrent aujourd’hui.",
    field: "Décrivez le logement que vous cherchez", placeholder: "Lumineux et calme, à deux, jusqu’à…", examples: "Exemples",
    failed: place => `Les logements ${at(place)} n’ont pas pu être chargés. Vérifiez votre connexion et réessayez.`,
    homesIn: place => `Logements ${at(place)}`,
    source: (n, place, publisher) => `${count("fr", n, "logement disponible", "logements disponibles")} à ${place}, ${n < 2 ? "publié" : "publiés"} par ${publisher}`,
    windows: budget => budget ? `Grandes fenêtres, moins de ${budget}` : "Grandes fenêtres",
    quiet: budget => budget ? `Calme, moins de ${budget}` : "Calme",
    earning: (income, per) => `À deux, nous gagnons ${income} par ${per === "month" ? "mois" : "an"}`,
    near: (place, minutes) => `Calme, à ${minutes} minutes ${de(place)}`, centre: "Calme, près du centre", dog: "Pour deux et un chien, avec un balcon",
    rooms: budget => budget ? `Deux chambres, moins de ${budget}` : "Deux chambres", parking: "Trois chambres avec une place de parking", roomsNear: (place, minutes) => `Une chambre, à ${minutes} minutes ${de(place)}`,
  },
  place: {
    button: place => `Lieu\u00a0: ${place}. Modifier`, choose: "Choisir un lieu", find: "Chercher un lieu", hint: "Pays ou ville",
    from: (n, publisher) => `${homes(n)}, ${n < 2 ? "publié" : "publiés"} par ${publisher}`, none: "Pas encore disponible. Nous ajoutons les lieux où les logements sont publiés ouvertement.",
  },
  sample: {
    loading: "Chargement des villes avec données d’exemple",
    state: (cities, n) => `${count("fr", cities, "ville", "villes")}, ${homes(n)}`, total: (cities, n) => `${homes(n)} dans ${count("fr", cities, "ville", "villes")}.`,
    name: place => `${place} (données d’exemple)`, placeholder: "Deux chambres avec parking, jusqu’à…",
    note: "Ce sont des annonces d’exemple de Repliers, pour tester la recherche. Ces logements ne sont ni à louer ni à vendre.", one: "C’est une annonce d’exemple de Repliers, pour tester la recherche. Ce logement n’est ni à louer ni à vendre.",
    failed: place => `Les annonces d’exemple pour ${place} n’ont pas pu être chargées, car Repliers n’a pas répondu. Réessayez dans quelques minutes.`,
    credits: (publisher, when, rate) => `Annonces\u00a0: <a>${publisher}</a>, chargées le ${day(when)}, au plus 200 à louer et 200 à vendre par ville. Les temps de trajet sont estimés d’après la distance.${rate ? ` Le coût mensuel d’un logement à vendre compte les intérêts sur le prix total à ${rate}, la moyenne sur 30 ans publiée par Freddie Mac le 24 décembre 2026.` : ""}`,
    count: (tenure, some, here, all, region) => `${region}\u00a0: ${number(all, "fr")} logements ${tenure === "rent" ? "à louer" : "à vendre"}, dont ${number(here, "fr")} chargés ici. ${some === 0 ? "Aucun ne vous convient pour le moment" : some === 1 ? "Un seul vous convient" : `${number(some, "fr")} vous conviennent`}.`,
    part: (tenure, here, all) => `Chargés et consultés ici\u00a0: ${number(here, "fr")} des ${number(all, "fr")} logements ${tenure === "rent" ? "à louer" : "à vendre"}.`, picture: "Image et mention «\u00a0Sample Data\u00a0»\u00a0: Repliers",
  },
  kind: { label: "Louer ou acheter", rent: "Louer", buy: "Acheter", budget: "Budget d’achat", monthly: amount => `environ ${amount} par mois avec intérêts et charges` },
  capsule: {
    label: "Critères de recherche", open: (conditions, n) => `Critères de recherche\u00a0: ${conditions}. ${homes(n)}. Ouvrir pour modifier la recherche`, everything: "aucun",
    more: "Ajouter des critères ou un budget", close: "Fermer", talk: "Conversation", rules: "Critères actuels",
    field: "Modifier la recherche", placeholder: "Un changement ou une précision", about: home => `Une question sur ${home}, ou un changement`,
    send: "Envoyer", hide: "Masquer cette réponse", show: n => `Afficher ${homes(n)}`, latest: "Revenir à la dernière recherche", reading: "Lecture de votre message",
  },
  talk: {
    empty: "Pas besoin de penser en critères. Dites-moi comment vous vivez aujourd’hui, ce qui ne va pas et pourquoi vous voulez déménager. Je fais le lien avec les logements, et la liste derrière ne change que si vous le demandez.", thinking: "Je réfléchis à ce que vous avez dit",
    steps: n => count("fr", n, "étape", "étapes"),
    show: "Afficher", first: (home, price) => `${home} arrive en tête, à ${price} par mois`, from: price => `à partir de ${price}`,
    again: (label, n) => `${label}, ${homes(n)}. Afficher de nouveau cette recherche`, now: (label, n) => `${label}, ${homes(n)}. Affichée en ce moment`,
    same: "Les mêmes logements restent en tête, donc la liste ne change pas.", shared: "Recherche partagée",
  },
  rules: {
    needs: "Résumé de vos besoins", needsNote: "Tiré de cette conversation et utilisé seulement pour cette recherche.",
    topics: { reason: "Motif du déménagement", present: "Logement actuel", household: "Occupants", daily: "Quotidien", priorities: "Priorités principales", tradeoffs: "Concessions possibles", timing: "Date d’emménagement" },
    budget: "Budget mensuel", slider: "Budget mensuel", unset: "Non fixé",
    groups: { must: "Critères obligatoires", aim: "Critères prioritaires", assumed: "Critères pris en compte par défaut", scope: "Logements non affichés" },
    rulesOut: n => `Écarte ${homes(n)}.`, saves: amount => `Sans ce critère, vous pourriez économiser ${amount} par mois.`,
    levels: ["Faible", "Moyen", "Élevé"], level: (name, now, next) => `${name}\u00a0: ${now.toLowerCase()}. Passer à ${said(next.toLowerCase())}`,
    weighs: (name, level) => `${name}\u00a0: ${level.toLowerCase()}`,
    include: name => `Inclure ${said(name)}`, remove: name => `Retirer ${said(name)}`, without: name => `Sans ${said(name)}`, upTo: amount => `Jusqu’à ${amount}`,
  },
  stage: {
    count: (n, all, region) => n === 0 ? `Aucun logement sur ${number(all, "fr")} ne vous convient ${at(region)}.` : `${homes(n)} sur ${number(all, "fr")} ${n < 2 ? "vous convient" : "vous conviennent"} ${at(region)}.`,
    ways: (n, budget) => `${n === 2 ? "Deux" : "Trois"} recommandations pour un budget de ${budget}`,
    most: (home, budget) => `Meilleur résultat${budget ? ` pour ${budget}` : ""}\u00a0: ${home}`, none: "Aucun logement ne remplit tous les critères",
    offer: (label, n) => `${label}\u00a0: ${homes(n)}`,
    picks: { best: "Meilleur résultat", value: "Meilleur rapport qualité-prix", stretch: "Option plus chère" }, isNew: "Nouveau", gives: "Avantage", costs: "Inconvénient",
    perMonth: " par mois", applyBy: date => `Candidature jusqu’au ${day(date)}`, fit: n => `Note ${n}`, save: home => `Enregistrer ${home}`, unsave: home => `Retirer ${home} des logements enregistrés`,
    swap: "Modification suggérée", swapDo: "Appliquer la suggestion", moreHomes: n => `${homes(n)} de plus`, less: amount => `${amount} de moins par mois`, extra: amount => `${amount} de plus par mois`,
    windowsLabel: "Ensoleillement et taille des fenêtres", windowsFrom: "Grandes fenêtres", windowsTo: "Le côté ensoleillé",
    windowsWhy: (split, all) => `Ici, dans ${homes(split)} sur ${number(all, "fr")}, un côté reçoit plus de 4 heures de soleil en mars et un autre moins d’une heure, quelles que soient les vitres. Le classement suit donc le soleil, et chaque logement indique quel côté demander.`,
    rest: n => n === 1 ? "Autre logement" : `Autres logements (${number(n, "fr")}), par note`, showMore: n => `En afficher ${n} de plus`,
    nearly: "Logements auxquels il manque un critère", nearlyWhy: "Il leur manque un critère de peu et ils passeraient devant le meilleur résultat.",
    prices: "Effet de chaque caractéristique sur le loyer", pricesWhy: region => `Estimé à partir des loyers d’aujourd’hui ${at(region)}, toutes choses égales par ailleurs. La fourchette indique où se situe le plus probablement le vrai chiffre.`,
    range: (low, high) => `de ${low} à ${high} par mois`,
    credits: (publisher, when) => `Logements publiés par <a>${publisher}</a>, vérifiés le ${day(when)}. Bâtiments, rues et lieux © les contributeurs d’OpenStreetMap et Overture Maps Foundation. Le soleil, le bruit et les temps de trajet sont nos calculs. <b>Comment nous calculons</b>`,
    moved: place => `Le budget et les destinations fixés pour ${place} ne s’appliquent pas ici. Vous pouvez en définir d’autres dans la barre ci-dessous.`,
    alike: (n, from) => `${homes(n)} de plus à cette adresse, de même surface, à partir de ${from}`, fewer: "Masquer les logements similaires",
    loading: "Chargement des logements",
  },
  chart: {
    label: "Coût mensuel et note", title: "Coût mensuel et note", enough: amount => `Payer plus de ${amount} n’apporte rien de mieux adapté aujourd’hui.`,
    next: (amount, points) => `Le premier logement mieux noté coûte ${amount} de plus par mois, pour ${count("fr", points, "point", "points")} de plus.`,
    // Not "point": the sentence before counts points of the score.
    how: "Chaque rond est un logement, et la ligne relie les meilleurs pour leur prix.", drag: "Faites glisser votre budget pour voir ce qui change.",
    alt: n => `${homes(n)} selon le coût mensuel et la note. La liste ci-dessous montre les mêmes logements.`, fit: "Note", budget: "Budget", point: (price, fit) => `${price} par mois, note ${fit}`,
  },
  income: {
    title: "Conditions de revenus", why: "Ici, chaque logement a un plafond de revenus. Indiquez combien de personnes y vivront et ce que vous gagnez ensemble avant impôt. Vous ne verrez que les logements auxquels vous pouvez candidater. Ces informations restent sur cette page.",
    people: "Personnes", amount: { month: "Revenus mensuels", year: "Revenus annuels" }, submit: "Voir les logements accessibles",
    label: "Conditions de revenus", only: who => `Seulement les logements auxquels un foyer de <b>${who}</b> peut candidater.`, who: (n, income, per) => income ? `${people(n)}, ${income} par ${per === "year" ? "an" : "mois"}` : people(n),
    change: "Modifier", all: "Tout afficher", any: "Tous les revenus",
    limits: { month: "Revenus mensuels du foyer avant impôt", year: "Revenus annuels du foyer avant impôt" }, household: "Tout foyer",
    between: (low, high) => `De ${low} à ${high}`, most: high => `Jusqu’à ${high}`, least: low => `À partir de ${low}`, none: "Sans plafond",
  },
  home: {
    more: "Autres informations", map: home => `${home} et les bâtiments autour`,
    viewMode: "Mode d’affichage", viewPlan: "Plan des environs", viewStreet: "Vue de la rue", viewPhoto: "Photo", openStreet: "Ouvrir Google Street View", streetSource: "Google Street View",
    streetNotice: taken => taken ? `Vue de la rue, et non du logement lui-même. Photo prise en ${taken}.` : "Vue de la rue, et non du logement lui-même.", photoSource: credit => `Source\u00a0: ${credit}`,
    back: n => n < 2 ? "Retour à la liste" : `Les ${number(n, "fr")} logements`, all: "Tous les logements", save: "Enregistrer", saved: "Enregistré", publisher: "Ouvrir la page de l’annonceur", unpriced: "Prix non précisé",
    plan: (home, time) => `${home} et les bâtiments alentour à ${time}`, season: "Saison", days: ["21 déc.", "21 mars", "21 juin"], time: "Heure de la journée",
    lit: (side, floor) => `Le soleil éclaire ${side}${floor != null ? `, à hauteur du ${floorName(floor)}` : ""}.`, blocked: "Les bâtiments alentour cachent le soleil à cette heure.", down: "Le soleil est sous l’horizon.",
    cost: "Coût mensuel", estimate: "(estimation)", access: "Mode de candidature", ask: "Questions à poser à l’annonceur",
    serves: fit => `Note selon vos critères\u00a0: ${fit} sur 100`, basis: { published: "Indiqué par l’annonceur", computed: "Calculé à partir de cartes", unknown: "Inconnu" },
    sun: "Heures de soleil de chaque côté", facing: "Orientation", sunNote: (floor, assumed) => `Par ciel dégagé, ${floor == null ? "à un étage intermédiaire" : `au ${floorName(floor)}`}. ${assumed ? "Certaines hauteurs de bâtiments voisins sont supposées. " : ""}L’annonceur n’indique pas l’orientation du logement.`,
    around: "Lieux à proximité", near: { transit: "Transports", grocery: "Supermarché", park: "Parc", water: "Eau", school: "École", gym: "Salle de sport" }, toCentre: (minutes, place) => `environ ${minutes}\u00a0min jusqu’à ${place}`,
    against: "Comparaison avec le meilleur résultat", thisOne: "Ce logement", monthly: "Coût mensuel", fit: "Note", size: "Surface", to: place => `Jusqu’à ${place}`, minutes: n => `${n}\u00a0min`,
    sides: home => `Soleil de chaque côté de ${home}, par ciel dégagé en mars.`, hours: (side, hours) => `côté ${side} ${comma(hours)}\u00a0h`, gone: "Ce logement n’est plus proposé",
  },
  auth: {
    in: "Connexion", up: "Créer un compte", reset: "Réinitialiser le mot de passe", sent: "E-mail envoyé",
    why: "Gardez les logements qui vous plaisent et ouvrez-les sur n’importe quel appareil.", whySave: "Connectez-vous pour enregistrer ce logement.", whyReset: "Saisissez l’adresse e-mail de votre compte pour demander un lien de réinitialisation.",
    sentReset: email => `Si <b>${email}</b> a un compte, vous recevrez un lien de réinitialisation. Ouvrez-le dans ce navigateur.`, sentUp: email => `Cherchez un lien de confirmation dans la boîte de <b>${email}</b>. Ouvrez-le dans ce navigateur pour terminer l’inscription.`,
    email: "Adresse e-mail", emailWrong: "Saisissez votre adresse e-mail complète, par exemple nom@example.com.", password: "Mot de passe", passwordHint: "Utilisez au moins 10 caractères.", passwordWrong: "Saisissez votre mot de passe.", show: "Afficher le mot de passe", hide: "Masquer le mot de passe",
    forgot: "Mot de passe oublié\u00a0?", wait: "Veuillez patienter…", sendReset: "Envoyer le lien", create: "Créer un compte", signIn: "Se connecter",
    ready: "Tout est prêt\u00a0?", have: "Vous avez déjà un compte\u00a0?", isNew: "Première fois sur DeepHome\u00a0?", toUp: "Créer un compte", useEmail: "Utiliser plutôt une adresse e-mail",
    key: "Utiliser une clé privée", keyUp: "Créer un compte sans e-mail", again: "Demander un autre lien", sending: "Envoi…", resent: "Un autre lien a été demandé.", close: "Fermer",
    keyIn: "Connectez-vous avec votre clé", keyNew: "Créer un compte privé", keySave: "Conservez votre clé de connexion",
    keyInWhy: "Saisissez la clé que vous avez conservée en créant votre compte privé.", keyNewWhy: "Enregistrez des logements sur tous vos appareils avec une seule clé privée. Vous pouvez commencer tout de suite, sans adresse e-mail.",
    keySaveWhy: "Conservez cette clé dans votre gestionnaire de mots de passe avant de continuer. Toute personne qui l’a peut ouvrir votre compte. DeepHome ne peut pas remplacer une clé perdue.",
    keyLabel: "Clé de connexion", keyYours: "Votre clé de connexion", keyWrong: "Saisissez votre clé de connexion complète, qui commence par dh1_.", keyMake: "Créer un compte privé", keyMaking: "Création du compte…", keyCopy: "Copier la clé", keyCopied: "Copiée", keySaved: "J’ai conservé ma clé", keyEnter: "Se connecter avec la clé", keyEntering: "Connexion…", keyHave: "Vous avez déjà une clé\u00a0? Se connecter",
    newPassword: "Choisissez un nouveau mot de passe", newLabel: "Nouveau mot de passe", newSave: "Enregistrer le mot de passe", newSaving: "Enregistrement…", newDone: "Mot de passe modifié", newDoneWhy: "Utilisez-le à votre prochaine connexion.", newChecking: "Vérification de votre lien…", newExpired: "Ce lien a expiré. Demandez-en un autre pour réinitialiser votre mot de passe.", newKeyAccount: "Votre compte privé utilise la clé de connexion que vous avez conservée. Il n’a donc pas de mot de passe.", seeSaved: "Voir vos logements enregistrés",
    problems: {
      link: "Ce lien n’a pas pu ouvrir de session dans ce navigateur. Si vous avez confirmé votre adresse e-mail, connectez-vous ici. Vous pouvez demander un nouveau lien si besoin.",
      invalid_credentials: "L’adresse e-mail ou le mot de passe est incorrect.", weak_password: "Choisissez un mot de passe plus long et plus difficile à deviner.", user_already_exists: "Un compte utilise déjà cette adresse e-mail. Connectez-vous pour continuer.", email_not_confirmed: "Confirmez votre adresse e-mail avant de vous connecter.",
      over_request_rate_limit: "Trop de tentatives. Attendez un moment, puis réessayez.", over_email_send_rate_limit: "L’envoi d’e-mails est saturé. Réessayez plus tard, ou créez un compte avec une clé de connexion privée.", resend: "Impossible d’envoyer un autre e-mail pour le moment. Réessayez plus tard.",
      unreachable: "Nous n’avons pas pu accéder à votre compte. Réessayez.", unavailable: "Les comptes sont momentanément indisponibles. Réessayez dans un instant.", notSaved: "La connexion a réussi, mais ce logement n’a pas pu être enregistré. Appuyez de nouveau sur le cœur.",
      keyMany: "Trop de comptes ont été créés récemment. Réessayez plus tard ou utilisez une adresse e-mail.", keyNone: "La clé de connexion n’a pas pu être créée. Réessayez ou utilisez une adresse e-mail.", keyRefused: "Cette clé n’a pas permis de vous connecter. Vérifiez que vous l’avez copiée en entier.", copy: "Sélectionnez la clé et copiez-la vous-même.",
      same_password: "Choisissez un mot de passe différent de l’actuel.", newFailed: "Nous n’avons pas pu modifier votre mot de passe. Demandez un nouveau lien de réinitialisation et réessayez.",
    },
  },
  account: { title: "Compte", out: "Aucun compte n’est connecté.", key: "Compte à clé privée", saved: "Logements enregistrés", signOut: "Se déconnecter", signingOut: "Déconnexion…", failed: "La déconnexion a échoué. Réessayez." },
  saved: {
    title: "Logements enregistrés", signedOut: "Connectez-vous pour garder des logements ici et les ouvrir sur n’importe quel appareil.", empty: "Les logements que vous enregistrez apparaissent ici.", find: "Chercher un logement", loading: "Chargement de vos logements enregistrés",
    failed: "Vos logements enregistrés n’ont pas pu être chargés. Vérifiez votre connexion.", unsaved: "Ce changement n’a pas pu être enregistré. Réessayez.", retry: "Réessayer", nothing: "Il n’y a plus rien d’enregistré.", choose: "Choisissez-en deux ou trois pour les comparer.",
    compareAll: n => n === 2 ? "Comparer les deux" : "Comparer les trois", gone: "Logements qui ne sont plus proposés", goneWhy: "Ces logements ne sont pas parmi ceux que DeepHome peut vérifier aujourd’hui. Ils sont donc sans doute déjà pris.", goneHome: "Un logement retiré",
    earlier: city => `${city}, de notre ancienne liste canadienne`, on: date => `Enregistré le ${day(date)}`, ask: publisher => `Demander à ${publisher}`, thePublisher: "l’annonceur", remove: "Retirer", removeOne: home => `Retirer ${home} des logements enregistrés`, again: home => `Enregistrer de nouveau ${home}`,
    compare: "Comparer", one: "Ajoutez-en un", clear: "Effacer", taken: when => `${when}. Sans doute déjà pris.`, sun: hours => `${hours} de soleil en mars`, toCentre: (minutes, place) => `${minutes}\u00a0min jusqu’à ${place}`,
    side: n => `${n === 2 ? "Deux" : "Trois"} logements côte à côte`, back: "Tous les logements enregistrés", unknown: "Inconnu",
    rows: { cost: "Coût", size: "Surface", floor: "Étage", sun: "Soleil en mars", centre: "Jusqu’au centre", given: "Mode d’attribution" }, asking: "prix demandé", month: "par mois", part: (label, amount, estimate) => `${label} ${amount}${estimate ? " (estimation)" : ""}`,
    lift: "Avec ascenseur", noLift: "Sans ascenseur", hours: (low, high) => high ? `${comma(low)} à ${comma(high)}\u00a0h` : `${comma(low)}\u00a0h`,
    note: "Le soleil est donné par ciel dégagé, du côté le plus sombre du bâtiment au plus lumineux, car les annonceurs indiquent rarement l’orientation du logement. <a>Comment nous calculons</a>",
  },
  lost: { title: "Page introuvable", why: "Le lien est peut-être ancien ou mal saisi. S’il menait à un logement, celui-ci n’est plus proposé.", action: "Chercher un logement",
    home: "Ce logement n’est plus proposé", homeWhy: "Son annonceur l’a retiré, ou nous n’avons pas pu confirmer qu’il est encore disponible. DeepHome ne garde que les logements qu’il peut vérifier.", today: "Voir les logements disponibles" },
};
