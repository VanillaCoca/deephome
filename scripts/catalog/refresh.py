"""Rebuild the committed source snapshot atomically. No API keys are needed."""
import argparse
import json
import os
import sys
import tempfile
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from directory import toronto, vancouver
from offers import edmonton, montreal, nova_scotia, saskatoon, winnipeg
from validate import in_country, validate

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "src/catalog/properties.json"
CHECKED_AT = datetime.now(timezone.utc).date().isoformat()
HOUSING_TRUST = "The Housing Trust of Nova Scotia"
# The records each publisher supplies. An outage becomes a failure when one of these kinds has none left.
SOURCES = {
    edmonton: ("HomeEd", {"for-rent"}),
    montreal: ("Office municipal d’habitation de Montréal", {"for-rent"}),
    nova_scotia: (HOUSING_TRUST, {"for-rent"}),
    saskatoon: ("City of Saskatoon", {"for-sale"}),
    winnipeg: ("City of Winnipeg", {"for-sale"}),
    # boston: ("City of Boston Metrolist", {"for-rent", "for-sale"}),  # ready; switch on once the City confirms reuse
    toronto: ("City of Toronto", {"housing-directory"}),
    vancouver: ("City of Vancouver", {"housing-directory"}),
}
http = requests.Session()
http.headers["User-Agent"] = "DeepHome/1.0 (+https://github.com/VanillaCoca/deephome)"
http.mount("https://", HTTPAdapter(max_retries=Retry(total=3, backoff_factor=1, status_forcelist=[429, 502, 503, 504])))


def get(url):
    response = http.get(url, timeout=(15, 60))
    response.raise_for_status()
    return response


def finish(rows):
    seen = set()
    credits = json.loads((ROOT / "src/catalog/photo-credits.json").read_text(encoding="utf-8"))
    photos = {credit["propertyId"]: credit["imageUrl"] for credit in credits}
    for r in rows:
        if r["id"] in seen or not r["address"] or not r["sourceUrl"].startswith("https://"):
            raise ValueError(f"Invalid source record: {r['id']}")
        seen.add(r["id"])
        r.setdefault("status", "housing-directory")
        for key in ["price", "pricePeriod", "latitude", "longitude", "imageUrl"]:
            r.setdefault(key, None)
        # Invalid or absent coordinates never get replaced with a city centre.
        lat, lon = r["latitude"], r["longitude"]
        if not (lat is not None and lon is not None and in_country(r, lat, lon)):
            r["latitude"] = r["longitude"] = None
        else:
            r["latitude"], r["longitude"] = round(lat, 6), round(lon, 6)
        if r["price"] is not None and r["price"] <= 0:
            raise ValueError(f"Non-positive price on {r['id']}")
        r.setdefault("updatedAt", CHECKED_AT)
        if r["status"] != "housing-directory":
            # A failing upstream cannot keep an old vacancy on the live website indefinitely.
            days = 5 if r["status"] == "for-rent" else 10
            expires = datetime.fromisoformat(r["updatedAt"]).replace(tzinfo=timezone.utc) + timedelta(days=days)
            if "expiresAt" in r:
                expires = min(expires, datetime.fromisoformat(r["expiresAt"]))
            r["expiresAt"] = expires.isoformat().replace("+00:00", "Z")
        r["imageUrl"] = photos.get(r["id"])
        r["features"] = list(dict.fromkeys(r["features"]))
    return sorted(rows, key=lambda r: (r["status"] == "housing-directory", r["city"], r["title"], r["id"]))


def independently_checked(records, now):
    """A hosted job may carry forward a verified offer but never verify it by copying."""
    return [r for r in records if r["source"] == HOUSING_TRUST
            and r.get("updatedAt") and r.get("expiresAt") and datetime.fromisoformat(r["expiresAt"]) > now]


def ns_recheck_due(records, now):
    if not records:
        return now.weekday() == 6
    expiry = min(datetime.fromisoformat(r["expiresAt"]) for r in records)
    return expiry - now <= timedelta(days=1)


def summarize(report):
    print(report, file=sys.stderr)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(report)


def report_independent_source(records, denial=None):
    last = max((r["updatedAt"] for r in records), default="No unexpired verification")
    expiry = min((r["expiresAt"] for r in records), default="No active offers")
    report = (f"### Nova Scotia housing trust\n\n"
              f"{len(records)} independently verified offers retained. Latest check: {last}. "
              f"Earliest expiry: {expiry}.\n\nThe publisher did not serve the hosted runner. "
              "To recheck its public availability tables from a network the publisher serves, "
              "run `python scripts/catalog/refresh.py` and review the resulting snapshot. "
              "Expired offers are removed automatically.\n")
    if denial:
        report += f"\nThe ordinary publisher recheck returned HTTP {denial}.\n"
    summarize(report)


