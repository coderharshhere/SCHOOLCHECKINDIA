/**
 * SchoolCheck India — Main SPA Router, State Manager & Event Controller
 */

function savedPreference(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}

function restoreComparison() {
  try {
    const ids = JSON.parse(savedPreference('schoolcheck_compare', '[]'));
    return Array.isArray(ids) ? [...new Set(ids)].slice(0, 3) : [];
  } catch { return []; }
}

window.APP_STATE = {
  route: 'home', // home | profile | compare | report | admin
  schoolId: null,
  lang: savedPreference('schoolcheck_lang', 'en'),
  searchQuery: '',
  sortBy: 'cbseFirst',
  page: 1,
  filters: {
    district: 'All',
    management: 'All',
    board: 'All',
    status: 'All',
    gender: 'All',
    level: 'All'
  },
  compareIds: restoreComparison(),
  comparePincode: '110092',
  profileTab: 'overview',
  reportSchoolId: '',
  lastSubmittedReport: null,
  lookupQuery: '',
  lookupResult: null,
  adminTab: 'schools',
  adminSearch: '',
  adminPage: 1,
  adminPageSize: 25,
  adminFilters: { district: 'All', management: 'All', source: 'All', recStatus: 'All', pocso: 'All', editState: 'All' },
  adminSelectedIds: [],
  adminReportFilter: 'All',
  recordsTab: 'summary',
  recordsSafetyFilter: 'All',
  recordsFeeSearch: '',
  recordsFeeSession: 'All',
  recordsFeeType: 'All',
  recordsFeePage: 1,
  recordsCbseAction: 'All',
  recordsPetitionSearch: ''
};

