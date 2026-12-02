# Housing catalogue

The production search uses the committed, validated snapshot in `src/catalog/properties.json`. To rebuild it with Python 3.11, run:

```sh
python -m pip install -r scripts/catalog/requirements.txt
python scripts/catalog/refresh.py
python scripts/catalog/validate.py
```

The scheduled GitHub Actions workflow runs daily at 08:27 UTC. It fetches public source records, validates the complete candidate snapshot and replaces the file atomically. A successful source can remove a withdrawn offer immediately. If a provider fails, the scheduled run preserves that source's previous check dates, publishes updates from healthy sources and reports a failed workflow check. A push race leaves the remote branch untouched.

The Housing Trust of Nova Scotia's public availability tables returned an HTTP error from the hosted runner. The workflow carries forward the original check dates and expiries and retries the publisher's normal public listing shortly before expiry. After all verifications expire, the runner checks again on Sundays. A successful recheck restores updated coverage. When access is denied, expired offers are removed and the job summary reports the original verification date and next expiry. The full refresh command above can also verify these offers from a network served by the publisher. Other automatic source errors still fail the workflow.

Every active rental has a maximum five-day lifetime after verification. A sale has a ten-day lifetime. Tenders can expire earlier at the published local closing time. The application applies these UTC cutoffs at read time. Manually checked Vancouver rental advertisements in `verified-offers.json` additionally require a review date. Review the official page before renewing them. Housing-directory records represent buildings and never imply a unit is available.

## Sources and reuse

* Toronto’s subsidized housing and neighbourhood boundaries contain information licensed under the [Open Government Licence – Toronto](https://open.toronto.ca/open-data-licence/). [Buildings](https://open.toronto.ca/dataset/subsidized-housing-listings/) · [Neighbourhoods](https://open.toronto.ca/dataset/neighbourhoods/)
* Vancouver’s completed non-market housing and local area boundaries contain information licensed under the [Open Government Licence – Vancouver](https://opendata.vancouver.ca/pages/licence/). [Buildings](https://opendata.vancouver.ca/explore/dataset/non-market-housing/) · [Boundaries](https://opendata.vancouver.ca/explore/dataset/local-area-boundary/)
* Winnipeg address coordinates contain information licensed under the [Open Government Licence – Winnipeg](https://data.winnipeg.ca/open-data-licence). [Addresses](https://data.winnipeg.ca/City-Planning/Addresses/cam2-ii3u)
* Active advertisements are attributed factual extracts from [HomeEd](https://myhomeed.ca/edmonton-rental-search/), [OMHM](https://www.omhm.qc.ca/en/submit-application/available-housing), [The Housing Trust of Nova Scotia](https://rentals.housingtrustns.ca/searchlisting), [Saskatoon Land](https://www.saskatoon.ca/business-development/land-development/infill-and-tax-title), [Winnipeg Real Estate](https://www.winnipeg.ca/building-development/doing-business-city/city-property/property-sale) and the [City of Vancouver](https://vancouver.ca/people-programs/finding-rental-housing.aspx). Each offer links to its publisher. No publisher photographs, floor plans or marketing text are redistributed from those advertisements.
* Exact-property photographs have individual Creative Commons licences and credits in `src/catalog/photo-credits.json`. The local copies are resized WebP derivatives distributed under the stated licences.

Monthly rent is recorded per available layout. Deposits, household-income thresholds and personalized after-credit rates are excluded from asking-price fields. An unpriced property retains a null price. The catalogue does not include a nationwide MLS feed.