def assess_outage(source, supplies, records, error, now):
    """Decide how serious a failed source is. `lapsed` names the kinds of record it supplies that have no verified one left."""
    live = [r for r in records if not r.get("expiresAt") or datetime.fromisoformat(r["expiresAt"]) > now]
    last = [max(expiries) for kind in supplies if (expiries := [r["expiresAt"] for r in live if r["status"] == kind and r.get("expiresAt")])]
    return {"source": source, "records": len(live), "lapsed": sorted(supplies - {r["status"] for r in live}),
            "checked": max((r["updatedAt"] for r in live), default=None), "until": min(last, default=None),
            "error": " ".join(f"{type(error).__name__}: {error}".split())[:300]}


def report_outages(outages):
    lines = []
    for o in outages:
        if o["lapsed"]:
            line = f"{o['source']} is failing and has no verified {' or '.join(o['lapsed'])} records left. Recheck it from a network it serves, or remove the source."
        else:
            line = f"{o['source']} could not be read. Its {o['records']} verified records stay up, last checked {o['checked']}."
            if o["until"]:
                line += f" This job fails if the source is still down after {o['until']}."
        level = "Error" if o["lapsed"] else "Warning"
        print(f"::{level.lower()}::{line} {o['error']}", file=sys.stderr)
        lines.append(f"* {level}: {line} `{o['error'].replace('`', '')}`\n")
    if lines:
        summarize("### Source outages\n\n" + "".join(lines))


def run(keep_last_good=False, independent_ns=False):
    rows = []
    outages = []
    refreshed = 0
    previous = json.loads(TARGET.read_text(encoding="utf-8")) if (keep_last_good or independent_ns) and TARGET.exists() else []
    sources = dict(SOURCES)
    now = datetime.now(timezone.utc)
    if independent_ns:
        retained = independently_checked(previous, now)
        if not ns_recheck_due(retained, now):
            del sources[nova_scotia]
            rows.extend(retained)
            report_independent_source(retained)
    for importer, (source_name, supplies) in sources.items():
        try:
            records = list(importer(get))
            if importer in [vancouver, toronto] and len(records) < 100:
                raise ValueError(f"Incomplete city directory: {importer.__name__}")
            refreshed += 1
        except Exception as error:
            if independent_ns and importer == nova_scotia and isinstance(error, requests.HTTPError):
                status = error.response.status_code if error.response is not None else None
                if status in {401, 403, 406, 429, 451}:
                    rows.extend(retained)
                    report_independent_source(retained, status)
                    continue
            if not keep_last_good:
                raise
            records = [r for r in previous if r["source"] == source_name
                       and (importer != vancouver or r["status"] == "housing-directory")]
            outages.append(assess_outage(source_name, supplies, records, error, now))
        print(f"{importer.__name__}: {len(records)}", file=sys.stderr, flush=True)
        rows.extend(records)
    report_outages(outages)
    if refreshed == 0:
        raise RuntimeError("All upstream sources failed. Existing file retained.")
    # Time-box manually checked offers when the publisher has no open feed.
    for entry in json.loads((Path(__file__).with_name("verified-offers.json")).read_text(encoding="utf8")):
        review = date.fromisoformat(entry.pop("reviewBy")) + timedelta(days=1)
        if entry["updatedAt"] <= CHECKED_AT < review.isoformat():
            entry["expiresAt"] = review.isoformat() + "T00:00:00+00:00"
            rows.append(entry)
    rows = finish(rows)
    rows = [r for r in rows if not r.get("expiresAt") or datetime.fromisoformat(r["expiresAt"]) > datetime.now(timezone.utc)]
    validate(rows, ROOT)
    with tempfile.NamedTemporaryFile(mode="w", dir=TARGET.parent, prefix="catalog-", suffix=".tmp",
                                     delete=False, encoding="utf-8", newline="\n") as f:
        # One record per line keeps future source updates easy to review.
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n")
        tmp = Path(f.name)
    tmp.replace(TARGET)
    print(dict(Counter(r["status"] for r in rows)))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print(f"failed={'true' if any(o['lapsed'] for o in outages) else 'false'}", file=output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keep-last-good", action="store_true", help="Retain a failed source's last verified data until its existing expiry.")
    parser.add_argument("--independent-ns", action="store_true", help="Carry forward only unexpired Nova Scotia offers previously verified from a network served by the publisher.")
    args = parser.parse_args()
    run(args.keep_last_good, args.independent_ns)
