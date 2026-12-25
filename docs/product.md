# DeepHome: the product

People search for a home with filters they made up. Filters are guesses about what will make them happy, and the guess is
often wrong: someone who wants a bright home asks for big windows, but a big window that faces a wall to the north stays
dark. DeepHome works out **what would actually give you what you want, and what it costs**, from homes that exist today.

`UX_SPEC.md` and `DESIGN.md` hold the original thinking. This document replaces them where they differ.

## Why not just ask a chatbot

1. **Every home is real and available**, checked today, with a link to its publisher.
2. **It knows facts no advert states.** Hours of direct sun at the window, calculated from the buildings around it.
3. **Every wish has a price.** "A balcony costs about 410 kr a month here" comes from today's rents, not from a guess.
4. **You see and undo every assumption.** Nothing the engine believes about you is hidden.

If a feature does not serve one of these four, it does not ship.

## The engine

`src/engine`, plain TypeScript without dependencies. It runs in the browser, so every control answers at once, and on the
server for the API. The contract is `src/engine/types.ts`.

    words ──read──▶ changes ──apply──▶ brief ──decide──▶ decision ──speak──▶ reply

### Words, aims, measures

A **wish** is what someone says. An **aim** is why. A **measure** is what decides it.

| They say | The aim | What decides it | What people overlook |
| --- | --- | --- | --- |
| big windows, bright, sunny | light | hours of direct sun on that side at that floor, sky above the roofs | which way it faces and what stands in front matter more than the glass |
| quiet, soundproof, top floor | quiet | distance to big roads and rail, side of the building | the street side, not the walls |
| near downtown, central | commute | door to door minutes to where they really go | a station 5 minutes away beats a short distance |
| big, spacious | space | square metres for each person | rooms divide space, they do not add it |
| balcony, garden | outdoors | balcony, sun on it, park or water within a short walk | a park nearby can replace a balcony for less |
| high floor, view | view | sky above the roofs around it | the fourth floor in a low area sees more than the tenth among towers |
| near shops | daily | walking distance to groceries | |
| office, extra room | work | a room that can close, or size, with light and calm | |
| kids, school | family | rooms, school, park, lift for the pram, calm street | |
| dog | pets | allowed, park close by | |
| no stairs | ease | lift or low floor; for a wheelchair a lift or the street level, never a flight of stairs | |
| new, renovated | condition | year, renovation, what it costs | the premium for new is usually the largest one |
| storage | storage | published storage, size | |
| fast, short queue | soon | how it is given out and how long people waited | |
| cheap, good deal | value | total monthly cost against similar homes | rent alone hides what the trips cost |

The table lives in code as one knowledge base: words in English, Chinese, French and Swedish at least, the measure, the
score, the sentence that explains it, the question to ask at a viewing, and the better lever. The model never invents a
measure. New knowledge is a row, not a prompt.

### What a "no" means

- **A place to leave out** is a condition of its own (`notArea`), next to the places somebody wants (`area`). "Anywhere but
  Kista" hides exactly the homes that "in Kista" shows. The last word on a place counts. Work may stay where nobody wants to
  live. "Not only in Kista" and "it need not be Kista" say nothing against it.
