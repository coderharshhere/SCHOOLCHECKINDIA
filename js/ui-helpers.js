/**
 * SchoolCheck India — Shared UI Helpers, Formatters, Trust Score & Badges
 */

window.UI = (function () {
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const n = Number(num) || 0;
    return '₹' + n.toLocaleString('en-IN');
  }

  function formatDate(isoStr) {
    if (!isoStr) return 'N/A';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return escapeHtml(isoStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function isExpiredDate(isoStr) {
    if (!isoStr) return false;
    const d = new Date(isoStr);
    return !isNaN(d.getTime()) && d < new Date();
  }

  /**
   * Computes verification progress (0–5 checks verified) and Trust Score (0–100 or null when Unverified).
   * CRITICAL: Never assign a fake low/high score to unverified directory entries!
   */
  function getVerificationProgress(school) {
    let done = 0;
    const total = 5;
    if (school.recognition?.status && !['Unverified', 'Listed (Expiry Unverified)'].includes(school.recognition.status)) done++;
    if (school.board && school.board !== 'Unverified') done++;
    if (school.legalStatus !== 'Unverified') done++;
    if (school.safety?.pocsoStatus !== 'Unverified') done++;
    if (school.fees?.status !== 'Unverified' && ((school.fees?.tuitionAnnual || 0) > 0 || (school.fees?.policyText && school.fees.policyText !== 'Unverified'))) done++;
    return { done, total };
  }

  function computeTrustScore(school) {
    const recSt = school.recognition?.status || 'Listed (Expiry Unverified)';
    const pocsoSt = school.safety?.pocsoStatus || 'Unverified';
    const legalSt = school.legalStatus || 'Unverified';

    // If core safety/recognition/legal records are still unverified, return null (shows "Unverified" cleanly)
    if (
      (recSt === 'Unverified' || recSt === 'Listed (Expiry Unverified)') &&
      pocsoSt === 'Unverified' &&
      legalSt === 'Unverified'
    ) {
      return null;
    }

    let score = 0;

    // 1. Recognition (35)
    if (recSt === 'Recognized' && !isExpiredDate(school.recognition.validUntil)) {
      score += 35;
    } else if (recSt === 'Pending / Under Review') {
      score += 18;
    } else if (recSt === 'Listed (Expiry Unverified)' || recSt === 'Unverified') {
      score += 15;
    }

    // 2. Safety checklist (25)
    const checks = Object.values(school.safety?.checklist || {});
    if (checks.length > 0) {
      let cPts = 0;
      checks.forEach((c) => {
        if (c.status === 'Verified') cPts += 1;
        else if (c.status === 'Partial') cPts += 0.45;
        else if (c.status === 'Unverified') cPts += 0.35;
      });
      score += Math.round((cPts / checks.length) * 25);
    }

    // 3. POCSO / Child Safety Record (20)
    const hasPocso = (school.safety?.pocsoRecords || []).length > 0 || pocsoSt === 'Alert';
    if (pocsoSt === 'Clear' && !hasPocso) score += 20;
    else if (pocsoSt === 'Unverified') score += 8;

    // 4. Legal Cases (10 pts, plus extra penalty for multiple ongoing disputes)
    if (legalSt === 'Unverified' && (school.legalCases || []).length === 0) {
      score += 4;
    } else {
      const ongoingCases = (school.legalCases || []).filter((c) => c.status === 'Ongoing');
      if (ongoingCases.length === 0) score += 10;
      else if (ongoingCases.length === 1) score += 2;
      else score -= 12;
    }

    // 5. Unapproved classes / active admission warning (10)
    if (!school.unapprovedClassAlert && !school.recognition?.acceptingAdmissionsWithIssue) {
      score += 10;
    } else if (!school.unapprovedClassAlert || !school.recognition?.acceptingAdmissionsWithIssue) {
      score += 3;
    }

    return Math.max(0, Math.min(100, score));
  }

  function getSafetyScore(school) {
    const checks = Object.values(school.safety?.checklist || {});
    const verified = checks.filter((c) => c.status === 'Verified').length;
    const unverified = checks.filter((c) => c.status === 'Unverified').length;
    return { verified, unverified, total: checks.length };
  }

  function hasSafetyAlert(school) {
    return school.safety?.pocsoStatus === 'Alert' || (school.safety?.pocsoRecords || []).length > 0;
  }

  function hasAnyCase(school) {
    return (school.legalCases || []).length > 0 || hasSafetyAlert(school);
  }

  function recognitionBadge(status, compact = false) {
    const pad = compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
    if (status === 'Recognized') {
      return `<span class="inline-flex items-center gap-1 rounded-full ${pad} font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"><i data-lucide="badge-check" class="w-3.5 h-3.5 text-emerald-600"></i>${window.t('common.verified', 'Verified')}</span>`;
    }
    if (status === 'Expired') {
      return `<span class="inline-flex items-center gap-1 rounded-full ${pad} font-semibold bg-red-50 text-red-800 border border-red-200"><i data-lucide="octagon-alert" class="w-3.5 h-3.5 text-red-600"></i>${window.t('common.expired', 'Expired')}</span>`;
    }
    if (status === 'Listed (Expiry Unverified)' || status === 'Unverified') {
      return `<span class="inline-flex items-center gap-1 rounded-full ${pad} font-semibold bg-slate-100 text-slate-700 border border-slate-200"><i data-lucide="help-circle" class="w-3.5 h-3.5 text-slate-500"></i>Expiry Unverified</span>`;
    }
    return `<span class="inline-flex items-center gap-1 rounded-full ${pad} font-semibold bg-amber-50 text-amber-800 border border-amber-200"><i data-lucide="clock-alert" class="w-3.5 h-3.5 text-amber-600"></i>${window.t('common.pending', 'Pending / Review')}</span>`;
  }

  function checklistBadge(status) {
    if (status === 'Verified') {
      return `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><i data-lucide="check-circle-2" class="w-3 h-3"></i>Verified</span>`;
    }
    if (status === 'Partial') {
      return `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200"><i data-lucide="alert-circle" class="w-3 h-3"></i>Partial</span>`;
    }
    if (status === 'Expired') {
      return `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200"><i data-lucide="x-circle" class="w-3 h-3"></i>Expired</span>`;
    }
    if (status === 'Unverified') {
      return `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200"><i data-lucide="help-circle" class="w-3 h-3"></i>Unverified</span>`;
    }
    return `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200"><i data-lucide="shield-off" class="w-3 h-3"></i>Missing</span>`;
  }

  function scoreColorClasses(score) {
    if (score === null || score === undefined) return { text: 'text-slate-600', bg: 'bg-slate-100', ring: 'border-slate-200', bar: 'bg-slate-400' };
    if (score >= 80) return { text: 'text-emerald-700', bg: 'bg-emerald-50', ring: 'border-emerald-200', bar: 'bg-emerald-500' };
    if (score >= 55) return { text: 'text-amber-700', bg: 'bg-amber-50', ring: 'border-amber-200', bar: 'bg-amber-500' };
    return { text: 'text-red-700', bg: 'bg-red-50', ring: 'border-red-200', bar: 'bg-red-500' };
  }

  /**
   * Exact Haversine GPS distance (in km) when both coordinates are available.
   */
  function haversineKm(lat1, lon1, lat2, lon2) {
    if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || isNaN(v))) return null;
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
  }

  // Approximate reference coordinates for popular Delhi hubs / pincodes
  const DELHI_HUBS = {
    '110001': { name: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
    '110003': { name: 'Lodhi Estate / Khan Mkt', lat: 28.5950, lng: 77.2270 },
    '110005': { name: 'Karol Bagh', lat: 28.6519, lng: 77.1909 },
    '110006': { name: 'Chandni Chowk', lat: 28.6562, lng: 77.2300 },
    '110009': { name: 'Model Town / GTB Nagar', lat: 28.7050, lng: 77.1930 },
    '110016': { name: 'Hauz Khas', lat: 28.5494, lng: 77.2001 },
    '110017': { name: 'Saket / Malviya Nagar', lat: 28.5245, lng: 77.2066 },
    '110018': { name: 'Tilak Nagar / Vikaspuri', lat: 28.6410, lng: 77.0900 },
    '110019': { name: 'Kalkaji / Alaknanda', lat: 28.5355, lng: 77.2588 },
    '110021': { name: 'Chanakyapuri', lat: 28.5921, lng: 77.1855 },
    '110024': { name: 'Lajpat Nagar', lat: 28.5677, lng: 77.2433 },
    '110025': { name: 'Jamia / NFC', lat: 28.5620, lng: 77.2780 },
    '110026': { name: 'Punjabi Bagh', lat: 28.6692, lng: 77.1317 },
    '110027': { name: 'Rajouri Garden', lat: 28.6425, lng: 77.1230 },
    '110031': { name: 'Geeta Colony / Gandhi Ngr', lat: 28.6540, lng: 77.2720 },
    '110032': { name: 'Shahdara / Vishwas Ngr', lat: 28.6710, lng: 77.2910 },
    '110034': { name: 'Pitampura / Rani Bagh', lat: 28.6980, lng: 77.1310 },
    '110041': { name: 'Nangloi', lat: 28.6820, lng: 77.0650 },
    '110043': { name: 'Najafgarh', lat: 28.6090, lng: 76.9798 },
    '110044': { name: 'Badarpur / Sarita Vihar', lat: 28.5030, lng: 77.3030 },
    '110045': { name: 'Palam / Mahavir Enclave', lat: 28.5910, lng: 77.0810 },
    '110051': { name: 'Krishna Nagar', lat: 28.6540, lng: 77.2830 },
    '110052': { name: 'Ashok Vihar', lat: 28.6880, lng: 77.1710 },
    '110053': { name: 'Bhajanpura / Maujpur', lat: 28.6980, lng: 77.2650 },
    '110058': { name: 'Janakpuri', lat: 28.6219, lng: 77.0878 },
    '110059': { name: 'Uttam Nagar', lat: 28.6219, lng: 77.0580 },
    '110062': { name: 'Sangam Vihar / Khanpur', lat: 28.5010, lng: 77.2390 },
    '110063': { name: 'Paschim Vihar', lat: 28.6692, lng: 77.0990 },
    '110070': { name: 'Vasant Kunj', lat: 28.5293, lng: 77.1520 },
    '110075': { name: 'Dwarka Sector 10', lat: 28.5850, lng: 77.0580 },
    '110084': { name: 'Burari / Sant Nagar', lat: 28.7450, lng: 77.2000 },
    '110085': { name: 'Rohini Sec 3–24', lat: 28.7160, lng: 77.1080 },
    '110088': { name: 'Shalimar Bagh', lat: 28.7090, lng: 77.1580 },
    '110091': { name: 'Mayur Vihar Phase I–II', lat: 28.6090, lng: 77.2970 },
    '110092': { name: 'Preet Vihar / IP Extn', lat: 28.6370, lng: 77.2980 },
    '110094': { name: 'Karawal Nagar / Sonia Vihar', lat: 28.7200, lng: 77.2650 },
    '110095': { name: 'Dilshad Garden / Vivek Vihar', lat: 28.6810, lng: 77.3170 },
    '110096': { name: 'Vasundhara Enclave / Kondli', lat: 28.6020, lng: 77.3220 },
    // Madhya Pradesh major city hubs
    '452001': { name: 'Indore (MP)', lat: 22.7196, lng: 75.8577 },
    '462001': { name: 'Bhopal (MP)', lat: 23.2599, lng: 77.4126 },
    '474001': { name: 'Gwalior (MP)', lat: 26.2183, lng: 78.1828 },
    '482001': { name: 'Jabalpur (MP)', lat: 23.1815, lng: 79.9864 },
    '456001': { name: 'Ujjain (MP)', lat: 23.1765, lng: 75.7885 },
    '470001': { name: 'Sagar (MP)', lat: 23.8388, lng: 78.7378 },
    '486001': { name: 'Rewa (MP)', lat: 24.5362, lng: 81.3037 },
    '485001': { name: 'Satna (MP)', lat: 24.6005, lng: 80.8322 },
    '455001': { name: 'Dewas (MP)', lat: 22.9676, lng: 76.0534 },
    '461001': { name: 'Narmadapuram (MP)', lat: 22.7470, lng: 77.7270 },
    '480001': { name: 'Chhindwara (MP)', lat: 22.0574, lng: 78.9382 },
    '457001': { name: 'Ratlam (MP)', lat: 23.3315, lng: 75.0367 }
  };

  // Postal codes are identifiers. Numeric differences do not measure distance.
  function estimateDistanceKm(userPincode, school) {
    const clean = (userPincode || '').trim();
    if (!/^\d{6}$/.test(clean)) return null;
    const hub = DELHI_HUBS[clean];
    if (hub && school.coordCheck !== 'Check location' && Math.abs(school.lat) <= 90 && Math.abs(school.lng) <= 180) {
      return haversineKm(hub.lat, hub.lng, school.lat, school.lng);
    }
    return null;
  }

  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const palette = {
      success: 'bg-emerald-900 text-white border-emerald-700',
      warning: 'bg-amber-900 text-white border-amber-700',
      error: 'bg-red-900 text-white border-red-700',
      info: 'bg-navy-900 text-white border-navy-700'
    };
    const icons = {
      success: 'check-circle-2',
      warning: 'alert-triangle',
      error: 'octagon-alert',
      info: 'info'
    };
    const el = document.createElement('div');
    el.className = `pointer-events-auto toast-enter flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-panel text-sm font-medium ${palette[type] || palette.info}`;
    el.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0 mt-0.5"></i><span class="flex-1">${escapeHtml(message)}</span>`;
    root.appendChild(el);
    if (window.lucide) window.lucide.createIcons({ nodes: [el] });
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(12px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function openModal(html, maxWidth = 'max-w-2xl') {
    const root = document.getElementById('modal-root');
    const content = document.getElementById('modal-content');
    if (!root || !content) return;
    content.className = `bg-white rounded-2xl shadow-panel w-full ${maxWidth} max-h-[90vh] overflow-y-auto border border-slate-200 relative`;
    content.innerHTML = html;
    root.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (window.lucide) window.lucide.createIcons({ nodes: [content] });
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function refreshIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function checklistMeta() {
    return [
      { key: 'cctv', label: 'CCTV Coverage & Backup', icon: 'video' },
      { key: 'policeVerification', label: 'Police Verification (Staff & Drivers)', icon: 'user-check' },
      { key: 'fireNoc', label: 'Fire Safety NOC', icon: 'flame' },
      { key: 'buildingSafety', label: 'Building Safety Certificate', icon: 'building-2' },
      { key: 'femaleAttendant', label: 'Female Bus Attendant & GPS', icon: 'bus' },
      { key: 'poshCommittee', label: 'POSH / Child Protection Committee', icon: 'shield-check' }
    ];
  }

  return {
    escapeHtml,
    formatINR,
    formatDate,
    isExpiredDate,
    getVerificationProgress,
    computeTrustScore,
    getSafetyScore,
    hasSafetyAlert,
    hasAnyCase,
    recognitionBadge,
    checklistBadge,
    scoreColorClasses,
    haversineKm,
    DELHI_HUBS,
    estimateDistanceKm,
    toast,
    openModal,
    closeModal,
    refreshIcons,
    checklistMeta
  };
})();
