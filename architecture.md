# Architecture

Status: V2, approved 2026-12-25. The prototypes are `concepts/` (V2) and `preview/` (V1). The site is in `src/`.

## Decision summary

| Area | Choice | Why |
|---|---|---|
| Framework | Astro, static output, one on-demand endpoint | The pages are content plus a few large scenes. No UI runtime competes with the animation for the main thread |
| Language | TypeScript, strict | |
| Styling | CSS custom properties, scoped component styles | |
| Motion | GSAP with ScrollTrigger and SplitText | Sequenced, scrubbed, pinned scenes with clean teardown |
| Smooth scroll | Lenis, mouse and trackpad devices only | Keeps scrubbed scenes even. Phones scroll natively |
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
| Lenis | 1.3.32 | MIT | 7.0 KB | **Use**, not on touch |
| three.js with the scene, tree-shaken | 0.188.0 | MIT | 151 KB | **Use**, deferred |
| CSS view transitions | native | | 0 | **Use** for page changes |
| SVG and CSS | native | | 0 | **Use** for leader lines, masks, structure drawings |
| Motion | 15.0.3 | MIT | not measured | No. Overlaps GSAP |
| React Three Fiber | | | not measured | No. There is no React |
| Rive | 2.61.0 | MIT | not measured | No. Needs a separate editor, and nothing here is a character or icon animation |

If B or C is chosen, three.js goes away. B's rooms are CSS 3D and C's drawings are SVG.

## Structure

```
src/
  content/work/*.yaml     case studies; the schema is src/content.config.ts
  lib/contact.ts          zod schema shared by form and endpoint
  lib/send-contact.ts     the endpoint's steps, with fetch and settings passed in so tests never send anything
  mechanisms/             rules ported from the projects, each naming its source file and commit
  motion/                 setup (GSAP, Lenis, reduced motion), one entry per page (home, case, about, contact, lost), one module per scene;
                          products.ts has the X-rays and live rules both kinds of page use
  object/                 three.js scene, plates, lighting; exports mount
  components/             one per section or control; Screen and Xbar are shared by the homepage and the case studies
  styles/                 tokens.css, then one sheet per part of the page
  pages/                  index, work/[slug], about, contact, 404, robots.txt, api/contact.ts
public/early.js           sets the mode before first paint and names the screen that travels between pages; a file, because the policy allows no inline scripts
scripts/render-stills.ts  renders the object's fallback images, and the stations of the two diagrams that scripts/parts.ts describes
scripts/cut-shots.ts      crops the screenshots the X-rays are drawn over
tests/
```

`lib/` and `mechanisms/` never touch the DOM. `concepts/shared/mechanisms.js` is their starting point and has a self-check.

## Motion architecture

- One setup module registers plugins and decides the mode once: desktop, phone or still, through `gsap.matchMedia()`.
- Each scene is a function that takes its section and is reverted by the same `matchMedia` context.
- A scene that throws is reported and skipped; the others, and the menu, still start. The contact form is not a scene: it starts once and no layout change touches it.
- Content is in the HTML and visible by default. Hiding for a reveal happens only under a class that script adds.
- The object renders only when something changed and it is on screen. Pixel ratio is capped at 1.5 on desktop and 1.75 on phones; 2 cost about 12 fps.
- The object is built in small steps with a pause between them. In one piece it blocked the page for half a second.
- Fallbacks: no WebGL, a lost graphics context, reduced motion or a failed download all leave the still image in place.

## Fonts

The Fontshare fonts in directions A and B may be self-hosted, but their files may not be redistributed through a repository, and may not be
subset. **Option 3 is in use** until Gaurav says whether the repository will be public:

1. **Private repository**, fonts self-hosted. Simplest. *Recommended.*
2. **Public repository**, fonts fetched at build time from a private store.
3. **Public repository**, fonts from the Fontshare API. Adds a third party, with no availability guarantee.
4. **Open-licence fonts** instead. Changes the look; candidates are in `docs/reference-board/font-licensing.md`.

With option 3, request each family in its own stylesheet link. On 2026-12-24 a request for two families returned only the first, which left
concepts A and B partly in a system font until it was caught.

## Development dependencies

`sharp` (crops, stills, comparing pictures in tests) and `vite` (serves the bench that renders the stills) also come with Astro. They are declared because scripts import them.

## Performance budgets

| | Budget | Concept A today |
|---|---|---|
| Script before the 3D object | 75 KB gzip | about 65 KB |
| 3D, after first paint | 170 KB gzip | 151 KB |
| First load, everything | 900 KB | 1,353 KB, from an uncompressed local server |
| Frame rate while scrolling | 60 fps | phone emulation 60; desktop 60 on a 1x display, 56 to 58 on a 2x display |
| Longest task while scrolling | 100 ms | 60 to 69 ms on desktop; no long tasks in phone emulation |

No real phone and no Safari has been tested yet.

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
| Unit | ported rules against the original projects' expected values, contact schema |
| Integration | endpoint with email mocked: valid, invalid, honeypot, failed visitor check, provider failure, missing configuration |
| End to end | On two builds, without and with Cloudflare's published test key. Navigation, menu, signature interaction by pointer, touch and keyboard, structure view, form states, 404, back and forward, reload mid-page, no WebGL, no JavaScript, reduced motion |
| Visual | screenshots of every section at seven widths and several scroll depths, looked at by someone who did not build it |
| Accessibility | axe on every route, plus manual keyboard and screen-reader passes |
| Performance | Lighthouse on the production build; frame times while scrolling; one real Android phone and one iPhone |

## Repository hygiene

`docs/reference-board/img/` holds other people's websites and is ignored by git. `docs/` describes weaknesses in his repositories, so it must
be removed or kept private before this repository is published.

## Deployment

Pull requests run type checking, lint, tests and build. Deployment to Vercel happens only when Gaurav authorises it.
Real email delivery is tested once on a preview deployment before the contact page is called working.
