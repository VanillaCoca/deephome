/** Sample listings: what becomes of them, how they are asked for, and that nothing of them exists while they are switched off. Every listing here is made up. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { GET } from "../app/api/markets/[id]/route";
import { GET as listed } from "../app/api/markets/route";
import { cityName, firstKind, kindsOf, placeName as labelled, priceLine } from "../components/pages/facts";
import { apply, decide, read, sizeLabel, startBrief, type Home, type Market } from "../src/engine";
import { ENOUGH as FOUND, examples } from "../src/engine/examples";
import { mentioned } from "../src/engine/mentioned";
import { stateCode, stateName, states, timeZoneOf } from "../src/engine/states";
import { langs } from "../src/i18n";
import { messages } from "../src/messages";
import { homesFrom, isName, placeName } from "../src/web/repliers";
import { sampleCities } from "../src/web/sampleCities";
import { cityOfId, marketsOf, nameKey, sampleId, sampleMarket, surroundings } from "../src/web/sampleMarket";
import { forget, isSampleId, sampleData, sampleHome, sampleList, samplesOn, statesOf } from "../src/web/samples";

const now = new Date("2026-12-25T12:00:00Z"), toronto = { ...sampleCities.find(c => c.id === "ca-on-toronto")!, name: "Toronto", country: "CA" };
type Raw = Record<string, any>;
const listing = (n: number, more: Raw = {}): Raw => ({
  mlsNumber: `X${100000 + n}`, status: "A", class: "CondoProperty", type: "Lease", listPrice: "2450.00", listDate: "2026-12-01T10:00:00.000Z",
  address: { streetNumber: String(100 + n), streetName: "Maple", streetSuffix: "St", streetDirection: "W", unitNumber: "1204", neighborhood: "Yorkville", city: "Toronto", state: "Ontario" },
  map: { latitude: "43.6712", longitude: "-79.3921" }, permissions: { displayPublic: "Y", displayAddressOnInternet: "Y", displayInternetEntireListing: "Y" },
  details: { numBedrooms: "2", numBedroomsPlus: "1", numBathrooms: 2, sqft: "600-699", propertyType: "Condo Apt", yearBuilt: "2015", airConditioning: "Central Air", balcony: "Open", furnished: "N", numParkingSpaces: 1 },
  condominium: { pets: "Restrict", locker: "Owned", parkingType: "Underground", ensuiteLaundry: "Y", fees: { maintenance: "510.20", heatIncl: "Y", hydroIncl: "N", waterIncl: "Included" }, ammenities: ["Gym"] },
  images: ["sample/IMG-X1_0.jpg"], ...more,
});
const homes = (...listings: unknown[]) => homesFrom(listings, toronto, toronto, now), one = (more: Raw = {}) => homes(listing(1, more))[0], detail = (more: Raw) => one({ details: { ...listing(1).details, ...more } });

test("a listing becomes a home with only what it states", () => {
  const home = one();
  assert.deepEqual({ ...home, size: sizeLabel(home.size!, { sizeUnit: "sqft", locale: "en-CA" }).replaceAll("\u00a0", " ") }, {
    id: "sample.ca-on-toronto.X100001", market: "ca-on-toronto", title: "1204-101 Maple St W", area: "Yorkville", city: "Toronto", tenure: "rent", price: 2450, includes: ["heat", "water"], rooms: 2, size: "600 sq ft", floor: null, floors: null, year: 2015,
    features: { balcony: true, laundry: true, parking: true, storage: true, furnished: false, airConditioning: true }, access: { kind: "application", only: [] }, at: [43.6712, -79.3921],
    photo: { url: "https://cdn.repliers.io/sample/IMG-X1_0.jpg?class=medium", kind: "listing", credit: "Repliers sample data" }, url: "https://repliers.com/", listedAt: "2026-12-01T10:00:00.000Z", checkedAt: now.toISOString(), place: {},
  });
  const bare = homes({ mlsNumber: "X200000", type: "Lease", listPrice: 1900 })[0];
  assert.deepEqual([bare.title, bare.area, bare.rooms, bare.size, bare.year, bare.at, bare.photo, bare.features, bare.includes], ["Toronto, X200000", "Toronto", null, null, null, null, undefined, {}, []]);
  assert.deepEqual(homes(null, 7, "x", {}, { mlsNumber: "X1" }), []);
});
test("the fee of the building is a cost of owners and not of tenants", () => {
  assert.equal(one().fees, undefined);
  assert.deepEqual([one({ type: "Sale", listPrice: "615000.00" })].map(h => [h.tenure, h.price, h.fees]), [["buy", 615000, 510.2]]);
});
test("a range counts from its lower end, and digits in disorder say nothing", () => {
  const feet = (sqft: unknown) => { const { size } = detail({ sqft }); return size == null ? null : Math.round(size * 10.7639); };
  assert.deepEqual(["600-699", "2,189", "1100", "5000 +", 850].map(feet), [600, 2189, 1100, 5000, 850]);
  assert.equal(feet(1204.5), 1204); assert.deepEqual(["011100-05", "0-499", "699-600", "< 700", "", null, "90", "600-9000", "1.200"].map(feet), Array(9).fill(null));
  assert.deepEqual(["2", 3, "0", ".20", "2.5", "20", "", null].map(numBedrooms => detail({ numBedrooms }).rooms), [2, 3, 0, null, null, null, null, null]);
  assert.deepEqual(["1998", "1-65", "9180", "New"].map(yearBuilt => detail({ yearBuilt }).year), [1998, null, null, null]);
  assert.equal(detail({ yearBuilt: "New" }).features.newBuild, true);
  assert.equal(detail({ numParkingSpaces: ".10", numGarageSpaces: "0.1" }).features.parking, true); // the kind of parking is still stated
  for (const listPrice of ["24.50", "2450000", "0.2045", "", null, "2,450"]) assert.equal(one({ listPrice }), undefined, String(listPrice));
});
test("texts in disorder are not shown", () => {
  for (const name of ["Maple", "St. Clair", "Knightsbridge", "MacPherson", "O’Connor", "D'Arcy", "Côte-des-Neiges", "16th", "MAITLAND CROSSING", "Church-Yonge Corridor", "Waterfront Communities C1", "The West Mall", "Lynch"]) assert.ok(isName(name), name);
  for (const name of ["nuDsda", "tcKihen", "annDtii Ln Nu&eds h", "/crreSyDtto", "rTer 0a", "Xkcdqrtb", "", "7", "aaab"]) assert.ok(!isName(name), name);
  const mixed = detail({ balcony: "nepO", airConditioning: "raA itlnCre", furnished: "?" }).features;
  assert.deepEqual([mixed.balcony, mixed.airConditioning, mixed.furnished], [undefined, undefined, undefined]);
  // "Mapel" alone could be a street. Among others that cannot, it is not believed either.
  const names = ["lapeM", "Mapel", "aMple", "peMal", "eMpla", "Mlape"], shown = homes(...names.map((streetName, i) => listing(i, { address: { ...listing(i).address, streetName } })));
  assert.deepEqual(shown.map(h => h.title), names.map((_, i) => `Yorkville, X10000${i}`));
  // Then the nearest neighbourhood on our own list stands in for the one that is mixed up.
  assert.equal(one({ address: { streetName: "Maple", streetNumber: "12", neighborhood: "llivkroYe" } }).area, "Yorkville");
  assert.equal(one({ address: { streetName: "MAPLE GROVE", streetNumber: "12", streetSuffix: "tS", streetDirection: "East", unitNumber: "N/A" } }).title, "12 Maple Grove E");
});
test("an American listing reads as people write it there", () => {
  const austin = { ...sampleCities.find(c => c.id === "us-tx-austin")!, name: "Austin", country: "US" }, there = (more: Raw) => homesFrom([listing(1, { map: { latitude: 30.27, longitude: -97.74 }, ...more })], austin, austin, now)[0], address = { streetNumber: 101, streetName: "Maple", streetSuffix: "BLVD", streetDirectionPrefix: "E" };
  assert.deepEqual(["Unit B", "204", "#12A", "3-204", "Upstairs", null].map(unitNumber => there({ address: { ...address, unitNumber } }).title), ["101 E Maple Blvd #B", "101 E Maple Blvd #204", "101 E Maple Blvd #12A", "101 E Maple Blvd #3-204", "101 E Maple Blvd", "101 E Maple Blvd"]);
  for (const neighborhood of ["None", "N/A", "Not in Subdivision", "See Remarks", null]) assert.equal(there({ address: { ...address, neighborhood } }).area, "Downtown");
  const words = (details: Raw, condominium: Raw = {}) => there({ details, condominium }).features;
  assert.deepEqual(words({ furnished: "Unfurnished", balcony: "Balcony, Terrace", airConditioning: "Ceiling Fan(s), Central Air", elevator: "Y", numGarageSpaces: 2 }, { pets: "Cats OK, Dogs OK, Number Limit" }), { balcony: true, lift: true, pets: true, parking: true, furnished: false, airConditioning: true });
  assert.deepEqual(words({ furnished: "Negotiable", balcony: "Patio", airConditioning: "Ceiling Fan(s)" }, { pets: "Conditional", parkingType: "On Street" }), {});
  assert.deepEqual(words({ balcony: "None", airConditioning: "Wall/Window Unit(s)" }, { pets: "No", parkingType: "Assigned, Garage" }), { balcony: false, pets: false, parking: true, airConditioning: true });
});
test("a home somewhere else is left out, and one without a position stays", () => {
  assert.equal(one({ map: { latitude: "45.63", longitude: "-122.67" } }), undefined);
  for (const map of [undefined, null, {}, { latitude: null, longitude: null }, { latitude: "0", longitude: "0" }, { latitude: "north", longitude: "" }]) assert.equal(one({ map }).at, null);
  assert.equal(homes(listing(1), listing(1), listing(2)).length, 2, "the same listing twice is one home");
});
test("what may not be shown is not shown", () => {
  for (const permissions of [{ displayPublic: "N" }, { displayInternetEntireListing: "N" }]) assert.equal(one({ permissions }), undefined);
  assert.equal(one({ permissions: { displayAddressOnInternet: "N" } }).title, "Yorkville, X100001");
  for (const more of [{ class: "CommercialProperty" }, { status: "U" }, { type: "" }, { mlsNumber: "" }, { details: { propertyType: "Parking Space" } }]) assert.equal(one(more), undefined);
  for (const path of ["https://example.org/a.jpg", "../key.jpg", "a.jpg?x=1", "a.svg", 7, null]) assert.equal(one({ images: [path] }).photo, undefined, String(path));
});

/* ---------------------------------------------------------------- which cities there are */

