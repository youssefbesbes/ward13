# Ward 13 — Pitch kit · Team Dagdega (Youssef Besbes & Jed Chaabeni)

## The one idea to leave in the jury's head

> **"In Tunisia's haunted hospital, the ghosts are the minutes before the door. We measured them with Tunisian data, showed families the one thing to do first, and showed the Ministry where the next ambulance saves the most."**

## Before you go on stage (15 minutes, at the venue)

1. **Run everything once on the venue Wi-Fi.** Open `?demo=1`, then Map of Tunisia → Light up the map. Hospitals, roads and weather are then saved on the laptop. If the Wi-Fi drops later, the app reuses this real data and labels it "saved", instead of switching to estimates. The top badge must say **Live data ✓** or **Saved live data**.
2. **Connect the AI:** Ask the nurse → Connect AI → paste your Gemini key (free at aistudio.google.com) → Save. The panel must say **AI on: Gemini**. Ask one question to check it.
3. Write the real numbers on a sticky note: X (chance tonight), Y (after the 2 best actions), A → B (haunted governorates before/after the levers).
4. Close every other tab, turn off notifications, set zoom to 100%.

## 90-second demo: one story, no detours

| Time | On screen | Who | Say |
|---|---|---|---|
| 0–10 s | Landing page | Youssef | "In Tunisia, a heart-attack patient waits a median of **two and a half hours** before reaching care. In Ward 13, those minutes are the ghosts." |
| 10–30 s | Start → Makthar, heart attack, SAMU 190, 2 a.m. → **Show the chances** | Youssef | "Real hospitals, real roads, tonight's rain, delays fitted to Tunisian studies. On **X out of 100** nights like this, grandfather is treated in time. The biggest delay is the family waiting before calling." |
| 30–45 s | Tap the top action card → the green squares grow | Youssef | "One thing this family can do tonight, tested on the same 10,000 nights: **X → Y**." |
| 45–60 s | Ask the nurse → type *"My father has diabetes, is this pain in his arm serious?"* | Jed | "The nurse is an AI, but it is only allowed to use this simulation and our sourced medical notes. It never diagnoses and always says call 190." |
| 60–75 s | Map of Tunisia → light up → tap 2 levers | Jed | "Families can't fix distance. All of Tunisia: the countryside is haunted. A doctor ambulance at every local hospital and clot-busting at home: from **A** to **B** haunted governorates." |
| 75–90 s | Switch to **تونسي** → red **SOS** → tap "جلطة في المخ" | Jed | "And on the real night: one tap finds your position, calls 190, sends it to your family, and tells you what to say, in Darija. Ward 13: exorcise the delay before the night comes." |

## 3-minute version

1. **Problem (30 s)**
   - Sfax CHU: patient delay median 2.5 h, and over 40% first admitted to a hospital unable to open the artery.
   - FAST-MI Tunisia: only about 62% of heart-attack patients got the artery reopened.
2. **Demo (90 s):** as above.
3. **Proof (30 s), said honestly:**
   - "We fitted the model to three published numbers. Matching them only proves the fitting is coded right."
   - "Then we kept one published number aside, the average Sfax delay. The model predicts it within 14%, slightly optimistic."
   - "And the sliders let you make every estimate worse: the advice does not change."
4. **Impact (30 s):** the "After the hackathon" section — partners (SAMU, Ministry, pharmacies), cost (free static site; AI under 0.02 TND per answer), a 3-month pilot with 3 measures, safety rules.

## Hard questions, short answers

- **"Your validation is circular."**
  - "Three checks are, and we label them 'fitted'. The fourth is held out: the model never saw the Sfax average, and it predicts it within 14%. It is slightly optimistic, so the real situation is, if anything, worse than we show."
- **"Why 3 hours for a heart attack? The guideline says 120 minutes."**
  - "The 120 minutes in the ESC guideline count from diagnosis, not from the first pain. We count from the first pain, so we use an onset-based threshold: Boersma's Lancet 1996 meta-analysis shows the lives saved fall steeply after 2–3 hours. It is shown on the Sources page as a planning threshold."
- **"The golden hour for trauma isn't proven."**
  - "Agreed, and we cite Newgard 2010, which found no clear link for most patients. We use 90 minutes only to compare places and actions, never to predict survival."
- **"Your delays are independent. Real bad nights are bad for everything."**
  - "They are not independent. Roads share one traffic and rain factor, and a busy-night factor slows dispatch, ambulance, transfer and treatment together."
- **"The app tells people which hospital to go to. Who is responsible if it's wrong?"**
  - "It doesn't decide. It says SAMU 190 decides the destination. We show the nearest hospital that can probably treat this, from public map data, and say to confirm with SAMU. Verified hospital capability is our first partnership ask."
- **"Where is the AI?"**
  - "Two parts. Number questions such as 'what if we drive?' re-run the 10,000 nights: exact, never invented. Everything else goes to Gemini or Claude, which is only allowed to use the simulation and our sourced notes, and is labelled 'AI answer'. Without internet, the nurse still answers from the notes."
- **"Where does the API key live?"**
  - "For the public site, in a Cloudflare Worker secret (worker/ai-proxy.js). For this demo laptop, only in this browser's storage, deletable with one tap. Never in the code."
- **"The 'Name the signs' gain is your assumption."**
  - "We only move families to the fastest quarter of the same Tunisian distribution. Press 'Make everything worse': half the families, 1.5× hesitation, and it is still the best first move."
- **"Your model says driving beats the ambulance."**
  - "Only on the road clock, and the app says so. 190 also brings an ECG, a defibrillator and clot-busting at home (28.6% of thrombolyses in FAST-MI were pre-hospital). Our advice is always to call 190."
- **"Does SOS send my location to SAMU?"**
  - "It calls 190 and sends your exact GPS link to your family. SAMU has no public API, so sending it straight to their dispatch screen is our partnership ask. The app says this on the SOS screen."
- **"Your users are elderly. Can they use this?"**
  - "Built to WCAG 2.2 AA and the W3C and NIA senior guidelines. One sentence answer, a 100-square picture, Help on every page, A+ text size, nothing flashes. An automated browser test checks every page in 4 languages: zero violations, no text under 14 px, no button under 44 px." Demo: **A+** twice, then **Help**.
- **"Did you test with real users?"** — answer with the hallway test below, only if you did it.
- **"What about privacy?"**
  - "No account, no server. The card stays on the phone. 'Delete my data' removes everything in one tap."
- **"Did you start from the template?"**
  - "Yes: same structure, styles, Halloween sprite and dashboard components. We fixed its broken animations and replaced its paid icon set with the free licence."

## 10-minute hallway test (do it before the pitch, report only what really happens)

Ask 3 people, ideally one older than 55, to use the site without help:
1. "Find out how likely it is that your grandfather in Makthar is treated in time after a heart attack at night."
2. "What is the one thing your family should do first?"
3. "Show me how to call for help in an emergency."

Note the time each took and where they hesitated. One honest sentence in the pitch ("3 people, including a 61-year-old, found the answer in under a minute") is stronger than any claim.

## Backup demo video

- Record once the flow is stable: 1080p, zoom 100%, dark mode, notifications off, `?demo=1`, AI connected.
- Keep 4 copies: laptop, second laptop, USB stick, unlisted online link.
- If the network fails on stage: "The live sources are down, so the app is using the data it saved an hour ago, and it says so at the top."
