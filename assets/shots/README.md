# Product screenshots

Captured 2026-12-24 with Playwright and headless Chrome from running builds of each repository. No image was retouched; PNG captures were only re-encoded to WebP.
Desktop captures are 1440x900 at 2x (2880x1800). Phone captures are 390x844 at 3x (1170x2532).

## winter-arc

Commit `eb612155c7339f32da05b4a8d4fa6d8e444c4cdb`, local web export (`expo export -p web`), unmodified source. It is the web build at phone size, not a capture from a phone.

**The history is demo data, not Gaurav's training record.** It was entered through the app's own screens with the browser clock moved to each date:

- Onboarding: start date 2026-11-17, weight 68 kg (made up), name blank, all other fields left at the defaults.
- 17 Nov to 23 Dec: tasks ticked for 35 of 37 days (25 Nov and 7 Dec left empty; 20 Nov, 29 Nov, 6 Dec and 14 Dec partly done).
- Workouts: every set logged on Thursdays and from 18 Dec onwards. On earlier training days "Finish early" was pressed with no sets logged.
- 24 Dec, clock at 05:36 and then 13:12: that is Day 38.

| File | Shows |
|---|---|
| `winter-arc/today-dashboard.webp` | Today at 13:12: Day 38 arc, next task, four pillar rings |
| `winter-arc/focus-set-logger.webp` | One-set-at-a-time logger with last session and suggested reps |
| `winter-arc/rest-timer.webp` | 90-second rest ring, next set below |
| `winter-arc/90-day-map.webp` | 90-day completion grid and low-energy switch |
| `winter-arc/day-timeline.webp` | Full day schedule, 4 of 11 tasks done |
| `winter-arc/workout-plan.webp` | Upper Body session before starting |
| `winter-arc/workout-list.webp` | List view of the session, 4 of 18 sets |
| `winter-arc/log-set-flow.mp4` | 8.4 s, 780x1688, muted: log a set, rest timer, next set, back to Today |

## gitflare

Commit `47f46db0d817f4c1029fc0be9df03e433f0b0141`, local production build. One constant was changed in the scratch clone: `WORKSPACE_ROOT` in `lib/git.ts` pointed to a folder holding clones of four public repositories.
It ran without a Gemini key or GitHub token, so the profile came from GitHub's public API.

**The post text was typed into the editor for the capture. GitFlare did not generate it.** AI generation was not exercised. Without a key, "Generate" returns a fixed sample story that does not use the selected repository.
The scores are the app's real rule-based analysis of the typed text. "42 reactions, 14 comments, 3 reposts" is fixed placeholder text in the app's LinkedIn preview, not real engagement.

| File | Shows |
|---|---|
| `gitflare/studio-overview.webp` | Repository picker, post styles, hook analysis, feed preview |
| `gitflare/post-editor-clean.webp` | Editor, hook score 100, feed preview with the "see more" fold |
| `gitflare/buzzword-warning.webp` | Same post with hype added: score 20, three phrases flagged |
| `gitflare/hook-analyser.mp4` | 10.1 s, 1280x800, muted: hype typed in, score falls, hype deleted, score recovers |

## medread

Commit `d495a9d31e9b405e0b7a591e12b5bbe4b168f8cb`, local production build of `apps/web`, unmodified source, no database, queue, storage or OCR connected. No file was uploaded for these images and no medical data appears in them. They show the interface, not a working prescription reading.

| File | Shows |
|---|---|
| `medread/home-light.webp` | Home and upload form, light theme |
| `medread/home-dark.webp` | Same, dark theme |
| `medread/how-it-works.webp` | Three steps and the start of the features section |
| `medread/limitations.webp` | Limitations and disclaimers |
| `medread/mobile-home.webp` | Home on a phone |
| `medread/mobile-upload.webp` | Upload form on a phone |

## IGRI

Converted on 2026-12-24 from Gaurav's own captures of 2026-10-07 (his local IGRI folder, app running on his machine).
All teams, players and results are sample data; the contact details shown are dummies (`example.com`). No real event is shown.
The repository is private: these need his permission before they are published.

| File | Shows |
|---|---|
| `walkthrough-home.webp`, `walkthrough-home-full.webp` | public home page |
| `leaderboard.webp`, `match-results.webp`, `rules-scoring.webp` | public standings, one match, scoring rules |
| `admin-dashboard.webp`, `admin-enter-results.webp`, `admin-activity-log.webp` | organiser's panel |
| `mobile-home.webp`, `mobile-leaderboard.webp` | phone layout |
| `home-desktop.webp`, `home-mobile.webp` | live site on 2026-12-24, empty state. Not for use |

