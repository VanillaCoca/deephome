# DeepHome design system

Shared by `deephome-website` and this app. Change it in both places together.

## The idea

People describe a home in a sentence. DeepHome shows which words it understood and which homes satisfy them.
So the interface has two voices:

- **A person's words** are set in the serif (Newsreader): the search sentence, page titles, empty states.
- **Facts** are set in the sans (Instrument Sans): prices, addresses, counts, sources, controls.

**Mint green is the main colour.** The first screen of each home page is one flat mint field from edge to edge,
with ink type and a white composer on it. Everything after it is quiet paper, so mint always means "DeepHome speaks here":

- the opening field, and one closing field on the website. The sentence and the composer stand in its middle, like the first page of an AI assistant;
- primary buttons and the send button (on a mint field they are ink instead);
- the **mark**, a flat highlight behind the words that were understood (0.08em 0.2em padding, 0.2em radius,
  `box-decoration-break: clone`). On a mint field the mark is white.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#fbfbf9` | page ground |
| `--paper-2` | `#f2f4ef` | quiet panels, inputs at rest, hover |
| `--paper-3` | `#e5e9e1` | pressed, skeletons |
| `--ink` | `#16201b` | all running text, on paper and on mint; buttons on a mint field |
| `--ink-2` | `#55615a` | secondary notes only (passes AA on every paper) |
| `--mint` | `#9deacb` | the main colour: opening field, primary buttons, the mark |
| `--mint-2` | `#7fdcb6` | hover and pressed mint |
| `--mint-3` | `#e3f8ee` | selected or quiet mint surfaces |
| `--green` | `#0e4b38` | links, focus ring, selected state |
| `--danger` | `#9d2840` | errors |

- Type sizes: 13, 16, 20, 28 and one display size, `clamp(40px, 5.4vw, 76px)`. Nothing under 13px. No sixth size.
- Serif: weight 400, tracking -0.02em, leading 1.05 to 1.15, `font-optical-sizing: auto`. Sans: 400 to 550, tracking -0.01em, leading 1.5.
- Numbers use `font-variant-numeric: tabular-nums` wherever they line up.
- Radius: controls are fully round; panels, photographs and the composer are 24px (16px on phones). Nothing else.
- Separate with space or a paper step. A hairline (`#dfe4db`) is allowed only between rows of a list.
- No shadows at rest, no gradients, no glass, no icon tiles, no badges with borders.

## Pictures

- The things people ask for are small real objects: a bed, a desk, a dog, a car. They are path traced in soft daylight, stand on
  transparency with their own shadow, and never move by themselves. Sources: `films/scenes/objects.mjs` in the website repository.
- Camila is always a still, small, seen from three quarters. She never turns, waves, blinks or follows anyone.
- Photographs and footage are shown as they are. No film of our own making plays by itself.

## Motion

Studied on Airbnb, Claude and Cursor on 22 December 2026: hardly any film, almost every change done in under 300ms, only opacity and
transform. Before adding a movement, say what it explains. "It looks nice" is not an answer.

| What | How | Why |
| --- | --- | --- |
| Press | scale .97, 160ms `--ease` | the control heard you |
| Hover, only with a real pointer | object rises 5px, 450ms `--spring`; colour 160ms | shows what can be picked up |
| A word is understood | its mark fades in, 200ms | ties the word to the condition |
| New rows | opacity and 8px, 320ms, 40 to 60ms apart | the answer is new |
| A section on the website | opacity and 12px, 600ms, once | reading order |
| The model home | six stills from one camera fade one after another, 1s each, once | a sentence becomes a home |

- `--ease` is `cubic-bezier(.23, 1, .32, 1)`, `--spring` is a critically damped spring without bounce.
- Nothing loops except real footage and a button that is waiting for an answer. Nothing pops in from zero, slides across the page, or holds the scroll.
- `prefers-reduced-motion` shows the finished state at once.

## Honesty rules

- A record is **available** only when its publisher says so today. A building in a public directory is a **directory record** and is never mixed into available homes.
- Never fill a missing photo with a stock picture, a map screenshot or a decorative plate. No photo means a text row.
- Unknown price reads "Price on request from the publisher", never "—" or 0.
- Every record names its publisher and the date it was checked.
