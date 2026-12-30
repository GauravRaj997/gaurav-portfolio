# Architecture

Status: V3, approved 2026-12-25. The prototypes are `concepts/` (V2) and `preview/` (V1). The site is in `src/`. The reasons for V3's direction are in `docs/v3.md`.

## Decision summary

| Area | Choice | Why |
|---|---|---|
| Framework | Astro, static output, one on-demand endpoint | The pages are content plus a few large scenes. No UI runtime competes with the animation for the main thread |
| Language | TypeScript, strict | |
| Styling | CSS custom properties, scoped component styles | |
| Motion | GSAP with ScrollTrigger and SplitText | Sequenced, scrubbed, pinned scenes with clean teardown |
| Scrolling | The browser's own, everywhere. No library | V2 used Lenis. Smoothing the scroll itself delays the page behind the hand; the scene follows with a little weight instead |
| 3D | three.js, one scene, loaded after first paint | The signature object |
| Page transitions | Native cross-document view transitions, progressive | No client router. Unsupported browsers get a normal page load |
| Content | Astro content collections, one YAML file per project with a zod schema | Every section is a required field, so a missing one fails the build. No MDX dependency |
| Email | Resend over `fetch` | One HTTP call, no SDK |
| Validation | zod, one schema shared by browser and server | |
| Tests | Vitest, Playwright, axe | |
| Hosting | Vercel | Already used for IGRI. `npm run build:local` builds the same site for a local Node server, so the endpoint can be tested on a production build |

**Astro over Next.js:** Gaurav's projects already show Next.js. Here React would add weight without doing anything. If he would rather
maintain Next.js, the scenes are plain modules and move over with little change.

## Animation libraries evaluated

Versions and licences read from npm on 2026-12-24. Sizes are gzip, measured on the files used in `concepts/`.

| Library | Version | Licence | Size | Decision |
|---|---|---|---:|---|
| GSAP core | 3.15.1 | GSAP standard, no charge | 28.5 KB | **Use** |
| ScrollTrigger | 3.15.1 | same | 18.0 KB | **Use** |
| SplitText | 3.15.1 | same | 3.7 KB | **Use** |
| Lenis | 1.3.32 | MIT | 7.0 KB | No longer used. Removed in V3 |
| three.js with the scene, tree-shaken | 0.188.0 | MIT | 151 KB | **Use**, deferred |
| CSS view transitions | native | | 0 | **Use** for page changes |
| SVG and CSS | native | | 0 | **Use** for leader lines, masks, structure drawings |
| Motion | 15.0.3 | MIT | not measured | No. Overlaps GSAP |
| React Three Fiber | | | not measured | No. There is no React |
| Rive | 2.61.0 | MIT | not measured | No. Needs a separate editor, and nothing here is a character or icon animation |

## Structure

```
src/
  content/work/*.yaml     case studies; the schema is src/content.config.ts
  lib/contact.ts          zod schema shared by form and endpoint
  lib/send-contact.ts     the endpoint's steps, with fetch and settings passed in so tests never send anything
  lib/homography.ts       four corners to a CSS matrix3d
  mechanisms/             rules ported from the projects, each naming its source file and commit
  object/                 the machined letter: outline, engraving, geometry, materials, light. yard.ts builds GateGard's model from the same metals. Both know nothing of scrolling
  motion/poses.ts         where everything stands at every moment of the opening chapter. Pure, tested
  motion/stage.ts         connects scroll, poses, object and page
  motion/yard.ts          how things move in GateGard's yard: nothing passes a gate that is not open. Pure, tested
  motion/board.ts         IGRI's leaderboard: one state for the board, the sum and the rows
  motion/viewer.ts        the picture viewer: a native dialog, built on first use, for every link with the class `view`
  motion/instruments/     one module per thing that can be used: dial, gate (the choice and the words) with yard (the model under the hand), loupe, and on the case studies scoreboard, swap, midnight, checks
  motion/scenes/          entrances and the contact form
  motion/                 setup (GSAP, modes), one entry per page (home, case, about, contact, lost)
  components/             one per section or control. Board, Dial, Gate and Loupe serve the homepage and their case study
  components/cases/       the parts and compositions of the four case studies
  styles/                 tokens.css, then one sheet per part of the page
  pages/                  index, work/[slug], about, contact, 404, robots.txt, api/contact.ts
public/early.js           sets the mode before first paint and names the screen that travels between pages; a file, because the policy allows no inline scripts
scripts/render-stills.ts  renders the letter, open and closed, for every place without a live object; scripts/parts.ts the stations and the blank plate
scripts/viewer/           the object under a time control, and the tools that photograph and measure it: `npm run viewer`. Added to a build only by VIEWER=1
scripts/bench.ts          the object's states on one sheet, for judging it
scripts/capture.ts        scrolls a page and photographs it
tests/
```

`lib/`, `mechanisms/`, `object/mechanism.ts`, `motion/poses.ts` and `motion/yard.ts` never touch the DOM.

## Motion architecture