test("names of cities are cleaned, and one city has one id", () => {
  assert.deepEqual(["Lee'S Summit", "Mc Minnville", "KANSAS CITY", "St Petersburg", " Denver "].map(placeName), ["Lee's Summit", "McMinnville", "Kansas City", "St Petersburg", "Denver"]);
  for (const name of ["Other", "None", "N/A", "Unknown", "eDnver", "", "  ", "123"]) assert.equal(placeName(name), undefined, name);
  for (const [a, b] of [["St. Cloud", "Saint Cloud"], ["Mt Juliet", "Mount Juliet"], ["Winston-Salem", "Winston Salem"], ["Fort Collins", "Ft. Collins"]]) assert.equal(nameKey(a), nameKey(b));
  assert.deepEqual([sampleId("NC", "Charlotte"), sampleId("MO", "Lee's Summit"), sampleId("QC", "Montréal")], ["us-nc-charlotte", "us-mo-lees-summit", "ca-qc-montreal"]);
  assert.deepEqual(cityOfId("us-tn-mount-juliet"), { state: "TN", name: "Mount Juliet" });
  for (const id of ["stockholm", "us-xx-denver", "ca-nc-charlotte", "us-nc-", "us-nc-a--b", "US-NC-CHARLOTTE", "us-nc-../x", "", null, 7]) assert.equal(cityOfId(id), undefined, String(id));
});
test("the state of a city follows from the groups of states it turns up in", () => {
  const states = 22, digits = (...parts: [state: number, homes: number][]) => [0, 1, 2, 3, 4].map(k => parts.reduce((sum, [i, n]) => sum + ((i + 1) >> k & 1 ? n : 0), 0)), of = (...parts: [number, number][]) => statesOf(parts.reduce((sum, [, n]) => sum + n, 0), digits(...parts), states);
  for (let i = 0; i < states; i++) assert.deepEqual(of([i, 400]), [[[i, 400]]]);
  assert.deepEqual(of([5, 766], [7, 158]), [[[5, 766], [7, 158]]]);
  assert.ok(of([0, 115], [1, 105], [6, 49]).length === 0, "three states are asked for by name");
});
test("states have a name in every language, and the clock of the place", () => {
  assert.deepEqual([stateCode("nc"), stateCode("North Carolina"), stateCode("Washington"), stateCode("Québec"), stateCode("Atlantis")], ["NC", "NC", "WA", "QC", undefined]);
  for (const code of states) for (const lang of langs) assert.ok(stateName(code, lang) && !/[|/]/.test(stateName(code, lang)) && (!lang.startsWith("zh") || /[\u4e00-\u9fff]/.test(stateName(code, lang))), code + lang);
  assert.deepEqual(([["NC", 35.2, -80.8], ["TX", 30.3, -97.7], ["TX", 31.8, -106.4], ["TN", 36.2, -86.8], ["TN", 35.05, -85.3], ["KY", 38.2, -85.7], ["KY", 37, -86.4], ["FL", 28.5, -81.4], ["FL", 30.4, -87.2], ["CO", 39.7, -105], ["WA", 47.6, -122.3], ["PR", 18.4, -66.1], ["BC", 49.3, -123.1]] as const).map(([code, lat, lon]) => timeZoneOf(code, [lat, lon]).split("/")[1]),
    ["New_York", "Chicago", "Denver", "Chicago", "New_York", "New_York", "Chicago", "New_York", "Chicago", "Denver", "Los_Angeles", "Puerto_Rico", "Los_Angeles"]);
});
test("a city that nobody described gets its middle and its neighbourhoods from its homes", () => {
  const at = (n: number, neighborhood: string, lat = 39.7 + n / 1000) => listing(n, { address: { ...listing(n).address, neighborhood }, map: { latitude: lat, longitude: -105 } }), market = { id: "us-co-denver", name: "Denver", country: "US", places: [] };
  const all = homesFrom([...Array.from({ length: 9 }, (_, i) => at(i, i < 5 ? "Baker" : i < 8 ? "Cole" : "Once")), at(20, "Baker", 47)], market, {}, now), { homes, centre, places } = surroundings(all, "Denver");
  assert.deepEqual([all.length, homes.length, centre!.name, places.map(p => p.name)], [10, 9, "Central Denver", ["Baker", "Cole"]]); assert.ok(Math.abs(centre!.at[0] - 39.704) < .002);
  assert.deepEqual(surroundings([], "Denver"), { homes: [], centre: undefined, places: [] });
});

