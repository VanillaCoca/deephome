/** Spanish. "Tú", with words that Spain and Latin America share, and "Nota" for fit, because the word stands in a chart. */
import { count } from "../i18n";
import { number, quoted } from "../i18n/say";
import type { Messages } from "./en";

const homes = (n: number) => count("es", n, "vivienda", "viviendas"), people = (n: number) => count("es", n, "persona", "personas");
const floorName = (floor: number) => floor <= 0 ? "planta baja" : `planta ${floor}`;
/** "en Helsinki", "en la región de Estocolmo". The engine writes the name of a region with a capital. */
const at = (place: string) => place.startsWith("Región ") ? `en la r${place.slice(1)}` : `en ${place}`;
const said = (name: string) => quoted(name, "es");
const comma = (hours: string) => hours.replace(".", ",");

export const es: Messages = {
  homes, people,
  list: items => items.join(", "),
  within: (place, country) => `${place}, ${country}`,
  skip: "Ir al contenido",
  title: "Di qué esperas de una vivienda",
  description: "Di qué esperas de una vivienda. DeepHome averigua qué te daría eso de verdad, cuánto cuesta y qué viviendas disponibles hoy lo tienen.",
  header: { restart: "DeepHome, empezar de nuevo", nav: "Cuenta", saved: "Guardadas", signIn: "Iniciar sesión", account: "Cuenta", language: "Idioma", toDark: "Usar el modo oscuro", toLight: "Usar el modo claro" },
  footer: { nav: "Acerca de DeepHome", sources: "Fuentes", terms: "Términos", privacy: "Privacidad", contact: "Contacto" },
  start: {
    title: "¿Qué esperas de una vivienda?",
    lead: "Dilo a tu manera. DeepHome averigua qué te daría eso de verdad, cuánto cuesta y qué viviendas lo tienen hoy.",
    field: "Describe la vivienda que buscas", placeholder: "Luminosa y tranquila, para dos, hasta…", examples: "Ejemplos",
    failed: place => `No se pudieron cargar las viviendas ${at(place)}. Revisa tu conexión e inténtalo de nuevo.`,
    homesIn: place => `Viviendas ${at(place)}`,
    source: (n, place, publisher) => `${count("es", n, "vivienda disponible", "viviendas disponibles")} en ${place}, ${n === 1 ? "publicada" : "publicadas"} por ${publisher}`,
    windows: budget => budget ? `Ventanas grandes, por menos de ${budget}` : "Ventanas grandes",
    quiet: budget => budget ? `Tranquila, por menos de ${budget}` : "Tranquila",
    earning: (income, per) => `Somos dos y ganamos ${income} al ${per === "month" ? "mes" : "año"}`,
    near: (place, minutes) => `Tranquila, a ${minutes} minutos de ${place}`, centre: "Tranquila, cerca del centro", dog: "Somos dos y un perro, con balcón",
  },
  place: {
    button: place => `Lugar: ${place}. Cambiar`, choose: "Elegir un lugar", find: "Buscar un lugar", hint: "País o ciudad",
    from: (n, publisher) => `${homes(n)}, ${n === 1 ? "publicada" : "publicadas"} por ${publisher}`, none: "Todavía no está. Añadimos lugares donde las viviendas se publican en abierto.",
  },
  capsule: {
    label: "Tu búsqueda", open: (conditions, n) => `Tu búsqueda: ${conditions}. ${homes(n)}. Abrir para cambiarla`, everything: "sin criterios",
    more: "Di más o fija un presupuesto", close: "Cerrar", talk: "Conversación", rules: "Tus criterios",
    field: "Di qué quieres cambiar", placeholder: "Cambia algo o cuenta más", about: home => `Pregunta por ${home} o cambia algo`,
    send: "Enviar", hide: "Ocultar esta respuesta", show: n => `Ver ${homes(n)}`, latest: "Volver a la última búsqueda", reading: "Leyendo tu mensaje",
  },
  talk: {
    empty: "Di lo que te importa, en tantos pasos como quieras. Las viviendas de detrás no cambian hasta que hay una lista mejor. Entonces aparece un botón para verla.",
    steps: n => count("es", n, "paso", "pasos"),
    show: "Ver", first: (home, price) => `${home} va primero, por ${price} al mes`, from: price => `desde ${price}`,
    again: (label, n) => `${label}, ${homes(n)}. Volver a ver esta búsqueda`, now: (label, n) => `${label}, ${homes(n)}. Se muestra ahora`,
    same: "Las mismas viviendas siguen primero, así que la lista no cambia.", shared: "Búsqueda compartida",
  },
  rules: {
    budget: "Presupuesto al mes", slider: "Presupuesto mensual", unset: "Sin fijar",
    groups: { must: "Imprescindible", aim: "Importante para ti", assumed: "Cuenta un poco, para todo el mundo", scope: "Fuera de la búsqueda" },
    rulesOut: n => `Descarta ${homes(n)}.`, saves: amount => `Sin este criterio podrías ahorrar ${amount} al mes.`,
    levels: ["Un poco", "Bastante", "Mucho"], level: (name, now, next) => `${name}: ${now.toLowerCase()}. Cambiar a ${said(next.toLowerCase())}`,
    weighs: (name, level) => `${name}: ${level.toLowerCase()}`,
    include: name => `Incluir ${said(name)}`, remove: name => `Quitar ${said(name)}`, without: name => `Sin ${said(name)}`, upTo: amount => `Hasta ${amount}`,
  },
  stage: {
    count: (n, all, region) => n === 0 ? `Ninguna de ${homes(all)} ${at(region)} te sirve.` : `${number(n, "es")} de ${homes(all)} ${at(region)} ${n === 1 ? "te sirve" : "te sirven"}.`,
    ways: (n, budget) => `${n === 2 ? "Dos" : "Tres"} buenas formas de gastar ${budget}`,
    most: (home, budget) => `${home} es la que más te ofrece${budget ? ` por ${budget}` : ""}`, none: "Hoy ninguna vivienda de aquí cumple todo esto.",
    offer: (label, n) => `${label}: ${homes(n)}`,
    picks: { best: "La que mejor encaja", value: "Mejor equilibrio", stretch: "Merece un esfuerzo" }, isNew: "Nueva", gives: "A favor", costs: "En contra",
    perMonth: " al mes", applyBy: date => `Solicitudes hasta el ${date}`, fit: n => `Nota ${n}`, save: home => `Guardar ${home}`, unsave: home => `Quitar ${home} de las guardadas`,
    swap: "Una forma mejor de conseguirlo", swapDo: "Buscar así", moreHomes: n => count("es", n, "vivienda más", "viviendas más"), less: amount => `${amount} menos al mes`, extra: amount => `${amount} más al mes`,
    windowsLabel: "Por qué el sol y no el tamaño de las ventanas", windowsFrom: "Ventanas grandes", windowsTo: "El lado soleado",
    windowsWhy: (split, all) => `Aquí, en ${number(split, "es")} de ${homes(all)}, un lado recibe más de 4 horas de sol en marzo y otro menos de una, sean como sean las ventanas. Por eso las ordenamos por sol, y cada vivienda dice qué lado pedir.`,
    rest: n => n === 1 ? "La otra vivienda" : `Las otras ${number(n, "es")}, de mejor a peor`, showMore: n => `Ver ${n} más`,
    nearly: "Casi, y mejores", nearlyWhy: "Por poco no cumplen un criterio, y superarían a la que mejor encaja.",
    prices: "Lo que cuesta cada cosa aquí", pricesWhy: region => `Estimado a partir de los alquileres de hoy ${at(region)}, a igualdad de todo lo demás. El rango indica dónde está con más probabilidad la cifra real.`,
    range: (low, high) => `de ${low} a ${high} al mes`,
    credits: (publisher, when) => `Viviendas publicadas por <a>${publisher}</a>, comprobadas el ${when}. Edificios, calles y lugares © colaboradores de OpenStreetMap y Overture Maps Foundation. El sol, el ruido y los tiempos de trayecto son cálculos nuestros. <b>Cómo calculamos</b>`,
    loading: "Cargando viviendas",
  },
  chart: {
    label: "Coste y nota", title: "Qué ganas si pagas más", enough: amount => `Pagar más de ${amount} no te da hoy nada que encaje mejor.`,
    next: (amount, points) => `La primera con mejor nota cuesta ${amount} más al mes, por ${count("es", points, "punto", "puntos")} más.`,
    // Not "punto": the sentence before counts points of the score.
    how: "Cada círculo es una vivienda y la línea une las mejores para su precio.", drag: "Arrastra tu presupuesto para ver qué cambia.",
    alt: n => `${homes(n)} por coste mensual y nota. La lista de abajo muestra las mismas viviendas.`, fit: "Nota", budget: "Presupuesto", point: (price, fit) => `${price} al mes, nota ${fit}`,
  },
  income: {
    title: "Aquí todas las viviendas tienen un límite de ingresos", why: "Di cuántas personas vivirán allí y cuánto ganan en conjunto antes de impuestos, y solo verás viviendas que puedes solicitar. Estos datos se quedan en esta página.",
    people: "Personas", amount: { month: "Ingresos al mes", year: "Ingresos al año" }, submit: "Ver las mías",
    label: "Quién puede solicitarlas", only: who => `Solo viviendas que puede solicitar un hogar de <b>${who}</b>.`, who: (n, income, per) => income ? `${people(n)}, ${income} al ${per === "year" ? "año" : "mes"}` : people(n),
    change: "Cambiar", all: "Ver todas", any: "Cualquier nivel de ingresos",
    limits: { month: "Ingresos del hogar antes de impuestos, al mes", year: "Ingresos del hogar antes de impuestos, al año" }, household: "Cualquier hogar",
    between: (low, high) => `De ${low} a ${high}`, most: high => `Hasta ${high}`, least: low => `Desde ${low}`, none: "Sin límite",
  },
  home: {
    back: n => n < 2 ? "Volver a la lista" : `Las ${number(n, "es")} viviendas`, all: "Todas las viviendas", save: "Guardar", saved: "Guardada", publisher: "Ver el anuncio original", unpriced: "Precio sin indicar",
    plan: (home, time) => `${home} y los edificios de alrededor a las ${time}`, season: "Estación del año", days: ["21 dic", "21 mar", "21 jun"], time: "Hora del día",
    lit: (side, floor) => `El sol da en ${side}${floor != null ? `, a la altura de la ${floorName(floor)}` : ""}.`, blocked: "Los edificios de alrededor tapan el sol a esta hora.", down: "El sol está bajo el horizonte.",
    cost: "Lo que cuesta cada mes", estimate: "(estimación)", access: "Cómo conseguirla", ask: "Pregunta antes de decidir",
    serves: fit => `Su nota para ti: ${fit} de 100`, basis: { published: "Lo indica el anunciante", computed: "Calculado con mapas", unknown: "No se sabe" },
    sun: "Horas de sol, lado por lado", facing: "Orientación", sunNote: (floor, assumed) => `En un día despejado, a la altura de ${floor == null ? "una planta intermedia" : `la ${floorName(floor)}`}. ${assumed ? "Algunas alturas de alrededor son supuestas. " : ""}El anunciante no dice hacia qué lado da la vivienda.`,
    around: "Alrededor", near: { transit: "Transporte", grocery: "Supermercado", park: "Parque", water: "Agua", school: "Colegio", gym: "Gimnasio" }, toCentre: (minutes, place) => `${minutes > 1 ? "unos" : "cerca de"} ${minutes}\u00a0min hasta ${place}`,
    against: "Frente a la que mejor encaja", thisOne: "Esta", monthly: "Al mes", fit: "Nota", size: "Superficie", to: place => `Hasta ${place}`, minutes: n => `${n}\u00a0min`,
    sides: home => `Sol en cada lado de ${home}, en un día despejado de marzo.`, hours: (side, hours) => `lado ${side} ${comma(hours)}\u00a0h`, gone: "Esta vivienda ya no está publicada",
  },
  auth: {
    in: "Hola de nuevo", up: "Crea tu cuenta", reset: "Restablece tu contraseña", sent: "Revisa tu correo",
    why: "Guarda las viviendas que te gustan y ábrelas en cualquier dispositivo.", whySave: "Inicia sesión para guardar esta vivienda.", whyReset: "Escribe el correo de tu cuenta para pedir un enlace de restablecimiento.",
    sentReset: email => `Si <b>${email}</b> tiene una cuenta, recibirás un enlace de restablecimiento. Ábrelo en este navegador.`, sentUp: email => `Busca un enlace de confirmación en el correo de <b>${email}</b>. Ábrelo en este navegador para terminar el registro.`,
    email: "Correo electrónico", emailWrong: "Escribe tu correo electrónico completo, por ejemplo nombre@example.com.", password: "Contraseña", passwordHint: "Usa al menos 10 caracteres.", passwordWrong: "Escribe tu contraseña.", show: "Mostrar la contraseña", hide: "Ocultar la contraseña",
    forgot: "¿Olvidaste tu contraseña?", wait: "Un momento…", sendReset: "Enviar enlace", create: "Crear cuenta", signIn: "Iniciar sesión",
    ready: "¿Todo listo?", have: "¿Ya tienes una cuenta?", isNew: "¿Primera vez en DeepHome?", toUp: "Crear una cuenta", useEmail: "Usar mejor el correo electrónico",
    key: "Usar una clave privada", keyUp: "Crear cuenta sin correo", again: "Pedir otro enlace", sending: "Enviando…", resent: "Se ha pedido otro enlace.", close: "Cerrar",
    keyIn: "Inicia sesión con tu clave", keyNew: "Crear una cuenta privada", keySave: "Guarda tu clave de inicio de sesión",
    keyInWhy: "Escribe la clave que guardaste al crear tu cuenta privada.", keyNewWhy: "Guarda viviendas en todos tus dispositivos con una sola clave privada. Puedes empezar ahora mismo, sin correo electrónico.",
    keySaveWhy: "Guarda esta clave en tu gestor de contraseñas antes de continuar. Cualquier persona que la tenga puede abrir tu cuenta. DeepHome no puede reemplazar una clave perdida.",
    keyLabel: "Clave de inicio de sesión", keyYours: "Tu clave de inicio de sesión", keyWrong: "Escribe tu clave de inicio de sesión completa, que empieza por dh1_.", keyMake: "Crear una cuenta privada", keyMaking: "Creando la cuenta…", keyCopy: "Copiar la clave", keyCopied: "Copiada", keySaved: "Ya guardé mi clave", keyEnter: "Iniciar sesión con la clave", keyEntering: "Iniciando sesión…", keyHave: "¿Ya tienes una clave? Inicia sesión",
    newPassword: "Elige una contraseña nueva", newLabel: "Contraseña nueva", newSave: "Guardar la contraseña", newSaving: "Guardando…", newDone: "Contraseña actualizada", newDoneWhy: "Úsala la próxima vez que inicies sesión.", newChecking: "Comprobando tu enlace…", newExpired: "Este enlace ha expirado. Pide otro para restablecer tu contraseña.", newKeyAccount: "Tu cuenta privada usa la clave de inicio de sesión que guardaste, así que no tiene contraseña.", seeSaved: "Ver tus viviendas guardadas",
    problems: {
      link: "Este enlace no pudo iniciar una sesión en este navegador. Si ya confirmaste tu correo, inicia sesión aquí. Si lo necesitas, puedes pedir un enlace nuevo.",
      invalid_credentials: "El correo o la contraseña no son correctos.", weak_password: "Elige una contraseña más larga y más difícil de adivinar.", user_already_exists: "Ya hay una cuenta con este correo. Inicia sesión para continuar.", email_not_confirmed: "Confirma tu correo antes de iniciar sesión.",
      over_request_rate_limit: "Demasiados intentos. Espera un momento y vuelve a intentarlo.", over_email_send_rate_limit: "El envío de correos está al límite. Inténtalo más tarde o crea una cuenta con una clave de inicio de sesión privada.", resend: "No se pudo enviar otro correo en este momento. Inténtalo más tarde.",
      unreachable: "No pudimos acceder a tu cuenta. Inténtalo de nuevo.", unavailable: "Las cuentas no están disponibles por el momento. Inténtalo de nuevo en breve.", notSaved: "Has iniciado sesión, pero no se pudo guardar esta vivienda. Pulsa de nuevo el corazón.",
      keyMany: "Se han creado demasiadas cuentas hace poco. Inténtalo más tarde o usa el correo electrónico.", keyNone: "No se pudo crear una clave de inicio de sesión. Inténtalo de nuevo o usa el correo electrónico.", keyRefused: "No se pudo iniciar sesión con esa clave. Revisa que la copiaste completa.", copy: "Selecciona la clave y cópiala a mano.",
      same_password: "Elige una contraseña distinta de la actual.", newFailed: "No pudimos actualizar tu contraseña. Pide un nuevo enlace de restablecimiento e inténtalo de nuevo.",
    },
  },
  account: { title: "Cuenta", out: "No has iniciado sesión.", key: "Cuenta con clave privada", saved: "Viviendas guardadas", signOut: "Cerrar sesión", signingOut: "Cerrando sesión…", failed: "No se pudo cerrar la sesión. Inténtalo de nuevo." },
  saved: {
    title: "Viviendas guardadas", signedOut: "Inicia sesión para guardar viviendas aquí y abrirlas en cualquier dispositivo.", empty: "Las viviendas que guardes aparecerán aquí.", find: "Buscar vivienda", loading: "Cargando tus viviendas guardadas",
    failed: "No se pudieron cargar tus viviendas guardadas. Revisa tu conexión.", unsaved: "No se pudo guardar este cambio. Inténtalo de nuevo.", retry: "Reintentar", nothing: "Ya no hay nada guardado.", choose: "Elige dos o tres para compararlas.",
    compareAll: n => n === 2 ? "Comparar las dos" : "Comparar las tres", gone: "Ya no están publicadas", goneWhy: "No están entre las viviendas que DeepHome puede comprobar hoy, así que probablemente ya estén adjudicadas.", goneHome: "Una vivienda retirada",
    earlier: city => `${city}, de nuestra anterior lista canadiense`, on: date => `Guardada el ${date}`, ask: publisher => publisher === "el anunciante" ? "Preguntar al anunciante" : `Preguntar a ${publisher}`, thePublisher: "el anunciante", remove: "Quitar", removeOne: home => `Quitar ${home} de las guardadas`, again: home => `Guardar ${home} de nuevo`,
    compare: "Comparar", one: "Elige una más", clear: "Limpiar", taken: when => `${when}. Probablemente ya adjudicada.`, sun: hours => `${hours} de sol en marzo`, toCentre: (minutes, place) => `${minutes}\u00a0min hasta ${place}`,
    side: n => `${n === 2 ? "Dos" : "Tres"} viviendas, una junto a otra`, back: "Todas las guardadas", unknown: "No se sabe",
    rows: { cost: "Coste", size: "Superficie", floor: "Planta", sun: "Sol en marzo", centre: "Hasta el centro", given: "Cómo se adjudica" }, asking: "precio de venta", month: "al mes", part: (label, amount, estimate) => `${label} ${amount}${estimate ? " (estimación)" : ""}`,
    street: "Planta baja", floors: (floor, of) => of ? `${floor} de ${of}` : String(floor), lift: "Con ascensor", noLift: "Sin ascensor", hours: (low, high) => high ? `${comma(low)} a ${comma(high)}\u00a0h` : `${comma(low)}\u00a0h`,
    note: "El sol es el de un día despejado y va del lado más oscuro del edificio al más luminoso, porque los anunciantes rara vez dicen hacia qué lado da la vivienda. <a>Cómo calculamos</a>",
  },
  lost: { title: "No hay nada en esta dirección", why: "Puede que el enlace sea antiguo o esté mal escrito. Si llevaba a una vivienda, esa vivienda ya no está publicada.", action: "Buscar vivienda",
    home: "Esta vivienda ya no está publicada", homeWhy: "Su anunciante la retiró, o no pudimos confirmar que siga disponible. DeepHome solo conserva las viviendas que puede comprobar.", today: "Ver viviendas disponibles hoy" },
};
