/**
 * French as the reader understands it. Each phrase on the right becomes the English on the left. The first line that fits
 * wins and nothing is read twice, so a phrase stands above the words it is made of, "sans marches" above "sans".
 * Everything is written the way a sentence arrives: no accents, and a space after an elided letter, "l ascenseur". The
 * patterns in read.ts and knowledge.ts then exist only once. New words are a line here.
 */
const of = "(?: (?:de la|de l|du|des|de|d une?|d|au|aux|a la|a l|a))";
export const french = String.raw`
open view = (?:sans|pas de|aucun) vis a vis
anywhere = (?:partout|n importe ou|peu importe ou|ou que ce soit)(?: ailleurs)?
except = (?:en dehors|hors|a l exterieur|a l ecart)(?: (?:de|du|d))?(?= (?:l |la |le )?[\ue100-\ue1ff])|ailleurs (?:qu|que)
not an option = (?:hors de|pas) question(?= *(?:$|[,.;!]))
dont want = (?:il est )?(?:hors de|pas) question (?:d|de|que)
no pets = (?:pas d |aucun |sans )?(?:animaux|animal)(?: de compagnie)? (?:refuses?|interdits?|non (?:acceptes?|admis|autorises?))
no budget limit = (?:pas|sans|aucune) (?:de |d )?limite (?:de |d )?(?:budget|prix|loyer)|budget (?:illimite|ouvert|libre)|(?:(?:le|mon|notre) )?(?:budget|prix|loyer) (?:n a (?:pas d |aucune |plus d )importance|importe peu|n est pas (?:un probleme|important)|ne compte pas|m est egal)|peu importe (?:le |mon |notre )?(?:budget|prix|loyer)|l argent n est pas un probleme|quel que soit le (?:prix|budget|loyer)
is not important = (?:c est |n est |ne sont |est |sont |n etait )(?:pas|plus) (?:si |tres |vraiment |du tout |une )*(?:necessaires?|importante?s?|indispensables?|obligatoires?|prioritaires?|priorite|essentiel(?:le)?s?|grave|utiles?)
doesnt matter = (?:n a|n ont) (?:pas d|plus d|aucune) importance|importe(?:nt)? peu|ne comptent? (?:pas|plus)|(?:m |nous )?(?:est|sont) egale?s?|peu importe(?= *(?:$|[,.;!]))|on (?:s en passe|peut s en passer)
no need for = (?:(?:je|on|nous|il) )?(?:n (?:ai|a|avons|y a) )?pas (?:vraiment )?besoin${of}?|(?:n (?:ai|a|avons|y a) )?plus besoin${of}
forget the = (?:(?:je|on|nous) )?(?:(?:peux|peut|pouvons) )?(?:me|se|nous) passer${of}|(?:peu importe|tant pis pour) (?:les?|la|l)|(?:je me |je m en |on s en |nous nous )(?:fiche|fichons|moque|moquons)${of}?|ne (?:me|nous) (?:derange|genent?|importent?) pas|(?:on |vous pouvez |tu peux )?(?:oubli(?:e|ez|ons|er)|laiss(?:e|ez|ons|er) tomber|enlev(?:e|ez|ons|er)|retir(?:e|ez|ons|er)|supprim(?:e|ez|ons|er)|abandonn(?:e|ez|ons|er)|annul(?:e|ez|er))(?: (?:les?|la|l|mon|ma|notre))?|ne (?:veux|veut|voulons) plus${of}
start over = (?:on |tout )?(?:recommenc(?:e|er|ez|ons)|repart(?:ir|ons|ez) (?:de|a) zero|reinitialis(?:er|e|ez)|tout effacer|nouvelle recherche)(?: (?:de|a) zero| tout)?
without the = loin (?:du|de la|de l|des|de|d une?|d)(?= (?:bruit|route|grande|circulation|trafic|voie|autoroute|train|rue|boulevard|agitation|bars?))
not far from the = pas (?:trop |tres |si )?loin${of}
too far = trop (?:loin|eloignee?s?)
no higher than = (?:pas|jamais|rien) (?:plus haut|au dessus|au dela)(?: (?:que|qu|de|du|d))?(?: (?:le|la|l|au|un))?(?= floor)
cant pay more = (?:(?:je|on|nous) )?(?:ne |n )?(?:peux|peut|pouvons|pourrais|pourrait|pourrions|veux|veut|voulons) pas (?:payer|mettre|depenser|monter|aller|augmenter)(?: (?:le|mon|notre) (?:budget|loyer))?(?: (?:plus|davantage))?(?: (?:haut|cher|loin))?(?! (?:de|d|que|qu|plus|au|a|autant))
no more than = (?:(?:je|on|nous|il|elle|ca|cela) )?(?:ne |n )?(?:peux|peut|pouvons|pourrais|pourrait|pourrions|dois|doit|devrait|devrais|veux|veut|voulons|voudrais|voudrait|souhaite|souhaitons) (?:surtout |vraiment |absolument )?pas (?:(?:etre|payer|mettre|depenser|aller|monter|couter|coute|permettre|me|nous|qu|que|il|le|un|de|du|loyer) )*(?:plus (?:de|d|que|cher que)|au (?:dela|dessus) (?:de|des|d)|superieure? a|(?:depasser|exceder)(?: (?:les|le))?)|pas plus (?:de|d)|(?:qui )?(?:ne )?(?:depasse|depassant|excede|excedant) pas|sans depasser|ne doit pas depasser
cheap = (?:pas |peu )(?:trop |tres )?(?:chere?s?|couteu(?:x|se|ses)|onereu(?:x|se))|bon marche|abordables?|economiques?|(?:loyers?|prix) (?:modere|raisonnable|accessible|bas|doux|correct)s?|petits? (?:prix|loyers?)
or less = ou moins
if possible = si (?:c est )?possible|si (?:vous pouvez|on peut)|dans la mesure du possible
ideally = de preference|idealement|dans l ideal|l ideal(?: serait| est| ce serait)?|eventuellement|peut etre|pourquoi pas|en bonus|je prefere(?:rais)?|on prefere(?:rait)?|nous prefer(?:ons|erions)
would be nice = (?:ce )?(?:serait|sera) (?:bien|super|top|genial|parfait|sympa|un plus|appreciable|ideal|apprecie|chouette)|(?:est |c est )?un (?:vrai )?plus(?= *(?:$|[,.;!]))
the most important is = (?:(?:le|la|ce qui est|ce qui compte) )?(?:plus importante?|le plus)(?: (?:pour (?:moi|nous)|a mes yeux))?(?: c est| est|(?= [a-z]))(?<=important.{0,24})|(?:ma |notre )?priorite(?: numero un| absolue)?(?: c est| est|${of})|avant tout|en priorite
is essential = (?:(?:est|sont|c est) )?(?:tres |vraiment |absolument )?(?:indispensables?|essentiel(?:le)?s?|primordiale?s?|imperatif|imperative|obligatoires?|cruciale?s?|non negociables?)|(?:est|sont|c est) (?:tres |vraiment |super )?importante?s?
need = il (?:me|nous|m en|en) (?:faut|faudrait)(?: absolument)?|(?:(?:j |on |nous )?(?:ai|a|avons|aurais|aurait|aurions) )?(?:absolument )?besoin${of}?
must be = il faut(?: absolument)?(?: que ce soit| etre| avoir)?|(?:doit|doivent|devrait)(?: absolument)?(?: etre| avoir)?|imperativement|obligatoirement|absolument
raise the budget by = (?:augment|hauss|relev|mont)(?:er|e|ez|ons) (?:(?:le|mon|notre) budget )?(?:de|d)(?= ?\d)
raise the budget to = (?:augment|hauss|relev|mont|pass)(?:er|e|ez|ons) (?:(?:le|mon|notre) budget )?(?:jusqu )?(?:a)(?= ?\d)
i can pay more = (?:(?:je|on|nous) )?(?:peux|peut|pouvons|pourrais|pourrait|pourrions) (?:payer|mettre|depenser|monter|aller|augmenter)(?: un (?:petit )?peu| encore| le budget| mon budget)*(?: plus(?: (?:haut|loin|cher))?)(?! de \d)|(?:(?:je|on|nous) )?(?:peux|peut|pouvons|pourrais|pourrait|pourrions) (?:monter|augmenter)(?: un (?:petit )?peu)?(?: le budget| mon budget)?(?! a| jusqu)|(?:augment|hauss|relev)(?:er|e|ez|ons)(?: un (?:petit )?peu)? (?:le|mon|notre) budget(?: un (?:petit )?peu)?(?! ?\d)
can pay = (?:(?:je|on|nous) )?(?:peux|peut|pouvons|pourrais|pourrait|pourrions) (?:payer|mettre|depenser|aller|monter)
lower the budget by = (?:baiss|diminu|redui|descend)(?:er|e|ez|ons|re|s|sez|sons) (?:(?:le|mon|notre) budget )?(?:de|d)(?= ?\d)
lower the budget to = (?:baiss|diminu|redui|descend)(?:er|e|ez|ons|re|s|sez|sons) (?:(?:le|mon|notre) budget )?(?:jusqu )?a(?= ?\d)
cheapest = (?:les?|la) moins chere?s?(?: possible)?|au meilleur prix
cheaper = (?:payer|depenser) moins(?! (?:de|d) ?\d)|(?:beaucoup |bien |encore )?moins (?:chere?s?|couteu(?:x|se|ses)|eleves?)|meilleur marche|(?:baiss|diminu|redui)(?:er|e|ez|ons|re|s|sez|sons)(?: un (?:petit )?peu)? (?:les?|la|mon|notre) (?:prix|loyer|budget)
too expensive = (?:(?:je|on|nous) )?(?:ne )?(?:peux|peut|pouvons) pas (?:payer|mettre|depenser) (?:autant|tant)|(?:beaucoup |bien |encore |quand meme )?trop (?:chere?s?|couteu(?:x|se|ses)|eleves?)|(?:hors|au dessus)${of}?(?: (?:mon|notre|le))? budget|depasse (?:mon|notre|le) budget
good value = (?:une? |de )?bons? (?:affaires?|plans?|rapport qualite prix|prix)|bonnes? affaires?|(?:meilleur )?rapport qualite prix
tight budget = (?:petit|faible) budget|budget (?:serre|limite|modeste|reduit|restreint)
up to = jusqu (?:a|au|aux)
at most = au (?:plus|maximum|max)|maxi|maximum|max|tout au plus|grand maximum
at least = au (?:moins|minimum)|minimum|mini|a partir${of}|plus (?:de|d)(?= ?\d)|superieure? a
under = (?:a |en )?moins (?:de|d)|en dessous (?:de|du|d)|inferieure? a|sous(?= ?\d)
around = environ|autour (?:de|des)|a peu pres|aux alentours (?:de|des)|dans les(?= ?\d)
per month = par mois|mensuel(?:le)?s?|/ ?mois|au mois|chaque mois|mensuellement
per week = par semaine|hebdomadaires?
per year = par an(?:nee)?|annuel(?:le)?s?|/ ?an|a l annee
all in = (?:toutes )?(?:charges|tout) (?:comprises?|incluse?s?|compris|inclus)|cc|toutes charges
rent = loyers?
price = prix|tarifs?
kr = couronnes?(?: suedoises?)?
how much = combien(?: est ce qu(?:e|))?|(?:a )?quel(?:le)? (?:est (?:le|la) )?(?:prix|cout|surcout)(?: supplementaire)?(?= )
costs = (?:ca )?(?:coute(?:nt)?|vau(?:t|dent)|couterait)
why = pourquoi
compare = compar(?:er|e|ez|ons|aison)
whats the difference = quelle(?: est la)? difference|quelles(?: sont les)? differences
big windows = (?:de )?(?:tres )?(?:grandes?|larges|hautes|immenses) (?:fenetres?|baies?|vitres|ouvertures)(?: vitrees?)?|fenetres? (?:(?:assez|tres|bien|vraiment) )?(?:grandes?|larges|immenses|hautes)|baies? vitrees?
morning sun = (?:soleil|lumiere|ensoleille[es]*|lumineu(?:x|se)) (?:du|le|au) matin|(?:exposee?|exposition|orientee?|orientation|plein) (?:a l )?est|matin ensoleille
evening sun = (?:soleil|lumiere|ensoleille[es]*|lumineu(?:x|se)) (?:du|le|en|l|au|de|d) ?(?:soir|soiree|fin de journee|fin d apres midi|apres midi|la fin de journee)|(?:exposee?|exposition|orientee?|orientation|plein) (?:a l )?ouest|couchers? (?:de|du) soleil|soleil couchant
winter sun = (?:soleil|lumiere|ensoleille[es]*|lumineu(?:x|se)) (?:(?:meme )?en |l |d |de l )hiver
south facing = (?:exposee?|exposition|orientee?|orientation) (?:plein )?(?:au )?sud|plein sud
brighter = plus (?:lumineu(?:x|se|ses)|clairs?|claires?|ensoleille[es]*)|plus de (?:lumiere|soleil|clarte)|mieux (?:eclairee?|exposee?)
too dark = (?:trop |tres |assez )?(?:sombres?|obscure?s?)|manque de lumiere
lots of light = (?:beaucoup |plein |bien )(?:de |d )?(?:lumiere|soleil|clarte)(?: naturelle| du jour)?
bright = (?:traversante?|double (?:exposition|orientation))s?|lumineu(?:x|se|ses)|(?<!est )clairs?|claires?|clarte|luminosite|bien (?:eclairee?|exposee?)s?
daylight = lumiere(?: (?:naturelle|du jour))?
sunny = ensoleille(?:e|s|es)?|soleil|ensoleillement
quieter = plus (?:calmes?|tranquilles?|silencieu(?:x|se)|paisibles?)|moins (?:bruyante?s?|de bruit)
too noisy = trop (?:bruyante?s?|de bruit)
noise = (?:le |du |de )?bruits?|nuisances?(?: sonores?)?|vacarme|bruyante?s?|circulation|trafic
quiet = au calme|calmes?|silencieu(?:x|se|ses)|silence|tranquilles?|tranquillite|paisibles?|insonorisee?s?|(?:bien |bonne )?(?:isolee?s?|isolation)(?: phonique| du bruit)?|(?:(?:qui )?donn(?:e|ent|ant|er) )?(?:sur|cote) (?:la |une )?cour(?: interieure)?|sommeil leger|(?:pouvoir )?(?:bien |mal )?dormir(?: tranquille)?|(?:je |on )?(?:dors|dort|dormons) mal
highway = autoroutes?|peripherique|rocade|grande? (?:route|axe)
railway = voies? ferrees?|rails|chemin de fer
busy street = (?:rue|route|boulevard|avenue) (?:tres )?(?:passante?|animee?|bruyante?|frequentee?)
city centre = (?:(?:le |en plein |plein |hyper ?)?centre ville|hypercentre|coeur de (?:la )?ville|en plein centre)
short commute = (?:courts? |petits? )(?:trajets?|temps de (?:trajet|transport))|(?:trajets?|temps de (?:trajet|transport)) (?:tres )?(?:courts?|rapides?|reduits?)
well connected = bien (?:desservie?s?|relie?e?s?|connectee?s?)
closer = plus (?:pres|proches?|centrale?|centraux)(?:${of})?
walking distance to = accessible a pied|a (?:quelques )?(?:deux |2 )?pas (?:de la|de l|du|des|de|d)
near my work = (?:(?:pres|proche|a cote|non loin) (?:du|de mon|de notre)) (?:travail|bureau|boulot|lieu de travail)
near the = (?:tout |assez )?(?:(?:pres|proche|a proximite|a cote|aux abords|autour|vers|non loin)${of}|proche|a proximite|pas loin${of})
within = (?:a|en)(?= (?:environ )?\d+ ?(?:min|mn|minutes?)\b)
minutes = mn(?= )|mins|minutes?
walk = (?:de marche|a pied)
by metro = en (?:metro|tram|train|bus|velo|voiture|transports?(?: en commun)?)|de (?:metro|train|bus|transports?|route|trajet)
door to door = porte a porte
public transport = transports?(?: en commun| publics?)?
metro = metro|rer|tram(?:way)?
station = (?:station|arret)s?(?: de (?:metro|tram|bus|train))?|gares?
commute = trajets?|temps de (?:trajet|transport)|deplacements?
to = pour (?:aller|me rendre|rejoindre)(?: (?:a|au|en|jusqu a))?
i dont work = (?:(?:je|j|on|nous) )?(?:ne |n )(?:travaill(?:e|ons)|etudi(?:e|ons)) (?:pas|plus)
i work = (?:(?:je |j |on |nous |et |qui )+)?(?:travaill(?:e|ons|ant)|boss(?:e|ons))(?! (?:a|de|depuis) (?:la maison|chez|domicile))
study = (?:va|vont|vais|allons|aller) (?:(?:a|en) (?:(?:l|la) )?|au )(?:ecole|maternelle|college|lycee|creche|garderie|fac|cours)(?= (?:a|au|en|dans) )|scolarisee?s?(?= (?:a|au|en|dans) )
i study = (?:(?:je |j |on |nous |et |qui )+)?(?:etudi(?:e|ons|ant)(?= (?:a|au|en|la|dans))|(?:fais|faisons) (?:mes|nos) etudes|vais (?:a la fac|en cours))|(?:mes|nos) (?:etudes|cours)(?: sont| se passent)?
live = (?:aller )?(?:habiter|vivre|loger)|aller(?= a )|(?:m |nous |s )?installer|emmenager|demenager
home office = (?:(?:en|du|le|faire du|pour le) )?teletravail(?:le|ler|lons)?|(?:(?:une?|d une?|le) )?(?:bureau|piece|coin|espace|endroit)(?: (?:pour|de|a))? (?:travail(?:ler)?|bureau|teletravail(?:ler)?)|(?:avec |et )?(?:un|d un) (?:vrai |petit )?bureau(?: (?:a la maison|separe|independant|ferme))?|travaill(?:e|er|ons) (?:souvent )?(?:a|de|depuis) (?:la maison|chez (?:moi|nous)|domicile)|bureau (?:separe|independant|ferme)
from my office = (?:du|de mon|de notre) (?:bureau|travail|boulot|lieu de travail)
to my office = (?:jusqu )?(?:au|a mon|a notre) (?:bureau|travail|boulot|lieu de travail)
my office = (?:mon|notre|le) (?:bureau|travail|boulot|lieu de travail)|travail|boulot
university = fac|faculte|universite|campus
one more bedroom = une chambre (?:de plus|en plus|supplementaire)|une autre chambre
one more room = une piece (?:de plus|en plus|supplementaire)|une autre piece
a room = une chambre
1 room = une (?:seule )?piece
sq ft = pieds? carres?|pi2
size = surface|superficie|taille
or more = (?:ou|et) (?:plus|davantage)(?: haut)?|ou au dessus|et au dela
bigger = (?:beaucoup |bien )?plus (?:grande?s?|spacieu(?:x|se|ses)|vastes?)|plus (?:d espace|de place|de surface)|agrandir
smaller = plus petite?s?|moins grande?s?
too small = (?:beaucoup |bien |un peu |vraiment )?trop (?:petite?s?|exigue?s?|etroite?s?|serree?s?)|mouchoir de poche
spacious = spacieu(?:x|se|ses)|vastes?
room for things = (?:de la )?place pour (?:mes|nos|ranger|stocker|les|mon|un) (?:affaires|choses|velos?|poussette|bagages)|beaucoup (?:d affaires|de choses)
space = (?:de l |d )?espaces?(?! verts?)|volumes?|de la place|assez de place
big = grande?s?
top floor = derniers? etages?|sous les toits
high floor = etages? (?:tres |plus |assez )?(?:eleves?|hauts?)|en hauteur|(?:haut|hauts) etages?|etages superieurs|plus haut
low floor = etages? (?:tres |plus |assez )?(?:bas|peu eleves?)|bas etages?|(?:premiers|petits) etages?
ground floor = rez de (?:chaussee|jardin|rue)|rdc
any floor = (?:n importe quel|peu importe l) etage
floor = etages?
washing machine = lave linge|machines? a laver|buanderie
dishwasher = lave vaisselle
air conditioning = climatisation|climatisee?|clim|air conditionne
unfurnished = (?:non |pas )meublee?s?|vides?
furnished = meublee?s?|avec (?:des )?meubles
parking = (?:une? )?(?:place|places) (?:de |pour )?(?:parking|stationnement|garage|la voiture)|parkings?|stationnement|garages?|me garer|se garer|place pour (?:la|ma|une) voiture
wheelchair accessible = (?:accessible )?(?:aux? |en |pour )?(?:pmr|fauteuils?(?: roulants?)?|handicapes?)|mobilite reduite|sans marches?
lift = ascenseurs?
cellar = caves?|celliers?|debarras|local (?:a velos?|de rangement)
storage = (?:espaces? de )?rangements?|placards?|dressing|armoires?
a new building = (?:une? |d une? |dans une? )?(?:immeuble|batiment|construction|residence|logement|appartement|programme)s? (?:neuf|neuve|recente?)s?|constructions? neuves?|du neuf|le neuf
renovated = (?:entierement |recemment |tout |bien )?(?:renovee?s?|refaite?s?(?: a neuf)?|remise? a neuf|reamenagee?)
newer = plus (?:recente?s?|modernes?|neuf|neuve)
too old = trop (?:vieux|vieille|ancien(?:ne)?s?)|vetustes?|delabree?s?|defraichie?s?
good condition = (?:en |tres )?(?:bon|parfait|excellent) etat|bien entretenue?
new = neuf|neuve|recente?s?
modern = modernes?
balcony = balcons?|loggias?
terrace = terrasses?
private garden = jardins? (?:privatif|prive)s?|(?:mon |notre )?propre jardin
garden = jardins?
green space = espaces? verts?|verdure|coin de verdure
nature = nature
forest = foret|bois(?= *(?:$|[,.;]|a|pour|et))
park = parcs?
running trails = courir|footing|jogging
sea = (?:la |de la )?mer|plages?
lake = lacs?
river = rivieres?|fleuve|quais?
water = (?:bord(?:s)? (?:de|d) l |l )?eau
open view = vues? (?:degagee|imprenable|panoramique|ouverte)s?|belles? vues?
view = vues? (?:sur|de) (?:la mer|l eau|le lac|le parc|la riviere|la ville|les toits)
view = vues?|panorama
gym = salles? de (?:sport|gym|fitness|muscu(?:lation)?)
supermarket = supermarches?|supermarkets?|epiceries?|superette
shops = commerces?|magasins?|boutiques?|commodites|faire (?:mes|nos|les|ses) courses|courses
no stairs = (?:pas|plus|sans|aucun) (?:d |de |les )?(?:escaliers?|marches)|(?:pas |ne (?:peux|veux) pas |sans )?(?:envie de )?monter (?:les |des |d )?(?:escaliers|etages|marches)
bad knees = (?:mal |problemes? )(?:aux?|de|du) (?:genoux?|dos)|genoux? (?:fragiles?|abimes?)
hate stairs = (?:(?:je )?(?:deteste|detestons)|horreur) (?:des |les )?(?:escaliers|marches)
stairs = escaliers?
kids = enfants(?: en bas age)?
child = enfant
baby = bebes?|nourrisson
son = fils
daughter = filles?
family = familles?|familiale?
schools = ecoles?|maternelle|colleges?|lycees?
day care = creches?|garderies?|nounou
playground = aires? de jeux
pets = (?:nos |mes |les )?(?:animaux|animal)(?: de compagnie| domestiques?)*(?: (?:sont )?(?:acceptes?|autorises?|admis|bienvenus|permis))?
dog = chien(?:ne)?s?|chiots?
cat = chats?|chatons?|chattes?
with a friend = avec (?:une?|des) amie?s?
my partner = (?:ma |mon )(?:copine|copain|femme|mari|compagnon|compagne|conjointe?|partenaire|ami|amie|fiancee?|epouse?|coloc(?:ataire)?|soeur|frere|mere|pere)
a couple = (?:(?:nous sommes |on est )?(?:en|un|jeune) )?(?:jeune )?couple
with a roommate = (?:en )?coloc(?:ation)?|avec un coloc(?:ataire)?
just me = (?:(?:je |j )?(?:vis|habite|vivrai|habiterai|suis) )?(?:tout |toute )?seule?s?|(?:juste|que|uniquement|seulement|rien que) (?:pour )?moi|celibataire|pour une (?:seule )?personne
student housing = (?:residence|logement|chambre|cite) (?:etudiante?|universitaire)s?
student = etudiante?s?
retired = retraitee?s?|a la retraite|personnes? agees?
young professional = jeunes? (?:actifs?|adultes?|travailleurs?|diplomee?s?)
social housing = logements? sociaux|logement social|hlm
low income = (?:bas|faibles?|petits?) revenus|revenus (?:modestes|faibles)
short term = courte duree|court terme|courts? sejours?|temporaires?(?:ment)?|provisoires?|sous (?:location|louer)|(?:pour )?quelques mois|(?<!dans )(?:pour )?[1-6] mois(?! (?:de |d )?(?:caution|preavis|loyer|garantie))
next month = (?:le |au |des le )?mois prochain
as soon as possible = (?:le |au )?plus (?:vite|tot|rapidement)(?: possible)?|des que possible|des maintenant|tout de suite|immediate?(?:ment)?|rapidement|vite|urgente?|urgence|d urgence|de suite
no waiting = (?:sans|pas d|pas de|peu d|courte|faible) (?:longue )?(?:file d )?(?:attente|attendre|liste d attente|queue)|sans attendre
to buy = (?:a |d )?(?:acheter|achat|vendre)|achetons|acquerir
for rent = (?:a |en )?(?:louer|location)
this one = (?:celui|celle) (?:ci|la)|ce(?:t|tte)? (?:logement|appart(?:ement)?|bien|annonce)
similar = (?:quelque chose de |des logements )?(?:similaires?|semblables?|du meme (?:genre|type)|comme (?:celui|celle) (?:ci|la)|pareils?)
looking for = (?:re)?cherch(?:e|ons|er|ez|ant)
want = veux|veut|voulons|voudr(?:ais|ait|ions)|aimer(?:ais|ait|ions)(?: bien)?|souhait(?:e|ons|erais|erait|erions)|desire
dont want = (?:ne |n )?(?:veux|veut|voulons|souhaite|souhaitons|cherche|cherchons|aime|aimons|voudrais) (?:surtout |absolument |vraiment )?pas|surtout pas
not too = pas (?:trop|tres|si|tellement|super)
not = pas(?= (?:au|aux|a|en|dans|sur|sous|neuf|neuve|loin|pres|cote|meublee?)\b)
no = pas(?: (?:de la|de l|du|des|de|d|une?))?|aucune?|jamais|ni|non|exclu(?:re|s)?
avoid = (?:a )?evit(?:er|ez|e|ons)|fuir
without = sans|hormis|sauf|excepte
a bit = un (?:petit )?peu(?: (?:de|d))?|legerement
really = vraiment|super|hyper|extremement|particulierement|tres|bien plus
especially = surtout|notamment
more = (?:de|en) plus|plus|supplementaires?|davantage
less = (?:de|en) moins|moins
be = etre
flat = appart(?:ement)?s?|logements?|habitations?|studette
house = maisons?|villas?|pavillons?
studio = studios?
area = quartiers?|secteurs?|zones?|coins?
i am = je suis|moi je suis
we are = nous sommes|on est
there are = il y a|y a
i have = j ai|je possede
we have = nous avons|on a
i = je|j|moi
we = nous|on
my = mon|ma|mes
our = notre|nos
and = et|ainsi que|puis|plus(?= une?)
or = ou(?: bien)?
but = mais|par contre|cependant|en revanche
with = avec|ayant|qui a(?:it)?|disposant d
for = pour
from = depuis|entre(?= ?\d)
to = a(?= ?\d)
in = dans|en
at = a|au|aux|chez
on = sur
is = (?:se trouve|est situee?)(?= (?:a|au|en|dans) )|est|c est|soit
are = se trouvent(?= (?:a|au|en|dans) )|sont|sommes
that = que|qu|qui|dont
the = les?|la|l
of = de la|de l|du|des|de|d
a = une?
it = ce|c|ca|cela|il|elle`;

/** Words that may be left over without anybody missing them. */
export const frenchFiller = "utilise utilisons va vont payer centime avez pouvez pourriez auriez existe savez bonjour bonsoir salut merci svp stp s il vous te plait plait ai a ne n y en se me m t tu votre vos leur tout toute tous toutes bien bon bonne beau belle joli jolie etre avoir faire trouver trouve trouvez montre montrez montrer affiche affichez donne donnez propose proposez voir vois autre autres chose quelque quelques encore aussi alors donc comme assez peu actuellement maintenant ensuite finalement plutot uniquement seulement juste type genre si car quand cet cette ces voila oui ok d accord meme possible idee habiter vivre emmenager demenager installer loger residence immeuble batiment ville endroit lieu niveau cote environs budget projet plein haute haut bas entre max mini personnes personne ans mois ici nuit jour jours semaine beaucoup plein fait sera age reste negociable changer change changeons dispo disponible disponibles moyen confort confortable agreable sympa tres trop puisse puis sache sois soient etait serait sera seront aurait aura peux peut pouvons pourrais pourrait";
