"""Normalize the two municipal housing inventories and intersect their published boundaries."""
import hashlib
import re
from urllib.parse import quote

TORONTO = "https://ckan0.cf.opendata.inter.prod-toronto.ca"
TORONTO_MAP = "https://www.toronto.ca/community-people/housing-shelter/access-community-housing/rent-geared-to-income-subsidy/social-housing-locations/"
VANCOUVER = "https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/"


def areas(geojson, name):
    boundaries = []
    for feature in geojson["features"]:
        geom = feature["geometry"]
        polygons = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        for polygon in polygons:
            xs, ys = zip(*[point[:2] for point in polygon[0]])
            boundaries.append((min(xs), min(ys), max(xs), max(ys), polygon, feature["properties"][name]))
    return boundaries


def ring_contains(x, y, ring):
    inside = False
    for a, b in zip(ring, ring[1:]):
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
    return inside


def locate(lon, lat, boundaries):
    if lon is None or lat is None:
        return None
    for west, south, east, north, polygon, name in boundaries:
        if west <= lon <= east and south <= lat <= north and ring_contains(lon, lat, polygon[0]):
            if not any(ring_contains(lon, lat, hole) for hole in polygon[1:]):
                return name
    return None


def coord(value):
    try:
        return round(float(value), 6)
    except (TypeError, ValueError):
        return None


def toronto_map(address, lat, lon):
    if lat is None or lon is None:
        return TORONTO_MAP
    return f"{TORONTO_MAP}#location={quote(address, safe='')}&lat={lat}&lng={lon}&zoom=17"


def toronto(get):
    metadata = get(f"{TORONTO}/api/3/action/package_show?id=neighbourhoods").json()["result"]
    bounds_url = next(r["url"] for r in metadata["resources"] if r["name"] == "Neighbourhoods - 4326.geojson")
    boundaries = areas(get(bounds_url).json(), "AREA_NAME")
    data = get(f"{TORONTO}/api/3/action/datastore_search?resource_id=449a5cf0-af7d-43cc-bff9-4330008f1bd4&limit=10000").json()["result"]
    if len(data["records"]) != data["total"]:
        raise ValueError("Toronto returned an incomplete inventory.")
    bedroom_fields = ["Bachelor", "One Bedroom", "Two Bedroom", "Three Bedroom", "Four Bedroom", "Five Bedroom", "Six Bedroom"]
    flags = {"Balcony": "Balcony", "Communal Balcony": "Shared balcony", "Air Conditioning": "Air conditioning",
             "Elevators": "Elevator", "Stairs Only": "Stairs only", "Hydro Included": "Electricity included",
             "Parking": "Parking", "Wheelchair Accessible Building": "Wheelchair-accessible building",
             "Wheelchair Accessible Units": "Wheelchair-accessible units", "Smoke Free": "Smoke-free building",
             "Senior Building": "Seniors' housing", "Room": "Single rooms"}
    for r in data["records"]:
        addr = r["Building Address List"].strip()
        name = r["Building Complex Name"].strip()
        if not addr or addr.lower() in {"none", "n/a"}:
            continue
        lat, lon = coord(r["Latitude"]), coord(r["Longitude"])
        types = r["Building Type"].replace("|", " / ").replace("/ ", "/").strip()
        coop = r["Provider Type"] == "CO-OP"
        features = [label for field, label in flags.items() if r.get(field) == "Yes"]
        features.extend(["Rent-geared-to-income"] + (["Housing co-op"] if coop else []))
        key = hashlib.sha256(f"{addr}|{name}".casefold().encode()).hexdigest()[:14]
        yield dict(id=f"tor-{key}", title=name, address=addr, city="Toronto", province="ON",
                   kind=types, neighbourhood=locate(lon, lat, boundaries), bedrooms=[i for i,f in enumerate(bedroom_fields) if r.get(f) == "Yes"],
                   features=features, latitude=lat, longitude=lon, source="City of Toronto", sourceUrl=toronto_map(addr, lat, lon),
                   description=f"{r['Provider Name']} is the listed provider. This building participates in Toronto’s centralized rent-geared-to-income waiting list. Confirm eligibility and vacancy information with the City.")


def vancouver(get):
    boundaries = areas(get(VANCOUVER + "local-area-boundary/exports/geojson").json(), "name")
    for r in get(VANCOUVER + "non-market-housing/exports/json").json():
        if r["project_status"] != "Completed" or not r["address"]:
            continue
        name, operator = r["name"] or r["address"], r["operator"]
        counts = {k.removeprefix("design_"): v for k, v in r.items() if k.startswith("design_") and v and v > 0}
        beds = sorted({0 if k.endswith("studio") else int(k[-3]) for k in counts if k.endswith(("br", "studio"))})
        coop = bool(re.search(r"\bco-?op", f"{name} {operator}", re.I))
        features = ["Non-market housing"] + (["Housing co-op"] if coop else [])
        if any(k.startswith("accessible_") for k in counts):
            features.append("Accessible units")
        if any(k.startswith("adaptable_") for k in counts):
            features.append("Adaptable units")
        if any(k.endswith("_room") for k in counts):
            features.append("Single rooms")
        if (r.get("clientele_families") or 0) > 0:
            features.append("Family housing")
        if (r.get("clientele_seniors") or 0) > 0:
            features.append("Seniors' housing")
        point = (r.get("geom") or {}).get("geometry", {}).get("coordinates") or [None, None]
        lon, lat = map(coord, point[:2])
        intro = f"Operated by {operator}." if operator else "Listed in Vancouver’s non-market housing inventory."
        yield dict(id=f"van-{r['index_number']}", title=name.strip(), address=r["address"].strip(),
                   city="Vancouver", province="BC", kind="Housing co-op" if coop else "Non-market housing",
                   neighbourhood=locate(lon, lat, boundaries), bedrooms=beds, features=features, latitude=lat, longitude=lon,
                   description=f"{intro} Contact the operator for application requirements and current openings.",
                   source="City of Vancouver", sourceUrl=r["url"] or "https://opendata.vancouver.ca/explore/dataset/non-market-housing/")
