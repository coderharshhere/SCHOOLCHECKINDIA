// Local storage never grants a role or supplies live school data.
window.Store = (function () {
  let mode = 'snapshot';
  let schoolsCache = [];
  let schoolsById = new Map();
  let nationalRows = [], nationalById = new Map(), nationalExtras = [], pinnedNational = new Map();
  let overridesMap = {};
  let customSchools = [];
  let deletedIds = new Set();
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
      stateCode: 'DL',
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
      stateCode: 'DL',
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

  /**
   * Hydrates a live Madhya Pradesh CBSE SARAS record from `js/mp-data.js`:
   * [0:affNo, 1:schoolCode, 2:name, 3:district, 4:level, 5:address,
   *  6:principal, 7:websiteRaw, 8:websiteUrl, 9:sno, 10:url, 11:pincode]
   */
  function hydrateMpSarasRow(r) {
    const affNo = String(r[0] || '');
    const cbseSchoolCode = String(r[1] || '');
    const name = r[2] || 'Unnamed MP CBSE School';
    const rawDist = r[3] || '';
    const sarasLevel = r[4] || '';
    const sarasAddress = r[5] || '';
    const principal = r[6] || '';
    const websiteRaw = r[7] || '';
    const websiteUrl = r[8] || '';
    const sarasSno = String(r[9] || '');
    const sarasUrl = r[10] || '';
    const pincode = r[11] || '';

    const niceDist = rawDist
      ? rawDist.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())
      : 'Madhya Pradesh';

    return {
      id: `mp-${affNo}`,
      schoolId: `MP-SARAS-${affNo}`,
      isRealDirectory: true,
      isSarasOnly: true,
      sarasListed: true,
      name,
      shortName: name.length > 32 ? name.slice(0, 30) + '…' : name,
      udiseCode: 'Not in SARAS',
      udiseCheck: 'Missing',
      city: niceDist,
      state: 'Madhya Pradesh',
      stateCode: 'MP',
      district: niceDist,
      zone: '',
      mcdZone: '',
      management: 'CBSE SARAS (MP)',
      area: `${rawDist || 'MADHYA PRADESH'} (MP)`,
      pincode,
      address: sarasAddress || `${niceDist}, Madhya Pradesh`,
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
      sarasDistrict: rawDist,
      sarasLevel,
      sarasAddress,
      sarasSno,
      sarasUrl,
      cbseMatchType: 'SARAS MP',
      recognition: {
        status: 'Listed (Expiry Unverified)',
        registrationNumber: `CBSE Aff: ${affNo}`,
        validUntil: '',
        educationAct: 'CBSE Affiliation (Verify MP State / RTE Recognition Separately)',
        authority: 'CBSE SARAS 7.0 — Madhya Pradesh (State Code 10)',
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
          fireNoc: { status: 'Unverified', note: 'Verify Fire NOC directly with MP municipal/district authorities.' },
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
      lastVerified: window.MP_META?.asOfDate || '2026-12-23',
      verifiedBy: 'CBSE SARAS 7.0 Live Import (MP)'
    };
  }

  /**
   * Hydrates a Madhya Pradesh UDISE+ 2026-27 record from `js/mp-udise-data.js`:
   * [0:udise, 1:name, 2:district, 3:block, 4:ward, 5:firstClass, 6:lastClass, 7:mgtId, 8:pincode]
   * Uses `id = 'udise-' + udise` so ratings, campus photos, news and community records align identically.
   */
  function hydrateMpUdiseRow(r) {
    const code = String(r[0] || '');
    const name = r[1] || 'Unnamed MP School';
    const rawDist = String(r[2] || '');
    const block = String(r[3] || '');
    const ward = String(r[4] || '');
    const firstClass = Number(r[5]) || 1;
    const lastClass = Number(r[6]) || 12;
    const mgtId = Number(r[7]) || 5;
    const pincode = String(r[8] || '');

    const distLabel = rawDist === 'HOSHANGABAD' ? 'Narmadapuram / Hoshangabad'
      : rawDist.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());

    const mgtMap = {
      5: 'MP Private Unaided',
      97: 'MP Private Unaided Madrasa',
      4: 'MP Govt Aided (State Label)*'
    };
    const mgmt = mgtMap[mgtId] || 'MP Private Unaided';

    const bandLabel = lastClass <= 5 ? 'Primary'
      : lastClass <= 8 ? 'Upper Primary'
      : lastClass <= 10 ? 'High School'
      : 'Higher Secondary';

    // Map full class range cleanly into portal level filter chips
    const levels = [];
    if (firstClass <= 5) levels.push('Primary');
    if (firstClass <= 8 && lastClass >= 6) levels.push('Middle');
    if (firstClass <= 10 && lastClass >= 9) levels.push('Secondary');
    if (lastClass >= 11) levels.push('Senior Secondary');
    if (!levels.length) levels.push(bandLabel);

    const addrParts = [ward, block, distLabel, 'Madhya Pradesh'].filter(Boolean);
    const displayAddr = addrParts.join(', ') + (pincode ? ` - ${pincode}` : '');

    return {
      id: `udise-${code}`,
      schoolId: code,
      isRealDirectory: true,
      isSarasOnly: false,
      isMpUdise: true,
      sarasListed: false,
      name,
      shortName: name.length > 32 ? name.slice(0, 30) + '…' : name,
      udiseCode: code,
      udiseCheck: 'Unique',
      city: block ? block.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()) : distLabel,
      state: 'Madhya Pradesh',
      stateCode: 'MP',
      district: distLabel,
      zone: block,
      block,
      ward,
      mcdZone: '',
      mpManagementId: mgtId,
      firstClass,
      lastClass,
      management: mgmt,
      area: `${block || distLabel}, ${distLabel}`,
      pincode,
      address: displayAddr,
      origNameAddr: '',
      splitFlag: '',
      srcSerial: code,
      phone: 'Not Listed',
      gender: 'Not Listed',
      shift: 'Not Listed',
      lat: null,
      lng: null,
      coordCheck: 'Missing',
      website: 'Not Listed',
      websiteUrl: '',
      principal: '',
      established: '—',
      board: 'Unverified',
      boardRaw: 'Unverified (Check MPBSE / CBSE)',
      affiliationCode: 'Unverified',
      cbseSchoolCode: '',
      sarasName: '',
      sarasDistrict: '',
      sarasLevel: '',
      sarasAddress: '',
      sarasSno: '',
      sarasUrl: '',
      cbseMatchType: '',
      recognition: {
        status: 'Listed (Expiry Unverified)',
        registrationNumber: `UDISE+: ${code}`,
        validUntil: '',
        educationAct: 'MP RTE / State Education Portal (Verify Recognition Separately)',
        authority: mgtId === 4
          ? 'UDISE+ MP (State Label: Govt Aided; General Label: Other State Govt. Managed)'
          : 'UDISE+ Know Your School — Madhya Pradesh (State Code 23)',
        acceptingAdmissionsWithIssue: false
      },
      levels,
      levelLabel: `${bandLabel} (${firstClass}–${lastClass})`,
      approvedClasses: `Classes ${firstClass} to ${lastClass} (UDISE+ 2026–27)`,
      advertisedClasses: 'Not Verified',
      unapprovedClassAlert: false,
      alertNote: '',
      legalStatus: 'Unverified',
      legalCases: [],
      safety: {
        pocsoStatus: 'Unverified',
        pocsoRecords: [],
        checklist: {
          cctv: { status: 'Unverified', note: 'Not included in UDISE+ snapshot — verify on campus or school notice board.' },
          policeVerification: { status: 'Unverified', note: 'Not included in UDISE+ snapshot — verify on campus.' },
          fireNoc: { status: 'Unverified', note: 'Verify Fire NOC directly with MP municipal/district authorities.' },
          buildingSafety: { status: 'Unverified', note: 'Not included in UDISE+ snapshot — verify structural stability certificate.' },
          femaleAttendant: { status: 'Unverified', note: 'Not included in UDISE+ snapshot — verify with school transport desk.' },
          poshCommittee: { status: 'Unverified', note: 'Not included in UDISE+ snapshot — verify committee notice on campus.' }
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
      lastVerified: window.MP_UDISE_META?.asOfDate || '2026-09-10',
      verifiedBy: 'UDISE+ 2026–27 Extract (ODbL 1.0)'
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

    // 4. Madhya Pradesh CBSE SARAS 7.0 live records (1,766 rows)
    const mpRows = window.MP_SARAS_ROWS || [];
    for (let i = 0; i < mpRows.length; i++) {
      const s = hydrateMpSarasRow(mpRows[i]);
      if (deletedIds.has(s.id)) continue;
      const finalObj = overridesMap[s.id] ? deepMerge(s, overridesMap[s.id]) : s;
      out.push(finalObj);
      map.set(finalObj.id, finalObj);
    }

    // 5. Madhya Pradesh UDISE+ 2026-27 records (29,072 rows: 27,801 private + 782 madrasa + 489 govt aided)
    const mpUdiseRows = window.MP_UDISE_ROWS || [];
    for (let i = 0; i < mpUdiseRows.length; i++) {
      const s = hydrateMpUdiseRow(mpUdiseRows[i]);
      if (deletedIds.has(s.id)) continue;
      const finalObj = overridesMap[s.id] ? deepMerge(s, overridesMap[s.id]) : s;
      out.push(finalObj);
      map.set(finalObj.id, finalObj);
    }

    schoolsCache = out;
    schoolsById = map;
    refreshNationalIndex();
  }

  // Keep legacy verified records and stable IDs; only merge when UDISE+ matches exactly.
  function refreshNationalIndex() {
    nationalById = new Map();
    nationalExtras = [];
    const byUdise = new Map();
    for (const s of schoolsCache) if (/^\d{11}$/.test(String(s.udiseCode))) byUdise.set(String(s.udiseCode), s);
    for (const row of nationalRows) {
      const existing = byUdise.get(row.udiseCode);
      if (deletedIds.has(row.id) || (existing && deletedIds.has(existing.id))) continue;
      let school = existing ? {...row,...existing,operationalStatus:row.operationalStatus,managementCategory:row.managementCategory,
        lat:existing.lat??row.lat,lng:existing.lng??row.lng,coordCheck:existing.lat!=null?existing.coordCheck:row.coordCheck}
        : row;
      if (overridesMap[school.id]) school = deepMerge(school,overridesMap[school.id]);
      nationalById.set(school.id,school);
      if (!existing) nationalExtras.push(school);
    }
  }
  function setNationalResults(rows) {
    nationalRows = Array.isArray(rows) ? rows : [];
    refreshNationalIndex();
  }
  function pinSchool(id) {
    const school = nationalById.get(id);
    if (school) pinnedNational.set(id,school);
    // Retain only a small set of profiles and comparisons.
    const keep = new Set([id,...(window.APP_STATE?.compareIds||[])]);
    for(const key of pinnedNational.keys())if(!keep.has(key))pinnedNational.delete(key);
  }
  async function ensureSchool(id) {
    const found = getSchoolById(id);
    if (found) { pinSchool(id); return found; }
    if (deletedIds.has(id)) return null;
    const school = await window.NationalDirectory?.find(id);
    if (!school) return null;
    const value=overridesMap[id]?deepMerge(school,overridesMap[id]):school;
    pinnedNational.set(id,value);
    return value;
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

  function updateSourcePill() {
    if (typeof document === 'undefined') return;
    const pill = document.getElementById('data-source-pill');
    const liveStates = getStateCounts().liveCount;
    const national=window.NationalDirectory?.getMeta();
    if (pill) pill.textContent = national ? 'UDISE+ snapshot • '+national.total.toLocaleString('en-IN')+' records' : (mode === 'offline' ? 'Snapshot only' : `${liveStates} States`) + ' • ' + schoolsCache.length.toLocaleString('en-IN');
  }

  async function init() {
    authUser = null;
    if (window.Community?.hosted) {
      try {
        const editor = location.origin === window.Community.origin && location.pathname === '/directory';
        if (editor) {
          const session = await window.Community.read('session', true);
          if (!session.admin || session.blocked) throw Error('Owner access required');
          authUser = { role: 'admin', name: 'Super Admin', email: session.email };
        }
        const rows = await window.Community.read('changes' + (editor ? '?manage=1' : ''), editor);
        overridesMap = {};
        customSchools = [];
        deletedIds = new Set();
        for (const row of rows) {
          if (row.trashed) deletedIds.add(row.id);
          if (!row.school) continue;
          if (row.id.startsWith('custom-')) customSchools.push(row.school);
          else overridesMap[row.id] = row.school;
        }
        mode = 'live';
      } catch {
        mode = 'offline';
        authUser = null;
      }
    }
    rebuildIndex();
    updateSourcePill();
  }

  function getMode() { return mode; }
  function getSchools() { return nationalRows.length ? schoolsCache.map(s => nationalById.get(s.id)||s).concat(nationalExtras) : schoolsCache; }
  function getBaseSchools(){return schoolsCache;}
  function getSchoolById(id) { return deletedIds.has(id)?null:nationalById.get(id) || pinnedNational.get(id) || schoolsById.get(id) || null; }
  /**
   * Returns school-linked official records ONLY (DoE Fee Orders, CBSE History, SARAS Register).
   * ETHICAL GUARANTEE: Anonymised `childSafety` records are NEVER returned here or linked to schools.
   */
  function getPublicRecordsForSchool(school) {
    const rec = window.DELHI_RECORDS;
    const idx = window.DELHI_RECORDS_INDEX;
    if (!rec || !idx || !school) return { feeOrders: [], cbseHistory: [], registerEntry: null };
    const feeIdxs = (school.id?.startsWith('dl-') && !school.isSarasOnly && school.schoolId && idx.feeOrdersBySchoolId[String(school.schoolId)]) || [];
    const aff = school.affiliationCode && school.affiliationCode !== 'Unverified' ? String(school.affiliationCode) : '';
    const chIdxs = (aff && idx.cbseHistoryByAffNo[aff]) || [];
    const regIdx = aff && Object.prototype.hasOwnProperty.call(idx.registerByAffNo, aff) ? idx.registerByAffNo[aff] : null;
    return {
      feeOrders: feeIdxs.map((i) => rec.feeOrders[i]).filter(Boolean),
      cbseHistory: chIdxs.map((i) => rec.cbseHistory[i]).filter(Boolean),
      registerEntry: regIdx !== null ? rec.register[regIdx] : null
    };
  }

  function getStateCounts() {
    const byCode = {};
    for (let i = 0; i < schoolsCache.length; i++) {
      const c = schoolsCache[i].stateCode || 'OTHER';
      byCode[c] = (byCode[c] || 0) + 1;
    }
    const states = window.INDIA_STATES || [];
    const liveCount = states.filter((st) => (byCode[st.code] || 0) > 0).length;
    return { byCode, liveCount, totalStatesAndUTs: states.length || 36 };
  }

  function getMeta() {
    const base = window.DELHI_META || { sources: [], notes: [], districtCounts: {}, managementCounts: {} };
    return {
      ...base,
      cbse: window.CBSE_SARAS_META || null,
      records: window.DELHI_RECORDS?.meta || null,
      mp: window.MP_META || null,
      mpUdise: window.MP_UDISE_META || null,
      mpRegister: window.MP_REGISTER || []
    };
  }
  function getCurrentUser() { return authUser; }
  function logout() {
    authUser = null;
    location.assign(window.Community.origin + '/signout-with-chatgpt?return_to=%2F');
  }
  async function persist(operation, school, payload) {
    if (!authUser || mode !== 'live' || location.origin !== window.Community.origin) throw Error('Super Admin access required.');
    const body = new FormData();
    body.set('operation', operation);
    body.set('school', school);
    if (payload) body.set('payload', JSON.stringify(payload));
    const response = await fetch('/api/edit', { method: 'POST', headers: { 'X-SchoolCheck': '1' }, body });
    if (!response.ok || !(await response.json()).ok) throw Error('School update failed. Reload and check your access.');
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

    await persist('save', id, updated);

    if (existsInBase) {
      overridesMap[id] = updated;
    } else {
      const idx = customSchools.findIndex((c) => c.id === id);
      if (idx >= 0) customSchools[idx] = updated;
      else customSchools.unshift(updated);
    }

    rebuildIndex();
    updateSourcePill();
    return schoolsById.get(id);
  }

  async function deleteSchool(schoolId) {
    return bulkDeleteSchools([schoolId]);
  }

  async function restoreSchool(schoolId) {
    await persist('restore', schoolId);
    deletedIds.delete(schoolId);
    rebuildIndex();
    updateSourcePill();
  }

  async function revertSchoolOverride(schoolId) {
    if (!overridesMap[schoolId]) return;
    await persist('revert', schoolId);
    delete overridesMap[schoolId];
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
      await persist('save', id, merged);
      if (customSchools.some((c) => c.id === id)) {
        customSchools = customSchools.map((c) => (c.id === id ? merged : c));
      } else {
        overridesMap[id] = merged;
      }
      count++;
    }
    if (count > 0) {
      rebuildIndex();
      updateSourcePill();
    }
    return count;
  }

  async function bulkDeleteSchools(ids) {
    const list = [...new Set(ids || [])].filter(id => schoolsById.has(id));
    for (const id of list) {
      await persist('trash', id);
      deletedIds.add(id);
    }
    rebuildIndex();
    updateSourcePill();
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
      if (deletedIds.has(sid)) deletedList.push({ id: sid, name: sarasOnly[i][2] || sid, schoolId: `SARAS-${sarasOnly[i][0]}`, source: 'Delhi CBSE SARAS' });
    }
    const mpRows = window.MP_SARAS_ROWS || [];
    for (let i = 0; i < mpRows.length; i++) {
      const sid = `mp-${mpRows[i][0]}`;
      if (deletedIds.has(sid)) deletedList.push({ id: sid, name: mpRows[i][2] || sid, schoolId: `MP-SARAS-${mpRows[i][0]}`, source: 'MP CBSE SARAS' });
    }
    const mpUdise = window.MP_UDISE_ROWS || [];
    for (let i = 0; i < mpUdise.length; i++) {
      const sid = `udise-${mpUdise[i][0]}`;
      if (deletedIds.has(sid)) deletedList.push({ id: sid, name: mpUdise[i][1] || sid, schoolId: String(mpUdise[i][0]), source: 'MP UDISE+' });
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

  function exportSchoolsCSV(list) {
    const cols = [
      'id', 'stateCode', 'schoolId', 'udiseCode', 'name', 'management', 'district', 'zone', 'block', 'pincode',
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
      const sourceType = s.isNationalUdise ? 'National UDISE+' : s.isMpUdise ? 'MP UDISE+'
        : s.stateCode === 'MP' ? 'MP CBSE SARAS'
        : s.isSarasOnly ? 'Delhi SARAS Only'
        : s.sarasListed ? 'DoE + SARAS'
        : isCustomSchool(s.id) ? 'Custom'
        : 'DoE';
      lines.push([
        s.id, s.stateCode || '', s.schoolId, s.udiseCode, s.name, s.management, s.district, s.zone, s.block || '', s.pincode,
        s.address, s.phone, s.levelLabel, s.gender, s.shift, s.board, s.affiliationCode,
        s.cbseSchoolCode || '', s.principal || '', s.website || '', s.sarasUrl || '',
        s.recognition?.status || '', s.recognition?.validUntil || '',
        s.legalStatus || '', (s.legalCases || []).length,
        s.safety?.pocsoStatus || '', (s.safety?.pocsoRecords || []).length,
        s.fees?.status || '', s.fees?.tuitionAnnual || 0, s.fees?.developmentAnnual || 0,
        s.fees?.transportAnnual || 0, s.lastVerified || '',
        sourceType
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

  function exportBackupJSON() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        portal: 'SchoolCheck India — Delhi Official Directory',
        totalSchools: schoolsCache.length,
        overrides: overridesMap,
        customSchools,
        deletedIds: Array.from(deletedIds),
      },
      null,
      2
    );
  }

  return {
    init,
    getMode,
    mapLevelToFilterGroups,
    getSchools,
    getBaseSchools,
    getSchoolById,
    setNationalResults,
    pinSchool,
    ensureSchool,
    updateSourcePill,
    getMeta,
    getStateCounts,
    getPublicRecordsForSchool,
    getCurrentUser,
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
    getAdminStats,
    isOverridden,
    isCustomSchool,
    exportSchoolsCSV,
    exportBackupJSON
  };
})();
