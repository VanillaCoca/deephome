"""Read published offer facts. Exclude unavailable unit types, closed tenders and pending sales."""
import hashlib
import io
import json
import re
from datetime import datetime, timezone, timedelta
from urllib.parse import urlencode, urljoin

from bs4 import BeautifulSoup
from pypdf import PdfReader

HOMEED = "https://myhomeed.ca/edmonton-rental-search/"
SASK = "https://www.saskatoon.ca/business-development/land-development/infill-and-tax-title"
WINNIPEG = "https://www.winnipeg.ca/building-development/doing-business-city/city-property/property-sale"
MONTREAL = "https://www.omhm.qc.ca/en/submit-application/available-housing"
NS_TRUST = "https://rentals.housingtrustns.ca/"


def text(tag):
    return " ".join(tag.stripped_strings) if tag else ""


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def amount(s):
    m = re.search(r"\$\s*([\d,]+(?:\.\d{2})?)", s)
    return float(m[1].replace(",", "")) if m else None


def nova_scotia(get):
    index = BeautifulSoup(get(NS_TRUST + "searchlisting").content, "html.parser")
    listings = index.select("h3.property-name a")
    if not listings and "0 properties" not in text(index).lower():
        raise ValueError("Unexpected Nova Scotia inventory page.")
    for link in listings:
        url = link["href"].replace("http://", "https://", 1)
        if not url.startswith(NS_TRUST):
            continue
        page = BeautifulSoup(get(url).content, "html.parser")
        metadata = page.find("script", type="application/ld+json")
        if not metadata:
            raise ValueError(f"Missing property data on {url}")
        prop = json.loads(metadata.string)
        addr = re.sub(r"^Portfolio\s*-\s*", "", prop["address"]["streetAddress"], flags=re.I)
        if not re.search(r"\d", addr):
            continue
        unit_types = page.select("[id^=availabilityFloorplanHeading]")
        if not unit_types:
            raise ValueError(f"Missing availability table on {url}")
        geo = prop.get("geo") or {}
        amenities = [text(li) for li in page.select(".ysi-apartment-amenities .ysi-amenity-list li")]
        city = prop["address"]["addressLocality"]
        kind = "Townhouse" if "townhom" in prop["name"].lower() else "Apartment"
        for unit in unit_types:
            row = unit.find_parent(class_="row")
            terms = text(row)
            if not re.search(r"\b[1-9]\d*\s+available\b", terms, re.I):
                continue
            layout = text(unit)
            count = re.match(r"(\d+)\s*bed", layout, re.I)
            beds = [int(count[1])] if count else [0] if "studio" in layout.lower() else []
            rent = re.search(r"(\$[\d,.]+)\s*/mo", terms)
            if not rent or not beds:
                continue
            # The numerator shown with /mo is asking rent. Deposits elsewhere in the row are excluded.
            price = amount(rent[1])
            key = f"{addr}|{city}|{unit['id']}"
            uid = hashlib.sha256(key.casefold().encode()).hexdigest()[:14]
            bathrooms = re.search(r"([\d.]+)\s*bath", layout, re.I)
            features = amenities + ([f"{bathrooms[1]} bath"] if bathrooms else [])
            yield dict(id="ns-"+uid, title=addr, address=addr, city=city, province="NS", neighbourhood=None,
                       kind=kind, status="for-rent", price=price, pricePeriod="month", priceQualifier="from", bedrooms=beds, features=features,
                       latitude=float(geo["latitude"]) if geo.get("latitude") else None,
                       longitude=float(geo["longitude"]) if geo.get("longitude") else None,
                       description="The Housing Trust lists vacancies for this floor plan. The displayed monthly rent is the advertised starting rate. Check the provider for unit availability, income requirements and final pricing.",
                       source="The Housing Trust of Nova Scotia", sourceUrl=url)


