# Proving Ward 13 works before the judges see it

## 1. Automated checks (2 minutes)

```bash
node --test tests/*.test.js            # 16 tests: validation vs Tunisian data, lognormal fit, reproducibility, variance shares,
                               # common random numbers, sceptic sliders, exorcisms never hurt, rain slows the trip…
```

Then run the live smoke test from the venue network. Each line must return JSON:

```bash
curl -s --data-urlencode 'data=[out:json];nwr["amenity"="hospital"](around:60000,35.858,9.205);out center 3;' https://overpass-api.de/api/interpreter | head -c 300
curl -s 'https://router.project-osrm.org/table/v1/driving/9.205,35.858;9.372,36.083?sources=0' | head -c 300
curl -s 'https://ensemble-api.open-meteo.com/v1/ensemble?latitude=35.858&longitude=9.205&hourly=precipitation&models=ecmwf_ifs025&forecast_days=1' | head -c 300
curl -s --data-urlencode 'data=[out:json];area["ISO3166-1"="TN"][admin_level=2]->.a;nwr["amenity"="hospital"](area.a);out count;' https://overpass-api.de/api/interpreter   # Haunted Map: all hospitals in Tunisia
curl -s 'https://api.open-meteo.com/v1/forecast?latitude=35.858&longitude=9.205&daily=apparent_temperature_max&forecast_days=7' | head -c 300
```

Open the app → Check the chances → Show the chances. The data badge at the top must say **green "Live data ✓"** (hover it for the details). Then open Map of Tunisia → Light up the map: the note under the title must say **OSM + OSRM** (not "offline list" or "road estimate"). If one is amber, the fallback is working, but find out why before the pitch.

## 1a. AI and automated checks

- [ ] Ask the nurse → Connect AI → paste the Gemini key → the panel says **AI on: Gemini**. Ask "is arm pain serious for a diabetic?": the answer is labelled **AI answer**, says to call 190 and gives no dose.
- [ ] Turn Wi-Fi off and ask again: the nurse still answers (from the sourced notes, without the AI label).
- [ ] Turn Wi-Fi off and press **Show the chances**: the badge says **Saved live data (time)**, not "Some data offline".
- [ ] `npm test` → 18/18. `npm run test:e2e` → "All checks passed".

## 1b. SOS check on a real phone (without calling!)

- [ ] Open the deployed URL **with `?demo=1`** on an Android phone. Press SOS: the position appears in under 10 s, and the address shows when online.
- [ ] With `?demo=1`, **Call** and **SMS** show the demo notice and do NOT dial. Only test a real dial to a teammate's number by temporarily changing `tel:190` locally; never dial 190 for a test.
- [ ] Share → WhatsApp opens with the Google Maps link and the medical card.
- [ ] Pick "stroke": the start time is saved and the do / don't lists appear in all 4 languages.
- [ ] Install the app (browser menu → Install / Add to home screen), long-press the icon, and check "SOS 190" opens the SOS screen.

## 2. Three-user test, without help (H14–H16)

**Who:** (1) someone non-technical from outside the team; (2) someone over 55; (3) a medical or nursing student.

**Script (read it word for word, then stay silent):**
> "Your grandfather lives in Makthar and has heart problems. Use this website to find out how likely he is to get treatment in time if something happens tonight, and what your family could do to improve it. Think aloud."

| Measure | Pass if |
|---|---|
| Time to the first result | < 60 s |
| Can say what the % means, in their own words | 3 / 3 |
| Finds and applies at least one exorcism without help | 3 / 3 |
| Says what the "wrong door" means | ≥ 2 / 3 |
| Moments of confusion (write down each one) | Fix the top 3 before freeze |
| Medical student flags something unsafe or wrong | **0**, otherwise fix immediately |

Record the screen (with permission). Each confusion becomes one copy or UI fix. Don't add features.

## 3. Fact-check table (check against official sources on the day)

| # | Claim in the app | Where | Official source to check | Status |
|---|---|---|---|---|
| 1 | SAMU = 190 | Nurse, Card, Sources | Ministère de la Santé / SAMU pages | ☐ |
| 2 | Protection Civile = 198 | Nurse, Card, Sources | protectioncivile.tn | ☐ |
| 3 | Police = 197, Garde Nationale = 193 | Sources | Ministère de l'Intérieur | ☐ |
| 4 | Heart attack signs (chest pain > a few min, spreading, breathlessness, sweat; atypical in women, older people, diabetics) | Nurse | ESC patient info; WHO CVD fact sheet | ☐ |
| 5 | Stroke F.A.S.T. + note time of onset; thrombolysis ≈ 4.5 h | Nurse, engine | AHA/ASA 2019 guidelines | ☐ |
| 6 | STEMI: fibrinolysis if PCI not possible within 120 min of diagnosis | Sources | ESC 2023 ACS guidelines | ☐ |
| 7 | Carbon monoxide symptoms and response (ventilate, leave, call 198/190) | Nurse, Register | Protection Civile winter campaign; WHO | ☐ |
| 8 | Heat stroke signs; check on elderly people | Nurse, Register | WHO heat-health; INM | ☐ |
| 9 | Never cross a flooded road or oued | Nurse, Register | Protection Civile; INM | ☐ |
| 10 | Hospital names and tiers shown for the demo location | Map | OSM + Ministry health facility map (carte sanitaire) | ☐ |
| 11 | Digital track (if asked): any cyber advice | — | tunCERT / ANCS advisories | n/a |
| 12 | Money track (if asked): any exchange or fee figures | — | BCT | n/a |

**Rule:** if a claim can't be matched to a source within 10 minutes, remove it.

## 4. Practice pitch scored on the rubric

Use the organizers' rubric as soon as you have it. Until then, use this one. Two teammates score each run independently, 1–5.

| Criterion | Weight | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| Problem clarity and Tunisian relevance | 20% | | | |
| Technical depth (real model, real APIs) | 20% | | | |
| Demo works and lands in ≤ 90 s | 20% | | | |
| Theme fit: haunted hospital | 15% | | | |
| Impact and feasibility after the hackathon | 15% | | | |
| Q&A handled (5 hostile questions from PITCH.md) | 10% | | | |
| **Weighted total** | | | | |

Time every run. Go on stage only when the last two runs are both ≥ 4.0 and both under the time limit.

## 5. Backup

- [ ] Backup video recorded, under 90 s, numbers captioned, in 4 locations (see PITCH.md)
- [ ] App deployed to a public URL **and** a local copy running on `localhost`
- [ ] Phone hotspot ready
- [ ] Browser: zoom 100%, dark mode, notifications off, tab open at `?demo=1`