## gategard

Captured 2026-12-25 from commit `b8a8012` (private repository), unmodified source and a local build of its interface, running on `localhost`. 1440x900 at 2x, saved 2200 px wide.

**No camera, person, photo or real place is involved.** The "camera" is a four-second video file of a scene drawn in code, labelled "Drawn test scene, no camera" in the picture itself. "LIVE" is the app's own badge.

**The detections are simulated.** No detection model ran. Labels, confidence and boxes were sent to the app's own frame-processing API, 42 in all. Its tracking, zones, rules, decisions, events and saved pictures are the real code. The door and alarm are simulated by the app.

- Sample setup through the API: one camera, three zones, four rules. The other three rules ship with the product.
- The recognition gallery was empty. The database started empty, so the 58 events are 42 decisions and 16 zone entries and exits.
- "DEGRADED" is the app's own warning: the disk was over 95 percent full. "Voice Alert: OFF" was switched off for the capture.
- "No target history recorded yet" on the dashboard is a gap in the product: the server does not send that list. "33 evaluations" leaves out the unknown and low-confidence decisions.

| File | Shows |
|---|---|
| `gategard/live-view.webp` | Drawn gate with three zones, a bicycle denied on the walkway, event feed |
| `gategard/rules.webp` | Seven rules by priority, with an allow and a deny for bicycles tied at 8 |
| `gategard/events.webp` | Event history with allowed, denied, monitor and low-confidence decisions |
| `gategard/event-detail.webp` | One denied event with its saved picture, zone, confidence and rule |
| `gategard/dashboard.webp` | Counts, camera preview and decision breakdown |

## portfolio

This site's own earlier homepages, for About. Captured 2026-12-28 and 2026-12-29 with Playwright and Chrome from local builds at 1440x900, not retouched. V1 is `preview/` in a 1040x650 window, cut below its opening.

| File | Version |
|---|---|
| `portfolio/v1.webp` | V1, `preview/` |
| `portfolio/v2.webp` | V2, commit `d8a2578` |
| `portfolio/v3.webp` | V3, commit `437471d` |
| `portfolio/v3-1.webp` | V3.1, commit `6ff6788` |
| `portfolio/v3-2.webp` | V3.2, commit `6bdd72e` |
| `portfolio/v3-3.webp` | V3.3, commit `dc0f503`, its About page |
| `portfolio/v3-4.webp` | V3.4, the open G at 2160x1350 |
| `portfolio/v3-5.webp` | V3.5, this version, the day dial with one time moved, at 2160x1350. Captured 2026-12-30 |

## Where each one is shown

Measured on the V3.5 production build on 2026-12-30, in Chrome with reduced motion. "A in B" means the picture is A wide and its box shows the part B of it; nothing is stretched, and every picture opens whole in the viewer.
What was wrong before, and what was done:

- **Wide screens on a phone** were whole and too small to read (a 1440 px interface at 390 px). Each now shows the part its text is about at about twice that size: `data-focus` in `src/styles/case.css`.
- **GateGard's event** was a small dialog in a large blurred page: now cropped to the dialog. Its rules and events lose the menu above them, not a row.
- **The next project's picture** lost its right side on a phone (IGRI's points, MedRead's form): its box now has the picture's own ratio.
- **Winter Arc's four equal phones** had no order: one leads, two support, and the 90-day map is told once, as the close-up that opens the whole screen.
- **Enlarging** opened a bare file on the case studies and a second, different dialog on About: one viewer for both.
- **About's log** was a stamp on a phone: it shows what was seen, how sure and the answer; the reasons are in the whole picture.

