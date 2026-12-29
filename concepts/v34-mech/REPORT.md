# The G becomes its own product: report on the prototype

Prototype only. Nothing is committed, pushed, merged or deployed. V3.3 (`dc0f503`) and `concepts/v34` are unchanged.

| | |
|---|---|
| Starting commit | `dc0f503` "About is him now, in his own words" |
| Branch | `v3.4-site`, work uncommitted in `concepts/v34-mech/` |
| Homepage | http://127.0.0.1:4936/ |
| Viewer (left out of a release build) | http://127.0.0.1:4936/prototype/g-transformation, phone: `?shape=tall`, other studies: `?concept=nested`, `?concept=folding` |
| V3.3 to compare | http://127.0.0.1:4381/ |
| Films and stills, offline | `gallery/index.html` |
| Start again | `tools/serve.sh` (`--no-build` to skip the build) |

## The three studies

Scored by the builder, from films. B and C stayed studies; only A was refined, so its lead is partly polish.

| | Weight | A chassis | B sliding slats | C folding leaves |
|---|---|---|---|---|
| Believable | 25 | 8 | 6 | 5.5 |
| Continuous | 20 | 8 | 6 | 6.5 |
| Original | 15 | 8 | 6 | 7 |
| Comes from the G | 15 | 8.5 | 7 | 6.5 |
| Usable | 10 | 7.5 | 7.5 | 7.5 |
| Phone | 10 | 8 | 7.5 | 6 |
| Speed | 5 | 8.5 | 8.5 | 8.5 |
| **Weighted** | | **8.1** | **6.6** | **6.5** |

A keeps the engraved name whole and in sight to the end. B slides it under itself, C turns it away, and C's leaves end as loose flaps round the frame.

## What each part is and becomes

The front plate is cut into nine rigid bodies with thickness, bevels and hollow backs. No body is scaled or swapped.

| Part | In the letter | Movement (share of 2.7 s) | In the product |
|---|---|---|---|
| Four corners | Corners of the G | Outward on two axes, back in | Corners of the frame, hold bolts and forks |
| Top bar | Top stroke | Up 20-42 %, home 64-86 % | Top of the frame, with a lip |
| Left bar | Back of the G | Out 24-45 %, home 60-82 % | Left side, with a lip |
| Bottom bar | Lower stroke with the name | Down 27-48 %, home 64-86 % | Deeper lower side, name still readable |
| Right block | Right end of the G | Out 27-46 %, home 61-83 % | Right side |
| Arm | The bar inside the G | Slides under the right block | Stays inside it |
| Copper slides, spine, reach | Hidden in the hollow bodies | Drawn out as the bodies part | Visible rails between the bodies |
| Glass, two halves | One in the opening, one under the plate | Meet, then come forward 41-59 % | The display |
| Four rods | Hidden behind | Carry the display 27-65 % | Withdrawn |
| Four forks | Hidden behind the corners | Take the display over 45-56 % | Hidden behind the closed frame |
| Four bolts | Hold the letter | Turn out, leave, return, screw in | Hold the frame |

## Joining the page to the metal

One number from 0 to 1 decides every position, so the way back is the same way. The leaderboard is a real page element under a transparent hole in the picture. It exists once, for screen readers too.

- Largest distance between page and glass: 0.09 px on desktop, 0.29 px on a phone; 0 in each of the three frames before the handover. The limit was 1-2 px.
- Opening 2.78 s, back 0.93 s when the reader passes quickly (1.7 s otherwise).
- One more kill takes Charlie to 26 points and third place.

## Speed

Headless Chrome on this Mac, final build. The phone rows use a phone layout with the processor slowed four times. That is not a phone.

| | Average | 95 % | Worst | Over 25 ms |
|---|---|---|---|---|
| Desktop, open | 16.8 ms | 16.8 | 33.3 | 1 of 165 |
| Desktop, close | 16.7 | 16.7 | 16.8 | 0 of 55 |
| Phone layout, open | 16.9 | 16.8 | 33.3 | 2 of 163 |
| Phone layout, close | 17.6 | 16.7 | 50 | 2 of 52 |