def edmonton(get):
    catalog = BeautifulSoup(get(HOMEED).content, "html.parser")
    points = {p["url"]: p for p in json.loads(catalog.select_one("[data-homeed-map-data]").string)}
    for card in catalog.select("[data-homeed-rental-card][data-status=has_vacancy]"):
        url = card.select_one("h3 a")["href"]
        if not url.startswith(HOMEED):
            raise ValueError("Unexpected HomeEd listing URL")
        page = BeautifulSoup(get(url).content, "html.parser")
        point = points.get(url, {})
        details = {text(dt): text(dt.find_next_sibling("dd")) for dt in page.select("aside dt")}
        name = text(page.select_one(".homeed-rental-detail-hero h1"))
        addr = re.sub(r",?\s*Edmonton\s*$", "", text(page.select_one(".homeed-rental-detail-address")), flags=re.I).strip(", ")
        if not addr or not name:
            raise ValueError(f"Missing building identity on {url}")
        features = [text(li) for li in page.select(".homeed-rental-amenities li")]
        if re.search(r"pet[- ]friendly", details.get("Pet Policy", ""), re.I):
            features.append("Pet-friendly with restrictions")
        if not page.select_one(".homeed-rental-unit-table"):
            raise ValueError(f"Missing unit table on {url}")
        seen = set()
        variants = {}
        for row in page.select(".homeed-rental-unit-table tbody tr"):
            fields = {td["data-label"]: text(td) for td in row.select("td[data-label]")}
            if fields.get("Vacancy") != "Has Vacancy":
                continue
            layout = fields["Bedroom / Type"]
            explicit = re.search(r"(\d+)\s*bed", layout, re.I)
            beds = [int(explicit[1])] if explicit else [0] if re.search(r"bachelor|studio", layout, re.I) else []
            if not beds:
                continue
            price = amount(fields["Rent"])
            features_for_layout = features.copy()
            if "accessible" in layout.lower():
                features_for_layout.append("Accessible unit")
            if "subsid" in (fields.get("Rental Incentives", "") + layout).lower():
                features_for_layout.append("Subsidized rent")
            if re.search(r"\bden\b", layout, re.I):
                features_for_layout.append("Den")
            size = fields.get("Size", "").strip()
            display_layout = "Studio" if beds == [0] else f"{beds[0]}-bedroom"
            desc = f"{display_layout} rental in {details.get('Neighbourhood') or 'Edmonton'}."
            if re.search(r"\d", size):
                desc += f" Published floor area: {size.rstrip('.')}."
            if details.get("Pet Policy"):
                desc += " Check the provider’s pet policy and any fees."
            desc += " HomeEd lists this layout as having a vacancy. Confirm the rent and eligibility when requesting a viewing."
            variant = "|".join([layout, size, fields.get("Rental Incentives", "")])
            terms = (variant, fields["Rent"])
            if terms in seen:
                continue
            seen.add(terms)
            variants[variant] = variants.get(variant, 0) + 1
            short = hashlib.sha256(variant.encode()).hexdigest()[:8]
            uid = f"edm-{point.get('id') or slug(name)}-{short}-{variants[variant]}"
            yield dict(id=uid, title=name, address=addr, city="Edmonton", province="AB", neighbourhood=details.get("Neighbourhood"),
                       kind={"Apartments": "Apartment", "Townhomes": "Townhouse"}.get(details.get("Housing Type"), "Rental"),
                       status="for-rent", price=price, pricePeriod="month", bedrooms=beds, features=features_for_layout,
                       description=desc, latitude=point.get("lat"), longitude=point.get("lng"), source="HomeEd", sourceUrl=url)


