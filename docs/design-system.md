# DeepHome design system

Shared by `deephome-website` and this app. Change it in both places together.

## The idea

People describe a home in a sentence. DeepHome shows which words it understood and which homes satisfy them.
So the interface has two voices:

- **A person's words** are set in the serif (Newsreader): the search sentence, page titles, empty states.
- **Facts** are set in the sans (Instrument Sans): prices, addresses, counts, sources, controls.

**Mint green is the main colour.** The first screen of each home page is one flat mint field from edge to edge,
with ink type and a white composer on it. Everything after it is quiet paper, so mint always means "DeepHome speaks here":

- the opening field, and one closing field on the website;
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
- Motion: 160ms ease-out for feedback, 420ms `cubic-bezier(.2,.7,.2,1)` for arrivals, transform and opacity only.
  `prefers-reduced-motion` keeps the content and drops the travel.

## Honesty rules

- A record is **available** only when its publisher says so today. A building in a public directory is a **directory record** and is never mixed into available homes.
- Never fill a missing photo with a stock picture, a map screenshot or a decorative plate. No photo means a text row.
- Unknown price reads "Price on request from the publisher", never "—" or 0.
- Every record names its publisher and the date it was checked.
