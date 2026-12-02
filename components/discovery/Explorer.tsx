"use client";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronLeft, ChevronRight, House, KeyRound, MapPin, Search, SlidersHorizontal, Tag, X } from "lucide-react";
import type { PropertyRecord } from "@/src/catalog/types";
import { useFavorites } from "@/lib/useFavorites";
import { PropertyCard } from "./PropertyCard";

type Results = {
  results: (PropertyRecord & { matchReasons: string[] })[]; total: number; offset: number; limit: number;
  cities: string[]; interpreted: string[]; coverage: { city: string; province: string; count: number }[];
  statusCounts: Record<PropertyRecord["status"], number>;
};
const categories = [
  { name: "All properties", status: "", icon: House },
  { name: "For rent", status: "for-rent", icon: KeyRound },
  { name: "For sale", status: "for-sale", icon: Tag },
  { name: "Housing directory", status: "housing-directory", icon: BookOpen },
] as const;
const ideas = ["Near transit in Toronto", "Two bedrooms under $1,600 in Edmonton", "Accessible homes in Vancouver"];
const cityImages = ["Toronto", "Vancouver", "Edmonton", "Winnipeg", "Saskatoon"];
const number = (n: number) => n.toLocaleString("en-CA");
const filterKeys = ["city", "feature", "minBeds", "maxPrice"] as const;

