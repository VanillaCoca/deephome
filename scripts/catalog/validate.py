"""Validate catalogue contracts and local image attribution before updating production data."""
import json
import math
import re
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

CANADA = (41, 84, -141, -52)
# The box around each covered state contains no part of Canada, while Canada's box contains Boston.
US_STATES = {"MA": (41.2, 42.9, -73.6, -69.9)}
US_SOURCES = {"City of Boston Metrolist"}


def in_country(record, lat, lon):
    """Whether a point can belong to the country, and for the United States the state, of its record."""
    def within(box):
        south, north, west, east = box
        return south <= lat <= north and west <= lon <= east
    if record.get("country") == "US":
        return within(US_STATES[record["province"]])
    return within(CANADA) and not any(map(within, US_STATES.values()))


def layouts_agree(record):
    """Whether the layouts repeat the bedroom counts of the record, and its price is the lowest of theirs."""
    layouts = record["layouts"]
    if not isinstance(layouts, list) or not all(isinstance(item, dict) and item.keys() == {"bedrooms", "price"} for item in layouts):
        return False
    prices = [item["price"] for item in layouts if item["price"] is not None]
    return (bool(layouts) and all(type(item["bedrooms"]) is int for item in layouts)
            and [item["bedrooms"] for item in layouts] == record["bedrooms"]
            and all(type(price) in (int, float) and math.isfinite(price) and price > 0 for price in prices)
            and record["price"] == min(prices, default=None))


def validate(rows, root):
    ids = set()
    sources = {
        "City of Toronto": {"www.toronto.ca"},
        "City of Vancouver": {"app.vancouver.ca", "opendata.vancouver.ca", "vancouver.ca"},
        "HomeEd": {"myhomeed.ca"},
        "City of Saskatoon": {"www.saskatoon.ca"},
        "City of Winnipeg": {"www.winnipeg.ca"},
        "Office municipal d’habitation de Montréal": {"www.omhm.qc.ca"},
        "The Housing Trust of Nova Scotia": {"rentals.housingtrustns.ca"},
        "City of Boston Metrolist": {"www.boston.gov"},
    }
    credits = json.loads((root / "src/catalog/photo-credits.json").read_text(encoding="utf-8"))
    images = {item["propertyId"]: item["imageUrl"] for item in credits}
    for r in rows:
        uid = r.get("id")
        if not uid or uid in ids:
            raise ValueError(f"Duplicate or missing ID: {uid}")
        ids.add(uid)
        def require(condition, field):
            if not condition:
                raise ValueError(f"Invalid {field} on {uid}")
        for key in ["title", "address", "city", "province", "kind", "description"]:
            require(isinstance(r.get(key), str) and r[key].strip(), key)
        source = urlsplit(r["sourceUrl"])
        require(source.scheme == "https" and source.hostname in sources.get(r["source"], set()), "source link")
        # A record without a country is Canadian and priced in Canadian dollars.
        american = r["source"] in US_SOURCES
        require(r.get("country") == "US" if american else "country" not in r, "country")
        require(r.get("currency") == "USD" if american else "currency" not in r, "currency")
        require(not american or r["province"] in US_STATES, "state")
        require(r["status"] in ["for-rent", "for-sale", "housing-directory"], "status")
        require(r["price"] is None or (math.isfinite(r["price"]) and r["price"] > 0), "price")
        require("priceQualifier" not in r or (r["priceQualifier"] == "from" and r["price"] is not None), "price qualifier")
        expected_period = {"for-sale": "sale", "for-rent": "month", "housing-directory": None}[r["status"]]
        require(r["pricePeriod"] == expected_period, "price period")
        require(all(type(b) is int and 0 <= b <= 20 for b in r["bedrooms"]) and r["bedrooms"] == sorted(set(r["bedrooms"])), "bedrooms")
        require("layouts" not in r or layouts_agree(r), "layout prices")
        require(all(isinstance(f, str) and f.strip() for f in r["features"]), "features")
        lat, lon = r["latitude"], r["longitude"]
        require((lat is None and lon is None) or (lat is not None and lon is not None and in_country(r, lat, lon)), "coordinates")
        checked = date.fromisoformat(r["updatedAt"])
        if r["status"] == "housing-directory":
            require(r["price"] is None and not r.get("expiresAt"), "directory pricing or expiry")
            require(not {"availability", "applyBy", "layouts"} & r.keys(), "directory offer terms")
        else:
            expiry = datetime.fromisoformat(r["expiresAt"])
            require(expiry.tzinfo is not None and expiry.date() >= checked, "offer expiry")
            require("availability" not in r or r["availability"] in ["available", "waitlist"], "availability")
            if "applyBy" in r:
                require(isinstance(r["applyBy"], str) and re.fullmatch(r"\d{4}-\d\d-\d\d", r["applyBy"]), "application deadline")
                require(expiry.astimezone(timezone.utc).date() <= date.fromisoformat(r["applyBy"]), "expiry after the application deadline")
        require("incomeRestricted" not in r or r["incomeRestricted"] is True, "income restriction")
        require(r["imageUrl"] == images.get(uid), "photo credit")
        if r["imageUrl"]:
            require((root / "public" / r["imageUrl"].lstrip("/")).is_file(), "photo file")


if __name__ == "__main__":
    project = Path(__file__).resolve().parents[2]
    records = json.loads((project / "src/catalog/properties.json").read_text(encoding="utf-8"))
    validate(records, project)
    print(f"Validated {len(records)} property records.")
