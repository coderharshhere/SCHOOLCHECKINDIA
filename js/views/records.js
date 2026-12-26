/**
 * SchoolCheck India — Delhi Public Records & Orders View (Reviewed 26 Dec 2026)
 * ---------------------------------------------------------------------------
 * Displays all 8 official sheets from the 20 Dec 2026 Delhi records review:
 *   1. Summary (exact counts + 4 critical disclosures)
 *   2. Child safety (23 POCSO + 4 Safety — STRICTLY ANONYMISED, ZERO school links!)
 *   3. Fee orders (982 rows across 7 sessions, searchable & paginated)
 *   4. Proceedings (14 court orders & news entries)
 *   5. CBSE history (47 inspections, notices & sanctions)
 *   6. Register (28 Disaffiliated + 1 Closed from CBSE SARAS)
 *   7. Fire safety (5 dated DFS rejection letters)
 *   8. Fee petitions (143 writ petitions in common judgment, 22 May 2026)
 *   9. Guidance (5 official safeguard circulars & POCSO Sec. 23)
 */

window.RecordsView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);
  const FO_PAGE_SIZE = 50;

  function orderTypeBadge(t) {
    if (t === 'Withdrawal') return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-800 border border-red-200">Withdrawal</span>`;
    if (t === 'No increase') return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">No Increase</span>`;
    if (t === 'Approval') return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">Approval</span>`;
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">Index Only</span>`;
  }

  function renderSummaryTab(data) {
    const c = data.meta.counts;
    const cards = [
      { tab: 'safety', label: 'Child Safety (Anonymised)', val: c.childSafetyTotal, sub: `${c.pocsoRecords} POCSO + ${c.otherSafetyRecords} Safety • No school links`, cls: 'border-red-200 bg-red-50/40', num: 'text-red-800' },
      { tab: 'fee-orders', label: 'DoE Fee Order Entries', val: c.feeOrdersTotal, sub: `${c.feeOrdersWithOutcome} with outcome • ${c.feeOrdersIndexOnly} index only`, cls: 'border-navy-200 bg-navy-50/40', num: 'text-navy-900' },
      { tab: 'proceedings', label: 'Court & News Entries', val: c.proceedings, sub: '8 share 28 Feb 2026 interim order', cls: 'border-amber-200 bg-amber-50/40', num: 'text-amber-800' },
      { tab: 'cbse-history', label: 'CBSE History Entries', val: c.cbseHistory, sub: 'Inspections, notices & sanctions', cls: 'border-sky-200 bg-sky-50/40', num: 'text-sky-800' },
      { tab: 'register', label: 'SARAS Disaffiliated / Closed', val: c.sarasDisaffiliated + c.sarasClosed, sub: `${c.sarasDisaffiliated} Disaffiliated • ${c.sarasClosed} Closed`, cls: 'border-red-200 bg-red-50/40', num: 'text-red-700' },
      { tab: 'fire', label: 'Fire Safety Letters (DFS)', val: c.fireSafetyLetters, sub: 'Dated refusals • Later status unverified', cls: 'border-amber-200 bg-amber-50/40', num: 'text-amber-700' },
      { tab: 'petitions', label: 'Fee Writ Petitions', val: c.feePetitions, sub: 'Common judgment dated 22 May 2026', cls: 'border-slate-200 bg-slate-50', num: 'text-navy-800' },
      { tab: 'guidance', label: 'Safety Rules & Guidance', val: c.guidance, sub: 'Circular 119, Order 154, POCSO Sec. 23', cls: 'border-emerald-200 bg-emerald-50/40', num: 'text-emerald-800' }
    ];

    return `
      <div class="space-y-6">
        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2 text-xs sm:text-sm text-amber-950">
          <div class="font-bold flex items-center gap-2"><i data-lucide="alert-triangle" class="w-4 h-4 text-amber-700"></i> Important Limits & Ethical Disclosures (Reviewed 20 Dec 2026)</div>
          <ul class="list-disc pl-5 space-y-1 text-xs leading-relaxed">
            ${(data.meta.summaryNotes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
          </ul>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${cards.map((k) => `
            <button type="button" data-records-tab="${k.tab}" class="text-left rounded-2xl border ${k.cls} p-5 shadow-card hover:shadow-cardHover transition-all">
              <div class="font-display font-extrabold text-3xl ${k.num}">${Number(k.val).toLocaleString('en-IN')}</div>
              <div class="font-bold text-sm text-navy-900 mt-1">${esc(k.label)}</div>
              <div class="text-[11px] text-slate-600 mt-1 leading-snug">${esc(k.sub)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderChildSafetyTab(data, state) {
    const filter = state.recordsSafetyFilter || 'All';
    const list = filter === 'All' ? data.childSafety : data.childSafety.filter((x) => x.category === filter);

    return `
      <div class="space-y-4">
        <div class="bg-red-50 border-2 border-red-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3 text-xs text-red-950">
          <i data-lucide="shield-alert" class="w-5 h-5 text-red-600 shrink-0 mt-0.5"></i>
          <div>
            <div class="font-bold text-sm text-red-900">Anonymised Delhi Records — Strictly Separate from School Profiles</div>
            <p class="mt-1 leading-relaxed">Under <strong>POCSO Act Section 23</strong> and the review guidelines, these ${data.childSafety.length} records (2013–2026) carry <strong>no school identifier and no external links</strong>. Do not attach or infer them against any school profile.</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          ${[['All', `All (${data.childSafety.length})`], ['POCSO', `POCSO (${data.meta.counts.pocsoRecords})`], ['Safety', `Other Safety (${data.meta.counts.otherSafetyRecords})`]].map(([v, lbl]) => `
            <button type="button" data-records-safety-filter="${v}" class="px-3.5 py-1.5 rounded-full font-semibold border ${filter === v ? 'bg-navy-800 text-white border-navy-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">${lbl}</button>
          `).join('')}
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table class="w-full min-w-[900px] text-left text-xs">
            <thead class="bg-navy-800 text-white text-[11px] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3">Source Date</th>
                <th class="px-3 py-3">Category</th>
                <th class="px-3 py-3">Stage</th>
                <th class="px-3 py-3">Issue & Reported Action</th>
                <th class="px-3 py-3">Source (Publisher)</th>
                <th class="px-4 py-3">Unresolved Question</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${list.map((r) => `
                <tr class="hover:bg-slate-50/60">
                  <td class="px-4 py-3 whitespace-nowrap font-semibold text-slate-700 align-top">${esc(r.date)}</td>
                  <td class="px-3 py-3 align-top">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${r.category === 'POCSO' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}">${esc(r.category)}</span>
                  </td>
                  <td class="px-3 py-3 font-semibold text-navy-900 align-top">${esc(r.stage)}</td>
                  <td class="px-3 py-3 align-top max-w-sm">
                    <div class="font-bold text-slate-900">${esc(r.issue)}</div>
                    <p class="text-slate-600 mt-0.5 leading-relaxed">${esc(r.action)}</p>
                  </td>
                  <td class="px-3 py-3 text-slate-600 align-top">${esc(r.source)}</td>
                  <td class="px-4 py-3 text-slate-500 italic align-top">${esc(r.unresolved)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFeeOrdersTab(data, state) {
    const q = (state.recordsFeeSearch || '').trim().toLowerCase();
    const session = state.recordsFeeSession || 'All';
    const otype = state.recordsFeeType || 'All';

    const filtered = data.feeOrders.filter((fo) => {
      if (session !== 'All' && fo[2] !== session) return false;
      if (otype !== 'All' && fo[3] !== otype) return false;
      if (q) {
        if (!`${fo[0]} ${fo[1]} ${fo[2]} ${fo[3]} ${fo[4]}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / FO_PAGE_SIZE));
    const page = Math.max(1, Math.min(Number(state.recordsFeePage) || 1, totalPages));
    const startIdx = (page - 1) * FO_PAGE_SIZE;
    const shown = filtered.slice(startIdx, startIdx + FO_PAGE_SIZE);

    return `
      <div class="space-y-4">
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <input id="records-fee-search" type="text" value="${esc(state.recordsFeeSearch || '')}" placeholder="Search Fee Orders by School Name, DoE School ID (e.g. 1002268)..." class="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm focus:border-navy-700 focus:bg-white focus:outline-none" />
          <select id="records-fee-session" class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
            <option value="All" ${session === 'All' ? 'selected' : ''}>All 7 Sessions</option>
            ${(data.meta.feeOrderSessions || []).map((s) => `<option value="${esc(s)}" ${session === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
          <select id="records-fee-type" class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
            <option value="All" ${otype === 'All' ? 'selected' : ''}>All Order Types</option>
            ${['Withdrawal', 'No increase', 'Approval', 'Index only'].map((t) => `<option value="${t}" ${otype === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div class="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Showing <strong class="text-navy-900">${filtered.length ? startIdx + 1 : 0}–${Math.min(startIdx + FO_PAGE_SIZE, filtered.length)}</strong> of <strong class="text-navy-900">${filtered.length}</strong> orders</span>
            <span class="px-2 py-0.5 rounded bg-slate-100 font-semibold">Page ${page} / ${totalPages}</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[880px] text-left text-xs">
              <thead class="bg-navy-800 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th class="px-4 py-3">School Name</th>
                  <th class="px-3 py-3">DoE ID</th>
                  <th class="px-3 py-3">Session</th>
                  <th class="px-3 py-3">Order Type</th>
                  <th class="px-3 py-3">Finding / Limit</th>
                  <th class="px-4 py-3 text-right">Links</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${shown.map((fo) => {
                  const hasProfile = !!window.Store.getSchoolById(`dl-${fo[1]}`);
                  return `
                    <tr class="hover:bg-slate-50/70">
                      <td class="px-4 py-2.5 font-bold text-navy-900">
                        ${hasProfile ? `<button type="button" data-action="open-school" data-id="dl-${esc(fo[1])}" class="text-left hover:underline">${esc(fo[0])}</button>` : esc(fo[0])}
                      </td>
                      <td class="px-3 py-2.5 font-mono text-slate-700">${esc(fo[1])}</td>
                      <td class="px-3 py-2.5 whitespace-nowrap font-semibold text-slate-700">${esc(fo[2])}</td>
                      <td class="px-3 py-2.5 whitespace-nowrap">${orderTypeBadge(fo[3])}</td>
                      <td class="px-3 py-2.5 text-slate-600 max-w-sm">${esc(fo[4])}</td>
                      <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                        ${fo[6] ? `<a href="${esc(fo[6])}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-700 hover:underline">Index</a>` : ''}
                        ${fo[7] ? `<a href="${esc(fo[7])}" target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-700 hover:underline">PDF</a>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ${totalPages > 1 ? `
            <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-center gap-2 text-xs">
              <button type="button" data-records-fee-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border bg-white font-semibold disabled:opacity-40">‹ Prev</button>
              <span class="px-3 py-1.5 rounded-lg bg-navy-800 text-white font-bold">Page ${page} of ${totalPages}</span>
              <button type="button" data-records-fee-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border bg-white font-semibold disabled:opacity-40">Next ›</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderProceedingsTab(data) {
    return `
      <div class="space-y-4">
        <div class="bg-slate-100 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700">
          <strong>Note:</strong> A petitioner may be challenging an order. A petition does not establish wrongdoing. Eight petitions share one common interim order dated 28 Feb 2026.
        </div>
        <div class="grid grid-cols-1 gap-4">
          ${data.proceedings.map((p) => `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-5 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-navy-50 text-navy-800 border border-navy-200">${esc(p.issue)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">${esc(p.stage)}</span>
                </div>
                <span class="text-xs font-mono font-semibold text-slate-500">${esc(p.date)}</span>
              </div>
              <h4 class="font-display font-bold text-base text-navy-900">${esc(p.scope)}</h4>
              <div class="text-xs font-mono text-slate-600">${esc(p.caseRef)}</div>
              <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">${esc(p.order)}</p>
              <p class="text-[11px] text-slate-500 italic bg-slate-50 rounded-lg p-2.5 border border-slate-100"><strong>Limits:</strong> ${esc(p.limits)}</p>
              <div class="flex flex-wrap gap-3 pt-1 text-xs">
                ${p.sourceUrl ? `<a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-bold text-navy-700 hover:underline">Read Source <i data-lucide="external-link" class="w-3 h-3"></i></a>` : ''}
                ${p.updateUrl ? `<a href="${esc(p.updateUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">Follow-up <i data-lucide="external-link" class="w-3 h-3"></i></a>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderCbseHistoryTab(data, state) {
    const act = state.recordsCbseAction || 'All';
    const list = act === 'All' ? data.cbseHistory : data.cbseHistory.filter((x) => x.actionThen === act);
    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5 text-xs">
            ${['All', 'Disaffiliation', 'Downgrade', 'Show cause', 'Inspection'].map((v) => `
              <button type="button" data-records-cbse-action="${v}" class="px-3 py-1.5 rounded-full font-semibold border ${act === v ? 'bg-navy-800 text-white border-navy-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">${v}</button>
            `).join('')}
          </div>
          <span class="text-xs text-slate-500">${list.length} entries</span>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table class="w-full min-w-[920px] text-left text-xs">
            <thead class="bg-navy-800 text-white text-[11px] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3">School & Location</th>
                <th class="px-3 py-3">CBSE No.</th>
                <th class="px-3 py-3">Date / Action</th>
                <th class="px-3 py-3">SARAS Now</th>
                <th class="px-3 py-3">Meaning & Later Updates</th>
                <th class="px-4 py-3 text-right">Sources</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${list.map((r) => `
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 align-top max-w-xs">
                    <div class="font-bold text-navy-900">${esc(r.school)}</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">${esc(r.location)}</div>
                    <span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${r.matchBasis === 'Official number' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${esc(r.matchBasis)}</span>
                  </td>
                  <td class="px-3 py-3 font-mono font-semibold text-slate-800 align-top">${esc(r.affNo || '—')}</td>
                  <td class="px-3 py-3 align-top whitespace-nowrap">
                    <div class="font-semibold text-slate-700">${esc(r.date)}</div>
                    <span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${r.actionThen === 'Disaffiliation' ? 'bg-red-100 text-red-800' : r.actionThen === 'Show cause' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}">${esc(r.actionThen)}</span>
                  </td>
                  <td class="px-3 py-3 align-top font-semibold ${r.sarasLookup === 'Disaffiliated' ? 'text-red-700' : 'text-slate-700'}">${esc(r.sarasLookup)}</td>
                  <td class="px-3 py-3 align-top text-slate-600 max-w-sm leading-relaxed">${esc(r.meaning)}</td>
                  <td class="px-4 py-3 align-top text-right whitespace-nowrap space-y-1">
                    ${r.sourceUrl ? `<div><a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-navy-700 hover:underline">${esc(r.sourceLabel || 'Source')}</a></div>` : ''}
                    ${r.secondUrl ? `<div><a href="${esc(r.secondUrl)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-sky-700 hover:underline">${esc(r.secondLabel || 'Source 2')}</a></div>` : ''}
                    ${r.courtUrl ? `<div><a href="${esc(r.courtUrl)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-emerald-700 hover:underline">${esc(r.courtLabel || 'Court')}</a></div>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderRegisterTab(data, state) {
    const stFilter = state?.recordsRegisterState || 'All';
    const mpReg = (window.MP_REGISTER || []).map((r) => ({
      school: r.name,
      affNo: r.affNo,
      status: r.registerStatus || 'Disaffiliated',
      district: r.district,
      level: r.levelOrStatus || '—',
      profileUrl: r.url || '',
      directoryUrl: window.MP_META?.directoryUrl || 'https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport',
      stateCode: 'MP',
      stateName: 'Madhya Pradesh'
    }));
    const dlReg = (data.register || []).map((r) => ({ ...r, stateCode: 'DL', stateName: 'NCT of Delhi' }));
    const combined = [...dlReg, ...mpReg];
    const shown = stFilter === 'All' ? combined : combined.filter((r) => r.stateCode === stFilter);

    return `
      <div class="space-y-4">
        <div class="bg-slate-100 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700">
          <strong>SARAS Status Register (Delhi + Madhya Pradesh):</strong> The register gives no reason here. A board status alone does not establish a school closure or a crime. Demonstration rows were excluded and state names matched exactly.
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          ${[
            ['All', `All States (${combined.length})`],
            ['DL', `NCT of Delhi (${dlReg.length})`],
            ['MP', `Madhya Pradesh (${mpReg.length})`]
          ].map(([code, lbl]) => `
            <button type="button" data-records-reg-state="${code}" class="px-3.5 py-1.5 rounded-full font-semibold border ${stFilter === code ? 'bg-navy-800 text-white border-navy-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">${lbl}</button>
          `).join('')}
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table class="w-full min-w-[820px] text-left text-xs">
            <thead class="bg-navy-800 text-white text-[11px] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3">School Name</th>
                <th class="px-3 py-3">State</th>
                <th class="px-3 py-3">CBSE No.</th>
                <th class="px-3 py-3">SARAS Status</th>
                <th class="px-3 py-3">District</th>
                <th class="px-3 py-3">Level on File</th>
                <th class="px-4 py-3 text-right">Official Links</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${shown.map((r) => `
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-2.5 font-bold text-navy-900">${esc(r.school)}</td>
                  <td class="px-3 py-2.5"><span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">${esc(r.stateCode)}</span></td>
                  <td class="px-3 py-2.5 font-mono text-slate-800">${esc(r.affNo)}</td>
                  <td class="px-3 py-2.5">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'Closed' ? 'bg-slate-800 text-white' : 'bg-red-100 text-red-800'}">${esc(r.status)}</span>
                  </td>
                  <td class="px-3 py-2.5 text-slate-700">${esc(r.district)}</td>
                  <td class="px-3 py-2.5 text-slate-600">${esc(r.level)}</td>
                  <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                    ${r.profileUrl ? `<a href="${esc(r.profileUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-navy-700 hover:underline">SARAS Detail</a>` : ''}
                    ${r.directoryUrl ? `<a href="${esc(r.directoryUrl)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-slate-600 hover:underline">Register</a>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFireTab(data) {
    return `
      <div class="space-y-4">
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950">
          <strong>Important:</strong> These dated Delhi Fire Service letters relate to specific applications. Later rectifications or renewed certificates have not been established.
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${data.fireSafety.map((f) => `
            <div class="bg-white rounded-2xl border border-amber-200 shadow-card p-5 space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h4 class="font-display font-bold text-base text-navy-900">${esc(f.school)}</h4>
                  <div class="text-xs text-slate-500">${esc(f.location)}</div>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 whitespace-nowrap">${esc(f.date)}</span>
              </div>
              <div class="text-xs font-bold text-red-700">${esc(f.decision)}</div>
              <p class="text-xs text-slate-700 leading-relaxed">${esc(f.observations)}</p>
              <p class="text-[11px] text-slate-500 italic">${esc(f.laterStatus)}</p>
              ${f.sourceUrl ? `<a href="${esc(f.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-bold text-navy-700 hover:underline">Open DFS Letter PDF <i data-lucide="external-link" class="w-3 h-3"></i></a>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderPetitionsTab(data, state) {
    const q = (state.recordsPetitionSearch || '').trim().toLowerCase();
    const list = q ? data.feePetitions.filter((p) => `${p[0]} ${p[1]} ${p[4]}`.toLowerCase().includes(q)) : data.feePetitions;
    return `
      <div class="space-y-4">
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-4 flex flex-wrap items-center justify-between gap-3">
          <input id="records-petition-search" type="text" value="${esc(state.recordsPetitionSearch || '')}" placeholder="Search Writ Petition no. (e.g. 7481/2017)..." class="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm" />
          ${data.meta.commonJudgmentUrl ? `<a href="${esc(data.meta.commonJudgmentUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-bold"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> Open Common Judgment (22 May 2026)</a>` : ''}
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div class="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-navy-800 text-white text-[11px] uppercase sticky top-0">
                <tr><th class="px-4 py-2.5">Writ Petition</th><th class="px-3 py-2.5">Role</th><th class="px-3 py-2.5">Decision Date</th><th class="px-3 py-2.5">Disposition</th><th class="px-4 py-2.5">Petitioner</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${list.map((p) => `
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-2 font-mono font-bold text-navy-900">${esc(p[0])}</td>
                    <td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${p[1] === 'Lead' ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600'}">${esc(p[1])}</span></td>
                    <td class="px-3 py-2 text-slate-700">${esc(p[2])}</td>
                    <td class="px-3 py-2 text-slate-600">${esc(p[3])}</td>
                    <td class="px-4 py-2 text-slate-600">${esc(p[4])}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderGuidanceTab(data) {
    return `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${data.guidance.map((g) => `
          <div class="bg-white rounded-2xl border border-emerald-200 shadow-card p-5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="font-display font-bold text-base text-navy-900">${esc(g.authority)}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">${esc(g.dateOrLaw)}</span>
            </div>
            <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">${esc(g.scope)}</p>
            ${g.url ? `<a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-bold text-navy-700 hover:underline">Open Official Document <i data-lucide="external-link" class="w-3 h-3"></i></a>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function render(state) {
    const data = window.DELHI_RECORDS;
    if (!data) {
      return `<div class="max-w-3xl mx-auto p-12 text-center text-slate-500">Public records dataset not loaded.</div>`;
    }
    const tab = state.recordsTab || 'national';
    const c = data.meta.counts;
    const tabs = [
      ['national', 'All India Records', 'globe'],
      ['summary', 'Delhi Summary', 'layout-dashboard'],
      ['fee-orders', `Fee Orders (${c.feeOrdersTotal})`, 'indian-rupee'],
      ['proceedings', `Court Orders (${c.proceedings})`, 'gavel'],
      ['cbse-history', `CBSE History (${c.cbseHistory})`, 'history'],
      ['register', `Delhi / MP Register (${c.sarasDisaffiliated + c.sarasClosed + (window.MP_REGISTER?.length || 0)})`, 'ban'],
      ['fire', `Fire Safety (${c.fireSafetyLetters})`, 'flame'],
      ['safety', `Child Safety Anon. (${c.childSafetyTotal})`, 'shield-alert'],
      ['petitions', `Fee Petitions (${c.feePetitions})`, 'file-text'],
      ['guidance', `Guidance (${c.guidance})`, 'book-open']
    ];

    return `
      <div class="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="bg-navy-900 text-white rounded-3xl p-6 sm:p-7 mb-6 shadow-panel">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-emerald-300 mb-2">
            <i data-lucide="shield-check" class="w-3.5 h-3.5"></i> Reviewed 26 Dec 2026
          </div>
          <h1 class="font-display font-extrabold text-2xl sm:text-3xl">All India Public Records, Court Cases & FIR Reports</h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">Search national court cases, reported FIRs, CBSE affiliation actions and the full Indian SARAS register. Existing Delhi fee orders, judgments, notices and anonymised safety records remain in their separate tabs.</p>
        </div>

        <div class="flex items-center gap-1 border-b border-slate-200 mb-6 overflow-x-auto no-scrollbar">
          ${tabs.map(([id, lbl, icon]) => `
            <button type="button" data-records-tab="${id}" class="profile-tab ${tab === id ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-3.5 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
              <i data-lucide="${icon}" class="w-4 h-4 ${id === 'safety' ? 'text-red-600' : ''}"></i>
              <span>${esc(lbl)}</span>
            </button>
          `).join('')}
        </div>

        <div>
          ${tab === 'national' ? window.NationalRecords.render()
            : tab === 'summary' ? renderSummaryTab(data)
            : tab === 'safety' ? renderChildSafetyTab(data, state)
            : tab === 'fee-orders' ? renderFeeOrdersTab(data, state)
            : tab === 'proceedings' ? renderProceedingsTab(data)
            : tab === 'cbse-history' ? renderCbseHistoryTab(data, state)
            : tab === 'register' ? renderRegisterTab(data, state)
            : tab === 'fire' ? renderFireTab(data)
            : tab === 'petitions' ? renderPetitionsTab(data, state)
            : renderGuidanceTab(data)}
        </div>
      </div>
    `;
  }

  return { render };
})();
