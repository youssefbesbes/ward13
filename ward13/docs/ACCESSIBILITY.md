# Accessibility & older-user design: Ward 13 by Dagdega

Our main users are **older people and their families**, often at night and under stress. Each rule below comes from a published standard and was **measured** with automated browser tests (Playwright + axe-core), not just checked by eye.

## Standards we follow
| Standard | What we took from it |
|---|---|
| **WCAG 2.2 AA** (W3C) | Contrast ≥ 4.5:1, a name for every control, target size, no flashing above 3 per second (2.3.1), reflow at 200% / 400% zoom, visible focus |
| **W3C WAI: "Older users and web accessibility"** | Bigger text and targets, a user-controlled text size, plain language, a clear "where am I / what do I do" on every page, no time pressure |
| **NIA / NLM "Making your website senior friendly"** | 14 px+ body text, sans-serif fonts, short sentences, numbered steps, no jargon, results stated in words |
| **Risk communication research** (Gigerenzer; Spiegelhalter) | "19 out of 100 nights" instead of "19 % probability", plus a 100-square picture of those nights |

## What changed for older users
- **One answer, in words.** "On 19 out of 100 nights like this one, treatment comes in time", with 100 coloured squares showing it (green = in time, orange = saved by your actions, grey = too late).
- **Four numbered questions** (Who? Where? When? How to the hospital?) and one big orange button, **Show the chances**.
- **Help button on every page**, plus a short help window on the first visit. It gives four numbered steps and always reminds the user: *in an emergency, press SOS or call 190*.
- **A−/A+ text size** (4 steps, up to 140%), remembered on the device.
- **One-sentence intro** at the top of every page ("Tick what is true for the home. We list the dangers…").
- **Plain page names:** Check the chances · Dangers at home · Ask the nurse · Emergency card · Map of Tunisia · Sources (experts).
- **Expert material folded away:** the chart of 10,000 nights and the "test our numbers" panel are closed by default.
- **Dangers as a numbered to-do list:** level, "how likely ●●●●○", "how serious ●●●●●" and **What to do**. This replaces the dense table.
- **Jargon removed** from what users see: median, percentile, histogram, uncertainty share, SMUR, variance decomposition, pre-mortem, room names like "Triage Room". The ghost theme stays, but every ghost has a plain name first, for example "Waiting before calling for help (The Hesitation Wraith)".
- **Calm screen:** no CRT scanlines, no lightning flashes, no blinking eyes. The neon sign glows slowly, the torch effect is lighter, and big numbers and titles use a plain font. `prefers-reduced-motion` turns all motion off.
- **Phones:** two-row header so A−/A+/Help/language are never cut off. The SOS button never covers the end of a page.

## Measured results (before → after)
| Check | Before | After |
|---|---|---|
| Text under 14 px (landing + main page) | 23 kinds of element (10.6–13.8 px) | **0** |
| Touch targets under 44×44 px | ~20 | **0** on every page |
| Jargon words visible on the main page (EN) | 11 kinds ("chaos" ×6, median, percentile, OSRM, SMUR…) | **OSRM ×2**, only in the map's legally required © attribution |
| axe-core WCAG 2.2 AA violations (landing, 6 pages, SOS) | 1 | **0** |
| Horizontal scroll at 200% zoom / 390 px phone / largest text | none | **none** (also in Arabic and Darija RTL) |
| Flashes per second | lightning ×2 and fast tube flicker | **none** |
| Engine unit tests | 16/16 | **16/16** |

Map pins are 22–24 px, and a hospital pin that would sit on top of another pin is shifted sideways so each one can be tapped. Checkboxes are 22 px inside a 44 px tall label.

## How to re-check
`npm run test:e2e` opens every page in 4 languages in a real browser and fails if it finds any WCAG 2.2 AA violation, text under 14 px, a target under 44 px, horizontal scrolling at the largest text size, or an untranslated label.

By hand: Open the site, press **A+** three times, then press **Help** on each page. Turn on the screen reader (NVDA / VoiceOver): every button reads its name in the chosen language.