/* ---------------------------------------------------------------- asking, with a server that is made up as well */

const KEY = "test-only-not-a-key", before = { ...process.env }, really = globalThis.fetch;
let asked: { url: URL; at: number; init: any }[] = [];
const serve = (answer: (url: URL) => unknown, status = 200) => { globalThis.fetch = (async (input: unknown, init: unknown) => { const url = new URL(String(input)); asked.push({ url, at: Date.now(), init }); return new Response(JSON.stringify(answer(url)), { status }); }) as typeof fetch; };
const turnOn = () => { process.env.SAMPLE_MARKETS = "true"; process.env.REPLIERS_API_KEY = KEY; };
/** Three states with a few cities. Homes to rent are only in the first one. */
const there: Record<string, Record<string, number>> = { nc: { Charlotte: 900, Concord: 12, Boone: 4 }, co: { Denver: 300, Concord: 30 }, on: { Toronto: 50, Other: 80 } };
function canned(url: URL) {
  const chosen = url.searchParams.getAll("state").map(s => s.toLowerCase()), cities: Record<string, number> = {}, state: Record<string, number> = {}, only = url.searchParams.get("city");
  if (url.searchParams.get("listings") === "false") {
    for (const [code, list] of Object.entries(there)) if (!chosen.length || chosen.includes(code)) for (const [name, n] of Object.entries(list)) if (!only || only === name) { cities[name] = (cities[name] ?? 0) + n; state[code] = (state[code] ?? 0) + n; }
    return { aggregates: { address: { city: cities, state } } };
  }
  const page = Number(url.searchParams.get("pageNum")), sale = url.searchParams.get("type") === "sale";
  return only !== "Charlotte" ? { numPages: 1, listings: [] } : { numPages: sale ? 1 : 9, count: sale ? 100 : 850, listings: Array.from({ length: 100 }, (_, i) => listing((sale ? 5000 : 0) + page * 100 + i, { type: sale ? "Sale" : "Lease", listPrice: sale ? 400000 : 2000, map: { latitude: 35.22, longitude: -80.84 } })) };
}
beforeEach(() => { asked = []; forget(); }); afterEach(() => { process.env = { ...before }; globalThis.fetch = really; forget(); });
const list = (site = "same-origin") => listed(new Request("http://localhost/api/markets", { headers: { "sec-fetch-site": site } }));
const visit = (id: string, site = "same-origin") => GET(new Request(`http://localhost/api/markets/${id}`, { headers: { "sec-fetch-site": site } }), { params: Promise.resolve({ id }) });

