# Deephome

[Open Deephome](https://app.deephome.ca) · [中文](./README.zh-CN.md)

Search Canadian housing in everyday language, inspect the publisher's evidence, and save properties to your account. The public catalog combines advertised rentals, municipal sales and housing directories. Directory buildings have a distinct status because a building directory does not report vacancies.

## Try a search

- `Two bedrooms under $1,600 in Edmonton` checks published rent and available layouts.
- `Co-ops near transit in Toronto` matches housing co-ops with a rapid-transit station within one kilometre. Each match names the station and gives its straight-line distance.
- `Near Queen Elizabeth Park in Vancouver` measures distance to the named location in the municipal parks dataset.
- `多伦多两房靠近地铁` combines location, a two-bedroom layout and the transit preference.

Use the status and amenity filters to refine results. Source links, record dates, eligibility, and published price units travel with the property. Register with email and password, or create a private account with a randomly issued sign-in key. The key works across devices and must be kept in a password manager. Both account types use Supabase Auth and row-level security for saved properties.

## Development

The navigation wordmark, favicon, social image, and mint palette come from the [DeepHome brand website](https://github.com/VanillaCoca/deephome-website/tree/0916e2071552fc24487734324e8e44e671c4ca64/assets).

Use Node.js 22 or 24. Run `npm ci`, then `npm run dev`. Copy the public URL and publishable key of your Supabase project into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Apply the migrations in `supabase/migrations` and allow your site's `/auth/callback` redirect in Supabase Auth. The search catalog works without service credentials.

For the optional private-account flow, deploy the included `private-signup` Supabase Edge Function after applying the database migrations. It uses managed server-side Auth credentials to issue a private account, with atomic limits on account creation. The browser signs in through the regular password endpoint using credentials derived from the private key.

Run `npm test`, `npm run typecheck`, and `npm run build` before publishing. The original intent-engine experiments and their sample fixtures remain available under the `demo` and `eval` scripts.

## Catalog and search

The production search service is `src/catalog/search.ts`. It translates English, Chinese and French housing phrases into budget, tenure, layout, feature and location conditions. Preferences such as “ideally with parking” change ranking. Results explain which reported feature or measured distance satisfied the query. Unpublished prices and missing features never satisfy a corresponding price cap or required feature. Where a record publishes a price for each layout, one layout has to meet both the size and the budget.

`src/catalog/interpret.ts` also returns `spans`: the words of the original sentence it understood, which the pages mark. `src/catalog/relax.ts` finds the single condition to drop when no home is available, and `src/catalog/wishes.ts` chooses the objects on the home page (a bed, a dog, a car…) that an available home can answer that day. Both run every search they offer, so neither starts one that cannot succeed.

`GET /api/search` accepts `q`, `status` (`for-rent`, `for-sale`, `waitlist` or `housing-directory`), `city`, `feature`, `minBeds`, `maxPrice`, `sort`, `offset` and `limit`, and can be read from any origin. `total` covers every kind of record: use `availableCount` for homes someone can move into and `waitlistCount` for waiting lists. `statusCounts` counts records by tenure, waiting lists included. `GET /api/listing/{id}` returns one current source record. The server-rendered pages and API call the same search function.

Install the pinned Python dependencies with `python -m pip install -r scripts/catalog/requirements.txt`, then run `python scripts/catalog/refresh.py` to refresh the property snapshot. Run `python scripts/refresh-places.py` to rebuild the Toronto and Vancouver proximity index. Both write the final snapshot only after validation. The public [data and photography page](https://app.deephome.ca/sources) links to publishers and licences.
