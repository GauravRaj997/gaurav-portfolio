# Design system

Status: V2, approved 2026-12-25. Describes the site in `src/`. Values live in `src/styles/tokens.css` and
`src/motion/tokens.ts`. Shades of a material are named by lightness there, such as `--stone-33` or `--copper-65`.

Source: a precision workshop. Objects made of plates, lit by one moving light.

## Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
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
- At least one full section between dark ones is ivory. The page must not read as "black with an orange accent".
- Product screenshots keep their own colours.

## Typography

| Family | Role | Licence |
|---|---|---|
| Clash Display 500, 600 | name, headings, layer names | ITF Free Font License 2.0 |
| General Sans 400, 500, 600 | everything else | ITF Free Font License 2.0 |

Both may be used on this site. Their files **may not be committed to a public repository** or subset. Clause and links: `docs/reference-board/font-licensing.md`.

| Step | Desktop | Phone | Line height |
|---|---|---|---|
| name | `min(14.55vw, 26svh)` | `min(20vw, 12svh)` | 0.74 |
| project | `clamp(52px, 7.4vw, 140px)` | `clamp(52px, 17.6vw, 150px)` | 0.88 |
| section | `clamp(44px, 5.6vw, 104px)` | set per section | 0.95 |
| role | `clamp(26px, 2.7vw, 46px)` | same | 1.02 |
| lead | `clamp(18px, 1.45vw, 24px)` | same | 1.42 |
| body | 17px | 17px | 1.55 |
| small | 15px | 15px | 1.5 |

Sentence case everywhere except the name, which is a wordmark. No label above a heading. Nothing under 15px. Lines under 68 characters.

## Layout

- Page margin `clamp(20px, 4vw, 72px)`. Compositions are asymmetric. No two project sections share a layout.
- Main breakpoint 900px, with adjustments from 900 to 1180px. Widths to verify: 320, 375, 390, 768, 1024, 1440, 1920.
- Corners are chamfered at 45°, 12px on buttons and 9px on the header. Nothing is rounded except the phones in screenshots.
- Shadows and gradients describe light on an object. They are never background decoration.

## The object

- Four plates: interface (ivory enamel), logic (copper), data (blued steel), delivery (cast graphite), held by four bolts.
- One moving key light. Rendered live in three.js, with a still image of the same frame underneath for first paint, no WebGL and reduced motion.
- It appears in the hero, the layers chapter and the footer. Its four plates are the mobile menu, so the navigation has four links: Layers, Work, About, Contact.
- Each plate is engraved with a drawing of his own work, cut into the metal: a product screen, IGRI's scoring paths and its same-place check, how its data connects, and the path from a build to a page. No labels, logos or team names in the metal.
- The engraved channels are the ones the light runs along. Copper is metal: few, wide cuts, never a glowing circuit board.

### Follow one click

A button in the layers chapter sends one light through the four plates and back, showing what happens when a match result is saved in IGRI.
Each stop has one short sentence and holds for 3 to 4 seconds. Back, Next and replay are always there; scrolling away cancels it. It never
plays by itself, and it never says the ranking is pushed live, because the product refreshes its pages instead. Pressed early, it first brings
the chapter into place. It ends with "Change a result yourself", which opens the live rule in IGRI.

## Components and states

| Component | States |
|---|---|
| Button | milled plate; hover: a glint crosses it; press: sinks 2px; focus ring; disabled keeps its label and says why nearby |
| Header rail | a notch slides to the current section |
| Project screens | stacked, separated, settled, lifted (X-ray open) |
| Range control | milled thumb, visible value, arrow keys |
| Field | a slot milled into the enamel: rest, focus, invalid (message below, linked), read-only while sending |
| Contact form | idle, invalid, sending, sent, failed. Without a Turnstile key at build time the plate holds the email address instead |
| Mobile menu | plates dealt in from the right; Escape closes; focus returns |

Focus: 2px in `--ring`, copper on dark and ink on ivory or copper, 4px offset. A ground sets `--ring` once for everything on it. Whatever is
cut to a shape (`clip-path`, `overflow`) draws its ring on something inside that is not cut. `tests/e2e/focus.e2e.ts` compares pictures of every
stop with and without the focus. Touch targets at least 44px. While the menu is open the page behind it does not scroll.

## Motion system

**Principle:** things are lit, lifted, separated and seated. They do not fade up.

| Easing | Value | Use |
|---|---|---|
| `--out` | `cubic-bezier(.16, 1, .3, 1)` | anything arriving or answering a person |
| `--in-out` | `cubic-bezier(.7, 0, .2, 1)` | anything travelling between two resting places |
| `power2.inOut` | GSAP | plates separating and seating under scroll |
| linear, scrubbed | GSAP | anything tied to scroll position |
| `elastic.out(1, .7)` | GSAP | the plate you are holding, nothing else |

| Length | Value | Use |
|---|---|---|
| press | 60 ms | button sinks |
| response | 280 ms | hover, small state changes |
| glint | 850 ms | light crossing a button |
| reveal | 700–1100 ms | headings and masks |
| entrance | 2 s at most | hero, once per visit |

