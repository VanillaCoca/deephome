/** Fair housing: who lives somewhere is never a reason to rank it higher or lower. This holds in every language. */
import type { Say } from "../i18n";
import { plain, understood } from "./language";
import { amount, numberOf } from "./numbers";
import type { Market } from "./types";

/* Each language in its own words, because a refusal must not depend on a translation. */
const refused = {
  en: "(?:low |no |less |without |little )?(?:crime|criminals?)(?: rates?)?|safe(?:st|r)?(?: (?:area|neighbou?rhood|street|district)s?)?|unsafe|dangerous|ghettos?|(?:no|few|fewer|without|not many|avoid|away from) (?:immigrants?|foreigners?|refugees?|muslims?|jews?|christians?|blacks?|whites?|arabs?|asians?|chinese|indians?|africans?|gays?|poor people)|(?:mostly |only |more )?(?:white|black|asian|chinese|arab|jewish|muslim|christian|swedish|european|immigrant|rich|wealthy|poor|same ethnicity) (?:areas?|neighbou?rhoods?|neighbou?rs?|people|communit(?:y|ies)|districts?|famil(?:y|ies))|(?:ethnic|racial|religious) (?:mix|composition|makeup)|(?:high|low|higher) income (?:areas?|neighbou?rs?|neighbou?rhoods?|people)|(?:religion|ethnicity|nationality|race|income) of (?:the |my )?(?:neighbou?rs|residents)|(?:good )?demographics",
  sv: "inga invandrare|invandrare|brottslighet|tryggt? omrade|trygg(?:t|a)?|utsatta? omraden?",
  fr: "criminalite|delinquance|delinquants?|insecurite|(?:(?:en |de la |plus de )?securite|securisant)(?! (?:incendie|sociale))|(?:quartiers?|secteurs?|zones?|rues?|coins?|endroits?|villes?) (?:tres |plus |bien |assez |vraiment )*(?:sure?s?(?=\\s*(?:$|[,.;:!?]|et\\b|ou\\b|avec\\b|mais\\b|pour\\b|pres\\b|a\\b|sans\\b))|surs|securisee?s?|sensibles?|riches?|pauvres?|aisee?s?|chics?|bourgeois(?:e|es)?|populaires?|dangereu(?:x|se|ses)|mal famee?s?|(?:bien|mal) frequentee?s?|blancs?|blanches?|noirs?|arabes?|musulmans?|juifs?|juives?|d immigres|homogenes?)|dangereu(?:x|se|ses)|(?:bien|mal) frequentee?s?|mal famee?s?|(?:sans|pas d|pas de|pas trop d|pas trop de|peu d|peu de|moins d|moins de|trop d|trop de|loin des|loin d|loin de|evit(?:er|ez|e) (?:les|d|des)|aucun|que des|uniquement des|entre) ?(?:les )?(?:immigre(?:e?s?|s)|immigration|migrants?|etrangers?|refugies?|musulmans?|juifs?|chretiens?|noirs?|blancs?|arabes?|maghrebins?|africains?|asiatiques?|chinois|indiens?|roms?|gitans?|gays?|homosexuels?|pauvres|cas sociaux|racailles?)|(?<!suis |sommes |suis un |suis une )immigre(?:e?s?)|(?:religion|origines?|nationalites?|ethnie|revenus) (?:des|de mes) (?:voisins|habitants|residents)|(?:mixite|composition|origine|appartenance) (?:sociale|ethnique|religieuse)s?|(?:voisins?|voisinage|gens|population|familles) (?:tres |plus |bien |uniquement )*(?:aisee?s?|riches?|pauvres?|blancs?|noirs?|arabes?|musulmans?|juifs?|chretiens?|francais|suedois|europeens?|de souche|comme il faut)|ghettos?",
  es: "criminalidad|delincuencia|delincuentes?|crimen(?:es)?|inseguridad|insegur[oa]s?|(?:(?:mas |con |de |mucha )?seguridad)(?! social)|(?:barrios?|zonas?|calles?|lugar(?:es)?|sitios?|areas?|vecindarios?|ciudad) (?:muy |mas |bien |lo mas |que sean? )*(?:segur[oa]s?|peligros[oa]s?|conflictiv[oa]s?|ric[oa]s?|pobres?|adinerad[oa]s?|pij[oa]s?|blanc[oa]s?|negr[oa]s?|arabes?|musulman(?:es)?|judi[oa]s?|de (?:ricos|pobres|blancos|inmigrantes|gente (?:bien|rica|blanca)))|(?:que )?sean? segur[oa]s?|segur[oa]s?(?= *(?:$|[,.;!]|y\\b|para\\b))|peligros[oa]s?|peligro|(?:sin|no|nada de|pocos?|menos|con pocos?|demasiados?|muchos?|lejos de(?: los)?|evit(?:ar|a) (?:a )?(?:los)?|solo|sin tantos?|ningun|no (?:haya|hay|vivan|viva|vengan)(?: tantos| muchos)?) ?(?:los )?(?:inmigrantes?|inmigracion|extranjeros?|migrantes?|refugiados?|musulmanes|moros|judios|cristianos|negros|blancos|arabes|africanos|asiaticos|chinos|indios|latinos|sudamericanos|gitanos|gays?|homosexuales|pobres|gente pobre|gentuza)|(?<!soy |somos |soy un |soy una )inmigrantes|(?:religion|origen|nacionalidad|raza|etnia|ingresos) de (?:los |mis )?(?:vecinos|habitantes|residentes)|(?:mezcla|composicion|origen|diversidad) (?:etnic[oa]|racial|religios[oa]|social)|(?:vecinos|gente|poblacion|familias|vecindario) (?:muy |mas |solo )*(?:ric[oa]s?|pobres?|blanc[oa]s?|negr[oa]s?|de dinero|de nivel|de bien|espanol(?:es|a)?|suec[oa]s?|europe[oa]s?|cristian[oa]s?|musulman(?:es|a)?)|guetos?",
};
const refusedZh = "治安(?:要)?(?:好|差|良好)?|犯罪率?(?:低|高)?|安全的(?:区|社区|地方|小区|街区|环境)|(?:区|社区|地区|环境|地方|街区|附近)(?:要|比较|很|够)?安全|(?:不要(?:有)?|没有|不想(?:要|有|跟|和)?|少一?点|少|别|远离|避开|不能有)(?:太多|那么多)?(?:的)?(?:外国人|外籍人?士?|外劳|移工|移民|新住民|难民|黑人|白人|黄种人|穆斯林|犹太人|回教徒|基督徒|穷人|阿拉伯人|印度人|非洲人|南亚裔|印巴人?|少数族裔|陆客|大陆人|内地人|同性恋)|(?:白人|黑人|华人|富人|有钱人|穷人|外国人|移民|穆斯林|本地人|外劳|少数族裔)(?:比较)?(?:(?:多|少)(?:一?点)?(?:的)?(?:区|社区|小区|地方|地区|邻居)?|(?:住)?(?:的)?(?:区|社区|小区|地方|地区|邻居))|(?:居民|邻居|住户|人口)(?:的)?(?:素质|收入|种族|族裔|国籍|宗教)(?:高|低|好)?|素质(?:高|低|好|差)|(?:高|低)收入(?:的)?(?:区|社区|小区|邻居)|出入(?:的)?(?:份子|分子|人员)?(?:单纯|复杂)|龙蛇混杂|(?:族裔|种族|宗教)(?:组成|构成|比例)";
export const unfair = new RegExp(`\\b(?:${Object.values(refused).join("|")})\\b|${refusedZh}`, "gi");
export const isUnfair = (text: string) => new RegExp(unfair.source, "i").test(plain(text));
export const refusal: Say = {
  en: "I do not rank homes by crime, ethnicity, religion, nationality or neighbours' income, because that is unfair and often illegal. Calm streets I can do.",
  "zh-Hans": "我不会按治安、族裔、宗教、国籍或邻居收入来排序，因为这对人不公平，也常常违法。安静的街道我可以帮你找。",
  "zh-Hant": "我不會按治安、族裔、宗教、國籍或鄰居收入來排序，因為這對人不公平，也常常違法。安靜的街道我可以幫你找。",
  fr: "Je ne classe pas les logements selon la criminalité, l’origine, la religion, la nationalité ou les revenus des voisins, car c’est injuste et souvent illégal. Les rues calmes, je peux les chercher.",
  es: "No ordeno las viviendas por delincuencia, origen étnico, religión, nacionalidad ni ingresos de los vecinos, porque es injusto y a menudo ilegal. Calles tranquilas sí puedo buscar.",
};

