/**
 * Ward 13 — Night Nurse AI proxy (Cloudflare Worker).
 *
 * Why a proxy: the API key must never ship in the frontend. This worker holds it as a secret,
 * adds strict guardrails, and only forwards the question + the simulation summary + the
 * Ward 13 knowledge base. The model is told to answer ONLY from that material.
 *
 * Deploy:
 *   npm i -g wrangler
 *   wrangler init ward13-nurse  (choose "Hello World" worker, then replace src/index.js with this file)
 *   wrangler secret put ANTHROPIC_API_KEY      (or: wrangler secret put GEMINI_API_KEY — free key at aistudio.google.com)
 *   wrangler deploy
 * Then put the worker URL in js/config.js -> aiEndpoint.
 *
 * Optional env vars: MODEL (default below), ALLOWED_ORIGIN (default "*").
 */
const SYSTEM = `You are "the Night Nurse" of Ward 13, a preparedness app for medical emergencies in Tunisia, themed as a haunted hospital.
Rules — follow all of them:
1. You help people PREPARE. You never diagnose and never replace emergency services. If the user describes an emergency happening now, your first line is: "Call SAMU 190 now."
2. Use ONLY the facts in KNOWLEDGE and the numbers in SIMULATION. If something is not covered, say you can't answer it here and suggest asking a doctor or calling 190.
3. Never recommend a specific medicine or dose. You may say the SAMU doctor may give instructions.
4. Keep it under 150 words. Plain language for an older reader: short sentences, no jargon. Answer in LANGUAGE. For Tunisian Darija, write in Arabic script the way Tunisians speak.
5. When asked what could go wrong: imagine the simulated night already went wrong; tell it in 3–4 short steps using the delays with the most minutes, quoting their minutes; then give the top 2 actions with their gain in points.
6. You may use the ghost names for tone, but never make light of the medical facts.
7. End with one line "Sources:" listing only sources from KNOWLEDGE or "Ward 13 simulation".`;

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    // GET = health check: tells the app whether a key is configured (never reveals the key)
    if (request.method === 'GET') return json({ ok: !!(env.ANTHROPIC_API_KEY || env.GEMINI_API_KEY), provider: env.GEMINI_API_KEY ? 'gemini' : env.ANTHROPIC_API_KEY ? 'claude' : null }, 200, cors);
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400, cors); }
    const question = String(body.question || '').slice(0, 800);
    if (!question) return json({ error: 'empty question' }, 400, cors);

    const user = `LANGUAGE: ${String(body.language || 'the language of the question').slice(0, 60)}\n\nKNOWLEDGE:\n${JSON.stringify(body.knowledge || {}).slice(0, 8000)}\n\nSIMULATION:\n${JSON.stringify(body.context || 'none — the user has not run the Triage Room yet').slice(0, 4000)}\n\nQUESTION:\n${question}`;

    let text = '', model = '';
    const errors = [];
    // Gemini first (the key you add yourself), then Claude. Some hosts (Netlify AI Gateway) inject
    // ANTHROPIC_API_KEY + ANTHROPIC_BASE_URL automatically: those keys only work through that base URL.
    if (env.GEMINI_API_KEY) {
      const bases = ['https://generativelanguage.googleapis.com'];
      if (env.GOOGLE_GEMINI_BASE_URL) bases.push(env.GOOGLE_GEMINI_BASE_URL.replace(/\/$/, ''));
      const models = env.MODEL && env.MODEL.startsWith('gemini') ? [env.MODEL] : ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
      outer: for (const base of bases) {
        for (const m of models) {
          const res = await fetch(`${base}/v1beta/models/${m}:generateContent`, {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 1200, thinkingConfig: { thinkingBudget: 0 } } })
          });
          if (!res.ok) { errors.push(`gemini ${m}: ${res.status} ${(await res.text()).slice(0, 200)}`); if (res.status === 404 || res.status === 400) continue; continue outer; }
          const out = await res.json();
          text = ((((out.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').trim();
          if (text) { model = m; break outer; }
          errors.push(`gemini ${m}: empty answer`);
        }
      }
    }
    if (!text && env.ANTHROPIC_API_KEY) {
      const m = env.MODEL && env.MODEL.startsWith('claude') ? env.MODEL : 'claude-haiku-4-5';
      const base = (env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
      const res = await fetch(`${base}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: m, max_tokens: 600, temperature: 0.3, system: SYSTEM, messages: [{ role: 'user', content: user }] })
      });
      if (res.ok) {
        const out = await res.json();
        text = (out.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
        if (text) model = m;
      } else errors.push(`claude: ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    if (!env.GEMINI_API_KEY && !env.ANTHROPIC_API_KEY) return json({ error: 'no API key configured' }, 500, cors);
    if (!text) return json({ error: 'upstream', detail: errors.join(' | ') }, 502, cors);
    const m = text.match(/\n\s*Sources?:\s*(.+)$/i);
    return json({ answer: m ? text.slice(0, m.index).trim() : text, sources: m ? m[1].trim() : 'Ward 13 knowledge base', model }, 200, cors);
  }
};

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, headers) });
}
