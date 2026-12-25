import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Plan } from "@/components/plan/Plan";
import { homesOf, markets, plansOf } from "@/components/pages/homes";
import { Page } from "@/components/pages/Page";
import { Title } from "@/components/pages/parts";
import { checkedLabel, openIn, placeName } from "@/components/pages/facts";
import { pageLang } from "@/lib/language";
import { money } from "@/src/engine";
import { numbers } from "@/src/i18n";
import { messages } from "@/src/messages";
import { rich } from "@/src/messages/rich";
import { sources } from "@/src/messages/sources";
import { sunAt } from "@/src/sun";
import { SOURCE } from "@/src/web/sampleMarket";
import { sampleMarkets } from "@/src/web/samples";

export async function generateMetadata(): Promise<Metadata> { const { title, description } = sources[await pageLang()]; return { title, description }; }

const ids = ["homes", "sun", "noise", "travel", "cost", "fit", "licences"] as const;
const link = "rounded-sm text-text-primary underline decoration-border-button-active underline-offset-3 outline-none transition-colors duration-150 hover:decoration-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2";
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a className={link} href={href} target="_blank" rel="noreferrer">{children}</a>;
/** A sentence with its links, in the order `<a>`, `<b>`, `<c>`. */
const linked = (text: string, ...hrefs: string[]) => rich(text, Object.fromEntries(hrefs.map((href, i) => ["abc"[i], (inside: string) => <Out href={href}>{inside}</Out>])));

