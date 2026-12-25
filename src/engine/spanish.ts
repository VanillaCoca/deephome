/** Spanish as the reader understands it. french.ts explains how such a table is read. Without accents, so "año" is "ano". */
const of = "(?: (?:del|de la|de las|de los|de un|de una|de|al|a la|a los|a las|a))";
const the = "(?:(?:el|la|los|las|mi|nuestro|nuestra|un|una) )?";
export const spanish = String.raw`
anywhere = (?:en )?(?:cualquier (?:sitio|lugar|parte|zona|barrio|area)|todas partes|donde sea|todo(?= (?:menos|excepto|salvo) )|todos lados)
except = (?:menos|fuera|en otro (?:sitio|lugar) que|lejos)(?: (?:de|en))?(?= (?:el |la )?[\ue100-\ue1ff])
not an option = ni hablar|ni de broma|ni loc[oa]|de ninguna manera
cant pay more = no (?:me |nos )?(?:puedo|podemos|podria|podriamos|quiero|queremos) (?:pagar|gastar|poner|subir|llegar a|permitirme|permitirnos)(?: (?:el|mi) presupuesto)?(?: un (?:poco|centimo))? mas(?! (?:de|que|\d))
no more than = no (?:quiero que |queremos que )?(?:(?:me|nos|se) )?(?:puedo|podemos|puede|pueden|podria|podriamos|quiero|queremos|quisiera|debo|debe|deberia|debemos|voy a|vamos a|pienso|cueste|pase|suba)(?: (?:de|que|ser|estar|costar|cueste|pagar|gastar|pasar|pasarme|pasarnos|subir|llegar|ir|permitirme|permitirnos|superar|exceder|sobrepasar|a|el|la|un|alquiler|renta))* (?:(?:mas|arriba|por encima|mas alla|mayor) (?:de|del|que)|superior a)(?: los| las)?|no (?:puede|pueden|debe|deberia|podemos|puedo|quiero|queremos)(?: de)? (?:pasar(?:me|nos)? de|superar|exceder|sobrepasar)(?: los| las)?
no pets = (?:que )?no (?:se )?(?:admit|acept|permit)(?:a|an|e|en) (?:mascotas?|animales)
hate stairs = (?:me|nos) cuestan? (?:mucho )?(?:subir )?(?:las )?escaleras
no budget limit = (?:sin|no hay|ningun) (?:limite|tope)(?: (?:de|en el))? ?(?:presupuesto|precio|gasto|alquiler)?|presupuesto (?:ilimitado|abierto|libre)|${the}(?:presupuesto|precio|alquiler|dinero) (?:me |nos )?(?:da igual|no (?:me |nos )?importa|no es (?:un )?problema|es lo de menos|es flexible)|(?:me |nos )?(?:da igual|no (?:me |nos )?importa) ${the}(?:presupuesto|precio|alquiler|dinero)|cualquier (?:precio|presupuesto)
is not important = (?:ya )?no (?:es|son|era) (?:tan |muy |realmente )?(?:necesari[oa]s?|importantes?|imprescindibles?|obligatori[oa]s?|prioritari[oa]s?|una prioridad|esencial(?:es)?|grave)
forget the = (?:(?:puedo|podemos|podriamos) )?prescind(?:ir|o|imos)${of}?|(?:me |nos )?(?:da|dan) igual (?:el|la|los|las|que tenga|si tiene)|(?:ya )?no (?:me |nos )?(?:importan?|preocupan?|molestan?) (?:el|la|los|las|que tenga|si tiene)|(?:olvid(?:a|ate|emos|e|ar)|quit(?:a|e|emos|ar)|elimin(?:a|e|ar)|borr(?:a|e|ar)|descart(?:a|e|ar)|sac(?:a|ar))(?: (?:ya|mejor))?(?: (?:del|de la|de los|de las|de))?(?: (?:el|la|los|las|mi|lo del|lo de la|lo de))?|(?:ya )no (?:quiero|queremos|busco|buscamos) (?:el |la |un |una )?
doesnt matter = (?:me |nos )?(?:da|dan) igual|(?:ya )?no (?:me |nos )?importan?|(?:es|son) (?:lo de menos|indiferentes?)|que mas da
not needed = (?:ya )?no (?:me |nos |se )?(?:hace falta|hacen falta|necesit[oa]n?|necesitamos)(?= *(?:$|[,.;!]))|ya no(?= *(?:$|[,.;!]))
no need for = (?:ya )?no (?:me |nos )?(?:hace falta|hacen falta|necesit(?:o|a|amos)|requiero)(?: que tenga| tener| el| la| un| una)?|(?:ya )?no hay necesidad de
start over = (?:empe[cz](?:ar|emos|amos)|empieza|comen[cz](?:ar|emos|amos)|comienza|volver a empezar|vuelve a empezar)(?: (?:de|desde) (?:nuevo|cero)| otra vez)?(?: todo)?|(?:borra|reinicia|limpia)(?:r|lo)? todo|nueva busqueda|desde cero
without the = lejos (?:del|de la|de las|de los|de)(?= (?:ruidos?|autopista|carretera|trafico|vias?|tren|calle|avenida|bares|bullicio|gran))
not far from the = (?:que )?no (?:muy |tan |demasiado |est[ae]? )*lejos${of}
too far = (?:demasiado|muy|tan) (?:lejos|lejan[oa]|alejad[oa])
no ground floor = (?:no quiero|no queremos|que no sea(?: un)?|que no este en|ni|nada de|sin|excepto|menos|no a?|evit(?:a|ar)) (?:(?:un|una|el|la|en|vivir en) )*(?:bajos?|planta baja|plantas bajas|primera planta baja|entresuelo|semisotanos?)
no higher than = (?:que )?no (?:mas (?:arriba|alt[oa])|por encima|encima)(?: (?:de|del|que))?(?: (?:la|el))?(?= floor)
no more than = (?:que )?no (?:puede|pueden|debe|deberia)(?: de)? (?:pasar|superar|exceder)(?: de| los| las)?|no mas (?:de|que)|(?:que )?no (?:pase|supere|exceda|sobrepase|superen|pasen)(?: de| los| las)?|sin (?:pasar|superar|exceder)(?: de| los| las)?
cheap = (?:no (?:muy|demasiado|tan) |poco )(?:car[oa]s?|costos[oa]s?)|(?:muy )?(?:barat[oa]s?|economic[oa]s?|asequibles?)|(?:alquiler|precio)(?:es)? (?:bajos?|razonables?|modicos?|asequibles?)
without noise = sin (?:nada de )?ruidos?|nada de ruidos?
or less = o menos
if possible = (?:a ser|si es|si fuera|de ser|si hay) posible|si puede ser|si se puede|en lo posible
ideally = preferiblemente|preferentemente|idealmente|de preferencia|a poder ser|lo ideal(?: seria| es)?|quizas?|tal vez|a lo mejor|prefer(?:iria|iriamos|imos)|prefiero|mejor (?:si|con)(?: tiene)?
would be nice = (?:estaria|seria|vendria|quedaria) (?:muy |super )?(?:bien|genial|ideal|perfecto|bueno|buenisimo|un plus|estupendo)|(?:es |como )?un (?:plus|extra)
the most important is = lo (?:mas importante|principal|fundamental|primero|que mas (?:me |nos )?importa)(?: (?:para (?:mi|nosotros)))?(?: es(?: que (?:sea|tenga))?)?|(?:mi |nuestra )?prioridad(?: es| absoluta)*|ante todo|por encima de todo
is essential = (?:es |son )?(?:totalmente |absolutamente )?(?:imprescindibles?|indispensables?|fundamental(?:es)?|esencial(?:es)?|obligatori[oa]s?|crucial(?:es)?|innegociables?)|(?:es|son) (?:muy |super )?importantes?
must be = (?:tiene|tienen|ha|han) (?:que|de) (?:ser|tener|estar|haber)|debe(?:n|ria)?(?: de)? (?:ser|tener|estar)|tiene que|si o si|obligatoriamente|absolutamente
i can pay more = (?:puedo|podemos|podria|podriamos) (?:pagar|gastar|subir|llegar a|poner|estirar(?:me|nos)?|aumentar)(?: un (?:poco|poquito)| algo| el presupuesto)*(?: mas)|(?:puedo|podemos|podria|podriamos) (?:subir|aumentar|estirar)(?:me|nos)?(?: un (?:poco|poquito)| algo)?(?: el presupuesto)?(?! (?:a|hasta))|(?:sub|aument)(?:e|a|ir|ar|o|amos|imos)(?: un (?:poco|poquito)| algo)? (?:el|mi|nuestro) presupuesto(?: un (?:poco|poquito))?(?! ?(?:a|en|hasta|de|\d))
can pay = (?:puedo|podemos|podria|podriamos) (?:pagar|gastar|permitirme|permitirnos|poner|llegar)
raise the budget by = (?:sub|aument|increment)(?:e|a|ir|ar|o|amos|imos|iendo) (?:(?:el|mi|nuestro) presupuesto )?(?:en|de)?(?= ?\d)
raise the budget to = (?:sub|aument|increment)(?:e|a|ir|ar|o|amos|imos) (?:(?:el|mi|nuestro) presupuesto )?(?:a|hasta)(?: los| las)?(?= ?\d)
lower the budget by = (?:baj|reduc|reduzc|dismin)(?:a|ar|e|ir|o|amos|uir|uye) (?:(?:el|mi|nuestro) presupuesto )?(?:en|de)?(?= ?\d)
lower the budget to = (?:baj|reduc|reduzc|dismin)(?:a|ar|e|ir|o|amos|uir|uye) (?:(?:el|mi|nuestro) presupuesto )?(?:a|hasta)(?: los| las)?(?= ?\d)
cheapest = (?:el|la|los|las|lo) mas (?:barat[oa]s?|economic[oa]s?)(?: posible)?|al mejor precio
cheaper = (?:pagar|gastar) menos(?! de ?\d)|(?:mucho |bastante |algo )?mas (?:barat[oa]s?|economic[oa]s?|asequibles?)|menos car[oa]s?|mejor precio|(?:baj|reduc)(?:a|ar|e|ir)(?: un poco)? (?:el|mi|nuestro) (?:precio|alquiler|presupuesto)
too expensive = no (?:me |nos )?(?:puedo|podemos) (?:pagar|gastar|permitir) (?:tanto|eso)|(?:demasiado|muy|tan|bastante) (?:car[oa]s?|costos[oa]s?)|car[oa]s?|carisim[oa]s?|(?:fuera|por encima)(?: de)?(?: (?:mi|nuestro|el|del))? presupuesto|se (?:me|nos) (?:va|sale|pasa) de(?:l)? (?:presupuesto|precio)|(?:supera|pasa)(?: de)? (?:mi|nuestro|el) presupuesto
good value = (?:buena |mejor )?relacion calidad precio|buen(?:a|os)? (?:precios?|oferta|trato)|gangas?|chollos?
tight budget = (?:poco|bajo) presupuesto|presupuesto (?:ajustado|limitado|bajo|reducido|justo)
up to = hasta(?: (?:los|las|unos|unas))?
at most = como (?:mucho|maximo)|a lo sumo|maximo|maxim[oa]s?|max|tope|al maximo
at least = (?:al|por lo) menos|como minimo|minimo|minim[oa]|a partir de|desde(?= ?(?:la |el )?\d)|mas de(?= ?\d)
under = (?:a |en )?menos de|por debajo de|inferior(?:es)? a|bajo(?= ?\d)
around = alrededor de|aproximadamente|aprox|cerca de(?= ?\d)|sobre(?: los)?(?= ?\d)|un[oa]s(?= ?\d)|mas o menos
per month = (?:al|por|cada) mes|mensual(?:es)?|/ ?mes|mensualmente
per week = (?:a la|por|cada) semana|semanal(?:es)?
per year = (?:al|por|cada) ano|anual(?:es)?|/ ?ano
all in = (?:con )?(?:todos los )?(?:gastos|todo) (?:incluidos?)|todo incluido
rent = alquiler(?:es)?|renta|arriendo|mensualidad
price = precios?
budget = presupuesto
kr = coronas?(?: suecas?)?
thousand = mil(?:es)?
dollars = dolares|dolar
how much = cuanto(?:s|a|as)?(?! antes)(?: (?:dinero|mas))?|(?:a )?que precio(?: tiene| tienen)?
costs = (?:me |nos )?(?:cuest(?:a|an)|vale|valen|costaria|sale|salen por)
why = por que
compare = compar(?:ar|a|e|emos|ame|alas|alos|acion)
whats the difference = (?:cual es la|que) diferencia(?: hay)?|en que se diferencian?
big windows = (?:muy )?(?:grandes|amplios|amplias|enormes) (?:ventanas|ventanales|cristaleras)|ventanas? (?:(?:muy|bien|bastante|mas) )?(?:grandes?|ampli[oa]s?|enormes?)|ventanal(?:es)?|cristaleras?
morning sun = (?:el )?(?:sol|luz)(?: natural)? (?:(?:de|por|en) la(?:s)? mananas?|matutin[oa]|matinal)|(?:orientad[oa]|orientacion|que de|da|mirando|cara)(?: (?:al|hacia el|a))? este
evening sun = (?:el )?(?:sol|luz)(?: natural)? (?:(?:de|por|en) la(?:s)? tardes?|al atardecer|del atardecer|vespertin[oa]|de ultima hora)|(?:orientad[oa]|orientacion|que de|da|mirando|cara)(?: (?:al|hacia el|a))? oeste|atardecer(?:es)?|puestas? de sol
winter sun = (?:el )?(?:sol|luz)(?: natural)? (?:(?:tambien )?en (?:el )?invierno|de(?:l)? invierno)
south facing = (?:orientad[oa]|orientacion|que de|da|mirando|cara)(?: (?:al|hacia el|a))? sur
brighter = mas (?:luminos[oa]s?|soleads?[oa]s?|clar[oa]s?|iluminad[oa]s?|luz|sol)|mejor iluminad[oa]
too dark = (?:demasiado |muy |tan |bastante |algo )?(?:oscur[oa]s?|sombri[oa]s?|lugubres?)|(?:poca|falta de|sin) luz
lots of light = (?:mucha?|bastante|buena|abundante|con mucha?) (?:luz|sol|claridad)(?: natural)?|bien iluminad[oa]s?
bright = exterior(?:es)?|luminos[oa]s?|luminosidad|iluminad[oa]s?|claridad|clar[oa]s
daylight = luz(?: (?:natural|del dia))?
sunny = solead[oa]s?|(?:el )?sol
quieter = mas (?:tranquil[oa]s?|silencios[oa]s?|calmad[oa]s?)|menos (?:ruidos[oa]s?|ruido)
too noisy = (?:demasiado|muy|tan) (?:ruidos[oa]s?|ruido)|mucho ruido
noise = (?:el |del )?ruidos?|ruidos[oa]s?|trafico|bullicio
quiet = tranquil[oa]s?|tranquilidad|silencios[oa]s?|silencio|calmad[oa]s?|en calma|(?:bien )?insonorizad[oa]s?|(?:bien |buen )?(?:aislad[oa]s?|aislamiento)(?: (?:acustic[oa]|del ruido))?|(?:que )?(?:da|de|den|dan|dando) (?:a un|al|a) patio(?: interior| de manzana)?|interior(?:es)?|(?:poder )?dormir(?: (?:bien|tranquil[oa]s?))?|(?:duermo|dormimos|duerme) (?:muy )?mal|sueno ligero
highway = autopistas?|autovias?|carreteras?
railway = vias? (?:del|de|ferreas?)(?: tren)?|ferrocarril
busy street = (?:calle|avenida)s? (?:muy )?(?:transitada|concurrida|ruidosa|principal)s?|avenidas?
city centre = (?:el |pleno )?centro(?: (?:de la )?ciudad| urbano| historico)?|centric[oa]s?
short commute = (?:trayecto|desplazamiento|viaje|camino)s? (?:muy )?(?:cort[oa]s?|rapid[oa]s?)|(?:poco|corto|buen) (?:trayecto|desplazamiento|tiempo de (?:viaje|trayecto))
well connected = (?:bien |muy bien |buena(?:s)? )(?:comunicad[oa]s?|conectad[oa]s?|conexion(?:es)?|comunicacion(?:es)?)
closer = mas (?:cerca|cercan[oa]|proxim[oa]|centric[oa]|central)(?:${of})?
walking distance to = a (?:pocos |unos |dos |2 )?pasos (?:del|de la|de las|de los|de)
near my work = (?:cerca|proximo|al lado|junto) (?:del|de mi|de nuestro|al|a mi) (?:trabajo|oficina|curro)
near the = (?:muy |bien |bastante )?(?:cerca|proxim[oa]|cercan[oa]|al lado|en los alrededores|alrededor|pegado|junto)${of}|cerca|cercan[oa]s?|al lado|proxim[oa]s?|por (?:la zona de|los alrededores de|la zona del)
within = (?:a|en)(?= (?:unos |como )?\d+ ?(?:min|minutos?)\b)
minutes = minutos?|mins
walk = (?:a pie|andando|caminando|de paseo)
by metro = en (?:metro|tranvia|tren|autobus|bus|bici(?:cleta)?|coche|transporte(?: publico)?)|de (?:metro|tren|bus|autobus|transporte|trayecto|camino|viaje)
door to door = (?:de )?puerta a puerta
public transport = transportes?(?: publicos?)?
metro = metro|tranvia|subte
station = (?:estacion(?:es)?|paradas?|boca)(?: de(?:l)? (?:metro|tren|bus|autobus|tranvia))?
commute = trayectos?|desplazamientos?|tiempo de (?:viaje|trayecto)|viaje
to = para (?:ir|llegar) (?:a|al|hasta)
i dont work = (?:(?:yo|nosotros) )?(?:ya )?no (?:trabaj(?:o|amos)|estudi(?:o|amos))
i work = (?:(?:yo|y|que|nosotros) )*(?:trabaj(?:o|amos|ando|an?)|curro)(?! (?:desde|en) casa)
study = (?:va|van|voy|vamos|ir) (?:al?|a la) (?:colegio|cole|escuela|instituto|guarderia|clase)(?= en )
classes = clases?(?= (?:es|son|esta|estan|en) )
i study = (?:(?:yo|y|que|nosotros) )*(?:estudi(?:o|amos|ando|are)(?= en )|voy a (?:la )?(?:clase|universidad)(?= en ))
live = vivir|mudar(?:me|nos)|alojar(?:me|nos)
home office = (?:(?:un|una|para|hacer) )*(?:teletrabaj(?:o|ar|amos|an?|ando)|despachos?|escritorio|oficina en casa|(?:espacio|sitio|zona|rincon|habitacion|cuarto|lugar) (?:para|de) (?:trabajar|trabajo|estudio|estudiar))|trabaj(?:o|ar|amos|ando|an?) (?:mucho )?(?:desde|en) casa
from my office = (?:del|de mi|de la|de nuestra|de nuestro) (?:oficina|trabajo|curro)
to my office = (?:hasta |a |al )(?:(?:el|mi|la|nuestra|nuestro) )?(?:oficina|trabajo|curro)
my office = (?:mi|la|nuestra|el|nuestro) (?:oficina|trabajo|curro)|oficina|trabajo
university = universidad|facultad|la uni|campus
one more bedroom = (?:un dormitorio|una recamara) mas|otro dormitorio
one more room = (?:una habitacion|un cuarto) (?:mas|extra|adicional)|otra habitacion|otro cuarto
1 bedroom = un (?:solo )?(?:dormitorio|cuarto para dormir)
a room = una habitacion|un cuarto
bedrooms = dormitorios?|recamaras?|alcobas?
rooms = habitacion(?:es)?|cuartos?|ambientes?|estancias?|piezas?
sq ft = pies? cuadrad[oa]s?|pies2
sqm = metros? cuadrad[oa]s?|metros|mts2?
size = superficie|tamano
or more = (?:o|y) mas(?: arriba| alt[oa])?|o superior(?:es)?|en adelante|para arriba|hacia arriba
bigger = (?:mucho |algo )?mas (?:grandes?|ampli[oa]s?|espacios[oa]s?|espacio)|mayor(?: tamano)?
smaller = mas pequen[oa]s?|menos grandes?|mas chic[oa]s?
too small = (?:demasiado|muy|tan) (?:pequen[oa]s?|chic[oa]s?|estrech[oa]s?|just[oa]s?)
spacious = espacios[oa]s?|ampli[oa]s?|amplitud
room for things = (?:sitio|espacio|lugar) para (?:guardar(?: (?:mis|las|muchas))?(?: cosas)?|mis cosas|las bicis?|bicicletas?|trastos|cosas)|muchas cosas
space = (?:mucho |mas |buen )?espacio(?! verde)|sitio
big = grandes?|gran
top floor = ultim[oa]s? (?:planta|piso)s?|aticos?
high floor = (?:planta|piso)s? (?:muy |mas )?alt[oa]s?|(?:en )?(?:alto|altura)|mas alt[oa]
low floor = (?:planta|piso)s? (?:muy |mas )?baj[oa]s? (?!baja)|pisos? bajos?|planta baja o primera
ground floor = plantas? bajas?|(?:un|el|en) bajo|bajos|a pie de calle
any floor = cualquier (?:planta|piso)|(?:me |nos )?(?:da igual|no importa) (?:la planta|el piso|la altura)
washing machine = lavadora|lavanderia|cuarto de lavado
dishwasher = lava(?:vajillas|platos)
air conditioning = aire(?: acondicionado)?|climatizad[oa]|climatizacion
unfurnished = (?:sin (?:muebles|amueblar)|no amueblad[oa]|vaci[oa])
furnished = amueblad[oa]s?|amoblad[oa]s?|con muebles
parking = (?:plaza|sitio|lugar)s? (?:de |para )(?:garaje|aparcamiento|parking|aparcar|el coche|estacionar)|garajes?|aparcamientos?|estacionamientos?|cocheras?|aparcar|donde aparcar
wheelchair accessible = (?:accesible )?(?:(?:para|en|con) )?(?:una )?(?:sillas? de ruedas)|accesibles?|movilidad reducida|minusvalid[oa]s?|sin (?:escalones|barreras)
lift = ascensor(?:es)?|elevador(?:es)?
cellar = trasteros?|bodegas?|sotano
storage = almacenaje|almacenamiento|armarios?(?: empotrados?)?|closets?|placares?
a new building = (?:un |una |de |en |del? )*(?:obra nueva|nueva construccion|construccion nueva|edificio (?:muy )?(?:nuevo|moderno|reciente)|a estrenar|recien construid[oa]|(?:piso|vivienda|apartamento|bloque) (?:nuevo|nueva))
renovated = (?:totalmente |recien |completamente )?(?:reformad[oa]s?|renovad[oa]s?|rehabilitad[oa]s?|remodelad[oa]s?)
newer = mas (?:nuev[oa]s?|modern[oa]s?|recientes?)
too old = (?:demasiado|muy|tan) (?:viej[oa]s?|antigu[oa]s?)|viej[oa]s?|cutres?|destartalad[oa]
good condition = (?:en )?(?:buen|perfecto|excelente) estado|para entrar a vivir
new = nuev[oa]s?|recientes?
modern = modern[oa]s?
balcony = balcon(?:es|cito)?
terrace = terrazas?
private garden = (?:jardin|patio)(?:es)? (?:privad[oa]|propi[oa])s?|patios?
garden = jardin(?:es)?
green space = zonas? verdes?|espacios? verdes?
nature = naturaleza
forest = bosques?
park = parques?
running trails = (?:salir a )?correr|footing
sea = (?:el )?mar|playas?
lake = lagos?
river = rios?
water = agua|orilla
view = (?:con )?vistas? (?:al|a la|del|de la|a los) (?:mar|agua|lago|parque|rio|ciudad|montanas?)
open view = vistas? (?:despejad|abiert|panoramic)[oa]s?|(?:buenas|bonitas|con) vistas?
view = vistas?
gym = gimnasios?
supermarket = supermercados?|supers?|mercados?
shops = tiendas?|comercios?|(?:hacer )?(?:la |las )?compras?|servicios cerca
no stairs = (?:sin|no|nada de|evitar) (?:las |tener que )?(?:subir )?(?:las )?escaleras?|(?:no )?(?:puedo|quiero|queremos) subir (?:las )?escaleras
hate stairs = (?:odio|odiamos|detesto) (?:las |subir )*escaleras
stairs = (?:subir )?(?:las )?escaleras?
bad knees = (?:mal|problemas|dolor)(?: (?:de|en|con))?(?: (?:la|las|mis|mi))? rodillas?|rodillas? (?:mala|fragil|delicada)s?
children = nin[oa]s|hijos|chicos|crios|peques
child = nin[oa]|hij[oa]|crio
baby = bebes?
family = familias?|familiar
schools = colegios?|escuelas?|instituto
day care = guarderias?|jardin de infancia
playground = parques? infantil(?:es)?
pets = (?:(?:que )?(?:se )?(?:admit|acept|permit)(?:a|an|e|en|ir) )?(?:las |mis |nuestras )?mascotas?(?: (?:permitidas|admitidas|aceptadas))?|animales
dog = perr(?:o|a|os|as|ito|ita)|cachorros?
cat = gat(?:o|a|os|as|ito|ita)
with a friend = con (?:un|una|unos) amig[oa]s?
my partner = (?:mi |con mi )(?:pareja|novi[oa]|espos[oa]|mujer|marido|companer[oa](?: de piso)?|amig[oa]|herman[oa]|madre|padre|prometid[oa])
a couple = (?:(?:somos )?una? )?(?:pareja(?: joven)?|matrimonio)
with a roommate = (?:con (?:un )?)?companer[oa]s? de piso|piso compartido|compart(?:o|ir|imos|iendo) piso
just me = (?:(?:vivo|vivire|voy a vivir|estoy|soy) )?(?:yo )?sol[oa](?= *(?:$|[,.;!]|y |con |busco))|(?:solo|solamente|unicamente)(?: para)? (?:mi|yo)(?= *(?:$|[,.;!]|y ))|solter[oa]|para una (?:sola )?persona
student housing = (?:residencia|vivienda|piso|alojamiento)s? (?:de |para )estudiantes|residencia universitaria
student = estudiantes?
retired = jubilad[oa]s?|pensionistas?|personas mayores|tercera edad
young professional = jovenes|joven
social housing = viviendas? (?:social(?:es)?|protegidas?|publicas?)|vpo
low income = (?:bajos|pocos|escasos) (?:ingresos|recursos)|ingresos bajos
short term = corto plazo|corta (?:duracion|estancia|temporada)|estancias? cortas?|temporal(?:es|mente)?|por (?:unos|pocos|algunos) meses|(?:unos|solo) (?:pocos )?meses|(?<!(?:en|dentro de) )(?:por )?[1-6] meses(?! de (?:fianza|deposito|aviso|garantia))|subarriendo|subalquiler
next month = (?:el |para el )?(?:mes que viene|proximo mes|mes proximo)
as soon as possible = (?:cuanto|lo) antes(?: posible)?|lo mas pronto posible|pronto|ya mismo|inmediat[oa](?:mente)?|de inmediato|urgentes?|urgente(?:mente)?|urge|rapid[oa](?:mente)?|enseguida|entrar ya
no waiting = (?:sin|no quiero|poca|ninguna) (?:hacer )?(?:(?:lista|cola|tiempo) de )?(?:espera|esperar|colas?|lista)
to buy = (?:en |a la )?(?:comprar|compra|venta)|compramos
for rent = (?:en |para |de )?(?:alquilar|arrendar|rentar)|en alquiler
this one = est[ea] (?:piso|vivienda|apartamento|casa|inmueble|anuncio)|est[ea](?= (?:es|no|esta|me))
similar = (?:algo |otr[oa]s? )?(?:parecid[oa]s?|similar(?:es)?)(?: a est[ea])?|como est[ea]
looking for = busc(?:o|amos|ar|ando|aba)
want = quiero|queremos|quisiera|quisieramos|querria|querriamos|me gustarian?|nos gustarian?|dese(?:o|amos|aria)
need = (?:(?:me|nos) )?(?:hace falta|hacen falta|necesit(?:o|amos|aria))
dont want = no (?:quiero|queremos|quisiera|busco|buscamos|me gustan?|nos gustan?)
not too = (?:que )?no (?:sea|es|este)? ?(?:muy|demasiado|tan)|nada(?= (?:oscur|ruidos))
not = (?:que )?no (?:sea|sean|este|tenga|tengan)(?: (?:un|una|en))?
no = no|ni|nada de|ningun[oa]?|tampoco|nunca
avoid = evit(?:ar|a|o|amos)|huir de
without = sin|excepto|salvo
a bit = un (?:poco|poquito)(?: de)?|algo de
really = de verdad|realmente|en serio|super|sumamente|extremadamente|muy|bien(?= [a-z])
especially = sobre todo|especialmente|en especial
more = mas|adicional(?:es)?
less = menos
floor = plantas?
be = estar|ser
flat = pisos?|apartamentos?|departamentos?|viviendas?|deptos?|inmuebles?
house = casas?|chalets?|adosados?
studio = (?:apartamento |piso )?(?:estudios?|monoambientes?|loft)
area = barrios?|zonas?|areas?|distritos?|vecindarios?
i am = soy|estoy
we are = somos|estamos|seremos
there are = hay
i have = tengo
we have = tenemos
i = yo|me|mi(?= *$)
we = nosotr[oa]s|nos
my = mi|mis
our = nuestr[oa]s?
also = tambien|ademas
and = y|e|asi como
or = o|u
but = pero|aunque|sin embargo
with = con|que tenga|tenga|que tengan
for = para|por
from = desde|entre(?= ?\d)
to = a(?= ?\d)
in = en|dentro de
at = a|al
is = (?:se encuentra|queda)(?= en )|es|esta|sea|este
are = son|estan
that = que
the = el|la|los|las|lo
of = del|de
a = una?|unos|unas
it = eso|esto|ello|se`;

export const spanishFiller = "uso usamos va van pagar majo maja tienes teneis tienen tiene hay existe sabes hola buenas buenos dias tardes gracias por favor porfa si vale ok te le les tu su sus todo toda todos todas bien buen buena bueno bonito bonita lindo linda ser estar tener haber hacer encontrar encuentra encuentrame muestra muestrame mostrar ensena ensename dame ponme propon ver ve vamos otro otra otros otras cosa algo alguna alguno algun alguien tambien entonces pues ahora luego mejor asi solo solamente tipo cuando donde porque cual cualquier mismo posible idea vivir mudar mudarme mudarnos residencia edificio bloque ciudad pueblo lugar sitio lado nivel unos unas aproximado proyecto plena pleno ano anos mes meses dia dias semana aun aqui noche demas al final sigue siendo resto negociable cambiar cambia cambiemos disponible disponibles comodo comoda acogedor acogedora agradable muy mas demasiado haya pueda podria seria sera fuera hasta puedo podemos quiza ya eso esa ese esos esas esto entre max min tan tanto mucho mucha muchos muchas poco poca persona personas";
