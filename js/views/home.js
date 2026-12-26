/**
 * SchoolCheck India — Nationwide, state-sharded directory and smart search
 */

window.HomeView = (function () {
  const esc = (s) => window.UI.escapeHtml(s);
  const PAGE_SIZE = 24;

  function getFilteredSchools(state) {
    const schools = window.Store.getSchools();
    const q = (state.searchQuery || '').trim().toLowerCase();
    const f = state.filters;

    const list = schools.filter((s) => {
      if (!window.Directory.matches(s, q)) return false;

      if (f.state && f.state !== 'All' && s.stateCode !== f.state) return false;
      if (f.district && f.district !== 'All' && s.district !== f.district) return false;
      if (f.operation && f.operation !== 'All' && (s.operationalStatus || 'Not available') !== f.operation) return false;

      if (f.management && f.management !== 'All') {
        if (f.management.startsWith('Category:')) {
          if(s.managementCategory!==f.management.slice(9))return false;
        } else if (f.management === 'Other') {
          const core = [
            'DOE Unaided', 'Government', 'MCD', 'MCD Unaided', 'DOE Unaided Under RTE',
            'Aided', 'KVS', 'NDMC', 'CBSE SARAS (DoE ID Unmatched)',
            'CBSE SARAS (MP)', 'MP Private Unaided', 'MP Private Unaided Madrasa', 'MP Govt Aided (State Label)*'
          ];
          if (core.includes(s.management)) return false;
        } else if (s.management !== f.management) {
          return false;
        }
      }

      if (f.board !== 'All') {
        if (f.board === 'CBSE' && s.board !== 'CBSE') return false;
        if (f.board === 'SARAS_MATCHED' && !(s.sarasListed && !s.isSarasOnly)) return false;
        if (f.board === 'SARAS_ONLY' && !s.isSarasOnly) return false;
        if (f.board === 'Unverified' && s.board !== 'Unverified') return false;
      }

      if (f.status !== 'All') {
        const st = s.recognition?.status || 'Listed (Expiry Unverified)';
        if (f.status === 'Recognized' && st !== 'Recognized') return false;
        if (f.status === 'Expired' && st !== 'Expired') return false;
        if (f.status === 'Pending' && st !== 'Pending / Under Review') return false;
        if (f.status === 'Unverified' && st !== 'Listed (Expiry Unverified)' && st !== 'Unverified') return false;
      }

      if (f.gender && f.gender !== 'All' && s.gender !== f.gender) return false;

      if (f.level !== 'All') {
        if (!(s.levels || []).includes(f.level) && !(f.level === 'Middle' && s.levelLabel?.toLowerCase().includes('middle'))) return false;
      }

      return true;
    });

    const sortBy = state.sortBy || 'name';
    if (sortBy === 'rating') {
      list.sort(window.Ratings.compare);
    } else if (sortBy === 'trust') {
      list.sort((a, b) => {
        const sa = window.UI.computeTrustScore(a);
        const sb = window.UI.computeTrustScore(b);
        if (sa === null && sb === null) return (a.board === 'CBSE' ? -1 : 1) - (b.board === 'CBSE' ? -1 : 1) || a.name.localeCompare(b.name);
        if (sa === null) return 1;
        if (sb === null) return -1;
        return sb - sa;
      });
    } else if (sortBy === 'cbseFirst') {
      list.sort((a, b) => {
        const ac = a.board === 'CBSE' ? (a.sarasUrl ? 0 : 1) : 2;
        const bc = b.board === 'CBSE' ? (b.sarasUrl ? 0 : 1) : 2;
        return ac - bc || a.name.localeCompare(b.name);
      });
    } else if (sortBy === 'schoolId') {
      list.sort((a, b) => String(a.schoolId || '').localeCompare(String(b.schoolId || ''), undefined, { numeric: true }));
    } else if (sortBy === 'flagged') {
      list.sort((a, b) => {
        const aFlag = (a.recognition.status === 'Expired' ? 3 : 0) + (window.UI.hasSafetyAlert(a) ? 3 : 0) + (a.unapprovedClassAlert ? 2 : 0) + (a.legalCases?.length ? 1 : 0);
        const bFlag = (b.recognition.status === 'Expired' ? 3 : 0) + (window.UI.hasSafetyAlert(b) ? 3 : 0) + (b.unapprovedClassAlert ? 2 : 0) + (b.legalCases?.length ? 1 : 0);
        return bFlag - aFlag || a.name.localeCompare(b.name);
      });
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }

  function renderCard(school, compareList) {
    const score = window.UI.computeTrustScore(school);
    const sc = window.UI.scoreColorClasses(score);
    const isCompared = compareList.includes(school.id);
    const hasPocso = window.UI.hasSafetyAlert(school);
    const ongoingLegal = (school.legalCases || []).filter((c) => c.status === 'Ongoing').length;
    const isCbse = school.board === 'CBSE';
    const hasCoords = typeof school.lat === 'number' && typeof school.lng === 'number';

    let topBorderClass = 'border-t-navy-600';
    if (school.recognition.status === 'Expired' || hasPocso) topBorderClass = 'border-t-red-600';
    else if (school.recognition.status === 'Pending / Under Review' || ongoingLegal > 0 || school.unapprovedClassAlert) topBorderClass = 'border-t-amber-500';
    else if (school.recognition.status === 'Recognized' || (isCbse && school.sarasUrl)) topBorderClass = 'border-t-emerald-600';

    const prog = window.UI.getVerificationProgress(school);

    return `
      <article class="bg-white rounded-2xl border border-slate-200/90 border-t-4 ${topBorderClass} shadow-card hover:shadow-cardHover transition-all duration-200 flex flex-col overflow-hidden group">
        <div class="p-5 flex-1 flex flex-col">
          <!-- Top Meta Row -->
          <div class="flex items-start justify-between gap-2 mb-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              ${window.UI.recognitionBadge(school.recognition.status, true)}
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-navy-50 text-navy-800 border border-navy-100">${esc(school.stateCode || 'IN')} • ${esc(school.management)}</span>
              ${school.operationalStatus ? `<span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${school.operationalStatus==='Operational'?'bg-emerald-50 text-emerald-800 border-emerald-200':'bg-amber-50 text-amber-900 border-amber-200'}">${esc(school.operationalStatus)}</span>` : ''}
              ${isCbse ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"><i data-lucide="award" class="w-3 h-3"></i>${esc(school.boardRaw)}</span>` : ''}
            </div>
            <div class="text-right shrink-0">
              ${score !== null ? `
                <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg ${sc.bg} border ${sc.ring}">
                  <span class="text-sm font-extrabold ${sc.text} leading-none">${score}</span>
                  <span class="text-[10px] font-semibold text-slate-500 leading-none">/100</span>
                </div>
                <div class="text-[10px] font-medium text-slate-400 mt-0.5">Trust Score</div>
              ` : `
                <div class="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600">
                  ${prog.done}/${prog.total} Info
                </div>
                <div class="text-[10px] font-medium text-slate-400 mt-0.5">In Progress</div>
              `}
            </div>
          </div>

          <!-- School Name & Address -->
          <h3 class="font-display font-bold text-base sm:text-lg text-navy-900 leading-snug group-hover:text-navy-600 transition-colors cursor-pointer" data-action="open-school" data-id="${esc(school.id)}">
            ${esc(school.name)}
          </h3>
          <p class="mt-1 text-xs text-slate-500 flex items-start gap-1">
            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"></i>
            <span class="line-clamp-2">${esc(school.address)}</span>
          </p>

          <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
            ${window.Ratings.badge(school.id)}
            <button type="button" class="text-xs font-semibold text-navy-700 underline" data-action="rate-school" data-id="${esc(school.id)}">${window.t('rating.open')}</button>
          </div>

          <!-- Key IDs -->
          <div class="mt-3 grid grid-cols-2 gap-2 text-[11px] bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <div>
              <div class="text-slate-400 font-medium">${(school.isMpUdise || school.isNationalUdise) ? 'UDISE+ Code' : school.isSarasOnly ? 'CBSE Aff. / Code' : 'School ID / Zone'}</div>
              <div class="font-mono font-semibold text-slate-700 truncate">${(school.isMpUdise || school.isNationalUdise) ? esc(school.udiseCode) : school.isSarasOnly ? `${esc(school.affiliationCode)} • ${esc(school.cbseSchoolCode || '—')}` : `${esc(school.schoolId)} • Z-${esc(school.zone || '—')}`}</div>
            </div>
            <div>
              <div class="text-slate-400 font-medium">${(school.isMpUdise || school.isNationalUdise) ? 'Block / Classes' : school.sarasListed && !school.isSarasOnly ? 'SARAS Code / Head' : school.isSarasOnly ? 'Head / Principal' : 'UDISE+ Code'}</div>
              <div class="font-semibold ${!school.sarasListed && school.udiseCheck === 'Missing' ? 'text-amber-700 font-mono' : 'text-slate-700'} ${school.sarasListed || (school.isMpUdise || school.isNationalUdise) ? '' : 'font-mono'} truncate" title="${esc((school.isMpUdise || school.isNationalUdise) ? `${school.block || ''} · Classes ${school.firstClass}–${school.lastClass}` : (school.principal || school.udiseCode))}">${(school.isMpUdise || school.isNationalUdise) ? `${esc(school.block || school.district)} • ${school.firstClass}–${school.lastClass}` : school.sarasListed && !school.isSarasOnly ? `${esc(school.cbseSchoolCode || '—')}${school.principal ? ` • ${esc(school.principal)}` : ''}` : school.isSarasOnly ? esc(school.principal || 'Not Listed') : esc(school.udiseCode)}</div>
            </div>
          </div>

          <!-- Micro Status Grid -->
          <div class="mt-auto pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-[11px]">
            <div>
              <div class="text-slate-400 font-medium">Level</div>
              <div class="font-bold text-navy-900 mt-0.5 truncate" title="${esc(school.levelLabel)}">${esc(school.levelLabel || '—')}</div>
            </div>
            <div class="border-x border-slate-100">
              <div class="text-slate-400 font-medium">Legal / POCSO</div>
              <div class="font-bold ${hasPocso ? 'text-red-700' : (ongoingLegal ? 'text-amber-700' : (school.safety.pocsoStatus === 'Clear' ? 'text-emerald-700' : 'text-slate-500'))} mt-0.5">
                ${hasPocso ? 'Alert' : ongoingLegal ? `${ongoingLegal} Case` : school.safety.pocsoStatus === 'Clear' ? 'Clear' : 'Unverified'}
              </div>
            </div>
            <div>
              <div class="text-slate-400 font-medium">GPS / Fees</div>
              <div class="font-bold ${hasCoords ? 'text-emerald-700' : 'text-slate-500'} mt-0.5">
                ${school.fees?.status === 'Policy Listed' ? 'Fee Policy' : (hasCoords ? (school.coordCheck === 'Check location' ? 'Check Pin' : 'Mapped') : 'No Pin')}
              </div>
            </div>
          </div>
        </div>

        <!-- Card Actions -->
        <div class="px-5 py-3 bg-slate-50/70 border-t border-slate-200/70 flex items-center gap-2">
          <button type="button" data-action="open-school" data-id="${esc(school.id)}" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold transition-colors">
            <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
            <span>${window.t('common.viewReport')}</span>
          </button>
          <button type="button" data-action="toggle-compare" data-id="${esc(school.id)}" class="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${isCompared ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'}" aria-pressed="${isCompared}">
            <i data-lucide="${isCompared ? 'check' : 'scale'}" class="w-3.5 h-3.5"></i>
            <span class="hidden sm:inline">${isCompared ? window.t('common.addedToCompare') : window.t('common.compare')}</span>
          </button>
        </div>
      </article>
    `;
  }

  function renderChip(group, value, label, activeValue) {
    const isActive = activeValue === value;
    return `<button type="button" data-filter-group="${group}" data-filter-value="${esc(value)}" class="filter-chip ${isActive ? 'active' : 'bg-white text-slate-600 border-slate-200 hover:border-navy-300 hover:text-navy-900'} px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap">${esc(label)}</button>`;
  }

  function mpPath(term = '') {
    const root=typeof location!=='undefined' && location.origin===window.Community.origin?'https://coderharshhere.github.io/SCHOOLCHECKINDIA/':'';
    return root+'mp.html'+(term?'?q='+encodeURIComponent(term):'');
  }

  function renderAutocomplete(query) {
    const q = (query || '').trim().toLowerCase();
    if (q.length < 2) return '';
    const chosen=window.APP_STATE?.filters?.state;
    const schools = window.Store.getSchools().filter(s=>!chosen || chosen==='All' || s.stateCode===chosen);
    const matches = window.Directory.search(schools, q, { limit: 7 });
    if (!matches.length) {
      return `<div class="p-4 text-sm text-slate-500 text-center">No instant matches for “${esc(query)}”. Press Enter to search the selected state or nationwide directory.</div>`;
    }
    return matches.map((s) => `
      <button type="button" data-action="open-school" data-id="${esc(s.id)}" class="w-full px-4 py-3 text-left hover:bg-navy-50/70 transition-colors flex items-center justify-between gap-3 border-b border-slate-100 last:border-0">
        <div class="min-w-0">
          <div class="font-semibold text-sm text-navy-900 truncate">${esc(s.name)}</div>
          <div class="text-xs text-slate-500 truncate">${esc(s.stateCode || 'IN')} • ${(s.isMpUdise || s.isNationalUdise) ? `UDISE+: ${esc(s.udiseCode)}` : `ID: ${esc(s.schoolId)}`} • ${esc(s.district)}${s.zone ? ` (Z-${esc(s.zone)})` : s.block ? ` (${esc(s.block)})` : ''} • ${esc(s.management)}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">${esc(s.board === 'CBSE' ? s.boardRaw : s.levelLabel)}</span>
      </button>
    `).join('') + `<div class="text-[11px] text-emerald-800 px-4 py-2 bg-emerald-50/80 border-t border-emerald-100 font-semibold">Press Enter for the complete search in your selected scope.</div>`;
  }

  function openStatesModal() {
    const states = window.INDIA_STATES || [];
    const legacy=window.Store.getStateCounts(), national=window.NationalDirectory.getMeta();
    const sc={byCode:national?.counts||legacy.byCode,liveCount:national?Object.keys(national.counts).length:legacy.liveCount};
    const html = `
      <div class="p-6 sm:p-7 space-y-5">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 class="font-display font-bold text-lg text-navy-900">All-India States & UTs Directory (${sc.liveCount} Live / ${states.length} Total)</h3>
            <p class="text-xs text-slate-500 mt-0.5">Select any state or UT to load its school directory directly in the main search.</p>
          </div>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[65vh] overflow-y-auto pr-1">
          ${states.map((st) => {
            const cnt = sc.byCode[st.code] || 0;
            const isLive = national ? Object.hasOwn(national.counts,st.code) : cnt > 0;
            return `
              <div class="rounded-xl border ${isLive ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/70'} p-3.5 flex flex-col gap-2">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="font-bold text-sm text-navy-900">${esc(st.name)}</div>
                    <div class="text-[10px] font-mono text-slate-500">${esc(st.type)} • Code: ${esc(st.code)} • UDISE+: ${esc(st.udiseCode)}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isLive ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}">${isLive ? 'LIVE' : 'Soon'}</span>
                </div>
                ${isLive ? `
                  <button type="button" data-select-state="${esc(st.code)}" class="w-full py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold">
                    Browse ${cnt.toLocaleString('en-IN')} records →
                  </button>
                ` : `<div class="text-[11px] text-slate-500">Directory not available; use the official source below.</div>`}
                <div class="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] pt-1 border-t border-slate-200/70">
                  ${(st.portals || []).map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-700 hover:underline inline-flex items-center gap-0.5">${esc(p.label)}<i data-lucide="external-link" class="w-2.5 h-2.5"></i></a>`).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    window.UI.openModal(html, 'max-w-4xl');
  }

  function openSourcesModal() {
    const meta = window.Store.getMeta();
    const cbse = meta.cbse;
    const mp = meta.mp;
    const mpUdise = meta.mpUdise;
    const html = `
      <div class="p-6 sm:p-7 space-y-5">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 class="font-display font-bold text-lg text-navy-900">Official All-India Directory Sources & Notes</h3>
            <p class="text-xs text-slate-500 mt-0.5">Delhi DoE (${Number(meta.totalRecords || 0).toLocaleString('en-IN')}) • Delhi CBSE SARAS (${Number(cbse?.totalSarasRecords || 0).toLocaleString('en-IN')})${mp ? ` • MP CBSE SARAS (${Number(mp.totalRecords || 0).toLocaleString('en-IN')} + ${mp.disaffiliatedCount || 0} disaffiliated)` : ''}${mpUdise ? ` • MP UDISE+ (${Number(mpUdise.totalRecords || 0).toLocaleString('en-IN')})` : ''}</p>
          </div>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>

        ${mpUdise ? `
          <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2.5 text-xs text-emerald-950">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold flex items-center gap-1.5 text-sm"><i data-lucide="database" class="w-4 h-4 text-emerald-700"></i> ${esc(mpUdise.title)} (${esc(mpUdise.license || 'ODbL 1.0')})</div>
              <a href="${esc(mpUdise.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-navy-800 hover:underline">Open Dataset Source</a>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-navy-900">${Number(mpUdise.totalRecords).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Total MP UDISE+</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-emerald-700">${Number(mpUdise.privateUnaided).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Private Unaided</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-sky-700">${Number(mpUdise.privateMadrasa).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Private Madrasas</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-amber-700">${Number(mpUdise.govtAidedStateLabel).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Govt Aided*</div></div>
            </div>
            <ul class="list-disc pl-5 space-y-1 text-[11px] text-emerald-900">
              ${(mpUdise.notes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
            </ul>
            <div class="flex flex-wrap gap-3 pt-1 text-[11px]">
              <a href="${mpPath()}" class="font-semibold text-navy-800 underline">MP Block Filter & CSV Export Tool →</a>
            </div>
          </div>
        ` : ''}

        ${mp ? `
          <div class="bg-sky-50/70 border border-sky-200 rounded-xl p-4 space-y-2.5 text-xs text-sky-950">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold flex items-center gap-1.5 text-sm"><i data-lucide="map-pin" class="w-4 h-4 text-sky-700"></i> Madhya Pradesh — CBSE SARAS 7.0 (${esc(mp.asOfDate)})</div>
              <a href="${esc(mp.directoryUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-navy-800 hover:underline">Open SARAS Portal</a>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div class="bg-white rounded-lg p-2 border border-sky-100"><div class="font-extrabold text-base text-navy-900">${Number(mp.totalRecords).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Active MP CBSE</div></div>
              <div class="bg-white rounded-lg p-2 border border-sky-100"><div class="font-extrabold text-base text-emerald-700">${Number(mp.seniorSecondaryCount).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Sr. Secondary</div></div>
              <div class="bg-white rounded-lg p-2 border border-sky-100"><div class="font-extrabold text-base text-sky-700">${Number(mp.secondaryCount).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Secondary</div></div>
              <div class="bg-white rounded-lg p-2 border border-sky-100"><div class="font-extrabold text-base text-red-700">${mp.disaffiliatedCount + mp.closedCount}</div><div class="text-[10px] text-slate-500">Disaffiliated / Closed</div></div>
            </div>
            <ul class="list-disc pl-5 space-y-1 text-[11px] text-sky-900">
              ${(mp.notes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
            </ul>
            <div class="flex flex-wrap gap-3 pt-1 text-[11px]">
              ${(mp.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-navy-800 underline">${esc(s.label)}</a>`).join('')}
            </div>
          </div>
        ` : ''}

        ${cbse ? `
          <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3 text-xs text-emerald-950">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold flex items-center gap-1.5 text-sm"><i data-lucide="award" class="w-4 h-4 text-emerald-700"></i> CBSE SARAS Directory (Delhi • 19 Dec 2026)</div>
              <a href="${esc(cbse.directoryUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-bold text-navy-800 hover:underline">Open CBSE SARAS Portal <i data-lucide="external-link" class="w-3 h-3"></i></a>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-navy-900">${Number(cbse.totalSarasRecords).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Total SARAS</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-emerald-700">${Number(cbse.seniorSecondaryCount).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Sr. Secondary</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-sky-700">${Number(cbse.secondaryCount).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Secondary</div></div>
              <div class="bg-white rounded-lg p-2 border border-emerald-100"><div class="font-extrabold text-base text-navy-800">${Number(cbse.matchedToDoeCount).toLocaleString('en-IN')} / ${Number(cbse.unmatchedSarasCount).toLocaleString('en-IN')}</div><div class="text-[10px] text-slate-500">Matched / Only</div></div>
            </div>
            <ul class="list-disc pl-5 space-y-1 text-[11px] leading-relaxed text-emerald-900">
              ${(cbse.notes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
            </ul>
            ${(cbse.districtSummary || []).length ? `
              <div class="bg-white border border-emerald-100 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                <table class="w-full text-left text-[11px]">
                  <thead class="bg-emerald-50 sticky top-0 text-emerald-900">
                    <tr><th class="px-3 py-1.5">SARAS District</th><th class="px-2 py-1.5 text-right">Secondary</th><th class="px-2 py-1.5 text-right">Sr. Sec.</th><th class="px-3 py-1.5 text-right">Total</th></tr>
                  </thead>
                  <tbody class="divide-y divide-emerald-50">
                    ${cbse.districtSummary.map((d) => `<tr><td class="px-3 py-1 font-medium text-slate-800">${esc(d.district)}</td><td class="px-2 py-1 text-right text-slate-600">${d.secondary}</td><td class="px-2 py-1 text-right text-slate-600">${d.seniorSecondary}</td><td class="px-3 py-1 text-right font-bold text-navy-900">${d.total}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5 text-xs text-amber-950">
          <div class="font-bold flex items-center gap-1.5"><i data-lucide="info" class="w-4 h-4 text-amber-700"></i> Delhi DoE Coverage Disclaimers</div>
          <ul class="list-disc pl-5 space-y-1 leading-relaxed">
            ${(meta.notes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
          </ul>
        </div>

        <div class="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 sticky top-0 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th class="px-4 py-2.5">Directory / Record</th>
                <th class="px-3 py-2.5">Rows / Scope</th>
                <th class="px-4 py-2.5 text-right">Official Link</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${(meta.sources || []).map((src) => `
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-2.5 font-semibold text-navy-900">${esc(src.label)}</td>
                  <td class="px-3 py-2.5 text-slate-600">${esc(src.scope)}</td>
                  <td class="px-4 py-2.5 text-right">
                    ${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-semibold text-navy-700 hover:underline">Open <i data-lucide="external-link" class="w-3 h-3"></i></a>` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    window.UI.openModal(html, 'max-w-3xl');
  }

  function render(state) {
    const allSchools = window.Store.getSchools();
    const baseSchools=window.Store.getBaseSchools();
    const national=window.NationalDirectory.getMeta();
    const nl=state.nationalLoad||{};
    const stateOptions=[...(window.INDIA_STATES||[])].sort((a,b)=>a.name.localeCompare(b.name));
    const filtered = getFilteredSchools(state);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.max(1, Math.min(state.page || 1, totalPages));
    const startIdx = (page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    const f = state.filters;
    const legacy=window.Store.getStateCounts();
    const sc={byCode:national?.counts||legacy.byCode,liveCount:national?Object.keys(national.counts).length:legacy.liveCount,totalStatesAndUTs:stateOptions.length};
    const nationalTotal=national?.total||baseSchools.length;
    const stateScope = f.state && f.state !== 'All' ? allSchools.filter((s) => s.stateCode === f.state) : allSchools;
    const counts = new Map();
    for (const s of stateScope) {
      if (s.district) counts.set(s.district, (counts.get(s.district) || 0) + 1);
    }
    const districts = Array.from(counts).sort((a, b) => a[0].localeCompare(b[0]));
    const doeUnaided = allSchools.filter((s) => s.management === 'DOE Unaided').length;
    const govtCount = allSchools.filter((s) => s.management === 'Government').length;
    const mcdTotal = allSchools.filter((s) => String(s.management).toUpperCase().startsWith('MCD')).length;
    const cbseTotal = allSchools.filter((s) => s.board === 'CBSE').length;
    const sarasMatchedCount = allSchools.filter((s) => s.sarasListed && !s.isSarasOnly).length;
    const sarasOnlyCount = allSchools.filter((s) => s.isSarasOnly).length;
    const dlCount = sc.byCode['DL'] || 0;
    const mpCount = sc.byCode['MP'] || 0;
    const stateName=stateOptions.find(s=>s.code===f.state)?.name||'All India';
    const managementCounts=new Map(), categoryCounts=new Map();
    for(const school of stateScope){
      if(school.management)managementCounts.set(school.management,(managementCounts.get(school.management)||0)+1);
      if(school.managementCategory)categoryCounts.set(school.managementCategory,(categoryCounts.get(school.managementCategory)||0)+1);
    }
    const operations=[...new Set(stateScope.map(s=>s.operationalStatus||'Not available'))].sort();
    const stateOptionHtml=stateOptions.map(st=>`<option value="${esc(st.code)}" ${f.state===st.code?'selected':''}>${esc(st.name)} (${(sc.byCode[st.code]||0).toLocaleString('en-IN')})</option>`).join('');
    const stateStatus=nl.loading ? `Loading ${esc(stateName)} directory… ${esc(nl.progress||'')}` : nl.error ? esc(nl.error) : nl.limited ? `Nationwide search found ${nl.total.toLocaleString('en-IN')} source matches; showing the first 3,000 national records. Choose a state or narrow the query for complete results.` : nl.short ? 'Use at least 3 characters for nationwide search or select a state.' : f.state==='All' && !state.searchQuery ? 'Choose a state to browse every school in its national directory, or submit a name/UDISE+ search across India. The cards below initially show the existing detailed directory.' : f.state!=='All' && national && (national.counts[f.state]===0) ? 'The source contains zero eligible records for this state/UT.' : '';


    return `
      <div class="view-enter">
        <!-- Honest Coverage Notice Banner -->
        <div class="bg-amber-50 border-b border-amber-200/90">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-navy-800 text-white font-bold text-[10px] tracking-wider shrink-0">
                ALL-INDIA PORTAL
              </span>
              <p class="text-amber-950 font-medium truncate">
                <strong>${nationalTotal.toLocaleString('en-IN')} directory records</strong> • ${sc.liveCount} / ${sc.totalStatesAndUTs} States & UTs covered. “Unverified” ≠ safe or flagged.
              </p>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <button type="button" data-action="open-states" class="inline-flex items-center gap-1 font-bold text-navy-800 hover:text-navy-600 underline underline-offset-2 text-xs">
                <i data-lucide="map" class="w-3.5 h-3.5"></i>
                <span>All 36 States & UTs</span>
              </button>
              <a href="#records" data-nav="records" class="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-700 underline underline-offset-2 text-xs">
                <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                <span>All India Court / FIR &amp; Public Records</span>
              </a>
              <button type="button" data-action="open-sources" class="inline-flex items-center gap-1 font-bold text-navy-800 hover:text-navy-600 underline underline-offset-2 text-xs">
                <span>Sources</span>
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Hero Section -->
        <section class="hero-surface text-white">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div class="max-w-3xl mx-auto text-center">
              <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-emerald-200 mb-4">
                <i data-lucide="badge-check" class="w-4 h-4 text-emerald-400"></i>
                <span>All-India School Directory • ${sc.liveCount} / ${sc.totalStatesAndUTs} States & UTs</span>
              </div>
              <h1 class="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-tight text-white">
                ${window.t('hero.title')}
              </h1>
              <p class="mt-3.5 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl mx-auto">
                Search <strong>${nationalTotal.toLocaleString('en-IN')}</strong> national UDISE+ records plus existing detailed school records. Search by school name, district, block, UDISE+ code, pincode or available affiliation number.
              </p>

              <!-- Nationwide state filter (same search and report cards) -->
              <div class="mt-5 flex flex-wrap justify-center items-center gap-2">
                <label for="hero-state-select" class="text-sm font-semibold text-slate-100">State / UT</label>
                <select id="hero-state-select" class="max-w-full px-4 py-2 rounded-xl bg-white text-navy-900 text-sm font-semibold">
                  <option value="All" ${f.state==='All'?'selected':''}>All India (${nationalTotal.toLocaleString('en-IN')})</option>
                  ${stateOptionHtml}
                </select>
                <button type="button" data-action="open-states" class="px-3.5 py-2 rounded-xl text-xs font-bold border border-white/35 text-emerald-200">Browse all states</button>
              </div>

              <!-- Smart Search Box -->
              <div class="mt-6 relative max-w-2xl mx-auto text-left">
                <form id="hero-search-form" class="bg-white rounded-2xl p-2 shadow-panel flex flex-col sm:flex-row gap-2">
                  <div class="flex items-center gap-2.5 flex-1 px-3 py-2">
                    <i data-lucide="search" class="w-5 h-5 text-slate-400 shrink-0"></i>
                    <input
                      id="hero-search-input"
                      type="text"
                      value="${esc(state.searchQuery)}"
                      placeholder="School name, district, UDISE+ code, pincode..."
                      autocomplete="off"
                      class="w-full bg-transparent text-slate-900 placeholder:text-slate-400 text-sm sm:text-base focus:outline-none"
                    />
                    ${state.searchQuery ? `<button type="button" id="hero-search-clear" class="p-1 text-slate-400 hover:text-slate-700" aria-label="Clear search"><i data-lucide="x" class="w-4 h-4"></i></button>` : ''}
                  </div>
                  <button type="submit" class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm transition-colors shrink-0 shadow-sm">
                    <span>${window.t('hero.searchBtn')}</span>
                    <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  </button>
                </form>

                <!-- Instant Autocomplete Dropdown -->
                <div id="search-autocomplete" class="hidden absolute left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-panel overflow-hidden z-30"></div>

                <!-- Suggested Queries -->
                <div class="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
                  <span class="font-medium text-slate-400">${window.t('hero.tryLabel')}</span>
                  <button type="button" data-quick-search="Indore" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Indore (MP)</button>
                  <button type="button" data-quick-search="Bhopal" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Bhopal (MP)</button>
                  <button type="button" data-quick-search="1000001" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">MP Aff: 1000001</button>
                  <button type="button" data-quick-search="Dwarka" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Dwarka (DL)</button>
                  <button type="button" data-quick-search="2730078" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">DL Aff: 2730078</button>
                </div>
              </div>
            </div>

            <!-- Live Stats Strip -->
            <div class="mt-9 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto">
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-white">${nationalTotal.toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-slate-200 mt-0.5">National directory records</div>
              </div>
              <div class="bg-emerald-500/15 backdrop-blur-sm border border-emerald-400/25 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-emerald-300">${sc.liveCount} / ${sc.totalStatesAndUTs}</div>
                <div class="text-xs font-medium text-emerald-100 mt-0.5">States / UTs covered</div>
              </div>
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-sky-300">${cbseTotal.toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-sky-100 mt-0.5">CBSE SARAS (DL + MP)</div>
              </div>
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-white">${(national?.statusCounts?.Operational||0).toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-slate-200 mt-0.5">Operational (source status)</div>
              </div>
            </div>
          </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div class="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div><h2 class="font-display font-bold text-lg text-navy-900">All India School Directory</h2>
            <p class="text-sm text-slate-600 mt-1">Select any of 36 states/UTs in the main search. National source: September 2026 UDISE+ KYS snapshot; private/unaided, aided and unrecognized source categories, including historical statuses. <a class="underline text-navy-700" href="https://github.com/DavidChristopherNelson/india-school-coordinates/releases/tag/v1.0" target="_blank" rel="noopener">Source (ODbL 1.0)</a>.</p></div>
            <button type="button" data-action="open-states" class="bg-emerald-600 hover:bg-emerald-700 rounded-xl text-white px-4 py-2.5 text-sm font-bold">Choose State / UT</button>
          </div>
        </section>
        ${window.Community.newsPanel()}

        <!-- Registry Filters & Results -->
        <section id="registry-section" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9">
          <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-5 mb-7 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <i data-lucide="sliders-horizontal" class="w-4 h-4 text-navy-800"></i>
                <h2 class="font-display font-bold text-base text-navy-900">Filter All-India Registry</h2>
              </div>
              <div class="flex flex-wrap items-center gap-3">
                <div class="flex items-center gap-2 text-xs">
                  <label for="state-select" class="text-slate-500 font-medium">State:</label>
                  <select id="state-select" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-navy-900 focus:border-navy-600 focus:outline-none">
                    <option value="All" ${f.state === 'All' ? 'selected' : ''}>All India (${nationalTotal.toLocaleString('en-IN')})</option>
                    ${stateOptionHtml}
                  </select>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <label for="district-select" class="text-slate-500 font-medium">District:</label>
                  <select id="district-select" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-navy-600 focus:outline-none">
                    <option value="All" ${f.district === 'All' ? 'selected' : ''}>All Districts (${districts.length})</option>
                    ${districts.map(([dName, cnt]) => `<option value="${esc(dName)}" ${f.district === dName ? 'selected' : ''}>${esc(dName)} (${cnt})</option>`).join('')}
                  </select>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <label for="sort-select" class="text-slate-500 font-medium">Sort:</label>
                  <select id="sort-select" class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-navy-600 focus:outline-none">
                    <option value="cbseFirst" ${state.sortBy === 'cbseFirst' ? 'selected' : ''}>CBSE Matched First</option>
                    <option value="name" ${state.sortBy === 'name' ? 'selected' : ''}>Name (A–Z)</option>
                    <option value="schoolId" ${state.sortBy === 'schoolId' ? 'selected' : ''}>School ID / UDISE+</option>
                    <option value="rating" ${state.sortBy === 'rating' ? 'selected' : ''}>${window.t(window.Ratings.shared ? 'rating.sort' : 'rating.mySort')}</option>
                    <option value="trust" ${state.sortBy === 'trust' ? 'selected' : ''}>Verified Trust First</option>
                    <option value="flagged" ${state.sortBy === 'flagged' ? 'selected' : ''}>Alerts First</option>
                  </select>
                </div>
                <button type="button" id="reset-filters-btn" class="text-xs font-semibold text-navy-700 hover:text-navy-900 underline underline-offset-2">${window.t('common.resetFilters')}</button>
              </div>
            </div>

            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Management — ${esc(stateName)}</div>
              <div class="flex flex-wrap gap-1.5">
                ${renderChip('management','All','All categories',f.management)}
                ${[...categoryCounts].map(([cat,n])=>renderChip('management','Category:'+cat,cat+' ('+n.toLocaleString('en-IN')+')',f.management)).join('')}
                ${[...managementCounts].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([name,n])=>renderChip('management',name,name+' ('+n.toLocaleString('en-IN')+')',f.management)).join('')}
              </div>
              <p class="text-[11px] text-slate-500 mt-1.5">Aided and unrecognized source labels do not guarantee private ownership or current recognition. Detailed legacy records are kept separately if no exact UDISE+ match exists.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <label for="operation-select" class="font-semibold text-slate-600">School operating status:</label>
              <select id="operation-select" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <option value="All" ${!f.operation||f.operation==='All'?'selected':''}>All statuses</option>
                ${operations.map(v=>`<option value="${esc(v)}" ${f.operation===v?'selected':''}>${esc(v)}</option>`).join('')}
              </select>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">School Level</div>
                <div class="flex flex-wrap gap-1.5">
                  ${renderChip('level', 'All', 'All', f.level)}
                  ${renderChip('level', 'Primary', 'Primary', f.level)}
                  ${renderChip('level', 'Middle', 'Middle', f.level)}
                  ${renderChip('level', 'Secondary', 'Secondary', f.level)}
                  ${renderChip('level', 'Senior Secondary', 'Sr. Secondary', f.level)}
                </div>
              </div>
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Gender</div>
                <div class="flex flex-wrap gap-1.5">
                  ${renderChip('gender', 'All', 'All', f.gender)}
                  ${renderChip('gender', 'Co-ed', 'Co-ed', f.gender)}
                  ${renderChip('gender', 'Boys', 'Boys', f.gender)}
                  ${renderChip('gender', 'Girls', 'Girls', f.gender)}
                </div>
              </div>
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Board Affiliation</div>
                <div class="flex flex-wrap gap-1.5">
                  ${renderChip('board', 'All', 'All', f.board)}
                  ${renderChip('board', 'CBSE', `CBSE (${cbseTotal.toLocaleString('en-IN')})`, f.board)}
                  ${renderChip('board', 'SARAS_MATCHED', `DoE+SARAS (${sarasMatchedCount})`, f.board)}
                  ${renderChip('board', 'SARAS_ONLY', `SARAS Only (${sarasOnlyCount.toLocaleString('en-IN')})`, f.board)}
                  ${renderChip('board', 'Unverified', 'Unverified', f.board)}
                </div>
              </div>
            </div>
          </div>

          ${stateStatus ? `<div role="status" class="mb-4 rounded-xl border ${nl.error?'border-red-200 bg-red-50 text-red-800':'border-sky-200 bg-sky-50 text-sky-900'} px-4 py-3 text-sm">${stateStatus}${nl.loading?` <span id="national-load-progress"></span>`:''}${nl.error?` <button type="button" data-action="retry-national" class="font-bold underline">Retry</button>`:''}</div>` : ''}
          <!-- Results Count + Page Indicator -->
          <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
            <p class="text-sm text-slate-600">
              Showing <strong class="text-navy-900">${filtered.length ? startIdx + 1 : 0}–${Math.min(startIdx + PAGE_SIZE, filtered.length)}</strong> of <strong class="text-navy-900">${filtered.length.toLocaleString('en-IN')}</strong> matching schools
              ${state.searchQuery ? `<span class="ml-1">for “<strong class="text-navy-900">${esc(state.searchQuery)}</strong>”</span>` : ''}
            </p>
            <div class="flex items-center gap-2 text-xs text-slate-500">
              <span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">Page ${page} / ${totalPages}</span>
            </div>
          </div>

          <!-- Cards Grid -->
          ${nl.loading ? `<div class="bg-white rounded-2xl p-8 text-center text-slate-600">Loading nationwide records…</div>` : pageItems.length > 0 ? `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              ${pageItems.map((s) => renderCard(s, state.compareIds)).join('')}
            </div>

            <!-- Pagination Controls -->
            ${totalPages > 1 ? `
              <div class="mt-8 flex flex-wrap items-center justify-center gap-2">
                <button type="button" data-page-nav="1" ${page <= 1 ? 'disabled' : ''} class="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40">« First</button>
                <button type="button" data-page-nav="${page - 1}" ${page <= 1 ? 'disabled' : ''} class="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40">‹ Prev</button>
                <span class="px-4 py-2 rounded-lg bg-navy-800 text-white text-xs font-bold">Page ${page} of ${totalPages}</span>
                <button type="button" data-page-nav="${page + 1}" ${page >= totalPages ? 'disabled' : ''} class="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40">Next ›</button>
                <button type="button" data-page-nav="${totalPages}" ${page >= totalPages ? 'disabled' : ''} class="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40">Last »</button>
              </div>
            ` : ''}
          ` : `
            <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-card">
              <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <i data-lucide="search-x" class="w-6 h-6"></i>
              </div>
              <h3 class="font-display font-bold text-lg text-navy-900">${window.t('filters.noResultsTitle')}</h3>
              <p class="text-sm text-slate-500 mt-1 max-w-md mx-auto">${window.t('filters.noResultsDesc')}</p>
              <button type="button" id="empty-reset-btn" class="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold">
                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                ${window.t('common.resetFilters')}
              </button>
            </div>
          `}
        </section>

        <!-- How It Works -->
        <section class="bg-white border-y border-slate-200/80 py-12 mt-4">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="text-center max-w-2xl mx-auto mb-9">
              <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-2">${window.t('how.eyebrow')}</div>
              <h2 class="font-display font-extrabold text-2xl sm:text-3xl text-navy-900">${window.t('how.title')}</h2>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div class="bg-slate-50 rounded-2xl border border-slate-200/80 p-6">
                <div class="w-11 h-11 rounded-xl bg-navy-800 text-white flex items-center justify-center mb-4"><i data-lucide="search" class="w-5 h-5"></i></div>
                <h3 class="font-display font-bold text-lg text-navy-900">${window.t('how.step1Title')}</h3>
                <p class="mt-2 text-sm text-slate-600 leading-relaxed">${window.t('how.step1Desc')}</p>
              </div>
              <div class="bg-slate-50 rounded-2xl border border-slate-200/80 p-6">
                <div class="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-4"><i data-lucide="shield-check" class="w-5 h-5"></i></div>
                <h3 class="font-display font-bold text-lg text-navy-900">${window.t('how.step2Title')}</h3>
                <p class="mt-2 text-sm text-slate-600 leading-relaxed">${window.t('how.step2Desc')}</p>
              </div>
              <div class="bg-slate-50 rounded-2xl border border-slate-200/80 p-6">
                <div class="w-11 h-11 rounded-xl bg-amber-600 text-white flex items-center justify-center mb-4"><i data-lucide="scale" class="w-5 h-5"></i></div>
                <h3 class="font-display font-bold text-lg text-navy-900">${window.t('how.step3Title')}</h3>
                <p class="mt-2 text-sm text-slate-600 leading-relaxed">${window.t('how.step3Desc')}</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  return { render, renderAutocomplete, getFilteredSchools, openSourcesModal, openStatesModal };
})();
