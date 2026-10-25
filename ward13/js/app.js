/*!
 * Ward 13 — application controller (UI wiring for the dashboard rooms).
 */
(function () {
  'use strict';
  const E = window.Ward13Engine, API = window.Ward13Api, NURSE = window.Ward13Nurse, I = window.W13I18n;
  const t = (k, v) => I.t(k, v);
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const fmtMin = m => m >= 90 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)} min`;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('w13:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('w13:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const esc = s => { const d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; };

  const GHOST_HUE = { recognition: 0, call: 40, arrival: 90, transport: 180, wrongdoor: 300, treatment: 220 };
  const GHOST_EXO = { recognition: 'signs', call: 'speeddial', arrival: 'ready', transport: null, wrongdoor: 'rightdoor', treatment: 'card' };
  const ghostSvg = id => `<svg viewBox="0 0 100 110" style="filter:hue-rotate(${GHOST_HUE[id] || 0}deg) drop-shadow(0 0 8px rgba(174,142,255,.45))" aria-hidden="true"><use href="#h-ghost-icon"></use></svg>`;
  const PESSIMIST = { hes: 1.5, strength: 0.5, road: 1.3, bypass: 0.1, prehosp: 0.25 };

  const state = {
    scenario: 'stemi', mode: 'ambulance', night: true,
    place: API.PLACES.find(p => p.id === 'makthar') || API.PLACES[0], actions: new Set(), tune: Object.assign({}, E.DEFAULT_TUNE),
    input: null, base: null, cur: null, ranked: [], door: null, hospitals: [], wx: null, outlook: null, srcLive: null
  };

  /* ---------------- language ---------------- */
  function fillLangSelects() {
    $$('.lang-sel').forEach(s => {
      s.innerHTML = I.LANGS.map(l => `<option value="${l}">${I.DICT[l]['lang.name']}</option>`).join('');
      s.value = I.lang;
      s.addEventListener('change', e => I.set(e.target.value));
    });
  }
  function setAiMode() {
    const am = window.Ward13AI ? window.Ward13AI.mode() : '';
    $('#aiMode').innerHTML = `<i class="fa-solid ${am ? 'fa-wand-magic-sparkles' : 'fa-book-medical'} me-1"></i>` + (am ? t('nn.modeAI', { p: am === 'proxy' ? (window.Ward13AI.proxyProvider() === 'claude' ? 'Claude' : 'Gemini') : am === 'claude' ? 'Claude' : 'Gemini' }) : t('nn.modeOff'));
    $('#aiMode').classList.toggle('on', !!am);
    const af = $('#aiForget'); if (af) af.hidden = !(window.Ward13AI && window.Ward13AI.settings());
  }
  function rerenderAll() {
    fillPlaces();
    labelInputs();
    buildGhostGallery();
    renderParams();
    renderValidation();
    setAiMode();
    $('#regSub').innerHTML = t('reg.sub', { place: esc(placeName(state.place)) });
    const room = ($$('.db-nl.active[data-room]')[0] || {}).dataset;
    if (room) $('#roomTitle').textContent = t('room.' + room.room);
    if (state.srcLive) setChips();
    if (state.input) { renderResults(true); renderExorcisms(); renderRobust(); updateRunNote(); }
    if (state.outlook) scoreRisks();
    if (hmap.result) renderMap();
    renderCard();
    updateSliderOutputs();
  }

  /* ---------------- landing ---------------- */
  function buildGhostGallery() {
    const g = $('#ghostGallery');
    if (!g) return;
    g.innerHTML = Object.keys(E.GHOSTS).map(id => {
      const exo = GHOST_EXO[id];
      return `<div class="col-md-6 col-lg-4 rv in"><div class="gc ghost-card">
        <div class="gico">${ghostSvg(id)}</div>
        <h3>${t('g.' + id + '.name')}</h3><p>${t('g.' + id + '.desc')}</p>
        <div class="exo"><i class="fa-solid fa-hand-sparkles"></i>${exo ? t('ghosts.exo', { name: t('a.' + exo + '.name') }) : t('ghosts.noexo')}</div>
      </div></div>`;
    }).join('');
  }

  const isRTL = () => I.lang === 'ar' || I.lang === 'tn';
  const placeName = p => (isRTL() && p.ar ? p.ar : p.name);
  function fillPlaces() {
    const groups = [];
    API.PLACES.forEach(p => {
      const key = p.gov || 'me';
      let g = groups.find(x => x.key === key);
      if (!g) groups.push(g = { key, label: p.gov ? (isRTL() ? p.govAr : p.govName) : t('geo.me'), items: [] });
      g.items.push(p);
    });
    const opts = groups.map(g => g.key === 'me'
      ? g.items.map(p => `<option value="${p.id}">${esc(placeName(p))}</option>`).join('')
      : `<optgroup label="${esc(g.label)}">${g.items.map(p => `<option value="${p.id}">${esc(placeName(p))}</option>`).join('')}</optgroup>`).join('');
    $('#placeSel').innerHTML = opts;
    if ($('#registerPlace')) $('#registerPlace').innerHTML = opts;
    if (!fillPlaces.done) {
      const saved = store.get('place', null);
      if (saved) { const p = API.PLACES.find(x => x.id === saved); if (p) state.place = p; }
      fillPlaces.done = true;
    }
    $('#placeSel').value = state.place.id;
    if ($('#registerPlace')) $('#registerPlace').value = state.place.id;
  }

  function toggleLights() {
    document.documentElement.classList.toggle('lm');
    store.set('lights', document.documentElement.classList.contains('lm'));
  }

  /* ---------------- ward navigation ---------------- */
  let map, layers;
  function enterWard(name) {
    if (name) store.set('name', name);
    document.body.classList.add('in-ward');
    window.scrollTo(0, 0);
    if (location.hash !== '#ward') history.pushState(null, '', location.search + '#ward');
    initMap();
    setTimeout(() => map && map.invalidateSize(), 60);
    if (!store.get('helpSeen', false) && !new URLSearchParams(location.search).has('demo')) { store.set('helpSeen', true); setTimeout(() => openHelp('triage'), 400); }
  }
  function leaveWard() {
    document.body.classList.remove('in-ward');
    history.pushState(null, '', location.pathname + '#hero');
  }
  function openRoom(id) {
    $$('.db-nl[data-room]').forEach(b => b.classList.toggle('active', b.dataset.room === id));
    $$('.db-section').forEach(s => s.classList.toggle('active', s.id === 'room-' + id));
    $('#roomTitle').textContent = t('room.' + id);
    $('#dbSidebar').classList.remove('mob-open');
    if (id === 'triage') setTimeout(() => map && map.invalidateSize(), 50);
    if (id === 'register' && !state.outlook) scoreRisks();
    if (id === 'card') renderCard();
    if (id === 'map') { initNMap(); if (!hmap.points) runMap(); else setTimeout(() => nmap && nmap.invalidateSize(), 50); }
    window.scrollTo(0, 0);
  }

  /* ---------------- map ---------------- */
  function initMap() {
    if (map || !window.L) return;
    map = L.map('map').setView([state.place.lat, state.place.lon], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors · routes © OSRM' }).addTo(map);
    layers = L.layerGroup().addTo(map);
    drawHome();
  }
  const pinIcon = cls => L.divIcon({ className: '', html: `<div class="pin ${cls}"></div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  function drawHome() {
    if (!map) return;
    layers.clearLayers();
    L.marker([state.place.lat, state.place.lon], { icon: pinIcon('home'), zIndexOffset: 1000, title: placeName(state.place), alt: placeName(state.place) }).addTo(layers).bindPopup(`<strong>${esc(placeName(state.place))}</strong><br>${t('map.thePatient')}`);
    map.setView([state.place.lat, state.place.lon], 9);
  }
  async function drawDoors(cands, nearest, capable) {
    if (!map) return;
    drawHome();
    const target0 = capable || nearest;
    if (target0) map.fitBounds(L.latLngBounds([[state.place.lat, state.place.lon], [target0.lat, target0.lon]].concat(nearest ? [[nearest.lat, nearest.lon]] : [])).pad(0.35), { animate: false });
    // keep every pin tappable: if a hospital pin would sit on top of another pin, shift it sideways
    const placed = [map.latLngToContainerPoint([state.place.lat, state.place.lon])];
    cands.forEach(h => {
      const pt = map.latLngToContainerPoint([h.lat, h.lon]);
      let dx = 0;
      while (placed.some(q => Math.hypot(q.x - (pt.x + dx), q.y - pt.y) < 28) && dx < 200) dx += 30;
      placed.push(L.point(pt.x + dx, pt.y));
      const icon = dx ? L.divIcon({ className: '', html: `<div class="pin t${h.tier}"></div>`, iconSize: [26, 26], iconAnchor: [13 - dx, 13] }) : pinIcon('t' + h.tier);
      L.marker([h.lat, h.lon], { icon, title: h.name, alt: h.name }).addTo(layers)
        .bindPopup(`<strong>${esc(h.name)}</strong><br>${t('map.t' + h.tier)}<br>${t('map.drive', { min: Math.round(h.min) })}${h.source ? '<br><small>' + esc(h.source) + '</small>' : ''}`);
    });
    const target = capable || nearest;
    const line = await API.routeLine(state.place, target);
    L.polyline(line, { color: '#22d3a6', weight: 4, opacity: .85, dashArray: '8 6' }).addTo(layers);
    if (nearest && capable && nearest !== capable) {
      L.polyline([[state.place.lat, state.place.lon], [nearest.lat, nearest.lon]], { color: '#ff3b5c', weight: 2, opacity: .7, dashArray: '2 6' }).addTo(layers)
        .bindTooltip(t('map.wrongTip'), { sticky: true });
    }
  }

  /* ---------------- live chips ---------------- */
  function setChips() {
    const s = state.srcLive, all = s.H.live && s.T.live && s.W.live;
    const c = $('#dataChip');
    c.classList.toggle('live', all); c.classList.toggle('off', !all);
    const saved = s.W.saved || s.H.cached || s.T.cached;
    c.innerHTML = `<span class="dot"></span>${all ? (s.W.saved ? t('data.saved', { time: s.W.savedAt }) : t('data.ok')) : t('data.some')}`;
    c.dataset.saved = saved ? '1' : '';
    c.title = [t(s.H.live ? 'chip.hospLive' : 'chip.hospOff'), t(s.T.live ? 'chip.roadsLive' : 'chip.roadsOff'), t(s.W.live ? 'chip.wxLive' : 'chip.wxOff', { p: Math.round(s.W.pWet * 100) })].join(' · ');
  }
  function updateRunNote() {
    if (!state.srcLive) return;
    const s = state.srcLive, liveCount = [s.H.live, s.T.live, s.W.live].filter(Boolean).length;
    $('#runNote').textContent = t(liveCount === 3 ? 'run.doneAll' : 'run.doneSome');
    const nearest = state.hospitals[0];
    $('#mapSub').textContent = t('map.result', { n: state.hospitals.length, name: nearest.name, min: Math.round(nearest.min), src: s.H.source });
  }

  /* ---------------- triage run ---------------- */
  function setBtn(busy) {
    const btn = $('#runBtn');
    btn.classList.toggle('busy', busy);
    btn.innerHTML = busy ? `<i class="fa-solid fa-spinner fa-spin me-2"></i>${t('tri.running')}` : `<i class="fa-solid fa-ghost me-2"></i><span data-i18n="tri.run">${t('tri.run')}</span>`;
  }
  async function run() {
    setBtn(true);
    const sc = E.SCENARIOS[state.scenario];
    try {
      $('#runNote').textContent = t('run.osm');
      const H = await API.hospitals(state.place.lat, state.place.lon, 90);
      const cands = H.list.map(h => Object.assign({}, h, { km: E.haversineKm(state.place, h) })).sort((a, b) => a.km - b.km).slice(0, 14);
      if (!cands.some(h => h.tier >= 2)) {
        const extra = H.list.filter(h => h.tier >= 2).map(h => Object.assign({}, h, { km: E.haversineKm(state.place, h) })).sort((a, b) => a.km - b.km)[0];
        if (extra) cands.push(extra);
      }
      $('#runNote').textContent = t('run.osrm');
      const T = await API.driveTimes(state.place, cands);
      cands.forEach((h, i) => { h.min = T.minutes[i]; });
      cands.sort((a, b) => a.min - b.min);
      const nearest = cands[0];
      const capable = cands.filter(h => h.tier >= sc.needsTier).sort((a, b) => a.min - b.min)[0] || nearest;
      const regional = cands.filter(h => h.tier >= 2).sort((a, b) => a.min - b.min)[0] || nearest;
      let transferMin = 0;
      if (capable !== nearest) transferMin = (await API.driveTimes(nearest, [capable])).minutes[0];
      $('#runNote').textContent = t('run.wx');
      const W = await API.rainEnsemble(state.place.lat, state.place.lon);
      state.srcLive = { H, T, W };
      state.wx = W; state.hospitals = cands; state.door = capable;
      setChips();

      state.input = {
        scenario: state.scenario, mode: state.mode, night: state.night, rain: W.samples, seed: 13, n: 10000,
        route: { nearestMin: nearest.min, nearestTier: nearest.tier, capableMin: capable.min, transferMin, baseMin: nearest.min, regionalMin: regional.min }
      };
      state.actions = new Set();
      simulateAll();
      $('#resultsRow').hidden = false;
      renderResults(true);
      renderExorcisms();
      renderRobust();
      drawDoors(cands, nearest, capable);
      updateRunNote();
      $('#cardDoor').value = `${capable.name} (${Math.round(capable.min)} min)`;
      setTimeout(() => document.getElementById('resultsRow').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
      if (!H.live || !T.live) toast(t('toast.offline'));
    } catch (e) {
      console.error(e);
      toast(t('toast.err', { e: e.message }));
    } finally {
      setBtn(false);
    }
  }

  function simulateAll() {
    const p = Object.assign({}, state.input, { tune: state.tune });
    state.base = E.simulate(Object.assign({}, p, { actions: [] }));
    state.ranked = E.rankActions(Object.assign({}, p, { actions: [] }), 4000);
    state.best2 = E.simulate(Object.assign({}, p, { actions: state.ranked.slice(0, 2).map(r => r.id), n: 4000 })).pOnTime;
    state.cur = state.actions.size ? E.simulate(Object.assign({}, p, { actions: [...state.actions] })) : state.base;
  }
  function recompute() {
    state.cur = E.simulate(Object.assign({}, state.input, { tune: state.tune, actions: [...state.actions] }));
    renderResults(false);
    renderExorcisms();
  }

  let hist;
  const targetLine = {
    id: 'targetLine',
    afterDatasetsDraw(chart, args, opts) {
      const { ctx, chartArea: a, scales: { x } } = chart;
      const w = x.getPixelForValue(1) - x.getPixelForValue(0);
      const px = x.getPixelForValue(0) - w / 2 + (opts.target / opts.bin) * w;
      ctx.save();
      ctx.strokeStyle = '#ff3b5c'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = '#ff3b5c'; ctx.font = '600 11px "Space Grotesk", "Noto Sans Arabic", sans-serif';
      ctx.fillText(opts.label, Math.min(px + 6, a.right - 90), a.top + 12);
      ctx.restore();
    }
  };

  function animateNumber(el, to, fmt) {
    const from = parseFloat(el.dataset.v || '0');
    const t0 = performance.now(), dur = 700;
    el.dataset.v = to;
    function step(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3); // rAF time can be earlier than t0: never show a negative number
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    el.classList.remove('count-pop'); void el.offsetWidth; el.classList.add('count-pop');
  }

  function renderResults(first) {
    const b = state.base, c = state.cur, sc = E.SCENARIOS[state.input.scenario];
    animateNumber($('#kP'), c.pOnTime * 100, v => `${Math.round(v)}%`);
    $('#kP').style.color = c.pOnTime < .35 ? 'var(--alarm)' : c.pOnTime < .7 ? 'var(--amber)' : 'var(--mon)';
    $('#kTarget').textContent = t('ans.goal', { t: t('sc.' + sc.id + '.target') });
    const nOk = Math.round(c.pOnTime * 100), nBase = Math.min(nOk, Math.round(b.pOnTime * 100));
    $('#kNights').innerHTML = t('k.pNights', { n: nOk });
    let cells = '';
    for (let i = 0; i < 100; i++) cells += `<span class="pc ${i < nBase ? 'ok' : i < nOk ? 'saved' : 'late'}"></span>`;
    $('#pict').innerHTML = cells;
    $('#pict').setAttribute('aria-label', t('k.pNights', { n: nOk }).replace(/<[^>]+>/g, ''));
    $('.pict-legend .saved').style.display = nOk > nBase ? '' : 'none';
    const dP = c.pOnTime - b.pOnTime;
    $('#kPd').innerHTML = dP > 0.004 ? `<span class="delta-up"><i class="fa-solid fa-arrow-up"></i> ${t('k.up', { n: Math.round(dP * 100) })}</span>`
      : `<span class="verdict ${b.pOnTime < .35 ? 'bad' : b.pOnTime < .7 ? 'mid' : 'good'}">${t(b.pOnTime < .35 ? 'verdict.bad' : b.pOnTime < .7 ? 'verdict.mid' : 'verdict.good')}</span>`;
    animateNumber($('#kMed'), c.median, fmtMin);
    animateNumber($('#kP90'), c.p90, fmtMin);
    const dm = b.median - c.median, d9 = b.p90 - c.p90;
    $('#kMedd').innerHTML = dm > 1 ? `<span class="delta-up" dir="ltr">−${fmtMin(dm)}</span>` : '';
    $('#kP90d').innerHTML = d9 > 1 ? `<span class="delta-up" dir="ltr">−${fmtMin(d9)}</span>` : '';
    const door = state.door, nearest = state.hospitals[0];
    $('#kDoor').textContent = door.name;
    $('#kDoorNote').innerHTML = t('k.doorDrive', { min: Math.round(door.min) }) + ' · ' + (nearest !== door ? `<span class="text-alarm">${t('k.wrong', { name: esc(nearest.name.replace(/^Hôpital /, '')) })}</span>` : t('k.also'));
    $('.call190').style.display = state.input.mode === 'car' || state.input.scenario === 'stemi' ? '' : 'none';

    // histogram
    const bin = 10, maxM = Math.max(sc.target * 3, 360);
    const hb = E.histogram(b.total, bin, maxM), hc = E.histogram(c.total, bin, maxM);
    const datasets = [{ label: t('hist.today'), data: hb.counts, backgroundColor: 'rgba(139,92,246,.45)', borderRadius: 3, grouped: false }];
    if (c !== b) datasets.push({ label: t('hist.after'), data: hc.counts, backgroundColor: 'rgba(34,211,166,.75)', borderRadius: 3, grouped: false });
    $('#histSub').textContent = t('hist.sub', { n: b.n.toLocaleString(), target: t('sc.' + sc.id + '.target') });
    const cfg = {
      type: 'bar',
      data: { labels: hb.labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: first ? 700 : 400 },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#8a8aa8', maxRotation: 0, autoSkip: true, maxTicksLimit: 10, callback: (v, i) => hb.labels[i] }, title: { display: true, text: t('hist.min'), color: '#8a8aa8' } },
          y: { grid: { color: 'rgba(255,255,255,.06)' }, ticks: { color: '#8a8aa8' }, title: { display: true, text: t('hist.nights'), color: '#8a8aa8' } }
        },
        plugins: { legend: { labels: { color: '#c8c8e0' } }, targetLine: { target: sc.target, bin, label: t('hist.target', { t: fmtMin(sc.target) }) } }
      },
      plugins: [targetLine]
    };
    if (hist) hist.destroy();
    hist = new Chart($('#histChart'), cfg);

    // ghosts
    const maxMean = Math.max(...b.ghosts.map(g => g.mean), 1);
    $('#ghostList').innerHTML = b.ghosts.map(g => {
      const now = c.ghosts.find(x => x.id === g.id);
      const banished = g.mean > 0.5 && now.mean < g.mean * 0.6;
      if (g.mean < 0.5) return '';
      return `<div class="ghost-row ${banished ? 'banished' : ''}">
        ${ghostSvg(g.id)}
        <div><div class="gname">${t('g.' + g.id + '.plain')}</div><div class="gdesc"><em>${t('g.' + g.id + '.name')}</em> — ${t('g.' + g.id + '.desc')}</div>
          <div class="ghost-bar"><div style="width:${Math.max(3, now.mean / maxMean * 100)}%"></div></div></div>
        <div class="gmin" dir="ltr">${fmtMin(now.mean)}<small>${t('gl.avg')}</small></div>
      </div>`;
    }).join('');
  }

  function renderExorcisms() {
    const top = state.ranked[0];
    const best = top && (top.delta > 0.004 || top.minutesSaved > 1) ? top.id : null;
    const isMinor = r => state.ranked.indexOf(r) >= 2 && r.delta < 0.02 && !state.actions.has(r.id);
    const minor = state.ranked.filter(isMinor);
    $('#exoMinor').hidden = !minor.length;
    $('#exoMinor').innerHTML = minor.length ? t('exo.minor', { list: minor.map(r => t('a.' + r.id + '.name')).join(' · ') }) : '';
    $('#exoList').innerHTML = state.ranked.filter(r => !isMinor(r)).map(r => {
      const a = E.ACTIONS[r.id], on = state.actions.has(r.id);
      const p0 = Math.round(state.base.pOnTime * 100), p1 = Math.round((state.base.pOnTime + r.delta) * 100);
      const gain = r.delta > 0.004 ? `<b dir="ltr">${t('exo.gain', { a: p0, b: p1 })}</b><small>${t('exo.gainLbl')}</small>`
        : (r.minutesSaved > 1 ? `<b dir="ltr">${t('exo.min', { n: Math.round(r.minutesSaved) })}</b><small>${t('exo.minLbl')}</small>` : `<small>${t('exo.small')}</small>`);
      return `<div class="col-md-6 col-xl-4"><button class="exo-card ${on ? 'on' : ''}" data-act="${r.id}" aria-pressed="${on}">
        <span class="eico"><i class="fa-solid ${on ? 'fa-check' : a.icon}"></i></span>
        <span><span class="etitle">${t('a.' + r.id + '.name')}</span>${r.id === best ? `<span class="best">${t('exo.best')}</span>` : ''}<span class="edesc d-block">${t('a.' + r.id + '.desc')}</span></span>
        <span class="egain">${gain}</span></button></div>`;
    }).join('');
    $$('#exoList .exo-card').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.act;
      state.actions.has(id) ? state.actions.delete(id) : state.actions.add(id);
      recompute();
    }));
  }

  /* ---------------- sceptic sliders ---------------- */
  const mult = (v, up, down) => { const d = Math.round((v - 1) * 100); return d === 0 ? t('sk.vNormal') : d > 0 ? t(up, { p: d }) : t(down, { p: -d }); };
  const SLIDERS = [
    ['#tHes', '#oHes', 'hes', v => Math.abs(v - 1) < 0.001 ? t('sk.vStudy') : mult(v, 'sk.vLonger', 'sk.vShorter')],
    ['#tStr', '#oStr', 'strength', v => t('sk.vFamilies', { p: Math.round(v * 100) })],
    ['#tRoad', '#oRoad', 'road', v => mult(v, 'sk.vSlower', 'sk.vFaster')],
    ['#tByp', '#oByp', 'bypass', v => t('sk.vRuns', { p: Math.round(v * 100) })],
    ['#tPre', '#oPre', 'prehosp', v => t('sk.vRuns', { p: Math.round(v * 100) })]
  ];
  function updateSliderOutputs() {
    SLIDERS.forEach(([inp, out, key, fmt]) => { $(inp).value = state.tune[key]; $(out).textContent = fmt(state.tune[key]); });
    $$('#segAmb button').forEach(b => b.classList.toggle('on', b.dataset.v === state.tune.amb));
  }
  let tuneTimer;
  function onTune() {
    updateSliderOutputs();
    if (!state.input) return;
    clearTimeout(tuneTimer);
    tuneTimer = setTimeout(() => { simulateAll(); renderResults(false); renderExorcisms(); renderRobust(); }, 120);
  }
  function renderRobust() {
    if (!state.input) return;
    const pess = E.rankActions(Object.assign({}, state.input, { tune: Object.assign({}, state.tune, PESSIMIST), actions: [] }), 3000);
    const a = state.ranked[0].id, b = pess[0].id;
    const el = $('#robust');
    el.className = 'robust mt-3 ' + (a === b ? 'ok' : 'warn');
    el.innerHTML = t(a === b ? 'sk.robustOk' : 'sk.robustNo', { a: t('a.' + a + '.name'), b: t('a.' + b + '.name') });
  }

  /* ---------------- risk register ---------------- */
  let wxChart;
  function profile() {
    return {
      age: +$('#pAge').value,
      conditions: $$('#pConds input:checked').map(i => i.value),
      livesAlone: $('#pAlone').checked, hasCar: $('#pCar').checked, gasHeater: $('#pGas').checked, floodZone: $('#pFlood').checked
    };
  }
  const HZ_SRC = { cardiac: 'ESC / AHA guidelines; Ministère de la Santé', heat: 'WHO heat-health guidance; INM', flood: 'Protection Civile (198); INM', co: 'Protection Civile winter campaigns', meds: 'Pharmacie Centrale de Tunisie / DPM', transport: 'SAMU 190' };
  async function scoreRisks() {
    $('#regSub').innerHTML = t('reg.sub', { place: esc(placeName(state.place)) });
    const btn = $('#regBtn');
    if (!state.outlook || state.outlook.placeId !== state.place.id) {
      btn.classList.add('busy');
      const o = await API.outlook(state.place.lat, state.place.lon);
      state.outlook = o ? Object.assign(o, { placeId: state.place.id }) : { placeId: state.place.id, none: true };
      btn.classList.remove('busy');
    }
    const o = state.outlook.none ? null : state.outlook;
    const reg = E.riskRegister(profile(), o);
    $('#wxNote').textContent = o ? t('reg.wx', { src: o.source, t: Math.round(o.maxApparent), mm: Math.round(o.rain7), c: Math.round(o.minTemp) }) : t('reg.noWx');
    if (o) {
      const loc = I.lang === 'fr' ? 'fr-FR' : (I.lang === 'en' ? 'en-GB' : 'ar-TN');
      const days = o.days.time.map(d => new Date(d).toLocaleDateString(loc, { weekday: 'short' }));
      if (wxChart) wxChart.destroy();
      wxChart = new Chart($('#wxChart'), {
        data: { labels: days, datasets: [
          { type: 'line', label: t('chart.feels'), data: o.days.apparent_temperature_max, borderColor: '#ffb547', backgroundColor: '#ffb547', yAxisID: 'y', tension: .35 },
          { type: 'bar', label: t('chart.rain'), data: o.days.precipitation_sum, backgroundColor: 'rgba(59,130,246,.6)', yAxisID: 'y1', borderRadius: 3 }
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#c8c8e0', boxWidth: 10, font: { size: 10 } } } },
          scales: { x: { ticks: { color: '#8a8aa8' }, grid: { display: false } }, y: { ticks: { color: '#ffb547' }, grid: { color: 'rgba(255,255,255,.05)' } }, y1: { position: 'right', ticks: { color: '#60a5fa' }, grid: { display: false }, beginAtZero: true } } }
      });
    }
    const label = h => t('hz.' + h.id + '.ghost');
    let cells = '';
    for (let L = 5; L >= 1; L--) for (let Im = 1; Im <= 5; Im++) {
      const s = L * Im, hue = 150 - Math.min(150, (s - 1) / 24 * 150);
      const here = reg.filter(h => h.L === L && h.I === Im).map(h => `<span class="tag" title="${esc(t('hz.' + h.id + '.name'))}">${label(h)}</span>`).join('');
      cells += `<div class="cell" role="img" style="background:hsla(${hue},75%,45%,${.18 + s / 25 * .55})" aria-label="L ${L}, I ${Im}">${here}</div>`;
    }
    $('#heat').innerHTML = cells;
    const dots = n => `<span class="dots" aria-label="${n}/5">${'●'.repeat(n)}<span class="off">${'●'.repeat(5 - n)}</span></span>`;
    $('#regList').innerHTML = reg.map((h, i) => {
      const vars = Object.assign({}, h.vars, { gas: h.vars.gas != null ? t(h.vars.gas ? 'yes' : 'no') : '' });
      return `<div class="risk-item lvl-${h.level}">
        <div class="risk-head"><span class="risk-n">${i + 1}</span><strong>${t('hz.' + h.id + '.name')}</strong><span class="lvl ${h.level}">${t('lvl.' + h.level)}</span></div>
        <div class="risk-scales"><span>${t('reg.how')} ${dots(h.L)}</span><span>${t('reg.sev')} ${dots(h.I)}</span></div>
        <p class="risk-todo"><i class="fa-solid fa-hand-point-right"></i> <strong>${t('reg.todo')}</strong> ${t('hz.' + h.id + '.action')}</p>
        <small class="risk-basis">${t('hz.' + h.id + '.basis', vars)} · <span dir="ltr">${t('reg.source')}: ${HZ_SRC[h.id]}</span></small>
      </div>`;
    }).join('');
    const crit = reg.filter(h => h.level === 'critical' || h.level === 'high').length;
    const badge = $('#regBadge'); badge.hidden = !crit; badge.textContent = crit;
  }

  /* ---------------- night nurse ---------------- */
  function addMsg(html, who, src) {
    const body = $('#chatBody');
    const div = document.createElement('div');
    div.className = 'msg ' + (who === 'user' ? 'msg-user' : 'msg-ai');
    div.innerHTML = html + (src ? `<span class="src" dir="ltr"><i class="fa-solid fa-book-medical"></i>${esc(src)}</span>` : '');
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }
  function typing() {
    const el = document.createElement('div');
    el.className = 'typing-ind'; el.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
    $('#chatBody').appendChild(el); $('#chatBody').scrollTop = 1e9;
    return el;
  }
  async function askNurse(q, label) {
    addMsg(esc(label || q), 'user');
    const el = typing();
    const ctx = state.base ? { base: state.base, ranked: state.ranked, best2: state.best2, placeName: placeName(state.place), night: state.input ? state.input.night : state.night, mode: state.input ? state.input.mode : state.mode, door: state.door && state.door.name, input: state.input, tune: state.tune, actions: [...state.actions] } : null;
    const [ans] = await Promise.all([NURSE.ask(q, ctx), new Promise(r => setTimeout(r, 650))]);
    el.remove();
    addMsg(ans.html, 'ai', ans.ai ? `${t('nn.aiTag')} · ${ans.src}` : ans.src);
  }
  const CHIP_KB = { heart: 'heart', stroke: 'stroke', co: 'gas heater', numbers: 'number' };

  /* ---------------- emergency card ---------------- */
  function renderCard() {
    const f = Object.fromEntries(new FormData($('#cardForm')).entries());
    if (!f.door && state.door) f.door = state.door.name;
    store.set('card', f);
    const qrText = `URGENCE / طوارئ\n${f.name} (${f.age}) ${f.blood}\nMaladies: ${f.cond}\nTraitement: ${f.meds}\nAllergies: ${f.allergy}\nContact: ${f.contact}\nAdresse: ${f.addr}\nHôpital: ${f.door}\nSAMU 190`;
    let qrSvg = '';
    try {
      if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      const qr = qrcode(0, 'M');
      qr.addData(qrText); qr.make();
      qrSvg = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
    } catch (e) { qrSvg = '<small>QR unavailable</small>'; }
    $('#ecard').innerHTML = `
      <div class="d-flex justify-content-between align-items-start gap-3 flex-wrap">
        <div><h3>Carte d'urgence médicale</h3><div class="ar" style="font-weight:700;color:#b3122f">بطاقة الطوارئ الطبية</div></div>
        <div class="qr">${qrSvg}</div>
      </div>
      <dl>
        <dt>Nom · <span class="ar">الاسم</span></dt><dd>${esc(f.name)}</dd>
        <dt>Âge · <span class="ar">العمر</span></dt><dd>${esc(f.age)}</dd>
        <dt>Groupe sanguin · <span class="ar">فصيلة الدم</span></dt><dd><strong>${esc(f.blood)}</strong></dd>
        <dt>Maladies · <span class="ar">الأمراض</span></dt><dd>${esc(f.cond)}</dd>
        <dt>Traitement · <span class="ar">الأدوية</span></dt><dd>${esc(f.meds)}</dd>
        <dt>Allergies · <span class="ar">الحساسية</span></dt><dd><strong>${esc(f.allergy)}</strong></dd>
        <dt>Contact · <span class="ar">للاتصال</span></dt><dd>${esc(f.contact)}</dd>
        <dt>Adresse · <span class="ar">العنوان</span></dt><dd>${esc(f.addr)}</dd>
        <dt>Bon hôpital · <span class="ar">المستشفى المناسب</span></dt><dd>${esc(f.door || t('cd.runFirst'))}</dd>
      </dl>
      <div class="nums"><span>SAMU 190</span><span>Protection Civile 198</span><span>Police 197</span></div>
      <p style="font-size:.68rem;color:#6b7280;margin:10px 0 0">Ward 13 · Ce n'est pas un dossier médical · ليست ملفاً طبياً</p>`;
  }

  /* ---------------- sources & validation ---------------- */
  function renderParams() {
    $('#paramTable').innerHTML = E.PARAMS.map(p => `<tr><td><strong>${p.key}</strong></td><td>${p.value}</td><td><span class="kind ${p.kind}">${t('k.' + p.kind)}</span></td><td>${p.source}</td></tr>`).join('');
  }
  let validation;
  function renderValidation() {
    validation = validation || E.validate();
    $('#valTable').innerHTML = validation.map(v => {
      const diff = Math.round((v.model - v.observed) / v.observed * 100);
      return `<tr class="${v.kind === 'heldout' ? 'val-held' : ''}"><td><span class="kind ${v.kind === 'heldout' ? 'live' : 'calibrated'}">${t(v.kind === 'heldout' ? 'val.held' : 'val.fit')}</span> <strong>${t('val.' + v.id)}</strong></td><td dir="ltr">${Math.round(v.model)} min</td><td dir="ltr">${v.observed} min</td>
      <td><span class="lvl ${v.ok ? 'low' : 'high'}">${t(v.ok ? 'val.ok' : 'val.bad')}</span> <small dir="ltr">${diff > 0 ? '+' : ''}${diff}%</small></td><td dir="ltr"><small>${v.source}</small></td></tr>`;
    }).join('');
  }

  /* landing proof numbers are computed, never typed by hand */
  function fillVitals() {
    try {
      const v = E.validate().find(x => x.kind === 'heldout');
      const el = $('#vitHeld'); if (el && v) el.textContent = Math.round(Math.abs(v.model - v.observed) / v.observed * 100) + '%';
      const pc = $('#vitParams'); if (pc) pc.textContent = E.PARAMS.length;
    } catch (e) { /* landing still renders */ }
  }

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'ward-toast'; el.setAttribute('role', 'status'); el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 5200);
  }

  /* ---------------- Haunted Map ---------------- */
  const hmap = { points: null, result: null, base: null, levers: new Set(), scenario: 'stemi', src: '' };
  let nmap, nlayer;
  const pColor = p => p < 0.2 ? '#ff1f3d' : p < 0.4 ? '#ff7518' : p < 0.6 ? '#f5d142' : '#22d3a6';
  function initNMap() {
    if (nmap || !window.L) return;
    nmap = L.map('nmap', { scrollWheelZoom: false }).setView([34.2, 9.6], 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: '© OpenStreetMap contributors · routes © OSRM' }).addTo(nmap);
    if (window.W13_TUNISIA) {
      const outline = L.geoJSON(window.W13_TUNISIA, { style: { color: '#ff7518', weight: 2, opacity: .8, fillColor: '#a855f7', fillOpacity: .07, dashArray: '4 4' } }).addTo(nmap);
      nmap.fitBounds(outline.getBounds().pad(0.05));
    }
    nlayer = L.layerGroup().addTo(nmap);
    setTimeout(() => nmap.invalidateSize(), 60);
  }
  async function runMap() {
    const btn = $('#mapRun');
    btn.classList.add('busy');
    try {
      if (!hmap.points) {
        const R = await API.nationalRoutes(p => { $('#mapNote').textContent = t('hm.loading', { p: Math.round(p * 100) }); });
        hmap.points = R.points;
        hmap.srcLive = { h: R.hospitalsLive, r: R.routesLive };
        hmap.live = R.hospitalsLive && R.routesLive;
      }
      computeMap();
      $('#mapKpis').hidden = false;
      renderMap();
    } catch (e) { console.error(e); toast(t('toast.err', { e: e.message })); }
    finally { btn.classList.remove('busy'); }
  }
  function computeMap() {
    hmap.base = E.nationalMap(hmap.points, { scenario: hmap.scenario, levers: [] });
    hmap.result = hmap.levers.size ? E.nationalMap(hmap.points, { scenario: hmap.scenario, levers: [...hmap.levers] }) : hmap.base;
  }
  function renderMap() {
    const r = hmap.result, b = hmap.base, govName = id => { const g = E.GOVERNORATES.find(x => x.id === id); return isRTL() ? g.ar : g.name; };
    const ptName = p => { const g = E.GOVERNORATES.find(x => x.id === p.gov); const row = g.pts.find(q => q[0] === p.name); return isRTL() && row ? row[3] : p.name; };
    hmap.src = (hmap.srcLive.h ? 'OSM' : t('chip.hospOff')) + ' + ' + (hmap.srcLive.r ? 'OSRM' : t('chip.roadsOff'));
    $('#mapNote').textContent = t('hm.done', { n: r.points.length, src: hmap.src });
    animateNumber($('#mK1'), r.national * 100, v => `${Math.round(v)}%`);
    $('#mK1').style.color = pColor(r.national);
    const d = r.national - b.national;
    $('#mK1d').innerHTML = d > 0.004 ? `<span class="delta-up">${t('hm.delta', { n: Math.round(d * 100) })}</span>` : '';
    const seats = r.points.filter(p => E.GOVERNORATES.find(g => g.id === p.gov).pts[0][0] === p.name);
    const rural = r.points.filter(p => !seats.includes(p));
    const avg = a => a.reduce((x, y) => x + y.p, 0) / Math.max(1, a.length);
    $('#mK2').textContent = `${Math.round(avg(seats) * 100)}% · ${Math.round(avg(rural) * 100)}%`;
    const hauntedGovs = r.govs.filter(g => g.points.slice(1).some(p => p.p < 0.2));
    $('#mK3').textContent = `${hauntedGovs.length}/24`;
    $('#mK3n').textContent = t('hm.k3n', { g: hauntedGovs.length, pop: (hauntedGovs.reduce((a, g) => a + g.pop, 0) / 1e6).toFixed(1) });
    const hp = r.points.filter(p => p.p < 0.2).length;
    $('#mK4').textContent = `${hp}/${r.points.length}`;
    // map
    nlayer.clearLayers();
    r.points.forEach(p => {
      const isSeat = seats.includes(p);
      L.circleMarker([p.lat, p.lon], { radius: isSeat ? 9 : 7, color: '#0b0a16', weight: 1.5, fillColor: pColor(p.p), fillOpacity: .92, className: p.p < 0.2 ? 'haunted-dot' : '' })
        .addTo(nlayer).bindPopup(t('hm.popup', { name: esc(ptName(p)), gov: esc(govName(p.gov)), p: Math.round(p.p * 100), med: fmtMin(p.median), door: esc(p.cap.name), min: Math.round(p.cap.min) }));
    });
    // levers
    $('#leverList').innerHTML = Object.keys(E.LEVERS).map(id => {
      const on = hmap.levers.has(id);
      return `<button class="exo-card ${on ? 'on' : ''}" data-lever="${id}" aria-pressed="${on}"><span class="eico"><i class="fa-solid ${on ? 'fa-check' : E.LEVERS[id].icon}"></i></span>
        <span><span class="etitle">${t('lv.' + id + '.name')}</span><span class="edesc d-block">${t('lv.' + id + '.desc')}</span></span></button>`;
    }).join('');
    $$('#leverList [data-lever]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.lever;
      hmap.levers.has(id) ? hmap.levers.delete(id) : hmap.levers.add(id);
      computeMap(); renderMap();
    }));
    // table
    const fmtPop = n => n.toLocaleString(I.lang === 'fr' ? 'fr-FR' : 'en-US');
    const cell = p => `<span class="pdot" style="--c:${pColor(p)}"></span>${Math.round(p * 100)}%`;
    $('#govTable').innerHTML = r.govs.map(g => {
      const city = g.points[0], ru = g.points.slice(1);
      return `<tr><td><strong>${esc(govName(g.id))}</strong></td><td dir="ltr">${fmtPop(g.pop)}</td><td dir="ltr">${cell(city.p)}</td>
        <td dir="ltr">${ru.map(p => `<span class="rural">${esc(ptName(p))} ${cell(p.p)}</span>`).join(' ')}</td><td dir="ltr">${cell(g.p)}</td></tr>`;
    }).join('');
    $('#mapSrc').textContent = 'Population: INS — RGPH 2024, Bilan démographique (May 2025) · total ' + fmtPop(r.totalPop) + ' · ' + hmap.src;
  }

  /* ---------------- heart-monitor sound (WebAudio, off by default) ---------------- */
  let audio, beatTimer;
  function beep() {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.14);
  }
  function scheduleBeat() {
    clearTimeout(beatTimer);
    if (!audio) return;
    const p = state.cur ? state.cur.pOnTime : 0.5;
    const interval = 450 + p * 650 + (p < 0.2 ? Math.random() * 350 : 0); // haunted nights race and stumble
    beep();
    beatTimer = setTimeout(scheduleBeat, interval);
  }
  function toggleSound() {
    const btn = $('#soundBtn');
    if (audio) { clearTimeout(beatTimer); audio.close(); audio = null; btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('on'); return; }
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); btn.setAttribute('aria-pressed', 'true'); btn.classList.add('on'); scheduleBeat(); } catch (e) { /* no audio */ }
  }

  /* ---------------- torch (hero flashlight) ---------------- */
  function initTorch() {
    const hero = $('#hero');
    if (!hero || !window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    hero.classList.add('torch-on');
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', `${e.clientX - r.left}px`);
      hero.style.setProperty('--my', `${e.clientY - r.top}px`);
      hero.classList.add('torch-moved');
    });
  }

  function labelInputs() {
    $$('.lbl').forEach(l => {
      const n = l.nextElementSibling;
      if (n && /INPUT|SELECT|TEXTAREA/.test(n.tagName)) n.setAttribute('aria-label', l.textContent.trim());
    });
  }

  /* ---------------- text size (A- / A+) ---------------- */
  function setSize(n) {
    n = Math.max(0, Math.min(3, n));
    document.documentElement.setAttribute('data-size', n);
    store.set('size', n);
    setTimeout(() => { map && map.invalidateSize(); nmap && nmap.invalidateSize(); }, 80);
  }

  /* ---------------- help (per page) ---------------- */
  function currentRoom() { const b = $$('.db-nl.active[data-room]')[0]; return b ? b.dataset.room : 'triage'; }
  function openHelp(room) {
    room = room || (document.body.classList.contains('in-ward') ? currentRoom() : 'home');
    $('#helpRoom').textContent = room === 'home' ? t('help.homeTitle') : t('room.' + room);
    $('#helpIntro').textContent = room === 'home' ? t('help.homeIntro') : t('intro.' + room);
    $('#helpSteps').innerHTML = t('help.' + room);
    const d = $('#helpDialog'); if (!d.open) d.showModal();
  }

  /* ---------------- wiring ---------------- */
  let rerunTimer;
  function rerunIfShown() {
    if (!state.input) return;
    clearTimeout(rerunTimer);
    rerunTimer = setTimeout(run, 150);   // results never stay out of sync with the buttons
  }
  function seg(id, key, conv) {
    $$(`#${id} button`).forEach(b => b.addEventListener('click', () => {
      $$(`#${id} button`).forEach(x => x.classList.toggle('on', x === b));
      state[key] = conv ? conv(b.dataset.v) : b.dataset.v;
      rerunIfShown();
    }));
  }

  function init() {
    fillVitals();
    const aiForm = $('#aiForm');
    if (aiForm) {
      aiForm.addEventListener('submit', e => {
        e.preventDefault();
        const key = $('#aiKey').value.trim(); if (!key) return;
        window.Ward13AI.save({ provider: $('#aiProv').value, key }); $('#aiKey').value = '';
        setAiMode(); toast(t('ai.saved'));
      });
      $('#aiForget').addEventListener('click', () => { window.Ward13AI.save(null); setAiMode(); toast(t('ai.forgot')); });
    }
    if (store.get('lights', false)) document.documentElement.classList.add('lm');
    fillLangSelects();
    fillPlaces();
    const savedCard = store.get('card', null);
    if (savedCard) Object.entries(savedCard).forEach(([k, v]) => { const el = $(`#cardForm [name="${k}"]`); if (el) el.value = v; });

    $$('[data-enter-ward]').forEach(b => b.addEventListener('click', () => { const mb = $('#mbmenu'); if (mb) mb.classList.remove('open'); enterWard(); }));
    document.addEventListener('w13:checkin', e => {
      const d = e.detail || {};
      if (d.place) { const p = API.PLACES.find(x => x.id === d.place); if (p) { state.place = p; $('#placeSel').value = p.id; store.set('place', p.id); } }
      enterWard(d.name);
      toast(t('toast.welcome', { name: d.name || '' }));
    });
    document.addEventListener('w13:lang', rerenderAll);
    document.addEventListener('w13:ai', setAiMode);
    $('#leaveWard').addEventListener('click', leaveWard);
    $('#wipeData').addEventListener('click', () => {
      if (!window.confirm(t('priv.confirm'))) return;
      try { Object.keys(localStorage).filter(k => k.startsWith('w13:')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
      $('#cardForm').reset(); renderCard(); try { localStorage.removeItem('w13:card'); } catch (e) { /* ignore */ }
      setAiMode(); toast(t('priv.done'));
    });
    $('#lightsBtn').addEventListener('click', toggleLights);
    $('#lightsBtn2').addEventListener('click', toggleLights);
    $('#dbMob').addEventListener('click', () => $('#dbSidebar').classList.toggle('mob-open'));
    $$('.db-nl[data-room]').forEach(b => b.addEventListener('click', () => openRoom(b.dataset.room)));
    window.addEventListener('popstate', () => { if (location.hash === '#ward') enterWard(); else document.body.classList.remove('in-ward'); });

    seg('segScenario', 'scenario');
    seg('segMode', 'mode');
    seg('segTime', 'night', v => v === 'night');
    $$('#segAmb button').forEach(b => b.addEventListener('click', () => { state.tune.amb = b.dataset.v; onTune(); }));
    SLIDERS.forEach(([inp, , key]) => $(inp).addEventListener('input', e => { state.tune[key] = +e.target.value; onTune(); }));
    $('#skReset').addEventListener('click', () => { state.tune = Object.assign({}, E.DEFAULT_TUNE); onTune(); });
    $('#skPess').addEventListener('click', () => { state.tune = Object.assign({}, state.tune, PESSIMIST); onTune(); });
    $('#skDetails').addEventListener('toggle', e => { const o = $('#skDetails .sk-open span'); if (o) o.textContent = t(e.target.open ? 'sk.close' : 'sk.open'); });

    $('#placeSel').addEventListener('change', e => {
      state.place = API.PLACES.find(p => p.id === e.target.value) || state.place;
      store.set('place', state.place.id);
      state.outlook = null;
      drawHome();
      rerunIfShown();
    });
    $('#geoBtn').addEventListener('click', () => {
      if (!navigator.geolocation) return toast(t('toast.geoNo'));
      navigator.geolocation.getCurrentPosition(pos => {
        const me = { id: 'me', name: t('geo.me'), lat: pos.coords.latitude, lon: pos.coords.longitude };
        const i = API.PLACES.findIndex(p => p.id === 'me');
        if (i >= 0) API.PLACES.splice(i, 1);
        API.PLACES.unshift(me);
        fillPlaces();
        $('#placeSel').value = 'me'; state.place = me; state.outlook = null; drawHome(); rerunIfShown();
      }, () => toast(t('toast.geoRefused')), { timeout: 8000 });
    });
    $('#runBtn').addEventListener('click', run);
    $('#mapRun').addEventListener('click', runMap);
    $$('#segMapSc button').forEach(b => b.addEventListener('click', () => {
      $$('#segMapSc button').forEach(x => x.classList.toggle('on', x === b));
      hmap.scenario = b.dataset.v; if (hmap.points) { computeMap(); renderMap(); }
    }));
    $('#soundBtn').addEventListener('click', toggleSound);
    initTorch();
    setSize(+store.get('size', 0));
    $('#txtBigger').addEventListener('click', () => setSize(+(document.documentElement.getAttribute('data-size') || 0) + 1));
    $('#txtSmaller').addEventListener('click', () => setSize(+(document.documentElement.getAttribute('data-size') || 0) - 1));
    $('#helpBtn').addEventListener('click', () => openHelp());
    ['#helpClose', '#helpOk'].forEach(id => $(id).addEventListener('click', () => $('#helpDialog').close()));
    $('#exoAll').addEventListener('click', () => { if (!state.input) return; state.actions = new Set(Object.keys(E.ACTIONS)); recompute(); });
    $('#exoReset').addEventListener('click', () => { if (!state.input) return; state.actions = new Set(); recompute(); });
    $('#toPremortem').addEventListener('click', () => { openRoom('nurse'); askNurse('__premortem__', t('nn.c1')); });
    $('#regBtn').addEventListener('click', scoreRisks);

    $$('#chips button').forEach(b => b.addEventListener('click', () => askNurse(b.dataset.q === 'premortem' ? '__premortem__' : ((NURSE.aiEnabled() || !CHIP_KB[b.dataset.q]) ? b.textContent : CHIP_KB[b.dataset.q]), b.textContent)));
    $('#chatForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#chatInp').value.trim();
      if (!v) return;
      $('#chatInp').value = '';
      askNurse(v);
    });
    $('#chatInp').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
    $('#cardForm').addEventListener('input', renderCard);
    $('#printCard').addEventListener('click', () => { renderCard(); window.print(); });

    I.set(I.lang);           // applies translations + dir, then fires w13:lang -> rerenderAll()
    addMsg(t('nn.hello'), 'ai', 'Ward 13');

    // demo deep-links: ?demo=1 runs the flow; ?lang=tn picks a language
    const qs = new URLSearchParams(location.search);
    if (qs.get('lang')) I.set(qs.get('lang'));
    if (location.hash === '#ward' || qs.has('demo') || qs.get('room')) enterWard();
    if (qs.get('room')) setTimeout(() => openRoom(qs.get('room')), 100);
    if (qs.has('demo')) setTimeout(run, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
