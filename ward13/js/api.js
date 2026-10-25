/*!
 * Ward 13 — live data layer.
 * Real sources only: OpenStreetMap (Overpass), OSRM routing, Open-Meteo forecast + ensemble.
 * Every call degrades gracefully to a clearly-labelled offline estimate, so the demo never dies on venue Wi-Fi.
 */
(function () {
  'use strict';
  const E = window.Ward13Engine;

  /* Places for the pickers: every governorate seat + its most rural delegation(s) — all 24 governorates. */
  const slug = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const PLACES = [];
  E.GOVERNORATES.forEach(g => g.pts.forEach(([name, lat, lon, ar], i) => PLACES.push({
    id: slug(name), name: name === 'Ariana' ? 'Ariana (TEKUP)' : name, ar, gov: g.id, govName: g.name, govAr: g.ar, lat, lon, rural: i > 0
  })));

  /*
   * OFFLINE FALLBACK ONLY — major public hospitals, approximate coordinates.
   * Used when Overpass is unreachable; the UI flags results as "offline estimate".
   * Tiers follow the public health pyramid (3 = CHU, 2 = regional, 1 = local) and must be verified.
   */
  const FALLBACK_HOSPITALS = [
    ['CHU Charles Nicolle', 36.8020, 10.1620, 3], ['CHU La Rabta', 36.8045, 10.1520, 3], ['CHU Habib Thameur', 36.7850, 10.1880, 3],
    ['CHU Mongi Slim (La Marsa)', 36.8710, 10.3110, 3], ['Hôpital Abderrahmen Mami (Ariana)', 36.8660, 10.1700, 3],
    ['CHU Sahloul (Sousse)', 35.8360, 10.5900, 3], ['CHU Farhat Hached (Sousse)', 35.8290, 10.6360, 3],
    ['CHU Fattouma Bourguiba (Monastir)', 35.7650, 10.8250, 3], ['CHU Habib Bourguiba (Sfax)', 34.7400, 10.7570, 3],
    ['CHU Hédi Chaker (Sfax)', 34.7440, 10.7440, 3], ['CHU Ibn El Jazzar (Kairouan)', 35.6720, 10.0980, 3],
    ['CHU Tahar Sfar (Mahdia)', 35.5020, 11.0460, 3],
    ['Hôpital Régional de Siliana', 36.0830, 9.3720, 2], ['Hôpital Régional de Kasserine', 35.1690, 8.8360, 2],
    ['Hôpital Régional de Gafsa', 34.4250, 8.7840, 2], ['Hôpital Régional de Jendouba', 36.5010, 8.7800, 2],
    ['Hôpital Régional de Béja', 36.7270, 9.1860, 2], ['Hôpital Régional du Kef', 36.1740, 8.7080, 2],
    ['Hôpital Régional de Gabès', 33.8860, 10.0980, 2], ['Hôpital Régional de Médenine', 33.3540, 10.5050, 2],
    ['Hôpital Régional de Bizerte', 37.2740, 9.8680, 2], ['Hôpital Régional de Nabeul', 36.4540, 10.7360, 2],
    ['Hôpital Régional de Zaghouan', 36.4020, 10.1430, 2], ['Hôpital Régional de Sidi Bouzid', 35.0380, 9.4840, 2],
    ['Hôpital Régional de Tozeur', 33.9190, 8.1330, 2], ['Hôpital Régional de Kébili', 33.7050, 8.9690, 2],
    ['Hôpital Régional de Tataouine', 32.9300, 10.4510, 2],
    ['Hôpital Régional de Ben Arous', 36.7470, 10.2270, 2], ['Hôpital Régional de Menzel Bourguiba', 37.1540, 9.7860, 2],
    ['Hôpital Régional de Ksar Hellal', 35.6440, 10.8890, 2], ['Hôpital Régional de Djerba', 33.8740, 10.8570, 2], ['Hôpital Régional de Zarzis', 33.5040, 11.1120, 2],
    ['Hôpital Local de Makthar', 35.8570, 9.2040, 1], ['Hôpital Local de Bargou', 36.0920, 9.6090, 1],
    ['Hôpital Local de Thala', 35.5730, 8.6700, 1], ['Hôpital Local d\'Aïn Draham', 36.7780, 8.6880, 1],
    ['Hôpital Local de Douz', 33.4560, 9.0210, 1]
  ].map(([name, lat, lon, tier]) => ({ name, lat, lon, tier, source: 'offline list (approx.)' }));

  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  }
  function cacheGet(k) { try { const v = sessionStorage.getItem(k) || localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function cacheSet(k, v) { try { const s = JSON.stringify(v); sessionStorage.setItem(k, s); localStorage.setItem(k, s); } catch (e) { /* storage may be blocked */ } }

  /* Weather is saved after each successful live call. If the network drops later (venue Wi-Fi),
   * the last real forecast is reused for a few hours and clearly labelled "saved", instead of falling back to estimates. */
  const wKey = (kind, lat, lon) => `w13:${kind}:${(+lat).toFixed(2)},${(+lon).toFixed(2)}`;
  function savedWeather(kind, lat, lon, maxHours) {
    const c = cacheGet(wKey(kind, lat, lon));
    if (!c || !c.out || Date.now() - c.at > maxHours * 3600e3) return null;
    const hhmm = new Date(c.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return Object.assign({}, c.out, { saved: true, savedAt: hhmm, source: c.out.source + ' — saved ' + hhmm });
  }

  /** Hospitals around a point from OpenStreetMap. */
  async function hospitals(lat, lon, radiusKm) {
    const r = Math.round((radiusKm || 90) * 1000);
    const key = `w13:h:${lat.toFixed(2)},${lon.toFixed(2)},${r}`;
    const cached = cacheGet(key);
    if (cached) return { list: cached, live: true, cached: true, source: 'OpenStreetMap (Overpass) — cached' };
    const q = `[out:json][timeout:25];(nwr["amenity"="hospital"](around:${r},${lat},${lon});nwr["healthcare"="hospital"](around:${r},${lat},${lon}););out center tags;`;
    for (const url of OVERPASS) {
      try {
        const res = await withTimeout(fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), 15000);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        const seen = new Set();
        const list = j.elements.map(el => {
          const t = el.tags || {};
          const name = t['name:fr'] || t.name || t['name:en'] || t['name:ar'];
          const la = el.lat != null ? el.lat : el.center && el.center.lat;
          const lo = el.lon != null ? el.lon : el.center && el.center.lon;
          if (!name || la == null) return null;
          const k = name.toLowerCase();
          if (seen.has(k)) return null; seen.add(k);
          return { name, nameAr: t['name:ar'], lat: la, lon: lo, tier: E.tierOf(name, t), emergency: t.emergency, phone: t.phone || t['contact:phone'], osmId: `${el.type}/${el.id}`, source: 'OpenStreetMap' };
        }).filter(Boolean);
        if (list.length) { cacheSet(key, list); return { list, live: true, source: 'OpenStreetMap (Overpass API)' }; }
      } catch (e) { /* try the next mirror */ }
    }
    return { list: FALLBACK_HOSPITALS, live: false, source: 'Offline hospital list (approximate)' };
  }

  /** Driving minutes from one origin to many destinations (OSRM table), with offline estimate fallback. */
  async function driveTimes(origin, dests) {
    const coords = [origin, ...dests].map(p => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
    const key = 'w13:t:' + coords;
    const cached = cacheGet(key);
    if (cached) return { minutes: cached, live: true, source: 'OSRM — cached' };
    try {
      const res = await withTimeout(fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=duration`), 12000);
      const j = await res.json();
      if (j.code !== 'Ok') throw new Error(j.code);
      const minutes = j.durations[0].slice(1).map((s, i) => s == null ? E.estimateDriveMin(origin, dests[i]) : s / 60);
      cacheSet(key, minutes);
      return { minutes, live: true, source: 'OSRM routing (OpenStreetMap roads)' };
    } catch (e) {
      return { minutes: dests.map(d => E.estimateDriveMin(origin, d)), live: false, source: 'Offline estimate (straight line × 1.35 at 55 km/h)' };
    }
  }

  /** Road geometry for the map. */
  async function routeLine(a, b) {
    try {
      const res = await withTimeout(fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`), 12000);
      const j = await res.json();
      if (j.code !== 'Ok') throw new Error(j.code);
      return j.routes[0].geometry.coordinates.map(([x, y]) => [y, x]);
    } catch (e) { return [[a.lat, a.lon], [b.lat, b.lon]]; }
  }

  /** Rain in the next hours, one value per ensemble member (for Monte Carlo sampling). */
  async function rainEnsemble(lat, lon) {
    try {
      const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat}&longitude=${lon}&hourly=precipitation&models=ecmwf_ifs025&forecast_days=2&timezone=Africa%2FTunis`;
      const res = await withTimeout(fetch(url), 12000);
      const j = await res.json();
      const h = j.hourly;
      if (!h) throw new Error('no data');
      const now = Date.now();
      const idx = h.time.findIndex(t => new Date(t).getTime() >= now - 3600e3);
      const from = Math.max(0, idx), to = Math.min(h.time.length, from + 6);
      const members = Object.keys(h).filter(k => k.startsWith('precipitation'));
      const samples = [];
      members.forEach(m => { for (let i = from; i < to; i++) if (h[m][i] != null) samples.push(h[m][i]); });
      if (!samples.length) throw new Error('empty');
      const wet = samples.filter(x => x >= 0.5).length / samples.length;
      const out = { samples, members: members.length, pWet: wet, maxMm: Math.max(...samples), live: true, source: `Open-Meteo Ensemble (ECMWF IFS, ${members.length} members, next 6 h)` };
      cacheSet(wKey('rain', lat, lon), { at: Date.now(), out });
      return out;
    } catch (e) {
      const saved = savedWeather('rain', lat, lon, 12);
      if (saved) return saved;
      return { samples: [0], members: 0, pWet: 0, maxMm: 0, live: false, source: 'Weather unavailable — assuming dry roads' };
    }
  }

  /** 7-day outlook for the risk register. */
  async function outlook(lat, lon) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=apparent_temperature_max,temperature_2m_min,precipitation_sum&timezone=Africa%2FTunis&forecast_days=7`;
      const res = await withTimeout(fetch(url), 12000);
      const j = await res.json();
      const d = j.daily;
      if (!d) throw new Error('no data');
      const out = {
        maxApparent: Math.max(...d.apparent_temperature_max), minTemp: Math.min(...d.temperature_2m_min),
        rain7: d.precipitation_sum.reduce((a, b) => a + (b || 0), 0), days: d, live: true, source: 'Open-Meteo Forecast API (7 days)'
      };
      cacheSet(wKey('wx7', lat, lon), { at: Date.now(), out });
      return out;
    } catch (e) {
      return savedWeather('wx7', lat, lon, 24);
    }
  }


  /** All hospitals in Tunisia (for the Haunted Map), cached. */
  async function hospitalsTN() {
    const key = 'w13:h:TN';
    const cached = cacheGet(key);
    if (cached) return { list: cached, live: true, source: 'OpenStreetMap (Overpass) — cached' };
    const q = '[out:json][timeout:40];area["ISO3166-1"="TN"][admin_level=2]->.a;(nwr["amenity"="hospital"](area.a););out center tags;';
    for (const url of OVERPASS) {
      try {
        const res = await withTimeout(fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), 25000);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        const seen = new Set();
        const list = j.elements.map(el => {
          const t = el.tags || {};
          const name = t['name:fr'] || t.name || t['name:en'] || t['name:ar'];
          const la = el.lat != null ? el.lat : el.center && el.center.lat;
          const lo = el.lon != null ? el.lon : el.center && el.center.lon;
          if (!name || la == null || seen.has(name.toLowerCase())) return null;
          seen.add(name.toLowerCase());
          return { name, lat: la, lon: lo, tier: E.tierOf(name, t), source: 'OpenStreetMap' };
        }).filter(Boolean);
        if (list.length > 20) {
          // make sure the curated regional/university hospitals are present even if OSM misses them
          FALLBACK_HOSPITALS.filter(f => f.tier >= 2 && !list.some(h => E.haversineKm(h, f) < 1.5)).forEach(f => list.push(f));
          cacheSet(key, list);
          return { list, live: true, source: 'OpenStreetMap (Overpass API), whole country' };
        }
      } catch (e) { /* next mirror */ }
    }
    return { list: FALLBACK_HOSPITALS, live: false, source: 'Offline hospital list (approximate)' };
  }

  /** Routes for every Haunted Map point: nearest door, nearest capable door, transfer between them. */
  async function nationalRoutes(onProgress) {
    const H = await hospitalsTN();
    const pts = [];
    E.GOVERNORATES.forEach(g => g.pts.forEach(([name, lat, lon]) => pts.push({ gov: g.id, name, lat, lon })));
    // candidate doors per point
    pts.forEach(p => {
      const byKm = H.list.map(h => Object.assign({}, h, { km: E.haversineKm(p, h) })).sort((a, b) => a.km - b.km);
      const any = byKm.slice(0, 2), cap = byKm.filter(h => h.tier >= 2).slice(0, 2);
      p.cands = [...new Map([...any, ...cap].map(h => [h.name, h])).values()];
    });
    let live = true;
    const CH = 8;
    for (let i = 0; i < pts.length; i += CH) {
      const chunk = pts.slice(i, i + CH);
      const dests = [...new Map(chunk.flatMap(p => p.cands).map(h => [h.name, h])).values()];
      const coords = [...chunk, ...dests].map(p => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
      const srcIdx = chunk.map((_, k) => k).join(';'), dstIdx = dests.map((_, k) => k + chunk.length).join(';');
      let table = null;
      const key = 'w13:nt:' + coords;
      table = cacheGet(key);
      if (!table) {
        try {
          const res = await withTimeout(fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=${srcIdx}&destinations=${dstIdx}`), 15000);
          const j = await res.json();
          if (j.code !== 'Ok') throw new Error(j.code);
          table = j.durations; cacheSet(key, table);
        } catch (e) { live = false; table = null; }
      }
      chunk.forEach((p, a) => {
        p.cands.forEach(h => {
          const d = dests.findIndex(x => x.name === h.name);
          const sec = table && table[a] && table[a][d];
          h.min = sec != null ? sec / 60 : E.estimateDriveMin(p, h);
        });
      });
      if (onProgress) onProgress(Math.min(1, (i + CH) / pts.length));
    }
    pts.forEach(p => {
      const near = p.cands.slice().sort((a, b) => a.min - b.min)[0];
      const cap = p.cands.filter(h => h.tier >= 2).sort((a, b) => a.min - b.min)[0] || near;
      p.near = near; p.cap = cap;
      p.route = { nearestMin: near.min, nearestTier: near.tier, capableMin: cap.min, transferMin: near === cap ? 0 : E.estimateDriveMin(near, cap), baseMin: near.min, regionalMin: cap.min };
      delete p.cands;
    });
    return { points: pts, hospitalsLive: H.live, routesLive: live, source: H.source };
  }

  window.Ward13Api = { PLACES, FALLBACK_HOSPITALS, hospitals, hospitalsTN, nationalRoutes, driveTimes, routeLine, rainEnsemble, outlook };
})();
