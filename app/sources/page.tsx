import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Plan } from "@/components/plan/Plan";
import { day, plural } from "@/components/search/words";
import { homesOf, markets, plansOf } from "@/components/pages/homes";
import { Page, Title } from "@/components/pages/Page";
import { placeName } from "@/components/pages/facts";
import { money } from "@/src/engine";
import type { Market } from "@/src/engine/types";
import { sunAt } from "@/src/sun";

export const metadata: Metadata = { title: "Where the homes come from, and how we calculate", description: "The publisher behind every home, and how DeepHome works out sun, noise, travel time, cost and fit." };

const parts = [["homes", "Homes"], ["sun", "Sun"], ["noise", "Noise"], ["travel", "Travel time"], ["cost", "Cost"], ["fit", "Fit"], ["licences", "Licences"]] as const;
const link = "rounded-sm text-text-primary underline decoration-border-button-active underline-offset-3 outline-none transition-colors duration-150 hover:decoration-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2";
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a className={link} href={href} target="_blank" rel="noreferrer">{children}</a>;

function Part({ id, children }: { id: typeof parts[number][0]; children: ReactNode }) {
  return <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t border-separator-border py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
    <h2 id={id} className="scroll-mt-24 text-title-2-medium text-text-primary">{parts.find(part => part[0] === id)![1]}</h2>
    <div className="grid gap-4 text-headline-regular text-pretty text-text-secondary [&>p]:max-w-[64ch]">{children}</div>
  </section>;
}
/** The weak points of a number, in the same place for each of them. */
const Weak = ({ children }: { children: ReactNode }) => <div className="mt-2 max-w-[68ch]"><h3 className="text-body-medium text-text-primary">Where it falls short</h3><ul className="mt-2 grid list-disc gap-1.5 ps-4 text-body-regular marker:text-foreground-icon-tertiary">{children}</ul></div>;

/** Whose timetables the travel times come from, by market. */
const timetables: [ids: string, text: ReactNode][] = [
  ["stockholm uppsala gothenburg", <>Timetables in Sweden: Samtrafiken i Sverige, GTFS Regional, <Out href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</Out>, through the <Out href="https://mobilitydatabase.org/">Mobility Database</Out>.</>],
  ["helsinki", <>Timetables in Helsinki: © Helsinki Region Transport HSL 2026, <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out>. We turned them into travel times.</>],
  ["newyork", <>Timetables in New York: data from the <Out href="https://www.mta.info/developers">Metropolitan Transportation Authority</Out>. The MTA does not license or check these travel times.</>],
  ["edmonton", <>Timetables in Edmonton: City of Edmonton, under its <Out href="https://data.edmonton.ca/stories/s/City-of-Edmonton-Open-Data-Terms-of-Use/msh8-if28/">open data terms</Out>.</>],
];
/** One real street from today's homes, for the drawing of the seasons. */
async function street() {
  for (const market of markets) {
    const [{ homes }, plans] = await Promise.all([homesOf(market.id), plansOf(market.id)]);
    const home = homes.find(h => h.plan && !h.access.only.length && (plans[h.plan]?.buildings.length ?? 0) > 24); if (home) return { home, plan: plans[home.plan!] };
  }
}
const seasons = [["21 December", 11, 21], ["21 March", 2, 21], ["21 June", 5, 21]] as const;
const checked = (market: Market) => `${day(market.checkedAt, market)}, ${new Date(market.checkedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: market.timeZone })}`;
const terms = (text: string) => /^https?:\/\//.test(text) ? <Out href={text}>Terms of use</Out> : text;

