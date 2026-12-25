/** American states and Canadian provinces: their names in every language and the time that is kept there. */
import type { Lang } from "../i18n";
import type { LatLon } from "./types";

/** English, Simplified, Traditional, French, Spanish. A gap means the English name. After a stroke stand other names people use. */
const table: Record<string, string> = {
  AL: "Alabama|亚拉巴马/阿拉巴马|阿拉巴馬", AK: "Alaska|阿拉斯加|阿拉斯加", AZ: "Arizona|亚利桑那|亞利桑那", AR: "Arkansas|阿肯色|阿肯色", CA: "California|加利福尼亚/加州|加利福尼亞/加州|Californie", CO: "Colorado|科罗拉多|科羅拉多", CT: "Connecticut|康涅狄格|康乃狄克",
  DE: "Delaware|特拉华|德拉瓦", DC: "Washington, D.C.|华盛顿特区|華盛頓特區", FL: "Florida|佛罗里达/佛州|佛羅里達/佛州|Floride", GA: "Georgia|佐治亚/乔治亚|喬治亞|Géorgie", HI: "Hawaii|夏威夷|夏威夷|Hawaï|Hawái", ID: "Idaho|爱达荷|愛達荷", IL: "Illinois|伊利诺伊|伊利諾",
  IN: "Indiana|印第安纳|印第安納", IA: "Iowa|艾奥瓦/爱荷华|愛荷華", KS: "Kansas|堪萨斯|堪薩斯", KY: "Kentucky|肯塔基|肯塔基", LA: "Louisiana|路易斯安那|路易斯安那|Louisiane|Luisiana", ME: "Maine|缅因|緬因", MD: "Maryland|马里兰|馬里蘭", MA: "Massachusetts|马萨诸塞/麻省|麻薩諸塞/麻省", MI: "Michigan|密歇根/密西根|密西根", MN: "Minnesota|明尼苏达|明尼蘇達",
  MS: "Mississippi|密西西比|密西西比|Mississippi|Misisipi", MO: "Missouri|密苏里|密蘇里|Missouri|Misuri", MT: "Montana|蒙大拿|蒙大拿", NE: "Nebraska|内布拉斯加|內布拉斯加", NV: "Nevada|内华达|內華達", NH: "New Hampshire|新罕布什尔|新罕布夏|New Hampshire|Nuevo Hampshire", NJ: "New Jersey|新泽西|新澤西|New Jersey|Nueva Jersey", NM: "New Mexico|新墨西哥|新墨西哥|Nouveau-Mexique|Nuevo México",
  NY: "New York State|纽约州|紐約州|État de New York|Estado de Nueva York", NC: "North Carolina|北卡罗来纳/北卡|北卡羅來納/北卡|Caroline du Nord|Carolina del Norte", ND: "North Dakota|北达科他|北達科他|Dakota du Nord|Dakota del Norte", OH: "Ohio|俄亥俄|俄亥俄", OK: "Oklahoma|俄克拉何马|奧克拉荷馬", OR: "Oregon|俄勒冈|俄勒岡|Oregon|Oregón", PA: "Pennsylvania|宾夕法尼亚/宾州|賓夕法尼亞/賓州|Pennsylvanie|Pensilvania", PR: "Puerto Rico|波多黎各|波多黎各|Porto Rico",
  RI: "Rhode Island|罗得岛|羅德島", SC: "South Carolina|南卡罗来纳/南卡|南卡羅來納/南卡|Caroline du Sud|Carolina del Sur", SD: "South Dakota|南达科他|南達科他|Dakota du Sud|Dakota del Sur", TN: "Tennessee|田纳西|田納西", TX: "Texas|得克萨斯/德州/德克萨斯|德克薩斯/德州", UT: "Utah|犹他|猶他", VT: "Vermont|佛蒙特|佛蒙特", VA: "Virginia|弗吉尼亚|維吉尼亞|Virginie",
  WA: "Washington State|华盛顿州|華盛頓州|État de Washington|Estado de Washington", WV: "West Virginia|西弗吉尼亚|西維吉尼亞|Virginie-Occidentale|Virginia Occidental", WI: "Wisconsin|威斯康星|威斯康辛", WY: "Wyoming|怀俄明|懷俄明",
  AB: "Alberta|艾伯塔/阿尔伯塔|亞伯達", BC: "British Columbia|不列颠哥伦比亚|卑詩|Colombie-Britannique|Columbia Británica", MB: "Manitoba|马尼托巴|曼尼托巴", NB: "New Brunswick|新不伦瑞克|新布藍茲維|Nouveau-Brunswick|Nuevo Brunswick", NL: "Newfoundland and Labrador|纽芬兰与拉布拉多|紐芬蘭與拉布拉多|Terre-Neuve-et-Labrador|Terranova y Labrador", NS: "Nova Scotia|新斯科舍|新斯科細亞|Nouvelle-Écosse|Nueva Escocia", ON: "Ontario|安大略|安大略", PE: "Prince Edward Island|爱德华王子岛|愛德華王子島|Île-du-Prince-Édouard|Isla del Príncipe Eduardo", QC: "Quebec|魁北克|魁北克|Québec", SK: "Saskatchewan|萨斯喀彻温|薩克其萬",
};
const column: Record<Lang, number> = { en: 0, "zh-Hans": 1, "zh-Hant": 2, fr: 3, es: 4 };
export const stateNames = (code: string): string[] => [...new Set((table[code] ?? code).split(/[|/]/).filter(Boolean))];
export const stateName = (code: string, lang: Lang = "en") => { const names = (table[code] ?? code).split("|"); return (names[column[lang]] || names[0]).split("/")[0]; };
export const states = Object.keys(table);
const provinces = new Set("AB BC MB NB NL NS ON PE QC SK".split(" "));
export const countryOfState = (code: string): "CA" | "US" => provinces.has(code) ? "CA" : "US";
/** "nc", "NC" and "North Carolina" are one. */
export const stateCode = (text: string) => { const upper = text.trim().toUpperCase(); return table[upper] ? upper : states.find(code => stateNames(code).some(name => name.toUpperCase() === upper || name.toUpperCase() === `${upper} STATE`)); };

const zones: Record<string, string> = { "America/Chicago": "AL AR IL IA LA MN MS MO NE OK TX WI MB KS ND SD", "America/Denver": "CO ID MT NM UT WY AB", "America/Phoenix": "AZ", "America/Los_Angeles": "CA NV OR WA BC", "America/Anchorage": "AK", "Pacific/Honolulu": "HI", "America/Puerto_Rico": "PR", "America/Regina": "SK", "America/Halifax": "NB NS PE", "America/St_Johns": "NL" };
const zoneOf = new Map(Object.entries(zones).flatMap(([zone, codes]) => codes.split(" ").map(code => [code, zone] as const)));
/** The clock of a place. Some states keep two times, and there the longitude decides. */
export function timeZoneOf(code: string, [lat, lon]: LatLon) {
  const central = "America/Chicago", mountain = "America/Denver", west: Record<string, [line: number, beyond: string]> = { TN: [lat < 35.4 ? -85.6 : -84.95, central], KY: [-86, central], IN: [-86.95, central], FL: [-85.05, central], KS: [-101.4, mountain], TX: [-104.9, mountain], ND: [-102.5, mountain], SD: [-100.8, mountain], NE: [-101.3, mountain] };
  const split = west[code]; return split && lon < split[0] ? split[1] : zoneOf.get(code) ?? "America/New_York";
}
