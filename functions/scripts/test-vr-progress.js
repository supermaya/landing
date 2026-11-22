/* eslint-disable no-console */
// node scripts/test-vr-progress.js  (npm run build 후)
// syncVrProgress / getMyVrRecords 를 메모리 가짜 Firestore 로 검증한다. 네트워크·Firebase 접속 없음.
const assert = require('node:assert/strict');
const { handleVrProgressSync, handleMyVrRecords, validateEvent } = require('../lib/vrProgress');
const { CATALOG_COUNTS, purchasableSkus } = require('../lib/vrCatalog');

function fakeDb() {
  const store = new Map();
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snap = (path) => ({ id: path.split('/').pop(), exists: store.has(path), data: () => clone(store.get(path)) });
  const write = (path, data, opts) => {
    const prev = opts && opts.merge && store.has(path) ? store.get(path) : {};
    const merged = { ...prev };
    for (const [k, v] of Object.entries(clone(data))) {
      merged[k] = v && typeof v === 'object' && !Array.isArray(v) && prev[k] && typeof prev[k] === 'object' && !Array.isArray(prev[k]) && opts && opts.merge
        ? { ...prev[k], ...v } : v;
    }
    store.set(path, merged);
  };
  const ref = (path) => ({ path, id: path.split('/').pop(), get: async () => snap(path), set: async (d, o) => write(path, d, o) });
  return {
    store,
    doc: ref,
    listDocs: async (col) => [...store.keys()].filter((k) => k.startsWith(col + '/') && k.split('/').length === col.split('/').length + 1).map(snap),
    runTransaction: async (fn) => {
      const writes = [];
      const result = await fn({ get: async (r) => snap(r.path), set: (r, d, o) => writes.push([r.path, d, o]) });
      for (const [p, d, o] of writes) write(p, d, o);
      return result;
    },
  };
}

function fakeRes() {
  const res = { statusCode: 0, body: null, headers: {} };
  res.set = (k, v) => { res.headers[k] = v; return res; };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  return res;
}

const NOW = Date.UTC(2026, 10, 21, 3, 0, 0);
const APP_ID = '7000000000000001';
const ORG_ID = '9000000000000001';
const hex = (n) => n.toString(16).padStart(32, '0');

function makeDeps(db, overrides = {}) {
  const calls = { org: 0, ent: 0, proof: 0 };
  const deps = {
    db,
    now: () => NOW,
    timestamp: (ms) => ({ _ms: ms }),
    verifyProof: async (id, nonce) => { calls.proof++; return id === APP_ID && nonce === 'good'; },
    getOrgScopedId: async () => { calls.org++; return ORG_ID; },
    verifyEntitlement: async (_id, sku) => { calls.ent++; return sku === 'DanceBundlePackage' || sku === 'level_tk_03'; },
    verifyIdToken: async (t) => { if (t === 'tok-linked') return 'uid1'; if (t === 'tok-unlinked') return 'uid2'; throw new Error('bad'); },
    log: () => {},
    ...overrides,
  };
  return { deps, calls };
}

