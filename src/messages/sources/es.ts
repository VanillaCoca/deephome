import { count } from "../../i18n";
import type { Sources } from "./en";

const homes = (n: number) => count("es", n, "vivienda", "viviendas");
export const es: Sources = {
  title: "Fuentes y métodos de cálculo", description: "El anunciante de cada vivienda y la forma en que DeepHome calcula el sol, el ruido, el tiempo de trayecto, el coste y la nota.",
  lead: "Cada vivienda viene de la organización que la adjudica y lleva un enlace a ella. El resto es cálculo nuestro a partir de mapas abiertos. Aquí explicamos cómo lo hacemos y dónde se queda corto.",
  nav: "En esta página", parts: { homes: "Fuentes de las viviendas", sun: "Horas de sol", noise: "Ruido", travel: "Tiempo de trayecto", cost: "Coste mensual", fit: "Nota de adecuación", licences: "Licencias" }, weak: "Limitaciones",
  homes: {
    how: "Pedimos a cada anunciante sus viviendas disponibles y guardamos solo los datos: dirección, precio, superficie, planta y quién puede solicitarla. No tomamos fotos ni textos. Una vivienda sale de DeepHome cuando su anunciante la retira o cuando ha pasado el último día para solicitarla.",
    checked: (n, when) => `${homes(n)}, ${n === 1 ? "comprobada" : "comprobadas"} el ${when}`,
    groups: "Las viviendas para estudiantes, personas mayores u hogares con límite de ingresos quedan ocultas hasta que dices que perteneces al grupo. En Helsinki y Nueva York todas las viviendas tienen un límite de ingresos, así que allí puedes indicar tu hogar y ver solo las que puedes solicitar. Esa cifra se queda en tu navegador y nunca cambia el orden. Ningún anunciante paga por aparecer ni por subir en la lista.",
  },
  sun: {
    how: "Tomamos de mapas abiertos los edificios que rodean la vivienda y sus alturas, y después colocamos el sol donde está de verdad ese día. Cada diez minutos miramos desde las ventanas de cada lado del edificio, a la altura de la planta de la vivienda, y comprobamos si otro edificio se interpone. Las horas que quedan son tus horas de sol.",
    days: ["21 de diciembre", "21 de marzo", "21 de junio"], shadows: (home, day) => `Sombras alrededor de ${home} el ${day}`, example: home => `${home}, a las diez de la mañana, hora solar. El edificio marcado es el de la vivienda.`,
    weak: ["Los anunciantes rara vez dicen hacia qué lado da una vivienda. Damos todos los lados, y tú preguntas cuál es el tuyo.", "Las horas son para un día despejado. No contamos las nubes, los árboles, las colinas ni el balcón de arriba.", "La altura de algunos edificios no está en ningún mapa. Suponemos la altura habitual de alrededor y lo decimos.", "Cuando no se indica la planta, usamos una hacia la mitad del edificio."],
  },
  noise: {
    how: "Es una estimación, no una medición. Cada tipo de carretera y de vía de tren tiene un nivel de ruido habitual. Lo reducimos según la distancia al edificio, según la altura de la planta y cuando hay otro edificio en medio. El resultado va de tranquilo a ruidoso.",
    weak: ["Se basa en el tipo de carretera, no en el tráfico que pasa de verdad.", "Mira el lado más cercano a la carretera. Una habitación que da al patio puede ser mucho más tranquila.", "No incluye los vecinos, los bares, los aviones, las obras ni la calidad de las ventanas."],
  },
  travel: {
    how: "Los minutos son de puerta a puerta en transporte público: el camino a pie hasta la parada, la espera, el trayecto y el último tramo a pie. Leemos los horarios publicados, pedimos llegar entre las ocho y las nueve de la mañana de un martes normal y damos la respuesta intermedia. Por eso un autobús que pasa dos veces por hora te cuesta su tiempo de espera.",
    without: "Cuando no tenemos horarios para un trayecto, el tiempo se estima a partir de la distancia. Las distancias a supermercados, parques y colegios son la línea recta más una cuarta parte, porque las calles no son rectas.",
    weak: ["Los retrasos, los trenes llenos y las estaciones cerradas no aparecen en los horarios.", "Por la noche y los fines de semana hay menos salidas, así que esos trayectos duran más.", "Las cuestas empinadas y las calles que obligan a dar un rodeo llevan más tiempo del que contamos.", "Una tienda o una parada puede haber abierto o cerrado desde la última actualización del mapa."],
  },
  cost: {
    how: "El coste mensual es el alquiler y los gastos que indica el anunciante, más un abono de transporte, salvo que puedas ir a pie. Todo lo que añadimos está marcado como estimación.",
    pass: (amount, source) => `Abono de transporte: ${amount} al mes. Fuente: ${source}.`, power: (amount, source) => `Electricidad: ${amount} al mes por metro cuadrado. Fuente: ${source}.`, loan: rate => `Las viviendas en venta se comparan con un interés del ${rate} sobre el precio total.`,
    things: "Para saber lo que cuesta un balcón o diez metros cuadrados más, comparamos los alquileres de hoy en el mismo lugar, a igualdad de todo lo demás. Solo mostramos un precio cuando hay suficientes viviendas y la respuesta está claramente por encima de cero, y siempre con su rango.",
    weak: ["La electricidad solo se cuenta donde se nombra una fuente más arriba. En los demás lugares se paga aparte.", "No incluye tus hábitos, tu contrato ni tu seguro.", "Una vivienda puede ser más cara por una razón que ningún anunciante indica, como su estado o sus vistas."],
  },
  fit: {
    how: "La nota dice hasta qué punto una vivienda responde a lo que has pedido, de 0 a 100. Cada deseo recibe una puntuación a partir de los datos anteriores, y los deseos que más te importan cuentan más. Una vivienda que falla en algo que has pedido pierde aún más, así que no puede compensarlo con otra cosa. El espacio y un trayecto corto cuentan un poco para todo el mundo. Siempre puedes ver las partes, cambiarlas o quitarlas.",
    picks: "La que mejor encaja es la que tiene la nota más alta dentro de tu presupuesto. El mejor equilibrio es el punto a partir del cual un poco más de nota empieza a costar mucho más dinero, entre las viviendas que alcanzan al menos cuatro quintos de la mejor nota.",
    weak: ["Un dato que nadie indica cuenta como medio, ni a favor de la vivienda ni en contra. Se convierte en una pregunta para la visita.", "Ningún número dice qué se siente al estar dentro de una vivienda. Ve a verla."],
    never: "DeepHome nunca usa la delincuencia, el origen étnico, los ingresos ni datos parecidos sobre los vecinos, aunque se le pida. Dicen poco de una vivienda y hacen daño a las personas.",
  },
  licences: {
    map: "Edificios, calles y agua: © <a>colaboradores de OpenStreetMap</a>, con licencia <b>Open Database Licence</b>.",
    places: "Edificios y lugares: <a>Overture Maps Foundation</a> y las fuentes que cita, los lugares en su mayoría con licencia <b>CDLA Permissive 2.0</b>.",
    sweden: "Horarios en Suecia: Samtrafiken i Sverige, GTFS Regional, <a>CC0</a>, a través de <b>Mobility Database</b>.",
    helsinki: "Horarios en Helsinki: © Helsinki Region Transport HSL 2026, <a>CC BY 4.0</a>. Los hemos convertido en tiempos de trayecto.",
    newyork: "Horarios en Nueva York: datos de la <a>Metropolitan Transportation Authority</a>. La MTA no concede licencia sobre estos tiempos de trayecto ni los comprueba.",
    edmonton: "Horarios en Edmonton: City of Edmonton, según sus <a>condiciones de datos abiertos</a>.",
    homes: (place, publisher) => `${place}: viviendas publicadas por <a>${publisher}</a>.`, terms: "Condiciones de uso",
    earlier: "Las viviendas guardadas de nuestra anterior lista canadiense contienen información con licencia Open Government Licence de <a>Toronto</a>, <b>Vancouver</b> y <c>Winnipeg</c>.",
    end: "Los anunciantes no respaldan a DeepHome. Si un dato es incorrecto, escríbenos a <a>info@deephome.ca</a>.",
  },
};
