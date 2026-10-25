<div align="center">

# 🏥👻 Ward 13 — The Golden Hour

### *Every emergency is haunted by delay.*

**How likely is it that someone you love gets hospital treatment in time after a heart attack, a stroke or a road crash in Tunisia — and what can your family do tonight to change that?**

[**▶ Open the live app**](https://ward13.netlify.app) · [Pitch kit](docs/PITCH.md) · [Accessibility report](docs/ACCESSIBILITY.md) · [How to verify](docs/VERIFY.md)

![Languages](https://img.shields.io/badge/languages-English%20·%20Français%20·%20العربية%20·%20تونسي-ff7a1a)
![Tests](https://img.shields.io/badge/tests-18%20model%20%2B%2032%20browser%20checks-2bd4a8)
![Accessibility](https://img.shields.io/badge/WCAG%202.2-AA-2bd4a8)
![Hackathon](https://img.shields.io/badge/The%20Haunted%20Hive-TEKUP%20Ariana-a855f7)

![Ward 13 landing page](docs/screenshots/landing.png)

</div>

---

## The problem

- **Stroke and heart attack are among Tunisia’s top killers** (2nd and 4th causes of death in 2020).
- A heart-attack patient in Tunisia waits a **median of 2.5 hours** before reaching care — as long as the drive from Tunis to Sfax.
- **Almost half** first arrive at a hospital that cannot open the blocked artery.

Most of this time is lost **before the hospital door**: waiting to see if it passes, calling, the ambulance looking for the house, the wrong hospital. These delays are predictable — so they are preventable.

## The idea

In **Ward 13**, a haunted hospital, every delay is a **ghost**. The app measures how many minutes each ghost steals, and shows which simple action chases it away.

| # | Delay | Ghost |
|---|---|---|
| 1 | Waiting before calling for help | The Hesitation Wraith |
| 2 | Getting through to SAMU 190 | The Busy-Line Banshee |
| 3 | The ambulance finding the house | The Lost Siren |
| 4 | The drive on real roads | The Road Phantom |
| 5 | Arriving at the wrong hospital | The Wrong-Door Specter |
| 6 | Paperwork before treatment | The Paperwork Poltergeist |

## What it does

| | Feature | What you get |
|---|---|---|
| 🎯 | **Check the chances** | Answer 4 questions. Ward 13 replays that night **10,000 times** with real hospitals, real driving times and tonight’s rain, and gives one plain answer: *“On 19 out of 100 nights like this one, treatment comes in time”* — plus the one action that helps most. |
| 👩‍⚕️ | **Ask the nurse** | A night nurse in your language. Questions about time (“what if we drive him ourselves?”) re-run the simulation for an exact answer. Health questions go to an **AI (Gemini or Claude)** that may only use your simulation and our sourced medical notes — never a diagnosis, never a dose, always “call 190”. |
| 🆘 | **SOS 190** | One red button: finds your exact position, calls SAMU 190, sends your location to your family, and tells you what to say and what to do — in Darija too. |
| 🗺️ | **Map of Tunisia** | All 24 governorates, city and countryside, weighted by the 2024 census — and which decisions (a doctor ambulance in every local hospital, clot-busting at home…) would help the most. |
| 🏠 | **Dangers at home** | A short to-do list of household risks (heat, floods, gas heaters, medicines) from the live 7-day forecast. |
| 🪪 | **Emergency card** | A printable Arabic / French card with a QR code: medicines, allergies, the right hospital and 190. |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/check-the-chances.png" alt="Check the chances: four questions and the hospitals around the person"></td>
<td width="50%"><img src="docs/screenshots/answer.png" alt="The answer: 100 squares, green in time, orange saved by the family's actions"></td>
</tr>
<tr>
<td align="center"><b>Four questions, real hospitals</b></td>
<td align="center"><b>One plain answer — orange = nights the family wins back</b></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/sos-darija.png" alt="SOS screen in Tunisian Darija" height="420"></td>
<td align="center"><img src="docs/screenshots/map.png" alt="Map of Tunisia coloured by chance of treatment in time" height="420"></td>
</tr>
<tr>
<td align="center"><b>SOS 190, in Darija</b></td>
<td align="center"><b>Where the next ambulance saves the most</b></td>
</tr>
</table>

## Built for the people who will use it

The users are older people and their families, at night, under stress. Ward 13 follows **WCAG 2.2 AA** and the W3C / NIA senior-friendly guidelines:

- one answer in plain words, with a picture of 100 nights;
- **A− / A+** text size and a **Help** button on every page;
- big buttons (≥ 44 px), no text under 14 px, nothing flashing;
- **English, Français, العربية and Tunisian Darija** (right-to-left supported);
- works **offline** once opened, no account, and **Delete my data** in one tap.

Measured on every page in 4 languages by an automated browser test: **0 accessibility violations**. Details: [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Can you trust the numbers?

- **Every number shows its source** or is clearly labelled as an estimate (see the app’s *Sources* page).
- The model is **fitted** to three published figures — and then tested on a **fourth real Tunisian figure it never saw** (Sfax average patient delay: 222 min published, 192 min predicted, −14%). If anything, real life is a little worse than the app shows.
- **“Make everything worse”**: one button makes every estimate worse at once (families wait longer, roads are slower, fewer follow the advice). The best advice does not change.
- Delays are not independent: roads share one traffic × rain factor, and a **busy-night factor** slows dispatch, ambulance, transfer and treatment together.

### Where the numbers come from

| Parameter | Source |
|---|---|
| Heart-attack delays, wrong door | Charfeddine et al., *Cardiologie Tunisienne* 2017 — CHU Hédi Chaker, Sfax (n = 215) |
| Treatment times | FAST-MI Tunisia — Addad et al. 2015; *PLoS ONE* 2019 (n = 459) |
| Causes of death | Rejaibi et al., *Eur J Public Health* 2022 — Tunisia 2020 |
| Stroke delays | Najmi et al., *Pan African Medical Journal* 2024 (Fez) |
| Transfer between hospitals | Wang et al., *JAMA* 2011 |
| Time limits | Boersma et al., *Lancet* 1996 · ESC 2023 · AHA/ASA 2019 · Newgard et al., *Ann Emerg Med* 2010 |
| Population | INS Tunisia — census RGPH 2024 |
| Live data | OpenStreetMap (Overpass) · OSRM routing · Open-Meteo ECMWF 51-member forecast |

## How it works

```
 4 questions ──▶ real hospitals (OpenStreetMap) ─┐
                 real driving times (OSRM)       ├─▶ Monte Carlo: 10,000 nights ─▶ chance in time
                 tonight's rain (Open-Meteo)     │   (seeded, same nights for     + biggest delay
                 delays fitted to Tunisian data ─┘    every action)               + best first action
```

- **Engine** (`js/engine.js`): lognormal delays fitted to published data, common random numbers so every action is tested on the same nights, exact variance decomposition to find the biggest ghost, validation table.
- **Live data with fallbacks** (`js/api.js`): if a service is down, the last real data saved on the device is reused and labelled; only if nothing was ever loaded does it use clearly labelled estimates.
- **AI nurse** (`js/ai.js`, `netlify/functions/nurse.mjs`): the API key lives only in a server-side secret; the model gets strict guardrails and only the simulation + sourced notes.
- **No framework, no build step**: plain HTML / CSS / JavaScript, installable as an app (PWA).

## Run it

```bash
git clone https://github.com/YOUR_GITHUB_NAME/ward13-golden-hour.git
cd ward13-golden-hour
python3 -m http.server 8080
```

Open <http://localhost:8080>. Useful links:

| URL | Opens |
|---|---|
| `/?demo=1` | straight into the demo (Makthar, heart attack, 2 a.m.) |
| `/?demo=1&lang=tn` | the demo in Tunisian Darija (`en`, `fr`, `ar`, `tn`) |
| `/?room=map` | the Map of Tunisia |
| `/?sos=1` | the SOS screen |

### Tests

```bash
npm test                                          # 18 model tests (validation, busy-night factor, map…)
npm i -D playwright axe-core && npm run test:e2e  # 32 real-browser checks: 4 languages, every page, accessibility, AI, privacy, SOS
```

### Deploy with the AI nurse (Netlify)

1. Get a free key at [aistudio.google.com](https://aistudio.google.com) (or an Anthropic key).
2. Netlify → *Site configuration → Environment variables* → add `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`).
3. `npm i -g netlify-cli && netlify login && netlify link && netlify deploy --prod`
4. Check `https://<your-site>.netlify.app/api/nurse` shows `{"ok":true}`.

Without a key the app works fully; the nurse answers from the sourced notes.

## Project structure

```
index.html              landing page + the app (built on the Haunted Hive template)
css/ward13.css          haunted-hospital theme, accessibility layer, right-to-left support
js/engine.js            Monte Carlo model, validation, risk register (pure JS, testable in Node)
js/api.js               OpenStreetMap, OSRM, Open-Meteo + saved data + offline fallbacks
js/app.js               the app
js/ai.js · js/nurse.js  the AI night nurse and its offline knowledge base
js/sos.js               SOS 190: position, call, share, first-aid steps
js/i18n.js              English, French, Arabic, Tunisian Darija
netlify/functions/      server function for the AI (key never in the browser)
worker/ai-proxy.js      the same AI proxy for Cloudflare Workers
tests/                  model tests + browser tests
docs/                   pitch kit, accessibility report, verification plan, screenshots
```

## Honest limits

- Hospital abilities come from public map data → the app says **SAMU 190 decides where the ambulance goes**. A verified Ministry list is our first partnership ask.
- SAMU has no public system to receive a location yet → today the position goes to the family.
- The model is tuned on published studies; real SAMU call times would make it sharper.
- **Ward 13 is for preparing. It does not diagnose. In an emergency, call SAMU 190.**

## Team Dagdega

Built for **The Haunted Hive** hackathon at **TEKUP, Ariana (Tunisia)** — theme: *the haunted hospital*, track: *Physical & Medical / risk prevention*.

- **Youssef Besbes**
- **Jed Chaabeni**

## Credits

- Built on the [Haunted Hive template](https://github.com/Hazarnasri/TheHuantedHive) by Hazarnasri.
- Maps © OpenStreetMap contributors · routing by OSRM · weather by Open-Meteo.
- [Leaflet](https://leafletjs.com) · [Chart.js](https://www.chartjs.org) · [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) · [Font Awesome Free](https://fontawesome.com) (CC BY 4.0 / OFL / MIT) · fonts Creepster, Space Grotesk, Noto Sans Arabic (OFL).
