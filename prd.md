# Product requirements

Status: V2, approved 2026-12-25. See `Brain.md`.

## Purpose

Make a recruiter remember Gaurav and a client write to him, by showing finished products beautifully and proving he built every layer.

## Audience

| Reader | Has | Needs |
|---|---|---|
| Recruiter or hiring manager | Under a minute, often on a phone | Name, role, real products, résumé, contact |
| Client or collaborator | A few minutes | Proof he finishes things, a sense of taste, a way to write |
| Senior engineer or interviewer | Ten minutes | Architecture, decisions, trade-offs, source |

## Journeys

1. **The skim:** opens the homepage, reads name and role, sees three products, opens the résumé or contact.
2. **The play:** pulls the monogram apart, opens a product's layers, reads one case study.
3. **The deep link:** lands on a case study, understands it without the homepage, moves to the next.

## Pages

| Route | Contents |
|---|---|
| `/` | Hero, featured work, layers (capabilities), currently building, background, contact invitation, footer |
| `/work/[slug]` | Case study for each featured project |
| `/about` | Verified background, capabilities with evidence, how he works |
| `/contact` | Form and verified links |
| `404` | Says the page is missing and offers the work |

No `/work` index: three or four projects fit on the homepage. Add one at seven.

## Functional requirements

**Identity**
- F1. Name, "Software engineer" and at least one real product screen are visible in the first screen at 1440×900. On a phone, name and role are in the first screen and the product screen follows within one short scroll.
- F2. The full name is readable at rest. The monogram never hides a letter.
- F3. The hero has one primary action (the work) and one secondary (contact).

**Signature interaction**
- F4. The monogram separates into four plates by drag, by a labelled range control and by scroll.
- F5. Each plate names a layer and its capabilities, with links to the projects that prove them.
- F6. On each featured project, the screen lifts away to show its real structure, in register with the screenshot.
- F6a. In IGRI's structure view, a visitor can change a match result and see the project's own rule recalculate the ranking, including its refusal of two teams on one place.
- F6b. A replayable light through the four plates shows what one save does. It states only what the product really does.
- F7. All of it works by keyboard and touch. Without WebGL a rendered still takes its place.

**Projects**
- F8. Each featured project has its own composition, its own way of arriving and at least one real screenshot.
- F9. At least two projects run their real rule in the page (Winter Arc's schedule, MedRead's review gate, IGRI's scoring).
- F10. Case studies contain: problem, solution, his contribution, architecture, challenges, decisions, verified outcome, limits, links.
- F11. Private source or a missing demo is stated, never implied by a dead link.

**Contact**
- F12. Name, email, subject and message are validated in the browser and again on the server with one shared schema.
- F13. States: idle, invalid, sending, sent, failed, each with its own motion. A failure keeps what was typed.
- F14. Spam protection and rate limiting run on the server.
- F15. If email is not configured the page says so. It never pretends to send.

**General**
- F16. Every visible control works. An unavailable link is not rendered on the published site.
- F17. Back, forward, reload and deep links work during and after page transitions.
- F18. The footer holds name, role, navigation and social links.

## Acceptance criteria

- Five people who have not seen the site can each say, after ten seconds, what his name is and what he does.
- The motion inventory in `design_system.md` is implemented and has been watched in a browser, with recordings.
- No horizontal scroll at 320, 375, 390, 768, 1024, 1440 and 1920 px. No text covered by a screenshot at any scroll position.
- 60 fps median while scrolling on a laptop, no scroll-time task over 100 ms. Checked on one real mid-range Android phone and one iPhone.
- axe reports no violations on any route. Keyboard-only, reduced-motion and screen-reader passes are done by hand.
- Reduced motion loses no content.
- Lighthouse on the production build: accessibility, best practices and SEO 95 or higher; performance 85 or higher on mobile with the 3D object. LCP under 2.5 s, CLS under 0.1.
- Every link opened, every claim traced to a source.

V1 asked for a performance score of 95. That is not realistic with a live 3D hero, so the target is lower and the frame-rate rule is added.

## Out of scope

Blog, CMS, accounts, comments, a light/dark switch, live GitHub statistics, sound, analytics that need a consent banner.

## Blocked until answered

See "Needed from Gaurav" in `Brain.md`. The published site omits anything unanswered. The dashed placeholders in the concepts are for him, not for visitors.
