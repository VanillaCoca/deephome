"""Build the proximity index from municipal open data, using only the standard library."""
import csv
import http.client
import io
import json
import math
import re
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
TORONTO = "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action"
VANCOUVER = "https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets"


def download(url):
    for attempt in range(3):
        try:
            request = Request(url, headers={"User-Agent": "Deephome/1.0 (public open data refresh)"})
            with urlopen(request, timeout=90) as response:
                return response.read()
        except http.client.IncompleteRead as error:
            prefix = error.partial
            tail = Request(url, headers={"Range": f"bytes={len(prefix)}-"})
            with urlopen(tail, timeout=90) as response:
                if response.status == 206 and response.headers.get("Content-Range", "").startswith(f"bytes {len(prefix)}-"):
                    return prefix + response.read()
            if attempt == 2:
                raise
        except OSError:
            if attempt == 2:
                raise


def point(name, lat, lon):
    if not name or not all(math.isfinite(v) for v in (lat, lon)):
        raise ValueError("Invalid place")
    return [name.strip(), round(lat, 6), round(lon, 6)]


def toronto_parks():
    url = TORONTO + "/datastore_search?resource_id=e8cd0f4d-4910-42a0-81f9-cf8c2218753a&limit=10000"
    result = json.loads(download(url))["result"]
    if result["total"] != len(result["records"]):
        raise ValueError("Toronto parks are truncated")
    parks = []
    for row in result["records"]:
        if row["TYPE"] != "Park" or not row.get("geometry"):
            continue
        geom = json.loads(row["geometry"])
        if geom.get("type") == "Point":
            lon, lat = geom["coordinates"][:2]
            parks.append(point(row["ASSET_NAME"].title(), lat, lon))
    return parks


def toronto_stations():
    package = json.loads(download(TORONTO + "/package_show?id=ttc-routes-and-schedules"))["result"]
    url = next(r["url"] for r in package["resources"] if r["url"].endswith(".zip"))
    # Request the archive as a download. Some intermediary caches truncate the bare URL.
    with zipfile.ZipFile(io.BytesIO(download(url + "?download=1"))) as archive:
        def rows(file):
            with archive.open(file) as stream:
                yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))
        routes = {r["route_id"] for r in rows("routes.txt") if r["route_type"] == "1"}
        # A single regular trip per direction and route covers most stations, but partial
        # branches exist. Collect every distinct scheduled stop for all subway trips.
        trips = {r["trip_id"] for r in rows("trips.txt") if r["route_id"] in routes}
        stops = {r["stop_id"] for r in rows("stop_times.txt") if r["trip_id"] in trips}
        stations = {}
        for row in rows("stops.txt"):
            if row["stop_id"] not in stops:
                continue
            name = re.sub(r"\s*[-–]\s*(Northbound|Southbound|Eastbound|Westbound).*", "", row["stop_name"], flags=re.I)
            name = re.sub(r"\s+(Northbound|Southbound|Eastbound|Westbound) Platform.*", "", name, flags=re.I)
            stations.setdefault(name, point(name, float(row["stop_lat"]), float(row["stop_lon"])))
        return list(stations.values())


def vancouver(dataset, label, geometry):
    rows = json.loads(download(f"{VANCOUVER}/{dataset}/exports/json"))
    return [point(r[label], r[geometry]["lat"], r[geometry]["lon"]) for r in rows if r.get(geometry)]


if __name__ == "__main__":
    jobs = {
        "Toronto": {"transit": toronto_stations, "park": toronto_parks},
        "Vancouver": {"transit": lambda: vancouver("rapid-transit-stations", "station", "geo_point_2d"),
                      "park": lambda: vancouver("parks", "name", "googlemapdest")},
    }
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {city: {kind: pool.submit(fn) for kind, fn in sources.items()} for city, sources in jobs.items()}
        places = {city: {kind: sorted(job.result()) for kind, job in sources.items()} for city, sources in jobs.items()}
    for city, sources in places.items():
        for kind, records in sources.items():
            if len(records) < 10:
                raise ValueError(f"Incomplete {city} {kind} response")
            print(city, kind, len(records))
    target = ROOT / "src/catalog/places.json"
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(places, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(target)
