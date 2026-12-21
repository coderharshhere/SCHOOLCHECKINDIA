import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const files = [...readFileSync('index.html', 'utf8').matchAll(/<script src="(js\/[^"]+)"/g)]
  .map(([,file]) => [file, readFileSync(file, 'utf8')]);

async function load({ entries = [], live = false, shared = false, fetch, connect } = {}) {
  const data = new Map(entries);
  const root = {};
  const storage = {
    get length() { return data.size; },
    key(i) { return [...data.keys()][i]; },
    getItem(k) { return data.get(k) ?? null; },
    setItem(k,v) { data.set(k, v); },
    removeItem(k) { data.delete(k); }
  };
  const document = {
    documentElement: { dataset: { ratings: shared ? 'shared' : 'local' } },
    getElementById: id => id === 'app-root' ? root : null,
    querySelectorAll: () => [], addEventListener() {}
  };
  const context = createContext({
    console, crypto, fetch, AbortSignal, setTimeout, clearTimeout, document,
    localStorage: storage, location: { hash: '#home' }, addEventListener() {}
  });
  context.window = context;
  for (const [filename, code] of files) {
    runInContext(code, context, { filename });
    if (live && filename.endsWith('firebase-config.js')) {
      context.SCHOOLCHECK_CONFIG.USE_FIREBASE = true;
      if (connect) {
        context.SCHOOLCHECK_CONFIG.firebaseConfig = { apiKey:'test', appId:'test', authDomain:'test', projectId:'test' };
        context.connectFirebase = connect;
      }
    }
  }
  await new Promise(resolve => setImmediate(resolve));
  return { context, root, storage };
}

const id = 'dl-1001153';
const tip = { schoolId: id, schoolName: 'Example', category: 'Hidden / Excess Fees',
  description: 'Private observation from a parent.', anonymous: true };

test('static portal boots, searches and renders every profile and record tab in both languages', async () => {
  const { context: w, root } = await load({ entries: [
    ['schoolcheck_compare', JSON.stringify([id, id, 'missing'])],
    ['schoolcheck_rating_v1:' + id, '4'],
    ['schoolcheck_rating_v1:cbse-2788046', '9']
  ] });
  const state = w.APP_STATE;
  assert.match(root.innerHTML, /7,846/);
  assert.equal(state.compareIds.join(','), id);
  assert.match(w.CompareView.render(state), /4.0\/5/);
  assert.match(w.Ratings.badge('cbse-2788046'), /Unrated/);
  assert.equal(w.HomeView.getFilteredSchools({ ...state, sortBy: 'rating' })[0].id, id);
  assert.equal(w.UI.computeTrustScore(w.Store.getSchoolById(id)), null);
  assert.equal(w.Directory.search(w.Store.getSchools(), '2788046')[0].id, 'cbse-2788046');
  const filters = { ...state.filters, level: 'Senior Secondary' };
  assert.ok(w.HomeView.getFilteredSchools({ ...state, filters }).some(s => s.id === 'cbse-2788046'));
  for (const lang of ['hi', 'en']) {
    state.lang = lang;
    for (const profileTab of ['overview','recognition','legal','safety','fees','tips']) {
      const html = w.ProfileView.render(id, { ...state, profileTab });
      assert.match(html, /id="rating-form"/);
      assert.equal(html.match(/type="radio"/g).length, 5);
      assert.match(html, /value="4" required checked/);
      assert.match(html, lang === 'en' ? /This browser only/ : /केवल इस ब्राउज़र में/);
    }
    for (const recordsTab of ['summary','fee-orders','proceedings','cbse-history','register','fire','safety','petitions','guidance']) {
      assert.ok(w.RecordsView.render({ ...state, recordsTab }).length > 1000);
    }
  }
  assert.match(w.ReportView.render(state), /Demo only/);
  assert.equal(w.UI.estimateDistanceKm('110000', { pincode:'110001' }), null);
  assert.equal(w.UI.estimateDistanceKm('110092', { pincode:'110092', lat:0, lng:0, coordCheck:'Check location' }), null);
  assert.equal(w.UI.estimateDistanceKm('110092', w.UI.DELHI_HUBS['110092']), 0);
});

