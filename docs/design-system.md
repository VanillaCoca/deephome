# DeepHome design system

Shared by the product and `deephome-website`. Change it in both places together. It replaces the mint field and the serif
of December 2026: the owner asked for black and white, BoardUI's way of building, and a sparing accent.

## The idea

A calm grey tray, white cards, black type. The only drawings are real plans of real streets, black on white like an
architect's figure-ground. Because everything else is quiet, one touch of colour can carry meaning.

**Mint (`#9deacb`) means "yours".** It marks the home that is being talked about in its plan, the words DeepHome
understood, the best pick's dot in the trade-off, and nothing else. Not buttons, not links, not backgrounds, not charts, not
hover. If a screen shows mint in more than two places, take one away.

## Base: BoardUI

`styles/theme.css`, `styles/typography.css` and `utils/cx.ts` come from BoardUI (free, MIT). Grey text is darker than BoardUI ships it, so that small print reaches 4.5 to 1 on every surface. Its rules apply:

- **Semantic tokens only**: `text-text-primary`, `bg-background-secondary-default`, `border-border-button-default`… Never raw
  palette classes, hex or `dark:` colours in components.
- **Type utilities only**: `text-body-medium`, `text-title-2-medium`… Inter everywhere, figures with `tabular-nums`. The large
  sizes (`text-display-*`, `text-large-title-*`) are for one line per page, tracking as BoardUI sets it.
- Page ground `bg-background-full`. Trays `bg-background-secondary-default`. Cards `bg-background-primary-default` with
  `rounded-3xl` and a hairline or `shadow-card`, never both heavy. Controls are `rounded-full` or BoardUI's own radius.
- Merge classes with `cx()`. Icons from `@remixicon/react` as components.

Our changes, all in `styles/deephome.css` after the BoardUI imports:

- The **accent ramp is neutral**: `--color-accent-50` to `-950` are the neutral steps, 500 to 600 near black, so primary
  buttons, focus rings, selected tabs, switches and sliders are black. In dark mode they invert: white, with black on them
  (`--color-on-accent`).
- `--mint: #9deacb`, `--mint-ink: #0e4b38` (type on mint). They are not part of any ramp.
- Status colours only for real states: errors red. Availability and rank are words, not colours.

Dark mode follows the system until somebody picks, and must work everywhere, plans included.

**The logo has one colour**: two glazed stones, black on white and white on black (`components/brand/Logo.tsx`). They stand on
the line the letters stand on. Never tint them, and never edit the files by hand: `website/brand/build.py` makes them.

## Components, and where they go

Use the installed source and take away what is not needed. Do not write a lookalike.

| Need | Component |
| --- | --- |
| Buttons, icon buttons, chips, tabs, tooltips, dropdowns, popovers, modals, switches, sliders, number fields, skeletons, toasts | BoardUI base |
| Choosing a country and region | BoardUI `popover` with `combobox` or `search-field` and its menu rows |
| Working (before and while a sentence is read) | BoardUI `agent-thinking` (`wave`), `composer-loader` round the field |
| What the engine did | BoardUI `agent-log` rows, driven by real events through `revealed`, folded into "Checked 502 homes" when done |
| The reply | Beautiful UI `stream-text` |
| A better lever | Beautiful UI `recommendation-card`, with `value-pill` and `entity-chip` inside the sentence |
| The one question | Beautiful UI `agent-ask` |
| Sign in | BoardUI `modal` with `input` fields |

Only free BoardUI items. This repository is public, and Pro source must never be in it. Each copied file says where it comes
from and its licence in the first line. Beautiful UI brings its own tokens (`foundation.css`): map its names to BoardUI's
tokens instead of shipping a second palette.

## The plan

The signature. `components/plan` draws a `Plan` as SVG.

- Ground is the card itself. Other buildings are near black, the home's own building is mint. Shadows are a light neutral
  under the buildings. Green and water are the two lightest neutrals, roads are gaps with a hairline, rail is dashed.
- Small plans (in cards and rows) stand still at 10:00 on 21 March. Large ones move with the hour the person drags.
- North is up. A small tick says so on large plans. Attribution to OpenStreetMap or Overture is always reachable.
- No plan means no picture: show the facts alone, never a stand-in.

## Motion

BoardUI's language (`references/motion.md` in its skill):

- Hover and press are colour steps in 150ms. Buttons never shrink.
- Things condense into place: opacity, scale .95 and 2px of blur, 150 to 300ms ease-out. They leave faster than they come.
- The capsule grows and shrinks as one object: a layout spring, stiffness 420, damping 38, no bounce.
- Homes glide to their new place in the list with the same spring. New ones condense in, 40ms apart, at most six.
- Numbers change with a short crossfade. They do not count up.
- Text streams by words. Working labels shimmer. Nothing else loops.
- `prefers-reduced-motion` keeps the fades and drops the travel.

## Words

Sentence case. Short, plain, exact. Say what a number is made of. "Estimate" when it is one. No exclamation marks, no emoji.
Prices always carry their currency, and "a month" where it applies. Unknown is written as "not stated".