(function () {
  const appRoot = document.getElementById('app-root');

  function parseHash() {
    const hash = (window.location.hash || '#home').replace(/^#/, '');
    if (hash.startsWith('school/')) {
      return { route: 'profile', schoolId: hash.slice('school/'.length) };
    }
    if (['home', 'compare', 'records', 'report', 'admin'].includes(hash)) {
      return { route: hash, schoolId: null };
    }
    return { route: 'home', schoolId: null };
  }

  function navigate(route, schoolId = null) {
    window.APP_STATE.route = route;
    window.APP_STATE.schoolId = schoolId;
    if (route === 'profile') {
      window.location.hash = `school/${schoolId}`;
    } else {
      window.location.hash = route;
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function applyStaticI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = window.t(key);
    });
    const langLabel = document.getElementById('lang-toggle-label');
    if (langLabel) {
      langLabel.textContent = window.APP_STATE.lang === 'en' ? 'हिन्दी' : 'English';
    }
    document.documentElement.lang = window.APP_STATE.lang;
  }

  function syncNavAndTray() {
    const route = window.APP_STATE.route;
    document.querySelectorAll('.nav-link, .mobile-nav-link').forEach((link) => {
      const target = link.getAttribute('data-nav');
      link.classList.toggle('active', target === route || (route === 'profile' && target === 'home'));
    });

    const compareCount = window.APP_STATE.compareIds.length;
    const pendingCount = window.Store.getPendingReportsCount();

    ['nav-compare-badge', 'mobile-compare-badge'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = compareCount;
      el.classList.toggle('hidden', compareCount === 0);
    });

    ['nav-admin-badge', 'mobile-admin-badge'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = pendingCount;
      el.classList.toggle('hidden', pendingCount === 0);
    });

    // Floating Compare Tray (hide on Compare or Admin screens)
    const tray = document.getElementById('compare-tray');
    const chips = document.getElementById('compare-tray-chips');
    if (tray && chips) {
      const showTray = compareCount > 0 && (route === 'home' || route === 'profile');
      tray.classList.toggle('hidden', !showTray);
      if (showTray) {
        chips.innerHTML = window.APP_STATE.compareIds.map((id) => {
          const s = window.Store.getSchoolById(id);
          if (!s) return '';
          return `
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-medium text-white max-w-[160px]">
              <span class="truncate">${window.UI.escapeHtml(s.shortName || s.name)}</span>
              <button type="button" data-action="toggle-compare" data-id="${window.UI.escapeHtml(id)}" class="hover:text-red-300" aria-label="Remove">
                <i data-lucide="x" class="w-3 h-3"></i>
              </button>
            </span>
          `;
        }).join('');
      }
    }
  }

  function render() {
    applyStaticI18n();
    const st = window.APP_STATE;

    st.compareIds = st.compareIds.filter(id => window.Store.getSchoolById(id));
    try { localStorage.setItem('schoolcheck_compare', JSON.stringify(st.compareIds)); } catch {}
    if (st.route === 'home') {
      appRoot.innerHTML = window.HomeView.render(st);
    } else if (st.route === 'profile') {
      appRoot.innerHTML = window.ProfileView.render(st.schoolId, st);
    } else if (st.route === 'compare') {
      appRoot.innerHTML = window.CompareView.render(st);
    } else if (st.route === 'records') {
      appRoot.innerHTML = window.RecordsView.render(st);
    } else if (st.route === 'report') {
      appRoot.innerHTML = window.ReportView.render(st);
    } else if (st.route === 'admin') {
      appRoot.innerHTML = window.AdminView.render(st);
    }

    syncNavAndTray();
    window.UI.refreshIcons();
    bindViewSpecificEvents();
  }

  function toggleCompare(schoolId) {
    const list = window.APP_STATE.compareIds;
    const idx = list.indexOf(schoolId);
    if (idx >= 0) {
      list.splice(idx, 1);
      window.UI.toast('Removed from comparison list.', 'info');
    } else {
      if (list.length >= 3) {
        window.UI.toast('You can compare up to 3 schools at a time.', 'warning');
        return;
      }
      list.push(schoolId);
      window.UI.toast('Added to side-by-side comparison.', 'success');
    }
    render();
  }

  function resetAllFilters() {
    window.APP_STATE.searchQuery = '';
    window.APP_STATE.page = 1;
    window.APP_STATE.filters = { district: 'All', management: 'All', board: 'All', status: 'All', gender: 'All', level: 'All' };
    render();
  }

  // Filter all records without replacing the rest of a partially completed form.
  function bindSchoolSearch(inputId, selectId, isReport) {
    const input = document.getElementById(inputId);
    const select = document.getElementById(selectId);
    if (!input || !select) return;
    const count = document.getElementById(inputId + '-count');
    input.addEventListener('input', () => {
      const result = window.Directory.search(window.Store.getSchools(), input.value, {
        exclude: isReport ? [] : window.APP_STATE.compareIds
      });
      const visible = result.slice(0, 100);
      select.replaceChildren(new Option(result.length ? 'Select a school…' : 'No matching schools', ''));
      for (const s of visible) select.add(new Option(`${s.name} · ${s.schoolId} · ${s.district}`, s.id));
      if (isReport) {
        select.add(new Option('+ Unlisted school', '__other__'));
        select.dispatchEvent(new Event('change'));
      }
      count.textContent = `Showing ${visible.length} of ${result.length.toLocaleString('en-IN')} matches.` +
        (visible.length < result.length ? ' Type more to narrow your search.' : '');
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); select.focus(); }
    });
  }

  function bindViewSpecificEvents() {
    if (window.APP_STATE.route === 'profile') window.Ratings.bind(window.APP_STATE.schoolId);
    bindSchoolSearch('compare-search', 'compare-add-select', false);
    bindSchoolSearch('rep-search', 'rep-school-select', true);
    // Homepage Instant Autocomplete & Form
    const searchInput = document.getElementById('hero-search-input');
    const acBox = document.getElementById('search-autocomplete');
    const searchForm = document.getElementById('hero-search-form');
    if (searchInput && acBox) {
      searchInput.addEventListener('input', () => {
        const val = searchInput.value;
        if (val.trim().length >= 2) {
          acBox.innerHTML = window.HomeView.renderAutocomplete(val);
          acBox.classList.remove('hidden');
          window.UI.refreshIcons();
        } else {
          acBox.classList.add('hidden');
        }
      });
      searchInput.addEventListener('blur', () => {
        setTimeout(() => acBox.classList.add('hidden'), 180);
      });
    }
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        window.APP_STATE.searchQuery = searchInput.value.trim();
        window.APP_STATE.page = 1;
        render();
        setTimeout(() => {
          document.getElementById('registry-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      });
    }

    document.getElementById('hero-search-clear')?.addEventListener('click', () => {
      window.APP_STATE.searchQuery = '';
      window.APP_STATE.page = 1;
      render();
    });

    document.getElementById('district-select')?.addEventListener('change', (e) => {
      window.APP_STATE.filters.district = e.target.value;
      window.APP_STATE.page = 1;
      render();
    });

    document.getElementById('sort-select')?.addEventListener('change', (e) => {
      window.APP_STATE.sortBy = e.target.value;
      window.APP_STATE.page = 1;
      render();
    });

    const adminSearch = document.getElementById('admin-school-search');
    if (adminSearch) {
      let timer = null;
      adminSearch.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          window.APP_STATE.adminSearch = adminSearch.value;
          window.APP_STATE.adminPage = 1;
          const pos = adminSearch.selectionStart;
          render();
          const el = document.getElementById('admin-school-search');
          if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
        }, 250);
      });
    }

    document.querySelectorAll('[data-admin-filter]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.getAttribute('data-admin-filter');
        window.APP_STATE.adminFilters[key] = sel.value;
        window.APP_STATE.adminPage = 1;
        render();
      });
    });

    document.getElementById('admin-reset-filters-btn')?.addEventListener('click', () => {
      window.APP_STATE.adminSearch = '';
      window.APP_STATE.adminPage = 1;
      window.APP_STATE.adminFilters = { district: 'All', management: 'All', source: 'All', recStatus: 'All', pocso: 'All', editState: 'All' };
      render();
    });

    document.getElementById('admin-page-size')?.addEventListener('change', (e) => {
      window.APP_STATE.adminPageSize = Number(e.target.value) || 25;
      window.APP_STATE.adminPage = 1;
      render();
    });

    document.getElementById('admin-page-jump')?.addEventListener('change', (e) => {
      window.APP_STATE.adminPage = Math.max(1, Number(e.target.value) || 1);
      render();
    });

    document.getElementById('admin-select-all-page')?.addEventListener('change', (e) => {
      const checked = e.target.checked;
      const filtered = window.AdminView.getAdminFilteredSchools(window.APP_STATE);
      const size = Number(window.APP_STATE.adminPageSize) || 25;
      const page = Number(window.APP_STATE.adminPage) || 1;
      const pageIds = filtered.slice((page - 1) * size, page * size).map((s) => s.id);
      const set = new Set(window.APP_STATE.adminSelectedIds || []);
      pageIds.forEach((id) => (checked ? set.add(id) : set.delete(id)));
      window.APP_STATE.adminSelectedIds = Array.from(set);
      render();
    });

    document.querySelectorAll('[data-admin-row-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-admin-row-check');
        const set = new Set(window.APP_STATE.adminSelectedIds || []);
        if (cb.checked) set.add(id);
        else set.delete(id);
        window.APP_STATE.adminSelectedIds = Array.from(set);
        render();
      });
    });

    document.getElementById('bulk-clear-btn')?.addEventListener('click', () => {
      window.APP_STATE.adminSelectedIds = [];
      render();
    });

    document.getElementById('bulk-apply-btn')?.addEventListener('click', handleAction(async () => {
      const act = document.getElementById('bulk-action-select')?.value || '';
      const ids = window.APP_STATE.adminSelectedIds || [];
      if (!act || !ids.length) {
        window.UI.toast('Choose a bulk action first.', 'warning');
        return;
      }
      if (act === 'export') {
        const list = ids.map((id) => window.Store.getSchoolById(id)).filter(Boolean);
        downloadTextFile(window.Store.exportSchoolsCSV(list), `schoolcheck-selected-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
        window.UI.toast(`Exported ${list.length} selected school(s) to CSV.`, 'success');
        return;
      }
      if (act === 'delete') {
        if (!confirm(`Move ${ids.length} selected school(s) to Trash Bin? (You can restore anytime from Edits & Trash.)`)) return;
        const cnt = await window.Store.bulkDeleteSchools(ids);
        window.APP_STATE.adminSelectedIds = [];
        window.UI.toast(`Moved ${cnt} school(s) to Trash.`, 'info');
        render();
        return;
      }
      const [field, val] = act.split(':');
      const cnt = await window.Store.bulkUpdateSchools(ids, (existing) => {
        if (field === 'rec') return { recognition: { ...(existing.recognition || {}), status: val } };
        if (field === 'pocso') return { safety: { ...(existing.safety || {}), pocsoStatus: val } };
        if (field === 'legal') return { legalStatus: val };
        return null;
      });
      window.APP_STATE.adminSelectedIds = [];
      window.UI.toast(`Updated ${cnt} school(s) successfully.`, 'success');
      render();
    }));

    document.getElementById('admin-export-filtered-csv-btn')?.addEventListener('click', () => {
      const list = window.AdminView.getAdminFilteredSchools(window.APP_STATE);
      downloadTextFile(window.Store.exportSchoolsCSV(list), `schoolcheck-delhi-filtered-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
      window.UI.toast(`Exported ${list.length.toLocaleString('en-IN')} schools to CSV.`, 'success');
    });

    document.getElementById('admin-export-all-csv-btn')?.addEventListener('click', () => {
      const list = window.Store.getSchools();
      downloadTextFile(window.Store.exportSchoolsCSV(list), `schoolcheck-delhi-all-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
      window.UI.toast(`Exported all ${list.length.toLocaleString('en-IN')} schools to CSV.`, 'success');
    });

    document.getElementById('admin-export-json-tab-btn')?.addEventListener('click', () => {
      downloadTextFile(window.Store.exportBackupJSON(), `schoolcheck-india-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      window.UI.toast('JSON backup downloaded.', 'success');
    });

    document.getElementById('admin-download-template-csv-btn')?.addEventListener('click', () => {
      const tmpl = 'schoolId,affiliationCode,recognitionStatus,validUntil,legalStatus,pocsoStatus,feeStatus,tuitionAnnual,developmentAnnual,transportAnnual,principal,phone,website\r\nEXAMPLE-ID,EXAMPLE-CODE,Recognized,2029-03-31,Unverified,Unverified,Verified,72000,12000,24000,EXAMPLE NAME,,https://example.edu.in\r\n';
      downloadTextFile('\uFEFF' + tmpl, 'schoolcheck-bulk-update-template.csv', 'text/csv;charset=utf-8');
      window.UI.toast('Sample CSV template downloaded.', 'info');
    });

    document.getElementById('admin-import-json-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const box = document.getElementById('admin-import-status');
      if (!file) return;
      try {
        const text = await file.text();
        const res = await window.Store.importBackupJSON(text);
        if (box) {
          box.className = 'text-xs rounded-xl p-3 border bg-emerald-50 border-emerald-200 text-emerald-900';
          box.textContent = `Imported successfully: ${res.overrides} edits, ${res.custom} custom schools, ${res.deleted} trashed, ${res.reports} reports.`;
        }
        window.UI.toast('Backup JSON restored!', 'success');
        setTimeout(() => render(), 600);
      } catch (err) {
        if (box) {
          box.className = 'text-xs rounded-xl p-3 border bg-red-50 border-red-200 text-red-900';
          box.textContent = 'Import failed: ' + err.message;
        }
      }
    });

    document.getElementById('admin-bulk-csv-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const box = document.getElementById('admin-bulk-csv-status');
      if (!file) return;
      try {
        const text = (await file.text()).replace(/^\uFEFF/, '');
        const rows = parseSimpleCSV(text);
        if (rows.length < 2) throw new Error('CSV must have a header row and at least 1 data row.');
        const headers = rows[0].map((h) => h.trim());
        const all = window.Store.getSchools();
        const bySchoolId = new Map();
        const byAff = new Map();
        all.forEach((s) => {
          if (s.schoolId) bySchoolId.set(String(s.schoolId).trim(), s);
          if (s.affiliationCode && s.affiliationCode !== 'Unverified') byAff.set(String(s.affiliationCode).trim(), s);
        });

        let matched = 0;
        let skipped = 0;
        for (let i = 1; i < rows.length; i++) {
          const vals = rows[i];
          if (!vals.length || vals.every((v) => !v.trim())) continue;
          const obj = {};
          headers.forEach((h, idx) => { obj[h] = (vals[idx] || '').trim(); });
          const target = (obj.schoolId && bySchoolId.get(obj.schoolId)) || (obj.affiliationCode && byAff.get(obj.affiliationCode)) || null;
          if (!target) { skipped++; continue; }
          const next = {
            ...target,
            principal: obj.principal || target.principal,
            phone: obj.phone || target.phone,
            website: obj.website || target.website,
            websiteUrl: obj.website ? normalizeClientUrl(obj.website) : target.websiteUrl,
            legalStatus: obj.legalStatus || target.legalStatus,
            recognition: {
              ...(target.recognition || {}),
              status: obj.recognitionStatus || target.recognition?.status,
              validUntil: obj.validUntil !== undefined && obj.validUntil !== '' ? obj.validUntil : target.recognition?.validUntil
            },
            safety: {
              ...(target.safety || {}),
              pocsoStatus: obj.pocsoStatus || target.safety?.pocsoStatus
            },
            fees: {
              ...(target.fees || {}),
              status: obj.feeStatus || target.fees?.status,
              tuitionAnnual: obj.tuitionAnnual ? Number(obj.tuitionAnnual) : (target.fees?.tuitionAnnual || 0),
              developmentAnnual: obj.developmentAnnual ? Number(obj.developmentAnnual) : (target.fees?.developmentAnnual || 0),
              transportAnnual: obj.transportAnnual ? Number(obj.transportAnnual) : (target.fees?.transportAnnual || 0)
            }
          };
          await window.Store.saveSchool(next);
          matched++;
        }
        if (box) {
          box.className = 'text-xs rounded-xl p-3 border bg-emerald-50 border-emerald-200 text-emerald-900';
          box.textContent = `Bulk CSV complete: ${matched} school(s) updated, ${skipped} unmatched row(s) skipped.`;
        }
        window.UI.toast(`Updated ${matched} schools via CSV!`, 'success');
      } catch (err) {
        if (box) {
          box.className = 'text-xs rounded-xl p-3 border bg-red-50 border-red-200 text-red-900';
          box.textContent = 'CSV update failed: ' + err.message;
        }
      }
    });

    document.getElementById('reset-filters-btn')?.addEventListener('click', resetAllFilters);
    document.getElementById('empty-reset-btn')?.addEventListener('click', resetAllFilters);

    // Records View Events
    const recFeeSearch = document.getElementById('records-fee-search');
    if (recFeeSearch) {
      let t = null;
      recFeeSearch.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          window.APP_STATE.recordsFeeSearch = recFeeSearch.value;
          window.APP_STATE.recordsFeePage = 1;
          const pos = recFeeSearch.selectionStart;
          render();
          const el = document.getElementById('records-fee-search');
          if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
        }, 250);
      });
    }
    document.getElementById('records-fee-session')?.addEventListener('change', (e) => {
      window.APP_STATE.recordsFeeSession = e.target.value;
      window.APP_STATE.recordsFeePage = 1;
      render();
    });
    document.getElementById('records-fee-type')?.addEventListener('change', (e) => {
      window.APP_STATE.recordsFeeType = e.target.value;
      window.APP_STATE.recordsFeePage = 1;
      render();
    });
    const recPetSearch = document.getElementById('records-petition-search');
    if (recPetSearch) {
      let t = null;
      recPetSearch.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          window.APP_STATE.recordsPetitionSearch = recPetSearch.value;
          const pos = recPetSearch.selectionStart;
          render();
          const el = document.getElementById('records-petition-search');
          if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
        }, 250);
      });
    }

    // Compare View Events
    document.getElementById('compare-add-select')?.addEventListener('change', (e) => {
      if (e.target.value) {
        toggleCompare(e.target.value);
      }
    });
    document.getElementById('compare-pincode-btn')?.addEventListener('click', () => {
      const val = document.getElementById('compare-pincode-input')?.value.trim() || '';
      if (!/^\d{6}$/.test(val)) {
        window.UI.toast('Please enter a valid 6-digit Indian pincode.', 'warning');
        return;
      }
      if (!window.UI.DELHI_HUBS[val]) {
        window.UI.toast('No reference point for this PIN. Choose a mapped PIN from the list.', 'warning');
      }
      window.APP_STATE.comparePincode = val;
      render();
    });
    document.getElementById('compare-page-clear')?.addEventListener('click', () => {
      window.APP_STATE.compareIds = [];
      render();
    });
    document.getElementById('compare-quick-demo')?.addEventListener('click', () => {
      window.APP_STATE.compareIds = ['dl-1001153', 'dl-1001175', 'dl-1001177'];
      render();
    });

    // Report View Events
    const schoolSel = document.getElementById('rep-school-select');
    const otherWrap = document.getElementById('rep-other-school-wrap');
    const otherInput = document.getElementById('rep-other-school');
    schoolSel?.addEventListener('change', () => {
      const isOther = schoolSel.value === '__other__';
      otherWrap?.classList.toggle('hidden', !isOther);
      if (otherInput) otherInput.required = isOther;
    });

    const anonCheck = document.getElementById('rep-anonymous');
    const contactFields = document.getElementById('rep-contact-fields');
    anonCheck?.addEventListener('change', () => {
      contactFields?.classList.toggle('hidden', anonCheck.checked);
    });

    const fileInput = document.getElementById('rep-file');
    const filePreview = document.getElementById('rep-file-preview');
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      filePreview?.classList.add('hidden');
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type) || file.size > window.Store.attachmentLimit()) {
        window.UI.toast('Choose a JPG, PNG or PDF within the displayed size limit.', 'error');
        fileInput.value = '';
        return;
      }
      if (filePreview) {
        filePreview.innerHTML = `<i data-lucide="paperclip" class="w-3.5 h-3.5"></i> ${window.UI.escapeHtml(file.name)}`;
        filePreview.classList.remove('hidden');
        window.UI.refreshIcons();
      }
    });

    document.getElementById('parent-report-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const selVal = schoolSel?.value;
      let schoolId = null;
      let schoolName = '';
      if (selVal === '__other__') {
        schoolName = otherInput?.value.trim() || 'Unlisted School';
      } else {
        const s = window.Store.getSchoolById(selVal);
        schoolId = s?.id || null;
        schoolName = s?.name || 'Unknown School';
      }
      const payload = {
        schoolId,
        schoolName,
        category: document.getElementById('rep-category')?.value,
        description: document.getElementById('rep-desc')?.value.trim(),
        anonymous: !!anonCheck?.checked,
        reporterName: document.getElementById('rep-name')?.value.trim(),
        reporterContact: document.getElementById('rep-contact')?.value.trim(),
      };
      const submit = e.currentTarget.querySelector('button[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const file = fileInput?.files?.[0];
        if (file) {
          payload.evidenceFileName = file.name;
          payload.evidencePreview = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Could not read your attachment.'));
            reader.readAsDataURL(file);
          });
        }
        const saved = await window.Store.submitReport(payload);
        window.APP_STATE.lastSubmittedReport = saved;
        window.APP_STATE.reportSchoolId = '';
        window.UI.toast(window.Store.getMode() === 'local' ? 'Saved on this browser only.' : 'Report received.', 'success');
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        window.UI.toast('Failed to submit report: ' + err.message, 'error');
      } finally {
        submit.disabled = false;
      }
    });

    document.getElementById('dismiss-submitted-banner')?.addEventListener('click', () => {
      window.APP_STATE.lastSubmittedReport = null;
      render();
    });

    document.getElementById('report-lookup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = document.getElementById('report-lookup-input')?.value.trim() || '';
      window.APP_STATE.lookupQuery = q;
      const result = document.getElementById('report-lookup-result');
      result.textContent = 'Checking…';
      try {
        const found = await window.Store.lookupStatus(q);
        if (!result.isConnected || window.APP_STATE.lookupQuery !== q) return;
        window.APP_STATE.lookupResult = found || 'NOT_FOUND';
        result.innerHTML = window.ReportView.renderLookupResult(window.APP_STATE.lookupResult);
      } catch {
        if (window.APP_STATE.lookupQuery === q) result.textContent = 'Status unavailable. Please try again later.';
      }
    });

    // Admin Login & Actions
    document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-email')?.value;
      const pass = document.getElementById('admin-password')?.value;
      const errBox = document.getElementById('admin-login-error');
      try {
        await window.Store.login(email, pass);
        window.UI.toast('Signed in to Verification Panel.', 'success');
        render();
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
        }
      }
    });

    document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
      await window.Store.logout();
      window.UI.toast('Signed out.', 'info');
      render();
    });

    document.getElementById('admin-add-school-btn')?.addEventListener('click', () => {
      window.AdminView.openSchoolEditorModal(null);
    });
    document.getElementById('admin-add-legal-btn')?.addEventListener('click', () => {
      window.AdminView.openLegalModal();
    });
    document.getElementById('admin-add-pocso-btn')?.addEventListener('click', () => {
      window.AdminView.openPocsoModal();
    });
    document.getElementById('admin-reset-demo-btn')?.addEventListener('click', async () => {
      if (confirm('Clear all local admin edits, custom schools, trash bin, and parent reports (keeps all 6,338 DoE + 2,256 CBSE SARAS official records)?')) {
        await window.Store.resetDemoData();
        window.APP_STATE.compareIds = [];
        window.APP_STATE.adminSelectedIds = [];
        window.UI.toast('Local edits cleared — official Delhi directory intact.', 'success');
        render();
      }
    });
    document.getElementById('admin-export-btn')?.addEventListener('click', () => {
      downloadTextFile(window.Store.exportBackupJSON(), `schoolcheck-india-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      window.UI.toast('JSON backup downloaded.', 'success');
    });
  }

  window.addEventListener('schoolcheck-signout', () => {
    window.UI.closeModal();
    if (window.APP_STATE.route === 'admin') render();
  });

  function handleAction(handler) {
    return event => handler(event).catch(err => {
      window.UI.toast(err.message || 'Could not complete this action.', 'error');
    });
  }

  // Global Delegated Click Listener
  document.addEventListener('click', handleAction(async (e) => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      window.UI.closeModal();
      return;
    }

    if (e.target.id === 'modal-root') {
      window.UI.closeModal();
      return;
    }

    const navLink = e.target.closest('[data-nav]');
    if (navLink) {
      e.preventDefault();
      const target = navLink.getAttribute('data-nav');
      document.getElementById('mobile-menu')?.classList.add('hidden');
      if (target === 'report') window.APP_STATE.lastSubmittedReport = null;
      navigate(target);
      return;
    }

    const pageBtn = e.target.closest('[data-page-nav]');
    if (pageBtn && !pageBtn.disabled) {
      window.APP_STATE.page = Number(pageBtn.getAttribute('data-page-nav')) || 1;
      render();
      document.getElementById('registry-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const quickSearch = e.target.closest('[data-quick-search]');
    if (quickSearch) {
      window.APP_STATE.searchQuery = quickSearch.getAttribute('data-quick-search');
      window.APP_STATE.page = 1;
      render();
      setTimeout(() => {
        document.getElementById('registry-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
      return;
    }

    const filterChip = e.target.closest('[data-filter-group]');
    if (filterChip) {
      const g = filterChip.getAttribute('data-filter-group');
      const v = filterChip.getAttribute('data-filter-value');
      window.APP_STATE.filters[g] = v;
      window.APP_STATE.page = 1;
      render();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const act = actionEl.getAttribute('data-action');
      const id = actionEl.getAttribute('data-id');
      if (act === 'open-sources') {
        window.HomeView.openSourcesModal();
      } else if (act === 'rate-school' && id) {
        window.APP_STATE.profileTab = 'overview';
        navigate('profile', id);
        document.getElementById('rating-panel')?.scrollIntoView({ block: 'center' });
        (document.querySelector('#rating-form input:checked') || document.querySelector('#rating-form input, #rating-retry'))?.focus({ preventScroll: true });
      } else if (act === 'open-school' && id) {
        window.APP_STATE.profileTab = 'overview';
        navigate('profile', id);
      } else if (act === 'toggle-compare' && id) {
        toggleCompare(id);
      } else if (act === 'switch-profile-tab') {
        window.APP_STATE.profileTab = actionEl.getAttribute('data-tab') || 'overview';
        render();
      } else if (act === 'print-report') {
        window.print();
      } else if (act === 'share-school') {
        const shareUrl = `${window.location.origin}${window.location.pathname}#school/${id}`;
        try {
          await navigator.clipboard.writeText(shareUrl);
          window.UI.toast('Report Card link copied to clipboard!', 'success');
        } catch {
          window.prompt('Copy this school link', shareUrl);
        }
      } else if (act === 'report-for-school') {
        window.APP_STATE.reportSchoolId = id;
        window.APP_STATE.lastSubmittedReport = null;
        navigate('report');
      } else if (act === 'filter-flagged') {
        window.APP_STATE.searchQuery = '';
        window.APP_STATE.filters = { board: 'All', status: 'All', safety: 'All', level: 'All' };
        window.APP_STATE.sortBy = 'flagged';
        render();
        setTimeout(() => {
          document.getElementById('registry-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      }
      return;
    }

    const demoFill = e.target.closest('[data-demo-fill-email]');
    if (demoFill) {
      const eInput = document.getElementById('admin-email');
      const pInput = document.getElementById('admin-password');
      if (eInput) eInput.value = demoFill.getAttribute('data-demo-fill-email');
      if (pInput) pInput.value = demoFill.getAttribute('data-demo-fill-pass');
      return;
    }

    const recTab = e.target.closest('[data-records-tab]');
    if (recTab) {
      window.APP_STATE.recordsTab = recTab.getAttribute('data-records-tab');
      render();
      return;
    }

    const recSafetyF = e.target.closest('[data-records-safety-filter]');
    if (recSafetyF) {
      window.APP_STATE.recordsSafetyFilter = recSafetyF.getAttribute('data-records-safety-filter');
      render();
      return;
    }

    const recFeePage = e.target.closest('[data-records-fee-page]');
    if (recFeePage && !recFeePage.disabled) {
      window.APP_STATE.recordsFeePage = Number(recFeePage.getAttribute('data-records-fee-page')) || 1;
      render();
      return;
    }

    const recCbseAct = e.target.closest('[data-records-cbse-action]');
    if (recCbseAct) {
      window.APP_STATE.recordsCbseAction = recCbseAct.getAttribute('data-records-cbse-action');
      render();
      return;
    }

    const adminTab = e.target.closest('[data-admin-tab]');
    if (adminTab) {
      window.APP_STATE.adminTab = adminTab.getAttribute('data-admin-tab');
      render();
      return;
    }

    const adminPageBtn = e.target.closest('[data-admin-page-nav]');
    if (adminPageBtn && !adminPageBtn.disabled) {
      window.APP_STATE.adminPage = Number(adminPageBtn.getAttribute('data-admin-page-nav')) || 1;
      render();
      return;
    }

    const adminRepFilter = e.target.closest('[data-admin-report-filter]');
    if (adminRepFilter) {
      window.APP_STATE.adminReportFilter = adminRepFilter.getAttribute('data-admin-report-filter');
      render();
      return;
    }

    const editorTab = e.target.closest('[data-editor-tab]');
    if (editorTab) {
      const target = editorTab.getAttribute('data-editor-tab');
      document.querySelectorAll('.editor-tab-btn').forEach((b) => {
        const active = b.getAttribute('data-editor-tab') === target;
        b.className = `editor-tab-btn px-3 py-1.5 rounded-lg font-semibold ${active ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
      });
      document.querySelectorAll('[data-editor-panel]').forEach((p) => {
        p.classList.toggle('hidden', p.getAttribute('data-editor-panel') !== target);
      });
      return;
    }

    const pickSchool = e.target.closest('[data-pick-modal-school]');
    if (pickSchool) {
      const sid = pickSchool.getAttribute('data-pick-modal-school');
      const s = window.Store.getSchoolById(sid);
      const hid = document.getElementById('modal-school-id-hidden');
      const inp = document.getElementById('modal-school-picker-input');
      const box = document.getElementById('modal-school-picker-results');
      if (hid && s) hid.value = s.id;
      if (inp && s) inp.value = `${s.name} (${s.schoolId})`;
      if (box) box.classList.add('hidden');
      return;
    }

    const quickLegal = e.target.closest('[data-admin-quick-legal]');
    if (quickLegal) {
      window.AdminView.openLegalModal(quickLegal.getAttribute('data-admin-quick-legal'));
      return;
    }

    const quickPocso = e.target.closest('[data-admin-quick-pocso]');
    if (quickPocso) {
      window.AdminView.openPocsoModal(quickPocso.getAttribute('data-admin-quick-pocso'));
      return;
    }

    const revertBtn = e.target.closest('[data-admin-revert-school]');
    if (revertBtn) {
      const sid = revertBtn.getAttribute('data-admin-revert-school');
      if (confirm('Revert this school back to the original official DoE / CBSE SARAS record?')) {
        await window.Store.revertSchoolOverride(sid);
        window.UI.toast('Reverted to official snapshot.', 'info');
        render();
      }
      return;
    }

    const restoreBtn = e.target.closest('[data-admin-restore-school]');
    if (restoreBtn) {
      const sid = restoreBtn.getAttribute('data-admin-restore-school');
      await window.Store.restoreSchool(sid);
      window.UI.toast('School restored from Trash Bin!', 'success');
      render();
      return;
    }

    const delCaseBtn = e.target.closest('[data-delete-case]');
    if (delCaseBtn) {
      if (confirm('Delete this legal case entry?')) {
        await window.Store.deleteLegalCase(delCaseBtn.getAttribute('data-case-school'), delCaseBtn.getAttribute('data-delete-case'));
        window.UI.toast('Legal case deleted.', 'info');
        render();
      }
      return;
    }

    const delPocsoBtn = e.target.closest('[data-delete-pocso]');
    if (delPocsoBtn) {
      if (confirm('Delete this POCSO / safety record?')) {
        await window.Store.deletePocsoRecord(delPocsoBtn.getAttribute('data-pocso-school'), delPocsoBtn.getAttribute('data-delete-pocso'));
        window.UI.toast('POCSO record deleted.', 'info');
        render();
      }
      return;
    }

    const delReportBtn = e.target.closest('[data-delete-report]');
    if (delReportBtn) {
      const rid = delReportBtn.getAttribute('data-delete-report');
      if (confirm(`Delete parent tip-off ${rid}?`)) {
        await window.Store.deleteReport(rid);
        window.UI.toast('Report deleted.', 'info');
        render();
      }
      return;
    }

    const editSchoolBtn = e.target.closest('[data-admin-edit-school]');
    if (editSchoolBtn) {
      const s = window.Store.getSchoolById(editSchoolBtn.getAttribute('data-admin-edit-school'));
      if (s) window.AdminView.openSchoolEditorModal(s);
      return;
    }

    const delSchoolBtn = e.target.closest('[data-admin-delete-school]');
    if (delSchoolBtn) {
      const sid = delSchoolBtn.getAttribute('data-admin-delete-school');
      const s = window.Store.getSchoolById(sid);
      if (s && confirm(`Delete "${s.name}" from the registry?`)) {
        await window.Store.deleteSchool(sid);
        window.APP_STATE.compareIds = window.APP_STATE.compareIds.filter((x) => x !== sid);
        window.UI.toast('School record deleted.', 'info');
        render();
      }
      return;
    }

    const toggleCase = e.target.closest('[data-toggle-case-status]');
    if (toggleCase) {
      await window.Store.updateLegalCaseStatus(
        toggleCase.getAttribute('data-case-school'),
        toggleCase.getAttribute('data-toggle-case-status'),
        toggleCase.getAttribute('data-case-next')
      );
      window.UI.toast('Legal case status updated.', 'success');
      render();
      return;
    }

    const reviewReportBtn = e.target.closest('[data-review-report]');
    if (reviewReportBtn) {
      const rid = reviewReportBtn.getAttribute('data-review-report');
      const action = reviewReportBtn.getAttribute('data-review-action');
      const note = prompt(
        `Enter verification note for ${rid} (${action}):`,
        action === 'Verified'
          ? 'Verified against official disclosure / inspection record.'
          : action === 'Rejected'
          ? 'Insufficient verifiable evidence provided.'
          : 'Escalated to District Education Officer for follow-up.'
      );
      if (note === null) return;
      const report = window.Store.getReportById(rid);
      let summary = '';
      if (action === 'Verified' && report?.schoolId && report.category !== 'Child Safety / POCSO Concern') {
        summary = prompt('Optional public summary (300 characters). Exclude personal details and tracking IDs. Leave blank to keep private.') || '';
      }
      await window.Store.updateReportStatus(rid, action, note, summary.trim());
      window.UI.toast(`Report ${rid} marked ${action}.`, action === 'Verified' ? 'success' : 'info');
      render();
      return;
    }
  }));

  // Delegated Submit Listener for Admin Modals
  document.addEventListener('submit', handleAction(async (e) => {
    if (e.target.id === 'school-editor-form') {
      e.preventDefault();
      const form = e.target;
      const fd = new FormData(form);
      const existingId = form.getAttribute('data-school-id');
      const existing = existingId ? window.Store.getSchoolById(existingId) : null;

      const checklist = {};
      window.UI.checklistMeta().forEach((item) => {
        checklist[item.key] = {
          status: fd.get(`chk_${item.key}`) || existing?.safety?.checklist?.[item.key]?.status || 'Unverified',
          note: (fd.get(`chknote_${item.key}`) || '').trim()
        };
      });

      const rawWeb = (fd.get('website') || '').trim();
      const rawLat = (fd.get('lat') || '').trim();
      const rawLng = (fd.get('lng') || '').trim();
      const parsedLat = rawLat !== '' && !isNaN(Number(rawLat)) ? Number(rawLat) : null;
      const parsedLng = rawLng !== '' && !isNaN(Number(rawLng)) ? Number(rawLng) : null;
      const boardVal = fd.get('board') || 'Unverified';
      const affVal = (fd.get('affiliationCode') || '').trim();
      const feeTui = Number(fd.get('tuitionAnnual')) || 0;
      const feeDev = Number(fd.get('developmentAnnual')) || 0;
      const feeTr = Number(fd.get('transportAnnual')) || 0;

      const payload = {
        ...(existing || {}),
        id: existingId || 'custom-' + Date.now(),
        schoolId: (fd.get('schoolId') || '').trim() || existing?.schoolId || ('CUSTOM-' + Date.now().toString().slice(-6)),
        name: (fd.get('name') || '').trim(),
        shortName: (fd.get('name') || '').trim().slice(0, 30),
        udiseCode: (fd.get('udiseCode') || '').trim() || 'Missing',
        management: (fd.get('management') || '').trim() || existing?.management || 'DOE Unaided',
        district: (fd.get('district') || '').trim() || existing?.district || 'Delhi',
        zone: (fd.get('zone') || '').trim(),
        mcdZone: (fd.get('mcdZone') || '').trim(),
        city: existing?.city || 'Delhi',
        state: existing?.state || 'NCT of Delhi',
        area: `${(fd.get('district') || '').trim() || 'Delhi'}${fd.get('zone') ? ` (Zone ${fd.get('zone').trim()})` : ''}`,
        pincode: (fd.get('pincode') || '').trim(),
        address: (fd.get('address') || '').trim(),
        phone: (fd.get('phone') || '').trim() || 'Not Listed',
        levelLabel: (fd.get('levelLabel') || '').trim(),
        gender: fd.get('gender') || 'Not Listed',
        shift: fd.get('shift') || 'Not Listed',
        lat: parsedLat,
        lng: parsedLng,
        coordCheck: parsedLat !== null && parsedLng !== null ? 'Listed' : 'Missing',
        board: boardVal,
        boardRaw: boardVal === 'CBSE' && affVal ? `CBSE ${affVal}` : (boardVal === 'Unverified' ? 'Unverified' : `${boardVal} ${affVal}`.trim()),
        affiliationCode: affVal || (boardVal === 'Unverified' ? 'Unverified' : ''),
        cbseSchoolCode: (fd.get('cbseSchoolCode') || '').trim(),
        sarasSno: (fd.get('sarasSno') || '').trim(),
        sarasUrl: normalizeClientUrl((fd.get('sarasUrl') || '').trim()),
        principal: (fd.get('principal') || '').trim(),
        website: rawWeb || 'Not Listed',
        websiteUrl: normalizeClientUrl(rawWeb),
        sarasListed: !!(existing?.sarasListed || (boardVal === 'CBSE' && affVal)),
        recognition: {
          ...(existing?.recognition || {}),
          status: fd.get('recStatus'),
          registrationNumber: (fd.get('regNumber') || '').trim() || existing?.recognition?.registrationNumber || 'PENDING',
          validUntil: fd.get('validUntil') || '',
          educationAct: existing?.recognition?.educationAct || 'Delhi School Education Act & Rules (DSEAR), 1973',
          authority: existing?.recognition?.authority || 'Delhi DoE / Edudel',
          acceptingAdmissionsWithIssue: fd.get('acceptingWithIssue') === 'on'
        },
        levels: window.Store.mapLevelToFilterGroups((fd.get('levelLabel') || '').trim()),
        approvedClasses: (fd.get('approvedClasses') || '').trim(),
        advertisedClasses: (fd.get('advertisedClasses') || '').trim(),
        unapprovedClassAlert: fd.get('unapprovedAlert') === 'on',
        alertNote: (fd.get('alertNote') || '').trim(),
        legalStatus: fd.get('legalStatus') || existing?.legalStatus || 'Unverified',
        legalCases: existing?.legalCases || [],
        safety: {
          pocsoStatus: fd.get('pocsoStatus') || existing?.safety?.pocsoStatus || 'Unverified',
          pocsoRecords: existing?.safety?.pocsoRecords || [],
          checklist
        },
        fees: {
          ...(existing?.fees || {}),
          status: fd.get('feeStatus') || existing?.fees?.status || (feeTui > 0 ? 'Verified' : 'Unverified'),
          tuitionAnnual: feeTui,
          developmentAnnual: feeDev,
          transportAnnual: feeTr,
          policyText: (fd.get('policyText') || '').trim() || 'Unverified',
          booksUniformPolicy: (fd.get('booksUniformPolicy') || '').trim(),
          feeRegulationNote: (fd.get('feeRegulationNote') || '').trim()
        },
        academics: {
          ...(existing?.academics || { avgScoreXII: 'Unverified', totalStudents: 0, totalTeachers: 0 }),
          studentTeacherRatio: (fd.get('str') || '').trim() || '—',
          boardPassRateX: (fd.get('boardPassRateX') || '').trim() || 'Unverified',
          boardPassRateXII: (fd.get('boardPassRateXII') || '').trim() || 'Unverified'
        },
        verifiedTips: existing?.verifiedTips || []
      };

      await window.Store.saveSchool(payload);
      window.UI.closeModal();
      window.UI.toast(`Saved "${payload.name}" successfully.`, 'success');
      render();
      return;
    }

    if (e.target.id === 'legal-case-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const targetId = fd.get('schoolId');
      if (!targetId || !window.Store.getSchoolById(targetId)) {
        window.UI.toast('Please select a school from the search dropdown.', 'warning');
        return;
      }
      await window.Store.addLegalCase(targetId, {
        type: fd.get('type'),
        status: fd.get('status'),
        title: fd.get('title').trim(),
        court: fd.get('court').trim(),
        referenceNo: fd.get('referenceNo').trim(),
        date: fd.get('date'),
        summary: fd.get('summary').trim()
      });
      window.UI.closeModal();
      window.UI.toast('Legal case logged and published.', 'success');
      render();
      return;
    }

    if (e.target.id === 'pocso-record-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const targetId = fd.get('schoolId');
      if (!targetId || !window.Store.getSchoolById(targetId)) {
        window.UI.toast('Please select a school from the search dropdown.', 'warning');
        return;
      }
      await window.Store.addPocsoRecord(targetId, {
        caseRef: fd.get('caseRef').trim(),
        date: fd.get('date'),
        category: fd.get('category').trim(),
        status: fd.get('status').trim(),
        roleInvolved: fd.get('roleInvolved').trim(),
        summary: fd.get('summary').trim(),
        source: fd.get('source').trim()
      });
      window.UI.closeModal();
      window.UI.toast('POCSO safety record logged.', 'warning');
      render();
    }
  }));

  // Live searchable school picker inside Legal/POCSO modals
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'modal-school-picker-input') return;
    const q = (e.target.value || '').trim().toLowerCase();
    const box = document.getElementById('modal-school-picker-results');
    const hid = document.getElementById('modal-school-id-hidden');
    if (hid) hid.value = '';
    if (!box) return;
    if (q.length < 2) {
      box.classList.add('hidden');
      return;
    }
    const all = window.Store.getSchools();
    const hits = [];
    for (let i = 0; i < all.length && hits.length < 15; i++) {
      const s = all[i];
      if (`${s.name} ${s.schoolId} ${s.affiliationCode || ''} ${s.cbseSchoolCode || ''} ${s.district}`.toLowerCase().includes(q)) {
        hits.push(s);
      }
    }
    if (!hits.length) {
      box.innerHTML = `<div class="p-3 text-xs text-slate-500">No schools matched “${window.UI.escapeHtml(q)}”.</div>`;
    } else {
      box.innerHTML = hits.map((s) => `
        <button type="button" data-pick-modal-school="${window.UI.escapeHtml(s.id)}" class="w-full text-left px-3 py-2 hover:bg-navy-50 border-b border-slate-100 last:border-0">
          <div class="font-bold text-xs text-navy-900 truncate">${window.UI.escapeHtml(s.name)}</div>
          <div class="text-[11px] text-slate-500 truncate">${window.UI.escapeHtml(s.schoolId)}${s.affiliationCode && s.affiliationCode !== 'Unverified' ? ` • Aff: ${window.UI.escapeHtml(s.affiliationCode)}` : ''} • ${window.UI.escapeHtml(s.district)}</div>
        </button>
      `).join('');
    }
    box.classList.remove('hidden');
  });

  function downloadTextFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function normalizeClientUrl(raw) {
    const s = (raw || '').trim();
    if (!s || s.includes('@') || /\s/.test(s) || /^javascript:|^data:/i.test(s)) return '';
    const cand = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    try {
      const u = new URL(cand);
      return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') ? u.href : '';
    } catch (_) {
      return '';
    }
  }

  function parseSimpleCSV(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else if (ch !== '\r') cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
    return rows;
  }

  // Top Header Controls
  document.getElementById('lang-toggle-btn')?.addEventListener('click', () => {
    window.APP_STATE.lang = window.APP_STATE.lang === 'en' ? 'hi' : 'en';
    try { localStorage.setItem('schoolcheck_lang', window.APP_STATE.lang); } catch {}
    render();
    window.UI.toast(window.APP_STATE.lang === 'hi' ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English', 'info');
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', (e) => {
    const menu = document.getElementById('mobile-menu');
    const expanded = menu.classList.toggle('hidden') === false;
    e.currentTarget.setAttribute('aria-expanded', String(expanded));
  });

  document.getElementById('compare-clear-btn')?.addEventListener('click', () => {
    window.APP_STATE.compareIds = [];
    render();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.UI.closeModal();
  });

  window.addEventListener('hashchange', () => {
    const parsed = parseHash();
    if (window.APP_STATE.route === parsed.route && window.APP_STATE.schoolId === parsed.schoolId) return;
    window.APP_STATE.route = parsed.route;
    window.APP_STATE.schoolId = parsed.schoolId;
    render();
  });

  // Bootstrap Application
  async function bootstrap() {
    await Promise.all([window.Store.init(), window.Ratings.init()]);
    const initial = parseHash();
    window.APP_STATE.route = initial.route;
    window.APP_STATE.schoolId = initial.schoolId;
    render();
  }

  bootstrap();
})();
