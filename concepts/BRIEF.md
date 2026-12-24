# Shared brief for the three homepage concepts

Three high-fidelity, animated homepage prototypes. They must look like the work of three different studios. The client
rejected V1 for being a static, text-heavy technical journal: pale, serif, circular ornaments, basic buttons, invisible name.

He wants: bespoke, art-directed, cinematic, visibly animated, instantly readable. A recruiter must know **who he is and what
he builds within ten seconds**, and see a real product screenshot in or right after the first screen.

## Facts (use only these)

- **Name:** Gaurav Raj Gurjar. **Identity:** Software engineer.
- **Position:** "I design and build complete products: web apps, mobile apps, and the systems behind them." You may tighten the wording, not the meaning.
- **GitHub:** https://github.com/GauravRaj997 (on GitHub since 2023)
- **LinkedIn, résumé, public email, location, employer, job title, years of experience: UNKNOWN.** Never invent them. Show LinkedIn, Résumé and Email as designed slots that are visibly waiting for him (for example text plus "link to add"), not as dead links. The Background section may use only what is here and one short, designed placeholder: "Role, company and dates go here once Gaurav confirms them."
- Do not claim users, awards, clients, metrics or performance figures.

### Featured projects

**IGRI Season 2**: tournament platform for an Indian GTA V invitational. Teams register, organisers run matches from an admin panel, and the leaderboard is calculated from results. Next.js, Supabase, PostgreSQL. Live: https://igri-five.vercel.app. Source private.
Engineering: the rules live in the database, so two simultaneous registrations cannot both slip through; results save as one transaction; triggers record every admin change.
Images: `/shots/igri/` walkthrough-home.webp (1920×1200), walkthrough-home-full.webp (1920×3725), leaderboard, match-results, admin-dashboard, admin-activity-log (1920×1080), admin-enter-results, rules-scoring (1920×1200), mobile-home, mobile-leaderboard (780×1688). Look: white, black condensed type, red and blue. Caption when needed: "Shown with sample teams".

**Winter Arc**: offline 90-day home training app. Four times set the whole day; it suggests progression and never forces it. React Native, Expo, TypeScript. Source: https://github.com/GauravRaj997/winter-arc
Engineering: plan, schedule and progression logic is pure TypeScript with no React or storage imports, covered by 14 tests; everything stays on the device.
Images: `/shots/winter-arc/` today-dashboard, day-timeline, 90-day-map, focus-set-logger, rest-timer, workout-list, workout-plan (.webp, 1170×2532 phone screens), log-set-flow.mp4. Look: near-black navy, electric blue, amber, green, violet.

**MedRead**: turns a photographed prescription into a typed copy, and sends unclear ones to a person. Next.js, BullMQ, Redis, PostgreSQL, Google Vision. Source: https://github.com/GauravRaj997/medread
Engineering: public app, private admin and worker are separate; readings under 75% confidence are never completed without review.
Images: check `/shots/medread/`. If empty, show it through its working review gate (`gate()`), using invented sample text only.

### Currently building (smaller, clearly separate)

**GitFlare**: drafts posts, résumé bullets and READMEs from real commits, and marks down buzzwords. Next.js, Gemini. Source: https://github.com/GauravRaj997/GitFlare. Images: `/shots/gitflare/` studio-overview, buzzword-warning, post-editor-clean (.webp 2880×1800), hook-analyser.mp4.
**QA Sentinel**: foundations for an independent QA auditor. TypeScript, SQLite. Source: https://github.com/GauravRaj997/qa-sentinel. No screenshots exist.

### Capabilities (each proven by a project above)

- Web applications: Next.js, React, TypeScript, JavaScript
- Mobile: React Native, Expo, offline-first storage
- Data and backends: PostgreSQL, Supabase, Prisma, Redis queues, object storage
- AI and document processing: Google Vision, Gemini, Tesseract
- Quality: automated tests, type checking, CI

`/shared/mechanisms.js` exports the projects' real rules: `leaderboard()`, `generateSchedule()`, `gate()`, `authenticity()`. Operable product moments are encouraged.

