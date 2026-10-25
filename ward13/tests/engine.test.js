// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

const route = { nearestMin: 8, nearestTier: 2, capableMin: 95, transferMin: 92, baseMin: 8 };
const base = { scenario: 'stemi', mode: 'ambulance', night: true, route, rain: [0], actions: [], n: 20000, seed: 7 };

test('lognormal median and p90 match their parameters', () => {
  const rng = E.mulberry32(1);
  const xs = Array.from({ length: 40000 }, () => E.lognormal(rng, 30, 90)).sort((a, b) => a - b);
  const med = xs[20000], p90 = xs[36000];
  assert.ok(Math.abs(med - 30) / 30 < 0.04, `median ${med}`);
  assert.ok(Math.abs(p90 - 90) / 90 < 0.06, `p90 ${p90}`);
});

test('same seed gives identical results (reproducible demo)', () => {
  const a = E.simulate(base), b = E.simulate(base);
  assert.equal(a.pOnTime, b.pOnTime);
  assert.equal(a.median, b.median);
});

test('ghost variance shares sum to 1', () => {
  const r = E.simulate(base);
  const s = r.ghosts.reduce((t, g) => t + g.share, 0);
  assert.ok(Math.abs(s - 1) < 1e-9, `sum ${s}`);
});

test('every exorcism alone never makes things worse', () => {
  const b = E.simulate(base).pOnTime;
  for (const k of Object.keys(E.ACTIONS)) {
    const r = E.simulate({ ...base, actions: [k] }).pOnTime;
    assert.ok(r >= b - 0.01, `${k}: ${r} < ${b}`);
  }
});

test('all exorcisms together beat the baseline substantially', () => {
  const b = E.simulate(base).pOnTime;
  const all = E.simulate({ ...base, actions: Object.keys(E.ACTIONS) }).pOnTime;
  assert.ok(all - b > 0.2, `baseline ${b}, all ${all}`);
});

test('knowing the right door removes the wrong-door delay entirely', () => {
  const r = E.simulate({ ...base, actions: ['rightdoor'] });
  const wd = r.ghosts.find(g => g.id === 'wrongdoor');
  assert.equal(wd.mean, 0);
});

test('rain slows the trip', () => {
  const dry = E.simulate({ ...base, scenario: 'trauma', route: { ...route, nearestTier: 3, nearestMin: 40, baseMin: 40 } });
  const wet = E.simulate({ ...base, scenario: 'trauma', route: { ...route, nearestTier: 3, nearestMin: 40, baseMin: 40 }, rain: [6, 8, 10] });
  assert.ok(wet.median > dry.median);
});

test('rankActions returns all unused actions sorted by benefit', () => {
  const ranked = E.rankActions(base, 3000);
  assert.equal(ranked.length, Object.keys(E.ACTIONS).length);
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].delta >= ranked[i].delta);
});

test('risk register scores are likelihood x impact on a 5x5 grid', () => {
  const reg = E.riskRegister({ age: 70, conditions: ['heart', 'diabetes'], gasHeater: true, hasCar: false },
    { maxApparent: 41, rain7: 30, minTemp: 6 });
  assert.ok(reg.length >= 5);
  for (const h of reg) {
    assert.ok(h.L >= 1 && h.L <= 5 && h.I >= 1 && h.I <= 5);
    assert.equal(h.score, h.L * h.I);
  }
  assert.equal(reg[0].score, Math.max(...reg.map(h => h.score)));
});

test('offline drive estimate is sane (Siliana -> Tunis ~ 2 h)', () => {
  const m = E.estimateDriveMin({ lat: 36.084, lon: 9.371 }, { lat: 36.802, lon: 10.162 });
  assert.ok(m > 90 && m < 180, `${m}`);
});

test('hospital tiering', () => {
  assert.equal(E.tierOf('CHU Sahloul'), 3);
  assert.equal(E.tierOf('Hôpital Régional de Siliana'), 2);
  assert.equal(E.tierOf('Clinique Les Oliviers', { amenity: 'clinic' }), 1);
});

test('validation: model reproduces published Tunisian / North-African delays', () => {
  for (const v of E.validate()) assert.ok(v.ok, `${v.id}: model ${v.model.toFixed(0)} vs observed ${v.observed}`);
});

test('common random numbers: same seed, different actions -> identical untouched ghosts', () => {
  const r1 = E.simulate({ ...base, mode: 'car' });
  const r2 = E.simulate({ ...base, mode: 'car', actions: ['card'] });
  const g = id => r => r.ghosts.find(x => x.id === id).mean;
  assert.equal(g('recognition')(r1), g('recognition')(r2));
  assert.equal(g('transport')(r1), g('transport')(r2));
});

test('sceptic sliders: zero adherence means exorcisms change nothing', () => {
  const a = E.simulate({ ...base, tune: { strength: 0 } });
  const b = E.simulate({ ...base, actions: Object.keys(E.ACTIONS), tune: { strength: 0 } });
  assert.equal(a.pOnTime, b.pOnTime);
});

test('more hesitation always hurts', () => {
  const a = E.simulate({ ...base, tune: { hes: 1 } }), b = E.simulate({ ...base, tune: { hes: 1.5 } });
  assert.ok(b.median > a.median);
});

test('Haunted Map: population is the INS 2024 national total and levers never hurt', () => {
  assert.equal(E.GOVERNORATES.reduce((a, g) => a + g.pop, 0), 11972169);
  const pts = [];
  E.GOVERNORATES.forEach(g => g.pts.forEach(([name, lat, lon]) => {
    const near = E.estimateDriveMin({ lat, lon }, { lat: lat + 0.05, lon }), cap = E.estimateDriveMin({ lat, lon }, { lat: lat + 0.4, lon });
    pts.push({ gov: g.id, name, lat, lon, route: { nearestMin: near, nearestTier: 1, capableMin: cap, transferMin: cap, baseMin: near, regionalMin: cap } });
  }));
  const base = E.nationalMap(pts, { n: 1500 });
  for (const l of Object.keys(E.LEVERS)) {
    const r = E.nationalMap(pts, { n: 1500, levers: [l] });
    assert.ok(r.national >= base.national - 0.01, `${l}: ${r.national} < ${base.national}`);
  }
});

test('validation is honest: fitted checks are labelled, and a held-out figure is predicted within 20%', () => {
  const v = E.validate();
  assert.ok(v.filter(x => x.kind === 'fit').length >= 3);
  const held = v.filter(x => x.kind === 'heldout');
  assert.ok(held.length >= 1, 'needs at least one held-out check');
  held.forEach(h => assert.ok(h.ok, `${h.id}: model ${h.model} vs observed ${h.observed}`));
});

test('busy-night factor: system delays move together, so bad nights are worse than independent delays would give', () => {
  const r = E.simulate(Object.assign({}, base, { n: 20000 }));
  assert.ok(r.p90 > r.median * 1.5, `p90 ${r.p90} vs median ${r.median}`);
});