- One setup module registers plugins and decides the mode once: wide, tall, short or still, through `gsap.matchMedia()`. Still, short, a very low upright window, a larger text setting and no graphics card share one layout, `.flat`: an ordinary page.
- Each scene is a function that takes its section and is reverted by the same `matchMedia` context.
- The first scene starts at once, the others one turn of the event loop apart. In one go they held a slow phone for a quarter of a second.
- A turned phone or a resized window keeps its reader: `motion/place.ts` remembers what stood in the middle and returns to it after the new layout is measured.
- A scene that throws is reported and the page falls back to its plain layout, `.flat`; the others, and the menu, still start. The contact form is not a scene: it starts once and no layout change touches it.
- Content is in the HTML and visible by default. Hiding for a reveal happens only under a class that script adds.

### The letter that becomes its product

- `object/mechanism.ts` is pure: `frameAt(m, shape)` gives every rigid part its place for a number from 0 (the letter) to 1 (the finished frame). `tests/unit/mechanism.test.ts` checks at a hundred steps that no part passes through another, that every arm still reaches the glass, that screws stay in their holes and that no seam is open at the end.
- `object/front.ts` builds the parts once and moves them. No geometry is made per frame, nothing is scaled.
- `motion/machine.ts` adds the camera's part and lays the page on the glass. `motion/stage.ts` owns the clock (`lit`): time, not scroll, because a machine that is half shut has nothing to show. The page scrolls on meanwhile; the plates behind wait.
- Wide and upright windows have their own frame (`SEATED`, `DISPLAY`). `--cx` and `--cy` in `board.css` repeat the display's cut corner.

### The product under the glass

- The leaderboard is one ordinary element, placed below a transparent canvas. The glass writes its reflection and an alpha of zero where the page should show; what stands in front hides it by the depth test.
- Every frame, the four corners of the glass are projected and become a `matrix3d` on the element. At rest that is a whole-pixel translation, so its text is as sharp as any other. It is never swapped, so focus and screen readers notice nothing.
- One number, `s`, says where the story is. Scrolling sets it, `poseAt(s)` gives the frame, so it plays backwards exactly.
- It is drawn only when something changed and it is on screen. Pixel ratio is capped at 1.6 on wide screens and 2 on phones.
- One canvas serves the letter. It moves to the footer for the last scene.
- A word is present or not, never in between: `present(s, scene)` toggles a class, and the change takes its own short time in CSS (`--on`, a registered property).
- The materials are three's own, with a few lines added to their shaders (`onBeforeCompile` in `object/materials.ts`): grain, polished edges, the reflection of the plates in each other. An upgrade of three has to be looked at, not only compiled.

### The first frame

Programs are linked beside the page (`compileAsync`), but the first frame then asks about all of them, and each question waits for the graphics card. So `warm()` in `object/materials.ts` draws the first frame one material at a time, hidden things included. Two rules follow from it: what can be shown later must be visible during `warm()`, and the number of lights never changes, because every light more or less means new programs for every metal. The library's own shader checks run only in development.

### The yard

- A second canvas, on the homepage and on GateGard's page. Fetched only when somebody comes within a window of it, drawn only when something in it moves and it is in view.
- `gate.ts` owns the choice and the words; the answer is worked out by the ported rules in both versions. The model decides only *when* it may be said: when the piece stands there.
- No graphics card, a lost context or an error: the model is disposed of and the drawing takes over, with the same controls and answers.

### V3.2

- The end-to-end tests serve the build on 4371 and the build with a form key on 4373, so that V3 and V3.1 can stay open on theirs.
- `?probe` puts `window.probe` on the page: the object, the scroll number, and the page's clock. The save tests stop that clock in the moment of the save, so what they see does not depend on how busy the machine is.
- `Sum.astro` writes the sum and the stored rows when the page is built, from the same rule the board uses. `board.ts` takes over from there.
- `Sketch.astro` draws the four struck-out rules. `thread()` in `loupe.ts` joins the line under the glass to its row, again after every change of size or verdict.
- `large` on `<html>` means the reader set a text larger than 20 px: nothing is pinned and columns fall into one.

### Saving

`saved` changes at once; the light and the moving rows only tell it. Each save has a number, so a reset, a later save or another layout makes the earlier one's ending void instead of leaving it open.
- Engraving and materials are drawn in slices of 7 ms (`turns()` in `engrave.ts`), so the page answers while the object is being made.
- No WebGL, a lost context or a failed download: `nogl` and `flat` are set, the page is laid out again, and the reader stays at the section they were in. After 4 s without scripts `early.js` does the same.

## Fonts

The Fontshare fonts in directions A and B may be self-hosted, but their files may not be redistributed through a repository, and may not be
subset. **Option 3 is in use.** Gaurav has said the repository will be private (2026-12-25), but it was still public that day: option 1 is allowed only once it is private, its history included.

1. **Private repository**, fonts self-hosted. Simplest. *Recommended.*
2. **Public repository**, fonts fetched at build time from a private store.
3. **Public repository**, fonts from the Fontshare API. Adds a third party, with no availability guarantee.
4. **Open-licence fonts** instead. Changes the look; candidates are in `docs/reference-board/font-licensing.md`.

