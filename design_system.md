# Design system

Status: V3.5 (the four projects' demos, one picture viewer, screenshots, phones, approved 2026-12-30) on V3.4 (the letter becomes its product, and the versions on About, approved 2026-12-29) on V3.3 (About) and V3.2 (everything else, approved 2026-12-26). Describes the site in `src/`. Values live in `src/styles/tokens.css` and
`src/motion/tokens.ts`. Shades of a material are named by lightness there, such as `--stone-33` or `--copper-65`.

Source: a precision workshop and its photo studio. Objects made of plates; a dark room with one lamp for the letter, darker still for a screen that shines.

## Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--studio-1` to `--studio-3`, `--studio-lit`, `--studio-floor` | `#57524A` `#2B2925` `#171614`, `#6E6659`, `#8A7F6C` | the lamp-lit studio, as one ground `--studio`: opening, About, 404, footers of the inner pages | ivory on 1 to 3 at least 6 to 1, on lit 4.8; no text on the floor colour |
| `--carbon` | `#141412` | page | |
| `--graphite` | `#22221F` | raised dark surface | |
| `--ivory` | `#EEECE4` | text on dark; ground of the light sections | 15.6 on carbon, 13.5 on graphite |
| `--ash` | `#A3A49B` | secondary text on dark | 7.3 on carbon, 6.3 on graphite |
| `--copper` | `#E66A36` | the logic plate, the edge of the light, focus | 5.7 on carbon, **2.7 on ivory** |
| `--ink` | `#1B1B18` | text on ivory | 14.6 |
| `--ink-2` | `#55554D` | secondary text on ivory | 6.4 |
| blued steel | `--steel-19` to `--steel-96` | the data plate, and the ground of GateGard's section | |

- `--ash` is lighter than the brief's `#92938B` for more comfortable small text.
- Copper is a material and a light. It is never text on ivory, never one highlighted word in a headline, never every button.
- One lamp, high on the left, from the first frame to the last. It is on the whole letter at the start and close to his name at the end. Reading sections are pale, working products are dark. Each project has its own ground: IGRI carbon, Winter Arc ivory, GateGard blued steel, MedRead pale table light.
- Product screenshots keep their own colours. So do the four instruments that rebuild a product's screen: `--i-*` in `board.css`, `--a-*` in `dial.css`, `--m-*` in `loupe.css` and `--g-*` in `gate.css`, each with the source file it came from. These are the only raw colours outside `tokens.css`.

## Typography

| Family | Role | Licence |
|---|---|---|
| Clash Display 500, 600 | name, headings, layer names | ITF Free Font License 2.0 |
| General Sans 400, 500, 600 | everything else | ITF Free Font License 2.0 |

Both may be used on this site. Their files **may not be committed to a public repository** or subset. Clause and links: `docs/reference-board/font-licensing.md`.

| Step | Desktop | Phone | Line height |
|---|---|---|---|
| name | `min(8.5vw, 17.4svh)`, two lines | `min(16.2vw, 10.4svh)`, two lines | 0.87 |
| project | `clamp(52px, 7.4vw, 140px)` | `clamp(52px, 17.6vw, 150px)` | 0.88 |
| section | `clamp(44px, 5.6vw, 104px)` | set per section | 0.95 |
| role | `clamp(30px, min(3.3vw, 6svh), 72px)` | `min(32px, 8.3vw)` | 1.02 |
| lead | `clamp(18px, 1.45vw, 24px)` | same | 1.42 |
| body | 17px | 17px | 1.55 |
| small | 15px | 15px | 1.5 |

Text sizes up to about 20px are in rem, so they grow with the browser's own text setting. Display sizes are not: they are already large and must fit their line. From a setting of 20px the page takes its plain layout (`.flat .large`), where everything may grow downwards.

Sentence case everywhere except the name, which is a wordmark. No label above a heading. Nothing under 15px, except inside a product's own screen, which keeps the product's sizes (12px at least). Lines under 68 characters.

## Layout

- Page margin `clamp(20px, 4vw, 72px)`. Compositions are asymmetric. No two project sections share a layout.
- Main breakpoint 900px, with adjustments from 900 to 1180px. Widths to verify: 320, 375, 390, 768, 1024, 1440, 1920.
- Corners are chamfered at 45°, 12px on buttons and 9px on the header. Nothing is rounded except the phones in screenshots.
- Shadows and gradients describe light on an object. They are never background decoration.

## The object

- A letter of four thick plates: interface (ivory enamel over cast metal), logic (brushed copper), data (blued steel), delivery (cast graphite), held by four captive socket screws. Under the first plate lies a pane of dark glass, seen through the letter's opening.
- Behind the glass, asleep from the first second, is IGRI's leaderboard: a real page, not a picture. When the letter comes apart its front plate becomes the frame of that page, by moving: nothing is wiped, faded, swapped or scaled.
- **The machine** (`src/object/mechanism.ts`). Nine bodies cut along seams that miss every engraved letter. Between them beds of dark metal with a copper conductor, and sleeves inside the rim that keep the outline whole. Four telescopic arms hold the display from the letter to the finished frame, by a steel shoe on each of its cut corners. The screws turn out 0.13 units, two turns, and never leave their collars. The frame stops a hair from home, then rails, corners and screws seat in that order, current climbs the copper, and the page comes on.
- Every part has one job a reader could name. A new part needs one, and a row in the collision test.
- The finished frame has no hole in its outline. On a phone its sides are 15% thinner than the first prototype's; the page gets the room.
- One lamp (`LOOKS.lamp`): a warm key from the upper left with shadows, a warm rim from behind that draws the edge first, a cool window opposite that keeps blued steel blue, almost no fill, a lit patch of floor. ACES tone curve. It has to pass three tests: the lit edge and the shadow side both stand apart from the ground, titanium is grey and never brass, the glass never burns out. How it was chosen: `docs/v3.2-hero-studies.md`. No bloom, no particles, no glow without a source.
- Each plate is engraved with a drawing of his own work. The only words in the metal are his name, small, on the front plate; the last frame of the homepage shows it large, with the whole letter. Copper is metal: few, wide cuts, never a glowing circuit board.
- It appears in the opening chapter and in the footer, closed again. As stills on About and the 404, and the finished frame as a still round the board wherever there is no live object (less movement, no WebGL, no scripts), except in very low windows. A case study ends close up on it, with that project's own screen behind the glass.

## The opening chapter

One pinned window, five and a half window heights on wide screens and a little less on upright ones. Six resting places: letter, apart, product, logic, data, together. A text
is either there or not (`present` in `src/motion/poses.ts`): scrolling decides which, and the change takes its own half second. So nobody can stop on half a word, and no word stands where a bolt or a
plate passes. `tests/e2e/path.e2e.ts` stops every eighth of a window and measures it, on five window sizes.

- **A change** made on the board goes to the logic plate, which shows the sum. **Save** runs a light from the row through the copper; a refused result stops there, an accepted one goes on to the steel plate's rows.
- **Ways in:** scroll, "Open the G", pulling the letter. "See the projects" and Work skip to the end of it, where the closed letter stands beside a list of all four, each a link to its page.
- **Upright screens:** the letter lies on its back and the plates rise from it; the organiser's form moves off the plate and under the thumb, with the answer to a save above its buttons. Under 660px of height the sum and the rows are set closer and the pitch is left to the case study.
- **Low windows** (a phone on its side, 200% zoom): nothing is pinned, and the form stands under the board beside the sum it changes.

## The instruments

| Project | Instrument | What it shows |
|---|---|---|
| IGRI | the leaderboard, a sum, the stored rows | a result changes the ranking; two teams cannot hold one place |
| Winter Arc | a 24-hour dial with four handles and the phone's own list | four times set the other ten |
| GateGard | a model of a yard: a piece is put into a lane, the camera turns, the gate opens or stays shut (without WebGL: a drawing) | rules by priority; on a tie, no wins; under 50% it only records |
| MedRead | an invented prescription and a reading glass | names matched from 60% likeness; under 75% a person looks first |

On the case studies: IGRI's two ways to swap places, Winter Arc's two ways to sort past midnight, MedRead's four photos and three checks. Each runs the
project's ported rule, says so, and says that its data is made up. Every handle is also a slider or a field for the keyboard.

## Components and states

| Component | States |
|---|---|
| Button | milled plate; hover: a glint crosses it; press: sinks 2px; focus ring; disabled keeps its label and says why nearby |
| Header rail | a notch slides to the current section |
| Range control | milled thumb, visible value, arrow keys |
| Field | a slot milled into the enamel: rest, focus, invalid (message below, linked), read-only while sending |
| Contact form | idle, invalid, sending, sent, failed. Without a Turnstile key at build time the plate holds the email address instead |
| Picture viewer | one for every screenshot (`src/motion/viewer.ts`): fitted, large, or still small because the full file did not load, which it says. Click, tap or button to zoom; drag, scroll or arrow keys to move; Escape or Close gives the page back where it was. Without JavaScript the picture is a link to its file |
| Mobile menu | plates dealt in from the right; Escape closes; focus returns |

Focus: 2px in `--ring`, copper on dark and ink on ivory or copper, 4px offset. A ground sets `--ring` once for everything on it. Whatever is
cut to a shape (`clip-path`, `overflow`) draws its ring on something inside that is not cut. `tests/e2e/focus.e2e.ts` compares pictures of every
stop with and without the focus. Touch targets at least 44px. While the menu is open the page behind it does not scroll.

One column is for phones, upright tablets, and any window up to 480 px wide: a laptop at 400 percent zoom is wider than it is high, and still needs it (`mode.ts`).
In high contrast (`forced-colors`) shadows and clips are dropped, so what is chosen and what has the focus are lines and system colours, at the end of `studio.css`.
A field is only rewritten when the reader leaves it. Chrome calls every part of a typed time a change.

## Motion system

**Principle:** things are lit, lifted, separated and seated. They do not fade up.

Easings and lengths are the two tables in `src/motion/tokens.ts` and the end of `src/styles/tokens.css`; each entry there says what it is for.

| Movement | How | Clock |
|---|---|---|
| Hero | the name rises letter by letter out of its own baseline, the text is uncovered; the closed letter seats itself once, as a hint that it opens | time, once per visit |
| Opening chapter | plates part in equal steps, the front plate turns to face the reader, the others slide out behind it | scroll, followed with a little weight |
| The letter becomes its product | unlock, structure, docking, closing, lock, power: see The object. The camera only ever comes closer | time, 2.25 s the first time, 1.5 s after that, 1.05 s for somebody passing; back 1.5 s or 0.9 s. It can turn round at any moment |
| Studio light | goes down as the screen wakes, comes back as the letter closes | scroll |
| The screen's power-on | light behind the enamel first, while the board is still docking; then the head, the rows, the form | time, inside the same movement, from .81 of it |
| Saving a result | the row goes to its new place, "from 4th" stays beside the name, and one sentence says what moved | time |
| Winter Arc | the hand goes through one day, and each hour writes its row in the list. Moving a time shows how far every row went | time, 2.4 s, once; then the hand |
| GateGard | the piece is lifted, carried and put down; the camera turns to it; the rules are read from the top; only then the answer, and only an allow opens the gate. Every answer is added to the log | time, or the hand |
| MedRead | the sheet comes into focus as it is laid down; the glass moves down the sheet and types each line as it passes; the line is underlined and a copper thread runs from it to its row, and moves with both | scroll, or the hand |
| What I crossed out | each rule is read, struck out in copper, and a drawing shows why, and the other one is uncovered beside it | time, once |
| Closing | the plates go home beside the last words; then the last screw is turned in, a hair too far, and settles | scroll, then time |
| Two ways to swap | each write is ticked, refused or never reached on its own card. The card keeps its result, so the two can be compared | time, by a button |
| Picture viewer | the picture goes from its place on the page to the middle of the window, 500 ms | time |
| Case studies | IGRI: board and plates, the rows taking their places from the last to the first; Winter Arc: the dial unrolls; GateGard: the gate opens on the page; MedRead: the sheet is laid down. Problem text line by line, choices ruled before their cost is entered, checks ticked when reached | mixed |
| About | results slide into their places, the refused one knocks and stays struck out; each subject comes out from behind its own rule; a loupe opens over GateGard's log; one version of this site at a time, chosen by its name; marks are pressed into the parts list | time; the loupe with the scroll |
| 404 | the copper plate hangs out of the stack; reaching for the homepage link puts it back | hand |
| Mobile menu | plates swing in, 750 ms, 65 ms apart | time |
| Page change | the instrument becomes the header of its case study, 600 ms, shared-element view transition | time |
| Contact form | invalid: the field's edge lights copper and the message wipes in; sending: the light runs along the button; sent: the plate seats; failed: it lifts back with the reason | time |

**Phones:** the same scenes, composed again for one column, over shorter distances.
**Reduced motion:** the finished frame of every scene, no pinning, no scrubbing, the object as a still, every instrument working. `?still` forces it for testing.
**Limits:** two WebGL canvases on the homepage (the letter and the yard), never drawing at once; one pinned chapter on the homepage, two at most on any page. Only `transform`, `opacity` and `clip-path` are tied to scroll. Native scrolling is never overridden. Canvas and video stop off screen.

## Case studies

Four pages with four compositions (`src/components/cases`), made of shared parts: Problem, Choices, Checked, Limits, Facts. The words come from the
project's YAML file. Two sections on the same ground are one room, with no edge between them.

- **Opening:** the project's instrument, working, at the size of the page.
- **Screenshots** are the real captures. On a phone a wide screen shows the part its text is about, at a size that can be read (`data-focus` in `case.css`), and the whole is one tap away. Nothing is stretched. The list is in `assets/shots/README.md`.
- **Hard parts** are told beside the thing they are about, one of them as an instrument.
- **How it is built** shows the four plates for IGRI and Winter Arc. GateGard and MedRead show what one thing goes through: `path` in their YAML lists the stations.
- **Choices** say the choice, the reason, and what it costs. The cost is the last part of the text from "The cost is".
- **Checks:** `text` says what passed, `note` says when, on which commit and with what. `partial: true` says "Partly", never a tick.
- **Limits** come last, small and still. Then the next project, on its own ground.

## Known weak spots

- The board in the glass can be read only when it faces the reader. Between scenes it is a picture of itself.
- The canvas is capped at 1.6x on wide screens; edges are a little softer than the page's text on a 2x display.
- No portrait, by his decision. About stands on his own words (Brain.md, "Said by Gaurav for About"), one problem he likes telling, and the versions of this site.
- Clash Display is used by many studios. Object, materials and working products have to carry the originality.

## Imagery

Real screenshots only, this site's own earlier versions included, from `assets/shots/`, which records where each came from. Never retouch an interface. Caption sample data.

## Accessibility

One `h1`, landmarks, skip link, real text for everything the object says. Canvas and duplicates are hidden from assistive technology.
Every gesture has a native control. Content works at 200% zoom and 320px width.
In high contrast (`forced-colors`) every control gets a drawn edge and what is chosen gets the system's highlight.

## Writing

Short, plain, first person, sentence case. Say what a product does before how it is made. Do not use: passionate, seamless,
innovative, cutting-edge, crafting, journey, leverage, unlock, "let's work together". Numbers appear only with a source.

## Avoid

Uppercase tracked labels, decorative numbering, dot-separated meta strings, arrows after links, monospace micro-labels, rounded card grids,
glass panels, purple gradients, blobs, particles, technology tickers and logo walls, cursor dots, percentage skill bars, fake terminals.