export function Explorer({ search, data }: { search: string; data: Results }) {
  const router = useRouter();
  const params = new URLSearchParams(search);
  const selected = (key: string) => params.get(key) ?? "";
  const currentQuery = selected("q");
  const [query, setQuery] = useState(currentQuery);
  useEffect(() => setQuery(currentQuery), [currentQuery]);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterPaging = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const { favorites, ready, toggle, error } = useFavorites();
  const filterCount = filterKeys.filter(key => selected(key)).length;
  const searching = Boolean(currentQuery || selected("status") || filterCount);
  const from = search ? `/?${search}` : "/";
  const statusHeading = selected("status") === "for-rent" ? "Properties for rent" : selected("status") === "for-sale" ? "Properties for sale" : selected("status") === "housing-directory" ? "Housing directory" : "";
  const resultTitle = currentQuery ? "Search results" : selected("city") ? `${statusHeading || "Properties"} in ${selected("city")}` : statusHeading || "Explore Canadian properties";
  useEffect(() => {
    if (!focusAfterPaging.current) return;
    focusAfterPaging.current = false;
    resultsHeading.current?.scrollIntoView({ block: "start" });
    resultsHeading.current?.focus({ preventScroll: true });
  }, [search]);
  function update(values: Record<string, string>, clear = false) {
    const next = new URLSearchParams(clear ? "" : search);
    if (!("offset" in values)) next.delete("offset");
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    const path = next.size ? `/?${next}` : "/";
    start(() => router.push(path, { scroll: false }));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    update({ q: query.trim() });
  }
  function applyFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    update(Object.fromEntries(filterKeys.map(key => [key, String(values.get(key) || "")])));
    dialog.current?.close();
  }
  function page(offset: number) {
    focusAfterPaging.current = true;
    update({ offset: offset ? String(offset) : "" });
  }
  const form = <form className="dh-search" onSubmit={submit} role="search">
    <Search className="dh-search-icon" size={21} aria-hidden="true"/>
    <label className="sr-only" htmlFor="property-query">Describe your ideal property</label>
    <input id="property-query" ref={input} autoComplete="off" maxLength={350} value={query} onChange={e => setQuery(e.target.value)} placeholder="Describe your ideal place…" />
    {query && <button aria-label="Clear search text" className="dh-clear-search" type="button" onClick={() => {setQuery(""); input.current?.focus();}}><X size={16}/></button>}
    <button type="submit" className="dh-search-submit">Search<ArrowRight size={17}/></button>
  </form>;
  return <main className="dh-shell dh-home" id="main-content">
    {searching ? <section className="dh-query-top">
      <button className="dh-back" type="button" onClick={() => update({}, true)}><ArrowLeft size={15}/>All properties</button>
      <h1>Explore properties</h1>{form}
    </section> :
    <section className="dh-hero" aria-label="Find Canadian properties">
      <picture className="dh-hero-image"><source media="(max-width: 680px)" srcSet="/cabbagetown-small.webp"/><img src="/cabbagetown.webp" alt="" fetchPriority="high"/></picture>
      <div className="dh-hero-content"><h1>Find a place that<br/>feels like home.</h1>
        <p>Search Canadian properties in your own words.</p>{form}
      </div>
      <span className="dh-photo-loc"><MapPin size={13}/>Cabbagetown, Toronto</span>
    </section>}
    {!searching && <div className="dh-ideas"><span>Try a search</span>{ideas.map(idea => <button key={idea} onClick={() => update({ q: idea })}>{idea}<ArrowRight size={13}/></button>)}</div>}
    {!searching && data.offset === 0 && <section className="dh-cities" aria-labelledby="browse-cities"><h2 id="browse-cities">Browse by location</h2>
      <div className="dh-city-strip">{[...cityImages, ...data.cities.filter(city => !cityImages.includes(city))].map(city => {
        const record = data.coverage.find(entry => entry.city === city);
        return record && <button key={city} type="button" onClick={() => update({ city })} aria-label={`Explore ${city}, ${number(record.count)} properties`}>
          {cityImages.includes(city) ? <img src={`/cities/${city.toLowerCase()}.webp`} alt=""/> : <span aria-hidden="true" className="dh-city-symbol">{record.province}</span>}
          <span><strong>{city}</strong><small>{number(record.count)} {record.count === 1 ? "property" : "properties"}</small></span>
        </button>;
      })}</div></section>}
    <section className="dh-discovery" aria-busy={pending} aria-label="Property results">
      <div className="dh-tabs-row">
        <div className="dh-tabs" aria-label="Property status">
          {categories.map(({ name, status, icon: Icon }) => <button key={name} type="button" className={selected("status") === status ? "active" : ""} aria-pressed={selected("status") === status} onClick={() => update({ status })}><Icon size={18}/><span>{name}</span><small>{number(status ? data.statusCounts[status] : Object.values(data.statusCounts).reduce((a,b)=>a+b,0))}</small></button>)}
        </div>
        <button className="dh-filter-button" onClick={() => dialog.current?.showModal()}><SlidersHorizontal size={16}/>Filters{filterCount > 0 && <b>{filterCount}</b>}</button>
      </div>
      <div className="dh-results-line"><div><h2 ref={resultsHeading} tabIndex={-1}>{resultTitle}</h2>
        <p role="status">{pending ? "Updating results…" : searching ? `${number(data.total)} ${data.total === 1 ? "property" : "properties"} found` : `${number(data.total)} properties across ${data.coverage.length} ${data.coverage.length === 1 ? "community" : "communities"}`}</p>
      </div>
      <label className="dh-sort"><span className="sr-only">Sort properties</span><select value={selected("sort") || "relevance"} onChange={e => update({ sort: e.target.value === "relevance" ? "" : e.target.value })}><option value="relevance">Recommended</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select><ChevronDown size={14}/></label></div>
      {(searching && (data.interpreted.length > 0 || filterCount > 0)) && <div className="dh-matches">{Array.from(new Set([...data.interpreted, selected("city"), selected("status")?.replaceAll("-"," "), selected("minBeds") ? `${selected("minBeds")}+ beds` : "", selected("maxPrice") ? `Up to $${number(Number(selected("maxPrice")))}` : ""])).filter(Boolean).map(item => <span key={item}>{item}</span>)}<button onClick={() => update({}, true)}>Clear all</button></div>}
      {error && <p className="dh-error" role="alert">{error}</p>}
      {data.total > 0 ? <><div className="dh-grid">{data.results.map(p => <PropertyCard key={p.id} property={p} saved={favorites.has(p.id)} pending={!ready} toggle={() => void toggle(p.id)} from={from}/>)}</div>
        {data.total > data.limit && <nav className="dh-pagination" aria-label="Results pages"><button aria-label="Previous page" disabled={!data.offset || pending} onClick={() => page(Math.max(0, data.offset - data.limit))}><ChevronLeft size={18}/></button>
          <span>Page {number(Math.floor(data.offset / data.limit) + 1)} of {number(Math.ceil(data.total / data.limit))}</span><button disabled={data.offset + data.limit >= data.total || pending} aria-label="Next page" onClick={() => page(data.offset + data.limit)}><ChevronRight size={18}/></button></nav>}</> :
        <div className="dh-empty"><Search size={30}/><h3>No properties match this search</h3><p>Try a different city or remove a filter to see more places.</p><button className="dh-primary" onClick={() => update({}, true)}>Explore all properties</button></div>}
    </section>
    <dialog ref={dialog} aria-labelledby="filter-title" className="dh-dialog" onClose={() => dialog.current?.querySelector("form")?.reset()} onClick={e => {if(e.target === dialog.current) dialog.current?.close();}}>
      <form key={search} onSubmit={applyFilters}><header><h2 id="filter-title">Filters</h2><button aria-label="Close filters" type="button" onClick={() => dialog.current?.close()}><X size={20}/></button></header>
        <label>City or community<select name="city" defaultValue={selected("city")}><option value="">Any location</option>{data.cities.map(city => <option key={city}>{city}</option>)}</select></label>
        <label>Feature<select name="feature" defaultValue={selected("feature")}><option value="">Any feature</option><option value="accessible">Accessible housing</option><option value="balcony">Balcony</option><option value="co-op">Co-operative housing</option><option value="elevator">Elevator</option><option value="pets">Pets allowed</option><option value="parking">Parking</option><option value="park">Near a park</option><option value="transit">Near rail transit</option></select></label>
        <div className="dh-form-pair"><label>Minimum bedrooms<select name="minBeds" defaultValue={selected("minBeds")}><option value="">Any</option>{[1,2,3,4,5].map(b => <option key={b} value={b}>{b}+</option>)}</select></label>
        <label>Max price (CAD)<input name="maxPrice" type="number" min="1" step="1" defaultValue={selected("maxPrice")} placeholder="No limit"/></label></div>
        <p>Directory records describe buildings and unit types. Ask the provider about vacancies and rent.</p>
        <footer><button type="button" className="dh-link-button" onClick={() => {update(Object.fromEntries(filterKeys.map(key => [key, ""]))); dialog.current?.close();}}>Clear filters</button><button type="submit" className="dh-primary">Show results</button></footer>
      </form>
    </dialog>
  </main>;
}
