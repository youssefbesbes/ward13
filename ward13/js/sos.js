/*!
 * Ward 13 — SOS shortcut.
 * One tap (or press S three times, or the home-screen shortcut ?sos=1):
 *   1. gets your exact GPS position (+ street address from OpenStreetMap when online),
 *   2. lets you call SAMU 190 and send / share your position in one tap,
 *   3. then asks "what is happening?" and shows what to tell the operator and what to do now.
 * Honest limit: there is no public SAMU API in Tunisia, so Ward 13 cannot push data into SAMU's
 * dispatch system. It dials 190 and puts the exact position in the caller's and the family's hands.
 */
(function () {
  'use strict';
  const I = window.W13I18n, E = window.Ward13Engine, API = window.Ward13Api;
  const t = (k, v) => I.t(k, v);
  const $ = s => document.querySelector(s);
  const esc = s => { const d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; };
  const STATES = ['stemi', 'stroke', 'trauma', 'breath', 'unconscious', 'other'];
  const STATE_FR = { stemi: 'Douleur thoracique / infarctus', stroke: 'AVC (visage, bras, parole)', trauma: 'Accident / blessé', breath: 'Difficulté à respirer', unconscious: 'Personne inconsciente', other: 'Urgence médicale' };
  const STATE_AR = { stemi: 'ألم في الصدر / نوبة قلبية', stroke: 'جلطة دماغية', trauma: 'حادث / مصاب', breath: 'ضيق تنفس', unconscious: 'شخص فاقد للوعي', other: 'حالة طبية مستعجلة' };

  const sos = { pos: null, addr: '', nearest: null, state: null, onset: null, demo: false };

  function card() {
    try { return JSON.parse(localStorage.getItem('w13:card') || 'null') || {}; } catch (e) { return {}; }
  }
  function contactPhone(c) {
    const m = String(c.contact || '').match(/\+?\d[\d\s.-]{6,}\d/);
    return m ? m[0].replace(/[\s.-]/g, '') : '';
  }
  const hhmm = d => d ? d.toTimeString().slice(0, 5) : '--:--';
  const mapsLink = p => `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;

  function message() {
    const c = card();
    const lines = ['SOS — URGENCE / طوارئ'];
    if (sos.state) lines.push(`${STATE_FR[sos.state]} / ${STATE_AR[sos.state]}`);
    if (sos.pos && typeof sos.pos === 'object') lines.push(`Position / الموقع: ${mapsLink(sos.pos)} (±${Math.round(sos.pos.acc)} m)`);
    if (sos.addr) lines.push(sos.addr);
    if (c.addr) lines.push(`Repère / علامة: ${c.addr}`);
    if (sos.onset) lines.push(`Début / البداية: ${hhmm(sos.onset)}`);
    const who = [c.name, c.age ? `${c.age} ans` : '', c.blood].filter(Boolean).join(', ');
    if (who) lines.push(who);
    if (c.cond) lines.push(`Maladies / الأمراض: ${c.cond}`);
    if (c.meds) lines.push(`Traitement / الأدوية: ${c.meds}`);
    if (c.allergy) lines.push(`Allergies / الحساسية: ${c.allergy}`);
    lines.push('— Ward 13');
    return lines.join('\n');
  }

  function render() {
    const c = card(), phone = contactPhone(c);
    // position block
    let pos;
    if (sos.pos === 'pending') pos = `<div class="sos-pos pending"><i class="fa-solid fa-satellite-dish fa-beat"></i> ${t('sos.locating')}</div>`;
    else if (sos.pos) {
      pos = `<div class="sos-pos ok"><div><i class="fa-solid fa-location-dot"></i> <strong>${t('sos.located', { acc: Math.round(sos.pos.acc) })}</strong></div>
        <div class="sos-coords" dir="ltr">${sos.pos.lat.toFixed(5)}, ${sos.pos.lon.toFixed(5)}</div>
        ${sos.addr ? `<div class="sos-addr">${t('sos.addr', { addr: esc(sos.addr) })}</div>` : ''}
        ${sos.nearest ? `<div class="sos-near"><i class="fa-solid fa-hospital"></i> ${t('sos.nearest', { name: esc(sos.nearest.name), min: Math.round(sos.nearest.min) })}</div>` : ''}</div>`;
    } else pos = `<div class="sos-pos err"><i class="fa-solid fa-triangle-exclamation"></i> ${t('sos.noGeo')}</div>`;

    const smsHref = `sms:${phone}${/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(message())}`;
    const waHref = `https://wa.me/?text=${encodeURIComponent(message())}`;
    const st = sos.state;
    const stateBlock = st ? `
      <div class="sos-guide">
        <h3 class="sos-h"><i class="fa-solid fa-headset"></i> ${t('sos.say')}</h3>
        <p class="sos-script">${t('sos.script', { state: t('sos.w.' + st), where: esc(sos.addr || (sos.pos && sos.pos.lat ? `${sos.pos.lat.toFixed(5)}, ${sos.pos.lon.toFixed(5)}` : (c.addr || '…'))), age: esc(c.age || '…'), time: hhmm(sos.onset) })}</p>
        <p class="sos-onset"><i class="fa-regular fa-clock"></i> ${t('sos.onset', { time: hhmm(sos.onset) })}</p>
        <div class="row g-2">
          <div class="col-md-7"><h4 class="sos-h5 text-mon"><i class="fa-solid fa-check"></i> ${t('sos.do')}</h4><ul>${t('sos.do.' + st, { time: hhmm(sos.onset) })}</ul></div>
          <div class="col-md-5"><h4 class="sos-h5 text-alarm"><i class="fa-solid fa-xmark"></i> ${t('sos.dont')}</h4><ul>${t('sos.dont.' + st)}</ul></div>
        </div>
        <button class="boc btn w-100 mt-2" data-sos="resend"><i class="fa-solid fa-paper-plane me-1"></i>${t('sos.resend')}</button>
      </div>` : '';

    $('#sosBody').innerHTML = `
      ${sos.demo ? `<div class="sos-demo"><i class="fa-solid fa-flask"></i> ${t('sos.demo')}</div>` : ''}
      ${pos}
      <a class="sos-call" href="tel:190" data-sos="call"><i class="fa-solid fa-phone-volume"></i><span>${t('sos.call')}</span><b dir="ltr">190</b></a>
      <div class="sos-row">
        <a class="sos-btn" href="${smsHref}" data-sos="sms"><i class="fa-solid fa-comment-sms"></i>${phone ? t('sos.smsTo', { who: esc(phone) }) : t('sos.sms')}</a>
        <button class="sos-btn" data-sos="share"><i class="fa-solid fa-share-nodes"></i>${t('sos.share')}</button>
        <button class="sos-btn" data-sos="copy"><i class="fa-regular fa-copy"></i>${t('sos.copy')}</button>
      </div>
      <h3 class="sos-q">${t('sos.step2')}</h3>
      <div class="sos-states">${STATES.map(s => `<button class="sos-state ${s === st ? 'on' : ''}" data-state="${s}"><i class="fa-solid ${ICON[s]}"></i><span>${t('sos.st.' + s)}</span></button>`).join('')}</div>
      ${stateBlock}
      <p class="sos-honest"><i class="fa-solid fa-circle-info"></i> ${t('sos.honest')}</p>
      <p class="sos-honest"><i class="fa-solid fa-keyboard"></i> ${t('sos.shortcut')}</p>`;
    wire(smsHref, waHref);
  }
  const ICON = { stemi: 'fa-heart-pulse', stroke: 'fa-brain', trauma: 'fa-car-crash', breath: 'fa-lungs', unconscious: 'fa-bed-pulse', other: 'fa-kit-medical' };

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'ward-toast'; el.setAttribute('role', 'status'); el.textContent = msg;
    document.body.appendChild(el); setTimeout(() => el.remove(), 4200);
  }

  function wire(smsHref, waHref) {
    const body = $('#sosBody');
    body.querySelectorAll('[data-state]').forEach(b => b.addEventListener('click', () => {
      sos.state = b.dataset.state;
      if (!sos.onset) sos.onset = new Date();
      render();
      const g = $('#sosBody .sos-guide'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    const guard = e => { if (sos.demo) { e.preventDefault(); toast(t('sos.demo')); return true; } return false; };
    const call = body.querySelector('[data-sos=call]'); if (call) call.addEventListener('click', guard);
    const sms = body.querySelector('[data-sos=sms]'); if (sms) sms.addEventListener('click', guard);
    const share = body.querySelector('[data-sos=share]');
    if (share) share.addEventListener('click', async e => {
      if (guard(e)) return;
      const text = message();
      if (navigator.share) { try { await navigator.share({ title: 'SOS', text }); return; } catch (err) { /* cancelled */ return; } }
      window.open(waHref, '_blank', 'noopener');
    });
    const copy = body.querySelector('[data-sos=copy]');
    if (copy) copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(message()); toast(t('sos.copied')); } catch (e) { toast(message()); }
    });
    const resend = body.querySelector('[data-sos=resend]');
    if (resend) resend.addEventListener('click', e => {
      if (guard(e)) return;
      if (navigator.share) navigator.share({ title: 'SOS', text: message() }).catch(() => {});
      else location.href = smsHref;
    });
  }

  async function locate() {
    sos.pos = 'pending'; render();
    if (!navigator.geolocation) { sos.pos = null; render(); return; }
    navigator.geolocation.getCurrentPosition(async p => {
      sos.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 0 };
      // nearest hospital that can treat (offline list, instant)
      const near = API.FALLBACK_HOSPITALS.filter(h => h.tier >= 2).map(h => Object.assign({}, h, { min: E.estimateDriveMin(sos.pos, h) })).sort((a, b) => a.min - b.min)[0];
      sos.nearest = near || null;
      render();
      // street address from OpenStreetMap (best effort)
      try {
        const lang = I.lang === 'fr' ? 'fr' : (I.lang === 'en' ? 'en' : 'ar');
        const res = await Promise.race([
          fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${sos.pos.lat}&lon=${sos.pos.lon}&accept-language=${lang}`),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000))
        ]);
        const j = await res.json();
        if (j && j.display_name) { sos.addr = j.display_name.split(',').slice(0, 4).join(','); render(); }
      } catch (e) { /* offline: coordinates are enough */ }
    }, () => { sos.pos = null; render(); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  function open() {
    const d = $('#sosDialog');
    sos.demo = new URLSearchParams(location.search).has('demo') || !!(window.W13_CONFIG && window.W13_CONFIG.sosDemo);
    sos.state = null; sos.onset = null; sos.addr = '';
    if (!d.open) d.showModal();
    locate();
  }

  function init() {
    const fab = $('#sosFab'), d = $('#sosDialog');
    if (!fab || !d) return;
    fab.addEventListener('click', open);
    $('#sosClose').addEventListener('click', () => d.close());
    // shortcut: press "s" three times within 1.2 s (when not typing)
    let presses = [];
    document.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key && e.key.toLowerCase() === 's') {
        const now = Date.now();
        presses = presses.filter(x => now - x < 1200); presses.push(now);
        if (presses.length >= 3) { presses = []; open(); }
      }
    });
    document.addEventListener('w13:lang', () => { if (d.open) render(); });
    if (new URLSearchParams(location.search).has('sos')) setTimeout(open, 200);
  }

  window.Ward13SOS = { open, message };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
