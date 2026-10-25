# Ward 13 — The Golden Hour

> *Every emergency is haunted by delay.*
> Built on the **Haunted Hive** template for **The Haunted Hive** hackathon (TEKUP Ariana).
> Theme: **the haunted hospital** · Track: **Physical & Medical** (risk prevention & preparedness)
> Languages: **English · Français · العربية · تونسي (Darija)** · all **24 governorates**
> Team **Dagdega** — Youssef Besbes & Jed Chaabeni

Ward 13 simulates **10,000 nights** of a family's worst medical emergency (heart attack, stroke, road crash). It uses real Tunisian hospitals, real roads and tonight's real weather. Its delay parameters are **fitted to published Tunisian heart-attack data**. The result is the probability that treatment arrives in time. Every delay is a **ghost**, and every action the family can take today is an **exorcism**, ranked by how many points it adds. Judges can attack every assumption themselves with the **"Don't believe our numbers? Test them"** sliders.

## The 90-second story (reference run, Makthar, heart attack, SAMU, 2 a.m.)

1. **2 a.m. in Makthar (Siliana).** Grandfather, 68, chest pain. The family calls SAMU 190.
2. Ward 13 pulls the real hospitals around him (OpenStreetMap), routes real roads (OSRM) and samples rain from the 51 members of the live ECMWF ensemble (Open-Meteo).
3. **10,000 simulated nights:** only about **1 night in 5** reaches reperfusion within 3 hours. The biggest ghost is **hesitation**.
4. Tap the top two exorcisms. The same nights are re-simulated and the chance **roughly doubles** (≈ 18% → 35%).
5. Switch to **Family car**. The **wrong door** appears: the nearest hospital can't treat a heart attack. *Know the right door* becomes the top move.
6. Move the **Make everything worse** slider: the best first move stays the same. The ranking is robust.
7. The Night Nurse (AI, grounded on the simulation) explains **what could go wrong** in the family's language. The Emergency Card prints the right hospital, medicines and allergies in Arabic and French, with a QR code.

Live numbers depend on real OSRM times. Run it once at the venue and note the real figures.

## Where the numbers come from

| Parameter | Value | Type | Source |
|---|---|---|---|
| Heart attack: hesitation (onset → leaving for care) | median 120, p90 330 min | **Tunisian data** | Charfeddine et al., *Cardiologie Tunisienne* 2017, CHU Hédi Chaker Sfax (n=215). Patient delay median 2.5 h, mean 3.7 h, 75% within 4 h. Travel time removed. |
| "Name the signs" effect | median 70, p90 195 min | calibrated | The 25th percentile of the same distribution: the family behaves like the fastest quarter of Tunisian patients already do |
| Heart attack: door → reperfusion | median 30, p90 75 min | calibrated | Tuned so an urban case reproduces **FAST-MI Tunisia** onset-to-thrombolysis 185 min (Addad 2015; PLoS ONE 2019, n=459) |
| Thrombolysis at home by SMUR | 50% of SMUR runs | estimate | FAST-MI Tunisia: 28.6% of all thrombolyses were pre-hospital |
| Wrong door (door-in-door-out) | median 68, p90 200 min | international | Wang et al., *JAMA* 2011 (n=14,821): median 68, IQR 43–120. Sfax: >40% first admitted to a centre unable to do PCI. |
| Stroke: hesitation; door-to-needle | 130 / 300; 100 / 140 min | international | Najmi et al., *Pan African Medical Journal* 2024 (Fez): onset→admission 198 min, DTN 107 ± 24 min |
| Targets | 3 h from onset (heart), 4.5 h (stroke), 90 min (crash) | guideline / planning threshold | Boersma et al., *Lancet* 1996 (benefit falls steeply after 2–3 h; ESC timings start at diagnosis, not onset); AHA/ASA 2019; Newgard et al., *Ann Emerg Med* 2010 (golden hour is a planning rule, not a proven cut-off) |
| Busy-night factor | median ×1, 1 night in 10 ≥ ×1.25 | estimate | Dispatch, ambulance, transfer and treatment slow down **together** on an overloaded night; roads already share one traffic × rain factor |
| Hospitals, roads, rain, 7-day weather | live | live | Overpass, OSRM, Open-Meteo Ensemble & Forecast |
| Population by governorate | 11,972,169 | **Tunisian data** | INS, RGPH 2024 — Bilan démographique (May 2025) |
| Call/dispatch, mobilisation, traffic, rain slow-down, medical card | see Sources room | estimate | Engineering estimates. Each one can be changed in the sceptic panel. |

