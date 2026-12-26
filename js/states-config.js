/**
 * SchoolCheck India — All-India States & UTs Registry (28 States + 8 UTs)
 * ----------------------------------------------------------------------
 * Makes adding any new state effortless:
 *   1. Drop `js/<state>-data.js` into the repo & include it in `index.html`.
 *   2. Hydrate its rows in `js/store.js` with `stateCode` matching an entry below.
 *   3. Flip `status: 'live'` and add official portal URLs.
 */

window.INDIA_STATES = [
  { code: 'DL', name: 'NCT of Delhi', short: 'Delhi', udiseCode: '07', sarasCode: '27', type: 'UT', status: 'live',
    portals: [
      { label: 'Delhi DoE (Edudel)', url: 'https://www.edudel.nic.in/' },
      { label: 'CBSE SARAS', url: 'https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport' },
      { label: 'Delhi Fire Service', url: 'https://dfs.delhi.gov.in/' }
    ],
    summary: 'DoE Edudel directory + CBSE SARAS + 20 Dec 2026 Public Records & Fee Orders'
  },
  { code: 'MP', name: 'Madhya Pradesh', short: 'MP', udiseCode: '23', sarasCode: '10', type: 'State', status: 'live',
    portals: [
      { label: 'CBSE SARAS (MP)', url: 'https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport' },
      { label: 'MP Education Portal', url: 'https://educationportal.mp.gov.in/' },
      { label: 'MPBSE Board', url: 'https://mpbse.nic.in/' },
      { label: 'RTE Portal MP', url: 'https://rteportal.mp.gov.in/' }
    ],
    summary: 'Live CBSE SARAS 7.0 active + Disaffiliated/Closed register (MPBSE/govt directory pending import)'
  },
  { code: 'UP', name: 'Uttar Pradesh', short: 'UP', udiseCode: '09', type: 'State', status: 'national', portals: [{ label: 'UPMSP', url: 'https://upmsp.edu.in/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'MH', name: 'Maharashtra', short: 'Maharashtra', udiseCode: '27', type: 'State', status: 'national', portals: [{ label: 'SARAL Maharashtra', url: 'https://education.maharashtra.gov.in/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'RJ', name: 'Rajasthan', short: 'Rajasthan', udiseCode: '08', type: 'State', status: 'national', portals: [{ label: 'Shala Darpan', url: 'https://rajshaladarpan.nic.in/' }, { label: 'RBSE', url: 'https://rajeduboard.rajasthan.gov.in/' }] },
  { code: 'BR', name: 'Bihar', short: 'Bihar', udiseCode: '10', type: 'State', status: 'national', portals: [{ label: 'e-Shikshakosh', url: 'https://eshikshakosh.bihar.gov.in/' }, { label: 'BSEB', url: 'https://biharboardonline.bihar.gov.in/' }] },
  { code: 'KA', name: 'Karnataka', short: 'Karnataka', udiseCode: '29', type: 'State', status: 'national', portals: [{ label: 'SATS Karnataka', url: 'https://sts.karnataka.gov.in/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'TN', name: 'Tamil Nadu', short: 'Tamil Nadu', udiseCode: '33', type: 'State', status: 'national', portals: [{ label: 'EMIS TN', url: 'https://emis.tnschools.gov.in/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'GJ', name: 'Gujarat', short: 'Gujarat', udiseCode: '24', type: 'State', status: 'national', portals: [{ label: 'GSEB', url: 'https://www.gseb.org/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'WB', name: 'West Bengal', short: 'West Bengal', udiseCode: '19', type: 'State', status: 'national', portals: [{ label: 'Banglar Shiksha', url: 'https://banglarshiksha.gov.in/' }, { label: 'WBBSE', url: 'https://wbbse.wb.gov.in/' }] },
  { code: 'HR', name: 'Haryana', short: 'Haryana', udiseCode: '06', type: 'State', status: 'national', portals: [{ label: 'HBSE', url: 'https://bseh.org.in/' }, { label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'PB', name: 'Punjab', short: 'Punjab', udiseCode: '03', type: 'State', status: 'national', portals: [{ label: 'ePunjab Schools', url: 'https://www.epunjabschool.gov.in/' }, { label: 'PSEB', url: 'https://www.pseb.ac.in/' }] },
  { code: 'TG', name: 'Telangana', short: 'Telangana', udiseCode: '36', type: 'State', status: 'national', portals: [{ label: 'Telangana School Edu', url: 'https://schooledu.telangana.gov.in/' }] },
  { code: 'AP', name: 'Andhra Pradesh', short: 'Andhra Pradesh', udiseCode: '28', type: 'State', status: 'national', portals: [{ label: 'AP CSE', url: 'https://cse.ap.gov.in/' }] },
  { code: 'KL', name: 'Kerala', short: 'Kerala', udiseCode: '32', type: 'State', status: 'national', portals: [{ label: 'Sametham Kerala', url: 'https://sametham.kite.kerala.gov.in/' }] },
  { code: 'OD', name: 'Odisha', short: 'Odisha', udiseCode: '21', type: 'State', status: 'national', portals: [{ label: 'SAMS Odisha', url: 'https://www.samsodisha.gov.in/' }] },
  { code: 'AS', name: 'Assam', short: 'Assam', udiseCode: '18', type: 'State', status: 'national', portals: [{ label: 'SSA Assam', url: 'https://ssa.assam.gov.in/' }] },
  { code: 'JH', name: 'Jharkhand', short: 'Jharkhand', udiseCode: '20', type: 'State', status: 'national', portals: [{ label: 'e-VidyaVahini', url: 'https://evidyavahini.jharkhand.gov.in/' }] },
  { code: 'CG', name: 'Chhattisgarh', short: 'Chhattisgarh', udiseCode: '22', type: 'State', status: 'national', portals: [{ label: 'CGBSE', url: 'https://cgbse.nic.in/' }] },
  { code: 'UK', name: 'Uttarakhand', short: 'Uttarakhand', udiseCode: '05', type: 'State', status: 'national', portals: [{ label: 'School Edu UK', url: 'https://schooleducation.uk.gov.in/' }] },
  { code: 'HP', name: 'Himachal Pradesh', short: 'Himachal', udiseCode: '02', type: 'State', status: 'national', portals: [{ label: 'HPBOSE', url: 'https://hpbose.org/' }] },
  { code: 'JK', name: 'Jammu & Kashmir', short: 'J&K', udiseCode: '01', type: 'UT', status: 'national', portals: [{ label: 'JKBOSE', url: 'https://jkbose.nic.in/' }] },
  { code: 'GA', name: 'Goa', short: 'Goa', udiseCode: '30', type: 'State', status: 'national', portals: [{ label: 'GBSHSE', url: 'https://www.gbshse.in/' }] },
  { code: 'TR', name: 'Tripura', short: 'Tripura', udiseCode: '16', type: 'State', status: 'national', portals: [{ label: 'TBSE', url: 'https://tbse.tripura.gov.in/' }] },
  { code: 'MN', name: 'Manipur', short: 'Manipur', udiseCode: '14', type: 'State', status: 'national', portals: [{ label: 'BOSEM', url: 'https://bsem.nic.in/' }] },
  { code: 'ML', name: 'Meghalaya', short: 'Meghalaya', udiseCode: '17', type: 'State', status: 'national', portals: [{ label: 'MBOSE', url: 'https://www.mbose.in/' }] },
  { code: 'NL', name: 'Nagaland', short: 'Nagaland', udiseCode: '13', type: 'State', status: 'national', portals: [{ label: 'NBSE', url: 'https://nbsenl.edu.in/' }] },
  { code: 'AR', name: 'Arunachal Pradesh', short: 'Arunachal', udiseCode: '12', type: 'State', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'MZ', name: 'Mizoram', short: 'Mizoram', udiseCode: '15', type: 'State', status: 'national', portals: [{ label: 'MBSE', url: 'https://www.mbse.edu.in/' }] },
  { code: 'SK', name: 'Sikkim', short: 'Sikkim', udiseCode: '11', type: 'State', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'CH', name: 'Chandigarh', short: 'Chandigarh', udiseCode: '04', type: 'UT', status: 'national', portals: [{ label: 'CHD Education', url: 'https://chdeducation.gov.in/' }] },
  { code: 'PY', name: 'Puducherry', short: 'Puducherry', udiseCode: '34', type: 'UT', status: 'national', portals: [{ label: 'PY School Edu', url: 'https://schooledn.py.gov.in/' }] },
  { code: 'LA', name: 'Ladakh', short: 'Ladakh', udiseCode: '37', type: 'UT', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'AN', name: 'Andaman & Nicobar Islands', short: 'A&N', udiseCode: '35', type: 'UT', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'DN', name: 'Dadra & Nagar Haveli and Daman & Diu', short: 'DNH & DD', udiseCode: '38', type: 'UT', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] },
  { code: 'LD', name: 'Lakshadweep', short: 'Lakshadweep', udiseCode: '31', type: 'UT', status: 'national', portals: [{ label: 'UDISE+ KYS', url: 'https://kys.udiseplus.gov.in/' }] }
];
