# Deephome

[Open Deephome](https://deephome.vercel.app) · [中文](./README.zh-CN.md)

Search Canadian housing in everyday language, inspect the publisher's evidence, and save properties to your account. The public catalog combines advertised rentals, municipal sales and housing directories. Directory buildings have a distinct status because a building directory does not report vacancies.

## Try a search

- `Two bedrooms under $1,600 in Edmonton` checks published rent and available layouts.
- `Co-ops near transit in Toronto` matches housing co-ops with a rapid-transit station within one kilometre. Each match names the station and gives its straight-line distance.
- `Near Queen Elizabeth Park in Vancouver` measures distance to the named location in the municipal parks dataset.
- `多伦多两房靠近地铁` combines location, a two-bedroom layout and the transit preference.

Use the status and amenity filters to refine results. Source links, record dates, eligibility, and published price units travel with the property. Email accounts and private saved properties use Supabase Auth and row-level security.

## Development

Use Node.js 22 or 24. Run `npm ci`, then `npm run dev`. Copy the public URL and publishable key of your Supabase project into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Apply the migrations in `supabase/migrations` and allow your site's `/auth/callback` redirect in Supabase Auth. The search catalog works without service credentials.

Run `npm test`, `npm run typecheck`, and `npm run build` before publishing. The original intent-engine experiments and their sample fixtures remain available under the `demo` and `eval` scripts.

## Catalog and search

The production search service is `src/catalog/search.ts`. It translates English and Chinese housing phrases into budget, tenure, layout, feature and location conditions. Preferences such as “ideally with parking” change ranking. Results explain which reported feature or measured distance satisfied the query. Unpublished prices and missing features never satisfy a corresponding price cap or required feature.

`GET /api/search` accepts `q`, `status`, `city`, `feature`, `minBeds`, `maxPrice`, `sort`, `offset` and `limit`. `GET /api/listing/{id}` returns one current source record. The server-rendered pages and API call the same search function.

Install the pinned Python dependencies with `python -m pip install -r scripts/catalog/requirements.txt`, then run `python scripts/catalog/refresh.py` to refresh the property snapshot. Run `python scripts/refresh-places.py` to rebuild the Toronto and Vancouver proximity index. Both write the final snapshot only after validation. The public [data and photography page](https://deephome.vercel.app/sources) links to publishers and licences.
