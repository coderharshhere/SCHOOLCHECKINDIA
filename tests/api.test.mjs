import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPortal } from '../server.mjs';

const dir = mkdtempSync(join(tmpdir(), 'schoolcheck-'));
const db = join(dir, 'test.sqlite');
let server, base;
async function start() {
  server = createPortal(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
}
const stop = () => new Promise(resolve => server.close(resolve));
await start();
after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });

async function get(path, status = 200, headers = {}) {
  const response = await fetch(base + path, { headers });
  assert.equal(response.status, status, path);
  return response.json();
}

const id = 'dl-1001153';
async function session() {
  const response = await fetch(base + '/api/ratings');
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  await response.json();
  return cookie.split(';')[0];
}
async function vote(cookie, stars, status = 200, school = id, extra = {}) {
  const response = await fetch(base + '/api/schools/' + school + '/rating', {
    method: stars === null ? 'DELETE' : 'PUT',
    headers: { cookie, 'x-schoolcheck': 'rating', 'content-type': 'application/json', ...extra },
    body: stars === null ? undefined : JSON.stringify({ stars })
  });
  assert.equal(response.status, status);
  return response.json();
}

test('serves the shared UI and only its static assets', async () => {
  const html = await (await fetch(base + '/')).text();
  assert.match(html, /data-ratings="shared"/);
  for (const [, path] of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
    assert.equal((await fetch(base + '/' + path)).status, 200, path);
  }
  for (const path of ['/.runtime/ratings.sqlite', '/server.mjs', '/firestore.rules', '/.git/config']) await get(path, 404);
});

test('search covers the full snapshot and preserves school codes and districts', async () => {
  const { schools } = await get('/api/health');
  assert.equal(schools, 38684);
  const dlLast = await get('/api/schools?state=DL&offset=7845&limit=1');
  assert.equal(dlLast.schools[0].id, 'cbse-2788046');
  assert.equal(dlLast.schools[0].district, 'New Delhi');
  const mpRes = await get('/api/schools?state=MP&q=bhopal');
  assert.ok(mpRes.total >= 1000);
  assert.equal(mpRes.schools[0].stateCode, 'MP');
  const mpPriv = await get('/api/schools/udise-23390221728');
  assert.equal(mpPriv.school.stateCode, 'MP');
  assert.equal(mpPriv.school.udiseCode, '23390221728');
  const result = await get('/api/schools?q=2788046');
  assert.equal(result.schools[0].id, 'cbse-2788046');
  assert.equal((await get('/api/schools?q=dwarka')).schools.length, 24);
  assert.equal((await get('/api/schools/' + id)).school.schoolId, '1001153');
  for (const query of ['limit=101','offset=-1','limit=0','limit=abc','offset=0.5']) await get('/api/schools?' + query, 400);
  await get('/api/schools/unknown', 404);
});

test('only school-linked official records are returned', async () => {
  const { records, snapshot } = await get('/api/schools/dl-1001161/records');
  assert.equal(snapshot, '2026-12-20');
  assert.deepEqual(Object.keys(records).sort(), ['cbseHistory', 'feeOrders', 'registerEntry']);
  assert.ok(records.feeOrders.length);
  await get('/api/reports', 404);
});

test('two cookie sessions can rate, update and withdraw independently across restarts', async () => {
  const a = await session(), b = await session();
  assert.notEqual(a, b);
  assert.deepEqual(await vote(a, 5), { school:id, count:1, total:5, mine:5 });
  assert.equal((await vote(a, 5)).count, 1);
  assert.deepEqual(await vote(b, 3), { school:id, count:2, total:8, mine:3 });
  await vote(b, 1);
  await stop();
  await start();
  const list = await get('/api/ratings', 200, { cookie: a });
  assert.deepEqual(list.ratings, [{ school:id, count:2, total:6, mine:5 }]);
  assert.deepEqual(await vote(b, null), { school:id, count:1, total:5, mine:null });
  assert.equal((await vote(b, null)).count, 1);
  assert.equal((await vote(a, null)).count, 0);
  assert.deepEqual(await get('/api/ratings'), { ratings: [] });
});

test('invalid scores, foreign requests and unknown schools do not write votes', async () => {
  const a = await session();
  for (const bad of [0, 7, -1, 1.5, '4', {}, true]) await vote(a, bad, 400);
  await vote('', 4, 401);
  await vote(a, 1, 404, 'unknown');
  await vote(a, 2, 403, id, { 'sec-fetch-site': 'cross-site' });
  await vote(a, 4, 415, id, { 'content-type': 'text/plain' });
  await vote(a, 'x'.repeat(512), 413);
  assert.deepEqual(await get('/api/ratings'), { ratings: [] });
});