### Validation (unit-tested), labelled honestly

Three published figures were used to **fit** the model, so matching them only proves the fit is coded correctly. One published figure was **held out** and is predicted.

| Check | Kind | Model | Published |
|---|---|---|---|
| Heart attack, onset → first hospital door (urban), median | fitted | 149 min | 150 min (Sfax 2017) |
| Heart attack, onset → clot-busting treatment (urban), median | fitted | 191 min | 185 min (FAST-MI Tunisia) |
| Stroke, onset → admission, mean | fitted | 189 min | 198 min (Fez 2024, Morocco) |
| **Heart attack, onset → first door, mean** | **held out** | **192 min** | **222 min (Sfax 2017) → −14%: the model is slightly optimistic** |

## SOS — one tap in a real emergency

The red **SOS** button is on every screen. You can also press **S three times**, open `?sos=1`, or install the app and long-press its icon → "SOS 190". Then:

1. It finds your exact GPS position (±m) and the street address (OpenStreetMap), plus the nearest hospital that can treat.
2. **Call SAMU 190** in one tap. **SMS / WhatsApp / copy** your position, as a Google Maps link with your medical card (FR + AR), to your emergency contact.
3. It asks **"what is happening?"** (heart attack, stroke, crash, breathing, unconscious, other) and shows:
   - the exact sentence to say to the operator,
   - the saved start time (crucial for stroke),
   - what to do and what not to do now.

**Honest limit:** Tunisia's SAMU has no public API, so Ward 13 can't push data into SAMU's dispatch system. It dials 190 and puts the exact position in the caller's and the family's hands. A direct SAMU link is our partnership ask.

With `?demo=1` (on stage) the call and SMS buttons are disabled and show a "demo mode" notice.

## Made for older users
Built to **WCAG 2.2 AA** and the W3C/NIA senior-friendly guidance: one plain answer ("19 out of 100 nights"), a 100-square picture, four numbered questions, a Help button on every page, A−/A+ text size, no flashing, and big touch targets. Measured before/after: **0** text under 14 px, **0** targets under 44 px, **0** axe violations, on every page and in 4 languages (checked by `tests/e2e/ui.e2e.js`). See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## What's inside

| Room | What it does | Method |
|---|---|---|
| **Check the chances** (Triage Room) | Probability of treatment in time, median, worst 1-in-10 night, ghost line-up, ranked exorcisms, **sceptic sliders** with a robustness check | Monte Carlo (10,000 runs, seeded). Exact variance decomposition. Common random numbers across actions. |
| **Dangers at home** | Household hazards: cardiac, heat, flash flood, carbon monoxide, medicines, transport | Likelihood × impact on a 5×5 grid, from the live 7-day forecast |
| **Ask the nurse** | Number questions ("what if we drive?", "why so slow?") re-run the simulation for an exact answer. Other questions go to **Gemini or Claude**, allowed to use only the simulation and the sourced notes, and labelled "AI answer". Offline, it answers from the sourced notes. | Engine + grounded LLM (js/ai.js) |
| **Emergency Card** | Bilingual AR/FR card with QR code, printable | Client-side only |
| **Map of Tunisia** (the Haunted Map) | All 24 governorates (seat + most rural delegations, 49 places), weighted by INS 2024 population. **System exorcisms** for planners: awareness campaign, SMUR at every local hospital, home thrombolysis, fast-track at the door. | Same engine on every point; live OSM + OSRM, Natural Earth outline |
| **Sources & validation** | The validation table plus every parameter labelled live / Tunisian / international / guideline / calibrated / estimate | Transparency by design |

Every successful live call is saved on the device. If the venue Wi-Fi drops later, the app reuses that real data and labels it **"Saved live data"**. Only if nothing was ever loaded does it switch to clearly labelled offline estimates.

Privacy: no account, no server. The emergency card stays on the device; **Delete my data** removes everything in one tap.

## Run it