- **"Cannot" and "not more than" set a limit.** They never raise one.
- **Income is not rent.** An amount with a word for pay on either side of it, or an amount a year or before tax, is what
  somebody earns. "No, 5200 a month" corrects what was said last (`last` in the reader's context).
- **Years in the public queue** are a condition too (`queue`): homes that similar ones needed more years for are left out.
  Only Stockholm publishes those years. Elsewhere the reply says that they rule nothing out.
- Two numbers with a comma between them stay two numbers when the second has a unit of its own.
- Another city keeps the budget when the money is the same. When it is not, the reply says that the budget starts over.

`eval/engine.ts` holds a sentence for each of these in every language.

### The budget is the centre

- `cost` is the monthly total: rent, the fees the publisher states, and what we have a sourced figure for: a transit pass in
  every city, electricity in none yet. No text may say that something is counted where its market has no figure. Estimates
  are marked as estimates and their source is shown.
- `fit` is how well a home serves the aims, 0 to 100. Three fifths are the weighted mean of every aim. The rest is the
  weighted geometric mean of what the person said themself, so a home that fails at one wish cannot make up for it with
  the others. Space and a short trip count a little for everyone, visibly, until they are removed.
- The **frontier** is the set of homes where paying less means getting less. Anything else is a worse deal by definition.
- Three picks at most: **best** (highest fit inside the budget), **value** (the knee of the frontier, where the next bit of
  fit starts to cost the most, among homes with at least four fifths of the best fit) and **stretch** (only when up to 12% more money buys at least 6 points; otherwise say
  plainly that more money buys nothing better today).
- Without a budget, show the frontier and ask for it. It is the first question unless the person already said it.

### Every condition has a cost

For each condition the engine searches again without it and reports how many homes come back and how much less the best
comparable one costs. For wishes with a price it fits a linear model on today's ordinary rents and reports the estimate
with its range. It stays silent when there are too few homes or the range crosses zero.

### Better levers

When someone names a stand-in ("big windows"), the engine keeps their aim, searches by the measure, and offers the swap
with evidence from this market. If they insist, their literal wish becomes a must. A swap is shown only when it brings
more homes, a better fit or a lower cost.

### One question at most

The engine compares the results under each reading of an unclear wish. It asks only when the answer would change the top
of the list, and it always shows results first.

### Honesty

- A fact is published, computed or unknown, and the interface shows which. Unknown never counts against a home; it lowers
  certainty and becomes a question to ask at the viewing.
- When nobody here publishes a condition, such as step-free access, it hides no home, and the reply says so and what to ask.
- A home closes at the end of its last day on the clocks of the place (`closesAt`), or earlier when its publisher says so. A
  closed home is in no count.
- A floor under the street is called that, and not street level.
- A card says each fact once. The trip to the place somebody named is always among the facts, also when it is an ordinary one.
- Publishers rarely say which way a home faces. The sun is given for each side of the building.
- No crime, ethnicity, income or similar facts about neighbours, in any market, not even on request. Say why.
- Restricted homes (students, seniors, income limits) are hidden unless the person belongs, and the count is shown.
- Where every home has an income limit (Helsinki, New York) nothing is hidden for it. The page asks for the size of the
  household and its income, and then shows only homes it may apply for. The income decides who can apply and never the order.
  It stays in the browser: the address of a search leaves it out and a sentence that contains it never goes to the model.
  When the income is outside every limit, the reply says how far the nearest one is. No button asks anybody to say something
  about themself that is not true.
- When nothing meets every condition, say how far off the nearest home is and offer that step first: "The closest is 41 min
  from KTH", with a button for 45 minutes. Dropping a condition comes second.
- Never rank by anything the publisher or DeepHome earns from.

### Questions about the open home

"How long is the queue?", "When is the last day?", "Is electricity included?", "How big is it?", "Which floor?" are answered
from the data of the home that is open (`src/engine/facts.ts`). They change nothing. What its publisher does not state is
said to be unknown, and "not listed as included" is not the same as "not included".

### Titles, labels and offers

Everything short that the engine writes for a heading, a chip or a button says at a glance what it is, in formal words, as a
noun or a verb with a noun: "Remove “Balcony”", "Raise the budget to 9 500 kr", "Include homes for students". Sentences in a
reply stay plain speech. No change is answered with silence.

### The model

`app/api/chat` uses AWS Bedrock (`src/web/bedrock.ts`) to run a broker-style adviser (`src/web/adviser.ts`). The engine reads
plain conditions at once, then the adviser converses like an experienced broker: it starts from the person's situation,
updates or compares the search through checked tools (`change_search`, `what_if`), and recommends real homes with their
drawbacks, tappable replies and a brief summary of needs (`show`). Numbers and names in each sentence are held against the
facts of the home it speaks about before anybody sees it. A hard limit is only taken when the person stated it; what follows
from their life becomes a wish. A sentence with an income or an unfair wish never reaches the model.
Access is gated by `LLM_REQUIRES_AUTH` (signed-in members only when `"true"`, or everyone within per-minute, daily and
server-wide limits). Without a key, without access, on an error or after a wait, the engine's own reader and writer answer.
The product must remain good with the model switched off.

## The interface

Conversation is the control. Homes are the stage. The stage never shows two copies of a result.

### Start

One question, one field, in the middle of an empty page. Inside the field sits the place: "Stockholm, Sweden". It opens a
list of countries and regions with the number of homes and what DeepHome can measure there. Naming a place in the sentence
works too, and so does a school that only one city has: "30 minutes to KTH" is a search in Stockholm. Companies do not count,
because people work for them everywhere.

The examples under the field are chosen by today's homes (`src/engine/examples.ts`). One that finds fewer than three is not
offered. A sentence that comes with a link (`?q=`, with `m=` for the place) stands in the field until its homes are there.

### Stage

The field turns into the capsule and the stage appears behind it.

1. **The decision**: one sentence, then the picks side by side, each with its plan drawing, total monthly cost, what it
   gives and what it costs you.
2. **The trade-off**: every home that works as a dot, cost across and fit up, with the frontier and the budget line. It is
   also a control: drag the budget line and everything follows.
3. **The list**: the rest, best first, in quiet rows. Then "nearly": homes that miss by a little and would win.

There are no photos, because publishers' photos are theirs. Every home has its **plan** instead: the real buildings around
it in black on white, its own building marked, sun and shadow drawn from the real sun. It is our signature.

### The capsule

It floats at the bottom centre, always there, always short. Capsule and panel are one surface that grows and shrinks on a
spring. What they hold lies on top at its final size and only fades, so opening never lays anything out twice. The homes
behind do not draw again when it opens, because their state is kept apart from the conversation's (`store.tsx`).

- **Resting**: the few conditions that matter most, budget first, and the number of homes. "12 000 kr · Morning sun ·
  2 rooms · 35 min to KTH · 41 homes".
- **Working**: what the engine is doing right now, with the shimmer. Real steps only.
- **Answer**: the reply to the first sentence rises from the capsule with its offers and leaves when the person goes on.
- **Waiting**: a result that nobody has looked at yet stands in it as a button, "Show 8 homes".
- **Open**: click, or just start typing. The conversation on one side, every condition in force on the other, grouped into
  budget, must have and matters, each with what it rules out and costs, each can be changed or removed. The field below.
  On a phone the two sides are tabs.

### Talk first, then look

People do not know what they want until they have said it a few times. So the conversation shapes a **draft**, and the homes
behind it stay as they are.

1. The first sentence has nothing behind it to protect. Its homes appear at once.
2. After that, every sentence, every offer taken from a reply and every control in the panel moves the draft.
3. When the draft leads to other homes, or to another order among the first twelve, it becomes a **result**: a card in the
   conversation with the number of homes, the one that leads, its drawing and a button. A change that keeps the list says so
   and asks for nothing. A draft without any home offers the smallest step that brings some back.
4. Only pressing the button changes the stage. The panel folds into the capsule and the page starts at the top.

Controls on the stage itself (the budget line in the chart, a better lever, the place in the header) answer where they stand.

The list is changed in place, never appended. Homes that stay glide to their new position, homes that leave fade, new ones
are marked new. One line above says what changed and why: "3 new, 8 gone. The best one changed because it gets evening sun."

### Going back

Every result stays in the conversation as a small button: what was asked, how many homes, from which price. Pressing it puts
that search back on the stage, and the next sentence continues from there. A mark in the capsule leads back to the latest
one. The browser's back button does the same, because each shown result has its own address. Several moves of the controls in
a row are one result, and moving them back again removes it.

### A home

Opens over the stage with its own address. The plan is large and alive: drag the hour, choose the season, see the shadows
move. Then the monthly cost taken apart, how it serves each aim with its evidence, how it compares with the best one, what
to ask at the viewing, how it is given out and the link to the publisher. The capsule stays, and "this one" means this home.

### Signing in

A dialog over whatever page somebody is on, never a page of its own, so nothing they were doing is lost. Saving a home opens
it, and the home is saved once they are in. `?signin=in|up|key|newKey|password|failed` opens it from an e-mail or an old link
(`lib/account-navigation.ts`), and `/login` only sends people on.

### Languages and themes

English, Simplified and Traditional Chinese, French and Spanish, in the interface (`src/messages`), in what the engine says and
in what it understands (`src/engine`, `src/i18n`). The first visit follows the browser, a choice is kept in the `lang` cookie,
and a sentence is answered in the language it was written in. Money, sizes and names follow the place, so they match the
listing. A missing text is a type error, and `tests/messages.test.ts` calls every one of them. Terms are in `glossary.md`.

Light or dark follows the system until somebody picks. Picking what the system has goes back to following it.

## Look

Black and white. BoardUI is the base and Beautiful UI adds what it lacks for conversation. See `design-system.md`.

## Rules for the code

- This repository is public. Only MIT-licensed BoardUI components (the free ones) and Beautiful UI (MIT) may be in it,
  with a note of their origin at the top of the file. **Never BoardUI Pro source.**
- No keys, no private data, no publisher photographs or texts. Facts and links only.
- Use the real components and remove what is not needed. Do not rebuild a lookalike.
