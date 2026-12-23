"""Everything Overture Maps knows close to a list of points, as JSON lines for geometry.ts.

    python scripts/markets/overture.py points.json out-directory [release]

points.json is [[lat, lon], ...]. Overture needs no key. Its catalogue says which files touch the box around the points,
so only those are opened, and Parquet statistics skip most of what is inside them. Set OVERTURE_HTTPFS to a local copy of
DuckDB's httpfs extension when its download is slow.
"""
import http.client, json, math, os, sys, time, urllib.request
import duckdb, shapely

STAC = "https://stac.overturemaps.org/"
CATEGORIES = {  # the names in Overture's taxonomy for the places people walk to
    "grocery": ("supermarket", "grocery_store", "organic_grocery_store", "discount_supermarket", "international_grocery_store", "asian_grocery_store"),
    "gym": ("gym", "fitness_center", "health_club"),
    "school": ("elementary_school", "middle_school", "high_school", "public_school", "private_school", "primary_school", "charter_school", "school"),
}
ROADS = ("motorway", "trunk", "primary", "secondary", "tertiary", "residential", "living_street", "unclassified", "pedestrian")
THEMES = {  # what to read, how far around a home, which columns, which rows
    "building": (180, "height, num_floors AS floors, names.primary AS name", "TRUE"),
    "building_part": (180, "height, num_floors AS floors, building_id AS name", "TRUE"),
    "segment": (900, "subtype, class, names.primary AS name, to_json(CASE WHEN subtype = 'rail' THEN rail_flags ELSE road_flags END) AS flags",
                f"(subtype = 'rail' OR (subtype = 'road' AND class IN {ROADS}))"),
    "place": (3000, "taxonomy.primary AS category, names.primary AS name, confidence, brand.names.primary AS brand, operating_status AS status",
              f"taxonomy.primary IN {sum(CATEGORIES.values(), ())}"),
    "land_use": (2500, "subtype, class, names.primary AS name",
                 "(class IN ('park','nature_reserve','school','grass','recreation_ground','village_green','garden','playground','dog_park','forest','meadow') OR subtype IN ('park','protected','education'))"),
    "land": (180, "subtype, class, names.primary AS name", "subtype IN ('forest','grass','shrub')"),
    "water": (2500, "subtype, class, names.primary AS name", "subtype IN ('ocean','lake','river','canal','reservoir','pond','water','physical')"),
}


def get(url):
    for attempt in range(4):
        try:
            return urllib.request.urlopen(url, timeout=60).read()
        except (OSError, http.client.HTTPException):
            if attempt == 3:
                raise
            time.sleep(5 * (attempt + 1))


def main(points_file, out, release=None):
    points = json.load(open(points_file, encoding="utf8"))
    os.makedirs(out, exist_ok=True)
    if not release:
        links = json.loads(get(STAC + "catalog.json"))["links"]
        release = max(link["href"].split("/")[-2] for link in links if link["rel"] == "child")
    db = duckdb.connect()
    db.execute(f"INSTALL '{os.environ['OVERTURE_HTTPFS']}'" if os.environ.get("OVERTURE_HTTPFS") else "INSTALL httpfs")
    db.execute("LOAD httpfs; SET s3_region='us-west-2'; SET TimeZone='UTC'; SET http_retries=6; SET http_timeout=120")
    # Small by default so that it runs on a laptop beside other work. The workflow raises both.
    db.execute(f"SET threads={int(os.environ.get('OVERTURE_THREADS', 2))}; SET memory_limit='{os.environ.get('OVERTURE_MEMORY', '2GB')}'")
    catalogue = os.path.join(out, f"catalogue-{release}.parquet")
    if not os.path.exists(catalogue):
        with open(catalogue, "wb") as file:
            file.write(get(f"{STAC}{release}/collections.parquet"))
    middle = sum(p[0] for p in points) / len(points)
    for theme, (reach, columns, where) in THEMES.items():
        target = os.path.join(out, theme + ".jsonl")
        if os.path.exists(target):
            continue
        began, dy, dx = time.time(), reach / 111320, reach / 111320 / math.cos(math.radians(middle))
        box = (min(p[1] for p in points) - dx, min(p[0] for p in points) - dy, max(p[1] for p in points) + dx, max(p[0] for p in points) + dy)
        files = [f[0] for f in db.execute("SELECT assets.aws.alternate.s3.href FROM read_parquet(?) WHERE collection = ? AND bbox.xmin < ? AND bbox.xmax > ? AND bbox.ymin < ? AND bbox.ymax > ?",
                                          [catalogue, theme, box[2], box[0], box[3], box[1]]).fetchall()]
        # A grid of cells the size of the reach: a feature is wanted when a cell it touches is one next to a point.
        db.execute("CREATE OR REPLACE TEMP TABLE wanted AS SELECT unnest(?::DOUBLE[]) AS lat, unnest(?::DOUBLE[]) AS lon", [[p[0] for p in points], [p[1] for p in points]])
        rows = db.execute(f"""
            WITH near AS (
              SELECT id, {columns}, bbox, geometry FROM read_parquet({files!r})
              WHERE bbox.xmin < {box[2]} AND bbox.xmax > {box[0]} AND bbox.ymin < {box[3]} AND bbox.ymax > {box[1]} AND {where})
            SELECT * EXCLUDE (bbox) REPLACE (ST_AsWKB(geometry) AS geometry) FROM near WHERE EXISTS (
              SELECT 1 FROM wanted WHERE bbox.xmin < lon + {dx} AND bbox.xmax > lon - {dx} AND bbox.ymin < lat + {dy} AND bbox.ymax > lat - {dy})""")
        names, count = [column[0] for column in rows.description], 0
        with open(target + ".tmp", "w", encoding="utf8") as file:
            while batch := rows.fetchmany(2000):
                for row in batch:
                    record = {k: v for k, v in zip(names, row) if v is not None and k != "geometry"}
                    shape = json.loads(shapely.to_geojson(shapely.from_wkb(bytes(row[-1]))))
                    record["type"], record["at"] = shape["type"], shape.get("coordinates")
                    file.write(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n"); count += 1
        os.replace(target + ".tmp", target)
        print(f"{theme}: {count} from {len(files)} files in {time.time() - began:.0f} s", flush=True)
    json.dump({"release": release}, open(os.path.join(out, "release.json"), "w"))


if __name__ == "__main__":
    main(*sys.argv[1:4])