```bash
python3 -m http.server 8080      # or: npx serve .
# http://localhost:8080                 landing page
# http://localhost:8080/?demo=1         straight into the demo
# http://localhost:8080/?demo=1&lang=tn demo in Tunisian Darija (en | fr | ar | tn)
# http://localhost:8080/?room=map        straight to the Map of Tunisia
npm test                               # 18 model tests (validation, busy-night factor, map, …)
npm i -D playwright axe-core && npm run test:e2e   # real-browser checks: 4 languages, every page, accessibility, AI, privacy, SOS
```

Deploy by dragging the folder onto Netlify (app.netlify.com/drop).

### Switch on the AI nurse

- **Demo laptop (1 minute):** Ask the nurse → *Connect AI* → paste a free Gemini key from aistudio.google.com (or a Claude key). The key stays only in that browser's storage and *Delete my data* removes it.
- **On Netlify (recommended):** `netlify/functions/nurse.mjs` serves the nurse at `/api/nurse`. Add `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) in Netlify → Site configuration → Environment variables, then deploy with `netlify deploy --prod` (drag-and-drop deploys do not include functions). The app finds `/api/nurse` by itself; `https://<site>.netlify.app/api/nurse` shows `{"ok":true}` when the key is set.
- **Other hosts:** deploy `worker/ai-proxy.js` as a Cloudflare Worker with the secret `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`, and put its URL in `js/config.js` → `aiEndpoint`. The key never reaches the browser.

Either way the model gets the same guardrails: only the simulation numbers and the sourced notes, never a diagnosis or a dose, emergencies → "Call SAMU 190 now", answer in the user's language, Darija included.

## Project structure (template files kept)

```
index.html            template structure (#landing + #dashboard), rethemed: haunted hospital
css/style.css         template styles (untouched)
css/ward13.css        theme layer, RTL support, fixes the template's broken hallow-* keyframes
js/i18n.js            English, French, Arabic, Tunisian Darija (full key parity)
js/tunisia.js         Tunisia outline (Natural Earth, public domain)
vendor/fonts/         self-hosted Creepster, Space Grotesk, Noto Sans Arabic (OFL) — works offline
js/main.js            template script (navigation, reveal animations)
js/engine.js          Monte Carlo, validation, risk register (pure JS, Node-testable)
js/api.js             Overpass, OSRM, Open-Meteo + offline fallbacks
js/nurse.js           the nurse: knowledge base, what-if reasoning, what-could-go-wrong
js/ai.js              grounded LLM (Gemini / Claude / proxy) with guardrails
js/app.js             UI controller, sceptic sliders
js/sos.js             SOS: GPS, call 190, SMS/share, state picker + first aid
manifest.webmanifest  installable app with an "SOS 190" home-screen shortcut
sw.js                 offline cache so the app and the SOS screen open without network
vendor/               Leaflet 1.9.4, qrcode-generator 1.4.4; css/all.min.css + webfonts = Font Awesome Free 6.7.2 (CC BY 4.0 / OFL / MIT)
worker/ai-proxy.js    Cloudflare Worker for the LLM (optional)
tests/                model tests (node:test) + tests/e2e real-browser checks
docs/                 pitch kit, verification plan, sources
```

## Honest limits

- OpenStreetMap coverage of Tunisian hospitals is incomplete. Capability is inferred from the name, so the app says SAMU decides the destination and to confirm with SAMU.
- The held-out check shows the model is about 14% optimistic on the average delay: the real situation is, if anything, worse.
- The free routing and map services (OSRM demo server, Overpass, Nominatim) are fine for a pilot, not for national scale; a production version would self-host OSRM.
- Delays are fitted to Tunisian and North-African studies from 2012–2024. Local SAMU data would sharpen them, and that's our first partnership ask.
- Ward 13 is for **preparing**. It doesn't diagnose. **In an emergency call SAMU 190.**

## Theme

A haunted hospital built on the template's Halloween sprite:
- **Hero:** a glowing URGENCES neon sign, a torch that follows the cursor, drifting fog and flying bats, with a blood-drip divider below. Nothing flashes (WCAG 2.3.1).
- **Ward:** corridor-style room plates (13-A … 13-F), a flickering fluorescent tube and cobwebbed panels.
- **Sound:** an optional heart-monitor beep that races on haunted nights.
- **Motion:** everything respects `prefers-reduced-motion`.