test('local reports have private receipts, safe publishing, storage failure handling and restorable trash', async () => {
  const { context: w, storage } = await load();
  const s = w.Store;
  const ticket = await s.submitReport(tip);
  assert.match(ticket.id, /^SC-IND-\d{4}-[A-F0-9]{32}$/);
  assert.deepEqual(Object.keys(await s.lookupStatus(ticket.id.toLowerCase())), ['id','status']);
  await s.login('admin@schoolcheck.gov.in', 'Verify@2026');
  await s.updateReportStatus(ticket.id, 'Verified', 'Private staff note', 'Verified public fee update.');
  assert.equal((await s.lookupStatus(ticket.id)).status, 'Verified');
  const tips = s.getSchoolById(id).verifiedTips;
  assert.equal(tips[0].summary, 'Verified public fee update.');
  assert.ok(!JSON.stringify(tips).includes(ticket.id));
  const sensitive = await s.submitReport({ ...tip, category:'Child Safety / POCSO Concern' });
  await s.updateReportStatus(sensitive.id, 'Verified', 'Private note', 'Do not post');
  assert.equal(s.getSchoolById(id).verifiedTips.length, 1);
  for (const adminTab of ['schools','reports','tools','cases','audit']) {
    assert.match(w.AdminView.render({ ...w.APP_STATE, adminTab }), /admin-logout-btn/);
  }
  await s.saveSchool({ ...s.getSchoolById(id), id: 'custom-1' });
  await s.bulkDeleteSchools([id, 'custom-1']);
  assert.equal(s.getSchoolById(id), null);
  assert.equal(s.getAdminStats().deletedList.length, 2);
  await s.restoreSchool('custom-1');
  assert.ok(s.getSchoolById('custom-1'));
  storage.setItem = () => { throw Error('quota'); };
  await assert.rejects(s.submitReport(tip), /storage full/);
  assert.equal(s.getReports().length, 2);
});

test('configured but disconnected Firebase never loads demo auth or accepts demo reports', async () => {
  const { context: w } = await load({ live: true,
    entries: [['schoolcheck_india_auth_v1', '{"role":"admin"}']] });
  assert.equal(w.Store.getMode(), 'offline');
  assert.equal(w.Store.getCurrentUser(), null);
  assert.match(w.AdminView.render(w.APP_STATE), /offline/);
  assert.equal(w.Store.getSchools().length, 7846);
  await assert.rejects(w.Store.login('admin@schoolcheck.gov.in','Verify@2026'), /offline/);
  await assert.rejects(w.Store.submitReport(tip), /offline/);
});

test('community ratings render separate aggregates and a failure never falls back to local scores', async () => {
  const entries = [['schoolcheck_rating_v1:' + id, '5']];
  const { context: w } = await load({ shared:true, entries,
    fetch: async () => ({ ok: true, json: () => ({ ratings: [{ school:id, count:2, total:7, mine:3 }] }) }) });
  assert.match(w.Ratings.panel(id), /3.5\/5/);
  assert.match(w.Ratings.panel(id), /2 votes/);
  assert.match(w.Ratings.panel(id), /value="3" required checked/);
  w.fetch = async () => ({ ok:false, status:503 });
  await w.Ratings.init();
  assert.match(w.Ratings.panel(id), /Ratings unavailable/);
  assert.doesNotMatch(w.Ratings.panel(id), /5.0\/5/);
});