export default async function SourcesPage() {
  const example = await street(), living = markets.filter(m => m.living.transitPass || m.living.electricityPerM2 || m.living.mortgageRate);
  return <Page>
    <Title className="max-w-[20ch]">Where the homes come from, and how we calculate</Title>
    <p className="mt-4 max-w-[60ch] text-headline-regular text-pretty text-text-secondary">Every home comes from the organisation that gives it out, and links back to it. The rest is our own calculation from open maps. Here is how, and where it falls short.</p>
    <nav aria-label="On this page" className="-mx-3 mt-6 mb-10 flex flex-wrap">{parts.map(([id, name]) => <a key={id} href={"#" + id} className="rounded-full px-3 py-1.5 text-body-medium text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{name}</a>)}</nav>

    <Part id="homes">
      <p>We ask each publisher for its open homes and keep only the facts: address, price, size, floor and who can apply. We take no photos and no texts. A home leaves DeepHome when its publisher takes it down or its last day to apply has passed.</p>
      <ul>{markets.map(market => <li key={market.id} className="grid gap-x-6 gap-y-0.5 border-t border-separator-border py-4 text-body-regular sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
        <h3 className="text-body-medium text-text-primary">{placeName(market)}</h3><p><Out href={market.source.url}>{market.source.name}</Out></p>
        <p className="tabular-nums sm:text-end">{plural(market.homes, "home")}<span className="sm:block">{" "}<span className="sm:hidden">checked </span><span className="hidden sm:inline">Checked </span><time dateTime={market.checkedAt}>{checked(market)}</time></span></p>
      </li>)}</ul>
      <p>Homes for students, seniors or people under an income limit stay hidden until you say you belong to the group. In Helsinki and New York every home has an income limit, so there you can enter your household and see only the ones you can apply for. That number stays in your browser and never changes the order. No publisher pays to be listed or to be ranked higher.</p>
    </Part>

    <Part id="sun">
      <p>We take the buildings around a home and their heights from open maps, then place the sun where it really stands on that day. Every ten minutes we look from the windows on each side of the building, at the home’s own floor, and check whether another building is in the way. The hours that are left are the sun you get.</p>
      {example && <figure className="my-2"><div className="grid grid-cols-3 gap-2 sm:gap-4">{seasons.map(([name, month, date]) => <div key={name}><div className="aspect-square overflow-hidden rounded-2xl border border-border-button-default sm:rounded-3xl"><Plan plan={example.plan} sun={sunAt(example.plan.at, new Date(Date.UTC(2026, month, date, 10) - example.plan.at[1] * 240_000))} label={`Shadows around ${example.home.title} on ${name}`}/></div><p className="mt-2 text-caption-1-regular text-text-secondary">{name}</p></div>)}</div>
        <figcaption className="mt-1 text-caption-1-regular text-text-secondary">{example.home.title}, {example.home.city}, at ten in the morning by the sun. The marked building is the home’s own.</figcaption></figure>}
      <Weak>
        <li>Publishers rarely say which side a home faces. We give every side, and you ask which one is yours.</li>
        <li>The hours are for a clear day. Clouds, trees, hills and the balcony above are not counted.</li>
        <li>Some building heights are not on any map. We assume the usual height nearby and say so.</li>
        <li>When the floor is not stated, we use one in the middle of the building.</li>
      </Weak>
    </Part>

    <Part id="noise">
      <p>This is an estimate, not a measurement. Each kind of road and railway has a usual loudness. We lower it with the distance to the building, with the height of the floor, and when another building stands in between. The result runs from calm to loud.</p>
      <Weak>
        <li>It uses the kind of road, not the traffic that really passes.</li>
        <li>It looks at the side nearest the road. A room towards the courtyard can be much quieter.</li>
        <li>Neighbours, bars, aircraft, building sites and the quality of the windows are not in it.</li>
      </Weak>
    </Part>

    <Part id="travel">
      <p>Minutes are from door to door by public transport: the walk to the stop, the wait, the ride and the walk at the end. We read the published timetables, ask to arrive between eight and nine on an ordinary Tuesday morning, and give the middle answer. A bus that comes twice an hour therefore costs you its waiting time.</p>
      <p>Where we have no timetable for a trip, the time is estimated from the distance. Distances to groceries, parks and schools are the straight line plus a quarter, because streets are not straight.</p>
      <Weak>
        <li>Delays, crowded trains and closed stations are not in a timetable.</li>
        <li>Evenings and weekends have fewer departures, so those trips take longer.</li>
        <li>Steep hills, and streets that make you walk round, take more time than we count.</li>
        <li>A shop or a stop may have opened or closed since the map was last updated.</li>
      </Weak>
    </Part>

    <Part id="cost">
      <p>The monthly cost is the rent and fees the publisher states, plus what the rent leaves out: electricity for a home of that size, and a transit pass unless you can walk. Everything we add is marked as an estimate.</p>
      {living.length > 0 && <ul className="text-body-regular">{living.map(market => <li key={market.id} className="border-t border-separator-border py-3"><h3 className="text-body-medium text-text-primary">{placeName(market)}</h3>
        {market.living.transitPass && <p>Transit pass {money(market.living.transitPass.amount, market)} a month, from {market.living.transitPass.source}.</p>}
        {market.living.electricityPerM2 && <p>Electricity {market.living.electricityPerM2.amount.toLocaleString("en", { style: "currency", currency: market.currency, maximumFractionDigits: 2 })} a month for each square metre, from {market.living.electricityPerM2.source}.</p>}
        {market.living.mortgageRate && <p>Homes for sale are compared at {(market.living.mortgageRate * 100).toFixed(1)}% interest on the full price.</p>}</li>)}</ul>}
      <p>What a balcony or ten more square metres costs comes from comparing today’s rents in the same place, everything else being equal. We show a price only when there are enough homes and the answer is clearly above zero, and always with its range.</p>
      <Weak>
        <li>Your own habits, your contract and your insurance are not in it.</li>
        <li>A home can be dearer for a reason no publisher states, such as its condition or its view.</li>
      </Weak>
    </Part>

    <Part id="fit">
      <p>Fit says how well a home serves what you asked for, from 0 to 100. Each wish gets a score from the facts above, and the wishes you care about more count for more. A home that fails at something you asked for loses extra, so it cannot make up for it elsewhere. Space and a short trip count a little for everyone. You can always see the parts, change them or remove them.</p>
      <p>The best fit is the highest one inside your budget. The best value is the point after which a little more fit starts to cost a lot more money.</p>
      <Weak>
        <li>A fact nobody states counts as average, neither for the home nor against it. It becomes a question to ask at the viewing.</li>
        <li>No number says how a home feels when you stand in it. Go and see it.</li>
      </Weak>
      <p>DeepHome never uses crime, ethnicity, income or similar facts about the neighbours, even when asked. They say little about a home and do harm to people.</p>
    </Part>

    <Part id="licences">
      <ul className="grid max-w-[68ch] gap-3 text-body-regular">
        <li>Buildings, streets and water: © <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</Out>, under the <Out href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database Licence</Out>.</li>
        <li>Buildings and places: <Out href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation</Out> and the sources it names, places mostly under the <Out href="https://cdla.dev/permissive-2-0/">CDLA Permissive 2.0</Out>.</li>
        {timetables.filter(([ids]) => markets.some(market => ids.includes(market.id))).map(([ids, text]) => <li key={ids}>{text}</li>)}
        {markets.map(market => <li key={market.id}>{placeName(market)}: homes from <Out href={market.source.url}>{market.source.name}</Out>.{market.source.terms && <> {terms(market.source.terms)}</>}</li>)}
        <li>Homes saved from our earlier Canadian list contain information licensed under the Open Government Licence of <Out href="https://open.toronto.ca/open-data-licence/">Toronto</Out>, <Out href="https://opendata.vancouver.ca/pages/licence/">Vancouver</Out> and <Out href="https://data.winnipeg.ca/open-data-licence">Winnipeg</Out>.</li>
      </ul>
      <p>The publishers do not endorse DeepHome. If a fact is wrong, tell us at <a className={link} href="mailto:info@deephome.ca">info@deephome.ca</a>.</p>
    </Part>
  </Page>;
}
