# Market data

Builds `public/markets`: the homes that are open today in each market, the plan of the buildings around each one, and the
facts of its address. The contract is `src/engine/types.ts`.

```sh
python -m pip install -r scripts/markets/requirements.txt
npx tsx scripts/markets/build.ts                 # every market, one after the other
npx tsx scripts/markets/build.ts helsinki        # one market
npx tsx --test tests/markets.test.ts
```

| File | What it holds |
| --- | --- |
| `index.json` | every market with open homes: places, costs of living, measures, number of homes |
| `<id>.json` | the market and its homes with their measures |
| `<id>-plans.json` | one plan for each address whose building is on the map |
| `<id>-addresses.json` | door to door minutes from each address to the centre and to every named place |

## What happens every day

1. **Read.** One adapter in `sources/` asks one publisher. Homes past their deadline are dropped.
2. **Look up.** Only a new address, or a floor nobody has asked about at a known address, needs the map. Everything else is
   taken from yesterday's files. Light and travel are worked out again every time, because they need nothing from outside.
3. **Check** (`validate.ts`). Coordinates inside the market, plausible rents and sizes, unique ids, a plan for most homes.
   A market that fails keeps yesterday's files.
4. **Write**, each file in one step.

When a source fails, yesterday's homes that are still open stay, with their old check time. Homes without a deadline
last seven days after the last good check. A source that suddenly returns less than a quarter of the homes still open counts
as failed. The job turns red only when a market fails its checks or has no open home left. Otherwise the job summary carries
a warning.

Overture Maps is asked first. When it does not answer and there are at most 60 new addresses, `overpass.ts` asks
OpenStreetMap instead. When both fail, new homes appear without the facts that need a map and get them the next day.

After changing a formula or for a new Overture release, run with `--again`, or start the workflow by hand with that option.

## Adding a market

1. Find a publisher whose terms and `robots.txt` allow it. Write down both here.
2. Write `sources/<id>.ts`: return the homes with their published facts. A fact that is not published is `null` or absent.
3. Write `places/<id>.ts`: 40 to 150 places people say, with other spellings.
4. Add the market to `markets.ts`: box, plausible rents, usual heights, shop and school names, timetable feeds.
5. `npx tsx scripts/markets/travel.ts <id> <folder for downloads>`, then `build.ts <id>`. Look at some plans.

While working, `--saved=<folder>` keeps the publisher's answers and never asks for the same one twice, and `--raw=<folder>`
does the same for map features.

## Sources of homes

Rules for all: one refresh a day, one request at a time with at least a second between them, a plain name in the
User-Agent, and no login. A 401, 403, 429 or a challenge page ends the reading for the day. Facts and links only: no
photographs, floor plans or descriptions.

"No terms found" means that we looked and found none. It is not permission.

| Market | Publisher and requests | Terms as found, 22 December 2026 |
| --- | --- | --- |
| Stockholm | Bostadsförmedlingen i Stockholm. One `GET bostad.stockholm.se/AllaAnnonser/` | No `robots.txt`, no terms of reuse found |
| Helsinki | A-Kruunu Oy. Two `POST` to `a-kruunu-markkinointihaku.etampuuri.fi/AkruunuApi/api/kohde/` (`filter`, `filterGeocodes`), one `GET …/id/<building>` for a building with new homes | No `robots.txt` on that host, no terms of reuse found |
| New York | NYC open data `vy5i-a666` for the open lotteries. One `GET …/LotteryConfig/GetAdvertisement4Rent?lotteryid=` to NYC Housing Connect for a new lottery | Open data: no restrictions. The rents: the general nyc.gov terms, which reserve all rights. On 22 December the open data host answered our program with a 403, so this market may stop renewing |
| Uppsala | Uppsala Bostadsförmedling. One `POST www.bostad.uppsala.se/mypages/api` for the list, one for the floors of up to 25 new homes | No `robots.txt`, no terms of reuse found |
| Gothenburg | Boplats Väst. One `GET boplats.se/sok?types=1hand`, one page for a new home | No `robots.txt`, no terms of reuse found |
| Edmonton | HomeEd, read from `src/catalog/properties.json`. No request | See `scripts/catalog/README.md` |

What each one leaves out:

- **Stockholm** does not say what the rent includes, so nothing is assumed. Adverts for a whole building show a range
  instead of a home and are left out. A missing balcony is unknown, not a no.