test("without the switch, or without the key, there is no trace of them", async () => {
  serve(canned);
  for (const [on, key] of [[undefined, KEY], ["false", KEY], ["1", KEY], ["true", ""], ["true", undefined], [undefined, undefined]]) {
    for (const [name, value] of [["SAMPLE_MARKETS", on], ["REPLIERS_API_KEY", key]] as const) if (value === undefined) delete process.env[name]; else process.env[name] = value;
    assert.deepEqual([samplesOn(), isSampleId("us-nc-charlotte"), (await sampleList()).cities, await sampleData("us-nc-charlotte"), await sampleHome("sample.us-nc-charlotte.X100100")], [false, false, [], undefined, undefined]);
    assert.deepEqual([(await visit("us-nc-charlotte")).status, (await list()).status], [404, 404]);
  }
  assert.equal(asked.length, 0);
});
test("the list comes from the data, and is asked for once", async () => {
  turnOn(); serve(canned);
  const [first, second] = await Promise.all([list(), list()]), found = await first.json(); assert.deepEqual(await second.json(), found);
  assert.deepEqual(found.cities, [["NC", "Charlotte", 900], ["CO", "Denver", 300], ["ON", "Toronto", 50], ["CO", "Concord", 30], ["NC", "Concord", 12]]);
  assert.ok(asked.length <= 4, `${asked.length} questions`); assert.equal((await list("cross-site")).status, 403);
  assert.deepEqual(marketsOf(found).map(m => [m.id, m.currency, m.homes, m.sample!.state])[2], ["ca-on-toronto", "CAD", 50, "ON"]);
});
test("a city takes a few questions, a second apart, and says nothing about the key", async () => {
  turnOn(); serve(canned);
  const answer = await visit("us-nc-charlotte"), text = await answer.text(), data = JSON.parse(text) as { market: Market; homes: Home[] };
  assert.deepEqual([answer.status, answer.headers.get("cache-control"), data.homes.length, data.market.homes, kindsOf(data.homes).join(), data.market.measures.length, data.market.sample, text.includes(KEY)], [200, "no-store", 300, 300, "rent,buy", 0, { state: "NC", all: { rent: 850 } }, false], "and it says that not all homes to rent are here");
  assert.equal((await sampleHome("sample.us-nc-charlotte.X100100"))?.home.title, "200 Maple St W #1204"); assert.equal(asked.length, 3, "the rest comes from memory");
  for (const { url, init } of asked) { assert.ok(!url.href.includes(KEY)); assert.equal(url.origin, "https://api.repliers.io"); assert.equal(init.headers["REPLIERS-API-KEY"], KEY); assert.equal(init.cache, "no-store"); assert.equal(url.searchParams.get("displayPublic"), "Y"); }
  for (let i = 1; i < asked.length; i++) assert.ok(asked[i].at - asked[i - 1].at >= 1000, "faster than once a second");
  for (const [id, status] of [["atlantis", 404], ["__proto__", 404], ["stockholm", 404], ["us-xx-nowhere", 404]] as const) assert.equal((await visit(id)).status, status, id);
  assert.equal((await visit("us-nc-charlotte", "cross-site")).status, 403);
});
test("when Repliers does not answer, the page says so and the rest goes on", async () => {
  turnOn(); serve(() => ({ message: "no" }), 500);
  const said: string[] = [], log = console.error; console.error = (...words) => { said.push(words.join(" ")); };
  try { assert.deepEqual((await sampleList()).cities, []); assert.equal((await visit("us-nc-charlotte")).status, 503); } finally { console.error = log; }
  assert.ok(said.length === 1 && !said[0].includes(KEY));
});

