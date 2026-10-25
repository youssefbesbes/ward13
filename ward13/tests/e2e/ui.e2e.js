// End-to-end checks in a real browser (Chromium via Playwright).
// Run:  npm i -D playwright axe-core  &&  python3 -m http.server 8814  &&  node tests/e2e/ui.e2e.js
// External APIs are blocked on purpose, so the run also proves the offline fallbacks work.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8814/index.html';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const LANGS = ['en', 'fr', 'ar', 'tn'];
const ROOMS = ['triage', 'register', 'nurse', 'card', 'map', 'sources'];
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failures++; };

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, opts));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(/overpass|osrm|open-meteo|tile\.openstreetmap|nominatim/, r => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('w13:helpSeen', 'true'); } catch (e) {} });
  return p;
}
async function axe(p) {
  await p.addScriptTag({ content: AXE });
  return p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id} (${v.nodes.length})`));
}
async function readability(p) {
  return p.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.05; };
    let small = 0, tiny = 0; const what = [];
    document.querySelectorAll('body *').forEach(el => {
      if (!vis(el) || el.closest('.leaflet-container, svg, canvas, .lscroll')) return;
      if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1) && parseFloat(getComputedStyle(el).fontSize) < 14) { small++; what.push(el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 25) + '"'); }
    });
    document.querySelectorAll('button, a[href], select, input, summary').forEach(el => {
      if (!vis(el) || el.closest('.leaflet-container')) return;
      // a checkbox counts as its whole label, which is what people actually tap
      const lab = el.matches('input[type=checkbox], input[type=radio]') && el.closest('label');
      const r = (lab || el).getBoundingClientRect(); if (r.height < 44 || (!lab && r.width < 44)) { tiny++; what.push((el.id || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    });
    return { small, tiny, what: what.slice(0, 6), hscroll: document.documentElement.scrollWidth > innerWidth + 1 };
  });
}

(async () => {
  const browser = await chromium.launch();

  console.log('Landing');
  let p = await newPage(browser);
  await p.goto(BASE + '?lang=en');
  check((await axe(p)).length === 0, 'no WCAG 2.2 AA violations on the landing page');
  let r = await readability(p);
  check(r.small === 0 && r.tiny === 0, `no text under 14px (${r.small}) and no target under 44px (${r.tiny})`);
  await p.click('[data-enter-ward] >> nth=0');
  check(await p.evaluate(() => document.body.classList.contains('in-ward')), '"Start" opens the app directly (no sign-up)');

  console.log('Main flow, 4 languages');
  for (const l of LANGS) {
    p = await newPage(browser);
    await p.goto(`${BASE}?lang=${l}&demo=1`);
    await p.waitForSelector('#resultsRow:not([hidden])', { timeout: 30000 });
    const kP = await p.textContent('#kP');
    check(/^\d+%$/.test(kP.trim()), `${l}: the answer is shown (${kP.trim()})`);
    const raw = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => !e.children.length && /^[a-z]+\.[a-zA-Z0-9.]+$/.test(e.textContent.trim()) && !/\.(com|org|tn|net)$/.test(e.textContent.trim())).length);
    check(raw === 0, `${l}: no untranslated keys on screen`);
    for (const room of ROOMS) { await p.click(`[data-room=${room}]`); await p.waitForTimeout(room === 'map' ? 1200 : 300); }
    check(p.errors.length === 0, `${l}: no JavaScript errors (${p.errors.join(' | ')})`);
  }

  console.log('Accessibility in every room');
  p = await newPage(browser);
  await p.goto(BASE + '?lang=en&demo=1');
  await p.waitForSelector('#resultsRow:not([hidden])');
  for (const room of ROOMS) {
    await p.click(`[data-room=${room}]`); await p.waitForTimeout(room === 'map' ? 1500 : 400);
    const v = await axe(p); r = await readability(p);
    check(v.length === 0 && r.small === 0 && r.tiny === 0, `${room}: axe ${JSON.stringify(v)}, small text ${r.small}, small targets ${r.tiny} ${r.what.join(' | ')}`);
  }

  console.log('Large text on a phone');
  p = await newPage(browser, { viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => localStorage.setItem('w13:size', '3'));
  await p.goto(BASE + '?lang=ar&demo=1');
  await p.waitForSelector('#resultsRow:not([hidden])');
  r = await readability(p);
  check(!r.hscroll, 'no horizontal scrolling at the largest text size (Arabic, 390px)');
  const clipped = await p.evaluate(() => [...document.querySelectorAll('.db-top button, .db-top select')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1); }).length);
  check(clipped === 0, 'header buttons are all on screen');

  console.log('Validation is honest');
  const E = require(path.join(__dirname, '..', '..', 'js', 'engine.js'));
  const v = E.validate();
  check(v.some(x => x.kind === 'heldout'), 'at least one held-out check exists');
  check(v.every(x => x.ok), 'all validation checks pass: ' + v.map(x => `${x.id} ${Math.round(x.model)}/${x.observed}`).join(', '));

  console.log('AI nurse (mocked Gemini) and offline fallback');
  p = await newPage(browser);
  let sentPrompt = '';
  await p.route(/generativelanguage\.googleapis\.com/, async route => {
    sentPrompt = route.request().postData() || '';
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Call 190 first. The longest delay tonight is waiting before calling.\nSources: Ward 13 simulation' }] } }] }) });
  });
  await p.addInitScript(() => localStorage.setItem('w13:ai', JSON.stringify({ provider: 'gemini', key: 'test-key' })));
  await p.goto(BASE + '?lang=en&demo=1');
  await p.waitForSelector('#resultsRow:not([hidden])');
  await p.click('[data-room=nurse]');
  check((await p.textContent('#aiMode')).includes('Gemini'), 'AI status shows it is on');
  await p.fill('#chatInp', 'Should grandfather take an aspirin?');
  await p.click('#chatForm button[type=submit]');
  await p.waitForTimeout(1500);
  const last = await p.evaluate(() => [...document.querySelectorAll('#chatBody .msg-ai')].pop().innerText);
  check(/Call 190 first/.test(last) && /AI answer/.test(last), 'the AI answer is shown and labelled as AI');
  check(/SIMULATION/.test(sentPrompt) && /chanceInTimePercent/.test(sentPrompt) && /KNOWLEDGE/.test(sentPrompt), 'the AI receives the simulation numbers and the sourced notes');
  await p.unroute(/generativelanguage\.googleapis\.com/);
  await p.route(/generativelanguage\.googleapis\.com/, route => route.abort());
  await p.fill('#chatInp', 'signs of a stroke');
  await p.click('#chatForm button[type=submit]');
  await p.waitForTimeout(1500);
  const off = await p.evaluate(() => [...document.querySelectorAll('#chatBody .msg-ai')].pop().innerText);
  check(off.length > 40 && !/AI answer/.test(off), 'when the AI is unreachable, the nurse still answers from the sourced notes');

  console.log('Privacy');
  p.on('dialog', d => d.accept());
  await p.click('#wipeData');
  await p.waitForTimeout(300);
  const left = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('w13:') && k !== 'w13:lang'));
  check(left.length === 0, '"Delete my data" removes everything (' + left.join(',') + ')');

  console.log('SOS (demo mode never dials)');
  p = await newPage(browser, { geolocation: { latitude: 35.858, longitude: 9.205 }, permissions: ['geolocation'] });
  await p.goto(BASE + '?lang=tn&demo=1');
  await p.click('#sosFab');
  await p.waitForTimeout(1500);
  check(await p.evaluate(() => document.getElementById('sosDialog').open), 'SOS opens');
  check(p.errors.length === 0, 'SOS: no JavaScript errors');

  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})();
