/** What the product audit of 25 December 2026 found, one test for each finding, on the published homes of that week. */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { apply, chips, closesAt, decide, givenOut, homeFacts, mustLabel, read, speak, startBrief, type Brief, type Home, type Market } from "../src/engine";
import { langs, type Lang } from "../src/i18n";
import { sources } from "../src/messages/sources";

const json = (name: string) => JSON.parse(readFileSync(`public/markets/${name}.json`, "utf8")), index = json("index") as Market[];
interface City { market: Market; homes: Home[]; now: Date }
const cities = Object.fromEntries(index.map(({ id }) => {
  const { market, homes } = json(id) as { market: Market; homes: Home[] };
  if (existsSync(`public/markets/${id}-addresses.json`)) { const travel = json(`${id}-addresses`); for (const home of homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes; }
  return [id, { market, homes, now: new Date(market.checkedAt) }];
})) as Record<string, City>;
const { stockholm, helsinki, newyork, gothenburg } = cities;
/** A conversation, one sentence after the other, and what the last one did. */
function talk({ market, homes, now }: City, said: string[], page: Lang = "en", about?: Home, from: Brief = startBrief(market)) {
  let brief = from, last!: ReturnType<typeof one>;
  function one(text: string, previous?: string) {
    const heard = read(text, { brief, market, markets: index, homes, about, lang: page, last: previous }), next = apply(brief, heard.changes), before = decide(brief, homes, market, now, heard.lang), after = decide(next, homes, market, now, heard.lang);
    return { heard, brief: next, after, reply: speak({ said: text, lang: heard.lang, changes: heard.changes, before, after, market, homes, leftover: heard.leftover, about }) };
  }
  said.forEach((text, i) => { last = one(text, said[i - 1]); brief = last.brief; });
  return last;
}
const homesOf = ({ homes }: City, { ranked }: { ranked: { id: string }[] }) => ranked.map(r => homes.find(h => h.id === r.id)!);
const out = (brief: Brief) => brief.musts.flatMap(m => m.key === "notArea" ? m.names : []), inside = (brief: Brief) => brief.musts.flatMap(m => m.key === "area" ? m.names : []);

/* 1 */
const notKista = [
  "I don't want to live in Kista", "I do not want to live in Kista", "I would rather not live in Kista", "I'd rather not live in Kista", "anywhere but Kista", "anywhere except Kista", "everywhere except in Kista", "not in Kista", "avoid Kista", "no homes in Kista", "Kista is not an option", "please don't show me anything in Kista", "I can't live in Kista", "not near Kista", "I hate Kista", "skip Kista", "I don't like Kista", "outside of Kista",
  "不要在Kista", "不想住在Kista", "我不想住在 Kista", "Kista不要", "Kista 不考虑", "除了Kista都可以", "别给我看Kista的房子", "不考虑Kista", "避开Kista", "不喜欢Kista", "不想搬到Kista去", "不要Kista附近的", "排除Kista",
  "不想住在Kista那邊", "不要推薦Kista的房子", "除了Kista以外都可以", "唔想住Kista", "Kista就不用考慮了",
  "je ne veux pas habiter à Kista", "je ne veux pas vivre à Kista", "pas à Kista", "surtout pas Kista", "évitez Kista", "partout sauf à Kista", "tout sauf Kista", "je préfère ne pas habiter à Kista", "Kista, c'est non", "hors de Kista", "je n'aime pas Kista", "on ne veut pas aller à Kista",
  "no quiero vivir en Kista", "en Kista no", "no en Kista", "evita Kista", "cualquier zona menos Kista", "prefiero no vivir en Kista", "que no sea en Kista", "no me gusta Kista", "todo menos Kista", "fuera de Kista", "excepto Kista", "no quiero mudarme a Kista",
  "inte i Kista", "jag vill inte bo i Kista", "helst inte i Kista", "undvik Kista", "överallt utom Kista", "jag vill helst inte bo i Kista",
];
test("a place somebody does not want is left out, in every language", () => {
  const wrong: string[] = [], open = homesOf(stockholm, decide(startBrief(stockholm.market), stockholm.homes, stockholm.market, stockholm.now)), kista = open.filter(h => h.area === "Kista").length;
  for (const text of notKista) {
    const { brief, after, heard } = talk(stockholm, [text]), left = homesOf(stockholm, after);
    if (out(brief).join() !== "Kista" || inside(brief).length || brief.goTo || heard.leftover.length) wrong.push(`${text}: ${JSON.stringify(heard.changes)} left over ${heard.leftover}`);
    else if (left.some(h => h.area === "Kista") || left.length < open.length - 60 || after.filters.find(f => f.id === "must:notArea")!.rulesOut < kista) wrong.push(`${text}: ${left.length} homes of ${open.length}`);
  }
  assert.deepEqual(wrong, []);
});
test("a city around the market can be left out, and is the whole city when it is asked for", () => {
  const { after, reply } = talk(helsinki, ["2 rooms near Aalto University, under 1000 euros", "I don't want to live in Vantaa"]), left = homesOf(helsinki, after);
  assert.ok(left.length > 3); assert.ok(left.every(h => h.city !== "Vantaa")); assert.ok(reply.text.length); assert.equal(after.filters.find(f => f.id === "must:notArea")!.label, "Not in Vantaa");
  const inVantaa = homesOf(helsinki, talk(helsinki, ["in Vantaa"]).after); assert.ok(inVantaa.length > 1 && inVantaa.every(h => h.city === "Vantaa")); assert.ok(new Set(inVantaa.map(h => h.area)).size > 1);
});
test("a no reaches every place in a list and nothing after a but", () => {
  for (const [text, no, yes] of [
    ["not in Kista or Rinkeby", "Kista,Rinkeby", ""], ["I don't want to live in Kista, Rinkeby or Tensta", "Kista,Rinkeby,Tensta", ""], ["avoid Kista and Rinkeby", "Kista,Rinkeby", ""], ["Kista and Rinkeby are out", "Kista,Rinkeby", ""],
    ["in Södermalm but not in Kista", "Kista", "Södermalm"], ["not in Kista but in Södermalm", "Kista", "Södermalm"], ["Södermalm, not Kista", "Kista", "Södermalm"], ["not Kista, Södermalm", "Kista", "Södermalm"],
    ["不要Kista和Rinkeby", "Kista,Rinkeby", ""], ["不想住在Kista、Rinkeby", "Kista,Rinkeby", ""], ["Kista和Rinkeby都不要", "Kista,Rinkeby", ""], ["要Södermalm，不要Kista", "Kista", "Södermalm"], ["Kista不行，Södermalm可以", "Kista", "Södermalm"],
    ["ni à Kista ni à Rinkeby", "Kista,Rinkeby", ""], ["pas à Kista ni à Rinkeby", "Kista,Rinkeby", ""], ["à Södermalm, pas à Kista", "Kista", "Södermalm"], ["ni en Kista ni en Rinkeby", "Kista,Rinkeby", ""], ["en Södermalm pero no en Kista", "Kista", "Södermalm"], ["inte i Kista eller Rinkeby", "Kista,Rinkeby", ""],
  ]) { const { brief } = talk(stockholm, [text]); assert.deepEqual([out(brief).join(), inside(brief).join()], [no, yes], text); }
});
test("a place that is no longer unwanted comes back, and work can stay where nobody wants to live", () => {
  const back = talk(stockholm, ["not in Kista or Rinkeby", "Kista is fine after all"]).brief; assert.deepEqual([out(back), inside(back)], [["Rinkeby"], []]);
  const wanted = talk(stockholm, ["not in Kista", "in Kista"]).brief; assert.deepEqual([out(wanted), inside(wanted)], [[], ["Kista"]]);
  const more = talk(stockholm, ["not in Kista", "and not in Rinkeby"]).brief; assert.deepEqual(out(more), ["Kista", "Rinkeby"]);
  const works = talk(stockholm, ["I work in Kista", "but I don't want to live in Kista"]).brief; assert.equal(works.goTo?.name, "Kista"); assert.deepEqual(out(works), ["Kista"]);
  for (const near of ["not far from Kista", "不要离Kista太远", "pas loin de Kista", "no muy lejos de Kista"]) { const { brief } = talk(stockholm, [near]); assert.deepEqual([out(brief), brief.goTo?.name], [[], "Kista"], near); }
  for (const text of ["not only in Kista", "I don't mind living in Kista", "je n'ai pas besoin d'être à Kista", "no necesito estar en Kista", "Kista不要紧"]) assert.deepEqual(out(talk(stockholm, [text]).brief), [], text);
  for (const [text, rooms] of [["特别想住Kista", "Kista"], ["能不能住在Kista", "Kista"], ["Kista不要一楼", "Kista"], ["no lift in Kista", "Kista"], ["I don't want a noisy place in Kista", "Kista"], ["Kista附近，不要太远", ""], ["je ne travaille pas à Kista", ""], ["我不在Kista上班", ""]] as const) { const { brief } = talk(stockholm, [text]); assert.deepEqual([out(brief).join(), inside(brief).join()], ["", rooms], text); }
  assert.deepEqual(out(talk(stockholm, ["I don't want to live in Sundbybergg"]).brief), ["Sundbyberg"], "a typing mistake does not turn it around");
  for (const text of ["it doesn't have to be in Kista", "不一定要在Kista"]) assert.deepEqual([out(talk(stockholm, [text]).brief), inside(talk(stockholm, ["in Kista", text]).brief)], [[], []], text);
});
test("an unwanted place has a label, a chip and a count in five languages, and old links still work", () => {
  const { market, homes, now } = stockholm, must = { key: "notArea" as const, names: ["Kista", "Rinkeby"], said: "" }, brief = apply(startBrief(market), [{ do: "must", must }]);
  assert.deepEqual(langs.map(lang => mustLabel(must, market, lang)), ["Not in Kista or Rinkeby", "不在 Kista、Rinkeby", "不在 Kista、Rinkeby", "Hors de Kista et Rinkeby", "Fuera de Kista y Rinkeby"]);
  for (const lang of langs) {
    const d = decide(brief, homes, market, now, lang), label = mustLabel(must, market, lang); assert.ok(d.filters.some(f => f.label === label && f.rulesOut > 0)); assert.ok(d.funnel.some(f => f.label === label)); assert.ok(chips(brief, market, lang).some(c => c.label === label));
    const [chip] = chips(brief, market, lang).filter(c => c.label === label); assert.deepEqual(apply(brief, chip.drop).musts, []);
    assert.match(speak({ said: "x", lang, changes: [{ do: "must", must }], before: decide(startBrief(market), homes, market, now, lang), after: d, market, homes }).text, /Kista/);
  }
  const old: Brief = JSON.parse(JSON.stringify({ market: "stockholm", tenure: "rent", musts: [{ key: "area", names: ["Kista"], said: "in Kista" }], aims: [], belongsTo: [] })); assert.ok(homesOf(stockholm, decide(old, homes, market, now)).every(h => h.area === "Kista"));
  assert.deepEqual(apply(brief, [{ do: "market", market: "helsinki" }]).musts, []);
});

/* 3 */
test("a sentence that says cannot or not more than sets a limit and never raises one", () => {
  const wrong: string[] = [], limit = (city: City, amount: number, texts: string[]) => { for (const text of texts) { const { brief, heard } = talk(city, [text]); if (brief.budget?.amount !== amount || heard.leftover.length) wrong.push(`${text}: ${brief.budget?.amount}, left over ${heard.leftover}`); } };
  limit(newyork, 1500, ["my rent can't be more than $1,500", "I can't afford more than $1,500", "rent cannot exceed $1,500", "nothing over $1,500", "I don't want to pay more than $1,500", "the most I can pay is $1,500", "$1,500 is the most I can pay", "I can't go over $1,500", "my limit is $1,500", "I can only afford $1,500"]);
  limit(stockholm, 9000, [
    "I can't pay more than 9000", "rent shouldn't be over 9000 kr", "never more than 9000 kr", "we could not spend more than 9 000 kr a month", "I won't pay more than 9000",
    "no puedo pagar más de 9000", "no puedo pagar más de 9.000 coronas al mes", "no quiero pagar más de 9000", "el alquiler no puede superar los 9000", "mi alquiler no puede ser más de 9000", "no podemos gastar más de 9000", "no más de 9000", "no quiero que cueste más de 9000",
    "je ne peux pas payer plus de 9000", "le loyer ne doit pas dépasser 9000", "nous ne pouvons pas dépenser plus de 9 000 couronnes", "je ne veux pas payer plus de 9000", "pas plus de 9000", "le loyer ne peut pas dépasser 9 000 kr", "on ne peut pas aller au-delà de 9000",
    "房租不能超过9000", "房租不能高于9000", "租金不可以超过9000", "我付不起9000以上的", "超过9000的不要", "最多只能付9000", "不想付超过9000的房租", "租金不能超過 9000", "超過9000就付不起了",
    "hyran får inte vara över 9000", "jag kan inte betala mer än 9000", "inte mer än 9000 kr",
  ]);
  assert.deepEqual(wrong, []);
  for (const text of ["no puedo pagar más", "je ne peux pas payer plus", "I can't pay more", "不能再多付了"]) assert.equal(talk(stockholm, ["under 9000 kr", text]).brief.budget?.amount, 9000, text);
  assert.equal(talk(stockholm, ["under 9000 kr", "puedo pagar un poco más"]).brief.budget?.amount, 9900); assert.equal(talk(stockholm, ["I can't travel more than 40 minutes to KTH"]).brief.musts.find(m => m.key === "commute")?.minutes, 40);
});

/* two numbers with a comma between them */
test("a comma never joins two numbers, and a number keeps its own comma", () => {
  const wrong: string[] = [], both = (text: string, budget: number | undefined, check: (b: Brief) => boolean) => { const { brief, heard } = talk(stockholm, [text]); if (brief.budget?.amount !== budget || !check(brief) || heard.leftover.length) wrong.push(`${text}: ${brief.budget?.amount} ${JSON.stringify(brief.musts)} left over ${heard.leftover}`); };
  const trip = (minutes: number) => (b: Brief) => b.musts.some(m => m.key === "commute" && m.minutes === minutes), rooms = (min: number) => (b: Brief) => b.musts.some(m => m.key === "rooms" && m.min === min), size = (min: number) => (b: Brief) => b.musts.some(m => m.key === "size" && m.min === min);
  for (const text of ["明亮安静，两个人住，最多 14000，30 分钟到 KTH", "最多14000、30分钟到KTH", "明亮安靜，兩個人住，最多 14000，30 分鐘到 KTH", "预算14000，30分钟内到KTH", "up to 14000, 30 minutes to KTH", "up to 14000,30 minutes to KTH", "max 14 000, 30 min to KTH", "max 14 000,30 min to KTH", "jusqu'à 14 000, 30 minutes de KTH", "jusqu'à 14000,30 minutes de KTH", "hasta 14000, 30 minutos a KTH", "hasta 14.000,30 minutos a KTH", "max 14 000, 30 min till KTH", "14,000, 30 min to KTH"]) both(text, 14_000, trip(30));
  for (const text of ["最多 14000，2 室", "最多14000，2室", "max 14000,2 rooms", "jusqu'à 14 000,2 pièces", "hasta 14000,2 habitaciones", "最多 14000，2 房"]) both(text, 14_000, rooms(2));
  for (const text of ["最多 14000，50 平米", "max 14000,50 m2", "max 14000,50 m²", "jusqu'à 14000,50 m²", "hasta 14000,50 m2", "最多 14000，50 平方公尺"]) both(text, 14_000, size(50));
  for (const text of ["under 14,000 kr", "under 14.000 kr", "under 14 000 kr", "moins de 14 000 kr", "menos de 14.000", "一万四以内", "14,000以内"]) both(text, 14_000, () => true);
  both("12.500 kr max", 12_500, () => true); both("2,5 rum", undefined, rooms(2.5)); both("2.5 rooms, 12,500 kr", 12_500, rooms(2.5)); both("1,5 hours to KTH", undefined, trip(90)); both("50,5 m2", undefined, size(50.5)); both("rent 9,500, 30 min to KTH", 9500, trip(30));
  assert.deepEqual(wrong, []);
});

/* another market */
test("the budget goes along to a place with the same money, and the reply says what became of it", () => {
  for (const [first, then, says, lost] of [
    ["quiet, under 12 000 kr", "in Gothenburg", /budget of 12.000.kr stays/, /another currency/], ["安静，一万二以内", "换到哥德堡", /预算 12.000.kr 保留/, /另一种货币/], ["安靜，一萬二以內", "換到哥德堡", /預算 12.000.kr 保留/, /另一種貨幣/],
    ["calme, moins de 12 000 kr", "plutôt à Göteborg", /budget de 12.000.kr reste/, /monnaie n’est pas la même/], ["tranquilo, menos de 12.000", "mejor en Gotemburgo", /presupuesto de 12.000.kr se mantiene/, /otra moneda/],
  ] as const) {
    const start = talk(stockholm, [first]).brief, there = (id: string, text: string) => {
      const { market, homes, now } = cities[id], heard = read(text, { brief: start, market: stockholm.market, markets: index, homes: stockholm.homes }), brief = apply(start, heard.changes), after = decide(brief, homes, market, now, heard.lang);
      return { brief, heard, text: speak({ said: text, lang: heard.lang, changes: heard.changes, before: decide(start, stockholm.homes, stockholm.market, stockholm.now, heard.lang), after, market, homes }).text };
    };
    const kept = there("gothenburg", then); assert.deepEqual([kept.brief.market, kept.brief.budget?.amount], ["gothenburg", 12_000], then); assert.match(kept.text, says);
    const gone = there("helsinki", then.replace(/Gothenburg|Göteborg|Gotemburgo|哥德堡/, "Helsinki")); assert.deepEqual([gone.brief.market, gone.brief.budget], ["helsinki", undefined], then); assert.match(gone.text, lost);
  }
  const { market, homes } = stockholm, heard = read("in Gothenburg, under 9000 kr", { brief: talk(stockholm, ["under 12 000 kr"]).brief, market, markets: index, homes }); assert.equal(apply(startBrief(market), heard.changes).budget?.amount, 9000, "a new budget in the same sentence counts");
  assert.equal(apply(talk(stockholm, ["under 12 000 kr"]).brief, [{ do: "market", market: "gothenburg" }, { do: "budget", amount: 8000, said: "" }]).budget?.amount, 8000); assert.equal(apply(talk(stockholm, ["under 12 000 kr"]).brief, [{ do: "market", market: "gothenburg" }]).budget, undefined);
  const school = read("30 minutes to Chalmers", { brief: talk(stockholm, ["under 12 000 kr"]).brief, market, markets: index, homes }); assert.equal(apply(startBrief(market), school.changes).budget?.amount, 12_000);
});

/* 4 */
test("what somebody earns is read on both sides of the amount and never becomes a rent", () => {
  const wrong: string[] = [];
  for (const [city, year, texts] of [
    [helsinki, 36_000, ["two of us, 3000 euros a month income", "3000 euros monthly income", "3 000 € per month salary, two of us", "nous sommes deux, 3000 euros de revenus par mois", "3 000 € de salaire mensuel", "somos dos, 3000 euros de ingresos al mes", "3.000 € de sueldo al mes", "两个人，每月3000欧元收入", "3000欧元月薪", "兩個人，每月 3000 歐元的收入", "vi är två, 3000 euro i månadslön"]],
    [newyork, 32_000, ["$32k salary, studio", "$32,000 a year income", "studio, $32,000 salary", "I'm on a $32k salary", "32 000 $ de revenus annuels", "32.000 dólares de ingresos al año", "一年3.2万美元的收入", "I live alone, $32,000 a year"]],
  ] as [City, number, string[]][]) for (const text of texts) {
    const { brief, heard } = talk(city, [text]); if (brief.income !== year || brief.budget || /\d{4}|32k|3 ?000|3\.2/.test(JSON.stringify({ ...brief, income: undefined, goTo: undefined }))) wrong.push(`${text}: income ${brief.income}, budget ${brief.budget?.amount}, ${heard.leftover}`);
  }
  assert.deepEqual(wrong, []);
  for (const text of ["two of us, 3000 euros a month income, rent up to 1100", "3000 euros income, budget 1100", "budget 1100, income 3000", "rent max 1100 €, salary 3000 €"]) { const { brief } = talk(helsinki, [text]); assert.deepEqual([brief.budget?.amount, brief.income], [1100, 36_000], text); }
  for (const [city, year, text] of [[newyork, 70_000, "my wife earns 40k and I earn 30k"], [newyork, 60_000, "we earn 50 to 60k"], [newyork, 60_000, "$60,000 before tax"], [helsinki, 60_000, "我赚3000，她赚2000"], [helsinki, 48_000, "税前4000欧元，两个人"], [helsinki, 36_000, "3000 euros brut par mois"]] as [City, number, string][]) { const { brief } = talk(city, [text]); assert.deepEqual([brief.income, brief.budget], [year, undefined], text); }
  const here = talk(stockholm, ["30 000 kr i lön, två rum"]); assert.equal(here.brief.budget, undefined); assert.match(here.reply.text, /do not keep or rank by what you earn/);
});
test("a correction is about what was said last", () => {
  for (const [first, then, month] of [["we earn 3500 a month together", "no, 5200 a month", 5200], ["we earn 3500 a month together", "sorry, 5200", 5200], ["nous gagnons 3500 euros par mois", "non, 5200 par mois", 5200], ["ganamos 3500 euros al mes", "no, perdón, 5200 al mes", 5200], ["我们月收入3500欧元", "不对，是5200", 5200], ["我們月收入 3500 歐元", "不是，5200 歐元", 5200]] as const) {
    const { brief } = talk(helsinki, [first, then]); assert.deepEqual([brief.income, brief.budget], [month * 12, undefined], then);
  }
  const both = talk(helsinki, ["we earn 3500 a month together", "under 1100 euros", "no, 1200"]).brief; assert.deepEqual([both.income, both.budget?.amount], [42_000, 1200]);
  const asked = talk(helsinki, ["we earn 3500 a month together", "1200 a month"]).brief; assert.deepEqual([asked.income, asked.budget?.amount], [42_000, 1200]);
  assert.equal(talk(stockholm, ["we earn 35 000 kr a month", "no, 52 000 a month"]).brief.budget, undefined, "also where an income is not kept");
  assert.equal(talk(stockholm, ["under 9000 kr", "no, 10 000"]).brief.budget?.amount, 10_000);
});

/* 5 */
test("children are added to the adults", () => {
  for (const [text, people] of [["2 adults and 2 kids, we earn $90,000 a year", 4], ["two adults and a baby", 3], ["1 adult, 2 children", 3], ["family of 4, 2 kids", 4], ["we are 4 people, two of them kids", 4], ["the two of us and our 2 kids", 4], ["two people and a baby", 3], ["my wife and I and 2 kids", 4], ["single mom with 2 kids", 3],
    ["2 adultes et 2 enfants", 4], ["nous sommes deux adultes et un bébé", 3], ["un adulte et deux enfants", 3], ["2 adultos y 2 niños", 4], ["somos dos adultos y un bebé", 3], ["两个大人两个孩子", 4], ["两大一小", 3], ["我们两个人带一个孩子", 3], ["我们俩带两个孩子", 4], ["兩個大人兩個小孩", 4], ["一家四口，两个孩子", 4], ["2 vuxna och 2 barn", 4]] as const) assert.equal(talk(newyork, [text]).brief.people, people, text);
});

/* 6 */
test("an income that is too low is named as that, with how far the nearest home is, and no offer asks for something untrue", () => {
  const told = talk(newyork, ["I make $32,000 a year and live alone, Brooklyn or the Bronx"]); assert.equal(told.after.ranked.length, 0);
  assert.match(told.reply.text, /income/i); assert.match(told.reply.text, /\$263/); assert.match(told.reply.text, /\$32,263/); assert.ok(!told.reply.offers.some(o => /belong/i.test(o.label)), told.reply.offers.map(o => o.label).join());
  const drop = told.reply.offers.find(o => o.changes.some(c => c.do === "income"))!; assert.match(drop.label, /income/i);
  const { market, homes, now } = newyork;
  for (const lang of langs) {
    const before = decide(told.brief, homes, market, now, lang), first = speak({ said: "x", lang, changes: [{ do: "income", year: 32_000 }], after: before, market, homes }); assert.match(first.text.replace(/[\s,.]/g, ""), /263/, lang); assert.ok(first.offers.length);
    const next = apply(told.brief, drop.changes), after = decide(next, homes, market, now, lang); assert.ok(after.ranked.length); assert.ok(speak({ lang, changes: drop.changes, before, after, market, homes }).text.trim(), `${lang}: an answer without words`);
  }
  const high = talk(newyork, ["I make $900,000 a year and live alone"]); assert.equal(high.after.ranked.length, 0); assert.match(high.reply.text, /\$154,440, \$745,560 below/);
});
test("every button is answered with words", () => {
  const empty: string[] = [];
  for (const { market, homes, now } of Object.values(cities)) for (const lang of langs) {
    const start = apply(startBrief(market), [{ do: "budget", amount: market.currency === "SEK" ? 9000 : 1200, said: "" }, { do: "people", count: 2 }, { do: "must", must: { key: "rooms", min: 2, said: "" } }]), d = decide(start, homes, market, now, lang);
    const steps = [...d.filters.map(f => f.drop), ...d.swaps.map(s => s.accept), [{ do: "people" as const, count: null }], [{ do: "income" as const, year: null }], [{ do: "tenure" as const, tenure: "buy" as const }], [{ do: "goTo" as const, place: null }], [{ do: "belongsTo" as const, groups: [] }], [{ do: "belongsTo" as const, groups: ["students" as const] }]];
    for (const changes of steps) { const { text } = speak({ lang, changes, before: d, after: decide(apply(start, changes), homes, market, now, lang), market, homes }); if (!text.trim()) empty.push(`${market.id} ${lang} ${JSON.stringify(changes)}`); }
  }
  assert.deepEqual(empty, []);
});

/* 8 */
test("the best value is never a home that fails the request", () => {
  for (const city of Object.values(cities)) for (const text of ["near a park", "cheap", "quiet, bright", "spacious", "near " + (city.market.places.find(p => p.kind === "campus")?.name ?? city.market.centre.name), "2 rooms near " + city.market.centre.name, "for two people, short commute"]) {
    const { after } = talk(city, [text]), value = after.picks.find(p => p.kind === "value"); if (!value) continue;
    const fit = (id: string) => after.ranked.find(r => r.id === id)!.fit; assert.ok(fit(value.id) >= fit(after.picks[0].id) * .8, `${city.market.id} ${text}: ${fit(value.id)} against ${fit(after.picks[0].id)}`);
  }
  assert.ok(Object.values(cities).some(city => talk(city, ["quiet, bright"]).after.picks.some(p => p.kind === "value")), "there still is one");
});

/* 10 and 9 */
test("the last day to apply ends at midnight where the home is", () => {
  const { market, homes } = newyork, home: Home = { ...homes[0], access: { ...homes[0].access, applyBy: "2027-01-12" }, expiresAt: undefined }, until = Date.parse("2027-01-13T05:00:00Z");
  assert.equal(closesAt(home, market), until); assert.equal(closesAt({ ...home, expiresAt: "2027-01-10T12:00:00Z" }, market), Date.parse("2027-01-10T12:00:00Z")); assert.equal(closesAt({ ...home, access: { ...home.access, applyBy: undefined } }, market), Infinity);
  assert.equal(closesAt({ ...home, access: { ...home.access, applyBy: "2026-07-05" } }, stockholm.market), Date.parse("2026-07-05T22:00:00Z")); assert.equal(closesAt({ ...home, access: { ...home.access, applyBy: "2026-10-25" } }, stockholm.market), Date.parse("2026-10-25T23:00:00Z"), "the day the clocks go back");
  const open = (at: number) => decide(startBrief(market), [home], market, new Date(at)).ranked.length; assert.deepEqual([open(until - 60_000), open(until + 60_000)], [1, 0]);
  assert.ok(givenOut(home, market, "en", until - 60_000).some(line => line === "Apply by January 12" || line === "Apply by 12 January")); assert.ok(givenOut(home, market, "en", until + 60_000).some(line => /^Closed /.test(line)));
});
test("a home that has closed is in no count", () => {
  const { market, homes } = gothenburg, later = new Date("2026-12-28T12:00:00Z"), open = homes.filter(h => h.tenure === "rent" && closesAt(h, market) >= later.getTime()); assert.ok(open.length < homes.length);
  const d = decide(startBrief(market), homes, market, later); assert.equal(d.funnel[0].left, open.length); assert.deepEqual(d.funnel.map(f => f.left), [...d.funnel.map(f => f.left)].sort((a, b) => b - a));
});

/* 11 */
test("nobody claims that electricity is counted where there is no figure for it", () => {
  const power = /electric|power|électricité|electricidad|\bluz\b|电费|電費|水电|水電|用电|用電/i;
  assert.ok(Object.values(cities).every(c => !c.market.living.electricityPerM2)); // once a market has one, the texts may say so there
  for (const lang of langs) {
    assert.doesNotMatch(JSON.stringify(sources[lang].cost.how), power, lang);
    for (const { market, homes, now } of Object.values(cities)) { const d = decide(startBrief(market), homes, market, now, lang); assert.doesNotMatch(d.question?.ask ?? "", power, lang); assert.doesNotMatch(d.question?.ask ?? "", /everything included|tout compris|todo incluido/i); }
    for (const text of { en: ["cheap"], "zh-Hans": ["便宜"], "zh-Hant": ["划算又便宜的，預算九千"], fr: ["pas cher"], es: ["barato"] }[lang]) assert.doesNotMatch(talk(stockholm, [text], lang).reply.text, power, lang);
  }
});

/* 13 */
test("somebody in a wheelchair gets no advice about a low floor and is told what is not published", () => {
  for (const [text, says] of [["I use a wheelchair, under 12000", /step-free/i], ["我坐轮椅，预算一万二", /无障碍/], ["我坐輪椅，預算一萬二", /無障礙/], ["je suis en fauteuil roulant, moins de 12 000", /sans marches/i], ["uso silla de ruedas, menos de 12.000", /sin escalones/i]] as const) {
    const { reply, brief, after } = talk(stockholm, [text]); assert.ok(brief.musts.some(m => m.key === "feature" && m.feature === "accessible"), text);
    assert.match(reply.text, says); assert.doesNotMatch(reply.text, /low floor|低楼层|低樓層|étage bas|planta baja/i); assert.match(reply.text, /No publisher here states|没有|沒有|aucun annonceur|ningún anunciante/);
    const [best] = homesOf(stockholm, after); assert.ok(best.features.lift || best.floor === 0, "a flight of stairs is no first choice");
  }
  assert.match(talk(stockholm, ["no stairs, under 12000"]).reply.text, /low floor without a lift/);
});

/* 15 */
test("a card says each fact once and always the trip that was asked for", () => {
  for (const city of Object.values(cities)) for (const text of ["cheap", "near " + (city.market.places.find(p => p.kind === "campus")?.name ?? "Slussen"), "cheap, quiet, near " + (city.market.places.find(p => p.kind === "campus")?.name ?? "Slussen"), "fast, cheap, no waiting"]) for (const lang of langs) {
    const { market, homes, now } = city, d = decide(apply(startBrief(market), read(text, { brief: startBrief(market), market, markets: index, homes }).changes), homes, market, now, lang);
    for (const pick of d.picks) {
      const home = homes.find(h => h.id === pick.id)!, facts = homeFacts(home, market, lang), all = [...facts, ...pick.gives, ...pick.costs]; assert.equal(new Set(all).size, all.length, `${market.id} ${text}: ${all.join(" | ")}`);
      const to = d.brief.goTo?.name; if (to) assert.ok([...pick.gives.slice(0, 3), ...pick.costs.slice(0, 2)].some(fact => fact.includes(to)), `${market.id} ${text}: ${all.join(" | ")}`);
    }
    const to = d.brief.goTo?.name; if (to) for (const r of d.ranked.slice(0, 20)) if (r.reasons.some(x => x.aim === "commute" && x.basis !== "unknown")) assert.ok(r.reasons.filter(x => x.basis !== "unknown").slice(0, 2).some(x => x.fact.includes(to)), `${market.id} ${text}`);
  }
});

/* 17 */
test("a home below the street is not at street level", () => {
  const { market, homes } = stockholm, below = homes.find(h => h.floor === -3)!, one = homes.find(h => h.floor === -1) ?? { ...below, floor: -1 };
  assert.deepEqual(langs.map(lang => homeFacts({ ...below, size: null, rooms: null }, market, lang)[0]), ["3 floors below street level", "街面以下第 3 层", "街面以下第 3 層", "3 étages sous le niveau de la rue", "3 plantas por debajo de la calle"]);
  assert.equal(homeFacts({ ...one, size: null, rooms: null }, market, "en")[0], "Below street level"); assert.equal(homeFacts({ ...below, floor: 0, size: null, rooms: null }, market, "en")[0], "Street level");
});

/* 18 */
test("a short question about the open home is answered from its data", () => {
  const queued = stockholm.homes.find(h => h.access.queueYears && h.access.queueYears[0] >= 2 && h.access.queueYears[1] > h.access.queueYears[0] && h.access.applyBy && h.size && h.floor! > 0)!, [from, to] = queued.access.queueYears!, heated = gothenburg.homes.find(h => h.includes.join() === "heat,water")!;
  const ask = (city: City, text: string, home: Home) => { const { heard, reply } = talk(city, [text], "en", home); assert.deepEqual([heard.changes, heard.leftover], [[], []], text); return reply.text; };
  for (const text of ["How long do I have to queue for this one?", "how many years of queueing do I need?", "这套要排队多久？", "這間要排幾年？", "combien de temps d'attente pour celui-ci ?", "¿cuánto tiempo de espera tiene?", "Hur lång är kön?"]) assert.match(ask(stockholm, text, queued), new RegExp(`${from}\\D+${to}`), text);
  const day = Number(queued.access.applyBy!.slice(8)); for (const text of ["When is the deadline?", "when is the last day to apply?", "什么时候截止？", "申請到哪一天？", "quelle est la date limite ?", "¿cuál es la fecha límite?", "när är sista ansökningsdag?"]) assert.match(ask(stockholm, text, queued), new RegExp(`\\b${day}|${day}\\b`), text);
  assert.match(ask(gothenburg, "is the electricity included?", heated), /not/i); assert.match(ask(gothenburg, "is heating included?", heated), /^Yes/); assert.match(ask(gothenburg, "what is included in the rent?", heated), /heat.*water/i);
  assert.match(ask(gothenburg, "包水电吗？", heated), /电/); assert.match(ask(gothenburg, "l'électricité est-elle comprise ?", heated), /électricité/); assert.match(ask(gothenburg, "¿la luz está incluida?", heated), /electricidad/);
  assert.match(ask(stockholm, "is the electricity included?", queued), /does not (?:say|state)/i, "nothing is stated here, which is not a no");
  assert.equal(talk(gothenburg, ["how big is the kitchen?"], "en", heated).reply.text.includes("m²"), false, "one room is not the home");
  assert.match(ask(stockholm, "how big is it?", queued), new RegExp(String(queued.size).replace(".", "[.,]"))); assert.match(ask(stockholm, "what floor is it on?", queued), new RegExp(`\\b${queued.floor}\\b`)); assert.match(ask(stockholm, "这套多大？", queued), /m²/); assert.match(ask(stockholm, "在几楼？", queued), /层/); assert.match(ask(stockholm, "quelle est la surface ?", queued), /m²/); assert.match(ask(stockholm, "¿en qué planta está?", queued), /lanta/);
  const [silent] = newyork.homes.filter(h => h.size == null && h.floor == null); assert.match(ask(newyork, "how big is it?", silent), /not (?:published|stated)/i); assert.match(ask(newyork, "what floor is it on?", silent), /not (?:published|stated)/i); assert.match(ask(newyork, "how long is the queue?", silent), /lottery/i);
  assert.ok(talk(stockholm, ["what does a balcony cost?"], "en", queued).reply.text.length); assert.equal(talk(stockholm, ["bigger"], "en", queued).heard.changes.length, 1);
  assert.match(talk(stockholm, ["When is the deadline?"]).reply.text, /open a home/i);
});

/* 19 */
test("their own years in the queue leave out homes that similar ones needed more for", () => {
  const wrong: string[] = []; for (const [text, years] of [["I have 3 years of queue time", 3], ["2 rooms, I have 3 years in the queue", 3], ["I've been queueing for 5 years", 5], ["max 6 months of waiting", .5], ["我排了3年队", 3], ["我有五年的排队时间", 5], ["我只排了半年", .5], ["我排隊三年了", 3], ["j'ai 3 ans d'attente", 3], ["j'ai trois ans d'ancienneté dans la file", 3], ["tengo 3 años de espera", 3], ["llevo 5 años en la cola", 5], ["jag har 3 års kötid", 3], ["har köat 7 år", 7]] as const) {
    const { brief, after, heard } = talk(stockholm, [text]), must = brief.musts.find(m => m.key === "queue"); if (must?.key !== "queue" || must.years !== years || heard.leftover.length || brief.budget || brief.belongsTo.length) { wrong.push(`${text}: ${JSON.stringify(heard.changes)} left over ${heard.leftover}`); continue; }
    assert.ok(after.ranked.length && homesOf(stockholm, after).every(h => h.access.kind !== "queue" || h.access.quick || (h.access.queueYears?.[0] ?? 0) <= years), text);
  }
  assert.deepEqual(wrong, []);
  const { reply, after } = talk(stockholm, ["2 rooms under 12000", "I have 3 years of queue time"]); assert.match(reply.text, /“Up to 3 years of queueing” rules out \d+ homes/); assert.ok(after.filters.some(f => f.id === "must:queue" && f.rulesOut > 0));
  assert.match(talk(gothenburg, ["I have 3 years of queue time"]).reply.text, /not published here/); assert.equal(talk(gothenburg, ["I have 3 years of queue time"]).after.ranked.length, talk(gothenburg, ["quiet"]).after.ranked.length);
  assert.equal(talk(stockholm, ["I have 3 years of queue time", "queue time doesn't matter"]).brief.musts.length, 0);
  for (const lang of langs) { const label = mustLabel({ key: "queue", years: 3, said: "" }, stockholm.market, lang), [change] = read(label, { brief: startBrief(stockholm.market), market: stockholm.market, markets: index, lang }).changes; assert.ok(change?.do === "must" && change.must.key === "queue" && change.must.years === 3, label); }
});

/* labels */
test("offers say what they do in formal words", () => {
  const spoken = /I belong|Just me|of us\b|我符合|就我|C’est mon cas|Juste moi|Es mi caso|Solo yo/;
  let seen = 0;
  for (const { market, homes, now } of Object.values(cities)) for (const lang of langs) {
    // Nobody is asked to say that they belong to a group: the button names the homes it brings.
    const only = homes.filter(h => h.access.only.length), before = apply(startBrief(market), [{ do: "budget", amount: 1e6, said: "" }]), after = decide(before, [...only, { ...homes[0], id: "x", price: 2e6, access: { kind: "open", only: [] } }], market, now, lang);
    if (!after.ranked.length && after.filters.some(f => f.id === "scope:access" && f.rulesOut)) { seen++; for (const { label } of speak({ said: "x", lang, changes: [], after, market, homes }).offers) assert.doesNotMatch(label, spoken, label); }
  }
  assert.ok(seen >= langs.length);
  for (const { market, homes, now } of Object.values(cities)) for (const lang of langs) for (const text of ["spacious, under 20 000", "spacious", "big windows", "student", "at least 300 m2", "under 10", "2 rooms, balcony", "newly built"]) {
    const brief = startBrief(market), changes = read(text, { brief, market, markets: index, homes }).changes, after = decide(apply(brief, changes), homes, market, now, lang), { offers } = speak({ said: "x", lang, changes, after, market, homes });
    for (const label of [...offers.map(o => o.label), ...after.swaps.flatMap(s => [s.from, s.to]), ...(after.closest ?? []).map(c => c.label), ...(after.question?.options ?? []).map(o => o.label)]) assert.doesNotMatch(label, spoken, `${lang}: ${label}`);
  }
});
