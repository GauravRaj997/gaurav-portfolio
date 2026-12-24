# Architecture

Status: proposed. Nothing here is built except the throwaway preview in `preview/`.

## Decision summary

| Area | Choice | Why |
|---|---|---|
| Framework | Astro, static output, one on-demand endpoint | Nearly all of the site is text. Astro ships no JavaScript unless asked |
| Language | TypeScript, strict | |
| Styling | CSS custom properties and scoped component styles | No library; nothing to override |
| Interactivity | Small framework-free modules | Four mechanisms and a form do not justify a UI runtime |
| Content | Astro content collections, MDX with a zod schema | A missing case-study section fails the build |
| Motion | CSS, Web Animations API, native view transitions | See below |
| Email | Resend over `fetch` | One HTTP call; no SDK |
| Validation | zod, one schema shared by browser and server | |
| Tests | Vitest, Playwright, axe | |
| Hosting | Vercel | Already used for IGRI |

### Astro over Next.js

Gaurav's repositories use Next.js, and a Next.js site would show that directly. The cost is a React runtime on pages that are
text. The case studies already evidence Next.js. If showing it in this repository matters more to him than page weight, Next.js
with static rendering works with the same content and modules.

### Dependencies considered and not used

- **GSAP, ScrollTrigger, Motion:** the design has one signature movement and native APIs cover it. Reconsider if approved motion needs sequencing they cannot do.
- **Lenis:** changes how scrolling feels for everyone, which the brief also warns against.
- **Three.js / React Three Fiber:** the seals are flat line work. SVG is sharper and works without WebGL.
- **GitHub API:** claims cite fixed commits. Live data adds a failure mode without adding evidence.

## Structure

```
src/
  content/work/*.mdx      case studies
  content/claims.json     claim text, source and recorded hashes
  lib/seal.ts             hash to figure (pure)
  lib/chain.ts            row hash, row link, verify (pure)
  lib/contact.ts          zod schema shared by form and endpoint
  mechanisms/             logic ported from the projects, each naming its source commit
  components/             Seal, Claims, Header, CaseStudy parts
  layouts/
  pages/                  index, work, about, contact, 404, api/contact.ts
scripts/seal-claims.ts    recomputes recorded hashes after a deliberate content change
tests/                    unit and end-to-end
```

`lib/` and `mechanisms/` do not touch the DOM, so they are tested directly.

## Claims and sealing

- Row hash: `sha256(canonicalJson({ seq, text, source }))`.
- Row link: `sha256("portfolio/row-link/v1\n" + previousLink + "\n" + rowHash)`, starting from a genesis value.
- Recorded values are committed in `claims.json`, not derived at build time; otherwise the check would compare text with itself.
- A unit test verifies the chain, so text edited without re-sealing fails CI.
- The browser recomputes hashes with `crypto.subtle`, which needs HTTPS or localhost.
- **Limit:** the hashes ship with the page. This shows that a line changed after sealing. It does not prove a line is true and does not stop someone who rewrites everything. The page says so.

## Rendering, caching, performance

- All pages are prerendered, seals included as inline SVG, so the first view needs no script.
- Budgets: 40 KB compressed JavaScript per page, 120 KB fonts on first view, no layout shift from seals (fixed aspect ratio).
- Archivo with both axes is 90 KB. Subset it to the glyphs and widths used before launch.
- Hashed assets are cached as immutable; HTML revalidates.
- Images come from Astro's image pipeline with explicit dimensions, lazy below the fold.

## Contact endpoint

`POST /api/contact`

1. Require a JSON body under 16 KB and a same-origin request.
2. Validate with the shared schema. Lengths are capped and line breaks are rejected in name and subject.
3. Honeypot field, then Cloudflare Turnstile verification on the server (the same approach as IGRI).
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

## Security

- Content Security Policy without `unsafe-inline` scripts; Turnstile is the only third-party origin.
- `Referrer-Policy`, `X-Content-Type-Options`, `frame-ancestors 'none'`, HSTS.
- Edited claims are written with `textContent`, never as HTML.
- Message contents are not logged.

## SEO

Per-page title, description and canonical; share image generated per project from its seal; sitemap; `robots.txt`; `Person` and
`SoftwareSourceCode` structured data containing only confirmed facts.

## Testing

| Level | Covers |
|---|---|
| Unit | chain (edit, remove, forge, last row), seal determinism, ported mechanisms against the original projects' expected values, contact schema |
| Integration | endpoint with email mocked: valid, invalid, honeypot, failed visitor check, provider failure, missing configuration |
| End to end | navigation, menu, claims by keyboard, form states, 404, back and forward, reduced motion, seven widths for overflow |
| Accessibility | axe on every route, plus a manual keyboard and screen-reader pass |
| Performance | Lighthouse on the production build, with the environment recorded |

## Deployment

Pull requests run type checking, lint, tests and build. Deployment to Vercel happens only when Gaurav authorises it.
Real email delivery is tested once on a preview deployment before the contact page is called working.
