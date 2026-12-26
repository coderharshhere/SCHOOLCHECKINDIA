/**
 * SchoolCheck India — Side-by-Side Compare Schools View (Max 3, Real GPS Haversine Distance)
 */

window.CompareView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);

  function render(state) {
    const allSchools = window.Store.getSchools();
    const selected = state.compareIds.map((id) => window.Store.getSchoolById(id)).filter(Boolean);
    const userPin = state.comparePincode || '110031';
    const matches = window.Directory.search(allSchools, '', { exclude: state.compareIds, limit: 100 });

    const rows = [
      {
        label: window.t('rating.title'),
        render: (s) => window.Ratings.badge(s.id)
      },
      {
        label: 'School registry ID & List',
        render: (s) => `<div class="font-mono font-bold text-navy-900">${esc(s.schoolId)}</div><div class="text-xs text-slate-500 mt-0.5">${esc(s.management)}</div>`
      },
      {
        label: 'State / District & Block',
        render: (s) => `<div class="font-semibold text-slate-800">${esc(s.state||'India')} • ${esc(s.district)}</div><div class="text-xs text-slate-500">Block / Zone ${esc(s.block||s.zone || '—')}</div>`
      },
      {
        label: 'Recognition Status',
        render: (s) => `${window.UI.recognitionBadge(s.recognition.status, true)}<div class="text-[11px] text-slate-500 mt-1">${s.recognition.validUntil ? `Valid: ${window.UI.formatDate(s.recognition.validUntil)}` : 'Expiry: Unverified'}</div>`
      },
      {
        label: 'Board Affiliation & SARAS',
        render: (s) => `<div class="font-bold ${s.board === 'CBSE' ? 'text-emerald-800' : 'text-slate-600'}">${esc(s.boardRaw || 'Unverified')}</div>${s.cbseSchoolCode ? `<div class="text-[11px] font-mono text-slate-500 mt-0.5">Code: ${esc(s.cbseSchoolCode)}</div>` : ''}${s.sarasUrl ? `<a href="${esc(s.sarasUrl)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-semibold text-navy-700 underline inline-block mt-0.5">Open SARAS Record</a>` : ''}`
      },
      {
        label: 'Head / Principal & Website',
        render: (s) => `<div class="text-xs font-semibold text-slate-800">${esc(s.principal || '—')}</div><div class="text-[11px] mt-0.5 break-all">${s.websiteUrl ? `<a href="${esc(s.websiteUrl)}" target="_blank" rel="noopener noreferrer" class="text-navy-700 underline">${esc(s.website)}</a>` : `<span class="text-slate-400">${esc(s.website || 'Not Listed')}</span>`}</div>`
      },
      {
        label: 'School Level / Gender / Shift',
        render: (s) => `<div class="font-semibold text-navy-900 text-xs">${esc(s.levelLabel || '—')}</div><div class="text-[11px] text-slate-500 mt-0.5">${esc(s.gender)} • ${esc(s.shift)}</div>`
      },
      {
        label: 'Legal & Court Cases',
        render: (s) => {
          const cases = s.legalCases || [];
          if (!cases.length && s.legalStatus === 'Unverified') return `<span class="text-xs text-slate-500 font-semibold">Unverified (Unknown)</span>`;
          if (!cases.length) return `<span class="text-xs text-emerald-700 font-semibold">0 Verified Cases</span>`;
          return `<span class="text-xs font-bold text-amber-800">${cases.length} Case(s)</span>`;
        }
      },
      {
        label: 'Child Safety & POCSO',
        render: (s) => {
          const st = s.safety?.pocsoStatus || 'Unverified';
          if (st === 'Alert' || (s.safety?.pocsoRecords || []).length) return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">Alert Record</span>`;
          if (st === 'Clear') return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800">Clear</span>`;
          return `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">Unverified</span>`;
        }
      },
      {
        label: 'School Fees',
        render: (s) => {
          const f = s.fees || {};
          if ((f.tuitionAnnual || 0) > 0) return `<div class="font-bold text-navy-900">${window.UI.formatINR(f.tuitionAnnual + (f.developmentAnnual || 0))}/yr</div>`;
          if (f.policyText && f.policyText !== 'Unverified') return `<div class="text-xs text-emerald-900 leading-snug">${esc(f.policyText)}</div>`;
          return `<span class="text-xs text-slate-500">Unverified</span>`;
        }
      },
      {
        label: 'Phone',
        render: (s) => `<span class="font-mono text-xs text-slate-700">${esc(s.phone)}</span>`
      },
      {
        label: 'Straight-line distance',
        render: (s) => {
          const dist = window.UI.estimateDistanceKm(userPin, s);
          const hubName = window.UI.DELHI_HUBS[userPin]?.name;
          return dist !== null
            ? `<div class="font-bold text-navy-900">~${dist} km</div><div class="text-[11px] text-slate-400">${hubName ? `GPS straight-line from ${esc(hubName)}` : `Est. from ${esc(userPin)}`}</div>`
            : `<span class="text-xs text-slate-400">PIN or school coordinates unavailable</span>`;
        }
      }
    ];

    return `
      <div class="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">Side-by-Side Matrix</div>
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-navy-900">${window.t('compare.title')}</h1>
            <p class="text-sm text-slate-600 mt-1 max-w-2xl">Compare up to 3 schools across registry ID, Management, Board Affiliation, Safety Status, Fees, and straight-line distance from a mapped PIN code.</p>
          </div>
          ${selected.length > 0 ? `<button type="button" id="compare-page-clear" class="self-start md:self-auto px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700">Clear Selection</button>` : ''}
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-5 mb-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div class="md:col-span-7 min-w-0">
            <label for="compare-add-select" class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Add School (${selected.length}/3 Selected)</label>
            <input id="compare-search" type="search" aria-label="${window.t('school.search')}" placeholder="${window.t('school.search')}" ${selected.length >= 3 ? 'disabled' : ''} class="mb-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select id="compare-add-select" ${selected.length >= 3 ? 'disabled' : ''} class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-navy-700 focus:outline-none disabled:opacity-60">
              <option value="">${selected.length >= 3 ? 'Max 3 selected — remove one to swap' : 'Select a school to compare...'}</option>
              ${matches.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (ID: ${esc(s.schoolId)} • ${esc(s.district)} • ${esc(s.management)})</option>`).join('')}
            </select>
            <p class="mt-1 text-xs text-slate-500" id="compare-search-count" role="status">Showing the first ${matches.length}. Search all ${allSchools.length.toLocaleString('en-IN')} records above.</p>
          </div>
          <div class="md:col-span-5 min-w-0">
            <label for="compare-pincode-input" class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Distance from Delhi Pincode</label>
            <div class="flex gap-2">
              <input id="compare-pincode-input" list="mapped-pins" type="text" inputmode="numeric" maxlength="6" value="${esc(userPin)}" placeholder="e.g. 110031, 110075" class="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono focus:border-navy-700 focus:outline-none" />
              <datalist id="mapped-pins">${Object.entries(window.UI.DELHI_HUBS).map(([pin, hub]) => `<option value="${pin}">${esc(hub.name)}</option>`).join('')}</datalist>
              <button type="button" id="compare-pincode-btn" class="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold shrink-0">Update</button>
            </div>
          </div>
        </div>

        ${selected.length === 0 ? `
          <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-card">
            <h3 class="font-display font-bold text-lg text-navy-900">Select schools to start comparing</h3>
            <p class="text-sm text-slate-500 mt-1">Click “Compare” on any school card from the school directory or pick from the dropdown above.</p>
            <button type="button" id="compare-quick-demo" class="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold">
              Compare 3 CBSE-Matched East Delhi Schools
            </button>
          </div>
        ` : `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table class="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50">
                  <th class="compare-sticky-col p-4 w-52 text-xs font-bold uppercase tracking-wider text-slate-500 align-bottom">Parameter</th>
                  ${selected.map((s) => `
                    <th class="p-4 align-top min-w-[210px] border-l border-slate-200">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <button type="button" data-action="open-school" data-id="${esc(s.id)}" class="font-display font-bold text-sm text-navy-900 hover:text-navy-600 text-left leading-snug">${esc(s.name)}</button>
                          <div class="text-xs font-normal text-slate-500 mt-0.5">${esc(s.district)} • Zone ${esc(s.zone)}</div>
                        </div>
                        <button type="button" data-action="toggle-compare" data-id="${esc(s.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"><i data-lucide="x" class="w-4 h-4"></i></button>
                      </div>
                    </th>
                  `).join('')}
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 text-sm">
                ${rows.map((row) => `
                  <tr class="hover:bg-slate-50/40">
                    <td class="compare-sticky-col p-4 text-xs font-bold text-slate-700 align-top">${esc(row.label)}</td>
                    ${selected.map((s) => `<td class="p-4 border-l border-slate-200 align-top">${row.render(s)}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <p class="text-[11px] text-slate-400 mt-3">* Straight-line GPS Haversine distance is calculated from real DoE latitude/longitude coordinates when your pincode matches a mapped Delhi hub.</p>
        `}
      </div>
    `;
  }

  return { render };
})();
