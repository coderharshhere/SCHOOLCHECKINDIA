/**
 * SchoolCheck India — Parent Tip-Off & Issue Report View
 */

window.ReportView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);

  function renderLookupResult(report) {
    if (!report) return '';
    if (report === 'NOT_FOUND') {
      return `
        <div class="mt-3 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 flex items-center gap-2">
          <i data-lucide="search-x" class="w-4 h-4 shrink-0"></i>
          <span>No status found. Check the ID. Demo reports are available only in the browser that saved them.</span>
        </div>
      `;
    }
    const statusCls = report.status === 'Verified'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : report.status === 'Rejected'
      ? 'bg-slate-100 text-slate-700 border-slate-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';
    return `
      <div class="mt-3 rounded-xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono font-bold break-all text-xs text-navy-900">${esc(report.id)}</span>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusCls}">${esc(report.status)}</span>
        </div>
      </div>
    `;
  }

  function render(state) {
    const schools = window.Store.getSchools();
    const demo = window.Store.getMode() === 'local';
    const offline = window.Store.getMode() === 'offline';
    const preselectedId = state.reportSchoolId || '';
    const lastReport = state.lastSubmittedReport;

    return `
      <div class="view-enter max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="max-w-3xl mb-8">
          <div class="text-xs font-bold uppercase tracking-wider text-amber-700 mb-1.5 flex items-center gap-1.5">
            <i data-lucide="flag" class="w-3.5 h-3.5"></i>
            <span>${window.t('report.eyebrow')}</span>
          </div>
          <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-navy-900">${window.t('report.title')}</h1>
          <p class="text-sm text-slate-600 mt-2 leading-relaxed">${offline ? 'Reporting is offline. Please reload to reconnect.' : window.t(demo ? 'report.local' : 'report.subtitle')}</p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <!-- Left: Submission Form -->
          <div class="lg:col-span-8 min-w-0">
            ${lastReport ? `
              <div class="mb-6 rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-6 shadow-card">
                <div class="flex items-start gap-3.5">
                  <div class="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <i data-lucide="check-circle-2" class="w-5 h-5"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <h3 class="font-display font-bold text-lg text-emerald-950">${demo ? 'Demo report saved on this browser' : 'Report submitted for verification'}</h3>
                    <p class="text-sm text-emerald-900 mt-1">${demo ? window.t('report.local') : 'Keep this ID private. Use it to check your report status.'}</p>
                    <div class="mt-3 flex flex-wrap items-center gap-3">
                      <div class="max-w-full bg-white border border-emerald-200 rounded-xl px-4 py-2">
                        <div class="text-[10px] font-bold uppercase text-slate-400">Your Tracking ID</div>
                        <div class="font-mono font-extrabold text-sm break-all text-navy-900">${esc(lastReport.id)}</div>
                      </div>
                      <button type="button" id="dismiss-submitted-banner" class="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">Submit Another Report</button>
                      <a href="#admin" data-nav="admin" class="text-xs font-bold text-emerald-800 underline underline-offset-2">View in Admin Queue →</a>
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}

            <form id="parent-report-form" class="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-5">
              <!-- School Picker (Fast Searchable Input for 6,338 Delhi Schools) -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="rep-school-select" class="block text-xs font-bold text-slate-700 mb-1.5">Select school *</label>
                  <input type="search" id="rep-search" aria-label="${window.t('school.search')}" placeholder="${window.t('school.search')}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm mb-2" />
                  <select id="rep-school-select" required class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-navy-700 focus:bg-white focus:outline-none">
                    <option value="">Choose a listed school...</option>
                    ${(() => {
                      const pre = preselectedId ? window.Store.getSchoolById(preselectedId) : null;
                      const list = schools.slice(0, 120);
                      if (pre && !list.some((x) => x.id === pre.id)) list.unshift(pre);
                      return list.map((s) => `<option value="${esc(s.id)}" ${preselectedId === s.id ? 'selected' : ''}>${esc(s.name)} (ID: ${esc(s.schoolId)})</option>`).join('');
                    })()}
                    <option value="__other__">+ Unlisted school</option>
                  </select>
                  <p class="mt-1 text-xs text-slate-500" id="rep-search-count" role="status">Search all ${schools.length.toLocaleString('en-IN')} records above.</p>
                </div>

                <div>
                  <label for="rep-category" class="block text-xs font-bold text-slate-700 mb-1.5">Issue Category *</label>
                  <select id="rep-category" required class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-navy-700 focus:bg-white focus:outline-none">
                    <option value="Unverified Admissions">Unverified / Expired-Recognition Admissions</option>
                    <option value="Hidden / Excess Fees">Hidden or Excess Fee Demand</option>
                    <option value="Unapproved Classes">Unapproved Class Levels (e.g., IX–X / XI–XII)</option>
                    <option value="Child Safety / POCSO Concern">Child Safety / POCSO Compliance Concern</option>
                    <option value="Fake Affiliation Claim">Fake Board Affiliation Claim</option>
                    <option value="Infrastructure / Fire Safety">Infrastructure / Fire / Bus Safety Issue</option>
                  </select>
                </div>
              </div>

              <div id="rep-other-school-wrap" class="hidden">
                <label for="rep-other-school" class="block text-xs font-bold text-slate-700 mb-1.5">Unlisted School Name & City *</label>
                <input id="rep-other-school" type="text" placeholder="e.g. Modern Bright Academy, Uttam Nagar, Delhi - 110059" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none" />
              </div>

              <!-- Description -->
              <div>
                <label for="rep-desc" class="block text-xs font-bold text-slate-700 mb-1.5">Detailed Observation / Incident Description *</label>
                <textarea id="rep-desc" rows="4" maxlength="5000" required minlength="15" placeholder="Please include dates, class level, fee amount demanded, or specific safety/affiliation discrepancy observed..." class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none"></textarea>
                <p class="text-[11px] text-slate-400 mt-1">Minimum 15 characters. Do not share a child’s name or personally identifiable student details.</p>
              </div>

              <!-- Supporting Document / Image Upload -->
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1.5">Supporting Document / Image Evidence (Optional)</label>
                <label id="rep-dropzone" for="rep-file" class="block rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 p-5 text-center cursor-pointer transition-colors">
                  <input id="rep-file" type="file" accept="image/jpeg,image/png,application/pdf" class="sr-only" />
                  <i data-lucide="upload-cloud" class="w-7 h-7 text-navy-600 mx-auto mb-1.5"></i>
                  <div class="text-xs sm:text-sm font-semibold text-navy-900">Click to upload fee receipt, brochure, notice or photo</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">JPG, PNG or PDF · up to ${demo ? '5 MB, subject to browser space' : '600 KB'}. Remove identifying information before attaching.</div>
                  <div id="rep-file-preview" class="hidden mt-3 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-flex items-center gap-2"></div>
                </label>
              </div>

              <!-- Reporter Identity -->
              <div class="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <label class="flex items-center gap-2.5 cursor-pointer select-none">
                  <input id="rep-anonymous" type="checkbox" class="w-4 h-4 rounded text-navy-800 focus:ring-navy-700" checked />
                  <span class="text-sm font-semibold text-navy-900">Submit Anonymously (Recommended for Whistleblower Safety)</span>
                </label>
                <div id="rep-contact-fields" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label for="rep-name" class="block text-xs font-semibold text-slate-600 mb-1">Your Name</label>
                    <input id="rep-name" type="text" placeholder="Parent / Guardian Name" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-700 focus:outline-none" />
                  </div>
                  <div>
                    <label for="rep-contact" class="block text-xs font-semibold text-slate-600 mb-1">Email or Phone (Private)</label>
                    <input id="rep-contact" type="text" placeholder="For verification follow-up only" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-700 focus:outline-none" />
                  </div>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <p class="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <i data-lucide="lock" class="w-3.5 h-3.5 text-emerald-600 shrink-0"></i>
                  <span>${demo ? 'Saved in this browser only.' : 'Do not include identifying details about children.'}</span>
                </p>
                <button type="submit" ${offline ? 'disabled' : ''} class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm shadow-sm transition-colors">
                  <i data-lucide="send" class="w-4 h-4"></i>
                  <span>${window.t(demo ? 'report.localSubmit' : 'report.submitBtn')}</span>
                </button>
              </div>
            </form>
          </div>

          <!-- Right: Tracking Lookup & Emergency Child Safety -->
          <div class="lg:col-span-4 min-w-0 space-y-5">
            <!-- Status Lookup Card -->
            <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-5">
              <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
                <i data-lucide="search-check" class="w-5 h-5 text-navy-700"></i>
                <span>${window.t('report.lookupTitle')}</span>
              </h3>
              <form id="report-lookup-form" class="mt-3 flex gap-2">
                <input id="report-lookup-input" required maxlength="64" type="text" value="${esc(state.lookupQuery || '')}" placeholder="${esc(window.t('report.lookupPlaceholder'))}" class="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono uppercase focus:border-navy-700 focus:outline-none" />
                <button type="submit" class="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold shrink-0">${window.t('report.lookupBtn')}</button>
              </form>
              <div id="report-lookup-result" role="status">${renderLookupResult(state.lookupResult)}</div>
            </div>

            <!-- Immediate Safety Helpline Box -->
            <div class="bg-red-50 rounded-2xl border border-red-200 p-5 space-y-3">
              <div class="flex items-center gap-2 text-red-900 font-display font-bold text-sm">
                <i data-lucide="phone-call" class="w-5 h-5 text-red-600"></i>
                <span>Urgent Child Safety Incident?</span>
              </div>
              <p class="text-xs text-red-800 leading-relaxed">
                This portal tracks public transparency records and is <strong>not</strong> an emergency police line. For any immediate child abuse or POCSO emergency, contact authorities right away:
              </p>
              <ul class="text-xs text-red-900 space-y-1.5 font-semibold">
                <li class="flex items-center justify-between bg-white/80 rounded-lg px-3 py-2 border border-red-200">
                  <span>Childline India (24×7)</span><span class="font-mono text-red-700">1098</span>
                </li>
                <li class="flex items-center justify-between bg-white/80 rounded-lg px-3 py-2 border border-red-200">
                  <span>National Emergency</span><span class="font-mono text-red-700">112</span>
                </li>
                <li class="flex items-center justify-between bg-white/80 rounded-lg px-3 py-2 border border-red-200">
                  <span>NCPCR POCSO e-Box</span><span class="font-mono text-red-700">ncpcr.gov.in</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return { render, renderLookupResult };
})();