The two stylesheets are preloaded and put in by `public/early.js`, so a slow font service holds nothing back: the text stands in Arial, sized to the same width (`Clash stand-in` and `General stand-in` in `base.css`), and changes over when the family arrives. Without scripts a `noscript` link loads them.

With option 3, request each family in its own stylesheet link. On 2026-12-24 a request for two families returned only the first, which left
concepts A and B partly in a system font until it was caught.

## Fonts inside the instruments

A product keeps its own typeface, also in a plate. These are files from npm, copied to the site by the build, all under the SIL Open Font License 1.1:
`@fontsource/anton` and `@fontsource-variable/inter` for IGRI's leaderboard, `@fontsource/la-belle-aurore` for the handwriting on MedRead's invented sheet.

## Development dependencies

`sharp` (crops, stills, comparing pictures in tests) and `vite` (serves the bench that renders the stills) also come with Astro. They are declared because scripts import them.

## Performance budgets

| | Budget |
|---|---|
| Script before the 3D object | 75 KB gzip |
| 3D, after first paint | 170 KB gzip |
| Largest paint, Lighthouse's phone profile | 2.5 s |
| Layout shift | 0.1 |
| Longest task while scrolling | 100 ms |
| Draw calls, shadows included | 90 |

What was measured, with commit and machine, is in `docs/v3.2-performance.md` and `docs/v3.2-quality.md`. No real phone has been tested yet.

## Contact endpoint

`POST /api/contact`

1. Require a JSON body under 16 KB and a same-origin request.
2. Validate with the shared schema. Lengths are capped and line breaks are rejected in name and subject.
3. Honeypot field, then Cloudflare Turnstile verification on the server (the same approach as IGRI). The hostname in the answer must be this site's; only Cloudflare's published test secrets are excused.
4. Rate limit at the platform with a Vercel Firewall rule on this path. In-memory counters are not used because instances do not share memory.
5. Send as plain text through Resend: fixed `from`, visitor address as `reply_to`.
6. Return 200 only when Resend accepts the message; otherwise an error code the form explains.

Firewall rate limiting depends on the Vercel plan; confirm before launch. If unavailable, use a small Redis counter.

| Variable | Secret | Purpose |
|---|---|---|
| `RESEND_API_KEY` | yes | send email |
| `CONTACT_TO` | yes | where messages go |
| `CONTACT_FROM` | no | address on a domain verified in Resend |
| `TURNSTILE_SECRET_KEY` | yes | verify the visitor check |
| `PUBLIC_TURNSTILE_SITE_KEY` | no | render the visitor check |
| `PUBLIC_SITE_URL` | no | canonical URLs, sitemap, share images |

Missing configuration returns 503 and logs which name is absent, never a value.

Without `PUBLIC_SITE_URL` a build uses `VERCEL_PROJECT_PRODUCTION_URL`, which Vercel sets when system environment variables are exposed. A Vercel
build with neither fails. Any other build uses localhost.

In the browser a visitor check is used once and then thrown away. One that a lost connection cut off is started again when the connection is back or
on the next Send. Nothing the visitor wrote is cleared before the mail service accepts it, and no message advises a reload.

## Security

- Content Security Policy without `unsafe-inline` scripts. Turnstile is the only third-party origin (plus Fontshare under font option 3).
- `Referrer-Policy`, `X-Content-Type-Options`, `frame-ancestors 'none'`, HSTS.
- Visitor text is inserted with `textContent`. Message contents are not logged.

## SEO

Per-page title, description and canonical; a share image per project; sitemap; `robots.txt`; `Person` and `SoftwareSourceCode` structured
data containing only confirmed facts.

## Testing

| Level | Covers |
|---|---|
| Unit | ported rules against the original projects' expected values, contact schema, the poses of the opening chapter (no jumps, reversible, one text at a time), the projection |
| Integration | endpoint with email mocked: valid, invalid, honeypot, failed visitor check, provider failure, missing configuration |
| End to end | On two builds, without and with Cloudflare's published test key. Navigation, menu, the opening chapter by scroll, button, pull, touch and keyboard, forwards and back, every instrument, form states, 404, back and forward, reload mid-page, no WebGL, a lost context, missing files, no JavaScript, reduced motion |
| Visual | screenshots of every section at seven widths and several scroll depths, looked at by someone who did not build it |
| Accessibility | axe on every route, plus manual keyboard and screen-reader passes |
| Performance | Lighthouse on the production build; frame times while scrolling; one real Android phone and one iPhone |

## Repository hygiene

`docs/reference-board/img/` holds other people's websites and is ignored by git. `docs/` describes weaknesses in his repositories, so it must
be removed or kept private before this repository is published.

## Deployment

Pull requests run type checking, lint, tests and build. Deployment to Vercel happens only when Gaurav authorises it.
Real email delivery is tested once on a preview deployment before the contact page is called working.
