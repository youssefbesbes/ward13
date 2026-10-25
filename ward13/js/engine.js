/*!
 * Ward 13 — Golden Hour engine
 * Monte Carlo time-to-care model + likelihood x impact risk register.
 * Pure JS, no dependencies. Works in the browser (window.Ward13Engine) and in Node (module.exports).
 *
 * Every parameter below is listed in PARAMS with its source and whether it is a
 * guideline value, a measured value from a live API, or a team assumption.
 * Assumptions are exposed in the UI ("Sources & assumptions") and can be tuned.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Ward13Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- seeded randomness (reproducible demo) ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normal(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const Z90 = 1.2815515655446004;
  const BUSY_P90 = 1.25; // shared system-load factor: median ×1, 1 night in 10 ≥ ×1.25 on every system delay
  /** Lognormal described the way humans describe delays: "usually ~median, 1 in 10 worse than p90". */
  function lognormal(rng, median, p90) {
    if (median <= 0) return 0;
    const sigma = Math.max(1e-6, (Math.log(p90) - Math.log(median)) / Z90);
    return Math.exp(Math.log(median) + sigma * normal(rng));
  }

  /* ---------- scenarios ----------
   * Delay parameters are (median, p90) of a lognormal, in minutes.
   * Each value carries a `src` key that points to PARAMS (shown in the Sources room).
   */
  const SCENARIOS = {
    stemi: {
      id: 'stemi', icon: 'fa-heart-pulse',
      target: 180, needsTier: 2,
      // Fitted to Sfax STEMI patient delay (median 2.5 h, 75% < 4 h) after removing travel time
      recognition: { median: 120, p90: 330 },
      // Same distribution's 25th percentile: "behave like the fastest quarter of Tunisian patients"
      recognitionExo: { median: 70, p90: 195 },
      // Calibrated so an urban patient reproduces FAST-MI Tunisia onset-to-thrombolysis (185 min)
      treatment: { median: 30, p90: 75 },
      onScene: { median: 15, p90: 30 },
      // A medicalised SMUR can give the clot-busting drug at home (FAST-MI Tunisia: 28.6% of thrombolyses were pre-hospital)
      prehospital: { median: 20, p90: 40 }
    },
    stroke: {
      id: 'stroke', icon: 'fa-brain',
      target: 270, needsTier: 2,
      // Fitted to onset-to-admission in a North-African thrombolysis series (Fez, mean 198 min)
      recognition: { median: 130, p90: 300 },
      recognitionExo: { median: 80, p90: 185 },
      // Door-to-needle: Fez series mean 107 ± 24 min (AHA target ≤ 60)
      treatment: { median: 100, p90: 140 },
      onScene: { median: 15, p90: 30 }
    },
    trauma: {
      id: 'trauma', icon: 'fa-car-crash',
      target: 90, needsTier: 2,
      recognition: { median: 4, p90: 12 },
      recognitionExo: { median: 3, p90: 8 },
      treatment: { median: 20, p90: 60 },
      onScene: { median: 15, p90: 30 }
    }
  };

  /* ---------- the ghosts (delay components) — display text lives in js/i18n.js ---------- */
  const GHOSTS = { recognition: {}, call: {}, arrival: {}, transport: {}, wrongdoor: {}, treatment: {} };

  /* ---------- exorcisms ---------- */
  const ACTIONS = {
    signs:     { icon: 'fa-eye', ghost: 'recognition' },
    speeddial: { icon: 'fa-phone-volume', ghost: 'call' },
    ready:     { icon: 'fa-key', ghost: 'arrival' },
    rightdoor: { icon: 'fa-door-open', ghost: 'wrongdoor' },
    card:      { icon: 'fa-id-card-clip', ghost: 'treatment' }
  };

  /* ---------- default tuning (the "Be the sceptic" sliders) ---------- */
  const DEFAULT_TUNE = {
    hes: 1,          // multiplier on hesitation (recognition) delay
    road: 1,         // multiplier on road time (traffic beyond what OSRM already models)
    strength: 1,     // adherence: share of nights on which the family really applies an exorcism
    bypass: 0.3,     // share of SAMU runs that bypass a non-capable hospital
    prehosp: 0.5,    // share of medicalised SMUR heart-attack runs with thrombolysis at home
    amb: 'regional', // where the ambulance comes from: 'regional' (SMUR at regional/CHU) or 'local'
    // ---- system levers (Haunted Map) ----
    smurLocal: false, // a medicalised SMUR based at the nearest (local) hospital
    treatScale: 1,    // in-hospital door-to-treatment multiplier (fast-track protocol)
    campaign: 0       // share of families who act like the fastest quarter without the app (awareness campaign)
  };

  /* ---------- parameter registry (shown in the UI) ----------
   * kind: live | tunisian (Tunisian published data) | international | guideline | calibrated | estimate
   */
  const PARAMS = [
    { key: 'Hospitals', value: 'live', kind: 'live', source: 'OpenStreetMap via Overpass API (amenity=hospital)' },
    { key: 'Driving time', value: 'live', kind: 'live', source: 'OSRM routing on OpenStreetMap roads' },
    { key: 'Rain, next 6 h', value: 'live, 51 ensemble members', kind: 'live', source: 'Open-Meteo Ensemble API — ECMWF IFS 0.25°' },
    { key: 'Heat / rain / cold, 7 days', value: 'live', kind: 'live', source: 'Open-Meteo Forecast API' },
    { key: 'Heart attack: hesitation (onset → leaving for care)', value: 'median 120, p90 330 min', kind: 'tunisian',
      source: 'Fitted to Charfeddine et al., Cardiologie Tunisienne 2017 (CHU Hédi Chaker Sfax, n=215): patient delay median 2.5 h, mean 3.7 h, 75% within 4 h — minus local travel time' },
    { key: 'Heart attack: hesitation after "Name the signs"', value: 'median 70, p90 195 min', kind: 'calibrated',
      source: '25th percentile of the same Sfax distribution: the family behaves like the fastest quarter of Tunisian patients already do — no miracle assumed' },
    { key: 'Heart attack: door → reperfusion', value: 'median 30, p90 75 min', kind: 'calibrated',
      source: 'Calibrated so an urban patient reproduces FAST-MI Tunisia onset-to-thrombolysis median 185 min (Addad et al., Ann Cardiol Angéiol 2015; PLoS ONE 2019, n=459). ESC 2023 target: fibrinolysis ≤ 10 min after diagnosis' },
    { key: 'Heart attack: target', value: '3 h from onset (planning threshold)', kind: 'guideline', source: 'Boersma et al., Lancet 1996 (meta-analysis, 50,246 patients): lives saved by clot-busting treatment fall steeply after the first 2–3 h. ESC 2023 timings (≤ 120 min to PCI, ≤ 10 min to fibrinolysis) start at diagnosis, not onset, so we use an onset-based threshold and say so.' },
    { key: 'Wrong door (door-in-door-out)', value: 'median 68, p90 200 min + transfer drive', kind: 'international',
      source: 'Wang et al., JAMA 2011 (14,821 transferred STEMI patients): DIDO median 68 min, IQR 43–120. In Sfax, >40% of STEMI patients were first admitted to a centre unable to do PCI (Charfeddine 2017)' },
    { key: 'Stroke: hesitation', value: 'median 130, p90 300 min', kind: 'international',
      source: 'Fitted to onset-to-admission mean 198 min, Najmi et al., Pan African Medical Journal 2024 (thrombolysis alerts, Fez, Morocco) — closest published North-African series' },
    { key: 'Stroke: door-to-needle', value: 'median 100, p90 140 min', kind: 'international',
      source: 'Same Fez series: 107 ± 24 min. AHA/ASA 2019 target ≤ 60 min' },
    { key: 'Stroke: target', value: '4.5 h from onset', kind: 'guideline', source: 'AHA/ASA 2019 Acute Ischemic Stroke Guidelines (thrombolysis window)' },
    { key: 'Model validation', value: '3 fitted + 1 held-out check', kind: 'calibrated', source: 'Three published figures were used to fit the model (the table shows the fit is coded correctly). One published figure was held out and is predicted, not fitted. The advice is then stress-tested with the sceptic sliders.' },
    { key: 'Busy-night factor (delays move together)', value: 'median ×1, 1 night in 10 ≥ ×1.25', kind: 'estimate', source: 'On an overloaded night, dispatch, ambulance, transfer and in-hospital delays are all slower together; roads already share one traffic × rain factor. Without this, bad nights would look too rare.' },
    { key: 'Heart attack: thrombolysis at home by SMUR', value: '50% of medicalised SMUR runs (slider); 20 / 40 min on scene', kind: 'estimate',
      source: 'FAST-MI Tunisia: 28.6% of all thrombolyses were given pre-hospital, i.e. by SAMU/SMUR teams; share per SMUR run is our estimate' },
    { key: 'SAMU bypasses a non-capable hospital', value: '30% of runs (slider)', kind: 'estimate',
      source: 'Conservative estimate: in Sfax only ~6% of patients had SAMU as first contact (10/159), so most families choose the door themselves' },
    { key: 'Ambulance base', value: 'regional SMUR (switchable to local)', kind: 'estimate', source: 'SAMU/SMUR units are attached to regional and university hospitals (Ministry of Health organisation)' },
    { key: 'Call & dispatch', value: 'median 4, p90 12 min → 2 / 5 with speed-dial', kind: 'estimate', source: 'Engineering estimate; ESC 2023 sets FMC-to-diagnosis ≤ 10 min' },
    { key: 'Ambulance mobilisation + scene', value: '8 / 20 min + scene 15 / 30 min; finding the house 4 / 15 min', kind: 'estimate', source: 'Engineering estimate (slider-tested)' },
    { key: 'Family car ready', value: 'night 20 / 60, day 10 / 30 min → 5 / 15 when prepared', kind: 'estimate', source: 'Engineering estimate (slider-tested)' },
    { key: 'Medical card', value: 'door-to-treatment × 0.9', kind: 'estimate', source: 'Deliberately small estimate (−10%) so the card never drives the ranking' },
    { key: 'Traffic on OSRM time', value: 'day 1.15 / 1.6, night 1.0 / 1.15 (× road slider)', kind: 'estimate', source: 'Engineering estimate' },
    { key: 'Rain slow-down', value: '+6% per mm/h, max +50%', kind: 'estimate', source: 'Engineering estimate applied to live ensemble rain' },
    { key: 'Road crash: all delays', value: 'see code', kind: 'estimate', source: 'No Tunisian pre-hospital trauma series found; shown as estimate' },
    { key: 'Road crash: target', value: '90 min to surgery-capable hospital (planning threshold)', kind: 'estimate', source: 'The "golden hour" is a planning rule, not a proven cut-off: Newgard et al., Ann Emerg Med 2010 found no link between pre-hospital time and survival for most injured patients. We use it only to compare places and actions, never as a survival prediction.' },
    { key: 'Population by governorate', value: 'RGPH 2024 (11,972,169)', kind: 'tunisian', source: 'INS, Recensement Général de la Population et de l\'Habitat 2024 — Bilan démographique (May 2025)' },
    { key: 'Haunted Map points', value: 'governorate seat + most rural delegation(s), equal weight', kind: 'estimate', source: 'Simplification until delegation-level population is wired in' },
    { key: 'System levers', value: 'campaign 30% · SMUR at local hospital · home thrombolysis 90% · door-to-treatment ×0.5', kind: 'estimate', source: 'Scenario levers for planners; ESC 2023 target for fibrinolysis is ≤ 10 min after diagnosis' },
    { key: 'Hospital capability', value: 'CHU = 3, regional = 2, local = 1', kind: 'estimate', source: 'Tunisian public health pyramid; Béja example: nearest cath lab 120 km ≈ 90 min (Balhi et al., Tunis Med 2022)' }
  ];

  /* ---------- core simulation ---------- */
  /**
   * @param {object} p
   *  scenario, mode ('ambulance'|'car'), night, rain[], actions[], n, seed,
   *  route: { nearestMin, nearestTier, capableMin, transferMin, baseMin, regionalMin }
   *  tune:  see DEFAULT_TUNE
   * Every night draws the SAME random numbers whatever the actions, so comparisons between
   * action sets use common random numbers (differences are signal, not noise).
   */
  function simulate(p) {
    const sc = SCENARIOS[p.scenario] || SCENARIOS.stemi;
    const tu = Object.assign({}, DEFAULT_TUNE, p.tune || {});
    const n = p.n || 10000;
    const rng = mulberry32(p.seed == null ? 13 : p.seed);
    const act = new Set(p.actions || []);
    const r = p.route;
    const rain = (p.rain && p.rain.length) ? p.rain : [0];
    const night = !!p.night;
    const car = p.mode === 'car';
    const nearestCapable = (r.nearestTier || 1) >= sc.needsTier;
    const ambBase = (tu.amb === 'local' || tu.smurLocal) ? r.baseMin : (r.regionalMin != null ? r.regionalMin : r.baseMin);
    const medicalised = tu.amb !== 'local' || tu.smurLocal;
    const H = tu.hes;

    const comp = {};
    Object.keys(GHOSTS).forEach(k => { comp[k] = new Float64Array(n); });
    const total = new Float64Array(n);
    const firstDoor = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      // ---- fixed set of draws per night (common random numbers) ----
      const mm = rain[Math.floor(rng() * rain.length)];
      const trafficZ = normal(rng);
      const zRec = normal(rng), zCall = normal(rng), zMob = normal(rng), zFind = normal(rng), zScene = normal(rng);
      const zCar = normal(rng), zDido = normal(rng), zTreat = normal(rng);
      const uBypass = rng(), uPre = rng(), zPre = normal(rng);
      const u = { signs: rng(), speeddial: rng(), ready: rng(), rightdoor: rng(), card: rng() };
      const does = k => (act.has(k) && u[k] < tu.strength) || (k === 'signs' && u.signs >= 1 - tu.campaign);
      const ln = (z, med, p90) => med <= 0 ? 0 : Math.exp(Math.log(med) + Math.max(1e-6, (Math.log(p90) - Math.log(med)) / Z90) * z);
      // shared 'busy night' factor: when the system is overloaded, dispatch, ambulance, transfer and treatment are ALL slower together
      const sysF = ln(normal(rng), 1, BUSY_P90);

      const rainF = 1 + Math.min(0.5, 0.06 * Math.max(0, mm));
      const traffic = night ? ln(trafficZ, 1.0, 1.15) : ln(trafficZ, 1.15, 1.6);
      const roadF = Math.max(0.85, traffic) * rainF * tu.road;

      const R = does('signs') ? sc.recognitionExo : sc.recognition;
      const rec = ln(zRec, R.median * H, R.p90 * H);

      let call = 0, arrival;
      // Pre-hospital thrombolysis by a medicalised SMUR: treatment starts at home, the road no longer counts
      if (!car && sc.prehospital && medicalised && uPre < tu.prehosp) {
        call = (does('speeddial') ? ln(zCall, 2, 5) : ln(zCall, 4, 12)) * sysF;
        const find = does('ready') ? 0 : ln(zFind, 4, 15);
        arrival = ln(zMob, 8, 20) * sysF + find + ambBase * roadF;
        const treatHome = ln(zPre, sc.prehospital.median, sc.prehospital.p90) * (does('card') ? 0.9 : 1);
        comp.recognition[i] = rec; comp.call[i] = call; comp.arrival[i] = arrival;
        comp.transport[i] = 0; comp.wrongdoor[i] = 0; comp.treatment[i] = treatHome;
        firstDoor[i] = rec + call + arrival;
        total[i] = firstDoor[i] + treatHome;
        continue;
      }
      if (car) {
        arrival = does('ready') ? ln(zCar, 5, 15) : (night ? ln(zCar, 20, 60) : ln(zCar, 10, 30));
      } else {
        call = (does('speeddial') ? ln(zCall, 2, 5) : ln(zCall, 4, 12)) * sysF;
        const find = does('ready') ? 0 : ln(zFind, 4, 15);
        arrival = ln(zMob, 8, 20) * sysF + find + ambBase * roadF + ln(zScene, sc.onScene.median, sc.onScene.p90);
      }

      let goesCapable;
      if (nearestCapable || does('rightdoor')) goesCapable = true;
      else if (!car) goesCapable = uBypass < tu.bypass;
      else goesCapable = false;

      let transport, wrong = 0;
      if (goesCapable) {
        transport = (nearestCapable ? r.nearestMin : r.capableMin) * roadF;
      } else {
        transport = r.nearestMin * roadF;
        wrong = ln(zDido, 68, 200) * sysF + r.transferMin * roadF;
      }
      const treat = ln(zTreat, sc.treatment.median, sc.treatment.p90) * (does('card') ? 0.9 : 1) * tu.treatScale * sysF;

      comp.recognition[i] = rec; comp.call[i] = call; comp.arrival[i] = arrival;
      comp.transport[i] = transport; comp.wrongdoor[i] = wrong; comp.treatment[i] = treat;
      firstDoor[i] = rec + call + arrival + transport;
      total[i] = firstDoor[i] + wrong + treat;
    }
    const out = summarise(total, comp, sc, n);
    out.firstDoorMedian = quantile(Float64Array.from(firstDoor).sort(), 0.5);
    out.firstDoorMean = mean(firstDoor);
    return out;
  }

  /**
   * Validation: re-run the model on reference cases that match published Tunisian / North-African
   * settings, and compare with the published figure. Shown in the Sources room and unit-tested.
   */
  function validate() {
    const urbanSfax = { nearestMin: 12, nearestTier: 3, capableMin: 12, transferMin: 0, baseMin: 12, regionalMin: 12 };
    const base = { mode: 'car', night: false, rain: [0], actions: [], n: 20000, seed: 2026 };
    const s1 = simulate(Object.assign({}, base, { scenario: 'stemi', route: urbanSfax }));
    const s2 = simulate(Object.assign({}, base, { scenario: 'stroke', route: urbanSfax }));
    const within = (m, o, tol) => Math.abs(m - o) / o <= tol;
    return [
      // kind 'fit': the model was tuned to this number. Passing proves the fit is coded correctly, NOT that the model predicts.
      { id: 'v1', kind: 'fit', label: 'Heart attack: onset → first hospital door (urban)', model: s1.firstDoorMedian, observed: 150, unit: 'median, min', tol: 0.15,
        source: 'Charfeddine et al., Cardiologie Tunisienne 2017 — CHU Hédi Chaker, Sfax (n=215): patient delay median 2.5 h' },
      { id: 'v2', kind: 'fit', label: 'Heart attack: onset → clot-busting treatment (urban)', model: s1.median, observed: 185, unit: 'median, min', tol: 0.15,
        source: 'FAST-MI Tunisia (Addad et al. 2015; PLoS ONE 2019, n=459): onset → thrombolysis median 185 min' },
      { id: 'v3', kind: 'fit', label: 'Stroke: onset → hospital admission', model: s2.firstDoorMean, observed: 198, unit: 'mean, min', tol: 0.15,
        source: 'Najmi et al., Pan African Medical Journal 2024 (Fez, Morocco — closest North-African series): 198 ± 79 min' },
      // kind 'heldout': a published number that was NOT used to set any parameter.
      { id: 'v4', kind: 'heldout', label: 'Heart attack: onset → first door, MEAN (not used in fitting)', model: s1.firstDoorMean, observed: 222, unit: 'mean, min', tol: 0.2,
        source: 'Same Sfax study, mean patient delay 3.7 h. Only the median and the 4-hour quartile were used to fit; the mean tests the shape of the long tail.' }
    ].map(v => Object.assign(v, { ok: within(v.model, v.observed, v.tol) }));
  }

  function quantile(sorted, q) {
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function mean(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; }

  function summarise(total, comp, sc, n) {
    const sorted = Float64Array.from(total).sort();
    let onTime = 0;
    for (let i = 0; i < n; i++) if (total[i] <= sc.target) onTime++;
    const mT = mean(total);
    let varT = 0;
    for (let i = 0; i < n; i++) varT += (total[i] - mT) ** 2;
    varT /= n;
    // exact variance decomposition: share_k = cov(X_k, T) / var(T); shares sum to 1
    const ghosts = Object.keys(comp).map(k => {
      const x = comp[k], mx = mean(x);
      let cov = 0;
      for (let i = 0; i < n; i++) cov += (x[i] - mx) * (total[i] - mT);
      cov /= n;
      return { id: k, mean: mx, share: varT > 0 ? cov / varT : 0 };
    }).sort((a, b) => b.mean - a.mean);
    return {
      scenario: sc.id, target: sc.target, n,
      pOnTime: onTime / n,
      median: quantile(sorted, 0.5), p10: quantile(sorted, 0.1), p90: quantile(sorted, 0.9),
      mean: mT, sd: Math.sqrt(varT),
      ghosts, total
    };
  }

  /** Histogram bins for Chart.js */
  function histogram(total, binSize, maxMin) {
    const bins = Math.ceil(maxMin / binSize);
    const counts = new Array(bins + 1).fill(0);
    for (let i = 0; i < total.length; i++) {
      const b = Math.min(bins, Math.floor(total[i] / binSize));
      counts[b]++;
    }
    const labels = counts.map((_, i) => i === bins ? `${i * binSize}+` : `${i * binSize}`);
    return { labels, counts, binSize };
  }

  /**
   * Rank every exorcism by how much it raises P(on time) on its own.
   * Uses common random numbers (same seed) so differences are signal, not noise.
   */
  function rankActions(p, n) {
    p = Object.assign({}, p, { tune: Object.assign({}, p.tune || {}) });
    const base = simulate(Object.assign({}, p, { n: n || 4000 }));
    const have = new Set(p.actions || []);
    return Object.keys(ACTIONS).filter(k => !have.has(k)).map(k => {
      const res = simulate(Object.assign({}, p, { n: n || 4000, actions: [...have, k] }));
      return { id: k, delta: res.pOnTime - base.pOnTime, minutesSaved: base.median - res.median };
    }).sort((a, b) => b.delta - a.delta || b.minutesSaved - a.minutesSaved);
  }

  /* ---------- likelihood x impact register ---------- */
  function clamp15(x) { return Math.max(1, Math.min(5, Math.round(x))); }
  /**
   * @param profile { age, conditions:[], livesAlone, hasCar, gasHeater, floodZone }
   * @param wx { maxApparent:number, rain7:number, minTemp:number } (from Open-Meteo, may be null)
   */
  function riskRegister(profile, wx) {
    const pr = profile || {};
    const c = new Set(pr.conditions || []);
    const age = +pr.age || 40;
    const out = [];
    const cardio = (c.has('heart') ? 1 : 0) + (c.has('diabetes') ? 1 : 0) + (c.has('hypertension') ? 1 : 0) + (age >= 65 ? 1 : 0) + (c.has('smoker') ? 1 : 0);
    out.push({ id: 'cardiac', L: clamp15(1 + cardio), I: 5, vars: {} });
    if (wx) {
      const heat = wx.maxApparent >= 45 ? 5 : wx.maxApparent >= 40 ? 4 : wx.maxApparent >= 36 ? 3 : wx.maxApparent >= 32 ? 2 : 1;
      out.push({ id: 'heat', L: heat, I: clamp15(2 + (age >= 65 ? 1 : 0) + (c.has('heart') || c.has('kidney') ? 1 : 0) + (pr.livesAlone ? 1 : 0)), vars: { t: Math.round(wx.maxApparent) } });
      const fl = wx.rain7 >= 80 ? 5 : wx.rain7 >= 40 ? 4 : wx.rain7 >= 20 ? 3 : wx.rain7 >= 5 ? 2 : 1;
      out.push({ id: 'flood', L: clamp15(fl + (pr.floodZone ? 1 : 0)), I: 4, vars: { mm: Math.round(wx.rain7) } });
      const co = (pr.gasHeater ? 2 : 0) + (wx.minTemp <= 5 ? 2 : wx.minTemp <= 10 ? 1 : 0) + 1;
      out.push({ id: 'co', L: clamp15(co), I: 5, vars: { gas: !!pr.gasHeater, t: Math.round(wx.minTemp) } });
    }
    if (c.has('diabetes') || c.has('chronic-meds')) out.push({ id: 'meds', L: 3, I: c.has('diabetes') ? 4 : 3, vars: {} });
    if (!pr.hasCar) out.push({ id: 'transport', L: 3, I: 4, vars: {} });
    return out.map(h => Object.assign(h, { score: h.L * h.I, level: h.L * h.I >= 15 ? 'critical' : h.L * h.I >= 8 ? 'high' : h.L * h.I >= 4 ? 'medium' : 'low' }))
      .sort((a, b) => b.score - a.score);
  }

  /* ---------- Haunted Map: national view ----------
   * Population: INS, RGPH 2024 "Bilan démographique" (May 2025), governorate table.
   * Each governorate is represented by its seat and its most rural delegation(s); the governorate's
   * chance is the plain average of its points (an estimate — delegation-level population would refine it).
   */
  const GOVERNORATES = [
    { id: 'tunis', name: 'Tunis', ar: 'تونس', pop: 1075306, pts: [['Tunis', 36.8065, 10.1815, 'تونس']] },
    { id: 'ariana', name: 'Ariana', ar: 'أريانة', pop: 668552, pts: [['Ariana', 36.8625, 10.1956, 'أريانة'], ['Sidi Thabet', 36.9100, 10.0400, 'سيدي ثابت']] },
    { id: 'benarous', name: 'Ben Arous', ar: 'بن عروس', pop: 722828, pts: [['Ben Arous', 36.7531, 10.2189, 'بن عروس'], ['Mornag', 36.6850, 10.2880, 'مرناق']] },
    { id: 'manouba', name: 'Manouba', ar: 'منوبة', pop: 418354, pts: [['Manouba', 36.8101, 10.0956, 'منوبة'], ['Tebourba', 36.8292, 9.8406, 'طبربة']] },
    { id: 'nabeul', name: 'Nabeul', ar: 'نابل', pop: 863172, pts: [['Nabeul', 36.4561, 10.7376, 'نابل'], ['El Haouaria', 37.0500, 11.0100, 'الهوارية']] },
    { id: 'zaghouan', name: 'Zaghouan', ar: 'زغوان', pop: 201065, pts: [['Zaghouan', 36.4029, 10.1429, 'زغوان'], ['El Fahs', 36.3746, 9.9065, 'الفحص']] },
    { id: 'bizerte', name: 'Bizerte', ar: 'بنزرت', pop: 607388, pts: [['Bizerte', 37.2744, 9.8739, 'بنزرت'], ['Sejnane', 37.0560, 9.2390, 'سجنان']] },
    { id: 'beja', name: 'Béja', ar: 'باجة', pop: 311417, pts: [['Béja', 36.7256, 9.1817, 'باجة'], ['Nefza', 36.9765, 9.0809, 'نفزة']] },
    { id: 'jendouba', name: 'Jendouba', ar: 'جندوبة', pop: 404352, pts: [['Jendouba', 36.5011, 8.7802, 'جندوبة'], ['Aïn Draham', 36.7790, 8.6870, 'عين دراهم']] },
    { id: 'kef', name: 'Le Kef', ar: 'الكاف', pop: 237686, pts: [['Le Kef', 36.1742, 8.7049, 'الكاف'], ['Tajerouine', 35.8903, 8.5547, 'تاجروين']] },
    { id: 'siliana', name: 'Siliana', ar: 'سليانة', pop: 216242, pts: [['Siliana', 36.0849, 9.3708, 'سليانة'], ['Makthar', 35.8580, 9.2050, 'مكثر'], ['Bargou', 36.0930, 9.6100, 'برقو']] },
    { id: 'sousse', name: 'Sousse', ar: 'سوسة', pop: 762281, pts: [['Sousse', 35.8256, 10.6084, 'سوسة'], ['Enfidha', 36.1356, 10.3808, 'النفيضة']] },
    { id: 'monastir', name: 'Monastir', ar: 'المنستير', pop: 599769, pts: [['Monastir', 35.7643, 10.8113, 'المنستير'], ['Jemmal', 35.6230, 10.7590, 'جمال']] },
    { id: 'mahdia', name: 'Mahdia', ar: 'المهدية', pop: 449985, pts: [['Mahdia', 35.5047, 11.0622, 'المهدية'], ['Souassi', 35.3500, 10.5500, 'السواسي']] },
    { id: 'sfax', name: 'Sfax', ar: 'صفاقس', pop: 1047468, pts: [['Sfax', 34.7406, 10.7603, 'صفاقس'], ['Bir Ali Ben Khalifa', 34.7340, 10.1000, 'بئر علي بن خليفة']] },
    { id: 'kairouan', name: 'Kairouan', ar: 'القيروان', pop: 600803, pts: [['Kairouan', 35.6781, 10.0963, 'القيروان'], ['Haffouz', 35.6333, 9.6667, 'حفوز']] },
    { id: 'kasserine', name: 'Kasserine', ar: 'القصرين', pop: 492741, pts: [['Kasserine', 35.1676, 8.8365, 'القصرين'], ['Thala', 35.5720, 8.6710, 'تالة'], ['Sbeitla', 35.2297, 9.1295, 'سبيطلة']] },
    { id: 'sidibouzid', name: 'Sidi Bouzid', ar: 'سيدي بوزيد', pop: 489991, pts: [['Sidi Bouzid', 35.0382, 9.4849, 'سيدي بوزيد'], ['Regueb', 34.8590, 9.7860, 'الرقاب']] },
    { id: 'gabes', name: 'Gabès', ar: 'قابس', pop: 410847, pts: [['Gabès', 33.8815, 10.0982, 'قابس'], ['Matmata', 33.5430, 9.9670, 'مطماطة']] },
    { id: 'medenine', name: 'Médenine', ar: 'مدنين', pop: 537255, pts: [['Médenine', 33.3549, 10.5055, 'مدنين'], ['Ben Gardane', 33.1378, 11.2197, 'بن قردان']] },
    { id: 'tataouine', name: 'Tataouine', ar: 'تطاوين', pop: 162654, pts: [['Tataouine', 32.9297, 10.4518, 'تطاوين'], ['Remada', 32.3167, 10.4000, 'رمادة']] },
    { id: 'gafsa', name: 'Gafsa', ar: 'قفصة', pop: 388776, pts: [['Gafsa', 34.4250, 8.7842, 'قفصة'], ['Redeyef', 34.3833, 8.1500, 'الرديف']] },
    { id: 'tozeur', name: 'Tozeur', ar: 'توزر', pop: 120036, pts: [['Tozeur', 33.9197, 8.1335, 'توزر'], ['Nefta', 33.8731, 7.8774, 'نفطة']] },
    { id: 'kebili', name: 'Kébili', ar: 'قبلي', pop: 183201, pts: [['Kébili', 33.7044, 8.9690, 'قبلي'], ['Douz', 33.4570, 9.0200, 'دوز']] }
  ];

  /** System levers a ministry or SAMU can pull, expressed as tune overrides. */
  const LEVERS = {
    campaign:  { icon: 'fa-bullhorn', tune: { campaign: 0.3 } },
    smur:      { icon: 'fa-truck-medical', tune: { smurLocal: true } },
    prehosp:   { icon: 'fa-syringe', tune: { prehosp: 0.9 } },
    fasttrack: { icon: 'fa-bolt', tune: { treatScale: 0.5 } }
  };

  /**
   * Score every point of the national map.
   * @param points [{gov, name, route}] — routes from api (live OSRM or estimate)
   * @param opts { scenario, mode, night, levers: [], n }
   */
  function nationalMap(points, opts) {
    const tune = Object.assign({}, DEFAULT_TUNE);
    (opts.levers || []).forEach(l => Object.assign(tune, LEVERS[l].tune));
    const scored = points.map((pt, i) => {
      const r = simulate({ scenario: opts.scenario || 'stemi', mode: opts.mode || 'ambulance', night: opts.night !== false,
        route: pt.route, rain: [0], actions: [], n: opts.n || 2500, seed: 100 + i, tune });
      return Object.assign({}, pt, { p: r.pOnTime, median: r.median });
    });
    const govs = GOVERNORATES.map(g => {
      const mine = scored.filter(s => s.gov === g.id);
      const p = mine.reduce((a, b) => a + b.p, 0) / Math.max(1, mine.length);
      return { id: g.id, name: g.name, pop: g.pop, p, points: mine };
    });
    const totalPop = govs.reduce((a, g) => a + g.pop, 0);
    const national = govs.reduce((a, g) => a + g.p * g.pop, 0) / totalPop;
    const hauntedPop = govs.filter(g => g.p < 0.2).reduce((a, g) => a + g.pop, 0);
    return { points: scored, govs: govs.sort((a, b) => a.p - b.p), national, hauntedPop, totalPop };
  }

  /* ---------- geography helpers ---------- */
  function haversineKm(a, b) {
    const R = 6371, toR = d => d * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  /** Offline estimate when OSRM is unreachable: 1.35 detour factor at 55 km/h average. Clearly flagged in UI. */
  function estimateDriveMin(a, b) { return haversineKm(a, b) * 1.35 / 55 * 60; }

  function tierOf(name, tags) {
    const s = (name || '').toLowerCase();
    if (/chu|universitaire|university|charles nicolle|rabta|sahloul|farhat hached|fattouma|hedi chaker|hédi chaker|habib bourguiba|habib thameur|mongi slim|ibn el jazzar|tahar sfar|abderrahmen mami|la marsa/.test(s)) return 3;
    if (/r[ée]gional|regional|hôpital|hopital|hospital|مستشفى/.test(s) && !(tags && tags.amenity === 'clinic')) return /local|circonscription|محلي/.test(s) ? 1 : 2;
    return 1;
  }

  return { SCENARIOS, GHOSTS, ACTIONS, PARAMS, DEFAULT_TUNE, GOVERNORATES, LEVERS, nationalMap, validate, simulate, histogram, rankActions, riskRegister, haversineKm, estimateDriveMin, tierOf, lognormal, mulberry32 };
});