def saskatoon(get):
    page = BeautifulSoup(get(SASK).content, "html.parser")
    inventory_url = "https://www.saskatoon.ca/business-development/land-development/lot-listing/Tax%20Title%20and%20Infill"
    inventory = BeautifulSoup(get(inventory_url).content, "html.parser")
    def street(s):
        words = {"road": "rd", "avenue": "ave", "crescent": "cres", "north": "n"}
        return " ".join(words.get(w, w) for w in s.lower().split())
    price_index = {street(text(li.select_one("h2"))): amount(text(li.select_one(".price"))) for li in inventory.select("li.lot-item")}
    sections = page.select(".field--name-field-land-body h2")
    if not sections:
        raise ValueError("Saskatoon's sale sections could not be located.")
    for heading in sections:
        title = text(heading)
        if re.search(r"pending|sold|closed", title, re.I):
            continue
        addr = title.split(" (")[0]
        parts = []
        for part in heading.next_siblings:
            if getattr(part, "name", None) == "h2":
                break
            if getattr(part, "name", None) == "p":
                parts.append(part)
        details = "\n".join(p.get_text("\n", strip=True) for p in parts)
        deadline = None
        if "now accepting offers" not in details.lower():
            match = re.search(r"(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})", details)
            if not match or "tender" not in details.lower():
                continue
            time = re.search(r"(\d{1,2}):(\d{2})\s*([ap])\.?m\.?(?:\s+CST)", details, re.I)
            if not time:
                continue
            hour = int(time[1]) % 12 + (12 if time[3].lower() == "p" else 0)
            deadline = datetime.strptime(" ".join(match.groups()), "%B %d %Y").replace(hour=hour, minute=int(time[2]), tzinfo=timezone(timedelta(hours=-6)))
            if deadline <= datetime.now(timezone.utc):
                continue
        def field(key):
            match = re.search(rf"(?:^|\n){key}:\s*([^\n]+)", details, re.I)
            return match[1].strip() if match else None
        typ = (field("Type") or "").lower()
        if "residential" not in typ:
            continue
        kind = "Townhouse" if "townhouse" in typ else "House" if "with house" in typ else "Residential land" if "vacant land" in typ else "Residential property"
        price_key = street(addr)
        if re.match(r"^\d+-\d+ ", price_key):
            price_key = price_key.split("-", 1)[1]
        price = price_index.get(price_key)
        details_url = next((p.a["href"] for p in parts if p.a and p.a.has_attr("href") and "package" in text(p.a).lower()), SASK)
        features = [f"Zoning {field('Zoning')}"] if field("Zoning") else []
        desc = f"The City of Saskatoon is accepting {'sealed tenders' if deadline else 'offers'} for this {kind.lower()}."
        if price:
            desc += " The amount is the City's published inventory price. Consult the sale package for reserve and offer terms."
        if deadline:
            desc += f" Tender deadline: {deadline.strftime('%B %d, %Y, %I:%M %p')} CST."
        if field("Parcel Area"):
            desc += f" Published parcel area: {field('Parcel Area')}."
        record = dict(id="ssk-"+slug(addr), title=addr, address=addr, city="Saskatoon", province="SK",
                   neighbourhood=field("Community"), kind=kind, status="for-sale", price=price, pricePeriod="sale",
                   bedrooms=[], features=features, description=desc, source="City of Saskatoon", sourceUrl=urljoin(SASK, details_url),
                   **({"expiresAt": deadline.astimezone(timezone.utc).isoformat()} if deadline else {}))
        package = sale_package(get, record["sourceUrl"])
        yield from sale_terms(record, package, "Site 2:" in details)


def sale_package(get, url):
    # Published sale packages may be linked through a news page and a document page.
    for _ in range(3):
        if not url.startswith("https://www.saskatoon.ca/"):
            return ""
        response = get(url)
        if response.content.startswith(b"%PDF"):
            pdf = PdfReader(io.BytesIO(response.content))
            return "\n".join(p.extract_text() for p in pdf.pages[:5])
        page = BeautifulSoup(response.content, "html.parser")
        link = page.select_one('a[href$=".pdf"], a[href*="/land-development/document/"]')
        if not link:
            return ""
        url = urljoin(url, link["href"])
    return ""


def sale_terms(record, package, multiple_sites):
    if multiple_sites:
        # The map can display the sum for individually purchasable sites.
        sites = re.findall(r"Site\s+(\d+)\s+NEIGHBOURHOOD:.*?LIST PRICE:\s*(\$\s*[\d,.]+)", package, re.S | re.I)
        if not sites:
            record["price"] = None
            yield record
        for number, price in sites:
            yield {**record, "id": record["id"]+f"-site-{number}", "title": f"{record['address']} · Site {number}",
                   "price": amount(price), "description": f"The City is accepting offers for Site {number}, a residential infill lot. The published price is for this site. Check the City's sale package for dimensions, taxes and submission terms."}
        return
    beds = re.search(r"(\d+)\s+Bedrooms?,\s*(\d+(?:\.\d+)?)\s+Bath", package, re.I)
    if beds:
        record["bedrooms"] = [int(beds[1])]
        record["features"].append(f"{beds[2]} baths")
    garage = re.search(r"(single|double) (attached|detached) garage", package, re.I)
    if garage:
        record["features"].append(garage[0].capitalize())
    area = re.search(r"Living Area\s*[–-]\s*([\d,]+)\s*sq", package, re.I)
    if area:
        record["description"] += f" Published living area: {area[1]} sq. ft."
    # Some PDF tables emit labels first and monetary values on consecutive lines.
    current = re.search(r"CURRENT LIST PRICE:\s*(\$\s*[\d,.]+)", package, re.I)
    if not current:
        current = re.search(r"ORIGINAL LIST PRICE:\s*CURRENT LIST PRICE:[^$]{1,400}\$\s*[\d,.]+\s*(\$\s*[\d,.]+)", package, re.I)
    if current:
        record["price"] = amount(current[1])
    reserve = re.search(r"RESERVE BID:\s*(\$\s*[\d,.]+)", package, re.I)
    if reserve and record["price"] == amount(reserve[1]):
        record["description"] += f" The tender package lists a reserve bid of ${record['price']:,.0f}."
    yield record