- **Helsinki** gives homes by need, below an income limit: 3,540 euros a month for one person and 2,480 more for each
  further adult ([A-Kruunu](https://www.a-kruunu.fi/hakijalle/tietoa-asunnon-hakemisesta)). The Finnish first floor is
  at street level, so floors are one lower here. Water is not in the rent, and the source does not say who pays for heating.
- **New York**: a home is one layout at one income band. No size, floor or unit is published. The City's open data lists fewer
  lotteries than its own site.
- **Uppsala**: "Bostad Direkt" homes are also given out by queue time, so they are not marked as quick. The difference is that
  one keeps the time. `includes` is read from the landlord's line about the rent, and only from a plain "ingår" or "inkl".
- **Gothenburg**: what the rent includes, the features and the lowest income come from the home's page.
- **Edmonton**: no floor. Charges that the advert adds to the rent are in `fees`.

## Maps

Buildings, streets, railways, parks, water, shops, schools and gyms come from [Overture Maps](https://overturemaps.org/),
read directly from its public storage without a key. Overture keeps only its last releases there, so `overture.py` asks for the
newest one.

### The plan

A square of 220 metres around the published coordinate.

- **The home's building** is the nearest outline that is at least 60 m², high enough for the floor on offer and at most 25
  metres away (5 in New York). A building too small for the homes on offer is not the home's: the map still shows what stood
  there before. Without a match there is no plan, no sun and no sky.
- **Heights**: the published height, else published floors times three metres. Otherwise the median of at least three known
  buildings of the same kind within 150 metres, then within 600, then the usual height for the market. These last ones are marked
  `a: 1`. A home on the sixth floor proves that its building has six floors.
- Outlines are simplified by at most half a metre. A courtyard is joined to the outside by a slit without width, so that its
  walls count as walls. Do not stroke outlines.

Weak points: new buildings are often missing. Hills are not in the data. Balconies, trees and roof shapes are ignored. Only what
stands inside the square casts a shadow, so low winter sun is a little too generous.

## Measures

**Sun** and **sky** come from `src/sun`, the same code that draws the plan. When no floor is published they are for the middle of
the building and marked as assumed.

**Noise**, 0 to 1. Each road and railway above ground within 700 metres gets an ordinary day and night level ten metres away:
motorway 78 dB, trunk 75, primary 70, secondary 66, tertiary 61, residential street 52, railway 71, metro 66, tram 62. The level
falls by 4.5 dB each time the distance doubles, counted from the nearest wall and the height of the window. A building in between
takes off 10 dB, or 3 when the window looks over it. The sources are added as sound adds. 45 dB is 0 and 75 dB is 1. It is for
the side that hears the most. Weak points: the kind of road stands in for its traffic, and speed, barriers, hills, aircraft,
bars and the quiet side of the building are missing. It orders homes, it does not replace an official noise map.

**Transit** is door to door by public timetable on an ordinary Tuesday morning. For each of seven arrival times between 8:00
and 9:00, `travel.ts` finds the latest moment to leave, and keeps the median. A bus that comes once an hour therefore costs its
wait. Walking is 70 metres a minute over 1.25 times the straight distance, plus three minutes between street and platform at
a metro or railway station, and two minutes or more for a change. The stop shown is the one that this journey uses, which is not
always the nearest. Weak points: hills, rivers without a bridge, delays and crowded trains. The tables are in `travel/`, made
by hand when timetables change: usually June, August and December.

`calibrate.ts` compares them with SL's own journey planner. See the results below.

**Grocery, gym, school, park and water** are the nearest one within about two kilometres, at 1.25 times the straight distance.
Park and water are measured to their edge. The open list of places is untidy, so names decide: known supermarket chains, names
with a word for school or gym. Weak points: a new or an independent shop can be missing, a closed one can remain, and a park or
a lake without a name does not count. A school nearby is not the school a child is assigned to.

**Cost of living** (`market.living`) holds the monthly transit pass with its source. No tenant electricity figure per square metre
from an official source was found, so there is none.

### Calibration

Stockholm, 22 and 23 December 2026, for arrivals between 8:00 and 9:00 on 19 January 2027, both from the home's coordinate to the
one of T-Centralen:

| | Homes | Mean error | Mean size | Median size | Worst |
| --- | --- | --- | --- | --- | --- |
| Used to set the walking pace and the platform time | 12 | -2.7 min | 3.5 min | 4 min | 8 min |
| Not used before, a check | 10 | -0.9 min | 3.1 min | 2 min | 9 min |

The worst ones are bus journeys from Nacka with a change at Slussen, where we are too fast. The other markets use the same
settings and have not been compared with a journey planner, because the ones we know need a key.

## Licences

Say these on `/sources`:

- © OpenStreetMap contributors, Overture Maps Foundation. Buildings, transportation, land use and water are under the
  [ODbL](https://opendatacommons.org/licenses/odbl/). Places are under [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/) and
  others, listed at [docs.overturemaps.org/attribution](https://docs.overturemaps.org/attribution/). The plans and distances are
  derived from this database, so they can be reused under the ODbL.
- Stockholm, Uppsala, Gothenburg timetables: GTFS Regional by Samtrafiken i Sverige AB, through Trafiklab and the
  [Mobility Database](https://mobilitydatabase.org/). CC0 1.0. Trafiklab gives the feed to people with a key. The copy needs
  none, and it is used only by hand, not by the daily job. A free Trafiklab key would be the cleaner way.
- Helsinki timetable: © HSL 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- New York timetable: Metropolitan Transportation Authority, under its
  [data feed terms](https://www.mta.info/developers/terms-and-conditions). Do not say or suggest that MTA licenses
  DeepHome or that the times are exact.
- Edmonton timetable: City of Edmonton, under its
  [open data terms](https://data.edmonton.ca/stories/s/City-of-Edmonton-Open-Data-Terms-of-Use/msh8-if28/).
