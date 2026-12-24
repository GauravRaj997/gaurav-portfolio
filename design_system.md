# Design system

Source: security printing. Paper and ink that show when something has been altered. Reference for the look: `preview/`.

## Colour

| Token | Value | Use | On stock | On deep stock |
|---|---|---|---:|---:|
| `--stock` | `#E6ECE6` | page | | |
| `--stock-deep` | `#D3DED6` | fields, quiet panels | | |
| `--ink` | `#14231E` | text | 13.6 | 11.8 |
| `--ink-soft` | `#465650` | secondary text | 6.5 | 5.6 |
| `--void` | `#B3202A` | a failed check or error, nothing else | 5.6 | 4.8 |
| `--ink-sentinel` | `#14614A` | QA Sentinel | 6.2 | 5.4 |
| `--ink-winter` | `#9A3F08` | Winter Arc | 5.8 | 5.0 |
| `--ink-igri` | `#234F9C` | IGRI | 6.6 | 5.7 |
| `--ink-medread` | `#96215B` | MedRead | 6.6 | 5.7 |

All text pairs meet WCAG 2.2 AA (4.5:1). Red is never the only signal: a failed check also changes the seal, the type cut and the wording.
A project's ink may flood its case-study header, with stock-coloured text. No gradients, no shadows, no transparency as decoration.

**Theme:** light only. The concept is ink on stock.

## Typography

| Family | Role | Licence |
|---|---|---|
| Redaction (400) | statements, project names, claims | SIL OFL 1.1 |
| Redaction 35, 50 and 70 | an altered claim only | SIL OFL 1.1 |
| Archivo Variable (width and weight) | body, navigation, controls, headings inside case studies | SIL OFL 1.1 |
| Commit Mono (400) | hashes and code only | SIL OFL 1.1 |

Licences were read from the Fontsource packages on 2026-12-24. Fonts are self-hosted, latin subset, `font-display: swap`,
with the display and body files preloaded.
PP Neue Montreal was ruled out: it needs a paid licence for web use.

| Step | Size | Line height |
|---|---|---|
| statement | `clamp(2.75rem, 7.2vw, 7.5rem)` | 0.98 |
| project | `clamp(2.5rem, 5.5vw, 5.5rem)` | 1.0 |
| claim | `clamp(1.5rem, 2.5vw, 2.375rem)` | 1.18 |
| heading | `clamp(1.375rem, 1.8vw, 1.75rem)` | 1.2 |
| body | `1.0625rem`, `1.1875rem` for case-study text | 1.55 |
| small | `0.9375rem` | 1.45 |

Rules: sentence case everywhere. No label above a heading unless it carries information. Headings inside pages use Archivo at
112% width and weight 600. Measure stays under 68 characters. Nothing smaller than 15px except hashes at 13px.

## Grid and spacing

- 12 columns, gutter `clamp(1rem, 2vw, 2rem)`, page margin `clamp(1.25rem, 4.5vw, 5rem)`, maximum width 1680px.
- Compositions are asymmetric: text usually spans 1–7 or 6–12. No row of three equal boxes.
- Spacing scale (rem): 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4.5, 7, 10.
- Corners are square. Rules are used only to separate rows of the same kind.

## Breakpoints

Set by content, not device: 40rem (claims gain a seal column), 62rem (two-column compositions), 90rem (statement and head seal side by side at full size).
Verified at 320, 375, 390, 768, 1024, 1440 and 1920.

## The seal

- Input: a 32-byte SHA-256 hash. Bytes choose petal counts, amplitudes and phase. The same hash always gives the same figure.
- Two plates: **recorded** (from the stored hash) and **current** (from the text on screen). In register they read as one figure.
- Sizes: head up to 704px, case-study header up to 672px, claim 104px (64px on phones), index 52px. Fewer strands at small sizes.
- Seals are hidden from assistive technology; the adjacent text states the result.
- Never draw a seal from random data or use one where nothing was hashed.

## Iconography

None by default. Words are clearer for the few actions that exist. If one becomes necessary, draw it as a 1.5px stroke on a 20px grid.

## Components and states

| Component | States |
|---|---|
| Text link | underline 1px; hover 2px; focus ring |
| Button | ink fill; hover project ink; active moves 1px; disabled keeps its label and shows why nearby |
| Claim | matches, altered, removed, link broken |
| Field | rest, focus, invalid (message below, linked with `aria-describedby`), disabled while sending |
| Menu (small screens) | closed, open as a full sheet, returns focus on close |
| Contact form | idle, invalid, sending, sent, failed |

Focus: 3px solid `--ink`, 3px offset; stock-coloured on flooded areas. Touch targets are at least 44px.

## Motion

| Movement | Meaning | Timing |
|---|---|---|
| Plates come into register | this was checked | 900ms, once per seal, when it enters view |
| A seal changes shape | the text changed | 450ms |
| Route change | the project's seal moves to its place on the next page | 400ms, native view transition |
| Menu, disclosure | direct response | 200ms |

One easing: `cubic-bezier(.2, .7, .1, 1)`. No fade-and-rise on sections, no parallax, no scroll hijacking.
With `prefers-reduced-motion: reduce`, plates start in register and changes are instant.

## Accessibility

- Semantic landmarks, one `h1`, headings in order, skip link.
- Claims are real text fields with labels. Results use a polite live region, debounced so typing is not interrupted.
- Every mechanism has native controls and a text result.
- Content works at 200% zoom and 320px width.
- Statements are never conveyed by a seal alone.

## Writing

Plain, first person, specific. State the limit next to the result. Do not use: passionate, seamless, innovative, cutting-edge,
crafting, journey, leverage, unlock. Numbers appear only with a source.