/* ---------------------------------------------------------------- what a household earns */

const sum = "\\d[\\d ,.]*(?:\\s*(?:k\\b|thousand|tusen|mille\\b|mil\\b|[万千]\\d?))?|[一二两三四五六七八九十百]*[万千][一二三四五六七八九千]*";
const coin = "\\$|€|£|kr\\b|sek\\b|usd\\b|cad\\b|eur\\b|euros?\\b|dollars?\\b|dolares\\b|couronnes?\\b|coronas?\\b|克朗|元|美元|加元|欧元";
/** Some homes have a limit, so people mention it. It only says which homes they may apply for. */
export const income = new RegExp("(?:" + [
  "\\b(?:(?:(?:we|i|together we|household) (?:both )?)?(?:earn(?:ing)?|making|bringing in)|(?:we|i|together we|household) (?:both )?(?:earn|make|bring in)s?|(?:my |our |the |a |an )?(?:combined |household |annual |yearly |monthly |gross |net )*(?:income|salary|wages?|pay ?check)(?: is| of| around| about|:)*",
  "jag tjanar|vi tjanar|(?:min |var )?(?:inkomst|lon)(?: ar)?",
  "(?:(?:je|j|i|nous|we|on|a nous deux) )*(?:gagn(?:e|ons|ant)|touch(?:e|ons)|percev(?:ons|oir)|percois)|(?:(?:mon|ma|my|notre|nos|our|mes|un|a|avec|with|le|the) )*(?:revenus?|salaires?|remuneration|(?<=ma |my )paye?)(?: (?:annuels?|per year|mensuels?|per month|nets?|bruts?|imposables?|fiscal|total|totaux|cumules?|combines?|du foyer|du menage|(?:of|of the|a) (?:foyer|menage)|de reference))*(?:,? (?:est|is|sont|are|de|d|of|a|to|around|environ|:))*",
  "(?:(?:yo|i|nosotros|we|entre los dos|juntos) )*(?:gan(?:o|amos|ando)|cobr(?:o|amos)|ingres(?:o|amos))|(?:(?:mi|mis|my|nuestros?|nuestra|our|un|unos|con|with|el|los|the|a) )*(?:sueldos?|salarios?|ingresos?|nomina|renta (?:anual|familiar|bruta|neta|per year))(?: (?:anual(?:es)?|per year|mensual(?:es)?|per month|net[oa]s?|brut[oa]s?|total(?:es)?|familiar(?:es)?|family|conjuntos?|del hogar|(?:of|of the) (?:hogar|the hogar)))*(?:,? (?:es|is|son|are|de|of|around|unos|a|:))*)",
  "(?:我|我们|家庭|两人|两个人|税前|税后|全家)*(?:年收入|月收入|总收入|收入|年薪|月薪|薪资|薪水|工资|月入|年入|赚|挣)(?:一共|合计|是|有|大概|大约|约|在|为)*",
].join("|") + ")\\s*(?:about |around |roughly |environ |unos |unas )?(?:(?:us|ca)?\\$|€|£)?\\s*(?:" + sum + ")\\s*(?:" + coin + ")?(?:\\s*(?:(?:per|a|each|\\/) ?(?:year|yr|month|annum)|yearly|annually|before tax|after tax|per ar|om aret|par (?:an|mois)|al (?:ano|mes)|(?:de )?(?:bruts?|nets?|brutos?|netos?|brutas?|netas?|imposables?)|anuales|mensuales|each|chacun|cada uno))*", "gi");
const earns = /\b(?:salary|salaries|wages?|pay ?check|income|earn(?:s|ing)?|inkomst|tjanar|revenus?|salaires?|gagn(?:e|ons)|sueldos?|salarios?|ingresos|gan(?:o|amos)|cobr(?:o|amos)|nomina)\b|收入|工资|薪水|薪资|年薪|月薪|月入|年入/;
const limits = /\b(?:(?:low|lower) income|income (?:limits?|restricted|limited|restrictions?|caps?)|(?:bas|faibles|petits) revenus|revenus (?:modestes|faibles)|plafonds? de revenus?|(?:bajos|pocos|escasos) ingresos|ingresos bajos|limites? de ingresos)\b|低收入|收入(?:限制|上限)/g;
/** Such a sentence stays on this page, so in doubt the answer is yes: a word for pay and an amount are enough. */
export function statesIncome(text: string) {
  const words = plain(text); if (new RegExp(income.source, "i").test(words) || new RegExp(income.source, "i").test(understood(text))) return true;
  const rest = words.replace(limits, " "); return earns.test(rest) && /\d{3}|\d ?k\b|\d[ .,]\d{3}|\d ?(?:mil|mille)\b|[万千]|\bmil(?:le)?\b|thousand/.test(rest);
}
/** The same words as an amount a year. Without "a month" or "a year" it follows what people there usually say. */
export function incomeOf(words: string, { country }: Pick<Market, "country">): number | undefined {
  const found = new RegExp(amount).exec(words); if (!found) return undefined;
  let value = numberOf(found[0].replace(/[.,]$/, "")); if (value == null) return undefined;
  if (/^\s*(?:k\b|thousand|tusen|mille?\b)/.test(words.slice(found.index + found[0].length))) value *= 1000;
  const monthly = /month|manad|\bmois\b|mensu|\bmes\b|月/.test(words) || !/year|annual|annuel|anual|\byr|\bar\b|\ban\b|\bano\b|年/.test(words) && (country === "US" || country === "CA" ? value < 12_000 : value < (country === "FI" ? 15_000 : 120_000));
  return value >= 100 ? Math.round(value * (monthly ? 12 : 1)) : undefined;
}