| Movement | How | Stagger |
|---|---|---|
| Hero entrance | from the first paint the object's edges are there, faint; the light sweeps for 1.2 s; the name is cut out of the dark behind it; role at 0.5 s, pitch at 0.62 s, actions at 0.85 s; products rise from 0.75 s | letters 38 ms, products 90 ms |
| Headings | masked wipe from the left; Winter Arc's letters flip up instead; contact rises line by line | letters 40 ms, lines 90–100 ms |
| Layers chapter | pinned; scroll separates the plates and draws a line to each name | by scroll |
| IGRI | pinned; screens arrive as a tilted stack, separate, then seat flat | by scroll |
| Winter Arc | five phones fan out from one stack | by scroll |
| GateGard | a steel shutter runs up into its housing and the camera's picture is behind it, because it is a gate | by scroll |
| MedRead | the light passes over the page, turning it from dark to light | by scroll or slider |
| Hover on a screen | the image grows 3.5% | |
| Mobile menu | plates swing in, 750 ms | 65 ms |
| Page transition | the chosen project's screen seats itself as the case-study header; 600 ms, shared-element view transition | |
| Case study | IGRI and Winter Arc: the closed stack is dealt downwards and each plate brings its text; GateGard and MedRead: a light runs along the channel and each station is set down as it arrives; pictures are cut in by the light; each decision's line is ruled before its cost is entered; checks are ticked as they are reached; limits do not move | lines 90 ms |
| About | a loupe opens over each screen while the picture settles to its size; marks are pressed into the parts list | marks 60 ms |
| 404 | the copper plate slips out of the stack; reaching for the homepage link puts it back | |
| Contact form | invalid: the field's edge lights copper and the message wipes in; sending: the light runs along the button; sent: the plate seats; failed: it lifts back with the reason | |

**Phones:** the same scenes, stacked vertically, with shorter scroll distances, a simplified object and no smooth-scroll library.
**Reduced motion:** the finished frame of every scene, no pinning, no scrubbing, the object as a still. `?still` forces it for testing.
**Limits:** two pinned chapters at most. Only `transform`, `opacity` and `clip-path` are tied to scroll. Native scrolling is never overridden. Canvas and video stop off screen.

## Case studies

One template, `src/pages/work/[slug].astro`. The words come from the project's YAML file. A table in the template gives each project its materials
and one place for every picture; the build fails if a picture has none. Two sections on the same ground are one room, with no edge between them.

- **Challenges** are told beside the screen they are about. One without a picture is set large.
- **How it is built** shows the monogram's four plates for IGRI and Winter Arc. GateGard and MedRead show what one thing goes through instead: `path` in their YAML lists the stations, and the four layers follow in words. The stations are machined from the same materials (`scripts/parts.ts`) and stand on one channel along the plates' own two directions; below 900px the channel runs straight down.
- **Decisions** are a ledger: the choice, the reason, and what it costs. The cost is the last part of the text from "The cost is". Without a cost, the reason takes its room.
- **Outcome** is a list of checks: `text` says what passed, `note` says when, on which commit and with what. `partial: true` gives an open box with a bar and says "Partly", never a tick. What was not checked is a limit, not an outcome.
- **Limits** come last, small and still.

## The X-ray

The second half of the signature. A product is built like the monogram: its screenshot is the ivory interface plate, with a copper logic
plate and a blued-steel data plate beneath, the same size and in register with the screen.

- **Open:** press the copper "Lift the screen" tab ("Lift the screen and try it" where a rule runs on the plate), or drag it with a mouse. On touch it is tap only, so swipes always scroll. The screen tilts away on its edge and light crosses the plate. Past halfway it stays open; a short pull falls back.
- **Close:** "Put the screen back" or Escape. That button must be in view whenever an X-ray is open.
- **Content:** milled outlines of the real screen regions, with runs from each source to the region it feeds. Only facts checked against the project's source.
- **Text:** grows with the plate, never under 15px, or 13px on plates narrower than 1000px, the one exception to the 15px rule. So a plate must be wide enough for its cells: on low and narrow windows the layout changes and the plate stays large. `tests/e2e/plates.e2e.ts` checks every plate at eight sizes.
- **On a case study** the rest of the opening goes away while a plate is open, for the keyboard too, and the controls line up with the plate.
- Phones get a portrait drawing, not a smaller one. Swiping over a screen scrolls the page.
- Closed content cannot be focused. Reduced motion toggles between the two states.
- **Live rule:** on IGRI's logic plate, visitors change match 2 and save. The project's own scoring rule runs, rows trade places, and the lifted screen shows the new ranking, marked as recalculated here with sample data. Two teams on one place are refused with the product's own message.
- **GateGard's live rule:** one switch moves a bicycle on or off the walkway and one slider sets how sure the camera is. The ported rules answer: denied, allowed, no rule, or not sure. The reason shown is the program's own sentence.

## Known weak spots

From round three of `docs/v2-visual-review.md` and measurements on 2026-12-25:
- The 3D canvas is capped at 1.5x on desktop, because 2x dropped scrolling to 44 to 46 fps.
- On desktop the copper plate hides part of the light's path across the data plate.
- On phones and short laptop screens only part of the lifted screen is visible.
- The data plate pales under the brightest light on desktop.
- Dark ground, a metal letter and a wide grotesque is a familiar award-site look. Project-specific behaviour has to carry the originality.

## Imagery

Real screenshots only, from `assets/shots/`, which records where each came from. Never retouch an interface. Caption sample data.

## Accessibility

One `h1`, landmarks, skip link, real text for everything the object says. Canvas and duplicates are hidden from assistive technology.
Every gesture has a native control. Content works at 200% zoom and 320px width.

## Writing

Short, plain, first person, sentence case. Say what a product does before how it is made. Do not use: passionate, seamless,
innovative, cutting-edge, crafting, journey, leverage, unlock, "let's work together". Numbers appear only with a source.

## Avoid

Uppercase tracked labels, decorative numbering, dot-separated meta strings, arrows after links, monospace micro-labels, rounded card grids,
glass panels, purple gradients, blobs, particles, technology tickers and logo walls, cursor dots, percentage skill bars, fake terminals.
