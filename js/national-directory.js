// State-sharded nationwide UDISE+ directory. Never fetch the entire dataset on page load.
window.NationalDirectory = (() => {
  const states = window.INDIA_STATES || [];
  const byCode = new Map(states.map(s => [s.code, s]));
  const base = location.origin === 'https://coderharshhere.github.io'
    ? new URL('data/india-private/', location.href.split('#')[0])
    : new URL('https://coderharshhere.github.io/SCHOOLCHECKINDIA/data/india-private/');
  const SOURCE = 'https://github.com/DavidChristopherNelson/india-school-coordinates/releases/tag/v1.0';
  const empty = Object.freeze([]);
  const checks = Object.freeze(Object.fromEntries(['cctv','policeVerification','fireNoc','buildingSafety','femaleAttendant','poshCommittee'].map(k => [k,Object.freeze({status:'Unverified',note:'Not included in the UDISE+ directory snapshot. Verify independently.'})])));
  const unknown = Object.freeze({
    recognition:Object.freeze({status:'Listed (Expiry Unverified)',registrationNumber:'UDISE+ directory',validUntil:'',educationAct:'Verify state recognition separately',authority:'UDISE+ Know Your School',acceptingAdmissionsWithIssue:false}),
    safety:Object.freeze({pocsoStatus:'Unverified',pocsoRecords:empty,checklist:checks}),
    fees:Object.freeze({status:'Unverified',tuitionAnnual:0,developmentAnnual:0,transportAnnual:0,policyText:'Unverified',booksUniformPolicy:'Unverified',feeRegulationNote:'No fee structure verified in this snapshot.'}),
    academics:Object.freeze({studentTeacherRatio:'—',boardPassRateX:'Unverified',boardPassRateXII:'Unverified',avgScoreXII:'Unverified',totalStudents:0,totalTeachers:0})
  });
  let meta = null, rawCache = null, cacheCode = null, manifestPromise = null;
  const safeText = v => String(v ?? '');
  const title = v => safeText(v).toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
  async function fetchJSON(file, signal) {
    const response = await fetch(new URL(file, base), {signal});
    if (!response.ok) throw Error('National directory download failed (HTTP '+response.status+').');
    return response.json();
  }
  async function init() {
    if (meta) return meta;
    if (!manifestPromise) manifestPromise = fetchJSON('manifest.json').then(m => {
      if (!m.counts || states.some(s => !Object.hasOwn(m.counts,s.code))) throw Error('National data manifest is incomplete.');
      meta = m;
      return meta;
    }).catch(e => {manifestPromise=null;throw e;});
    return manifestPromise;
  }
  function getMeta(){return meta}
  function stateForCode(udise) {
    const prefix = safeText(udise).slice(0,2);
    if (['25','26','38'].includes(prefix)) return 'DN';
    return states.find(s => s.udiseCode === prefix)?.code || null;
  }
  async function loadRows(code, {signal, keep=false}={}) {
    if (!byCode.has(code)) throw Error('Unknown state or UT.');
    if (cacheCode===code && rawCache) return rawCache;
    const rows = await fetchJSON(code+'.json',signal);
    if (!Array.isArray(rows) || (meta && rows.length !== meta.counts[code])) throw Error('Incomplete state data for '+byCode.get(code).name+'.');
    if (keep && !signal?.aborted) {cacheCode=code;rawCache=rows;}
    return rows;
  }
  function hydrate(r, code) {
    const id=safeText(r[0]), name=safeText(r[1]), district=title(r[2]), block=title(r[3]), ward=title(r[4]);
    const from=safeText(r[5]), to=safeText(r[6]), min=from!==''?Number(from):NaN, max=to!==''?Number(to):NaN;
    const levels=[];
    if(Number.isFinite(min)&&Number.isFinite(max)){
      if(min<1)levels.push('Nursery/Pre-Primary');
      if(min<=5&&max>=1)levels.push('Primary');
      if(min<=8&&max>=6)levels.push('Middle');
      if(min<=10&&max>=9)levels.push('Secondary');
      if(min<=12&&max>=11)levels.push('Senior Secondary');
    }
    const band=levels.at(-1)||'Class range unlisted', state=byCode.get(code)?.name||code;
    const lat=Number.isFinite(r[10])?r[10]:null,lng=Number.isFinite(r[11])?r[11]:null;
    const pin=safeText(r[8]);
    return {
      id:'udise-'+id,schoolId:id,udiseCode:id,udiseCheck:'Listed',isRealDirectory:true,isNationalUdise:true,isSarasOnly:false,sarasListed:false,
      name,shortName:name.length>32?name.slice(0,30)+'…':name,state,stateCode:code,city:block||district,district,zone:block,block,ward,
      management:safeText(r[7]),managementCategory:safeText(r[13]),operationalStatus:safeText(r[12])||'Not available',
      area:[ward,block,district].filter(Boolean).join(', '),address:safeText(r[9])||[ward,block,district,state,pin].filter(Boolean).join(', '),pincode:pin,
      lat,lng,coordCheck:lat!==null&&lng!==null?'Historical location':'Missing',
      phone:'Not Listed',gender:'Not Listed',shift:'Not Listed',website:'Not Listed',websiteUrl:'',principal:'',established:'—',
      board:'Unverified',boardRaw:'Unverified',affiliationCode:'Unverified',cbseSchoolCode:'',sarasName:'',sarasDistrict:'',sarasLevel:'',sarasAddress:'',sarasSno:'',sarasUrl:'',cbseMatchType:'',
      firstClass:from||'—',lastClass:to||'—',levels,levelLabel:from&&to?band+' ('+from+'–'+to+')':band,
      approvedClasses:from&&to?'Classes '+from+' to '+to+' (source listing, not approval)':'Unverified',
      advertisedClasses:'Not Verified',unapprovedClassAlert:false,alertNote:'',legalStatus:'Unverified',legalCases:empty,
      recognition:unknown.recognition,safety:unknown.safety,fees:unknown.fees,academics:unknown.academics,verifiedTips:empty,
      lastVerified:'2026-09-09',verifiedBy:'UDISE+ KYS (Sep 2026 snapshot)',sourceUrl:SOURCE
    };
  }
  const MAX_GLOBAL_MATCHES=3000;
  async function query(code, text, {signal,onProgress=()=>{}}={}) {
    await init();
    const q=safeText(text).trim().toLowerCase();
    if (code!=='All') {
      const rows=await loadRows(code,{signal,keep:true});
      return {schools:rows.map(r=>hydrate(r,code)),total:rows.length,limited:false};
    }
    if (!q) return {schools:[],total:0,limited:false};
    if (q.length<3) return {schools:[],total:0,limited:false,short:true};
    const exact=/^(?:udise-)?(\d{11})$/.exec(q), inferred=exact&&stateForCode(exact[1]);
    const codes=inferred?[inferred]:states.map(s=>s.code);
    let total=0, done=0;const schools=[];
    // Scan one compact state at a time. Keep only matched records, not 606k objects.
    for(const c of codes){
      if(signal?.aborted)throw new DOMException('Aborted','AbortError');
      const rows=await loadRows(c,{signal});
      const st=byCode.get(c);
      for(const r of rows){
        const match=exact?String(r[0])===exact[1]:[...r.slice(0,10),st.name,st.code,r[12],r[13]].join(' ').toLowerCase().includes(q);
        if(match){total++;if(schools.length<MAX_GLOBAL_MATCHES)schools.push(hydrate(r,c));}
      }
      done++;onProgress(done,codes.length);
    }
    return {schools,total,limited:total>schools.length};
  }
  async function find(id) {
    const match=/^udise-(\d{11})$/.exec(id||'');
    if(!match)return null;
    const code=stateForCode(match[1]);
    if(!code)return null;
    await init();
    const rows=await loadRows(code,{keep:true});
    const r=rows.find(r=>String(r[0])===match[1]);
    return r?hydrate(r,code):null;
  }
  return {init,getMeta,stateForCode,query,find,hydrate};
})();