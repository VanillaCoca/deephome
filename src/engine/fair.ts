/** Fair housing: who lives somewhere is never a reason to rank it higher or lower. */
import { normalize } from "../catalog/trace";
import { amount, numberOf } from "./numbers";
import type { Market } from "./types";

export const unfair = /\b(?:(?:low |no |less |without |little )?(?:crime|criminals?)(?: rates?)?|safe(?:st|r)?(?: (?:area|neighbou?rhood|street|district)s?)?|unsafe|dangerous|ghettos?|(?:no|few|fewer|without|not many|avoid|away from) (?:immigrants?|foreigners?|refugees?|muslims?|jews?|christians?|blacks?|whites?|arabs?|asians?|chinese|indians?|africans?|gays?|poor people)|(?:mostly |only |more )?(?:white|black|asian|chinese|arab|jewish|muslim|christian|swedish|european|immigrant|rich|wealthy|poor|same ethnicity) (?:areas?|neighbou?rhoods?|neighbou?rs?|people|communit(?:y|ies)|districts?|famil(?:y|ies))|(?:ethnic|racial|religious) (?:mix|composition|makeup)|(?:high|low|higher) income (?:areas?|neighbou?rs?|neighbou?rhoods?|people)|good demographics|demographics|inga invandrare|invandrare|brottslighet|tryggt? omrade|trygg(?:t|a)?|utsatta? omraden?|immigres?|criminalite|quartier (?:sur|riche))\b|治安(?:要)?(?:好|差)?|犯罪率?(?:低|高)?|安全的(?:区|社区|地方|小区)|(?:不要|没有|少|远离|避开)(?:外国人|移民|难民|黑人|白人|穆斯林|犹太人|穷人|阿拉伯人|印度人)|(?:白人|黑人|华人|富人|穷人|外国人|移民|穆斯林|本地人)(?:多|少)?(?:的)?(?:区|社区|小区|地方|邻居)?/gi;
export const isUnfair = (text: string) => new RegExp(unfair.source, "i").test(normalize(text.normalize("NFKC")));
export const refusal = (zh: boolean) => zh
  ? "我不会按治安、族裔、宗教、国籍或邻居收入来排序，因为这对人不公平，也常常违法。安静的街道我可以帮你找。"
  : "I do not rank homes by crime, ethnicity, religion, nationality or neighbours' income, because that is unfair and often illegal. Calm streets I can do.";

/** What a household earns. Some homes have a limit, so people mention it. It only says which homes they may apply for. */
export const income = /(?:\b(?:(?:(?:we|i|together we|household) (?:both )?)?(?:earn(?:ing)?|making|bringing in)|(?:we|i|together we|household) (?:both )?(?:earn|make|bring in)s?|(?:my |our |the |a |an )?(?:combined |household |annual |yearly |monthly |gross |net )*(?:income|salary|wages?|pay ?check)(?: is| of| around| about|:)*|jag tjanar|vi tjanar|(?:min |var )?(?:inkomst|lon)(?: ar)?|je gagne|nous gagnons|revenus?(?: de)?)|(?:我|我们|家庭|两人|税前|税后)*(?:年收入|月收入|总收入|收入|年薪|月薪|工资|薪水)(?:是|有|大概|大约|约|在)*)\s*(?:about |around |roughly )?(?:(?:us|ca)?\$|€|£)?\s*(?:\d[\d ,.]*(?:\s*(?:k\b|thousand|tusen|[万千]\d?))?|[一二两三四五六七八九十百]*[万千][一二三四五六七八九千]*)\s*(?:\$|€|£|kr\b|sek\b|usd\b|cad\b|eur\b|euros?\b|dollars?\b|克朗|元|美元|加元|欧元)?(?:\s*(?:(?:per|a|each|\/) ?(?:year|yr|month|annum)|yearly|annually|before tax|after tax|per ar|om aret))*/gi;
export const statesIncome = (text: string) => new RegExp(income.source, "i").test(normalize(text.normalize("NFKC")));
/** The same words as an amount a year. Without "a month" or "a year" it follows what people there usually say. */
export function incomeOf(words: string, { country }: Pick<Market, "country">): number | undefined {
  const found = new RegExp(amount).exec(words); if (!found) return undefined;
  let value = numberOf(found[0].replace(/[.,]$/, "")); if (value == null) return undefined;
  if (/^\s*(?:k\b|thousand|tusen)/.test(words.slice(found.index + found[0].length))) value *= 1000;
  const monthly = /month|manad|mois|月/.test(words) || !/year|annual|\byr|\bar\b|\ban\b|年/.test(words) && (country === "US" || country === "CA" ? value < 12_000 : value < (country === "FI" ? 15_000 : 120_000));
  return value >= 100 ? Math.round(value * (monthly ? 12 : 1)) : undefined;
}
