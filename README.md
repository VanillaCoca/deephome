# DeepHome

[Open DeepHome](https://app.deephome.ca) · [中文](./README.zh-CN.md)

Say what you want from a home. DeepHome works out what would really give you that, what it costs, and which homes available today have it.

People search with filters that are guesses. Someone who wants a bright home asks for big windows, but a big window on the dark side stays dark. DeepHome reads the wish behind the words, measures it, and weighs everything against the budget.

## Try it

- `Big windows, 2 rooms, under 12 000 kr` is ranked by hours of direct sun on each side of the building.
- `Quiet, and 30 minutes to KTH` uses distance to big roads and rail, and real timetables for a weekday morning.
- `两个人和一只狗，想要阳台，预算一万五` works the same way.
- `What does a balcony cost?` is answered from today's rents, or not at all when the data cannot tell.

Talk as long as you like: the homes stay as they are until there is another list, and then a button shows it. Every condition shows how many homes it rules out, and every result stays in the conversation, so you can go back to it. DeepHome speaks and understands English, Simplified and Traditional Chinese, French and Spanish. Homes come from public housing agencies and city programmes in several countries, with a link to the publisher and the date of the last check. The [sources page](https://app.deephome.ca/sources) explains each source and calculation.

## Development

Use Node.js 22 or 24. Run `npm ci`, then `npm run dev`. Search needs no key and no server: the engine runs in the browser on the files in `public/markets`.

For accounts, copy the public URL and publishable key of your Supabase project into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Apply the migrations in `supabase/migrations` and allow your site's `/auth/callback` redirect in Supabase Auth. For private accounts, deploy the included `private-signup` Edge Function after the migrations.

For the optional broker-style adviser model, set `AWS_BEDROCK_API_KEY` (or `AWS_BEARER_TOKEN_BEDROCK`) and `AWS_REGION`, and `BEDROCK_MODEL_ID` to change the model. Set `LLM_REQUIRES_AUTH=true` to limit it to signed-in people (otherwise it runs for all visitors within `LLM_DAILY_LIMIT` and `LLM_TOTAL_LIMIT`). The adviser changes the search through checked tools. Numbers and names are held against the engine's data, home by home, before anybody sees them. Without the model the engine reads and answers everything itself.

For street view on the page of a home, set `NEXT_PUBLIC_GOOGLE_MAPS_KEY` to a Google Maps Embed API key that is restricted to your own site. It appears only for homes with a checked panorama (`streetView` in the market files), and Google is contacted only after somebody chooses it. Without a key the page shows the plan of the buildings around the home.

To try the search with the listings of [Repliers](https://repliers.com/), set `REPLIERS_API_KEY` and `SAMPLE_MARKETS=true` on the server. Both are needed. The place menu then has every state and city that the key gives access to, below the real markets: a sample key has homes in the United States only. Nobody can rent or buy these homes, and every page with them says so. They are fetched when somebody asks and stay in memory for ten minutes, never in a file. `npx tsx scripts/repliers-check.ts` tells what a key gives access to, in numbers only.

Run `npm run typecheck`, `npm test` and `npm run build` before publishing. `npx tsx eval/engine.ts` measures how well sentences are read, compares the engine with plain filters, and times it.

## Where things are

| Path | What it holds |
| --- | --- |
| `docs/product.md` | What the product does and why. Start here |
| `docs/design-system.md` | How it looks and moves |
| `src/engine` | Words to a brief, a brief to a decision. `types.ts` is the contract between data, engine and interface |
| `src/messages`, `src/i18n` | Every word of the interface in five languages. A missing one does not compile |
| `src/sun` | Where the sun is, what stands in front of it, and the hours each side of a building gets |
| `scripts/markets` | The daily job that builds one file per region. Its README explains how to add one |
| `public/markets` | The homes, what was measured around them, travel times, and the drawings of their blocks |
| `components/search`, `components/plan` | The interface and the drawings |
| `components/base`, `components/application`, `components/foundations`, `styles` | [BoardUI](https://www.boardui.com) free components, MIT |
| `components/beautiful` | Components from [Beautiful UI](https://www.beautifului.dev), MIT |
| `src/catalog`, `scripts/catalog` | The first Canadian catalogue and its daily job. It feeds the Edmonton region, old saved homes and `GET /api/search` |

`src/intentEngine.ts` and the files beside it are the first experiments. The `demo` and `eval` scripts still run them.

## API

`GET /api/search` searches the Canadian catalogue: `q`, `status` (`for-rent`, `for-sale`, `waitlist` or `housing-directory`), `city`, `feature`, `minBeds`, `maxPrice`, `sort`, `offset` and `limit`. It can be read from any origin. `POST /api/chat` takes a sentence and a brief and answers with one JSON event per line, as described by `ChatEvent` in `src/engine/types.ts`.