test('Firebase adapter enforces staff roles, writes status-only receipts and restores overlays', async () => {
  const docs = new Map();
  const user = { uid: 'example', email: 'demo@example.org' };
  const auth = { currentUser: null };
  const snapshot = path => ({ id: path.split('/')[1], data: () => docs.get(path), exists: () => docs.has(path) });
  const query = name => [...docs.keys()].filter(key => key.startsWith(name + '/')).map(snapshot);
  const connect = async ({ collections }) => ({
    collections, auth, schools: query('schools'), trash: query('school_trash'),
    authMod: {
      onAuthStateChanged() {},
      async signInWithEmailAndPassword() { auth.currentUser = user; return { user }; },
      async signOut() { auth.currentUser = null; }
    },
    fsMod: {
      doc: (_, name, id) => name + '/' + id,
      collection: (_, name) => name,
      getDoc: snapshot, getDocFromServer: snapshot,
      getDocs: name => ({ docs: query(name) }),
      setDoc: (path, obj) => docs.set(path, obj),
      deleteDoc: path => docs.delete(path),
      writeBatch() {
        const changes = [];
        return {
          set(path, obj) { changes.push(() => docs.set(path, obj)); },
          delete(path) { changes.push(() => docs.delete(path)); },
          commit() { changes.forEach(apply => apply()); }
        };
      }
    }
  });
  const { context: w } = await load({ live: true, connect });
  const s = w.Store;
  assert.equal(s.getMode(), 'firebase');
  const ticket = await s.submitReport(tip);
  assert.equal(s.getReports().length, 0);
  assert.deepEqual(Object.keys(docs.get('report_status/' + ticket.id)), ['status']);
  await assert.rejects(s.login(user.email, 'test'), /staff role/);
  assert.equal(s.getCurrentUser(), null);
  docs.set('admin_roles/example', { role:'admin' });
  await s.login(user.email, 'test');
  await s.updateReportStatus(ticket.id, 'Rejected', 'Private note');
  assert.equal((await s.lookupStatus(ticket.id)).status, 'Rejected');
  await s.saveSchool({ ...s.getSchoolById(id), id: 'custom-12' });
  await s.deleteSchool(id);
  const { context: next } = await load({ live: true, connect });
  assert.equal(next.Store.getSchoolById(id), null);
  assert.ok(next.Store.getSchoolById('custom-12'));
  await next.Store.restoreSchool(id);
  assert.ok(next.Store.getSchoolById(id));
  assert.equal(docs.has('school_trash/' + id), false);
  await next.Store.logout();
  assert.equal(next.Store.getReports().length, 0);
  assert.equal((await next.Store.lookupStatus(ticket.id)).status, 'Rejected');
  await s.deleteReport(ticket.id);
  assert.equal(await s.lookupStatus(ticket.id), null);
});

test('static rating form saves, edits and removes a vote without overwriting a different school', async () => {
  const { context: w, storage } = await load({ entries: [['schoolcheck_rating_v1:cbse-2788046','3']] });
  const events = {};
  const fieldset = {};
  const form = {
    addEventListener(type, handler) { events[type] = handler; },
    querySelector() { return fieldset; }
  };
  let stars = 4;
  w.FormData = class { get() { return String(stars); } };
  w.document.getElementById = key => ['rating-form', 'rating-remove'].includes(key) ? form : null;
  w.Ratings.bind(id);
  const event = { preventDefault() {} };
  await events.submit(event);
  assert.match(w.Ratings.badge(id), /4.0\/5/);
  stars = 2;
  await events.submit(event);
  assert.equal(storage.getItem('schoolcheck_rating_v1:' + id), '2');
  await events.click();
  assert.match(w.Ratings.badge(id), /Unrated/);
  assert.match(w.Ratings.badge('cbse-2788046'), /3.0\/5/);
});

test('shared rating form sends updates to the API and leaves the current score intact on write errors', async () => {
  const calls = [];
  const { context: w } = await load({ shared:true, fetch: async (url, options) => {
    calls.push({ url, method:options.method, body:options.body });
    const values = { 'api/ratings': { ratings: [] } };
    return { ok: calls.length < 3, json: () => values[url] || { school:id, count:1, total:5, mine:5 } };
  } });
  const events = {};
  const form = { addEventListener(type, handler) { events[type] = handler; }, querySelector() { return {}; } };
  w.FormData = class { get() { return '5'; } };
  w.document.getElementById = key => ['rating-form', 'rating-remove'].includes(key) ? form : null;
  w.Ratings.bind(id);
  await events.submit({ preventDefault() {} });
  assert.deepEqual(calls[1], { url:'api/schools/' + id + '/rating', method:'PUT', body:'{"stars":5}' });
  assert.match(w.Ratings.badge(id), /5.0\/5/);
  await events.click();
  assert.equal(calls[2].method, 'DELETE');
  assert.match(w.Ratings.badge(id), /5.0\/5/);
});