No long tasks. After six more cycles memory went from 7.8 to 8.1 MB; listeners and page nodes did not grow. 137 draw calls, 73 geometries, 17 textures.

An earlier run the same day, on a busier machine, had 9 of 158 desktop frames over 25 ms.

## Checks

| Check | Result on the final code |
|---|---|
| Type check, ESLint | Clean |
| Unit tests | 131 of 131, including collisions between solids at 101 steps |
| Browser tests, Chrome | 269 of 271 in the last full run; the two others fixed since, see below |
| Sizes | Opening, landing, buttons and text clear at all 16 desktop and phone sizes; 844 by 390 tested separately. All emulated |
| WebKit and Firefox engines, desktop size | Open, save 26 points, close: works. Checked shortly before the last fork timing and focus changes |
| WebKit, phone size | Opens and lands; saving and closing not confirmed |
| Lighthouse, phone, homepage | Accessibility, best practices and SEO 100. Checked before the same last changes. It does not score performance here |
| Project screenshots | All 18 pictures on the four pages load, keep their shape and are at least as sharp as their box at normal density |

The two failures were both on the About page that came with the earlier V3.4. Both were fixed afterwards, and all 35 tests of the project, About and contact pages have since passed, though not in one run; the full suite was not run again:

- The test expected five pictures of older versions; it now tests the version buttons and the enlarged picture.
- The version buttons showed without JavaScript, where they do nothing. Now they are hidden there and all six pictures show.

Two faults found by the full run and dealt with: a control reached with the Tab key could be invisible while the machine was still opening (fixed, it now shows at once), and one test measured the page in mid-movement (the test now waits for the movement to end).

## Refinement passes

1. Three studies; bodies that passed through each other, found by the collision test.
2. Proportions of the closed frame, power-on, seams, rods.
3. After review 1 (7.4): name kept whole, lips, right side closed, phone staged in the middle.
4. After review 2 (7.9): forks, slower closing, tidier corner.
5. After review 3 (8.1): forks earlier, camera settled sooner, smaller open frame on a phone.
6. After review 4 (8.2): forks as early as the glass allows without touching it, last copper chip removed.

## Scores

By an agent that did not build it, from films and frames, not live use.

| | V3.3 | Earlier V3.4 | New V3.4 |
|---|---|---|---|
| Believable | 2 | 4 | 8.3 |
| Continuous | 3 | 4.5 | 8.2 |
| Original | 3 | 5 | 8 |
| Comes from the G | 3 | 3.5 | 8.5 |
| Usable | 8 | 8 | 7.5 |
| Phone | 6.5 | 6.5 | 8 |
| **Overall** | **3.5** | **4.8** | **8.2** |

The target was 9.5. It is not reached. Its weakest moment, by the same reviewer: the frame is fully open and for about 0.35 s nothing visible touches the glass.

## Known faults

- Bolts leave and return from outside the picture. A real machine would have to put them somewhere.
- In the resting letter the bolts pass through the place where the hidden glass lies. Nobody can see it, but it is not possible in metal.
- Rods lengthen by scaling, like an aerial without visible sections.
- Between about 38 % and 50 % only the hidden rods carry the glass, so it looks unsupported.
- The desktop frame grows, then shrinks as it closes, so part of the closing reads as a zoom.
- The rails are flat copper with one groove.
- Bolts cross the headline for a moment as it leaves. V3.3 does this too.
- On the way back, the name badge covers the frame's upper left corner for a moment on desktop.
- The resting letter now has thin visible seams. 8.3 % of its pixels differ from V3.3; the outline is the same. The still picture shown without 3D is still the old one, without seams.

## Changed outside the movement

Focus ring on project pictures, sharper files for cropped screenshots, the leaderboard form at small sizes, and a test that wrongly counted a sideways-scrolling row as overflow.

## Not verified

Real phones, Safari and Firefox as installed by a person, a screen reader, and Lighthouse's performance score were not run.
