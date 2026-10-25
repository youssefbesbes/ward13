/*
 * Ward 13: the Night Nurse's language model.
 *
 * Two ways to switch it on (the app works fully without it):
 *  1. Production: deploy worker/ai-proxy.js and put its URL in js/config.js -> aiEndpoint.
 *     The API key lives only in the worker's secret store.
 *  2. Demo laptop: Ask the nurse -> "Connect AI" -> paste your own Gemini (free) or Claude key.
 *     The key is stored only in this browser's local storage, never in the code, and can be
 *     forgotten with one click.
 *
 * Guardrails (same text as the worker): answer ONLY from the simulation numbers and the
 * sourced knowledge base, never diagnose, never give doses, emergencies -> "Call SAMU 190 now".
 */
(function () {
  'use strict';
  const SYSTEM = `You are "the Night Nurse" of Ward 13, a preparedness app for medical emergencies in Tunisia, themed as a haunted hospital.
Rules — follow all of them:
1. You help people PREPARE. You never diagnose and never replace emergency services. If the user describes an emergency happening now, your first line is: "Call SAMU 190 now."
2. Use ONLY the facts in KNOWLEDGE and the numbers in SIMULATION. If something is not covered, say you can't answer it here and suggest asking a doctor or calling 190.
3. Never recommend a specific medicine or dose. You may say the SAMU doctor may give instructions.
4. Keep it under 150 words. Plain language for an older reader: short sentences, no jargon. Answer in LANGUAGE. For Tunisian Darija, write in Arabic script the way Tunisians speak.
5. When asked what could go wrong: imagine the simulated night already went wrong; tell it in 3–4 short steps using the delays with the most minutes, quoting their minutes; then give the top 2 actions with their gain in points.
6. You may use the ghost names for tone, but never make light of the medical facts.
7. End with one line "Sources:" listing only sources from KNOWLEDGE or "Ward 13 simulation".`;

  const KEY = 'w13:ai';
  function settings() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(s) { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }
  // On Netlify the proxy lives on the same site (netlify/functions/nurse.mjs -> /api/nurse).
  function endpoint() {
    const c = window.W13_CONFIG && window.W13_CONFIG.aiEndpoint;
    if (c) return c;
    return /\.netlify\.app$/.test(location.hostname) ? '/api/nurse' : '';
  }
  // The proxy only counts as "on" after a health check confirms a key is configured on the server.
  let proxyOk = false, proxyName = '';
  function mode() { if (proxyOk) return 'proxy'; const s = settings(); return s && s.key ? s.provider : ''; }
  function proxyProvider() { return proxyName; }
  async function probe() {
    const e = endpoint(); if (!e) return;
    try {
      const r = await withTimeout(fetch(e, { method: 'GET' }), 6000);
      const j = r.ok ? await r.json() : null;
      proxyOk = !!(j && j.ok); proxyName = (j && j.provider) || '';
    } catch (err) { proxyOk = false; }
    document.dispatchEvent(new CustomEvent('w13:ai'));
  }

  function userText(p) {
    return `LANGUAGE: ${p.language}\n\nKNOWLEDGE:\n${JSON.stringify(p.knowledge).slice(0, 8000)}\n\nSIMULATION:\n${JSON.stringify(p.context || 'none yet — the user has not checked the chances').slice(0, 3000)}\n\nQUESTION:\n${p.question}`;
  }
  function splitSources(text) {
    const m = text.match(/\n\s*Sources?\s*:\s*(.+)$/i);
    return { answer: (m ? text.slice(0, m.index) : text).trim(), sources: m ? m[1].trim() : 'Ward 13 knowledge base' };
  }
  async function withTimeout(promise, ms) {
    let id; const to = new Promise((_, rej) => { id = setTimeout(() => rej(new Error('timeout')), ms); });
    try { return await Promise.race([promise, to]); } finally { clearTimeout(id); }
  }

  async function gemini(key, p) {
    const models = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
    let last;
    for (const m of models) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: userText(p) }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 1200, thinkingConfig: { thinkingBudget: 0 } } })
      });
      if (res.status === 404 || res.status === 400) { last = new Error('model ' + m + ' not found'); continue; }
      if (!res.ok) throw new Error('Gemini HTTP ' + res.status);
      const j = await res.json();
      const text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(x => x.text || '').join('').trim();
      if (!text) throw new Error('empty answer');
      return Object.assign(splitSources(text), { model: m });
    }
    throw last || new Error('no Gemini model available');
  }
  async function claude(key, p) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-haiku-4-5', max_tokens: 600, temperature: 0.3, system: SYSTEM, messages: [{ role: 'user', content: userText(p) }] })
    });
    if (!res.ok) throw new Error('Claude HTTP ' + res.status);
    const j = await res.json();
    return Object.assign(splitSources((j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n')), { model: 'claude-haiku-4-5' });
  }
  async function proxy(p) {
    const res = await fetch(endpoint(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
    if (!res.ok) { let d = ''; try { d = (await res.json()).detail || ''; } catch (e) { /* ignore */ } console.warn('[Ward13 AI] proxy error', res.status, d); throw new Error('proxy HTTP ' + res.status); }
    const j = await res.json();
    if (!j.answer) throw new Error('empty answer');
    return { answer: j.answer, sources: j.sources || 'Ward 13 knowledge base', model: j.model || 'proxy' };
  }

  /** p = { question, language, context, knowledge } -> { answer, sources, model } (throws on failure) */
  async function complete(p) {
    const m = mode();
    if (!m) throw new Error('AI off');
    const s = settings();
    const direct = () => s && s.key ? (s.provider === 'claude' ? claude(s.key, p) : gemini(s.key, p)) : Promise.reject(new Error('no key'));
    if (m === 'proxy') {
      try { return await withTimeout(proxy(p), 20000); }
      catch (e) { return withTimeout(direct(), 20000); } // proxy down: use this device's key if there is one
    }
    return withTimeout(direct(), 20000);
  }

  window.Ward13AI = { complete, mode, settings, save, SYSTEM, proxyProvider, probe };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', probe); else probe();
})();
