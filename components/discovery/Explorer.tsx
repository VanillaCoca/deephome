"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import type { Example } from "@/src/catalog/examples";
import { interpret } from "@/src/catalog/interpret";
import type { NearMiss } from "@/src/catalog/relax";
import type { FoundHome, HomeSearch } from "@/src/catalog/search";
import { useFavorites } from "@/lib/useFavorites";
import { Camila } from "./Camila";
import { Composer } from "./Composer";
import { FilterDialog } from "./FilterDialog";
import { Marked } from "./Marked";
import { PropertyRow } from "./PropertyCard";
import { checkedLabel, featureLabel, number, plural } from "./presentation";

type Values = Record<string, string>;
const address = (params: URLSearchParams) => params.size ? `/?${params}` : "/";
const CITIES_SHOWN = 5;

export function Explorer({ search, searching, data, misses, examples }: { search: string; searching: boolean; data: HomeSearch; misses: NearMiss[]; examples: Example[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const paged = useRef(false);
  const firstSearch = useRef(search);
  const { favorites, ready, toggle, error } = useFavorites();

  const params = new URLSearchParams(search);
  const current = (key: string) => params.get(key) ?? "";
  const sentence = current("q") || current("intent");
  const cities = data.coverage.map(row => row.city);
  const { asked, available, waitlist, directory, offers } = data;
  const listed = data[asked];
  const allAvailable = data.coverage.reduce((sum, row) => sum + row.available, 0);

  useEffect(() => {
    if (!paged.current) return;
    paged.current = false;
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [search]);

  /** The address of this search with a few parameters changed. A changed search starts at its first page. */
  function link(values: Values) {
    const next = new URLSearchParams(search);
    if (!("offset" in values)) next.delete("offset");
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    return address(next);
  }
  const go = (href: string, scroll = false) => start(() => router.push(href, { scroll }));

  function ask(next: string) {
    // The newest words win: a filter gives way where the sentence now says something about the same thing.
    const said = interpret(new URLSearchParams({ q: next }), cities);
    const values: Values = { q: next, intent: "" };
    if (said.city) values.city = "";
    if (said.status) values.status = "";
    if (said.beds != null) values.minBeds = "";
    if (said.maxPrice != null) values.maxPrice = "";
    if (said.minPrice != null) values.minPrice = "";
    go(link(values), true);
  }

  const rows = (homes: FoundHome[], withOffer = true) => <ul key={search} className={`dh-rows ${search === firstSearch.current ? "" : "dh-arriving"}`}>
    {homes.map(home => <PropertyRow key={home.id} home={home} saved={favorites.has(home.id)} pending={!ready} toggle={() => void toggle(home.id)}
      from={address(params)} withCity={!data.city || data.mixed} withOffer={withOffer} named={data.mixed}/>)}
  </ul>;

  const composer = <Composer sentence={sentence} spans={data.spans} cities={cities} pending={pending} onSubmit={ask}/>;
  const openFilters = () => dialog.current?.showModal();
  const tools = <div className="dh-tools">
    {listed.total > 1 && asked !== "directory" && (searching || current("sort")) && <label className="dh-sort"><span className="sr-only">Sort by</span>
      <select value={current("sort") || "relevance"} onChange={event => go(link({ sort: event.target.value === "relevance" ? "" : event.target.value }))}>
        <option value="relevance">Best match</option>
        <option value="price-asc">Lowest price</option>
        <option value="price-desc">Highest price</option>
      </select><ChevronDown size={16} aria-hidden="true"/></label>}
    <button type="button" className="dh-button" onClick={openFilters}><SlidersHorizontal size={18} aria-hidden="true"/><span>Filters</span></button>
  </div>;
  const pages = listed.total > listed.limit && <nav className="dh-pages" aria-label="Pages">
    <Turn href={listed.offset > 0 && link({ offset: String(Math.max(0, listed.offset - listed.limit) || "") })} label="Previous page" onTurn={() => { paged.current = true; }}><ChevronLeft size={20} aria-hidden="true"/></Turn>
    <span>Page {number(Math.floor(listed.offset / listed.limit) + 1)} of {number(Math.ceil(listed.total / listed.limit))}</span>
    <Turn href={listed.offset + listed.limit < listed.total && link({ offset: String(listed.offset + listed.limit) })} label="Next page" onTurn={() => { paged.current = true; }}><ChevronRight size={20} aria-hidden="true"/></Turn>
  </nav>;
  const failure = error && <p className="dh-error" role="alert">{error}</p>;
  const filters = <FilterDialog dialog={dialog} params={params} coverage={data.coverage} apply={values => go(link(values))}/>;

  if (!searching) {
    const openCities = data.coverage.filter(row => row.available).sort((a, b) => b.available - a.available || a.city.localeCompare(b.city));
    return <main id="main">
      <section className="dh-mint dh-welcome"><div className="dh-shell">
        <h1>Describe the home you want</h1>
        {composer}
        {examples.length > 0 && <ul className="dh-examples" aria-label="Examples with homes available today">{examples.map(example => <li key={example.sentence}>
          <Link href={address(new URLSearchParams({ q: example.sentence }))} lang={example.lang}><Marked text={example.sentence} spans={example.spans}/></Link>
          <span>{plural(example.count, "home", "homes")}</span>
        </li>)}</ul>}
        <Camila/>
      </div></section>
      <section className="dh-shell" aria-labelledby="available" aria-busy={pending}>
        <header className="dh-section-head"><div>
          <h2 id="available" ref={heading} tabIndex={-1}>Available now</h2>
          <p role="status">{available.total ? `${plural(available.total, "home", "homes")}, ${checkedLabel(data.checked)}` : "No publisher lists an available home today."}</p>
        </div>{available.total > 0 && tools}</header>
        {available.total > 0 && <nav className="dh-places" aria-label="Browse available homes">
          {(["for-rent", "for-sale"] as const).map(status => offers[status] > 0 && <Link key={status} href={link({ status })}>{status === "for-rent" ? "For rent" : "For sale"} <span>{number(offers[status])}</span></Link>)}
          {openCities.slice(0, CITIES_SHOWN).map(({ city, available }) => <Link key={city} href={link({ city })}>{city} <span>{number(available)}</span></Link>)}
          {openCities.length > CITIES_SHOWN && <button type="button" onClick={openFilters}>{openCities.length - CITIES_SHOWN} more cities</button>}
        </nav>}
        {failure}
        {rows(available.results)}
        {pages}
      </section>
      {(waitlist.total > 0 || directory.total > 0) && <section className="dh-shell dh-more" aria-label="Not available now">
        {waitlist.total > 0 && <p>{plural(waitlist.total, "more home has a waiting list", "more homes have a waiting list")} instead of a vacancy. <Link href={link({ status: "waitlist" })}>See the waiting lists</Link></p>}
        {directory.total > 0 && <p>Public directories list {number(directory.total)} more buildings and do not say which have a vacancy. <Link href={link({ status: "housing-directory" })}>Browse the directory</Link></p>}
      </section>}
      {filters}
    </main>;
  }

  const where = data.near ? ` within 1 km of ${data.near}` : data.city ? ` in ${data.city}` : "";
  const offer = data.status === "for-rent" || !offers["for-sale"] ? " for rent" : data.status === "for-sale" || !offers["for-rent"] ? " for sale" : "";
  const vacant = offers["for-rent"] + offers["for-sale"];
  const found = asked === "directory" ? `${plural(directory.total, "building", "buildings")} in public directories`
    : asked === "waitlist" ? plural(waitlist.total, "waiting list", "waiting lists") : plural(available.total, "home", "homes") + offer;
  const none = asked === "directory" ? "No building in the directory matches this" : asked === "waitlist" ? "No waiting list matches this"
    : data.city && data.conditions === 1 ? `No homes available in ${data.city} today` : "No available home matches all of this";
  const chosen: [key: string, label: string][] = [["city", current("city")], ["feature", current("feature") && featureLabel(current("feature"))],
    ["minBeds", current("minBeds") && `${current("minBeds")}+ bedrooms`], ["minPrice", current("minPrice") && `From $${number(Number(current("minPrice")))}`], ["maxPrice", current("maxPrice") && `Up to $${number(Number(current("maxPrice")))}`]];
  const active = chosen.filter(([, label]) => label);
  const canSplit = ["for-rent", "for-sale"].includes(current("status")) || (!data.status && offers["for-rent"] > 0 && offers["for-sale"] > 0);
  const back = vacant > 0 && current("status") && <> <Link href={link({ status: "" })}>See {plural(vacant, "available home", "available homes")} for this search</Link></>;

  return <main className="dh-shell dh-searched" id="main">
    {composer}
    <section aria-label="Results" aria-busy={pending}>
      <header className="dh-results-head">
        <div role="status">{listed.total > 0
          ? <h1 ref={heading} tabIndex={-1}><strong>{found}{where}</strong>, {checkedLabel(data.checked)}</h1>
          : <h1 className="dh-none" ref={heading} tabIndex={-1}>{none}</h1>}</div>
        {tools}
      </header>
      {(active.length > 0 || canSplit) && <div className="dh-chosen">
        {canSplit && <nav className="dh-places" aria-label="Rent or buy">
          {([["", "All", vacant], ["for-rent", "For rent", offers["for-rent"]], ["for-sale", "For sale", offers["for-sale"]]] as const).map(([status, label, count]) =>
            <Link key={label} href={link({ status })} scroll={false} aria-current={current("status") === status ? "true" : undefined}>{label} <span>{number(count)}</span></Link>)}
        </nav>}
        {active.map(([key, label]) => <Link key={key} className="dh-chip" href={link({ [key]: "" })} scroll={false} aria-label={`Remove filter: ${label}`}>{label}<X size={16} aria-hidden="true"/></Link>)}
      </div>}
      {failure}
      {asked === "directory" && directory.total > 0 && <p className="dh-explain">A directory lists buildings, not vacancies. Ask the provider about openings, rent and who can apply.{back}</p>}
      {asked === "waitlist" && waitlist.total > 0 && <p className="dh-explain">A place on a waiting list is not a vacancy. Ask the publisher how long the wait is and who can apply.{back}</p>}
      {listed.total > 0 ? <>{rows(listed.results, asked === "waitlist" || !offer)}{pages}</>
        : <NearMisses misses={misses} allAvailable={allAvailable} below={asked !== "waitlist" && waitlist.total > 0 ? "waitlist" : asked !== "directory" && directory.total > 0 ? "directory" : null}/>}
    </section>
    {asked !== "waitlist" && waitlist.total > 0 && (asked === "available" || !directory.total) && <section className="dh-also" aria-labelledby="waitlists">
      <h2 id="waitlists">Waiting lists</h2>
      <p className="dh-explain">{plural(waitlist.total, "home that matches has", "homes that match have")} a waiting list instead of a vacancy.</p>
      {rows(waitlist.results)}
      {/* Without the rent or sale condition there can be more of them, so no number is promised. */}
      {waitlist.total > waitlist.results.length && <Link className="dh-button" href={link({ status: "waitlist" })}>Show all {data.status ? "" : `${number(waitlist.total)} `}waiting lists</Link>}
    </section>}
    {asked === "available" && directory.total > 0 && <section className="dh-also" aria-labelledby="directory">
      <h2 id="directory">Buildings in public directories</h2>
      <p className="dh-explain">{plural(directory.total, "building matches", "buildings match")}. A directory lists buildings, not vacancies, so ask the provider about openings.</p>
      {rows(directory.results)}
      {directory.total > directory.results.length && <Link className="dh-button" href={link({ status: "housing-directory" })}>Show all {number(directory.total)} buildings</Link>}
    </section>}
    {filters}
  </main>;
}

function Turn({ href, label, onTurn, children }: { href: string | false; label: string; onTurn: () => void; children: ReactNode }) {
  return href ? <Link className="dh-round" href={href} scroll={false} aria-label={label} onNavigate={onTurn}>{children}</Link>
    : <span className="dh-round" aria-hidden="true">{children}</span>;
}

function NearMisses({ misses, allAvailable, below }: { misses: NearMiss[]; allAvailable: number; below: "waitlist" | "directory" | null }) {
  const next = misses.length ? "Change one thing and these come back."
    : below === "waitlist" ? "The waiting lists below match. They are not vacancies."
    : below === "directory" ? "The directory below has buildings that match. It does not say whether any home in them is vacant."
    : "No single change brings one back. Try fewer conditions.";
  return <div className="dh-near">
    <p>{next}</p>
    {misses.length > 0 && <ul>{misses.map(({ label, count, search }) => <li key={label}><Link href={search ? `/?${search}` : "/"}>{label} <span>{plural(count, "home", "homes")}</span></Link></li>)}</ul>}
    {allAvailable > 0 && <Link className="dh-link" href="/">See all {plural(allAvailable, "available home", "available homes")}</Link>}
  </div>;
}
