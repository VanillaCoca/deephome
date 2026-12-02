"""Validate catalogue contracts and local image attribution before updating production data."""
import json
import math
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit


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
        require(r["status"] in ["for-rent", "for-sale", "housing-directory"], "status")
        require(r["price"] is None or (math.isfinite(r["price"]) and r["price"] > 0), "price")
        require("priceQualifier" not in r or (r["priceQualifier"] == "from" and r["price"] is not None), "price qualifier")
        expected_period = {"for-sale": "sale", "for-rent": "month", "housing-directory": None}[r["status"]]
        require(r["pricePeriod"] == expected_period, "price period")
        require(all(type(b) is int and 0 <= b <= 20 for b in r["bedrooms"]) and r["bedrooms"] == sorted(set(r["bedrooms"])), "bedrooms")
        require(all(isinstance(f, str) and f.strip() for f in r["features"]), "features")
        lat, lon = r["latitude"], r["longitude"]
        require((lat is None and lon is None) or (lat is not None and lon is not None and 41 <= lat <= 84 and -141 <= lon <= -52), "coordinates")
        checked = date.fromisoformat(r["updatedAt"])
        if r["status"] == "housing-directory":
            require(r["price"] is None and not r.get("expiresAt"), "directory pricing or expiry")
        else:
            expiry = datetime.fromisoformat(r["expiresAt"])
            require(expiry.tzinfo is not None and expiry.date() >= checked, "offer expiry")
        require(r["imageUrl"] == images.get(uid), "photo credit")
        if r["imageUrl"]:
            require((root / "public" / r["imageUrl"].lstrip("/")).is_file(), "photo file")


if __name__ == "__main__":
    project = Path(__file__).resolve().parents[2]
    records = json.loads((project / "src/catalog/properties.json").read_text(encoding="utf-8"))
    validate(records, project)
    print(f"Validated {len(records)} property records.")
