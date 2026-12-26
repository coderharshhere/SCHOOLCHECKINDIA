/**
 * SchoolCheck India — School Profile & Verification Dashboard ("Report Card")
 * Faithfully displays official Delhi DoE directory fields and neutral "Unverified"
 * statuses whenever affiliation, recognition expiry, legal, POCSO or fee data
 * is unknown. Never implies safety or wrongdoing from Unverified entries.
 */

window.ProfileView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);

  function renderWarningBanners(school) {
    const banners = [];
    const hasPocso = window.UI.hasSafetyAlert(school);

    if (hasPocso) {
      banners.push(`
        <div class="rounded-2xl bg-red-50 border-2 border-red-300 p-4 sm:p-5 flex items-start gap-3.5 print-break-avoid">
          <div class="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
            <i data-lucide="shield-alert" class="w-5 h-5"></i>
          </div>
          <div class="flex-1">
            <h3 class="font-display font-bold text-sm sm:text-base text-red-900">RED SAFETY ALERT — POCSO / Child Safety Record Logged</h3>
            <p class="text-xs sm:text-sm text-red-800 mt-1 leading-relaxed">${esc(school.alertNote || 'Review the Child Safety & POCSO tab for official case status and source references.')}</p>
          </div>
        </div>
      `);
    }

    if (school.recognition.status === 'Expired' && school.recognition.acceptingAdmissionsWithIssue) {
      banners.push(`
        <div class="rounded-2xl bg-red-50 border-2 border-red-300 p-4 sm:p-5 flex items-start gap-3.5 print-break-avoid">
          <div class="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
            <i data-lucide="octagon-alert" class="w-5 h-5"></i>
          </div>
          <div class="flex-1">
            <h3 class="font-display font-bold text-sm sm:text-base text-red-900">EXPIRED RECOGNITION — Active Admissions Warning</h3>
            <p class="text-xs sm:text-sm text-red-800 mt-1 leading-relaxed">Official recognition expired on <strong>${window.UI.formatDate(school.recognition.validUntil)}</strong>. Confirm renewal directly with ${esc(school.recognition.authority)} before admission.</p>
          </div>
        </div>
      `);
    }

    if (school.unapprovedClassAlert) {
      banners.push(`
        <div class="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 print-break-avoid">
          <i data-lucide="alert-triangle" class="w-5 h-5 text-amber-600 shrink-0 mt-0.5"></i>
          <div>
            <h4 class="font-bold text-sm text-amber-950">${window.t('profile.unapprovedWarningTitle')}</h4>
            <p class="text-xs sm:text-sm text-amber-900 mt-0.5">Approved: <strong>${esc(school.approvedClasses)}</strong> • Advertised: <strong>${esc(school.advertisedClasses)}</strong>.</p>
          </div>
        </div>
      `);
    }

    return banners.join('');
  }

  function renderRecognitionSection(school) {
    const expiryUnknown = !school.recognition.validUntil;
    const expired = !expiryUnknown && window.UI.isExpiredDate(school.recognition.validUntil);
    const hasCoords = typeof school.lat === 'number' && typeof school.lng === 'number';
    const mapsUrl = hasCoords ? `https://www.google.com/maps?q=${school.lat},${school.lng}` : '';

    const recData = window.Store.getPublicRecordsForSchool(school);
    const cbseHistHtml = (recData.cbseHistory || []).length ? `
      <div class="mt-4 pt-3 border-t border-slate-100 space-y-2">
        <div class="text-xs font-bold text-navy-900 flex items-center gap-1.5">
          <i data-lucide="history" class="w-3.5 h-3.5 text-amber-700"></i>
          <span>CBSE Inspections / Notices on Record (${recData.cbseHistory.length})</span>
        </div>
        ${recData.cbseHistory.map((h) => `
          <div class="rounded-xl border ${h.matchBasis === 'Official number' ? 'border-amber-200 bg-amber-50/60' : 'border-slate-200 bg-slate-50'} p-3 text-xs space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-navy-900">${esc(h.actionThen)} • ${esc(h.date)}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${h.matchBasis === 'Official number' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-100 text-amber-900'}">${esc(h.matchBasis)}${h.matchBasis !== 'Official number' ? ' — Confirm campus' : ''}</span>
            </div>
            <p class="text-[11px] text-slate-700 leading-relaxed">${esc(h.meaning)}</p>
            <div class="flex flex-wrap gap-3 text-[11px] pt-0.5">
              ${h.sourceUrl ? `<a href="${esc(h.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-navy-700 underline">${esc(h.sourceLabel || 'Source')}</a>` : ''}
              ${h.secondUrl ? `<a href="${esc(h.secondUrl)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-sky-700 underline">${esc(h.secondLabel || 'Second source')}</a>` : ''}
              ${h.courtUrl ? `<a href="${esc(h.courtUrl)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-emerald-700 underline">${esc(h.courtLabel || 'Court order')}</a>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-card print-break-avoid">
          <div class="flex items-center justify-between gap-2 mb-4">
            <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <i data-lucide="landmark" class="w-5 h-5 text-navy-700"></i>
              <span>${(school.isMpUdise || school.isNationalUdise) ? 'UDISE+ directory details (2026–27)' : school.isSarasOnly ? 'Directory details · SARAS only' : window.Store.isCustomSchool(school.id) ? 'School details · staff entry' : 'DoE directory details'}</span>
            </h3>
            ${window.UI.recognitionBadge(school.recognition.status, true)}
          </div>
          <dl class="divide-y divide-slate-100 text-sm">
            ${school.operationalStatus ? `<div class="py-2.5 flex justify-between gap-4"><dt class="text-slate-500">Operating status (source)</dt><dd class="font-semibold text-right">${esc(school.operationalStatus)}</dd></div>`:''}
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">${(school.isMpUdise || school.isNationalUdise) ? 'UDISE+ Session / State' : school.stateCode === 'MP' ? 'State Directory Ref' : 'DoE School ID'}</dt>
              <dd class="font-mono font-bold ${school.isSarasOnly ? 'text-slate-500 text-xs' : 'text-navy-900'}">${(school.isMpUdise || school.isNationalUdise) ? '2026–27 • '+esc(school.state) : school.stateCode === 'MP' ? 'MP State ID Pending (SARAS)' : school.isSarasOnly ? 'Not Matched (SARAS Only)' : esc(school.schoolId || '—')}</dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">UDISE+ Code</dt>
              <dd class="text-right">
                <span class="font-mono font-semibold ${school.udiseCheck === 'Missing' ? 'text-amber-700' : 'text-slate-800'}">${esc(school.udiseCode)}</span>
                ${school.udiseCheck ? `<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${school.udiseCheck === 'Unique' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}">${esc(school.udiseCheck)}</span>` : ''}
              </dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">Management List</dt>
              <dd class="font-semibold text-navy-900 text-right">${esc(school.management || '—')}</dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">${(school.isMpUdise || school.isNationalUdise) ? 'District / Block' : 'District / Zone'}</dt>
              <dd class="font-semibold text-slate-800 text-right">${esc(school.district || '—')} ${(school.isMpUdise || school.isNationalUdise) && school.block ? `• ${esc(school.block)}` : school.zone ? `• Zone ${esc(school.zone)}` : ''}</dd>
            </div>
            ${(school.isMpUdise || school.isNationalUdise) && school.ward ? `
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">Village / Ward</dt>
                <dd class="font-semibold text-slate-800 text-right">${esc(school.ward)}</dd>
              </div>
            ` : ''}
            ${(school.isMpUdise || school.isNationalUdise) ? `
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">Classes Offered</dt>
                <dd class="font-semibold text-navy-900 text-right">Classes ${esc(school.firstClass)} to ${esc(school.lastClass)} (${esc(school.levelLabel)})</dd>
              </div>
            ` : ''}
            ${school.mcdZone ? `
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">MCD Zone</dt>
                <dd class="font-semibold text-slate-800 text-right">${esc(school.mcdZone)}</dd>
              </div>
            ` : ''}
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">Recognition Expiry</dt>
              <dd class="font-semibold ${expiryUnknown ? 'text-slate-500' : expired ? 'text-red-700' : 'text-emerald-700'} text-right">
                ${expiryUnknown ? 'Unverified (Unknown)' : window.UI.formatDate(school.recognition.validUntil)}
              </dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">Phone</dt>
              <dd class="font-mono font-semibold text-slate-800 text-right">${esc(school.phone)}</dd>
            </div>
          </dl>
          <div class="mt-3 flex flex-wrap gap-3 text-xs font-bold text-navy-700 no-print">
            <a href="https://kys.udiseplus.gov.in/" target="_blank" rel="noopener noreferrer" class="underline">Check UDISE+</a>
            <a href="https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport" target="_blank" rel="noopener noreferrer" class="underline">Search CBSE SARAS</a>
            ${window.Ratings.shared && !window.Store.isCustomSchool(school.id)
              ? `<a class="underline" href="${window.Community.hosted ? window.Community.origin + '/' : ''}api/schools/${encodeURIComponent(school.id)}/records" target="_blank" rel="noopener noreferrer">Public records (JSON)</a>` : ''}
          </div>
          ${(school.isMpUdise || school.isNationalUdise) ? `<p class="mt-3 text-[11px] bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-sky-900 leading-relaxed"><strong>UDISE+ 2026–27 Extract (ODbL 1.0):</strong> Credit to Ministry of Education / UDISE+ KYS &amp; D.C. Nelson compilation v1.0. The same campus may also have a separate CBSE SARAS affiliation record.${school.mpManagementId === 4 ? ' Note: Management ID 4 carries the state label “Government Aided” and a conflicting general label “Other State Govt. Managed”.' : ''} Historical location and status are source listings, not independent verification. Verify current recognition and board affiliation directly with the school and issuing authority.</p>` : ''}
          ${school.isSarasOnly ? `<p class="mt-3 text-[11px] bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-sky-900 leading-relaxed"><strong>Separate Checks:</strong> ${school.stateCode === 'MP' ? 'This school was fetched live from the official CBSE SARAS 7.0 directory for Madhya Pradesh. Verify MP state recognition / RTE status separately on MP Education Portal, RTE Portal MP, or UDISE+ KYS (State Code 23).' : 'This school is listed in the CBSE SARAS directory (19 Dec 2026) and was not auto-matched to a DoE School ID to avoid false matches. Board affiliation and government recognition are separate checks — open the CBSE SARAS link to check the affiliation period.'}</p>` : ''}
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-card print-break-avoid">
          <div class="flex items-center justify-between gap-2 mb-4">
            <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <i data-lucide="award" class="w-5 h-5 text-navy-700"></i>
              <span>${school.sarasListed ? 'CBSE SARAS Affiliation Record' : 'Board Affiliation & Details'}</span>
            </h3>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${school.board === 'CBSE' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}">${esc(school.board === 'CBSE' ? school.boardRaw : 'Unverified')}</span>
          </div>
          <dl class="divide-y divide-slate-100 text-sm">
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">Board Affiliation</dt>
              <dd class="font-semibold ${school.board === 'CBSE' ? 'text-emerald-800' : 'text-slate-500'} text-right">
                ${esc(school.boardRaw || 'Unverified')}
                ${school.cbseMatchType ? `<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${school.isSarasOnly ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">${esc(school.cbseMatchType)}</span>` : ''}
              </dd>
            </div>
            ${school.sarasListed ? `
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">CBSE School Code</dt>
                <dd class="font-mono font-semibold text-navy-900 text-right">${esc(school.cbseSchoolCode || 'Blank in SARAS')}</dd>
              </div>
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">SARAS S.No. / District</dt>
                <dd class="font-semibold text-slate-800 text-right">${esc(school.sarasSno || '—')} • ${esc(school.sarasDistrict || '—')}</dd>
              </div>
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">Head / Principal <span class="text-[10px] text-slate-400">(19 Dec 2026)</span></dt>
                <dd class="font-semibold text-slate-800 text-right">${esc(school.principal || 'Blank in SARAS')}</dd>
              </div>
              <div class="py-2.5 flex justify-between gap-4">
                <dt class="text-slate-500">Website as listed</dt>
                <dd class="text-right break-all max-w-[60%]">
                  ${school.websiteUrl
                    ? `<a href="${esc(school.websiteUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-navy-700 hover:underline inline-flex items-center gap-1">${esc(school.website)} <i data-lucide="external-link" class="w-3 h-3 shrink-0"></i></a>`
                    : `<span class="text-xs text-slate-500">${esc(school.website || 'Not Listed')}</span>`}
                </dd>
              </div>
              ${school.sarasLevel ? `
                <div class="py-2.5 flex justify-between gap-4">
                  <dt class="text-slate-500">SARAS Level</dt>
                  <dd class="font-semibold text-slate-800 text-right">${esc(school.sarasLevel)}</dd>
                </div>
              ` : ''}
              ${school.sarasAddress ? `
                <div class="py-2.5">
                  <dt class="text-slate-500 text-xs mb-1">Address in CBSE SARAS</dt>
                  <dd class="text-xs bg-emerald-50/50 border border-emerald-100 rounded-lg p-2.5 text-slate-700">${esc(school.sarasAddress)}</dd>
                </div>
              ` : ''}
              ${school.sarasUrl ? `
                <div class="pt-3">
                  <a href="${esc(school.sarasUrl)}" target="_blank" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm">
                    <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                    <span>View Official CBSE SARAS Record</span>
                  </a>
                </div>
              ` : ''}
            ` : ''}
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">School Level</dt>
              <dd class="font-semibold text-slate-800 text-right">${esc(school.levelLabel || '—')}</dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4">
              <dt class="text-slate-500">Gender / Shift</dt>
              <dd class="font-semibold text-slate-800 text-right">${esc(school.gender)} • ${esc(school.shift)}</dd>
            </div>
            <div class="py-2.5 flex justify-between gap-4 items-center">
              <dt class="text-slate-500">GPS Location</dt>
              <dd class="text-right">
                ${hasCoords ? `
                  <span class="font-mono text-xs text-slate-700">${school.lat.toFixed(5)}, ${school.lng.toFixed(5)}</span>
                  ${school.coordCheck === 'Check location' ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Check Pin</span>` : ''}
                  <div class="mt-0.5"><a href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-bold text-navy-700 hover:underline"><i data-lucide="map" class="w-3 h-3"></i>Open in Google Maps</a></div>
                ` : `<span class="text-xs text-slate-400">Coordinates Missing</span>`}
              </dd>
            </div>
            ${school.origNameAddr ? `
              <div class="py-3">
                <dt class="text-slate-500 text-xs mb-1 flex items-center justify-between">
                  <span>Original Directory Text (Col V)</span>
                  ${school.splitFlag ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">${esc(school.splitFlag)}</span>` : ''}
                </dt>
                <dd class="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700">${esc(school.origNameAddr)}</dd>
              </div>
            ` : ''}
          </dl>
          ${cbseHistHtml}
        </div>
      </div>
    `;
  }

  function renderLegalSection(school) {
    const cases = school.legalCases || [];
    if (cases.length === 0 && school.legalStatus === 'Unverified') {
      return `
        <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-card flex items-start gap-4 print-break-avoid">
          <div class="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
            <i data-lucide="help-circle" class="w-6 h-6"></i>
          </div>
          <div>
            <h3 class="font-display font-bold text-base text-navy-900">Legal & Court Case History — Unverified</h3>
            <p class="text-sm text-slate-600 mt-1 leading-relaxed">
              No school-level legal or court case history has been verified for this directory entry yet. <strong>Unverified means unknown</strong> — do not treat this as proof of no disputes or of wrongdoing.
            </p>
            <p class="text-xs text-slate-500 mt-2">Authorized Verification Officers can log verified court orders via the <strong>Admin Panel</strong>.</p>
          </div>
        </div>
      `;
    }
    if (cases.length === 0) {
      return `
        <div class="bg-white rounded-2xl border border-emerald-200 p-6 shadow-card flex items-start gap-4 print-break-avoid">
          <div class="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <i data-lucide="shield-check" class="w-6 h-6"></i>
          </div>
          <div>
            <h3 class="font-display font-bold text-base text-emerald-900">No Verified Court Cases Recorded</h3>
            <p class="text-sm text-slate-600 mt-1">${window.t('profile.noLegal')}</p>
          </div>
        </div>
      `;
    }
    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden print-break-avoid">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
            <i data-lucide="gavel" class="w-5 h-5 text-navy-700"></i>
            <span>${window.t('profile.legalTitle')} (${cases.length})</span>
          </h3>
        </div>
        <div class="divide-y divide-slate-100">
          ${cases.map((c) => `
            <div class="p-6">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-navy-50 text-navy-800 border border-navy-200">${esc(c.type)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${c.status === 'Ongoing' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}">${esc(c.status)}</span>
                </div>
                <span class="text-xs font-medium text-slate-500">${window.UI.formatDate(c.date)}</span>
              </div>
              <h4 class="font-bold text-sm sm:text-base text-navy-900">${esc(c.title)}</h4>
              <p class="mt-1.5 text-sm text-slate-600 leading-relaxed">${esc(c.summary)}</p>
              <div class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
                <span><strong class="text-slate-700">Forum:</strong> ${esc(c.court)}</span>
                <span><strong class="text-slate-700">Ref No:</strong> <span class="font-mono">${esc(c.referenceNo)}</span></span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderSafetySection(school) {
    const pocso = school.safety?.pocsoRecords || [];
    const pocsoSt = school.safety?.pocsoStatus || 'Unverified';
    const checklist = school.safety?.checklist || {};
    const meta = window.UI.checklistMeta();
    const { verified, unverified, total } = window.UI.getSafetyScore(school);

    return `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border ${pocso.length ? 'border-red-300' : pocsoSt === 'Clear' ? 'border-emerald-200' : 'border-slate-200'} shadow-card overflow-hidden print-break-avoid">
          <div class="px-6 py-4 ${pocso.length ? 'bg-red-50 border-b border-red-200' : pocsoSt === 'Clear' ? 'bg-emerald-50 border-b border-emerald-200' : 'bg-slate-50 border-b border-slate-200'} flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-display font-bold text-base ${pocso.length ? 'text-red-900' : pocsoSt === 'Clear' ? 'text-emerald-900' : 'text-navy-900'} flex items-center gap-2">
              <i data-lucide="${pocso.length ? 'shield-alert' : pocsoSt === 'Clear' ? 'shield-check' : 'help-circle'}" class="w-5 h-5"></i>
              <span>${window.t('profile.pocsoRecordTitle')}</span>
            </h3>
            <span class="px-2.5 py-1 rounded-full text-xs font-bold ${pocso.length ? 'bg-red-600 text-white' : pocsoSt === 'Clear' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}">
              ${pocso.length ? `${pocso.length} Record(s)` : pocsoSt === 'Clear' ? 'No Reported Cases' : 'Unverified (Unknown)'}
            </span>
          </div>
          <div class="p-6">
            ${pocso.length === 0 && pocsoSt === 'Unverified' ? `
              <p class="text-sm text-slate-700 leading-relaxed">
                No school-level POCSO or child safety history was verified in the uploaded DoE directory. <strong>Unverified means unknown — do not treat this as evidence of safety or wrongdoing.</strong>
              </p>
            ` : pocso.length === 0 ? `
              <p class="text-sm text-slate-700">${window.t('profile.noPocso')}</p>
            ` : pocso.map((r) => `
              <div class="rounded-xl bg-red-50/50 border border-red-200 p-4 mb-3 last:mb-0">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-bold text-red-800 uppercase tracking-wide">${esc(r.category)}</span>
                  <span class="text-xs font-mono font-semibold text-red-700">${window.UI.formatDate(r.date)}</span>
                </div>
                <div class="text-sm font-bold text-slate-900 mb-1">${esc(r.roleInvolved)}</div>
                <p class="text-sm text-slate-700 leading-relaxed">${esc(r.summary)}</p>
                <div class="mt-3 pt-3 border-t border-red-200/70 text-xs text-slate-600">
                  <strong>Case Ref:</strong> <span class="font-mono">${esc(r.caseRef)}</span> • <strong>Status:</strong> ${esc(r.status)} • <strong>Source:</strong> ${esc(r.source)}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-6 print-break-avoid">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <i data-lucide="clipboard-check" class="w-5 h-5 text-navy-700"></i>
              <span>${window.t('profile.checklistTitle')}</span>
            </h3>
            <span class="text-xs font-bold px-3 py-1 rounded-full ${verified === total ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}">
              ${verified} Verified • ${unverified} Unverified
            </span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${meta.map((item) => {
              const entry = checklist[item.key] || { status: 'Unverified', note: 'Not yet disclosed.' };
              return `
                <div class="rounded-xl border border-slate-200 p-4 bg-slate-50/40 flex flex-col gap-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2 text-sm font-semibold text-navy-900">
                      <i data-lucide="${item.icon}" class="w-4 h-4 text-navy-600 shrink-0"></i>
                      <span>${esc(item.label)}</span>
                    </div>
                    ${window.UI.checklistBadge(entry.status)}
                  </div>
                  <p class="text-xs text-slate-600 leading-relaxed pl-6">${esc(entry.note)}</p>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="rounded-xl bg-slate-100 border border-slate-200 p-4 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
          <i data-lucide="info" class="w-4 h-4 text-slate-500 shrink-0 mt-0.5"></i>
          <span>${window.t('profile.safetyDisclaimer')}</span>
        </div>
      </div>
    `;
  }

  function renderFeesSection(school) {
    const f = school.fees || {};
    const hasNumericFee = (f.tuitionAnnual || 0) > 0 || (f.developmentAnnual || 0) > 0;
    const exTransport = (f.tuitionAnnual || 0) + (f.developmentAnnual || 0);
    const incTransport = exTransport + (f.transportAnnual || 0);

    const recData = window.Store.getPublicRecordsForSchool(school);
    const feeOrders = recData.feeOrders || [];
    const feeOrdersHtml = feeOrders.length ? `
      <div class="mt-6 bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden print-break-avoid">
        <div class="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
            <i data-lucide="file-text" class="w-5 h-5 text-navy-700"></i>
            <span>Official DoE Fee Orders History (${feeOrders.length})</span>
          </h3>
          <a href="#records" data-nav="records" class="text-xs font-bold text-navy-700 hover:underline">See all 982 orders & HC judgments →</a>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr><th class="px-5 py-2.5">Session</th><th class="px-3 py-2.5">Order Type</th><th class="px-3 py-2.5">Finding / Limit</th><th class="px-5 py-2.5 text-right">Links</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${feeOrders.map((fo) => `
                <tr>
                  <td class="px-5 py-2.5 font-semibold text-navy-900 whitespace-nowrap">${esc(fo[2])}</td>
                  <td class="px-3 py-2.5 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${fo[3] === 'Withdrawal' ? 'bg-red-100 text-red-800' : fo[3] === 'No increase' ? 'bg-amber-100 text-amber-800' : fo[3] === 'Approval' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">${esc(fo[3])}</span></td>
                  <td class="px-3 py-2.5 text-slate-600">${esc(fo[4])}</td>
                  <td class="px-5 py-2.5 text-right whitespace-nowrap space-x-2">
                    ${fo[6] ? `<a href="${esc(fo[6])}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-700 hover:underline">Index</a>` : ''}
                    ${fo[7] ? `<a href="${esc(fo[7])}" target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-700 hover:underline">PDF</a>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <p class="px-5 py-3 bg-amber-50 border-t border-amber-100 text-[11px] text-amber-950">Check Delhi High Court proceedings (including W.P.(C) 7481/2017 common judgment dated 22 May 2026) before relying on any historical fee direction.</p>
      </div>
    ` : '';

    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-6 print-break-avoid">
        <div class="flex items-center justify-between gap-2 mb-4">
          <h3 class="font-display font-bold text-base text-navy-900 flex items-center gap-2">
            <i data-lucide="indian-rupee" class="w-5 h-5 text-navy-700"></i>
            <span>${window.t('profile.feeTitle')}</span>
          </h3>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${f.status === 'Policy Listed' || hasNumericFee ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}">${hasNumericFee ? 'Verified' : esc(f.status || 'Unverified')}</span>
        </div>

        ${hasNumericFee ? `
          <div class="divide-y divide-slate-100 text-sm">
            <div class="py-3 flex justify-between"><span class="text-slate-600">${window.t('profile.tuition')}</span><span class="font-bold text-navy-900">${window.UI.formatINR(f.tuitionAnnual)}</span></div>
            <div class="py-3 flex justify-between"><span class="text-slate-600">${window.t('profile.development')}</span><span class="font-bold text-navy-900">${window.UI.formatINR(f.developmentAnnual)}</span></div>
            <div class="py-3 flex justify-between"><span class="text-slate-600">${window.t('profile.transport')}</span><span class="font-bold text-navy-900">${window.UI.formatINR(f.transportAnnual)}</span></div>
            <div class="py-3 flex justify-between bg-navy-50/70 -mx-6 px-6"><span class="font-semibold text-navy-900">${window.t('profile.totalAnnual')}</span><span class="font-display font-extrabold text-navy-900">${window.UI.formatINR(exTransport)}</span></div>
            <div class="py-3 flex justify-between"><span class="text-slate-500">${window.t('profile.totalWithTransport')}</span><span class="font-bold text-slate-700">${window.UI.formatINR(incTransport)}</span></div>
          </div>
        ` : f.policyText && f.policyText !== 'Unverified' ? `
          <div class="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950 leading-relaxed">
            <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">System-Level Fee Policy</div>
            <p>${esc(f.policyText)}</p>
          </div>
        ` : `
          <div class="rounded-xl bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600 leading-relaxed">
            School fee structure is currently <strong>Unverified</strong> in this directory import. Parents should request the official audited fee schedule filed with the Directorate of Education / school notice board before admission.
          </div>
        `}

        <div class="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
          <div class="font-bold text-slate-700 mb-1">${window.t('profile.booksPolicy')}</div>
          <p>${esc(f.booksUniformPolicy || 'Unverified')}</p>
          ${f.feeRegulationNote ? `<p class="italic text-slate-500 mt-1.5">${esc(f.feeRegulationNote)}</p>` : ''}
        </div>
      </div>
      ${feeOrdersHtml}
    `;
  }

  function renderTipsSection(school) {
    const tips = school.verifiedTips || [];
    if (tips.length === 0) {
      return `
        <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-card">
          <i data-lucide="message-square-text" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
          <h4 class="font-bold text-slate-800">No verified parent tip-offs published yet</h4>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Have an official fee receipt, circular, or recognition update for this school? Submit it for verification.</p>
          <button type="button" data-action="report-for-school" data-id="${esc(school.id)}" class="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold">
            <i data-lucide="flag" class="w-3.5 h-3.5"></i>
            <span>Submit Update / Report Issue</span>
          </button>
        </div>
      `;
    }
    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-card divide-y divide-slate-100">
        ${tips.map((tip) => `
          <div class="p-5 flex items-start gap-3">
            <span class="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0"><i data-lucide="badge-alert" class="w-4 h-4"></i></span>
            <div class="flex-1">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold text-navy-900">${esc(tip.category)} <span class="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">Verified</span></span>
                <span class="text-xs text-slate-400">${window.UI.formatDate(tip.date)}</span>
              </div>
              <p class="text-sm text-slate-700 mt-1">${esc(tip.summary)}</p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function render(schoolId, state) {
    const school = window.Store.getSchoolById(schoolId);
    if (!school) {
      return `
        <div class="max-w-3xl mx-auto px-4 py-20 text-center">
          <h2 class="font-display font-bold text-2xl text-navy-900">School profile not found</h2>
          <a href="#home" data-nav="home" class="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-navy-800 text-white text-sm font-semibold">
            <i data-lucide="arrow-left" class="w-4 h-4"></i> ${window.t('common.backToSearch')}
          </a>
        </div>
      `;
    }

    const activeTab = state.profileTab || 'overview';
    const score = window.UI.computeTrustScore(school);
    const sc = window.UI.scoreColorClasses(score);
    const prog = window.UI.getVerificationProgress(school);
    const isCompared = state.compareIds.includes(school.id);
    const hasPocso = window.UI.hasSafetyAlert(school);

    const tabs = [
      { id: 'overview', label: 'Overview', icon: 'layout-dashboard' },
      { id: 'recognition', label: 'Directory & Affiliation', icon: 'landmark' },
      { id: 'legal', label: `Legal Cases (${(school.legalCases || []).length})`, icon: 'gavel' },
      { id: 'safety', label: 'Child Safety & POCSO', icon: hasPocso ? 'shield-alert' : 'shield-check', alert: hasPocso },
      { id: 'fees', label: 'Fees & Policy', icon: 'indian-rupee' },
      { id: 'tips', label: `Verified Tips (${(school.verifiedTips || []).length})`, icon: 'message-square-text' }
    ];

    let tabBody = '';
    if (activeTab === 'overview') {
      tabBody = `<div class="space-y-6">${renderRecognitionSection(school)}${renderSafetySection(school)}</div>`;
    } else if (activeTab === 'recognition') {
      tabBody = renderRecognitionSection(school);
    } else if (activeTab === 'legal') {
      tabBody = renderLegalSection(school);
    } else if (activeTab === 'safety') {
      tabBody = renderSafetySection(school);
    } else if (activeTab === 'fees') {
      tabBody = renderFeesSection(school);
    } else if (activeTab === 'tips') {
      tabBody = renderTipsSection(school);
    }

    return `
      <div class="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5 no-print">
          <a href="#home" data-nav="home" class="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700 hover:text-navy-900">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
            <span>${window.t('common.backToSearch')}</span>
          </a>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" data-action="share-school" data-id="${esc(school.id)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"><i data-lucide="share-2" class="w-3.5 h-3.5"></i> Share</button>
            <button type="button" data-action="print-report" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"><i data-lucide="printer" class="w-3.5 h-3.5"></i> Print / PDF</button>
            <button type="button" data-action="toggle-compare" data-id="${esc(school.id)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${isCompared ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}">
              <i data-lucide="${isCompared ? 'check' : 'scale'}" class="w-3.5 h-3.5"></i>
              ${isCompared ? 'In Compare' : 'Compare'}
            </button>
            <button type="button" data-action="report-for-school" data-id="${esc(school.id)}" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold">
              <i data-lucide="flag" class="w-3.5 h-3.5 text-amber-300"></i> Report / Update
            </button>
          </div>
        </div>

        <div class="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 mb-6">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div class="space-y-2.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                ${window.UI.recognitionBadge(school.recognition.status)}
                ${school.operationalStatus ? `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">${esc(school.operationalStatus)}</span>`:''}
                <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-navy-50 text-navy-800 border border-navy-200">${esc(school.management)}</span>
                <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">${esc(school.state || 'India')} • ${esc(school.district)}${school.zone ? ` • Zone ${esc(school.zone)}` : ''}</span>
                ${school.board === 'CBSE' ? `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">${esc(school.boardRaw)}</span>` : ''}
              </div>
              <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-navy-900 tracking-tight">${esc(school.name)}</h1>
              <p class="text-sm text-slate-600 flex items-start gap-1.5">
                <i data-lucide="map-pin" class="w-4 h-4 text-slate-400 shrink-0 mt-0.5"></i>
                <span>${esc(school.address)}</span>
              </p>
              <div class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 pt-1">
                <span><strong class="text-slate-700">${school.isNationalUdise || school.isMpUdise ? 'Registry Ref:' : school.isSarasOnly ? 'Registry Ref:' : 'DoE ID:'}</strong> <span class="font-mono">${esc(school.schoolId)}</span></span>
                ${school.sarasListed ? `<span><strong class="text-slate-700">CBSE Aff:</strong> <span class="font-mono">${esc(school.affiliationCode)}</span></span>` : `<span><strong class="text-slate-700">UDISE+:</strong> <span class="font-mono">${esc(school.udiseCode)}</span></span>`}
                <span><strong class="text-slate-700">Directory Snapshot:</strong> ${window.UI.formatDate(school.lastVerified)}</span>
              </div>
            </div>

            <div class="shrink-0 bg-slate-50 border border-slate-200 rounded-2xl p-5 min-w-[215px] text-center">
              ${score !== null ? `
                <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Trust Score</div>
                <div class="mt-1 flex items-baseline justify-center gap-1">
                  <span class="font-display font-extrabold text-4xl ${sc.text}">${score}</span>
                  <span class="text-sm font-semibold text-slate-400">/ 100</span>
                </div>
                <div class="mt-2.5 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div class="h-full ${sc.bar} rounded-full" style="width:${score}%"></div>
                </div>
              ` : `
                <div class="text-xs font-bold uppercase tracking-wider text-slate-500">Verification Progress</div>
                <div class="mt-1 font-display font-extrabold text-3xl text-navy-900">${prog.done} / ${prog.total}</div>
                <div class="mt-2 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div class="h-full bg-navy-700 rounded-full" style="width:${Math.round((prog.done / prog.total) * 100)}%"></div>
                </div>
                <div class="mt-2 text-[11px] font-medium text-slate-500">Directory Listed • Fields Unverified</div>
              `}
            </div>
          </div>
        </div>

        <div class="space-y-3 mb-6">${renderWarningBanners(school)}</div>

        ${window.NationalRecords?.profile(school) || ''}
        ${window.Ratings.panel(school.id)}
        ${window.Community.panel(school.id)}
        ${window.Community.newsPanel(school.id)}

        <div class="border-b border-slate-200 mb-6 overflow-x-auto no-scrollbar no-print">
          <div class="flex items-center gap-1 min-w-max">
            ${tabs.map((tab) => `
              <button type="button" data-action="switch-profile-tab" data-tab="${tab.id}" class="profile-tab ${activeTab === tab.id ? 'active font-bold text-navy-900' : 'text-slate-500 hover:text-navy-800 font-semibold'} px-4 py-3 text-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                <i data-lucide="${tab.icon}" class="w-4 h-4 ${tab.alert ? 'text-red-600' : ''}"></i>
                <span>${esc(tab.label)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div>${tabBody}</div>
      </div>
    `;
  }

  return { render };
})();
