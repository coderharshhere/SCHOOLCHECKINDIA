// Shared by directory search, the school pickers and the snapshot API.
window.Directory = (() => {
  const index = new WeakMap();

  function matches(s, query) {
    if (!query) return true;
    if (!index.has(s)) {
      index.set(s, [
        s.id, s.name, s.sarasName, s.schoolId, s.udiseCode, s.affiliationCode, s.cbseSchoolCode,
        s.boardRaw, s.principal, s.website, s.pincode, s.district, s.sarasDistrict, s.city,
        s.state, s.stateCode, s.block, s.ward,
        s.zone, s.management, s.managementCategory, s.operationalStatus, s.address, s.sarasAddress, s.origNameAddr, s.levelLabel
      ].join(' ').toLowerCase());
    }
    return index.get(s).includes(query);
  }

  function search(schools, query, { exclude = [], limit = Infinity } = {}) {
    const q = query.trim().toLowerCase();
    const result = [];
    for (const school of schools) {
      if (!exclude.includes(school.id) && matches(school, q)) result.push(school);
      if (result.length >= limit) break;
    }
    return result;
  }

  return { matches, search };
})();
