/**
 * SchoolCheck India — Homepage & Smart Search View (6,338 Real Delhi Schools)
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

      if (f.district && f.district !== 'All' && s.district !== f.district) return false;

      if (f.management && f.management !== 'All') {
        if (f.management === 'Other') {
          const core = ['DOE Unaided', 'Government', 'MCD', 'MCD Unaided', 'DOE Unaided Under RTE', 'Aided', 'KVS', 'NDMC', 'CBSE SARAS (DoE ID Unmatched)'];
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
        if (f.level === 'Middle' && !s.levelLabel.toLowerCase().includes('middle')) return false;
        else if (f.level !== 'Middle' && !(s.levels || []).includes(f.level)) return false;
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
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-navy-50 text-navy-800 border border-navy-100">${esc(school.management)}</span>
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
              <div class="text-slate-400 font-medium">${school.isSarasOnly ? 'CBSE Aff. / Code' : 'School ID / Zone'}</div>
              <div class="font-mono font-semibold text-slate-700 truncate">${school.isSarasOnly ? `${esc(school.affiliationCode)} • ${esc(school.cbseSchoolCode || '—')}` : `${esc(school.schoolId)} • Z-${esc(school.zone || '—')}`}</div>
            </div>
            <div>
              <div class="text-slate-400 font-medium">${school.sarasListed && !school.isSarasOnly ? 'SARAS Code / Head' : school.isSarasOnly ? 'Head / Principal' : 'UDISE+ Code'}</div>
              <div class="font-semibold ${!school.sarasListed && school.udiseCheck === 'Missing' ? 'text-amber-700 font-mono' : 'text-slate-700'} ${school.sarasListed ? '' : 'font-mono'} truncate" title="${esc(school.principal || school.udiseCode)}">${school.sarasListed && !school.isSarasOnly ? `${esc(school.cbseSchoolCode || '—')}${school.principal ? ` • ${esc(school.principal)}` : ''}` : school.isSarasOnly ? esc(school.principal || 'Not Listed') : esc(school.udiseCode)}</div>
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

  function renderAutocomplete(query) {
    const q = (query || '').trim().toLowerCase();
    if (q.length < 2) return '';
    const schools = window.Store.getSchools();
    const matches = window.Directory.search(schools, q, { limit: 7 });
    if (!matches.length) {
      return `<div class="p-4 text-sm text-slate-500 text-center">No instant matches for “${esc(query)}”. Press Enter to search all ${schools.length.toLocaleString('en-IN')} schools.</div>`;
    }
    return matches.map((s) => `
      <button type="button" data-action="open-school" data-id="${esc(s.id)}" class="w-full px-4 py-3 text-left hover:bg-navy-50/70 transition-colors flex items-center justify-between gap-3 border-b border-slate-100 last:border-0">
        <div class="min-w-0">
          <div class="font-semibold text-sm text-navy-900 truncate">${esc(s.name)}</div>
          <div class="text-xs text-slate-500 truncate">ID: ${esc(s.schoolId)} • ${esc(s.district)} (Z-${esc(s.zone)}) • ${esc(s.management)}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">${esc(s.board === 'CBSE' ? s.boardRaw : s.levelLabel)}</span>
      </button>
    `).join('');
  }

  function openSourcesModal() {
    const meta = window.Store.getMeta();
    const cbse = meta.cbse;
    const html = `
      <div class="p-6 sm:p-7 space-y-5">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 class="font-display font-bold text-lg text-navy-900">Official Delhi Directory Sources & Notes</h3>
            <p class="text-xs text-slate-500 mt-0.5">As of ${esc(meta.asOfDate || '2026-12-19')} • DoE: ${Number(meta.totalRecords || 0).toLocaleString('en-IN')} records${cbse ? ` • CBSE SARAS: ${Number(cbse.totalSarasRecords || 0).toLocaleString('en-IN')} records (${cbse.matchedToDoeCount} matched + ${cbse.unmatchedSarasCount} standalone)` : ''}</p>
          </div>
          <button type="button" data-close-modal class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>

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
    const filtered = getFilteredSchools(state);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.max(1, Math.min(state.page || 1, totalPages));
    const startIdx = (page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    const counts = new Map();
    for (const s of allSchools) {
      if (s.district) counts.set(s.district, (counts.get(s.district) || 0) + 1);
    }
    const districts = Array.from(counts).sort((a, b) => a[0].localeCompare(b[0]));
    const doeUnaided = allSchools.filter((s) => s.management === 'DOE Unaided').length;
    const govtCount = allSchools.filter((s) => s.management === 'Government').length;
    const mcdTotal = allSchools.filter((s) => String(s.management).toUpperCase().startsWith('MCD')).length;
    const cbseTotal = allSchools.filter((s) => s.board === 'CBSE').length;
    const sarasMatchedCount = allSchools.filter((s) => s.sarasListed && !s.isSarasOnly).length;
    const sarasOnlyCount = allSchools.filter((s) => s.isSarasOnly).length;

    const f = state.filters;

    return `
      <div class="view-enter">
        <!-- Honest Coverage Notice Banner -->
        <div class="bg-amber-50 border-b border-amber-200/90">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-navy-800 text-white font-bold text-[10px] tracking-wider shrink-0">
                SNAPSHOT
              </span>
              <p class="text-amber-950 font-medium truncate">
                <strong>${allSchools.length.toLocaleString('en-IN')} records loaded</strong>: 6,338 DoE + ${cbseTotal.toLocaleString('en-IN')} CBSE SARAS (${sarasMatchedCount} matched, ${sarasOnlyCount.toLocaleString('en-IN')} standalone). “Unverified” ≠ safe or flagged.
              </p>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <a href="#records" data-nav="records" class="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-700 underline underline-offset-2 text-xs">
                <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                <span>Public Records (20 Dec)</span>
              </a>
              <button type="button" data-action="open-sources" class="inline-flex items-center gap-1 font-bold text-navy-800 hover:text-navy-600 underline underline-offset-2 text-xs">
                <span>View Sources</span>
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
                <span>NCT of Delhi • DoE Edudel + CBSE SARAS (19 Dec 2026)</span>
              </div>
              <h1 class="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-tight text-white">
                ${window.t('hero.title')}
              </h1>
              <p class="mt-3.5 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl mx-auto">
                Search <strong>${allSchools.length.toLocaleString('en-IN')}</strong> official Delhi records by School Name, DoE ID, CBSE Affiliation No., School Code, Principal, UDISE+, District, or Pincode.
              </p>

              <!-- Smart Search Box -->
              <div class="mt-7 relative max-w-2xl mx-auto text-left">
                <form id="hero-search-form" class="bg-white rounded-2xl p-2 shadow-panel flex flex-col sm:flex-row gap-2">
                  <div class="flex items-center gap-2.5 flex-1 px-3 py-2">
                    <i data-lucide="search" class="w-5 h-5 text-slate-400 shrink-0"></i>
                    <input
                      id="hero-search-input"
                      type="text"
                      value="${esc(state.searchQuery)}"
                      placeholder="Name, DoE ID (1001153), CBSE Aff. (2730078), School Code, Principal..."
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
                  <button type="button" data-quick-search="2730078" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Aff: 2730078</button>
                  <button type="button" data-quick-search="2700001" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">KV: 2700001</button>
                  <button type="button" data-quick-search="Dwarka" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Dwarka</button>
                  <button type="button" data-quick-search="Rohini" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">Rohini</button>
                  <button type="button" data-quick-search="110092" class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">110092</button>
                </div>
              </div>
            </div>

            <!-- Live Stats Strip -->
            <div class="mt-9 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto">
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-white">${allSchools.length.toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-slate-200 mt-0.5">Total Portal Records</div>
              </div>
              <div class="bg-emerald-500/15 backdrop-blur-sm border border-emerald-400/25 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-emerald-300">${cbseTotal.toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-emerald-100 mt-0.5">CBSE SARAS (${sarasMatchedCount} Matched)</div>
              </div>
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-sky-300">${doeUnaided.toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-sky-100 mt-0.5">DoE Unaided Private</div>
              </div>
              <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-4 text-center">
                <div class="font-display font-extrabold text-2xl sm:text-3xl text-white">${(govtCount + mcdTotal).toLocaleString('en-IN')}</div>
                <div class="text-xs font-medium text-slate-200 mt-0.5">Govt (${govtCount}) + MCD (${mcdTotal})</div>
              </div>
            </div>
          </div>
        </section>

        ${window.Community.newsPanel()}

        <!-- Registry Filters & Results -->
        <section id="registry-section" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9">
          <div class="bg-white rounded-2xl border border-slate-200 shadow-card p-5 mb-7 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <i data-lucide="sliders-horizontal" class="w-4 h-4 text-navy-800"></i>
                <h2 class="font-display font-bold text-base text-navy-900">Filter Delhi Registry</h2>
              </div>
              <div class="flex flex-wrap items-center gap-3">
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
                    <option value="schoolId" ${state.sortBy === 'schoolId' ? 'selected' : ''}>DoE School ID</option>
                    <option value="rating" ${state.sortBy === 'rating' ? 'selected' : ''}>${window.t(window.Ratings.shared ? 'rating.sort' : 'rating.mySort')}</option>
                    <option value="trust" ${state.sortBy === 'trust' ? 'selected' : ''}>Verified Trust First</option>
                    <option value="flagged" ${state.sortBy === 'flagged' ? 'selected' : ''}>Alerts First</option>
                  </select>
                </div>
                <button type="button" id="reset-filters-btn" class="text-xs font-semibold text-navy-700 hover:text-navy-900 underline underline-offset-2">${window.t('common.resetFilters')}</button>
              </div>
            </div>

            <!-- Management List Chips -->
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Management List</div>
              <div class="flex flex-wrap gap-1.5">
                ${renderChip('management', 'All', `All (${allSchools.length.toLocaleString('en-IN')})`, f.management)}
                ${renderChip('management', 'DOE Unaided', `DOE Unaided (${doeUnaided.toLocaleString('en-IN')})`, f.management)}
                ${renderChip('management', 'Government', `Government (${govtCount.toLocaleString('en-IN')})`, f.management)}
                ${renderChip('management', 'MCD', 'MCD (1,713)', f.management)}
                ${renderChip('management', 'MCD Unaided', 'MCD Unaided (976)', f.management)}
                ${renderChip('management', 'DOE Unaided Under RTE', 'DOE Unaided RTE (506)', f.management)}
                ${renderChip('management', 'Aided', 'Aided (214)', f.management)}
                ${renderChip('management', 'KVS', 'KVS (46)', f.management)}
                ${renderChip('management', 'NDMC', 'NDMC (43)', f.management)}
                ${renderChip('management', 'CBSE SARAS (DoE ID Unmatched)', `SARAS Only (${sarasOnlyCount.toLocaleString('en-IN')})`, f.management)}
                ${renderChip('management', 'Other', 'Other Lists', f.management)}
              </div>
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
          ${pageItems.length > 0 ? `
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

  return { render, renderAutocomplete, getFilteredSchools, openSourcesModal };
})();
