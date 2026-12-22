"use client";
import type { FormEvent, RefObject } from "react";
import { X } from "lucide-react";
import type { HomeSearch } from "@/src/catalog/search";
import { featureOptions } from "./presentation";

export const filterKeys = ["city", "feature", "minBeds", "maxPrice"] as const;

export function FilterDialog({ dialog, params, coverage, apply }: {
  dialog: RefObject<HTMLDialogElement | null>; params: URLSearchParams; coverage: HomeSearch["coverage"]; apply: (values: Record<string, string>) => void;
}) {
  const close = () => dialog.current?.close();
  const current = (key: string) => params.get(key) ?? "";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    close();
    apply(Object.fromEntries(filterKeys.map(key => [key, String(values.get(key) || "")])));
  }
  return <dialog ref={dialog} aria-labelledby="filter-title" className="dh-dialog" onClose={() => dialog.current?.querySelector("form")?.reset()} onClick={event => { if (event.target === dialog.current) close(); }}>
    <form key={params.toString()} onSubmit={submit}>
      <header><h2 id="filter-title">Filters</h2><button className="dh-round" aria-label="Close filters" type="button" onClick={close}><X size={20} aria-hidden="true"/></button></header>
      <label>City<select name="city" defaultValue={current("city")}><option value="">Any city</option>
        {coverage.map(({ city, available }) => <option key={city} value={city}>{city} ({available} available)</option>)}</select></label>
      <label>Feature<select name="feature" defaultValue={current("feature")}><option value="">Any feature</option>
        {featureOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}</select></label>
      <div className="dh-dialog-pair">
        <label>Bedrooms, at least<select name="minBeds" defaultValue={current("minBeds")}><option value="">Any</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <label>Highest price<input name="maxPrice" type="number" inputMode="numeric" min="1" step="1" defaultValue={current("maxPrice")} placeholder="No limit"/></label>
      </div>
      <footer><button type="button" className="dh-quiet" onClick={() => { close(); apply(Object.fromEntries(filterKeys.map(key => [key, ""]))); }}>Clear filters</button><button type="submit" className="dh-primary">Show results</button></footer>
    </form>
  </dialog>;
}