function Part({ id, name, children }: { id: typeof ids[number]; name: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t border-separator-border py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
    <h2 id={id} className="scroll-mt-24 text-title-2-medium text-text-primary">{name}</h2>
    <div className="grid gap-4 text-headline-regular text-pretty text-text-secondary [&>p]:max-w-[64ch]">{children}</div>
  </section>;
}
/** The weak points of a number, in the same place for each of them. */
const Weak = ({ title, points }: { title: string; points: string[] }) => <div className="mt-2 max-w-[68ch]"><h3 className="text-body-medium text-text-primary">{title}</h3><ul className="mt-2 grid list-disc gap-1.5 ps-4 text-body-regular marker:text-foreground-icon-tertiary">{points.map(point => <li key={point}>{point}</li>)}</ul></div>;

/** "Name of the source: https://…" becomes the name with its link, wherever the sentence puts it. */
function cited(source: string, sentence: (name: string) => string) { const [name, href] = source.split(/: (?=https?:)/); return href ? linked(sentence(`<a>${name}</a>`), href) : sentence(source); }

/** Whose timetables the travel times come from, by market. */
const timetables = [
  ["stockholm uppsala gothenburg", "sweden", "https://creativecommons.org/publicdomain/zero/1.0/", "https://mobilitydatabase.org/"],
  ["helsinki", "helsinki", "https://creativecommons.org/licenses/by/4.0/"],
  ["newyork", "newyork", "https://www.mta.info/developers"],
  ["edmonton", "edmonton", "https://data.edmonton.ca/stories/s/City-of-Edmonton-Open-Data-Terms-of-Use/msh8-if28/"],
] as const;
/** One real street from today's homes, for the drawing of the seasons. */
async function street() {
  for (const market of markets) {
    const [{ homes }, plans] = await Promise.all([homesOf(market.id), plansOf(market.id)]);
    const home = homes.find(h => h.plan && !h.access.only.length && (plans[h.plan]?.buildings.length ?? 0) > 24); if (home) return { home, plan: plans[home.plan!] };
  }
}
const seasons = [[11, 21], [2, 21], [5, 21]] as const;

export default async function SourcesPage() {
  const lang = await pageLang(), t = sources[lang], [example, samples] = await Promise.all([street(), sampleMarkets()]), living = markets.filter(m => m.living.transitPass || m.living.electricityPerM2 || m.living.mortgageRate);
  return <Page>
    <Title className="max-w-[20ch]">{t.title}</Title>
    <p className="mt-4 max-w-[60ch] text-headline-regular text-pretty text-text-secondary">{t.lead}</p>
    <nav aria-label={t.nav} className="-mx-3 mt-6 mb-10 flex flex-wrap">{ids.map(id => <a key={id} href={"#" + id} className="rounded-full px-3 py-1.5 text-body-medium text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{t.parts[id]}</a>)}</nav>

    <Part id="homes" name={t.parts.homes}>
      <p>{t.homes.how}</p>
      <ul>{markets.map(market => <li key={market.id} className="grid gap-x-6 gap-y-0.5 border-t border-separator-border py-4 text-body-regular sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
        <h3 className="text-body-medium text-text-primary">{placeName(market, lang)}</h3><p><Out href={market.source.url}>{market.source.name}</Out></p>
        <p className="tabular-nums sm:text-end"><time dateTime={market.checkedAt}>{t.homes.checked(openIn(market), checkedLabel(market, lang))}</time></p>
      </li>)}</ul>
      {samples.length > 0 && <p>{linked(`<a>${SOURCE}</a>`, samples[0].source.url)}: {messages[lang].sample.total(samples.length, samples.reduce((sum, market) => sum + market.homes, 0))} {messages[lang].sample.note}</p>}
      <p>{t.homes.groups}</p>
    </Part>

    <Part id="sun" name={t.parts.sun}>
      <p>{t.sun.how}</p>
      {example && <figure className="my-2"><div className="grid grid-cols-3 gap-2 sm:gap-4">{seasons.map(([month, date], i) => <div key={month}><div className="aspect-square overflow-hidden rounded-2xl border border-border-button-default sm:rounded-3xl"><Plan plan={example.plan} sun={sunAt(example.plan.at, new Date(Date.UTC(2026, month, date, 10) - example.plan.at[1] * 240_000))} label={t.sun.shadows(example.home.title, t.sun.days[i])}/></div><p className="mt-2 text-caption-1-regular text-text-secondary">{t.sun.days[i]}</p></div>)}</div>
        <figcaption className="mt-1 text-caption-1-regular text-text-secondary">{t.sun.example(`${example.home.title}, ${example.home.city}`)}</figcaption></figure>}
      <Weak title={t.weak} points={t.sun.weak}/>
    </Part>

    <Part id="noise" name={t.parts.noise}><p>{t.noise.how}</p><Weak title={t.weak} points={t.noise.weak}/></Part>
    <Part id="travel" name={t.parts.travel}><p>{t.travel.how}</p><p>{t.travel.without}</p><Weak title={t.weak} points={t.travel.weak}/></Part>

    <Part id="cost" name={t.parts.cost}>
      <p>{t.cost.how}</p>
      {living.length > 0 && <ul className="text-body-regular">{living.map(market => { const { transitPass, electricityPerM2, mortgageRate } = market.living; return <li key={market.id} className="border-t border-separator-border py-3"><h3 className="text-body-medium text-text-primary">{placeName(market, lang)}</h3>
        {transitPass && <p>{cited(transitPass.source, name => t.cost.pass(money(transitPass.amount, market), name))}</p>}
        {electricityPerM2 && <p>{cited(electricityPerM2.source, name => t.cost.power(electricityPerM2.amount.toLocaleString(market.locale, { style: "currency", currency: market.currency, maximumFractionDigits: 2 }), name))}</p>}
        {mortgageRate && <p>{t.cost.loan(mortgageRate.toLocaleString(numbers[lang], { style: "percent", minimumFractionDigits: 1 }))}</p>}</li>; })}</ul>}
      <p>{t.cost.things}</p><Weak title={t.weak} points={t.cost.weak}/>
    </Part>

    <Part id="fit" name={t.parts.fit}><p>{t.fit.how}</p><p>{t.fit.picks}</p><Weak title={t.weak} points={t.fit.weak}/><p>{t.fit.never}</p></Part>

    <Part id="licences" name={t.parts.licences}>
      <ul className="grid max-w-[68ch] gap-3 text-body-regular">
        <li>{linked(t.licences.map, "https://www.openstreetmap.org/copyright", "https://opendatacommons.org/licenses/odbl/1-0/")}</li>
        <li>{linked(t.licences.places, "https://docs.overturemaps.org/attribution/", "https://cdla.dev/permissive-2-0/")}</li>
        {timetables.filter(([places]) => markets.some(market => places.split(" ").includes(market.id))).map(([places, id, ...hrefs]) => <li key={places}>{linked(t.licences[id], ...hrefs)}</li>)}
        {markets.map(market => { const { terms } = market.source; return <li key={market.id}>{linked(t.licences.homes(placeName(market, lang), market.source.name), market.source.url)}{terms && <> {/^https?:\/\//.test(terms) ? <Out href={terms}>{t.licences.terms}</Out> : terms}</>}</li>; })}
        <li>{linked(t.licences.earlier, "https://open.toronto.ca/open-data-licence/", "https://opendata.vancouver.ca/pages/licence/", "https://data.winnipeg.ca/open-data-licence")}</li>
      </ul>
      <p>{rich(t.licences.end, { a: inside => <a className={link} href="mailto:info@deephome.ca">{inside}</a> })}</p>
    </Part>
  </Page>;
}