async function post(deps, body) {
  const res = fakeRes();
  await handleVrProgressSync({ method: 'POST', body, headers: {} }, res, deps);
  return res;
}
async function get(deps, token, query = {}, origin = 'https://stepmaster.io') {
  const res = fakeRes();
  await handleMyVrRecords({ method: 'GET', query, headers: { origin, ...(token ? { authorization: 'Bearer ' + token } : {}) } }, res, deps);
  return res;
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('catalog 26/13/24, purchasable 28', () => {
  assert.deepEqual(CATALOG_COUNTS, { practice: 26, contest: 13, paidDlc: 24 });
  assert.equal(purchasableSkus().length, 28);
});

test('validateEvent rules', () => {
  assert.equal(validateEvent({ eventId: 'x', eventType: 'session_start' }, NOW).reason, 'invalid-event-id');
  assert.equal(validateEvent({ eventId: hex(1), eventType: 'bogus' }, NOW).reason, 'invalid-event-type');
  assert.equal(validateEvent({ eventId: hex(1), eventType: 'practice_completed', contentId: 'Tk_99' }, NOW).reason, 'unknown-content');
  assert.equal(validateEvent({ eventId: hex(1), eventType: 'contest_score', contentId: 'Tc_08', score: 5 }, NOW).reason, 'not-tracked');
  assert.equal(validateEvent({ eventId: hex(1), eventType: 'contest_score', contentId: 'Tk_02', score: -1 }, NOW).reason, 'invalid-score');
  assert.equal(validateEvent({ eventId: hex(1), eventType: 'contest_score', contentId: 'Tk_02', score: 1.5 }, NOW).reason, 'invalid-score');
  const future = validateEvent({ eventId: hex(1), eventType: 'session_start', occurredAtMs: NOW + 3600e3 }, NOW);
  assert.equal(future.ok, true); assert.equal(future.event.occurredAtMs, NOW); assert.equal(future.event.clockAdjusted, true);
});

test('bad proof → 401, bad shape → 400, wrong method → 405', async () => {
  const { deps } = makeDeps(fakeDb());
  assert.equal((await post(deps, { metaUserId: APP_ID, nonce: 'bad', events: [{}] })).statusCode, 401);
  assert.equal((await post(deps, { metaUserId: 'abc', nonce: 'good', events: [{}] })).statusCode, 400);
  assert.equal((await post(deps, { metaUserId: APP_ID, nonce: 'good', events: [] })).statusCode, 400);
  const res = fakeRes(); await handleVrProgressSync({ method: 'GET', headers: {} }, res, deps); assert.equal(res.statusCode, 405);
});

test('progress ingest: practice, contest, session, duplicate, rejected', async () => {
  const db = fakeDb();
  const { deps, calls } = makeDeps(db);
  const r1 = await post(deps, {
    metaUserId: APP_ID, nonce: 'good', versionCode: 1134, appVersion: '1.1.66',
    events: [
      { eventId: hex(1), eventType: 'session_start', occurredAtMs: NOW - 5000 },
      { eventId: hex(2), eventType: 'practice_completed', contentId: 'Tk_03', occurredAtMs: NOW - 4000 },
      { eventId: hex(3), eventType: 'practice_completed', contentId: 'Tk_03', occurredAtMs: NOW - 3000 },
      { eventId: hex(4), eventType: 'contest_score', contentId: 'Sd_House', score: 180, metaBestScore: 210, occurredAtMs: NOW - 2000 },
      { eventId: hex(5), eventType: 'contest_score', contentId: 'Sd_House', score: 195, occurredAtMs: NOW - 1000 },
      { eventId: hex(6), eventType: 'practice_completed', contentId: 'Nope' },
    ],
  });
  assert.equal(r1.statusCode, 200);
  assert.deepEqual(r1.body.accepted.length, 5);
  assert.deepEqual(r1.body.rejected, [{ eventId: hex(6), reason: 'unknown-content' }]);

  const r2 = await post(deps, { metaUserId: APP_ID, nonce: 'good', events: [{ eventId: hex(2), eventType: 'practice_completed', contentId: 'Tk_03', occurredAtMs: NOW - 4000 }] });
  assert.deepEqual(r2.body.duplicates, [hex(2)]);
  assert.equal(calls.org, 1, 'org-scoped id 는 한 번만 조회 (캐시)');

  const m = db.store.get(`vr_members/${ORG_ID}`);
  assert.equal(m.appScopedUserId, APP_ID);
  assert.equal(m.totalPracticeCount, 2);
  assert.equal(m.totalContestCount, 2);
  assert.equal(m.appLaunchCount, 1);
  assert.equal(m.lastContentId, 'Sd_House');
  assert.equal(m.lastActivityAtMs, NOW - 1000);
  assert.equal(m.versionCode, 1134);
  const tk = db.store.get(`vr_members/${ORG_ID}/content/Tk_03`);
  assert.equal(tk.practiceCount, 2);
  const sd = db.store.get(`vr_members/${ORG_ID}/content/Sd_House`);
  assert.equal(sd.contestCount, 2);
  assert.equal(sd.bestScore, 195);
  assert.equal(sd.metaBestScore, 210);
  assert.deepEqual(sd.recentScores.map((s) => s.score), [195, 180]);
});

test('older event does not overwrite last activity; recent keeps 10 newest', async () => {
  const db = fakeDb();
  const { deps } = makeDeps(db);
  const events = [];
  for (let i = 0; i < 12; i++) events.push({ eventId: hex(100 + i), eventType: 'contest_score', contentId: 'Tk_02', score: 100 + i, occurredAtMs: NOW - 100000 + i * 1000 });
  await post(deps, { metaUserId: APP_ID, nonce: 'good', events });
  await post(deps, { metaUserId: APP_ID, nonce: 'good', events: [{ eventId: hex(200), eventType: 'practice_completed', contentId: 'Yoga01_01', occurredAtMs: NOW - 900000 }] });
  const m = db.store.get(`vr_members/${ORG_ID}`);
  assert.equal(m.lastContentId, 'Tk_02');
  const rec = db.store.get(`vr_members/${ORG_ID}/content/Tk_02`);
  assert.equal(rec.recentScores.length, 10);
  assert.equal(rec.recentScores[0].score, 111);
  assert.equal(rec.bestScore, 111);
  assert.equal(rec.contestCount, 12);
});

test('getMyVrRecords: auth, unlinked, linked with purchases + cache', async () => {
  const db = fakeDb();
  const { deps, calls } = makeDeps(db);
  assert.equal((await get(deps, null)).statusCode, 401);
  db.store.set('users/uid2', { email: 'x' });
  assert.deepEqual((await get(deps, 'tok-unlinked')).body, { ok: true, linked: false });

  db.store.set('users/uid1', { metaLinked: true, metaUserId: ORG_ID, metaAlias: 'tester' });
  const before = await get(deps, 'tok-linked');
  assert.equal(before.body.linked, true);
  assert.equal(before.body.played, false);
  assert.equal(before.body.purchases.status, 'needs-app-launch');

  await post(deps, { metaUserId: APP_ID, nonce: 'good', events: [
    { eventId: hex(1), eventType: 'practice_completed', contentId: 'Sd_HipHop', occurredAtMs: NOW - 10 },
    { eventId: hex(2), eventType: 'contest_score', contentId: 'Tk_03', score: 150, occurredAtMs: NOW - 5 },
  ] });
  const res = await get(deps, 'tok-linked');
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://stepmaster.io');
  const b = res.body;
  assert.equal(b.played, true);
  assert.equal(b.purchases.status, 'ok');
  assert.equal(calls.ent, 28);
  const sd = b.packages.find((p) => p.packageTag === 'sd_street_dance');
  assert.equal(sd.packageOwned, true);
  assert.ok(sd.contents.every((c) => c.owned === true), '패키지 구매 → 모든 댄스 보유');
  assert.equal(sd.contents.find((c) => c.id === 'Sd_HipHop').practiceCount, 1);
  const tk = b.packages.find((p) => p.packageTag === 'tk_wt_basic');
  assert.equal(tk.packageOwned, false);
  assert.equal(tk.contents.find((c) => c.id === 'Tk_01').owned, true, '무료');
  assert.equal(tk.contents.find((c) => c.id === 'Tk_03').owned, true, '단품');
  assert.equal(tk.contents.find((c) => c.id === 'Tk_04').owned, false);
  assert.equal(tk.contents.find((c) => c.id === 'Tk_03').contest.bestScore, 150);
  assert.equal(b.lastContent.id, 'Tk_03');
  assert.equal(b.lastContent.name.ko, '태극 3장');

  const again = await get(deps, 'tok-linked', { refresh: '1' });
  assert.equal(again.body.purchases.status, 'cached', '1분 안 새로고침은 캐시');
  assert.equal(calls.ent, 28);
});

test('entitlement failure falls back to cache or error', async () => {
  const db = fakeDb();
  const { deps } = makeDeps(db, { verifyEntitlement: async () => { throw new Error('meta-down'); } });
  db.store.set('users/uid1', { metaLinked: true, metaUserId: ORG_ID });
  db.store.set(`vr_members/${ORG_ID}`, { appScopedUserId: APP_ID, lastActivityAtMs: NOW });
  assert.equal((await get(deps, 'tok-linked')).body.purchases.status, 'error');
  db.store.set(`vr_members/${ORG_ID}`, { appScopedUserId: APP_ID, lastActivityAtMs: NOW, entitlementCache: { checkedAtMs: NOW - 3600e3, owned: ['TaichiFormBundle'] } });
  const b = (await get(deps, 'tok-linked')).body;
  assert.equal(b.purchases.status, 'cached');
  assert.equal(b.packages.find((p) => p.packageTag === 'tc_basic').packageOwned, true);
});

test('CORS: preflight, preview channel allowed, unknown origin not echoed', async () => {
  const { deps } = makeDeps(fakeDb());
  const pre = fakeRes();
  await handleMyVrRecords({ method: 'OPTIONS', headers: { origin: 'https://vr-stepmaster--preview-abc123.web.app' } }, pre, deps);
  assert.equal(pre.statusCode, 204);
  assert.equal(pre.headers['Access-Control-Allow-Origin'], 'https://vr-stepmaster--preview-abc123.web.app');
  const evil = await get(deps, null, {}, 'https://evil.example');
  assert.equal(evil.headers['Access-Control-Allow-Origin'], undefined);
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('ok  -', name); }
    catch (e) { failed++; console.log('FAIL-', name, '\n   ', e.message); }
  }
  console.log(failed ? `${failed} failed` : `all ${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