## Required on every homepage

Wordmark or monogram (custom drawn, not just typed), animated navigation incl. an animated full-screen mobile menu, hero,
three featured projects, currently building, capabilities, background, contact invitation, a designed footer with name,
identity, navigation and links. Case-study and contact pages do not exist yet: their buttons use `<button data-later>` and show a
small in-style notice, "This page gets built once you choose a direction."

## Motion

Design motion first; it is the reason V1 was rejected. Each concept needs: a hero entrance (2.5 s at most, content readable by
1.5 s, never blocking input), type reveals, scroll-driven project storytelling, image masks, crafted hover and press states, and
**one signature interaction** named in its art direction. Scroll-linked work uses `transform`, `opacity`, `clip-path` only. Native scroll
position stays the source of truth: no hijacking, no snapping, at most two pinned chapters. Do not put the same fade-up on every section.

- GSAP 3.15: `/vendor/gsap/dist/{gsap,ScrollTrigger,SplitText,Flip,CustomEase,Draggable,Observer}.min.js` (classic scripts) or ESM at `/vendor/gsap/index.js` etc.
- Lenis 1.3.32: `/vendor/lenis/dist/lenis.min.js` (global `Lenis`) and `lenis.css`. Drive it from the GSAP ticker: `lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t*1000)); gsap.ticker.lagSmoothing(0)`. Desktop pointer devices only.
- three 0.188: import map `"three": "/vendor/three/build/three.module.js"`.
- Use `gsap.matchMedia()` for desktop, phone and `(prefers-reduced-motion: reduce)`. SplitText: `SplitText.create(el, {type:'lines', mask:'lines', autoSplit:true, onSplit(self){ return gsap.from(self.lines, …) }})`, after fonts load.
- Reduced motion: complete, readable, composed final states. Support `?still` in the URL to force it.
- Pause canvases and video off screen and when the tab is hidden. Cap DPR at 2.
- Without JavaScript the content must be visible: hide things only under an `html.js` class.

## Avoid (these read as generated)

Uppercase tracked labels, an eyebrow above headings, `01 / 02 / 03` numbering, middle-dot meta strings, arrows appended to links, monospace
micro-labels, one accent-coloured word in a headline, rounded card grids, glassmorphism, purple gradients, blobs, floating particles, marquee
tickers of tech names, a custom cursor dot that only follows, percentage skill bars, "Let's work together", "passionate", "crafting",
fake terminal windows, technology logo walls, slogans set larger than his name. Do not repeat circular ornaments (a V1 complaint).

Copy is short, plain, sentence case, specific. Limitations do not appear on the homepage, except "in progress" on the building section.

## Quality floor

- No horizontal overflow at 320, 390, 768, 1024, 1440, 1920. The phone layout is composed, not just stacked. No essential hover on touch.
- Text contrast 4.5:1 (3:1 large). Visible focus. One `h1` containing his name. Landmarks, alt text, skip link, touch targets of 44px.
- Canvas and decorative duplicates are `aria-hidden`; the signature interaction works by keyboard.
- Zero console errors. Smooth on a laptop: check there are no long tasks while scrolling.
- Plain HTML, CSS and JS in the concept's own folder: `index.html`, `style.css`, `main.js`, plus own assets. Do not edit anything outside it.

## Loop

The server already runs at http://localhost:4180 (if not: `node concepts/serve.mjs`). Write a Playwright script (playwright-core at
`/Users/roop/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core`, `channel: 'chrome'`, WebGL args `--use-angle=metal`) in your own scratch folder.
Capture 1440×900 and 390×844: hero at 0.3, 0.8, 1.5 and 3 s; every section at several scroll depths using real wheel steps so scroll-linked
states are true; the signature interaction in use; the open mobile menu; hover states; `?still`. **Look at every capture**, write down what is weak,
fix it, repeat. At least three full rounds. Judge it as an Awwwards juror would, not as a developer checking that it runs.