/* ---------------------------------------------------------------- what the interface makes of them */

const city = (state: string, name: string, homes: number) => sampleMarket({ id: sampleId(state, name), state, name, homes }), stockholm = { id: "stockholm", country: "SE", name: "Stockholm", region: "Stockholm region", currency: "SEK", locale: "sv-SE", counts: "rooms", centre: { name: "T-Centralen", at: [59.33, 18.06] }, places: [], living: {}, measures: [] } as unknown as Market;
const many = [stockholm, city("NC", "Charlotte", 900), city("CO", "Denver", 800), city("TX", "Austin", 700), city("CO", "Aurora", 344), city("NC", "Concord", 392), city("CO", "Concord", 30), city("MO", "Independence", 213), city("MO", "Lee's Summit", 129), city("FL", "St Petersburg", 166), city("MO", "Kansas City", 766), city("CO", "Elizabeth", 35), city("TX", "Kyle", 237)];
const goes = (text: string, here = stockholm, homes?: Home[]) => read(text, { brief: startBrief(here), market: here, markets: many, homes }).changes.find(c => c.do === "market")?.market;
test("a sentence that names a sample city or its state goes there", () => {
  for (const [text, id] of [["two bedrooms in Austin under 2000", "us-tx-austin"], ["丹佛买房 50 万以内", "us-co-denver"], ["a flat in Concord, NC", "us-nc-concord"], ["a flat in Concord, Colorado", "us-co-concord"], ["in Concord", "us-nc-concord"], ["homes in Lee's Summit", "us-mo-lees-summit"], ["near St. Petersburg", "us-fl-st-petersburg"], ["Kansas City", "us-mo-kansas-city"], ["two bedrooms in Colorado", "us-co-denver"], ["科罗拉多两间卧室", "us-co-denver"], ["un piso en Denver", "us-co-denver"], ["à Austin, deux chambres", "us-tx-austin"]]) assert.equal(goes(text), id, text);
  assert.equal(goes("move to Stockholm", many[1]), "stockholm");
});
test("ordinary words, first names and streets do not", () => {
  for (const text of ["I value my independence", "my daughter Charlotte is six", "Elizabeth and I need two rooms", "Kyle works at home", "near the Austin Street station", "I come from Denver", "in concord with my landlord", "two of us and a dog"]) assert.equal(goes(text), undefined, text);
  const here = { ...many[1], places: [{ name: "Elizabeth", at: [35.2, -80.8], kind: "area" }] } as Market; assert.equal(goes("in Elizabeth", here), undefined, "a neighbourhood here comes first");
  const text = "somewhere quiet with two bedrooms close to the train ".repeat(12), hundreds = [stockholm, ...Array.from({ length: 600 }, (_, i) => city("NC", `Town${String.fromCharCode(97 + i % 26)}${i}`, i))], from = performance.now(); for (let i = 0; i < 20; i++) mentioned(text, hundreds, { market: stockholm }); assert.ok((performance.now() - from) / 20 < 25);
});
test("a home for sale shows its asking price first, and a budget of that size is held against it", () => {
  const market = city("NC", "Charlotte", 2), sale = homesFrom([listing(1, { type: "Sale", listPrice: 400000 }), listing(2, { type: "Sale", listPrice: 470000 })], { ...market }, {}, now), brief = apply(startBrief(market), [{ do: "tenure", tenure: "buy" }, { do: "budget", amount: 450000, said: "450k" }]), { ranked, picks } = decide(brief, sale, market, now, "en");
  assert.deepEqual(ranked.map(r => r.id), [sale[0].id]); assert.ok(ranked[0].cost.total > 2000 && ranked[0].cost.total < 4000);
  assert.match(picks[0].why, /\$50,000 under your budget/); assert.doesNotMatch(picks.map(p => p.why).join(), /a month (?:under|over)/);
  assert.deepEqual([priceLine(sale[0], ranked[0].cost.total, market, "en").main, priceLine({ ...sale[0], tenure: "rent" }, 2000, market, "en").main], ["$400,000", "$2,000"]);
});
test("a search starts with renting, unless there is hardly anything to rent", () => {
  const some = (rent: number, buy: number) => [...Array(rent).fill({ tenure: "rent" }), ...Array(buy).fill({ tenure: "buy" })] as Home[];
  assert.deepEqual([firstKind(some(9, 90)), firstKind(some(2, 60)), firstKind(some(2, 0)), firstKind(some(0, 60)), firstKind([]), firstKind(some(2, 60), "rent"), firstKind(some(9, 0), "buy")], ["rent", "buy", "rent", "buy", "rent", "rent", "rent"]);
});
test("every example is understood in a city without any place of its own", () => {
  const market = sampleMarket({ id: "us-co-boulder", state: "CO", name: "Boulder", homes: 60 }), homes = homesFrom(Array.from({ length: 60 }, (_, i) => listing(i, { listPrice: 1500 + i * 30, details: { ...listing(i).details, numBedrooms: i % 4 + 1 } })), market, {}, now);
  for (const lang of langs) {
    const offered = examples(messages[lang], lang, market, homes, 2400, false, now); assert.equal(offered.length, 3, `${lang}: ${offered}`); assert.ok(offered.includes(messages[lang].start.parking), lang);
    for (const text of offered) { const heard = read(text, { brief: startBrief(market), market, markets: [market], homes, lang }); assert.deepEqual(heard.leftover, [], text); if (text === messages[lang].start.parking) assert.deepEqual(heard.changes.map(c => c.do === "must" && c.must.key).sort(), ["feature", "rooms"], text); }
  }
});
test("the name says that it is a sample, and nothing on the start page promises quiet or sun", () => {
  const all = Array.from({ length: 80 }, (_, i) => listing(i, { type: i % 2 ? "Lease" : "Sale", listPrice: i % 2 ? 1500 + i * 30 : 200000 + i * 5000, map: { latitude: 35.2 + i / 2000, longitude: -80.84 }, details: { ...listing(i).details, numBedrooms: (i >> 1) % 3 + 1 } })), charlotte = sampleCities.find(c => c.id === "us-nc-charlotte")!, market = sampleMarket({ ...charlotte, state: "NC", name: "Charlotte", homes: 80 }), homes = homesFrom(all, market, charlotte, now);
  assert.ok(decide(startBrief(market), homes, market, now, "en").ranked.every(r => r.reasons.every(reason => !/stop/.test(reason.ask ?? ""))), "nobody looked for stops here");
  for (const lang of langs) for (const tenure of kindsOf(homes)) {
    for (const name of [cityName(market, lang), labelled(market, lang)]) assert.match(name, /[（(].+[)）]$/);
    const prices = homes.filter(h => h.tenure === tenure).map(h => h.price!).sort((a, b) => a - b), offered = examples(messages[lang], lang, market, homes, prices[prices.length >> 1], false, now, tenure); assert.ok(offered.length >= 2, `${lang}: ${offered}`);
    for (const text of offered) {
      const brief = { ...startBrief(market), tenure }, heard = read(text, { brief, market, markets: [market], homes, lang });
      assert.deepEqual(heard.leftover, [], text); assert.ok(!heard.changes.some(c => c.do === "aim" && ["quiet", "light", "view"].includes(c.aim.id)), text);
      assert.ok(decide(apply(brief, heard.changes), homes, market, now, lang).ranked.length >= FOUND, text);
    }
  }
});
test("the cities we described have places with a name of their own, in or near the city", () => {
  for (const { id, places, centre, box: [south, west, north, east] } of sampleCities) {
    assert.ok(cityOfId(id), id); const names = places.flatMap(p => [p.name, ...p.also ?? []]).map(n => n.toLowerCase()); assert.equal(new Set(names).size, names.length, id); assert.ok(places.some(p => p.kind === "campus"), id);
    for (const { name, at: [lat, lon] } of [...places, centre]) assert.ok(lat > south - .1 && lat < north + .1 && lon > west - .1 && lon < east + .12, `${id}: ${name}`);
  }
});
