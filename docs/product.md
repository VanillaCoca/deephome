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
| no stairs | ease | lift or low floor | |
| new, renovated | condition | year, renovation, what it costs | the premium for new is usually the largest one |
| storage | storage | published storage, size | |
| fast, short queue | soon | how it is given out and how long people waited | |
| cheap, good deal | value | total monthly cost against similar homes | rent alone hides power and travel |

The table lives in code as one knowledge base: words in English, Chinese, French and Swedish at least, the measure, the
score, the sentence that explains it, the question to ask at a viewing, and the better lever. The model never invents a
measure. New knowledge is a row, not a prompt.

### The budget is the centre

- `cost` is the monthly total: rent plus the fees and living costs it leaves out. Estimates are marked as estimates and
  their source is shown.
- `fit` is how well a home serves the aims, 0 to 100. Three fifths are the weighted mean of every aim. The rest is the
  weighted geometric mean of what the person said themself, so a home that fails at one wish cannot make up for it with
  the others. Space and a short trip count a little for everyone, visibly, until they are removed.
- The **frontier** is the set of homes where paying less means getting less. Anything else is a worse deal by definition.
- Three picks at most: **best** (highest fit inside the budget), **value** (the knee of the frontier, where the next bit of
  fit starts to cost the most) and **stretch** (only when up to 12% more money buys at least 6 points; otherwise say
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
- Publishers rarely say which way a home faces. The sun is given for each side of the building.
- No crime, ethnicity, income or similar facts about neighbours, in any market, not even on request. Say why.
- Restricted homes (students, seniors, income limits) are hidden unless the person belongs, and the count is shown.
- Where every home has an income limit (Helsinki, New York) nothing is hidden for it. The page asks for the size of the
  household and its income, and then shows only homes it may apply for. The income decides who can apply and never the order.
  It stays in the browser: the address of a search leaves it out and a sentence that contains it never goes to the model.
- When nothing meets every condition, say how far off the nearest home is and offer that step first: "The closest is 41 min
  from KTH", with a button for 45 minutes. Dropping a condition comes second.
- Never rank by anything the publisher or DeepHome earns from.

### The model

`app/api/chat` keeps the existing Bedrock client (`src/web/bedrock.ts`). The model has two jobs: turn a sentence the reader
does not fully understand into `Change[]` through one tool, and write two or three sentences from the decision. It gets the
numbers from the decision and may not add any. Without a key, without a signed-in person, on an error or after a short
wait, the engine's own reader and writer answer. The product must be good with the model switched off.

## The interface

Conversation is the control. Homes are the stage. The stage never shows two copies of a result.

### Start

One question, one field, in the middle of an empty page. Inside the field sits the place: "Stockholm, Sweden". It opens a
list of countries and regions with the number of homes and what DeepHome can measure there. Naming a place in the sentence
works too.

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

It floats at the bottom centre, always there, always short.

- **Resting**: the few conditions that matter most, budget first, and the number of homes. "12 000 kr · Morning sun ·
  2 rooms · 35 min to KTH · 41 homes".
- **Thinking**: what the engine is doing right now, with the shimmer. Real steps only.
- **Answer**: the reply rises from the capsule with its offers and leaves when the person goes on.
- **Open**: click, or just start typing, and it grows into a panel. Top: every condition in force, grouped into budget,
  must have and matters, each with what it rules out and costs, each can be changed or removed. Below: the conversation.
  Bottom: the field.

On a phone the same thing is a sheet from the bottom edge.

### What happens to the list

The list is changed in place, never appended. Homes that stay glide to their new position, homes that leave fade, new ones
are marked new until the next change. One line above says what changed and why: "3 new, 8 gone. The best one changed
because it gets evening sun." The page keeps its place unless the person sent a new sentence.

### Going back

Every change to the brief is a **version**, whether it came from words or from a control. The conversation keeps a
**receipt** for each: what changed, how many homes, from which price. A receipt is a pointer, not a copy. Clicking it puts
that version back on the stage and the capsule says "Viewing an earlier search", with "Return to latest". Writing from there
continues from that version, and nothing is lost. The browser's back button does the same, because each version has its own
address. Small moves of one control in a row become one version.

### A home

Opens over the stage with its own address. The plan is large and alive: drag the hour, choose the season, see the shadows
move. Then the monthly cost taken apart, how it serves each aim with its evidence, how it compares with the best one, what
to ask at the viewing, how it is given out and the link to the publisher. The capsule stays, and "this one" means this home.

## Look

Black and white. BoardUI is the base and Beautiful UI adds what it lacks for conversation. See `design-system.md`.

## Rules for the code

- This repository is public. Only MIT-licensed BoardUI components (the free ones) and Beautiful UI (MIT) may be in it,
  with a note of their origin at the top of the file. **Never BoardUI Pro source.**
- No keys, no private data, no publisher photographs or texts. Facts and links only.
- Use the real components and remove what is not needed. Do not rebuild a lookalike.
