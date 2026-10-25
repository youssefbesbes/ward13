/*!
 * The Night Nurse — grounded answers + pre-mortem, in English, French, Arabic and Tunisian Darija.
 * Offline mode: a small knowledge base written from official / guideline sources (see docs/VERIFY.md).
 * AI mode: forwards the question + simulation context + knowledge base to worker/ai-proxy.js.
 */
(function () {
  'use strict';
  const E = window.Ward13Engine;
  const t = (k, v) => window.W13I18n.t(k, v);

  // Keywords in English, French, Arabic and Tunisian Darija (Arabic script + common Latin "Arabizi")
  const KB = {
    numbers: { src: 'SAMU (Ministère de la Santé) · Office National de la Protection Civile',
      keys: ['number', 'call', 'numéro', 'numero', 'appeler', 'appel', '190', '198', 'samu', 'رقم', 'نطلب', 'نكلم', 'نكلّم', 'كلّم', 'نومرو', 'اطلب', 'سامو', 'nomro', 'n9oul'] },
    heart: { src: 'ESC 2023 ACS Guidelines · WHO cardiovascular diseases fact sheet',
      keys: ['heart', 'chest', 'coeur', 'cœur', 'cardiaque', 'poitrine', 'infarctus', 'قلب', 'صدر', 'أزمة قلبية', 'نوبة', '9alb', 'sadr', 'crise'] },
    stroke: { src: 'AHA/ASA 2019 Acute Ischemic Stroke Guidelines · WHO',
      keys: ['stroke', 'avc', 'paralys', 'parole', 'speech', 'جلطة', 'سكتة', 'شلل', 'مخ', 'jalta'] },
    co: { src: 'Protection Civile winter safety campaigns · WHO indoor air quality guidelines',
      keys: ['gas', 'gaz', 'monoxide', 'monoxyde', 'heater', 'chauffage', 'chauffe', 'kanoun', 'headache', 'غاز', 'كانون', 'شوفاج', 'صداع', 'وجيعة راس', 'chauffage'] },
    heat: { src: 'WHO heat and health guidance · INM vigilance bulletins',
      keys: ['heat', 'hot', 'chaleur', 'canicule', 'chaud', 'حرارة', 'حر', 'سخانة', 'شهيلي', 'skhana'] },
    flood: { src: 'Protection Civile flood safety advice · INM',
      keys: ['flood', 'rain', 'inondation', 'pluie', 'crue', 'oued', 'فيضان', 'مطر', 'واد', 'وادي'] }
  };

  function matchKB(q) {
    const s = q.toLowerCase();
    let best = null, score = 0;
    Object.entries(KB).forEach(([id, k]) => {
      const hits = k.keys.filter(w => s.includes(w)).length;
      if (hits > score) { score = hits; best = id; }
    });
    return best;
  }

  const fmtMin = m => m >= 90 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)} min`;

  function premortem(ctx) {
    if (!ctx || !ctx.base) return { html: t('nn.needRun'), src: '' };
    const b = ctx.base, sc = E.SCENARIOS[b.scenario];
    const top = b.ghosts.filter(g => g.mean >= 1).slice(0, 3);
    const story = top.map(g => `<li>${t('pm.' + g.id, { m: Math.round(g.mean) })}</li>`).join('');
    const fixes = (ctx.ranked || []).filter(r => r.delta > 0.005).slice(0, 2);
    const fixHtml = fixes.map(f => `<li><strong>${t('a.' + f.id + '.name')}</strong> — ${t('a.' + f.id + '.desc')} <span class="text-mon">(${t('exo.pts', { n: Math.round(f.delta * 100) })})</span></li>`).join('');
    const after = ctx.best2 != null ? t('pm.after', { p: Math.round(ctx.best2 * 100) }) : '';
    return {
      html: `<strong>${t('pm.head', { place: ctx.placeName, time: t(ctx.night ? 'time.night' : 'time.day'), sc: t('sc.' + b.scenario) })}</strong><br>
        ${t('pm.intro', { med: Math.round(b.median), target: fmtMin(sc.target) })}
        <ul>${story}</ul>
        <strong>${t('pm.fix')}</strong><ul>${fixHtml || '<li>' + t('pm.none') + '</li>'}</ul>
        ${t('pm.today', { p: Math.round(b.pOnTime * 100) })}${after}`,
      src: t('pm.src', { n: b.n.toLocaleString(), target: t('sc.' + b.scenario + '.target') })
    };
  }


  /* ---------- offline reasoning over the user's own simulation ---------- */
  const INTENT = {
    car: ['drive', 'car', 'ourselves', 'voiture', 'conduis', 'conduit', 'nous-mêmes', 'سيارة', 'بالسيارة', 'كرهبة', 'بالكرهبة', 'نهزّوه', 'نهزوه', 'نقلناه', 'بأنفسنا'],
    ambulance: ['ambulance', 'samu', '190', 'إسعاف', 'لومبيلونس', 'سامو'],
    day: ['daytime', ' day', 'journée', ' jour', 'نهار', 'النهار', 'نهاراً'],
    night: ['night', 'nuit', 'ليل', 'الليل'],
    stroke: ['stroke', 'avc', 'جلطة', 'سكتة'],
    stemi: ['heart attack', 'infarctus', 'نوبة قلبية', 'أزمة قلبية'],
    trauma: ['crash', 'accident', 'حادث', 'كسيدة'],
    signs: ['know the signs', 'signes', 'العلامات'],
    rightdoor: ['right door', 'bonne porte', 'right hospital', 'المستشفى المناسب', 'السبيطار الصحيح']
  };
  const WHATIF = ['what if', 'and if', 'if we', 'et si', 'si on', 'si nous', 'ماذا لو', 'لو ', 'وكان', 'كان ن'];
  const WHY = ['why', 'pourquoi', 'لماذا', 'علاش', 'لاش'];
  const FIRST = ['first', 'what should', 'what can we do', "d'abord", 'que faire', 'quoi faire', 'أول', 'ماذا نفعل', 'شنوة نعمل', 'شنوّة نعمل', 'آش نعمل'];
  const has = (s, list) => list.some(w => s.includes(w));

  function reason(question, ctx) {
    const s = ' ' + question.toLowerCase() + ' ';
    // number questions need a simulated night first: say so instead of guessing
    if (!ctx || !ctx.input || !ctx.base) return (has(s, WHATIF) || has(s, WHY)) ? { html: t('nn.needRun'), src: 'Ward 13' } : null;
    const isWhatIf = has(s, WHATIF);
    if (isWhatIf) {
      const inp = Object.assign({}, ctx.input, { tune: ctx.tune, n: 6000 });
      const changes = [];
      const acts = new Set(ctx.actions || []);
      if (has(s, INTENT.car) && inp.mode !== 'car') { inp.mode = 'car'; changes.push('car'); }
      else if (has(s, INTENT.ambulance) && inp.mode !== 'ambulance') { inp.mode = 'ambulance'; changes.push('ambulance'); }
      if (has(s, INTENT.day) && inp.night) { inp.night = false; changes.push('day'); }
      else if (has(s, INTENT.night) && !inp.night) { inp.night = true; changes.push('night'); }
      ['stroke', 'stemi', 'trauma'].forEach(k => { if (has(s, INTENT[k]) && inp.scenario !== k && !changes.some(c => ['stroke', 'stemi', 'trauma'].includes(c))) { inp.scenario = k; changes.push(k); } });
      ['signs', 'rightdoor'].forEach(k => { if (has(s, INTENT[k]) && !acts.has(k)) { acts.add(k); changes.push(k); } });
      if (!changes.length) return null;
      const before = E.simulate(Object.assign({}, ctx.input, { tune: ctx.tune, n: 6000, actions: [...(ctx.actions || [])] }));
      const after = E.simulate(Object.assign({}, inp, { actions: [...acts] }));
      return {
        html: t('nn.whatif', {
          change: changes.map(c => t('chg.' + c)).join(t('chg.join')),
          p0: Math.round(before.pOnTime * 100), p1: Math.round(after.pOnTime * 100), m0: fmtMin(before.median), m1: fmtMin(after.median)
        }) + (changes.includes('car') ? t('nn.whatifCar') : ''),
        src: 'Ward 13 simulation · same random nights (seed 13)'
      };
    }
    const best = (ctx.ranked || [])[0];
    if (has(s, WHY)) {
      const g = ctx.base.ghosts[0];
      return { html: t('nn.why', { ghost: t('g.' + g.id + '.plain') + ' (' + t('g.' + g.id + '.name') + ')', m: Math.round(g.mean), s: Math.round(Math.max(0, g.share) * 100),
        a: best ? t('a.' + best.id + '.name') : '—', n: best ? Math.round(best.delta * 100) : 0 }), src: 'Ward 13 simulation' };
    }
    if (has(s, FIRST) && best) {
      return { html: t('nn.first', { a: t('a.' + best.id + '.name'), n: Math.round(best.delta * 100), desc: t('a.' + best.id + '.desc') }), src: 'Ward 13 simulation · ranked on common random numbers' };
    }
    return null;
  }

  const LANG_NAME = { en: 'English', fr: 'French', ar: 'Modern Standard Arabic', tn: 'Tunisian Darija (Arabic script)' };

  function aiPayload(question, ctx) {
    return {
      question,
      language: LANG_NAME[window.W13I18n.lang] || 'English',
      context: ctx && ctx.base ? {
        place: ctx.placeName, night: ctx.night, mode: ctx.mode, scenario: ctx.base.scenario,
        targetMinutes: ctx.base.target, chanceInTimePercent: Math.round(ctx.base.pOnTime * 100), typicalMinutes: Math.round(ctx.base.median), badNightMinutes: Math.round(ctx.base.p90),
        delays: ctx.base.ghosts.map(g => ({ ghost: window.W13I18n.DICT.en['g.' + g.id + '.name'], what: window.W13I18n.DICT.en['g.' + g.id + '.plain'], minutes: Math.round(g.mean) })),
        actionsRanked: (ctx.ranked || []).map(r => ({ action: window.W13I18n.DICT.en['a.' + r.id + '.name'], gainPoints: Math.round(r.delta * 100) })),
        hospitalAbleToTreat: ctx.door
      } : null,
      knowledge: Object.fromEntries(Object.keys(KB).map(k => [k, { text: window.W13I18n.DICT.en['kb.' + k].replace(/<[^>]+>/g, ' '), source: KB[k].src }]))
    };
  }

  async function ask(question, ctx) {
    const isPremortem = question === '__premortem__';
    // 1. Questions about numbers ("what if we drive?", "why so slow?") are answered by re-running the model: exact, never invented.
    if (!isPremortem) { const r = reason(question, ctx); if (r) return r; }
    // 2. Everything else goes to the language model when one is connected, grounded on the simulation + knowledge base.
    if (window.Ward13AI && window.Ward13AI.mode()) {
      try {
        const out = await window.Ward13AI.complete(aiPayload(isPremortem ? 'What could go wrong on my simulated night? Tell it as a short story, then the 2 best actions.' : question, ctx));
        return { html: escapeToHtml(out.answer), src: out.sources, ai: true, model: out.model };
      } catch (e) { /* network or key problem: fall back to the offline answer below */ }
    }
    // 3. Offline: deterministic answers from the sourced knowledge base.
    if (isPremortem) return premortem(ctx);
    const id = matchKB(question);
    if (id) return { html: t('kb.' + id), src: KB[id].src };
    if (/pre-?mortem|wrong|mal tourn|what if|scénario|scenario|فشل|خربت|يسوء/i.test(question)) return premortem(ctx);
    return { html: t('nn.fallback'), src: 'Ward 13' };
  }

  function escapeToHtml(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  }

  window.Ward13Nurse = { ask, premortem, reason, KB, aiEnabled: () => !!(window.Ward13AI && window.Ward13AI.mode()) };
})();
