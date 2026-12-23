import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const files = [...readFileSync('index.html', 'utf8').matchAll(/<script src="(js\/[^"?]+)(?:\?[^"]*)?"/g)]
  .map(([,file]) => [file, readFileSync(file, 'utf8')]);

async function load({ entries = [], shared = false, fetch } = {}) {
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
  }
  await new Promise(resolve => setImmediate(resolve));
  return { context, root, storage };
}

const id = 'dl-1001153';

test('static portal boots, searches and renders every profile and record tab in both languages', async () => {
  const { context: w, root } = await load({ entries: [
    ['schoolcheck_compare', JSON.stringify([id, id, 'missing'])],
    ['schoolcheck_rating_v1:' + id, '4'],
    ['schoolcheck_rating_v1:cbse-2788046', '9']
  ] });
  const state = w.APP_STATE;
  assert.match(root.innerHTML, /38,684/);
  assert.match(root.innerHTML, /Latest News/);
  assert.match(root.innerHTML, /Madhya Pradesh/);
  assert.match(root.innerHTML, /mp\.html/);
  assert.match(root.innerHTML, /27,801/);
  assert.match(root.innerHTML, /chatgpt\.site\/news"/);
  assert.equal(w.Store.getStateCounts().byCode.DL, 7846);
  assert.equal(w.Store.getStateCounts().byCode.MP, 30838);
  assert.equal(w.Store.getStateCounts().liveCount, 2);
  assert.equal(w.Store.getStateCounts().totalStatesAndUTs, 36);
  assert.equal(w.Store.getSchoolById('mp-1000001').stateCode, 'MP');
  assert.equal(w.Store.getSchoolById('udise-23390221728').stateCode, 'MP');
  assert.match(w.ProfileView.render('udise-23390221728', { ...state, profileTab: 'recognition' }), /4 SISTERS PUBLIC SCHOOL/);
  assert.match(w.ProfileView.render('udise-23390221728', { ...state, profileTab: 'recognition' }), /23390221728/);
  assert.match(w.ProfileView.render('udise-23390221728', { ...state, profileTab: 'recognition' }), /UDISE\+/);
  assert.equal(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { state: 'All' } }).length, 38684);
  assert.equal(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { state: 'DL' } }).length, 7846);
  assert.equal(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { state: 'MP' } }).length, 30838);
  assert.equal(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { source: 'MP_UDISE' } }).length, 29072);
  assert.equal(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { source: 'MP_CBSE' } }).length, 1766);
  assert.ok(w.AdminView.getAdminFilteredSchools({ adminSearch: '', adminFilters: { source: 'DOE_ONLY' } }).every(s => s.stateCode === 'DL'));
  assert.equal(w.MP_REGISTER.length, 35);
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
      assert.match(html, /view=photos&amp;school=dl-1001153/);
      assert.match(html, /\/news\?school=dl-1001153/);
      assert.match(html, lang === 'en' ? /News about this school/ : /इस स्कूल से जुड़ी खबरें/);
      assert.equal(html.match(/type="radio"/g).length, 5);
      assert.match(html, /value="4" required checked/);
      assert.match(html, lang === 'en' ? /This browser only/ : /केवल इस ब्राउज़र में/);
    }
    for (const recordsTab of ['summary','fee-orders','proceedings','cbse-history','register','fire','safety','petitions','guidance']) {
      assert.ok(w.RecordsView.render({ ...state, recordsTab }).length > 1000);
    }
  }
  assert.match(w.ReportView.render(state), /School Helper/);
  assert.equal(w.UI.estimateDistanceKm('110000', { pincode:'110001' }), null);
  assert.equal(w.UI.estimateDistanceKm('110092', { pincode:'110092', lat:0, lng:0, coordCheck:'Check location' }), null);
  assert.equal(w.UI.estimateDistanceKm('110092', w.UI.DELHI_HUBS['110092']), 0);
});

test('client storage cannot grant staff access or create edits', async () => {
  const { context: w } = await load({ entries: [['schoolcheck_india_auth_v1', '{"role":"admin"}']] });
  assert.equal(w.Store.getCurrentUser(), null);
  assert.equal(w.Store.login, undefined);
  assert.match(w.AdminView.render(w.APP_STATE), /view=admin/);
  assert.doesNotMatch(w.AdminView.render(w.APP_STATE), /password|admin-logout/i);
  await assert.rejects(w.Store.deleteSchool(id), /Super Admin/);
  assert.ok(w.Store.getSchoolById(id));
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
