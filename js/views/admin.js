/**
 * SchoolCheck India — Super Admin Command Center
 * Full control over all 7,846 Delhi schools (6,338 DoE + 2,256 CBSE SARAS):
 *   - Browse & paginate ALL records with multi-filters & search
 *   - Multi-select bulk status updates, bulk CSV export & bulk delete (with Trash/Restore)
 *   - Tabbed Full-Field School Editor (Identity, CBSE SARAS, Recognition, Safety Checklist + Notes, Fees)
 *   - Legal & POCSO Log with searchable school picker across all 7,846 schools + Delete
 *   - Parent Tip-Off Queue with filters, approve/publish, hold, reject & delete
 *   - Audit Trail (Modified Overrides, Custom Schools, Trash Bin with Restore)
 *   - Data Tools (Full/Filtered CSV Export, JSON Backup/Restore, Bulk CSV Updater)
 */

window.AdminView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);

  function getAdminFilteredSchools(state) {
    const allSchools = window.Store.getSchools();
    const aq = (state?.adminSearch || '').trim().toLowerCase();
    const af = state?.adminFilters || {};
    return allSchools.filter((s) => {
      if (aq) {
        const hay = `${s.name} ${s.sarasName || ''} ${s.schoolId} ${s.udiseCode} ${s.affiliationCode || ''} ${s.cbseSchoolCode || ''} ${s.principal || ''} ${s.phone || ''} ${s.district} ${s.sarasDistrict || ''} ${s.management} ${s.pincode} ${s.address}`.toLowerCase();
        if (!hay.includes(aq)) return false;
      }
      if (af.district && af.district !== 'All' && s.district !== af.district) return false;
      if (af.management && af.management !== 'All' && s.management !== af.management) return false;
      if (af.source && af.source !== 'All') {
        if (af.source === 'CBSE' && s.board !== 'CBSE') return false;
        if (af.source === 'MATCHED' && !(s.sarasListed && !s.isSarasOnly)) return false;
        if (af.source === 'SARAS_ONLY' && !s.isSarasOnly) return false;
        if (af.source === 'DOE_ONLY' && (s.isSarasOnly || s.sarasListed)) return false;
      }
      if (af.recStatus && af.recStatus !== 'All') {
        if ((s.recognition?.status || 'Listed (Expiry Unverified)') !== af.recStatus) return false;
      }
      if (af.pocso && af.pocso !== 'All') {
        if ((s.safety?.pocsoStatus || 'Unverified') !== af.pocso) return false;
      }
      if (af.editState && af.editState !== 'All') {
        if (af.editState === 'MODIFIED' && !window.Store.isOverridden(s.id)) return false;
        if (af.editState === 'CUSTOM' && !window.Store.isCustomSchool(s.id)) return false;
      }
      return true;
    });
  }

  function renderLogin() {
    const isFb = window.Store.getMode() === 'firebase';
    const demos = window.Store.getDemoAccounts();

    return `
      <div class="view-enter max-w-md mx-auto px-4 py-14">
        <div class="bg-white rounded-3xl border border-slate-200 shadow-panel p-7 sm:p-8">
          <div class="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center mb-4">
            <i data-lucide="shield-check" class="w-6 h-6 text-emerald-400"></i>
          </div>
          <h1 class="font-display font-extrabold text-2xl text-navy-900">Super Admin Panel Login</h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Sign in via ${isFb ? 'Firebase Authentication' : 'Local Super Admin Demo Auth'} to view, edit, bulk-update, import/export, and manage all 7,846 Delhi school records.</p>

          <form id="admin-login-form" class="mt-6 space-y-4">
            <div>
              <label for="admin-email" class="block text-xs font-bold text-slate-700 mb-1">Official Email</label>
              <input id="admin-email" type="email" required placeholder="admin@schoolcheck.gov.in" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none" />
            </div>
            <div>
              <label for="admin-password" class="block text-xs font-bold text-slate-700 mb-1">Password</label>
              <input id="admin-password" type="password" required placeholder="••••••••" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none" />
            </div>
            <div id="admin-login-error" class="hidden rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800 font-medium"></div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm shadow-sm transition-colors">
              Sign In to Super Admin Panel
            </button>
          </form>

          ${!isFb ? `
            <div class="mt-6 pt-5 border-t border-slate-200">
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">One-Click Demo Credentials</div>
              <div class="space-y-2">
                ${demos.map((d) => `
                  <button type="button" data-demo-fill-email="${esc(d.email)}" data-demo-fill-pass="${esc(d.password)}" class="w-full text-left rounded-xl border border-slate-200 bg-slate-50 hover:bg-navy-50 hover:border-navy-200 px-3.5 py-2.5 transition-colors">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-navy-900">${esc(d.title)}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${d.role === 'admin' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${d.role === 'admin' ? 'SUPER ADMIN' : esc(d.role)}</span>
                    </div>
                    <div class="text-[11px] font-mono text-slate-500 mt-0.5">${esc(d.email)} / ${esc(d.password)}</div>
                  </button>
                `).join('')}
              </div>
              <p class="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 mt-3 leading-relaxed">
                <strong>Local Mode Note:</strong> Edits save in your browser storage. Enable Firebase in <code>js/firebase-config.js</code> for live multi-user cloud admin security.
              </p>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderSchoolsTab(user, state) {
    const allSchools = window.Store.getSchools();
    const filtered = getAdminFilteredSchools(state);
    const pageSize = Number(state.adminPageSize) || 25;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.max(1, Math.min(Number(state.adminPage) || 1, totalPages));
    const startIdx = (page - 1) * pageSize;
    const shown = filtered.slice(startIdx, startIdx + pageSize);
    const selectedSet = new Set(state.adminSelectedIds || []);
    const allShownSelected = shown.length > 0 && shown.every((s) => selectedSet.has(s.id));
    const isAdmin = user.role === 'admin';
    const af = state.adminFilters || {};

    // Dynamic dropdown options
    const distSet = new Set();
    const mgmtSet = new Set();
    for (let i = 0; i < allSchools.length; i++) {
      if (allSchools[i].district) distSet.add(allSchools[i].district);
      if (allSchools[i].management) mgmtSet.add(allSchools[i].management);
    }
    const districts = Array.from(distSet).sort();
    const managements = Array.from(mgmtSet).sort();

    return `
      <div class="space-y-4">
        <!-- Multi-Filter Command Bar -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="relative flex-1 max-w-xl">
              <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input id="admin-school-search" type="text" value="${esc(state?.adminSearch || '')}" placeholder="Search ALL ${allSchools.length.toLocaleString('en-IN')} schools: Name, DoE ID, Aff. No., Code, Principal, Phone, Pin..." class="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs sm:text-sm focus:border-navy-700 focus:bg-white focus:outline-none" />
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="admin-reset-filters-btn" class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700">Reset Filters</button>
              <button type="button" id="admin-export-filtered-csv-btn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5"></i> Export CSV (${filtered.length.toLocaleString('en-IN')})
              </button>
              <button type="button" id="admin-add-school-btn" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold shadow-sm">
                <i data-lucide="plus" class="w-4 h-4"></i> Add New School
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <select data-admin-filter="district" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.district || af.district === 'All' ? 'selected' : ''}>All Districts</option>
              ${districts.map((d) => `<option value="${esc(d)}" ${af.district === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
            </select>
            <select data-admin-filter="management" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.management || af.management === 'All' ? 'selected' : ''}>All Lists / Mgmt</option>
              ${managements.map((m) => `<option value="${esc(m)}" ${af.management === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
            </select>
            <select data-admin-filter="source" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.source || af.source === 'All' ? 'selected' : ''}>All Sources</option>
              <option value="CBSE" ${af.source === 'CBSE' ? 'selected' : ''}>All CBSE</option>
              <option value="MATCHED" ${af.source === 'MATCHED' ? 'selected' : ''}>DoE + SARAS Matched</option>
              <option value="SARAS_ONLY" ${af.source === 'SARAS_ONLY' ? 'selected' : ''}>SARAS Only</option>
              <option value="DOE_ONLY" ${af.source === 'DOE_ONLY' ? 'selected' : ''}>DoE Only (No SARAS)</option>
            </select>
            <select data-admin-filter="recStatus" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.recStatus || af.recStatus === 'All' ? 'selected' : ''}>Any Recognition</option>
              <option value="Listed (Expiry Unverified)" ${af.recStatus === 'Listed (Expiry Unverified)' ? 'selected' : ''}>Expiry Unverified</option>
              <option value="Recognized" ${af.recStatus === 'Recognized' ? 'selected' : ''}>Recognized</option>
              <option value="Pending / Under Review" ${af.recStatus === 'Pending / Under Review' ? 'selected' : ''}>Pending / Review</option>
              <option value="Expired" ${af.recStatus === 'Expired' ? 'selected' : ''}>Expired</option>
            </select>
            <select data-admin-filter="pocso" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.pocso || af.pocso === 'All' ? 'selected' : ''}>Any Safety/POCSO</option>
              <option value="Unverified" ${af.pocso === 'Unverified' ? 'selected' : ''}>Unverified</option>
              <option value="Clear" ${af.pocso === 'Clear' ? 'selected' : ''}>Clear</option>
              <option value="Alert" ${af.pocso === 'Alert' ? 'selected' : ''}>Alert</option>
            </select>
            <select data-admin-filter="editState" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 focus:border-navy-600 focus:outline-none">
              <option value="All" ${!af.editState || af.editState === 'All' ? 'selected' : ''}>All Records</option>
              <option value="MODIFIED" ${af.editState === 'MODIFIED' ? 'selected' : ''}>Modified by Admin</option>
              <option value="CUSTOM" ${af.editState === 'CUSTOM' ? 'selected' : ''}>Custom Added</option>
            </select>
          </div>
        </div>

        <!-- Bulk Action Bar (shows when rows selected) -->
        ${selectedSet.size > 0 ? `
          <div class="bg-navy-900 text-white rounded-2xl px-5 py-3 shadow-panel flex flex-wrap items-center justify-between gap-3 text-xs">
            <div class="flex items-center gap-2 font-bold">
              <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white">${selectedSet.size} selected</span>
              <span class="text-slate-300">Bulk Actions:</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select id="bulk-action-select" class="rounded-lg bg-white text-slate-900 px-3 py-1.5 font-semibold focus:outline-none">
                <option value="">Choose bulk action...</option>
                <option value="rec:Recognized">Mark Recognition → Recognized</option>
                <option value="rec:Pending / Under Review">Mark Recognition → Pending / Review</option>
                <option value="rec:Expired">Mark Recognition → Expired</option>
                <option value="rec:Listed (Expiry Unverified)">Mark Recognition → Expiry Unverified</option>
                <option value="pocso:Clear">Mark POCSO → Clear</option>
                <option value="pocso:Unverified">Mark POCSO → Unverified</option>
                <option value="pocso:Alert">Mark POCSO → Alert</option>
                <option value="legal:Verified">Mark Legal → Verified (0 cases)</option>
                <option value="export">Export Selected to CSV</option>
                ${isAdmin ? '<option value="delete">Move Selected to Trash</option>' : ''}
              </select>
              <button type="button" id="bulk-apply-btn" class="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold">Apply</button>
              <button type="button" id="bulk-clear-btn" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold">Clear</button>
            </div>
          </div>
        ` : ''}

        <!-- Schools Table -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div class="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              Showing <strong class="text-navy-900">${filtered.length ? startIdx + 1 : 0}–${Math.min(startIdx + pageSize, filtered.length)}</strong> of <strong class="text-navy-900">${filtered.length.toLocaleString('en-IN')}</strong> matching schools
            </div>
            <div class="flex items-center gap-2">
              <label for="admin-page-size" class="text-slate-500">Rows:</label>
              <select id="admin-page-size" class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-800">
                ${[25, 50, 100].map((n) => `<option value="${n}" ${pageSize === n ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
              <span class="px-2 py-1 rounded bg-slate-100 font-semibold text-slate-700">Page ${page} / ${totalPages}</span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[920px] text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-4 py-3 w-10">
                    <input type="checkbox" id="admin-select-all-page" ${allShownSelected ? 'checked' : ''} class="rounded border-slate-300 text-navy-800" aria-label="Select all on page" />
                  </th>
                  <th class="px-3 py-3">School Name & District</th>
                  <th class="px-3 py-3">DoE / UDISE+ / CBSE</th>
                  <th class="px-3 py-3">Recognition</th>
                  <th class="px-3 py-3">Legal / POCSO</th>
                  <th class="px-3 py-3">Fees</th>
                  <th class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${shown.length === 0 ? `
                  <tr><td colspan="7" class="p-10 text-center text-slate-500">No schools match your current filters.</td></tr>
                ` : shown.map((s) => {
                  const hasPocso = window.UI.hasSafetyAlert(s);
                  const isMod = window.Store.isOverridden(s.id);
                  const isCustom = window.Store.isCustomSchool(s.id);
                  const checked = selectedSet.has(s.id);
                  return `
                    <tr class="hover:bg-slate-50/80 ${checked ? 'bg-navy-50/50' : ''}">
                      <td class="px-4 py-3">
                        <input type="checkbox" data-admin-row-check="${esc(s.id)}" ${checked ? 'checked' : ''} class="rounded border-slate-300 text-navy-800" />
                      </td>
                      <td class="px-3 py-3 max-w-[260px]">
                        <div class="flex items-start gap-1.5 flex-wrap">
                          <button type="button" data-action="open-school" data-id="${esc(s.id)}" class="font-bold text-navy-900 hover:underline text-left leading-snug">${esc(s.name)}</button>
                          ${isMod ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">Edited</span>` : ''}
                          ${isCustom ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-bold uppercase">Custom</span>` : ''}
                        </div>
                        <div class="text-[11px] text-slate-500 mt-0.5 truncate">${esc(s.district)}${s.zone ? ` • Z-${esc(s.zone)}` : ''} • ${esc(s.management)}</div>
                        ${s.principal ? `<div class="text-[10px] text-slate-400 truncate">Head: ${esc(s.principal)}</div>` : ''}
                      </td>
                      <td class="px-3 py-3 font-mono text-[11px]">
                        <div class="text-slate-800 font-semibold">${esc(s.schoolId)}</div>
                        ${s.sarasListed ? `<div class="text-emerald-700 font-bold">Aff: ${esc(s.affiliationCode)} ${s.cbseSchoolCode ? `(${esc(s.cbseSchoolCode)})` : ''}</div>` : `<div class="text-slate-500">${esc(s.udiseCode)}</div>`}
                      </td>
                      <td class="px-3 py-3">
                        ${window.UI.recognitionBadge(s.recognition.status, true)}
                        <div class="text-[10px] mt-1 ${s.recognition.validUntil && window.UI.isExpiredDate(s.recognition.validUntil) ? 'text-red-700 font-semibold' : 'text-slate-500'}">${s.recognition.validUntil ? `Until ${window.UI.formatDate(s.recognition.validUntil)}` : 'Expiry Unverified'}</div>
                      </td>
                      <td class="px-3 py-3">
                        ${hasPocso
                          ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">POCSO Alert</span>`
                          : s.safety?.pocsoStatus === 'Clear'
                          ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800">Clear</span>`
                          : `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">Unverified</span>`}
                        <div class="text-[10px] text-slate-500 mt-0.5">${(s.legalCases || []).length} legal case(s)</div>
                      </td>
                      <td class="px-3 py-3 text-[11px]">
                        ${(s.fees?.tuitionAnnual || 0) > 0
                          ? `<span class="font-bold text-navy-900">${window.UI.formatINR(s.fees.tuitionAnnual + (s.fees.developmentAnnual || 0))}/yr</span>`
                          : `<span class="text-slate-500">${esc(s.fees?.status || 'Unverified')}</span>`}
                      </td>
                      <td class="px-4 py-3 text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                          <button type="button" data-admin-edit-school="${esc(s.id)}" title="Full Edit" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-[11px] font-semibold">
                            <i data-lucide="pencil" class="w-3 h-3"></i> Edit
                          </button>
                          <button type="button" data-admin-quick-legal="${esc(s.id)}" title="Log Legal Case" class="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200">
                            <i data-lucide="gavel" class="w-3.5 h-3.5"></i>
                          </button>
                          <button type="button" data-admin-quick-pocso="${esc(s.id)}" title="Log POCSO / Safety" class="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200">
                            <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i>
                          </button>
                          ${isMod && isAdmin ? `<button type="button" data-admin-revert-school="${esc(s.id)}" title="Revert to Official Record" class="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600"><i data-lucide="undo-2" class="w-3.5 h-3.5"></i></button>` : ''}
                          ${isAdmin ? `<button type="button" data-admin-delete-school="${esc(s.id)}" title="Move to Trash" class="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          ${totalPages > 1 ? `
            <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div class="text-slate-500">Jump to any of the ${filtered.length.toLocaleString('en-IN')} schools across ${totalPages} pages.</div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" data-admin-page-nav="1" ${page <= 1 ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold disabled:opacity-40">« First</button>
                <button type="button" data-admin-page-nav="${page - 1}" ${page <= 1 ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold disabled:opacity-40">‹ Prev</button>
                <input id="admin-page-jump" type="number" min="1" max="${totalPages}" value="${page}" class="w-16 text-center rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold text-navy-900" aria-label="Jump to page" />
                <button type="button" data-admin-page-nav="${page + 1}" ${page >= totalPages ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold disabled:opacity-40">Next ›</button>
                <button type="button" data-admin-page-nav="${totalPages}" ${page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold disabled:opacity-40">Last »</button>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderCasesTab() {
    const schools = window.Store.getSchools();
    const legalRows = [];
    const pocsoRows = [];
    schools.forEach((s) => {
      (s.legalCases || []).forEach((c) => legalRows.push({ schoolId: s.id, schoolName: s.name, ...c }));
      (s.safety?.pocsoRecords || []).forEach((p) => pocsoRows.push({ schoolId: s.id, schoolName: s.name, ...p }));
    });

    return `
      <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-card">
          <div>
            <h3 class="font-display font-bold text-base text-navy-900">Verified Legal, Court & POCSO Disclosures</h3>
            <p class="text-xs text-slate-500">Search & log official records for <strong>any of the ${schools.length.toLocaleString('en-IN')} Delhi schools</strong>. Updates appear live on the public Report Card.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="admin-add-legal-btn" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">
              <i data-lucide="gavel" class="w-3.5 h-3.5"></i> Log Legal Case
            </button>
            <button type="button" id="admin-add-pocso-btn" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold">
              <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i> Log POCSO Record
            </button>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-red-200 shadow-card overflow-hidden">
          <div class="px-6 py-3.5 bg-red-50 border-b border-red-200 font-display font-bold text-sm text-red-900 flex items-center gap-2">
            <i data-lucide="shield-alert" class="w-4 h-4 text-red-600"></i>
            POCSO & Child Safety Records (${pocsoRows.length})
          </div>
          ${pocsoRows.length === 0 ? `<div class="p-6 text-xs text-slate-500">No POCSO records logged yet.</div>` : `
            <div class="divide-y divide-slate-100">
              ${pocsoRows.map((p) => `
                <div class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <button type="button" data-action="open-school" data-id="${esc(p.schoolId)}" class="font-bold text-sm text-navy-900 hover:underline">${esc(p.schoolName)}</button>
                      <span class="text-xs font-mono text-red-700 font-semibold">${esc(p.caseRef)} • ${window.UI.formatDate(p.date)}</span>
                    </div>
                    <div class="text-xs font-semibold text-red-800 mt-1">${esc(p.category)} — ${esc(p.status)} (${esc(p.roleInvolved)})</div>
                    <p class="text-xs text-slate-600 mt-1">${esc(p.summary)}</p>
                  </div>
                  <button type="button" data-delete-pocso="${esc(p.id)}" data-pocso-school="${esc(p.schoolId)}" class="shrink-0 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Delete</button>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div class="px-6 py-3.5 bg-slate-50 border-b border-slate-200 font-display font-bold text-sm text-navy-900 flex items-center gap-2">
            <i data-lucide="gavel" class="w-4 h-4 text-navy-700"></i>
            Legal, Fee & Affiliation Disputes (${legalRows.length})
          </div>
          ${legalRows.length === 0 ? `<div class="p-6 text-xs text-slate-500">No legal cases logged yet.</div>` : `
            <div class="divide-y divide-slate-100">
              ${legalRows.map((c) => `
                <div class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <button type="button" data-action="open-school" data-id="${esc(c.schoolId)}" class="font-bold text-sm text-navy-900 hover:underline">${esc(c.schoolName)}</button>
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-navy-50 text-navy-800 border border-navy-200">${esc(c.type)}</span>
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${c.status === 'Ongoing' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-700'}">${esc(c.status)}</span>
                    </div>
                    <div class="text-xs font-semibold text-slate-800">${esc(c.title)}</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">${esc(c.court)} • Ref: <span class="font-mono">${esc(c.referenceNo)}</span> • ${window.UI.formatDate(c.date)}</div>
                  </div>
                  <div class="shrink-0 flex items-center gap-2">
                    <button type="button" data-toggle-case-status="${esc(c.id)}" data-case-school="${esc(c.schoolId)}" data-case-next="${c.status === 'Ongoing' ? 'Closed' : 'Ongoing'}" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700">
                      Mark ${c.status === 'Ongoing' ? 'Closed' : 'Ongoing'}
                    </button>
                    <button type="button" data-delete-case="${esc(c.id)}" data-case-school="${esc(c.schoolId)}" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Delete</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderReportsTab(state) {
    const allReports = window.Store.getReports();
    const filter = state.adminReportFilter || 'All';
    const reports = filter === 'All' ? allReports : allReports.filter((r) => r.status === filter);

    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-base text-navy-900">Parent Tip-Off Review Queue (${reports.length} / ${allReports.length})</h3>
            <p class="text-xs text-slate-500">Keep reports private. A separate public summary is optional for verified non-safety reports.</p>
          </div>
          <div class="flex flex-wrap gap-1.5 text-xs">
            ${['All', 'Under Verification', 'Verified', 'Rejected'].map((st) => `
              <button type="button" data-admin-report-filter="${st}" class="px-3 py-1.5 rounded-full font-semibold border ${filter === st ? 'bg-navy-800 text-white border-navy-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${st}</button>
            `).join('')}
          </div>
        </div>
        ${reports.length === 0 ? `<div class="p-8 text-center text-sm text-slate-500">No reports in this category yet.</div>` : `
          <div class="divide-y divide-slate-100">
            ${reports.map((r) => {
              const badge = r.status === 'Verified'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : r.status === 'Rejected'
                ? 'bg-slate-100 text-slate-700 border-slate-200'
                : 'bg-amber-50 text-amber-800 border-amber-200';
              return `
                <div class="p-5 sm:p-6 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-mono font-bold text-xs text-navy-900">${esc(r.id)}</span>
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge}">${esc(r.status)}</span>
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-navy-50 text-navy-800">${esc(r.category)}</span>
                    </div>
                    <span class="text-xs text-slate-400">Submitted ${window.UI.formatDate(r.submittedAt)}</span>
                  </div>
                  <div>
                    <div class="font-bold text-sm text-navy-900">${esc(r.schoolName)}</div>
                    <p class="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">${esc(r.description)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                    <span><strong>Reporter:</strong> ${esc(r.reporterName)} ${r.anonymous ? '(Anonymous)' : `• ${esc(r.reporterContact)}`}</span>
                    ${r.evidenceFileName ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium"><i data-lucide="paperclip" class="w-3 h-3"></i>${esc(r.evidenceFileName)}</span>` : ''}
                  </div>
                  ${/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(r.evidencePreview)
                    ? `<img src="${esc(r.evidencePreview)}" alt="Submitted evidence preview" class="h-24 w-auto rounded-lg border border-slate-200 object-cover" />`
                    : /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(r.evidencePreview)
                    ? `<a class="underline text-sm" href="${esc(r.evidencePreview)}" download="evidence.pdf">Download attached PDF</a>` : ''}
                  <div class="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                    <div class="text-xs text-slate-500"><strong>Note:</strong> ${esc(r.adminNote || '—')}</div>
                    <div class="flex flex-wrap gap-2">
                      <button type="button" data-review-report="${esc(r.id)}" data-review-action="Verified" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                        <i data-lucide="check" class="w-3.5 h-3.5"></i> Verify
                      </button>
                      <button type="button" data-review-report="${esc(r.id)}" data-review-action="Under Verification" class="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold">Hold</button>
                      <button type="button" data-review-report="${esc(r.id)}" data-review-action="Rejected" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 text-xs font-semibold">Reject</button>
                      ${window.Store.getCurrentUser()?.role === 'admin' ? `<button type="button" data-delete-report="${esc(r.id)}" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Delete</button>` : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  function renderAuditTab() {
    const stats = window.Store.getAdminStats();
    const overrideRows = stats.overrideIds.map((id) => ({ id, data: stats.overridesMap[id] }));

    return `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Modified Overrides -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 class="font-display font-bold text-sm text-navy-900">Admin-Edited School Overrides (${overrideRows.length})</h3>
              <p class="text-[11px] text-slate-500">Click Revert to restore the original official DoE / CBSE SARAS snapshot.</p>
            </div>
          </div>
          ${overrideRows.length === 0 ? `<div class="p-8 text-center text-xs text-slate-500">No schools modified yet.</div>` : `
            <div class="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              ${overrideRows.map(({ id, data }) => `
                <div class="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div class="min-w-0">
                    <button type="button" data-admin-edit-school="${esc(id)}" class="font-bold text-navy-900 hover:underline truncate block">${esc(data?.name || id)}</button>
                    <div class="text-[11px] text-slate-500">ID: ${esc(data?.schoolId || id)} • ${esc(data?.recognition?.status || '')} • ${esc(data?.lastVerified || '')}</div>
                  </div>
                  ${window.Store.getCurrentUser()?.role === 'admin' ? `<button type="button" data-admin-revert-school="${esc(id)}" class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold">
                    <i data-lucide="undo-2" class="w-3 h-3"></i> Revert
                  </button>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- Trash Bin (Deleted Schools) -->
        <div class="bg-white rounded-2xl border border-red-200 shadow-card overflow-hidden">
          <div class="px-5 py-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
            <div>
              <h3 class="font-display font-bold text-sm text-red-900">Trash Bin — Deleted Schools (${stats.deletedList.length})</h3>
              <p class="text-[11px] text-red-700">Official records deleted in Admin are safely hidden here and can be restored anytime.</p>
            </div>
          </div>
          ${stats.deletedList.length === 0 ? `<div class="p-8 text-center text-xs text-slate-500">Trash bin is empty.</div>` : `
            <div class="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              ${stats.deletedList.map((item) => `
                <div class="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div class="min-w-0">
                    <div class="font-bold text-slate-800 truncate">${esc(item.name)}</div>
                    <div class="text-[11px] text-slate-500">${esc(item.schoolId)} • ${esc(item.source)}</div>
                  </div>
                  ${window.Store.getCurrentUser()?.role === 'admin' ? `<button type="button" data-admin-restore-school="${esc(item.id)}" class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold">
                    <i data-lucide="rotate-ccw" class="w-3 h-3"></i> Restore
                  </button>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderDataToolsTab() {
    const allCount = window.Store.getSchools().length;
    const stats = window.Store.getAdminStats();
    return `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Export Tools -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"><i data-lucide="download" class="w-5 h-5"></i></div>
            <div>
              <h3 class="font-display font-bold text-base text-navy-900">Export Data & Full Backup</h3>
              <p class="text-xs text-slate-500">Download Excel-ready CSV spreadsheets or full JSON backup of all admin edits.</p>
            </div>
          </div>
          <div class="space-y-2.5 pt-2">
            <button type="button" id="admin-export-all-csv-btn" class="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
              <span class="inline-flex items-center gap-2"><i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Download ALL ${allCount.toLocaleString('en-IN')} Schools (CSV for Excel)</span>
              <span>.CSV</span>
            </button>
            <button type="button" id="admin-export-json-tab-btn" class="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold shadow-sm">
              <span class="inline-flex items-center gap-2"><i data-lucide="database" class="w-4 h-4"></i> Download Edits & Reports Backup (${stats.overrideCount} edits, ${stats.customCount} custom)</span>
              <span>.JSON</span>
            </button>
          </div>
        </div>

        <!-- Import Backup JSON -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center"><i data-lucide="upload" class="w-5 h-5"></i></div>
            <div>
              <h3 class="font-display font-bold text-base text-navy-900">Restore / Import JSON Backup (local demo only)</h3>
              <p class="text-xs text-slate-500">Merge a previously exported <code>schoolcheck-india-backup-*.json</code> file back into the panel.</p>
            </div>
          </div>
          <input ${window.Store.getMode() !== 'local' ? 'disabled title="Local demo only"' : ''} id="admin-import-json-input"  type="file" accept=".json,application/json" class="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-navy-800 file:text-white file:font-semibold hover:file:bg-navy-700 cursor-pointer" />
          <div id="admin-import-status" class="hidden text-xs rounded-xl p-3 border"></div>
        </div>

        <!-- Bulk CSV Updater -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4 lg:col-span-2">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"><i data-lucide="table-properties" class="w-5 h-5"></i></div>
              <div>
                <h3 class="font-display font-bold text-base text-navy-900">Bulk CSV Updater (Update Hundreds of Schools in 1 Click)</h3>
                <p class="text-xs text-slate-500">Upload a CSV matching by <code>schoolId</code> (e.g., <code>1001153</code> or <code>SARAS-2730009</code>) or <code>affiliationCode</code> (e.g., <code>2730078</code>).</p>
              </div>
            </div>
            <button type="button" id="admin-download-template-csv-btn" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-navy-900">Download Sample CSV Template</button>
          </div>
          <p class="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-slate-700 overflow-x-auto">
            Supported columns: schoolId, affiliationCode, recognitionStatus, validUntil, legalStatus, pocsoStatus, feeStatus, tuitionAnnual, developmentAnnual, transportAnnual, principal, phone, website
          </p>
          <input id="admin-bulk-csv-input" type="file" accept=".csv,text/csv" class="block w-full max-w-md text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-amber-600 file:text-white file:font-semibold hover:file:bg-amber-700 cursor-pointer" />
          <div id="admin-bulk-csv-status" class="hidden text-xs rounded-xl p-3 border"></div>
        </div>
      </div>
    `;
  }

  function openSchoolEditorModal(school = null) {
    const isNew = !school;
    const s = school || {
      id: '',
      schoolId: '',
      name: '',
      shortName: '',
      udiseCode: '',
      city: 'Delhi',
      state: 'NCT of Delhi',
      district: 'East',
      zone: '',
      mcdZone: '',
      management: 'DOE Unaided',
      area: '',
      pincode: '',
      address: '',
      phone: '',
      gender: 'Co-ed',
      shift: 'Morning',
      lat: null,
      lng: null,
      established: '—',
      board: 'Unverified',
      affiliationCode: '',
      cbseSchoolCode: '',
      sarasSno: '',
      sarasDistrict: '',
      sarasLevel: '',
      sarasUrl: '',
      principal: '',
      website: '',
      recognition: {
        status: 'Listed (Expiry Unverified)',
        registrationNumber: '',
        validUntil: '',
        educationAct: 'Delhi School Education Act & Rules (DSEAR), 1973',
        authority: 'Delhi DoE / Edudel',
        acceptingAdmissionsWithIssue: false
      },
      levels: ['Nursery/Pre-Primary', 'Primary'],
      levelLabel: 'Sr. Secondary',
      approvedClasses: '',
      advertisedClasses: '',
      unapprovedClassAlert: false,
      alertNote: '',
      legalStatus: 'Unverified',
      legalCases: [],
      safety: {
        pocsoStatus: 'Unverified',
        pocsoRecords: [],
        checklist: {
          cctv: { status: 'Unverified', note: '' },
          policeVerification: { status: 'Unverified', note: '' },
          fireNoc: { status: 'Unverified', note: '' },
          buildingSafety: { status: 'Unverified', note: '' },
          femaleAttendant: { status: 'Unverified', note: '' },
          poshCommittee: { status: 'Unverified', note: '' }
        }
      },
      fees: {
        status: 'Unverified',
        tuitionAnnual: 0,
        developmentAnnual: 0,
        transportAnnual: 0,
        policyText: 'Unverified',
        booksUniformPolicy: '',
        feeRegulationNote: ''
      },
      academics: {
        studentTeacherRatio: '—',
        boardPassRateX: 'Unverified',
        boardPassRateXII: 'Unverified',
        avgScoreXII: 'Unverified',
        totalStudents: 0,
        totalTeachers: 0
      },
      verifiedTips: []
    };

    const meta = window.UI.checklistMeta();
    const html = `
      <form id="school-editor-form" data-school-id="${esc(s.id)}" class="p-5 sm:p-7 space-y-5">
        <div class="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 class="font-display font-bold text-lg text-navy-900">${isNew ? 'Add New School Record' : 'Super Admin — Full School Editor'}</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">${isNew ? 'Create a custom school entry' : `Editing ID: ${esc(s.schoolId || s.id)} • ${s.isSarasOnly ? 'SARAS Only' : s.sarasListed ? 'DoE + SARAS Matched' : 'DoE Directory'}`}</p>
          </div>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>

        <!-- Editor Inner Tabs -->
        <div class="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2 text-xs">
          ${[
            ['identity', '1. Identity & DoE'],
            ['cbse', '2. CBSE SARAS'],
            ['recognition', '3. Recognition & Flags'],
            ['safety', '4. Safety & POCSO'],
            ['fees', '5. Fees & Academics']
          ].map(([id, lbl], i) => `
            <button type="button" data-editor-tab="${id}" class="editor-tab-btn px-3 py-1.5 rounded-lg font-semibold ${i === 0 ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${lbl}</button>
          `).join('')}
        </div>

        <!-- Panel 1: Identity & DoE -->
        <div data-editor-panel="identity" class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">School Full Name *</label>
            <input name="name" required value="${esc(s.name)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">DoE School ID / Registry Ref</label>
            <input name="schoolId" value="${esc(s.schoolId || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">UDISE+ Code</label>
            <input name="udiseCode" value="${esc(s.udiseCode || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Management List</label>
            <input name="management" value="${esc(s.management || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">District</label>
            <input name="district" value="${esc(s.district || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Zone</label>
            <input name="zone" value="${esc(s.zone || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">MCD Zone</label>
            <input name="mcdZone" value="${esc(s.mcdZone || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Full Address</label>
            <textarea name="address" rows="2" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">${esc(s.address || '')}</textarea>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Pincode</label>
            <input name="pincode" maxlength="6" value="${esc(s.pincode || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Phone</label>
            <input name="phone" value="${esc(s.phone || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Level Label</label>
            <input name="levelLabel" value="${esc(s.levelLabel || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Gender</label>
              <select name="gender" class="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
                ${['Co-ed', 'Boys', 'Girls', 'Not Listed'].map((g) => `<option value="${g}" ${s.gender === g ? 'selected' : ''}>${g}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Shift</label>
              <select name="shift" class="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
                ${['Morning', 'Evening', 'General', 'Not Listed'].map((sh) => `<option value="${sh}" ${s.shift === sh ? 'selected' : ''}>${sh}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Latitude (GPS)</label>
            <input name="lat" type="text" value="${s.lat !== null && s.lat !== undefined ? esc(s.lat) : ''}" placeholder="28.6315" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Longitude (GPS)</label>
            <input name="lng" type="text" value="${s.lng !== null && s.lng !== undefined ? esc(s.lng) : ''}" placeholder="77.2167" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
        </div>

        <!-- Panel 2: CBSE SARAS -->
        <div data-editor-panel="cbse" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Affiliated Board</label>
            <select name="board" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              ${['Unverified', 'CBSE', 'ICSE', 'State Board', 'IB'].map((b) => `<option value="${b}" ${s.board === b ? 'selected' : ''}>${b}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Affiliation No.</label>
            <input name="affiliationCode" value="${esc(s.affiliationCode || '')}" placeholder="e.g. 2730078" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">CBSE School Code</label>
            <input name="cbseSchoolCode" value="${esc(s.cbseSchoolCode || '')}" placeholder="e.g. 85114" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">SARAS S.No.</label>
            <input name="sarasSno" value="${esc(s.sarasSno || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Head / Principal</label>
            <input name="principal" value="${esc(s.principal || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Website</label>
            <input name="website" value="${esc(s.website && s.website !== 'Not Listed' ? s.website : '')}" placeholder="https://www.example.edu.in" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Official SARAS Link URL</label>
            <input name="sarasUrl" value="${esc(s.sarasUrl || '')}" placeholder="https://saras.cbse.gov.in/..." class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
          </div>
        </div>

        <!-- Panel 3: Recognition & Flags -->
        <div data-editor-panel="recognition" class="hidden space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Recognition Status *</label>
              <select name="recStatus" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                ${['Listed (Expiry Unverified)', 'Recognized', 'Pending / Under Review', 'Expired'].map((st) => `<option value="${st}" ${s.recognition?.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Valid Until Date</label>
              <input name="validUntil" type="date" value="${esc(s.recognition?.validUntil || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Registration Number</label>
              <input name="regNumber" value="${esc(s.recognition?.registrationNumber || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Legal Status</label>
              <select name="legalStatus" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                ${['Unverified', 'Verified'].map((v) => `<option value="${v}" ${s.legalStatus === v ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Approved Classes</label>
              <input name="approvedClasses" value="${esc(s.approvedClasses || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Advertised Classes</label>
              <input name="advertisedClasses" value="${esc(s.advertisedClasses || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div class="flex flex-wrap gap-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <label class="inline-flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
              <input type="checkbox" name="acceptingWithIssue" ${s.recognition?.acceptingAdmissionsWithIssue ? 'checked' : ''} class="rounded text-red-600" />
              Accepting admissions despite expired/pending recognition
            </label>
            <label class="inline-flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
              <input type="checkbox" name="unapprovedAlert" ${s.unapprovedClassAlert ? 'checked' : ''} class="rounded text-amber-600" />
              Flag unapproved class levels
            </label>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Public Alert / Officer Note</label>
            <textarea name="alertNote" rows="2" placeholder="Optional warning banner text displayed on the public Report Card..." class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">${esc(s.alertNote || '')}</textarea>
          </div>
        </div>

        <!-- Panel 4: Safety & POCSO -->
        <div data-editor-panel="safety" class="hidden space-y-3 text-xs">
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-bold text-navy-900">Overall POCSO / Child Safety Record Status</div>
              <div class="text-[11px] text-slate-500">Keep "Unverified" unless officially verified from public/legal filings.</div>
            </div>
            <select name="pocsoStatus" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-sm">
              ${['Unverified', 'Clear', 'Alert'].map((v) => `<option value="${v}" ${(s.safety?.pocsoStatus || 'Unverified') === v ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div class="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            ${meta.map((item) => {
              const cur = s.safety?.checklist?.[item.key] || { status: 'Unverified', note: '' };
              return `
                <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-slate-800">${esc(item.label)}</span>
                    <select name="chk_${item.key}" class="rounded border border-slate-300 bg-white px-2 py-1 font-semibold">
                      ${['Unverified', 'Verified', 'Partial', 'Expired', 'Missing'].map((v) => `<option value="${v}" ${cur.status === v ? 'selected' : ''}>${v}</option>`).join('')}
                    </select>
                  </div>
                  <input name="chknote_${item.key}" value="${esc(cur.note || '')}" placeholder="Evidence note / NOC validity date..." class="w-full rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px]" />
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Panel 5: Fees & Academics -->
        <div data-editor-panel="fees" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Fee Status</label>
            <select name="feeStatus" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              ${['Unverified', 'Policy Listed', 'Verified'].map((v) => `<option value="${v}" ${(s.fees?.status || 'Unverified') === v ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Student-Teacher Ratio</label>
            <input name="str" value="${esc(s.academics?.studentTeacherRatio || '—')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Annual Tuition Fee (₹)</label>
            <input name="tuitionAnnual" type="number" value="${esc(s.fees?.tuitionAnnual || 0)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Annual Dev Fee (₹)</label>
            <input name="developmentAnnual" type="number" value="${esc(s.fees?.developmentAnnual || 0)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Annual Transport Fee (₹)</label>
            <input name="transportAnnual" type="number" value="${esc(s.fees?.transportAnnual || 0)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Class X Pass %</label>
              <input name="boardPassRateX" value="${esc(s.academics?.boardPassRateX || 'Unverified')}" class="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Class XII Pass %</label>
              <input name="boardPassRateXII" value="${esc(s.academics?.boardPassRateXII || 'Unverified')}" class="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            </div>
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Fee Policy Text (System / Prospectus)</label>
            <input name="policyText" value="${esc(s.fees?.policyText || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Books & Uniform Policy</label>
            <input name="booksUniformPolicy" value="${esc(s.fees?.booksUniformPolicy || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block font-bold text-slate-700 mb-1">Fee Regulation Note</label>
            <input name="feeRegulationNote" value="${esc(s.fees?.feeRegulationNote || '')}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-slate-200">
          <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" class="px-6 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold shadow-sm">${isNew ? 'Create School Record' : 'Save All Changes'}</button>
        </div>
      </form>
    `;
    window.UI.openModal(html, 'max-w-3xl');
  }

  function renderSchoolPickerField(preselectedId = '') {
    const pre = preselectedId ? window.Store.getSchoolById(preselectedId) : null;
    return `
      <div class="relative">
        <label class="block font-bold text-slate-700 mb-1">School (Search all 7,846 Delhi schools) *</label>
        <input type="hidden" name="schoolId" id="modal-school-id-hidden" value="${esc(pre?.id || '')}" required />
        <input type="text" id="modal-school-picker-input" value="${pre ? esc(`${pre.name} (${pre.schoolId})`) : ''}" placeholder="Type School Name, DoE ID, or CBSE Affiliation No..." autocomplete="off" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none" />
        <div id="modal-school-picker-results" class="hidden absolute left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-panel max-h-48 overflow-y-auto z-50"></div>
      </div>
    `;
  }

  function openLegalModal(preselectedId = '') {
    const html = `
      <form id="legal-case-form" class="p-6 space-y-4 text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-display font-bold text-lg text-navy-900">Log Verified Legal / Court Case</h3>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        ${renderSchoolPickerField(preselectedId)}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Case Type *</label>
            <select name="type" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option>Fee Dispute</option>
              <option>Land/Affiliation Issue</option>
              <option>Regulatory Violation</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Current Status *</label>
            <select name="status" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option>Ongoing</option>
              <option>Closed</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Case Title *</label>
          <input name="title" required placeholder="e.g. Fee Regulation Non-Compliance Order" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Court / Authority *</label>
            <input name="court" required placeholder="Delhi High Court / DFRC" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Reference No. *</label>
            <input name="referenceNo" required placeholder="WP-C/2026/..." class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Filing Date *</label>
            <input name="date" type="date" required value="${new Date().toISOString().slice(0, 10)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Official Summary *</label>
          <textarea name="summary" rows="3" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Cancel</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">Save Legal Case</button>
        </div>
      </form>
    `;
    window.UI.openModal(html);
  }

  function openPocsoModal(preselectedId = '') {
    const html = `
      <form id="pocso-record-form" class="p-6 space-y-4 text-xs">
        <div class="flex items-center justify-between border-b border-red-200 pb-3">
          <h3 class="font-display font-bold text-lg text-red-900 flex items-center gap-2"><i data-lucide="shield-alert" class="w-5 h-5 text-red-600"></i> Log Verified POCSO / Safety Record</h3>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <p class="bg-red-50 border border-red-200 rounded-lg p-3 text-red-800">Strictly cite official public filings, court cause lists, or NCPCR/DCPCR orders. Never disclose victim identity.</p>
        ${renderSchoolPickerField(preselectedId)}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Official Case Ref / FIR *</label>
            <input name="caseRef" required placeholder="FIR/Order Ref" class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Date *</label>
            <input name="date" type="date" required value="${new Date().toISOString().slice(0, 10)}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Category & Section *</label>
          <input name="category" required value="POCSO Act — Safety / Reporting Inquiry" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Status *</label>
            <input name="status" required value="Inquiry Underway" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Role Involved *</label>
            <input name="roleInvolved" required placeholder="e.g. Contractual Staff" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Factual Summary *</label>
          <textarea name="summary" rows="3" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Official Source Disclosure *</label>
          <input name="source" required placeholder="e.g. Special Court Public Cause List" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Cancel</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold">Log Safety Record</button>
        </div>
      </form>
    `;
    window.UI.openModal(html);
  }

  function render(state) {
    const user = window.Store.getCurrentUser();
    if (window.Store.getMode() === 'offline') {
      return '<p class="p-8 text-center">Staff sign-in is offline. Reload to reconnect to Firebase.</p>';
    }
    if (!user) return renderLogin();

    const schools = window.Store.getSchools();
    const reports = window.Store.getReports();
    const stats = window.Store.getAdminStats();
    const pendingReports = reports.filter((r) => r.status === 'Under Verification').length;
    const activeCases = schools.reduce((sum, s) => sum + (s.legalCases || []).filter((c) => c.status === 'Ongoing').length, 0);
    const cbseCount = schools.filter((s) => s.board === 'CBSE').length;
    const tab = state.adminTab || 'schools';
    const isFb = window.Store.getMode() === 'firebase';

    return `
      <div class="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <!-- Super Admin Command Header -->
        <div class="bg-navy-900 text-white rounded-3xl p-6 sm:p-7 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-panel">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-1.5">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">${user.role === 'admin' ? 'SUPER ADMIN' : esc(user.role)}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${isFb ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30' : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'}">${isFb ? 'Firebase Cloud Sync' : 'Local Browser Storage'}</span>
              <span class="text-xs text-slate-300">${esc(user.name)} (${esc(user.email)})</span>
            </div>
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl">Super Admin Command Center</h1>
            <p class="text-xs sm:text-sm text-slate-300 mt-1">View, search, edit, bulk-update, audit, import & export all ${schools.length.toLocaleString('en-IN')} Delhi school records.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="admin-export-btn" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="download" class="w-3.5 h-3.5"></i> Backup JSON
            </button>
            ${!isFb ? `
              <button type="button" id="admin-reset-demo-btn" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30 text-xs font-semibold inline-flex items-center gap-1.5">
                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> Reset Edits
              </button>
            ` : ''}
            <button type="button" id="admin-logout-btn" class="px-3.5 py-2 rounded-xl bg-white text-navy-900 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5">
              <i data-lucide="log-out" class="w-3.5 h-3.5"></i> Sign Out
            </button>
          </div>
        </div>

        <!-- KPI Strip -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">Total Schools</div>
            <div class="font-display font-extrabold text-xl text-navy-900 mt-0.5">${schools.length.toLocaleString('en-IN')}</div>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">CBSE Records</div>
            <div class="font-display font-extrabold text-xl text-emerald-700 mt-0.5">${cbseCount.toLocaleString('en-IN')}</div>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">Admin Edited</div>
            <div class="font-display font-extrabold text-xl text-amber-600 mt-0.5">${stats.overrideCount}</div>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">Trash Bin</div>
            <div class="font-display font-extrabold text-xl text-red-600 mt-0.5">${stats.deletedCount}</div>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">Ongoing Cases</div>
            <div class="font-display font-extrabold text-xl text-navy-900 mt-0.5">${activeCases}</div>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <div class="text-[11px] font-medium text-slate-500">Pending Tips</div>
            <div class="font-display font-extrabold text-xl text-sky-700 mt-0.5">${pendingReports}</div>
          </div>
        </div>

        <!-- Super Admin Tabs -->
        <div class="flex items-center gap-1 border-b border-slate-200 mb-6 overflow-x-auto no-scrollbar">
          <button type="button" data-admin-tab="schools" class="profile-tab ${tab === 'schools' ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-4 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
            <i data-lucide="school" class="w-4 h-4"></i> All Schools (${schools.length.toLocaleString('en-IN')})
          </button>
          <button type="button" data-admin-tab="cases" class="profile-tab ${tab === 'cases' ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-4 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
            <i data-lucide="gavel" class="w-4 h-4"></i> Legal & POCSO
          </button>
          <button type="button" data-admin-tab="reports" class="profile-tab ${tab === 'reports' ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-4 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
            <i data-lucide="inbox" class="w-4 h-4"></i> Tip-Off Queue
            ${pendingReports ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">${pendingReports}</span>` : ''}
          </button>
          <button type="button" data-admin-tab="audit" class="profile-tab ${tab === 'audit' ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-4 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
            <i data-lucide="history" class="w-4 h-4"></i> Edits & Trash (${stats.overrideCount + stats.deletedCount})
          </button>
          <button type="button" data-admin-tab="tools" class="profile-tab ${tab === 'tools' ? 'active font-bold text-navy-900' : 'text-slate-500 font-semibold'} px-4 py-3 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
            <i data-lucide="database" class="w-4 h-4"></i> Bulk CSV / Backup
          </button>
        </div>

        <div>
          ${tab === 'schools' ? renderSchoolsTab(user, state)
            : tab === 'cases' ? renderCasesTab()
            : tab === 'reports' ? renderReportsTab(state)
            : tab === 'audit' ? renderAuditTab()
            : renderDataToolsTab()}
        </div>
      </div>
    `;
  }

  return { render, getAdminFilteredSchools, openSchoolEditorModal, openLegalModal, openPocsoModal };
})();