| File | Source | Ratio | Page, place | At 1440: picture in its box | At 390: picture in its box |
|---|---|---|---|---|---|
| `src/assets/cuts/look-unsure.webp` | 1147x553 | 2.07 | `/about`, loupe | 529x255 in 535x261 | 344x275 in 350x281 |
| `src/assets/cuts/winter-arc-map.webp` | 1090x850 | 1.28 | `/work/winter-arc`, picture | 746x582, whole | 350x273, whole |
| `gategard/dashboard.webp` | 2200x1375 | 1.60 | `/work/gategard`, picture | 746x466, whole | 710x444 in 370x274 |
| `gategard/event-detail.webp` | 2200x1375 | 1.60 | `/work/gategard`, picture | 1625x1016 in 846x719 | 781x488 in 370x391 |
| `gategard/events.webp` | 2200x1375 | 1.60 | `/work/gategard`, picture | 1282x801 in 855x508 | 757x473 in 390x299 |
| `gategard/live-view.webp` | 2200x1375 | 1.60 | `/work/gategard`, footer | 717x638 in 2240x1680 | 204x182 in 638x478 |
| `gategard/live-view.webp` | 2200x1375 | 1.60 | `/work/winter-arc`, next project | 691x414, whole | 370x231, whole |
| `gategard/rules.webp` | 2200x1375 | 1.60 | `/work/gategard`, picture | 1094x684 in 855x424 | 807x505 in 390x305 |
| `gitflare/buzzword-warning.webp` | 2880x1800 | 1.60 | `/`, picture | 784x490, whole | 370x231, whole |
| `igri/admin-activity-log.webp` | 1920x1080 | 1.78 | `/work/igri`, picture | 1257x707 in 1066x707 | 670x377 in 370x164 |
| `igri/admin-enter-results.webp` | 1920x1200 | 1.60 | `/work/igri`, picture | 956x598 in 846x598 | 781x488 in 370x224 |
| `igri/leaderboard.webp` | 1920x1080 | 1.78 | `/work/igri`, footer | 717x638 in 2240x1680 | 204x182 in 638x478 |
| `igri/leaderboard.webp` | 1920x1080 | 1.78 | `/work/medread`, next project | 691x414, whole | 370x231, whole |
| `igri/match-results.webp` | 1920x1080 | 1.78 | `/work/igri`, picture | 664x374 in 527x316 | 597x336 in 390x169 |
| `igri/mobile-leaderboard.webp` | 780x1688 | 0.46 | `/work/igri`, phone frame | 274x593, whole | 226x489, whole |
| `igri/rules-scoring.webp` | 1920x1200 | 1.60 | `/work/igri`, picture | 969x606 in 769x606 | 932x583 in 390x291 |
| `medread/home-dark.webp` | 2880x1800 | 1.60 | `/work/medread`, picture | 766x479 in 608x479 | 474x296 in 370x217 |
| `medread/home-light.webp` | 2880x1800 | 1.60 | `/work/gategard`, next project | 691x414, whole | 370x231, whole |
| `medread/home-light.webp` | 2880x1800 | 1.60 | `/work/medread`, footer | 717x638 in 2240x1680 | 204x182 in 638x478 |
| `medread/home-light.webp` | 2880x1800 | 1.60 | `/work/medread`, picture | 1040x650, whole | 499x312 in 390x229 |
| `medread/how-it-works.webp` | 2880x1800 | 1.60 | `/work/medread`, picture | 939x587 in 746x587 | 481x301 in 370x138 |
| `medread/mobile-upload.webp` | 1170x2532 | 0.46 | `/work/medread`, phone frame | 254x550, whole | 226x489, whole |
| `portfolio/v1.webp` | 1440x775 | 1.86 | `/about`, archive | 662x357, whole | 350x188, whole |
| `portfolio/v2.webp` | 1440x900 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3-1.webp` | 1440x900 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3-2.webp` | 1440x900 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3-3.webp` | 1440x900 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3-4.webp` | 2160x1350 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3-5.webp` | 2160x1350 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `portfolio/v3.webp` | 1440x900 | 1.60 | `/about`, archive | 662x414, whole | 350x219, whole |
| `winter-arc/day-timeline.webp` | 1170x2532 | 0.46 | `/work/winter-arc`, phone frame | 284x615, whole | 273x590, whole |
| `winter-arc/focus-set-logger.webp` | 1170x2532 | 0.46 | `/work/winter-arc`, phone frame | 414x896, whole | 273x590, whole |
| `winter-arc/rest-timer.webp` | 1170x2532 | 0.46 | `/work/winter-arc`, phone frame | 284x615, whole | 273x590, whole |
| `winter-arc/today-dashboard.webp` | 1170x2532 | 0.46 | `/work/igri`, next project | 320x414, whole | 226x287, whole |
| `winter-arc/today-dashboard.webp` | 1170x2532 | 0.46 | `/work/winter-arc`, footer | 717x638 in 2240x1680 | 204x182 in 638x478 |

Kept but not shown: the files listed above that are not in this table. `gitflare/hook-analyser.mp4` plays on the homepage from `public/shots/`.
