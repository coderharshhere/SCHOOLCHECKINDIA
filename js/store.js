/**
 * SchoolCheck India — Unified Data & Auth Layer (Delhi 6,338-School Real Dataset + Firebase Ready)
 * -------------------------------------------------------------------------
 * Performance Note:
 *   All 6,338 official Delhi directory records live in `window.DELHI_ROWS`
 *   (compact array schema) in memory. Only admin edits/overrides, newly added
 *   schools, deleted IDs, and parent tip-offs are persisted in `localStorage`
 *   so browser storage stays tiny and startup stays instantaneous.
 */

window.Store = (function () {
  const LS_OVERRIDES = 'schoolcheck_delhi_overrides_v2';
  const LS_CUSTOM = 'schoolcheck_delhi_custom_v2';
  const LS_DELETED = 'schoolcheck_delhi_deleted_v2';
  const LS_REPORTS = 'schoolcheck_delhi_reports_v2';
  const LS_AUTH = 'schoolcheck_india_auth_v1';

  const DEMO_ACCOUNTS = [
    { email: 'admin@schoolcheck.gov.in', password: 'Verify@2026', name: 'Dr. Kavita Rao', role: 'admin', title: 'Chief Verification Officer (Admin)' },
    { email: 'reviewer@schoolcheck.gov.in', password: 'Review@2026', name: 'Rajesh Verma', role: 'reviewer', title: 'District Audit Reviewer' }
  ];

  let mode = 'local'; // 'local' | 'firebase' | 'offline' (read-only)
  let fb = null;
  let schoolsCache = [];
  let schoolsById = new Map();
  let overridesMap = {};
  let customSchools = [];
  let deletedIds = new Set();
  let reportsCache = [];
  let authUser = null;

  function mapLevelToFilterGroups(levelStr) {
    const l = (levelStr || '').toLowerCase();
    const groups = [];
    if (l.includes('nur') || l.includes('pre')) groups.push('Nursery/Pre-Primary');
    if (l.includes('primary')) groups.push('Primary');
    if (l.includes('middle')) groups.push('Middle');
    if (l.includes('sr.secondary') || l.includes('sr. secondary') || l.includes('sarvodaya sr') || l.includes('senior secondary')) {
      groups.push('Senior Secondary');
    } else if (l.includes('secondary')) {
      groups.push('Secondary');
    }
    if (!groups.length && levelStr) groups.push(levelStr);
    return groups;
  }

  /**
   * Hydrates a compact Delhi row array from `js/delhi-data.js`:
   * [0:schoolId, 1:name, 2:udise, 3:district, 4:zone, 5:mgmt, 6:address, 7:phone,
   *  8:level, 9:gender, 10:shift, 11:lat, 12:lng, 13:boardAff, 14:recExpiry,
   *  15:legal, 16:pocso, 17:fees, 18:mcdZone, 19:splitFlag, 20:origNameAddr,
   *  21:srcSerial, 22:udiseCheck, 23:coordCheck, 24:pincode]
   */
  function hydrateDelhiRow(r) {
    const schoolId = String(r[0] || '');
    const name = r[1] || 'Unnamed School';
    const udise = r[2] || '';
    const district = r[3] || '';
    const zone = r[4] || '';
    const mgmt = r[5] || '';
    const addr = r[6] || '';
    const phone = r[7] || '';
    const levelLabel = r[8] || '';
    const gender = r[9] || '';
    const shift = r[10] || '';
    const lat = typeof r[11] === 'number' ? r[11] : null;
    const lng = typeof r[12] === 'number' ? r[12] : null;
    const boardAffRaw = r[13] || 'Unverified';
    const recExpRaw = r[14] || 'Unverified';
    const legalRaw = r[15] || 'Unverified';
    const pocsoRaw = r[16] || 'Unverified';
    const feesRaw = r[17] || 'Unverified';
    const mcdZone = r[18] || '';
    const splitFlag = r[19] || '';
    const origNameAddr = r[20] || '';
    const srcSerial = r[21] || '';
    const udiseCheck = r[22] || '';
    const coordCheck = r[23] || '';
    const pincode = r[24] || '';

    const hasLegacyCbse = boardAffRaw.toUpperCase().startsWith('CBSE');
    const sarasArr = window.CBSE_SARAS_MATCHES?.[schoolId] || null;
    const hasCbse = !!sarasArr || hasLegacyCbse;
    const board = hasCbse ? 'CBSE' : 'Unverified';
    const affCode = sarasArr ? String(sarasArr[0] || '') : (hasLegacyCbse ? boardAffRaw : 'Unverified');
    const cbseSchoolCode = sarasArr ? String(sarasArr[1] || '') : '';
    const sarasName = sarasArr ? (sarasArr[2] || '') : '';
    const sarasDistrict = sarasArr ? (sarasArr[3] || '') : '';
    const sarasLevel = sarasArr ? (sarasArr[4] || '') : '';
    const sarasAddress = sarasArr ? (sarasArr[5] || '') : '';
    const principal = sarasArr ? (sarasArr[6] || '') : '';
    const websiteRaw = sarasArr ? (sarasArr[7] || '') : '';
    const websiteUrl = sarasArr ? (sarasArr[8] || '') : '';
    const sarasSno = sarasArr ? String(sarasArr[9] || '') : '';
    const sarasUrl = (sarasArr && sarasArr[10]) || window.DELHI_META?.sarasLinks?.[schoolId] || '';
    const cbseMatchType = sarasArr ? (sarasArr[11] || 'SARAS Matched') : '';
    const effectiveBoardRaw = sarasArr ? `CBSE ${affCode}` : boardAffRaw;

    const feesIsSystemPolicy = feesRaw && feesRaw !== 'Unverified';

    const displayAddr = addr || origNameAddr || `${district}, Delhi`;
    const areaHint = district ? `${district}${zone ? ` (Zone ${zone})` : ''}` : 'Delhi';

    return {
      id: `dl-${schoolId || srcSerial}`,
      schoolId,
      isRealDirectory: true,
      isSarasOnly: false,
      sarasListed: !!sarasArr,
      name,
      shortName: name.length > 32 ? name.slice(0, 30) + '…' : name,
      udiseCode: udise || 'Missing',
      udiseCheck: udiseCheck || (udise ? 'Listed' : 'Missing'),
      city: 'Delhi',
      state: 'NCT of Delhi',
      district,
      zone,
      mcdZone,
      management: mgmt,
      area: areaHint,
      pincode,
      address: displayAddr,
      origNameAddr,
      splitFlag,
      srcSerial,
      phone: phone || 'Not Listed',
      gender: gender || 'Not Listed',
      shift: shift || 'Not Listed',
      lat,
      lng,
      coordCheck: coordCheck || (lat && lng ? 'Listed' : 'Missing'),
      website: websiteRaw || 'Not Listed',
      websiteUrl,
      principal,
      established: '—',
      board,
      boardRaw: effectiveBoardRaw,
      affiliationCode: affCode,
      cbseSchoolCode,
      sarasName,
      sarasDistrict,
      sarasLevel,
      sarasAddress,
      sarasSno,
      sarasUrl,
      cbseMatchType,
      recognition: {
        status: 'Listed (Expiry Unverified)',
        registrationNumber: `DoE ID: ${schoolId}`,
        validUntil: recExpRaw === 'Unverified' ? '' : recExpRaw,
        educationAct: mgmt.toLowerCase().includes('mcd')
          ? 'MCD / RTE Education Directory'
          : 'Delhi School Education Act & Rules (DSEAR), 1973',
        authority: `Delhi DoE / Edudel (${mgmt})`,
        acceptingAdmissionsWithIssue: false
      },
      levels: mapLevelToFilterGroups(levelLabel),
      levelLabel: levelLabel || 'Not Listed',
      approvedClasses: levelLabel || 'Check Official Directory',
      advertisedClasses: 'Not Verified',
      unapprovedClassAlert: false,
      alertNote: '',
      legalStatus: legalRaw === 'Unverified' ? 'Unverified' : 'Verified',
      legalCases: [],
      safety: {
        pocsoStatus: pocsoRaw === 'Unverified' ? 'Unverified' : 'Clear',
        pocsoRecords: [],
        checklist: {
          cctv: { status: 'Unverified', note: 'Not included in DoE directory snapshot — verify on campus or via school disclosure.' },
          policeVerification: { status: 'Unverified', note: 'Not included in DoE directory snapshot — verify on campus.' },
          fireNoc: { status: 'Unverified', note: 'Check renewal status on Delhi Fire Service portal (dfs.delhi.gov.in).' },
          buildingSafety: { status: 'Unverified', note: 'Not included in DoE directory snapshot — verify structural stability certificate.' },
          femaleAttendant: { status: 'Unverified', note: 'Not included in DoE directory snapshot — verify with school transport desk.' },
          poshCommittee: { status: 'Unverified', note: 'Not included in DoE directory snapshot — verify committee notice on campus.' }
        }
      },
      fees: {
        status: feesIsSystemPolicy ? 'Policy Listed' : 'Unverified',
        tuitionAnnual: 0,
        developmentAnnual: 0,
        transportAnnual: 0,
        policyText: feesRaw,
        booksUniformPolicy: 'Unverified — confirm open-market book & uniform policy directly with school.',
        feeRegulationNote: feesIsSystemPolicy
          ? 'System-level fee policy from official prospectus/KVS link; verify final amount payable.'
          : 'No school-level fee structure verified in this directory import.'
      },
      academics: {
        studentTeacherRatio: '—',
        boardPassRateX: 'Unverified',
        boardPassRateXII: 'Unverified',
        avgScoreXII: 'Unverified',
        totalStudents: 0,
        totalTeachers: 0
      },
      verifiedTips: [],
      lastVerified: window.DELHI_META?.asOfDate || '2026-12-19',
      verifiedBy: `Official Edudel Import (${mgmt})`
    };
  }

  /**
   * Hydrates a standalone unmatched CBSE SARAS record from `js/cbse-data.js`:
   * [0:affNo, 1:schoolCode, 2:name, 3:sarasDistrict, 4:sarasLevel, 5:sarasAddress,
   *  6:principal, 7:websiteRaw, 8:websiteUrl, 9:sno, 10:url, 11:pincode]
   */
  function hydrateSarasOnlyRow(r) {
    const affNo = String(r[0] || '');
    const cbseSchoolCode = String(r[1] || '');
    const name = r[2] || 'Unnamed CBSE School';
    const sarasDistrict = r[3] || '';
    const sarasLevel = r[4] || '';
    const sarasAddress = r[5] || '';
    const principal = r[6] || '';
    const websiteRaw = r[7] || '';
    const websiteUrl = r[8] || '';
    const sarasSno = String(r[9] || '');
    const sarasUrl = r[10] || '';
    const pincode = r[11] || '';

    const niceDist = sarasDistrict
      ? sarasDistrict.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()).replace(/^(?!New Delhi$)(.+) Delhi$/i, '$1')
      : 'Delhi';

    return {
      id: `cbse-${affNo}`,
      schoolId: `SARAS-${affNo}`,
      isRealDirectory: true,
      isSarasOnly: true,
      sarasListed: true,
      name,
      shortName: name.length > 32 ? name.slice(0, 30) + '…' : name,
      udiseCode: 'Not in SARAS',
      udiseCheck: 'Missing',
      city: 'Delhi',
      state: 'NCT of Delhi',
      district: niceDist,
      zone: '',
      mcdZone: '',
      management: 'CBSE SARAS (DoE ID Unmatched)',
      area: `${sarasDistrict || 'DELHI'} (SARAS)`,
      pincode,
      address: sarasAddress || `${sarasDistrict}, Delhi`,
      origNameAddr: '',
      splitFlag: '',
      srcSerial: sarasSno,
      phone: 'Not Listed',
      gender: 'Not Listed',
      shift: 'Not Listed',
      lat: null,
      lng: null,
      coordCheck: 'Missing',
      website: websiteRaw || 'Not Listed',
      websiteUrl,
      principal,
      established: '—',
      board: 'CBSE',
      boardRaw: `CBSE ${affNo}`,
      affiliationCode: affNo,
      cbseSchoolCode,
      sarasName: name,
      sarasDistrict,
      sarasLevel,
      sarasAddress,
      sarasSno,
      sarasUrl,
      cbseMatchType: 'SARAS Only',
      recognition: {
        status: 'Listed (Expiry Unverified)',
        registrationNumber: `CBSE Aff: ${affNo}`,
        validUntil: '',
        educationAct: 'CBSE Affiliation (Verify DoE Recognition Separately)',
        authority: 'CBSE SARAS Directory (DoE match pending)',
        acceptingAdmissionsWithIssue: false
      },
      levels: mapLevelToFilterGroups(sarasLevel),
      levelLabel: sarasLevel || 'Not Listed',
      approvedClasses: sarasLevel || 'Check SARAS Record',
      advertisedClasses: 'Not Verified',
      unapprovedClassAlert: false,
      alertNote: '',
      legalStatus: 'Unverified',
      legalCases: [],
      safety: {
        pocsoStatus: 'Unverified',
        pocsoRecords: [],
        checklist: {
          cctv: { status: 'Unverified', note: 'Not included in CBSE SARAS summary — check Mandatory Public Disclosure or campus.' },
          policeVerification: { status: 'Unverified', note: 'Not included in CBSE SARAS summary — verify on campus.' },
          fireNoc: { status: 'Unverified', note: 'Check renewal status on Delhi Fire Service portal (dfs.delhi.gov.in).' },
          buildingSafety: { status: 'Unverified', note: 'Not included in CBSE SARAS summary — verify structural stability certificate.' },
          femaleAttendant: { status: 'Unverified', note: 'Not included in CBSE SARAS summary — verify with school transport desk.' },
          poshCommittee: { status: 'Unverified', note: 'Not included in CBSE SARAS summary — verify committee notice on campus.' }
        }
      },
      fees: {
        status: 'Unverified',
        tuitionAnnual: 0,
        developmentAnnual: 0,
        transportAnnual: 0,
        policyText: 'Unverified',
        booksUniformPolicy: 'Unverified — confirm open-market book & uniform policy directly with school.',
        feeRegulationNote: 'No school-level fee structure verified in this directory import.'
      },
      academics: {
        studentTeacherRatio: '—',
        boardPassRateX: 'Unverified',
        boardPassRateXII: 'Unverified',
        avgScoreXII: 'Unverified',
        totalStudents: 0,
        totalTeachers: 0
      },
      verifiedTips: [],
      lastVerified: window.CBSE_SARAS_META?.asOfDate || '2026-12-19',
      verifiedBy: 'CBSE SARAS Import (19 Dec 2026)'
    };
  }

  function rebuildIndex() {
    const out = [];
    const map = new Map();

    // 1. Custom admin-added schools first
    for (const cs of customSchools) {
      if (deletedIds.has(cs.id)) continue;
      const merged = overridesMap[cs.id] ? { ...cs, ...overridesMap[cs.id] } : cs;
      out.push(merged);
      map.set(merged.id, merged);
    }

    // 2. Real Delhi DoE Directory (6,338 rows, enriched with matched CBSE SARAS records)
    const rawRows = window.DELHI_ROWS || [];
    for (let i = 0; i < rawRows.length; i++) {
      const s = hydrateDelhiRow(rawRows[i]);
      if (deletedIds.has(s.id)) continue;
      const finalObj = overridesMap[s.id] ? deepMerge(s, overridesMap[s.id]) : s;
      out.push(finalObj);
      map.set(finalObj.id, finalObj);
    }

    // 3. Standalone CBSE SARAS records not confidently matched to a DoE ID (1,508 rows)
    const sarasOnlyRows = window.CBSE_SARAS_UNMATCHED || [];
    for (let i = 0; i < sarasOnlyRows.length; i++) {
      const s = hydrateSarasOnlyRow(sarasOnlyRows[i]);
      if (deletedIds.has(s.id)) continue;
      const finalObj = overridesMap[s.id] ? deepMerge(s, overridesMap[s.id]) : s;
      out.push(finalObj);
      map.set(finalObj.id, finalObj);
    }

    schoolsCache = out;
    schoolsById = map;
  }

  function deepMerge(base, patch) {
    return {
      ...base,
      ...patch,
      recognition: { ...(base.recognition || {}), ...(patch.recognition || {}) },
      safety: {
        ...(base.safety || {}),
        ...(patch.safety || {}),
        checklist: { ...(base.safety?.checklist || {}), ...(patch.safety?.checklist || {}) }
      },
      fees: { ...(base.fees || {}), ...(patch.fees || {}) },
      academics: { ...(base.academics || {}), ...(patch.academics || {}) }
    };
  }

  function loadLocalState() {
    try { overridesMap = JSON.parse(localStorage.getItem(LS_OVERRIDES) || '{}'); } catch (_) { overridesMap = {}; }
    try { customSchools = JSON.parse(localStorage.getItem(LS_CUSTOM) || '[]'); } catch (_) { customSchools = []; }
    try { deletedIds = new Set(JSON.parse(localStorage.getItem(LS_DELETED) || '[]')); } catch (_) { deletedIds = new Set(); }
    try {
      const rawRep = localStorage.getItem(LS_REPORTS);
      reportsCache = rawRep ? JSON.parse(rawRep) : [];
    } catch (_) {
      reportsCache = [];
    }
    try { authUser = JSON.parse(localStorage.getItem(LS_AUTH) || 'null'); } catch (_) { authUser = null; }
  }

  function saveOverrides() {
    if (mode !== 'local') return;
    try {
      localStorage.setItem(LS_OVERRIDES, JSON.stringify(overridesMap));
      localStorage.setItem(LS_CUSTOM, JSON.stringify(customSchools));
      localStorage.setItem(LS_DELETED, JSON.stringify(Array.from(deletedIds)));
    } catch (_) {}
  }

  function saveReports(next = reportsCache) {
    if (mode !== 'local') return;
    try { localStorage.setItem(LS_REPORTS, JSON.stringify(next)); }
    catch { throw new Error('Browser storage full or disabled. Try a smaller attachment.'); }
    reportsCache = next;
  }

  function hasValidFirebaseConfig() {
    const cfg = window.SCHOOLCHECK_CONFIG;
    return !!(
      cfg &&
      cfg.USE_FIREBASE === true &&
      cfg.firebaseConfig &&
      ['apiKey', 'authDomain', 'projectId', 'appId'].every(key =>
        cfg.firebaseConfig[key] && !cfg.firebaseConfig[key].includes('YOUR_'))
    );
  }

  async function signInStaff(user) {
    const { db, auth, fsMod, authMod, collections } = fb;
    try {
      const doc = await fsMod.getDoc(fsMod.doc(db, collections.adminRoles, user.uid));
      const role = doc.exists() ? doc.data().role : null;
      if (auth.currentUser?.uid !== user.uid || !['admin', 'reviewer'].includes(role)) throw new Error('A staff role is required.');
      authUser = { uid: user.uid, email: user.email, name: user.displayName || user.email, role,
        title: role === 'admin' ? 'Administrator' : 'Verification Reviewer' };
      await refreshReportsFromFirebase();
      if (!authUser || authUser.uid !== user.uid) throw new Error('Staff session ended.');
      return authUser;
    } catch (err) {
      authUser = null;
      reportsCache = [];
      await authMod.signOut(auth);
      throw err;
    }
  }

  async function refreshReportsFromFirebase() {
    if (mode !== 'firebase' || !authUser) return;
    const uid = authUser.uid;
    const snap = await fb.fsMod.getDocs(fb.fsMod.collection(fb.db, fb.collections.reports));
    if (authUser?.uid === uid) {
      reportsCache = snap.docs.map(d => ({ ...d.data(), id: d.id }))
        .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
    }
  }

  function updateSourcePill() {
    if (typeof document === 'undefined') return;
    const pill = document.getElementById('data-source-pill');
    if (!pill) return;
    const total = schoolsCache.length.toLocaleString('en-IN');
    if (mode === 'offline') {
      pill.textContent = 'Offline • Directory only';
    } else if (mode === 'firebase') {
      pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>Firebase • ${total} Delhi</span>`;
    } else {
      pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>DoE + SARAS • ${total}</span>`;
    }
  }

  async function init() {
    const live = window.SCHOOLCHECK_CONFIG?.USE_FIREBASE === true;
    if (!live && typeof document !== 'undefined') loadLocalState();
    rebuildIndex();
    if (live) {
      // Never mix demo credentials, reports or edits into a live session.
      mode = 'offline';
      let timer;
      try {
        if (!hasValidFirebaseConfig()) throw new Error('Incomplete Firebase settings');
        fb = await Promise.race([window.connectFirebase(window.SCHOOLCHECK_CONFIG), new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Firebase connection timed out')), 10000);
        })]);
        fb.schools.forEach(doc => {
          const data = { ...doc.data(), id: doc.id };
          if (schoolsById.has(doc.id)) overridesMap[doc.id] = data;
          else if (data.name && data.recognition && data.safety) customSchools.push(data);
        });
        fb.trash.forEach(doc => deletedIds.add(doc.id));
        rebuildIndex();
        mode = 'firebase';
        fb.authMod.onAuthStateChanged(fb.auth, user => {
          if (authUser && authUser.uid !== user?.uid) {
            authUser = null;
            reportsCache = [];
            window.dispatchEvent(new Event('schoolcheck-signout'));
          }
        });
        if (fb.auth.currentUser) await signInStaff(fb.auth.currentUser);
      } catch (err) {
        console.warn('Firebase connection or staff session unavailable:', err);
      } finally {
        clearTimeout(timer);
      }
    }
    updateSourcePill();
    return { mode, count: schoolsCache.length };
  }

  function getMode() { return mode; }
  function getSchools() { return schoolsCache; }
  function getSchoolById(id) { return schoolsById.get(id) || null; }
  /**
   * Returns school-linked official records ONLY (DoE Fee Orders, CBSE History, SARAS Register).
   * ETHICAL GUARANTEE: Anonymised `childSafety` records are NEVER returned here or linked to schools.
   */
  function getPublicRecordsForSchool(school) {
    const rec = window.DELHI_RECORDS;
    const idx = window.DELHI_RECORDS_INDEX;
    if (!rec || !idx || !school) return { feeOrders: [], cbseHistory: [], registerEntry: null };
    const feeIdxs = (!school.isSarasOnly && school.schoolId && idx.feeOrdersBySchoolId[String(school.schoolId)]) || [];
    const aff = school.affiliationCode && school.affiliationCode !== 'Unverified' ? String(school.affiliationCode) : '';
    const chIdxs = (aff && idx.cbseHistoryByAffNo[aff]) || [];
    const regIdx = aff && Object.prototype.hasOwnProperty.call(idx.registerByAffNo, aff) ? idx.registerByAffNo[aff] : null;
    return {
      feeOrders: feeIdxs.map((i) => rec.feeOrders[i]).filter(Boolean),
      cbseHistory: chIdxs.map((i) => rec.cbseHistory[i]).filter(Boolean),
      registerEntry: regIdx !== null ? rec.register[regIdx] : null
    };
  }

  function getMeta() {
    const base = window.DELHI_META || { sources: [], notes: [], districtCounts: {}, managementCounts: {} };
    return { ...base, cbse: window.CBSE_SARAS_META || null, records: window.DELHI_RECORDS?.meta || null };
  }
  function getReports() { return reportsCache; }
  function getReportById(trackingId) {
    const q = (trackingId || '').trim().toUpperCase();
    return reportsCache.find((r) => String(r.id).toUpperCase() === q) || null;
  }
  async function lookupStatus(trackingId) {
    const id = trackingId.trim().toUpperCase();
    if (mode === 'offline') throw new Error('Tracking is offline.');
    if (mode === 'local') {
      const report = getReportById(id);
      return report ? { id, status: report.status } : null;
    }
    if (!hasTrackingId(id)) return null;
    const snap = await fb.fsMod.getDocFromServer(fb.fsMod.doc(fb.db, fb.collections.status, id));
    return snap.exists() ? { id, status: snap.data().status } : null;
  }

  function getPendingReportsCount() {
    return reportsCache.filter((r) => r.status === 'Under Verification').length;
  }
  function getCurrentUser() { return authUser; }
  function getDemoAccounts() { return DEMO_ACCOUNTS.map((a) => ({ ...a })); }

  async function login(email, password) {
    const e = (email || '').trim().toLowerCase();
    const p = password || '';
    if (mode === 'firebase') {
      const cred = await fb.authMod.signInWithEmailAndPassword(fb.auth, e, p);
      return signInStaff(cred.user);
    }
    if (mode !== 'local') throw new Error('Staff sign-in is offline.');
    const found = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === e && a.password === p);
    if (!found) throw new Error('Invalid email or password. Use one of the demo accounts listed below.');
    authUser = { email: found.email, name: found.name, role: found.role, title: found.title };
    localStorage.setItem(LS_AUTH, JSON.stringify(authUser));
    return authUser;
  }

  async function logout() {
    if (mode === 'firebase') await fb.authMod.signOut(fb.auth);
    authUser = null;
    if (mode === 'local') localStorage.removeItem(LS_AUTH);
    else reportsCache = [];
  }

  async function saveSchool(schoolData) {
    const id = schoolData.id || 'custom-' + Date.now();
    const existsInBase = schoolsById.has(id) && !customSchools.some((c) => c.id === id);
    const updated = {
      ...schoolData,
      id,
      legalStatus: schoolData.legalStatus || ((schoolData.legalCases || []).length ? 'Verified' : (schoolData.legalStatus || 'Unverified')),
      lastVerified: new Date().toISOString().slice(0, 10),
      verifiedBy: authUser ? `${authUser.name} (${authUser.role})` : 'Admin Desk'
    };

    if (mode === 'firebase') {
      await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, fb.collections.schools, updated.id), updated);
    }

    if (existsInBase) {
      overridesMap[id] = updated;
    } else {
      const idx = customSchools.findIndex((c) => c.id === id);
      if (idx >= 0) customSchools[idx] = updated;
      else customSchools.unshift(updated);
    }

    saveOverrides();
    rebuildIndex();
    updateSourcePill();
    return schoolsById.get(id);
  }

  async function deleteSchool(schoolId) {
    return bulkDeleteSchools([schoolId]);
  }

  async function restoreSchool(schoolId) {
    if (mode === 'firebase') {
      await fb.fsMod.deleteDoc(fb.fsMod.doc(fb.db, fb.collections.trash, schoolId));
    }
    deletedIds.delete(schoolId);
    saveOverrides();
    rebuildIndex();
    updateSourcePill();
  }

  async function revertSchoolOverride(schoolId) {
    if (!overridesMap[schoolId]) return;
    if (mode === 'firebase') {
      await fb.fsMod.deleteDoc(fb.fsMod.doc(fb.db, fb.collections.schools, schoolId));
    }
    delete overridesMap[schoolId];
    saveOverrides();
    rebuildIndex();
    updateSourcePill();
  }

  async function bulkUpdateSchools(ids, patchBuilder) {
    const list = Array.from(new Set(ids || [])).filter(Boolean);
    let count = 0;
    for (const id of list) {
      const existing = schoolsById.get(id);
      if (!existing) continue;
      const patch = patchBuilder(existing);
      if (!patch) continue;
      const merged = deepMerge(existing, patch);
      merged.lastVerified = new Date().toISOString().slice(0, 10);
      merged.verifiedBy = authUser ? `${authUser.name} (${authUser.role})` : 'Super Admin';
      if (mode === 'firebase') {
        await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, fb.collections.schools, merged.id), merged);
      }
      if (customSchools.some((c) => c.id === id)) {
        customSchools = customSchools.map((c) => (c.id === id ? merged : c));
      } else {
        overridesMap[id] = merged;
      }
      count++;
    }
    if (count > 0) {
      saveOverrides();
      rebuildIndex();
      updateSourcePill();
    }
    return count;
  }

  async function bulkDeleteSchools(ids) {
    const list = [...new Set(ids || [])].filter(id => schoolsById.has(id));
    // Keep the document and the bundled school intact while in the trash.
    for (let i = 0; i < list.length; i += 400) {
      const chunk = list.slice(i, i + 400);
      if (mode === 'firebase') {
        const batch = fb.fsMod.writeBatch(fb.db);
        for (const id of chunk) batch.set(fb.fsMod.doc(fb.db, fb.collections.trash, id), { deleted: true });
        await batch.commit();
      }
      chunk.forEach(id => deletedIds.add(id));
      saveOverrides();
      rebuildIndex();
      updateSourcePill();
    }
    return list.length;
  }

  async function deleteLegalCase(schoolId, caseId) {
    const school = getSchoolById(schoolId);
    if (!school) return;
    const remaining = (school.legalCases || []).filter((c) => c.id !== caseId);
    return saveSchool({
      ...school,
      legalCases: remaining,
      legalStatus: remaining.length > 0 ? 'Verified' : school.legalStatus
    });
  }

  async function deletePocsoRecord(schoolId, recId) {
    const school = getSchoolById(schoolId);
    if (!school) return;
    const remaining = (school.safety?.pocsoRecords || []).filter((p) => p.id !== recId);
    return saveSchool({
      ...school,
      safety: {
        ...(school.safety || {}),
        pocsoStatus: remaining.length > 0 ? 'Alert' : 'Unverified',
        pocsoRecords: remaining
      }
    });
  }

  async function deleteReport(reportId) {
    if (mode === 'firebase') {
      const batch = fb.fsMod.writeBatch(fb.db);
      batch.delete(fb.fsMod.doc(fb.db, fb.collections.reports, reportId));
      batch.delete(fb.fsMod.doc(fb.db, fb.collections.status, reportId));
      await batch.commit();
    }
    const next = reportsCache.filter(r => r.id !== reportId);
    if (mode === 'local') saveReports(next);
    else reportsCache = next;
  }

  function getAdminStats() {
    const deletedList = customSchools.filter(s => deletedIds.has(s.id))
      .map(s => ({ id: s.id, name: s.name, schoolId: s.schoolId, source: 'Custom' }));
    const rawRows = window.DELHI_ROWS || [];
    for (let i = 0; i < rawRows.length; i++) {
      const sid = `dl-${rawRows[i][0] || rawRows[i][21]}`;
      if (deletedIds.has(sid)) deletedList.push({ id: sid, name: rawRows[i][1] || sid, schoolId: String(rawRows[i][0] || ''), source: 'DoE' });
    }
    const sarasOnly = window.CBSE_SARAS_UNMATCHED || [];
    for (let i = 0; i < sarasOnly.length; i++) {
      const sid = `cbse-${sarasOnly[i][0]}`;
      if (deletedIds.has(sid)) deletedList.push({ id: sid, name: sarasOnly[i][2] || sid, schoolId: `SARAS-${sarasOnly[i][0]}`, source: 'CBSE SARAS' });
    }
    return {
      overrideIds: Object.keys(overridesMap),
      customCount: customSchools.length,
      overrideCount: Object.keys(overridesMap).length,
      deletedCount: deletedIds.size,
      deletedList,
      overridesMap
    };
  }

  function isOverridden(schoolId) {
    return !!overridesMap[schoolId];
  }

  function isCustomSchool(schoolId) {
    return customSchools.some((c) => c.id === schoolId);
  }

  async function importBackupJSON(jsonText) {
    if (mode !== 'local') throw new Error('Backup import is available only for demo data.');
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON backup file.');
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      overridesMap = { ...overridesMap, ...parsed.overrides };
    }
    if (Array.isArray(parsed.customSchools)) {
      const byId = new Map(customSchools.map((c) => [c.id, c]));
      parsed.customSchools.forEach((c) => {
        if (c && c.id) byId.set(c.id, c);
      });
      customSchools = Array.from(byId.values());
    }
    if (Array.isArray(parsed.deletedIds)) {
      parsed.deletedIds.forEach((id) => deletedIds.add(id));
    }
    if (Array.isArray(parsed.reports)) {
      const repById = new Map(reportsCache.map((r) => [r.id, r]));
      parsed.reports.forEach((r) => {
        if (r && r.id) repById.set(r.id, r);
      });
      reportsCache = Array.from(repById.values());
      saveReports();
    }
    saveOverrides();
    rebuildIndex();
    updateSourcePill();
    return {
      overrides: Object.keys(overridesMap).length,
      custom: customSchools.length,
      deleted: deletedIds.size,
      reports: reportsCache.length
    };
  }

  function exportSchoolsCSV(list) {
    const cols = [
      'id', 'schoolId', 'udiseCode', 'name', 'management', 'district', 'zone', 'pincode',
      'address', 'phone', 'levelLabel', 'gender', 'shift', 'board', 'affiliationCode',
      'cbseSchoolCode', 'principal', 'website', 'sarasUrl', 'recognitionStatus', 'validUntil',
      'legalStatus', 'legalCasesCount', 'pocsoStatus', 'pocsoCount', 'feeStatus',
      'tuitionAnnual', 'developmentAnnual', 'transportAnnual', 'lastVerified', 'sourceType'
    ];
    const csvCell = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(',')];
    for (const s of list) {
      lines.push([
        s.id, s.schoolId, s.udiseCode, s.name, s.management, s.district, s.zone, s.pincode,
        s.address, s.phone, s.levelLabel, s.gender, s.shift, s.board, s.affiliationCode,
        s.cbseSchoolCode || '', s.principal || '', s.website || '', s.sarasUrl || '',
        s.recognition?.status || '', s.recognition?.validUntil || '',
        s.legalStatus || '', (s.legalCases || []).length,
        s.safety?.pocsoStatus || '', (s.safety?.pocsoRecords || []).length,
        s.fees?.status || '', s.fees?.tuitionAnnual || 0, s.fees?.developmentAnnual || 0,
        s.fees?.transportAnnual || 0, s.lastVerified || '',
        s.isSarasOnly ? 'SARAS Only' : s.sarasListed ? 'DoE + SARAS' : isCustomSchool(s.id) ? 'Custom' : 'DoE'
      ].map(csvCell).join(','));
    }
    return '\uFEFF' + lines.join('\r\n');
  }

  async function addLegalCase(schoolId, caseEntry) {
    const school = getSchoolById(schoolId);
    if (!school) throw new Error('School not found');
    return saveSchool({
      ...school,
      legalStatus: 'Verified',
      legalCases: [{ id: 'lc-' + Date.now(), ...caseEntry }, ...(school.legalCases || [])]
    });
  }

  async function updateLegalCaseStatus(schoolId, caseId, newStatus) {
    const school = getSchoolById(schoolId);
    if (!school) return;
    return saveSchool({
      ...school,
      legalCases: (school.legalCases || []).map((c) => (c.id === caseId ? { ...c, status: newStatus } : c))
    });
  }

  async function addPocsoRecord(schoolId, record) {
    const school = getSchoolById(schoolId);
    if (!school) throw new Error('School not found');
    return saveSchool({
      ...school,
      safety: {
        ...school.safety,
        pocsoStatus: 'Alert',
        pocsoRecords: [{ id: 'pocso-' + Date.now(), ...record }, ...(school.safety?.pocsoRecords || [])]
      }
    });
  }

  async function submitReport(payload) {
    if (mode === 'offline') throw new Error('Report service is offline.');
    if (payload.description.trim().length < 15 || payload.description.length > 5000) {
      throw new Error('Use 15 to 5,000 characters for your description.');
    }
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const report = {
      id: `SC-IND-${new Date().getFullYear()}-${rand}`,
      schoolId: payload.schoolId || null,
      schoolName: payload.schoolName,
      category: payload.category,
      description: payload.description,
      reporterName: payload.anonymous ? 'Anonymous Parent' : (payload.reporterName || 'Parent'),
      reporterContact: payload.anonymous ? 'Not provided' : (payload.reporterContact || 'Not provided'),
      anonymous: !!payload.anonymous,
      evidenceFileName: payload.evidenceFileName || null,
      evidencePreview: payload.evidencePreview || null,
      status: 'Under Verification',
      submittedAt: new Date().toISOString().slice(0, 10),
      adminNote: 'Awaiting review by Verification Officer.'
    };
    if (mode === 'firebase') {
      await writeReport(report);
      if (authUser) reportsCache.unshift(report);
    } else saveReports([report, ...reportsCache]);
    return { id: report.id, status: report.status };
  }

  const hasTrackingId = id => /^SC-IND-[0-9]{4}-[A-F0-9]{32}$/.test(id);

  async function writeReport(report) {
    const batch = fb.fsMod.writeBatch(fb.db);
    batch.set(fb.fsMod.doc(fb.db, fb.collections.reports, report.id), report);
    if (hasTrackingId(report.id)) {
      batch.set(fb.fsMod.doc(fb.db, fb.collections.status, report.id), { status: report.status });
    }
    await batch.commit();
  }

  async function updateReportStatus(reportId, newStatus, adminNote, publicSummary = '') {
    const report = reportsCache.find((r) => r.id === reportId);
    if (!report) throw new Error('Report not found');
    const updated = {
      ...report,
      status: newStatus,
      adminNote: adminNote || report.adminNote,
      reviewedBy: authUser?.name || 'Verification Officer',
      reviewedAt: new Date().toISOString().slice(0, 10)
    };
    if (mode === 'firebase') await writeReport(updated);
    const next = reportsCache.map(r => r.id === reportId ? updated : r);
    if (mode === 'local') saveReports(next);
    else reportsCache = next;

    // Only a separately authored public summary may appear on the profile.
    // Never copy report descriptions, attachments, contact details or tracking IDs.
    if (newStatus === 'Verified' && report.schoolId && publicSummary && report.category !== 'Child Safety / POCSO Concern') {
      const school = getSchoolById(report.schoolId);
      if (school) {
        const tipEntry = {
          id: 'tip-' + Date.now(), date: updated.reviewedAt,
          category: 'Verified update', summary: publicSummary.trim().slice(0, 300)
        };
        await saveSchool({ ...school, verifiedTips: [tipEntry, ...(school.verifiedTips || [])] });
      }
    }
    return updated;
  }

  async function resetDemoData() {
    overridesMap = {};
    customSchools = [];
    deletedIds = new Set();
    reportsCache = [];
    localStorage.removeItem(LS_OVERRIDES);
    localStorage.removeItem(LS_CUSTOM);
    localStorage.removeItem(LS_DELETED);
    localStorage.removeItem(LS_REPORTS);
    rebuildIndex();
    updateSourcePill();
  }

  function exportBackupJSON() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        portal: 'SchoolCheck India — Delhi Official Directory',
        totalSchools: schoolsCache.length,
        overrides: overridesMap,
        customSchools,
        deletedIds: Array.from(deletedIds),
        reports: reportsCache
      },
      null,
      2
    );
  }

  return {
    init,
    getMode,
    // Leave room for Base64 expansion and report fields in a single Firestore document.
    attachmentLimit: () => mode === 'local' ? 5 * 1024 * 1024 : 600 * 1024,
    mapLevelToFilterGroups,
    getSchools,
    getSchoolById,
    getMeta,
    getPublicRecordsForSchool,
    getReports,
    getReportById,
    lookupStatus,
    getPendingReportsCount,
    getCurrentUser,
    getDemoAccounts,
    login,
    logout,
    saveSchool,
    deleteSchool,
    restoreSchool,
    revertSchoolOverride,
    bulkUpdateSchools,
    bulkDeleteSchools,
    addLegalCase,
    updateLegalCaseStatus,
    deleteLegalCase,
    addPocsoRecord,
    deletePocsoRecord,
    submitReport,
    updateReportStatus,
    deleteReport,
    getAdminStats,
    isOverridden,
    isCustomSchool,
    importBackupJSON,
    exportSchoolsCSV,
    resetDemoData,
    exportBackupJSON
  };
})();
