// Optional same-origin HTTP API. Only the checked-in public snapshot is indexed.
// No browser edits, private reports or Firebase credentials are loaded here.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const window = {};
for (const name of ['states-config', 'delhi-data', 'cbse-data', 'delhi-records', 'mp-data', 'mp-udise-data', 'directory', 'store']) {
  runInNewContext(read('js/' + name + '.js'), { window }, { filename: name + '.js' });
}
const { Store, Directory } = window;
await Store.init();
const schools = Store.getSchools();
const snapshot = Store.getMeta().asOfDate;
const html = read('index.html').replace('data-ratings="local"', 'data-ratings="shared"');
// Serve only the app shell and its own static assets, never the DB or working tree.
const assets = new Map([['/', html], ['/index.html', html]]);
for (const path of ['mp.html','js/mp.js','css/mp.css',...Array.from({length:6},(_,i)=>'data/mp/schools-'+i+'.json')]){
  assets.set('/'+path,read(path));
}
assets.set('/google3f4eb8856839a5d4.html', read('google3f4eb8856839a5d4.html'));
for (const [, path] of html.matchAll(/(?:src|href)="((?:js|css)\/[\w./-]+\.(?:js|css))(?:\?[^"]*)?"/g)) {
  assets.set('/' + path, read(path));
}

function summary({ id, schoolId, name, state, stateCode, board, affiliationCode, district, address, pincode, udiseCode, levelLabel }) {
  return { id, schoolId, name, state, stateCode, board, affiliationCode, district, address, pincode, udiseCode, levelLabel };
}

function openRatings(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS ratings (
      school TEXT NOT NULL, voter TEXT NOT NULL,
      stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
      PRIMARY KEY (school, voter)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ratings_by_voter ON ratings(voter);`);
  const put = db.prepare(`INSERT INTO ratings VALUES (?, ?, ?)
    ON CONFLICT(school, voter) DO UPDATE SET stars = excluded.stars`);
  const remove = db.prepare('DELETE FROM ratings WHERE school = ? AND voter = ?');
  const totals = db.prepare('SELECT school, COUNT(*) AS count, SUM(stars) AS total FROM ratings GROUP BY school');
  const own = db.prepare('SELECT school, stars FROM ratings WHERE voter = ?');
  const one = db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(stars), 0) AS total,
    MAX(CASE WHEN voter = ? THEN stars END) AS mine FROM ratings WHERE school = ?`);
  return {
    close: () => db.close(),
    list(voter) {
      const votes = new Map(own.all(voter).map(r => [r.school, r.stars]));
      return totals.all().filter(r => Store.getSchoolById(r.school)).map(r => ({ ...r, mine: votes.get(r.school) ?? null }));
    },
    save(id, voter, value) {
      if (value === null) remove.run(id, voter);
      else put.run(id, voter, value);
      return { school: id, ...one.get(voter, id) };
    }
  };
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' });
  res.end(JSON.stringify(data));
}

function rateLimiter() {
  // Short-lived, per-connection-address write budget. No IP addresses are persisted.
  const counters = new Map();
  let resetAt = 0;
  return address => {
    if (Date.now() >= resetAt) {
      counters.clear();
      resetAt = Date.now() + 60000;
    }
    const count = (counters.get(address) ?? 0) + 1;
    counters.set(address, count);
    return count <= 60;
  };
}

export function createPortal(file = process.env.RATINGS_DB || join(homedir(), '.schoolcheck-india', 'ratings.sqlite')) {
  const ratings = openRatings(file);
  const allowWrite = rateLimiter();
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const fail = (status, error) => json(res, status, { error });
    const ok = data => json(res, 200, data);
    try {
      const { pathname: path, searchParams: query } = new URL('http://localhost' + req.url);
      const vote = path.match(/^\/api\/schools\/([\w-]+)\/rating$/);
      if (req.method !== 'GET' && !(vote && ['PUT', 'DELETE'].includes(req.method))) {
        return fail(405, 'Method not allowed');
      }
      if (assets.has(path)) {
        const type = path.endsWith('.json') ? 'application/json' : path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html';
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(assets.get(path));
      }
      if (path === '/api/health') return ok({ status: 'ok', snapshot, schools: schools.length });
      if (path === '/api/schools') {
        const q = query.get('q') || '';
        const limit = Number(query.get('limit') ?? 24);
        const offset = Number(query.get('offset') ?? 0);
        if (q.length > 160 || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
            !Number.isSafeInteger(offset) || offset < 0) return fail(400, 'Invalid query or pagination');
        const stCode = (query.get('state') || '').trim().toUpperCase();
        const pool = stCode && stCode !== 'ALL' ? schools.filter(s => s.stateCode === stCode) : schools;
        const matches = Directory.search(pool, q);
        return ok({ snapshot, total: matches.length, offset, limit, schools: matches.slice(offset, offset + limit).map(summary) });
      }
      const detail = path.match(/^\/api\/schools\/([\w-]+)(\/records)?$/);
      if (detail) {
        const school = Store.getSchoolById(detail[1]);
        if (!school) return fail(404, 'School not found');
        return ok(detail[2] ? { school: school.id, snapshot: Store.getMeta().records.asOfDate, records: Store.getPublicRecordsForSchool(school) }
          : { snapshot, school: { ...summary(school), management: school.management, cbseSchoolCode: school.cbseSchoolCode,
            sarasUrl: school.sarasUrl, recognition: school.recognition, feesStatus: school.fees.status } });
      }
      if (!vote && path !== '/api/ratings') return fail(404, 'Not found');
      let token = req.headers.cookie?.match(/(?:^|;\s*)sci_voter=([a-f0-9]{64})(?:;|$)/)?.[1];
      if (!token) {
        if (vote) return fail(401, 'Enable cookies and reload before rating');
        token = randomBytes(32).toString('hex');
        const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
        res.setHeader('Set-Cookie', 'sci_voter=' + token + '; Path=/api; Max-Age=31536000; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : ''));
      }
      const voter = createHash('sha256').update(token).digest('hex');
      if (!vote) return ok({ ratings: ratings.list(voter) });
      if (req.method === 'GET') return fail(405, 'Use GET /api/ratings');
      const id = vote[1];
      if (!Store.getSchoolById(id)) return fail(404, 'School not found');
      if (req.headers['x-schoolcheck'] !== 'rating' ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return fail(403, 'Same-origin request required');
      if (!allowWrite(req.socket.remoteAddress)) return fail(429, 'Try again in a minute');
      if (req.method === 'DELETE') return ok(ratings.save(id, voter, null));
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415, 'Send JSON');
      let body = '';
      for await (const chunk of req) {
        if (body.length + chunk.length > 256) return fail(413, 'Request too large');
        body += chunk;
      }
      let value;
      try { value = JSON.parse(body)?.stars; } catch { return fail(400, 'Invalid JSON'); }
      if (!Number.isInteger(value) || value < 1 || value > 5) return fail(400, 'Stars must be an integer from 1 to 5');
      return ok(ratings.save(id, voter, value));
    } catch (error) {
      console.error('Portal request failed', error.code || error.name);
      if (!res.headersSent) fail(500, 'Request failed');
    }
  });
  server.once('close', ratings.close);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '127.0.0.1';
  createPortal().listen(port, host, () => console.log(`SchoolCheck India listening on http://${host}:${port}`));
}
