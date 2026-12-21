// A community vote is independent of school verification and the trust score.
window.Ratings = (() => {
  const hosted = window.Community.hosted;
  const shared = hosted || document.documentElement.dataset.ratings === 'shared';
  const prefix = 'schoolcheck_rating_v1:';
  const summaries = new Map();
  const pending = new Set();
  const t = window.t;
  let unavailable = false;

  function isScore(n) { return Number.isInteger(n) && n >= 1 && n <= 5; }

  function remember(row) {
    if (!row.count) summaries.delete(row.school);
    else summaries.set(row.school, { average: row.total / row.count, count: row.count, mine: row.mine });
  }

  async function request(url, options = {}) {
    const response = await fetch(url, { ...options, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Rating request failed (' + response.status + ')');
    return response.json();
  }

  async function init() {
    try {
      if (shared) {
        const { ratings } = hosted ? await window.Community.read('ratings') : await request('api/ratings');
        summaries.clear();
        ratings.forEach(remember);
      } else {
        summaries.clear();
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key?.startsWith(prefix)) continue;
          const mine = Number(localStorage.getItem(key));
          if (isScore(mine)) remember({ school: key.slice(prefix.length), count: 1, total: mine, mine });
        }
      }
      unavailable = false;
    } catch {
      unavailable = true;
    }
  }

  function canRate(id) {
    // Local custom schools have no corresponding ID on the snapshot server.
    return !unavailable && (hosted || !shared || !window.Store.isCustomSchool(id));
  }

  async function save(id, stars) {
    if (!canRate(id) || !window.Store.getSchoolById(id) || (stars !== null && !isScore(stars))) {
      throw new Error('Invalid rating');
    }
    if (shared) {
      const row = await request('api/schools/' + encodeURIComponent(id) + '/rating', {
        method: stars === null ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-SchoolCheck': 'rating' },
        body: stars === null ? undefined : JSON.stringify({ stars })
      });
      remember(row);
    } else {
      if (stars === null) localStorage.removeItem(prefix + id);
      else localStorage.setItem(prefix + id, String(stars));
      remember({ school: id, count: stars ? 1 : 0, total: stars, mine: stars });
    }
  }

  function compare(a, b) {
    const left = summaries.get(a.id);
    const right = summaries.get(b.id);
    return (right?.average || 0) - (left?.average || 0) ||
      (right?.count || 0) - (left?.count || 0) || a.name.localeCompare(b.name);
  }

  function badge(id) {
    if (!canRate(id)) return '<span class="rating-summary">' + t('rating.unavailable') + '</span>';
    const data = summaries.get(id);
    const score = data ? data.average.toFixed(1) + '/5' : t('rating.none');
    const count = data && shared ? ' · ' + data.count.toLocaleString('en-IN') + ' ' +
      t(data.count === 1 ? 'rating.vote' : 'rating.votes') : '';
    return `<span class="rating-summary"><span aria-hidden="true" class="rating-icon">★</span>
      <strong>${score}</strong>${count} · ${t(shared ? 'rating.community' : 'rating.private')}</span>`;
  }

  function panel(id) {
    if (hosted) {
      const note = window.APP_STATE.lang === 'hi' ? 'प्रति खाते से एक रेटिंग। इससे आधिकारिक सत्यापन नहीं बदलता।' : 'One rating per account. Ratings do not affect verification.';
      return '<section class="rating-panel no-print" id="rating-panel"><div><h2>'+t('rating.title')+'</h2>'+badge(id)+'<p>'+note+'</p></div><a class="px-4 py-2 font-bold rounded-lg bg-navy-800 text-white" href="'+window.Community.origin+'/?school='+encodeURIComponent(id)+'">'+t('rating.open')+' →</a></section>';
    }
    const mine = summaries.get(id)?.mine;
    const busy = pending.has(id);
    return `<section class="rating-panel no-print" id="rating-panel" aria-labelledby="rating-title">
      <div>
        <h2 id="rating-title">${t('rating.title')}</h2>
        ${badge(id)}
        <p>${t(shared ? 'rating.sharedNote' : 'rating.localNote')}</p>
      </div>
      ${canRate(id) ? `<form id="rating-form">
        <fieldset ${busy ? 'disabled' : ''}>
          <legend>${t('rating.choose')}</legend>
          <div class="rating-stars">
            ${[1,2,3,4,5].map(n => `<label>
              <input type="radio" name="stars" value="${n}" required ${mine === n ? 'checked' : ''}
                aria-label="${n} ${t('rating.outOfFive')}" />
              <span aria-hidden="true">★</span></label>`).join('')}
          </div>
          <div class="rating-actions">
            <button type="submit">${t(mine ? 'rating.update' : 'rating.save')}</button>
            ${mine ? `<button type="button" id="rating-remove">${t('rating.remove')}</button>` : ''}
          </div>
        </fieldset>
      </form>` : unavailable ? `<button type="button" id="rating-retry">${t('rating.retry')}</button>` : ''}
    </section>`;
  }

  function bind(id) {
    const form = document.getElementById('rating-form');
    function refresh() {
      if (window.APP_STATE.route !== 'profile' || window.APP_STATE.schoolId !== id) return;
      const current = document.getElementById('rating-panel');
      if (!current) return;
      current.outerHTML = panel(id);
      bind(id);
      (document.querySelector('#rating-form input:checked') || document.querySelector('#rating-form input, #rating-retry'))?.focus({ preventScroll: true });
    }
    async function submit(stars) {
      if (pending.has(id)) return;
      pending.add(id);
      form.querySelector('fieldset').disabled = true;
      try {
        await save(id, stars);
        window.UI.toast(t(stars === null ? 'rating.removed' : 'rating.saved'), 'success');
      } catch {
        window.UI.toast(t('rating.failed'), 'error');
      } finally {
        pending.delete(id);
        refresh();
      }
    }
    form?.addEventListener('submit', event => {
      event.preventDefault();
      return submit(Number(new FormData(form).get('stars')));
    });
    document.getElementById('rating-remove')?.addEventListener('click', () => submit(null));
    document.getElementById('rating-retry')?.addEventListener('click', async () => { await init(); refresh(); });
  }

  return { init, compare, badge, panel, bind, shared };
})();