def montreal(get):
    page = BeautifulSoup(get(MONTREAL).content, "html.parser")
    if not page.select_one("h1") or "Available housing" not in text(page.select_one("h1")):
        raise ValueError("Unexpected OMHM availability page")
    for item in page.select("article.node--type-logement-disponible"):
        address = text(item.select_one(".address-line1"))
        link = item.select_one(".field--name-field-habitation a")
        details = text(item.select_one(".field--name-body"))
        # Aggregate listings for several streets have no individual building address.
        if not address or not link or "waiting list" in details.lower():
            continue
        beds = re.search(r"(\d+)[ -]bedroom", details, re.I)
        labels = []
        desc = "OMHM includes this building on its available housing page."
        if "senior" in details.lower() or "residencesenharmonie" in str(item):
            labels.append("Seniors' housing")
        if "25%" in details:
            labels.append("Rent-geared-to-income")
            desc += " Rent is 25% of household revenue plus service fees."
        if "24/7" in details:
            labels.append("24-hour staff")
        if "60 years of age or older" in details:
            desc += " Applicants must be age 60 or older."
        # A monthly rate after a personal tax credit is not the contractual asking rent.
        if "tax credit" in details:
            desc += " The provider quotes rates after a personal tax credit. Contact OMHM for your monthly cost."
        yield dict(id="mtl-"+slug(link["href"].rstrip("/").split("/")[-1]), title=text(link), address=address,
                   city="Montréal", province="QC", neighbourhood=None, kind="Apartment", status="for-rent",
                   price=None, pricePeriod="month", bedrooms=[int(beds[1])] if beds else [], features=labels,
                   description=desc, source="Office municipal d’habitation de Montréal", sourceUrl=MONTREAL)


def winnipeg(get):
    page = BeautifulSoup(get(WINNIPEG).content, "html.parser")
    heading = next(h for h in page.find_all("h2") if text(h) == "Residential")
    group = heading.find_next(class_="card-title").find_parent(class_="row")
    for item in group.select(".card"):
        if re.search(r"pending|sold|closed", text(item), re.I):
            continue
        link = item.select_one(".card-title a")
        addr = text(link).rstrip(".")
        url = urljoin(WINNIPEG, link["href"])
        if not url.startswith("https://www.winnipeg.ca/"):
            raise ValueError("Unexpected Winnipeg listing URL")
        pdf = PdfReader(io.BytesIO(get(url).content))
        sheet = " ".join(pdf.pages[0].extract_text().split())
        price = re.search(r"(?:asking|reserve|listing) price\s*:?\s*(\$\s*[\d,]+)", sheet, re.I)
        kind = "Residential land" if re.search(r"vacant (land|lot)", sheet, re.I) else "Residential property"
        district = re.search(r"Neighbourhood:\s*(.*?)\s*(?:Current Zoning|Zoning|Site Size)\s*:", sheet, re.I)
        neighbourhood = district[1].strip() if district and 0 < len(district[1]) < 60 else None
        search = urlencode({"full_address": addr.upper()})
        addresses = get(f"https://data.winnipeg.ca/resource/cam2-ii3u.json?{search}").json()
        point = addresses[0] if len(addresses) == 1 else {}
        geo = point.get("location") or {}
        yield dict(id="wpg-"+slug(addr), title=addr, address=addr, city="Winnipeg", province="MB", neighbourhood=neighbourhood,
                   kind=kind, status="for-sale", price=amount(price[1]) if price else None, pricePeriod="sale", bedrooms=[],
                   latitude=float(geo["latitude"]) if geo.get("latitude") else None,
                   longitude=float(geo["longitude"]) if geo.get("longitude") else None,
                   features=["Municipal sale"], description="The City of Winnipeg lists this property in its residential sale inventory. The official sale package contains the parcel details, purchase conditions and submission instructions.",
                   source="City of Winnipeg", sourceUrl=url)
