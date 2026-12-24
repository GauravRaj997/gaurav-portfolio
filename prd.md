# Product requirements

## Purpose

Let a technical reader judge Gaurav's engineering from evidence, and contact him if they like what they find.

## Audience

| Reader | Has | Needs |
|---|---|---|
| Hiring manager or recruiter | Under a minute, often on a phone | Who he is, what he builds, résumé, contact |
| Senior engineer or interviewer | Ten minutes | Decisions, trade-offs, limits, source |
| Potential client or collaborator | A few minutes | Proof that he finishes things, a way to write to him |

## Journeys

1. **The skim:** opens the homepage, understands the position and sees four projects without interacting, opens the résumé or contact.
2. **The check:** alters a claim, sees the seal fail, follows a claim to its source, reads a case study to its limits.
3. **The deep link:** lands on a case study from a message, understands it without the homepage, moves to the next project.

## Pages

| Route | Contents |
|---|---|
| `/` | Statement, sealed claims, four projects, how I work, contact invitation |
| `/work` | The project index |
| `/work/[slug]` | Case study |
| `/about` | Background, strengths, working principles |
| `/contact` | Form and verified links |
| `404` | Says the page is missing and offers the project index |

## Functional requirements

**Claims (signature interaction)**
- F1. Each claim shows its text, a link to its source and a seal computed from its recorded hash.
- F2. Editing a claim recomputes its hash. A mismatch shows both plates, prints the line in a degraded cut and says so in words.
- F3. Removing a claim breaks the link at the next claim, or reports a missing end if it was the last.
- F4. One action restores the recorded text.
- F5. The result is announced to screen readers. Everything works by keyboard and touch.
- F6. Without JavaScript the claims, sources and recorded seals are still readable.
- F7. The limit of the scheme is stated beside it.

**Case studies**
- F8. Each contains: overview, problem, contribution, architecture, decisions, challenges, trade-offs, testing, outcome, limits, links.
- F9. Each has one working mechanism ported from the project, naming the source file and commit.
- F10. A missing demo or private repository is stated, never implied by a dead link.

**Contact**
- F11. Name, email, subject and message are validated in the browser and again on the server with one shared schema.
- F12. States: idle, invalid, sending, sent, failed. A failure keeps what was typed.
- F13. Spam protection and rate limiting run on the server.
- F14. If email is not configured the endpoint returns an error and the page says so. It never pretends to send.

**General**
- F15. Every visible control works. An unavailable link is not rendered.
- F16. Back, forward and deep links work.

## Acceptance criteria

- No horizontal scroll at 320, 375, 390, 768, 1024, 1440 and 1920 px.
- Every claim's recorded hash matches its text at build time, or the build fails.
- Every source link in a public repository returns 200.
- axe reports no violations on any route; keyboard-only and reduced-motion passes are done by hand.
- With reduced motion, nothing moves and nothing is lost.
- Lighthouse 95 or higher in all four categories on a production build. LCP under 2.5 s, CLS under 0.1.
- INP under 200 ms is a field metric. The lab proxy is Total Blocking Time; field INP is reported only once real data exists.

## Success after launch

- A reader can name one specific thing he builds after 30 seconds (ask five people).
- Interviewers refer to a decision or limit from a case study.
- Contact messages arrive and are answered.

## Out of scope

Blog, CMS, analytics that need a consent banner, accounts, comments, dark theme, live GitHub statistics.

## Blocked until answered

See "Needed from Gaurav" in `Brain.md`. Without those answers the site ships without the affected project, link or sentence.
