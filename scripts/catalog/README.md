# Housing catalogue

The production search uses the committed, validated snapshot in `src/catalog/properties.json`. To rebuild it with Python 3.11, run:

```sh
python -m pip install -r scripts/catalog/requirements.txt
python scripts/catalog/refresh.py
python scripts/catalog/validate.py
```

The scheduled GitHub Actions workflow runs daily at 08:27 UTC. It fetches public source records, validates the complete candidate snapshot and replaces the file atomically. A successful source can remove a withdrawn offer immediately. A push race leaves the remote branch untouched.

If a provider fails, the scheduled run keeps that source's records with their previous check dates and publishes updates from healthy sources. `refresh.py` then decides how serious the outage is:

* While the source still has verified records, the job passes. The job summary carries a warning with the error, the last check date and the time after which the job will fail.
* Once a source is failing and one kind of record it supplies, rentals or sales, has none left, the job fails every day until the source recovers or is removed. Updates from healthy sources are published first. A source that had no offers before the outage counts the same way, because an empty result cannot be confirmed.
* The job also fails when every source fails, and when the snapshot does not pass validation. The published file is then left as it was.

Directory records have no expiry, so an outage of the Toronto or Vancouver registry stays a warning.

The Housing Trust of Nova Scotia's public availability tables returned an HTTP error from the hosted runner. The workflow carries forward the original check dates and expiries and retries the publisher's normal public listing shortly before expiry. After all verifications expire, the runner checks again on Sundays. A successful recheck restores updated coverage. When access is denied, expired offers are removed and the job summary reports the original verification date and next expiry. The full refresh command above can also verify these offers from a network served by the publisher. Other errors from this source follow the rules above.

Every active rental has a maximum five-day lifetime after verification. A sale has a ten-day lifetime. Tenders can expire earlier at the published local closing time, and Metrolist homes at the end of their application deadline in UTC. The application applies these UTC cutoffs at read time. Manually checked Vancouver rental advertisements in `verified-offers.json` additionally require a review date. Review the official page before renewing them. Housing-directory records represent buildings and never imply a unit is available.

## Boston records

The importer is finished but switched off: enable the `boston` line in `SOURCES` in `refresh.py` once the City has confirmed that its feed may be shown here.

The City of Boston's Metrolist feed covers homes across Greater Boston, nearly all of them income-restricted. It needs no key and one request returns every listing. These records use a few fields that other records leave out:

* `country` is `US` and `currency` is `USD`. A record without them is Canadian and priced in Canadian dollars. `province` holds the state code.
* `availability` is `available` for homes offered first come, first served or by lottery, and `waitlist` for a waiting list, which is not a vacancy.
* `incomeRestricted` is `true` when the feed says so. It is never set to `false`.
* `applyBy` is the last day to apply.

There is one record for each development and tenure, with every bedroom layout. A development that offers both a vacancy and a waitlist gets a record for each. `price` is the lowest published price across all layouts, so a larger layout can cost more. See `layouts` below. When the City lists a development twice, the price, deadline and link come from the cheapest listing, and the record expires at the earliest deadline. The feed has no coordinates, photographs or unit sizes, and none are filled in. A home without a published rent has a null price and says so in its features.

## Prices per layout

`layouts` is an optional list with one `{"bedrooms", "price"}` entry for each bedroom count, sorted by `bedrooms`. Its `price` is the lowest one published for that count, or null when that layout has none. When the field is present, `bedrooms` repeats the same counts and the record's `price` is the lowest price in the list. A search that combines bedrooms with a budget should compare the budget with the matching layout.

Boston, HomeEd and the Housing Trust of Nova Scotia publish a price for each layout. HomeEd and the trust get a separate record for each floor plan, so their list has one entry. The field is left out when no layout has a price, when a home without a bedroom count has the lowest one, and for every other source.

## Sources and reuse

* Toronto’s subsidized housing and neighbourhood boundaries contain information licensed under the [Open Government Licence – Toronto](https://open.toronto.ca/open-data-licence/). [Buildings](https://open.toronto.ca/dataset/subsidized-housing-listings/) · [Neighbourhoods](https://open.toronto.ca/dataset/neighbourhoods/)
* Vancouver’s completed non-market housing and local area boundaries contain information licensed under the [Open Government Licence – Vancouver](https://opendata.vancouver.ca/pages/licence/). [Buildings](https://opendata.vancouver.ca/explore/dataset/non-market-housing/) · [Boundaries](https://opendata.vancouver.ca/explore/dataset/local-area-boundary/)
* Winnipeg address coordinates contain information licensed under the [Open Government Licence – Winnipeg](https://data.winnipeg.ca/open-data-licence). [Addresses](https://data.winnipeg.ca/City-Planning/Addresses/cam2-ii3u)
* Active advertisements are attributed factual extracts from [HomeEd](https://myhomeed.ca/edmonton-rental-search/), [OMHM](https://www.omhm.qc.ca/en/submit-application/available-housing), [The Housing Trust of Nova Scotia](https://rentals.housingtrustns.ca/searchlisting), [Saskatoon Land](https://www.saskatoon.ca/business-development/land-development/infill-and-tax-title), [Winnipeg Real Estate](https://www.winnipeg.ca/building-development/doing-business-city/city-property/property-sale) and the [City of Vancouver](https://vancouver.ca/people-programs/finding-rental-housing.aspx). Each offer links to its publisher. No publisher photographs, floor plans or marketing text are redistributed from those advertisements.
* Boston homes are factual extracts from the City of Boston's [Metrolist](https://www.boston.gov/metrolist) feed. Each links to its own Metrolist page. The City's [terms of use](https://www.boston.gov/government/cabinets/innovation-and-technology/terms-use-and-privacy-policy-city-boston-digital) expect its information to appear on other sites. They forbid implying endorsement by the City or using its seal, and they ask API users to avoid excessive requests. We found no separate open data licence for this feed.
* Exact-property photographs have individual Creative Commons licences and credits in `src/catalog/photo-credits.json`. The local copies are resized WebP derivatives distributed under the stated licences.

Monthly rent is recorded per available layout, except for Boston as described above. Deposits, household-income thresholds and personalized after-credit rates are excluded from asking-price fields. An unpriced property retains a null price. The catalogue does not include a nationwide MLS feed.
