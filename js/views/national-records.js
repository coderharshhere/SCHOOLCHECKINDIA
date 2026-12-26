/**
 * Dated school public-records search. Never infer criminal history from an
 * affiliation record or link a case to a different campus by name alone.
 */
window.NationalRecords = (function () {
  'use strict';
  const register=window.NATIONAL_SARAS_REGISTER || {rows:[]};
  const events=window.NATIONAL_PUBLIC_RECORDS?.records || [];
  const stateNames=Object.fromEntries((window.INDIA_STATES || []).map(s=>[s.code,s.name]));
  const esc=s=>window.UI.escapeHtml(String(s??''));
  const sourceUrl=register.source;
  const types={'criminal-court':'Criminal court / FIR in court order','fir-reported':'FIR / investigation reported','civil-court':'Civil court decisions','regulatory':'CBSE dated action','register':'CBSE SARAS register'};
  const records=events.concat(register.rows.map(([aff,state,location,level,school,status])=>({
    id:'SARAS-'+aff,category:'register',state,location:location||'District not on file',schools:[school],aff,date:register.reviewDate,
    status,authority:'CBSE SARAS',reference:'CBSE affiliation '+aff,summary:'Official register lists the affiliation status as '+status+'. Level on file: '+(level||'not stated')+'. No reason, order date or police case is inferred from this register.',
    latest:'Snapshot checked '+register.reviewDate+'. Check current SARAS status. Disaffiliation is not proof of criminal conduct; closure is not necessarily a sanction.',
    sources:[{label:'Official SARAS register',url:sourceUrl},{label:'CBSE school detail',url:'https://saras.cbse.gov.in/saras/AffiliatedList/AfflicationDetails/'+encodeURIComponent(aff)}]
  })));
  const sorted=records.slice().sort((a,b)=>
    (a.category==='register')-(b.category==='register') || b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const counts=Object.fromEntries(Object.keys(types).map(k=>[k,records.filter(r=>r.category===k).length]));
  const covered=new Set(records.map(r=>r.state)).size;
  const PAGE=25;
  let filter={state:'All',type:'All',query:'',page:1};
  const stateName=code=>stateNames[code]||code;
  const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function matches(r,q) {
    if(!q)return true;
    const hay=normalize([r.schools.join(' '),r.location,stateName(r.state),r.state,r.reference,r.aff,r.status,r.authority,r.id,r.summary].join(' '));
    return normalize(q).split(/\s+/).every(word=>hay.includes(word));
  }
  function selectRecords(state,type,q){
    return sorted.filter(r=>(state==='All'||r.state===state)&&(type==='All'||r.category===type)&&matches(r,q));
  }
  function safeLink(url) {try {const u=new URL(url); return u.protocol==='https:'?u.href:'';}catch(_){return '';}}
  function renderLinks(r) {
    return (r.sources||[]).map(s=>safeLink(s.url)?'<a class="inline-flex items-center gap-1 font-bold text-navy-800 hover:underline text-xs" href="'+esc(safeLink(s.url))+'" target="_blank" rel="noopener noreferrer">'+esc(s.label)+' ↗</a>':'').join('');
  }
  function tagStyle(r){
    if(r.category==='criminal-court' && r.status.includes('quashed')) return 'bg-emerald-50 text-emerald-900 border-emerald-200';
    if(r.category==='fir-reported')return 'bg-amber-50 text-amber-900 border-amber-200';
    if(r.category==='register'||r.category==='regulatory')return 'bg-slate-100 text-slate-800 border-slate-200';
    return 'bg-blue-50 text-blue-900 border-blue-200';
  }
  function card(r) {
    return '<article class="bg-white rounded-2xl border border-slate-200 shadow-card p-4 sm:p-5 space-y-3">'+
      '<div class="flex flex-wrap gap-2 items-center"><span class="rounded-full border px-2.5 py-1 text-xs font-bold '+tagStyle(r)+'">'+esc(r.status)+'</span><span class="text-[11px] font-semibold text-slate-500">'+esc(types[r.category])+'</span><span class="ml-auto text-xs text-slate-500">'+esc(r.date)+'</span></div>'+
      '<h3 class="text-base font-bold text-navy-900">'+esc(r.schools[0])+(r.schools.length>1?' <span class="text-xs font-medium text-slate-500">+ '+(r.schools.length-1)+' schools in this report</span>':'')+'</h3>'+
      (r.schools.length>1?'<ul class="list-disc pl-5 grid sm:grid-cols-2 gap-1 text-xs text-slate-700">'+r.schools.slice(1).map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'')+
      '<p class="text-xs font-semibold text-slate-500">'+esc(stateName(r.state))+' • '+esc(r.location)+'</p>'+
      '<div class="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1"><p><strong>Authority:</strong> '+esc(r.authority)+'</p><p><strong>Reference:</strong> '+esc(r.reference)+'</p></div>'+
      '<p class="text-sm text-slate-700 leading-relaxed">'+esc(r.summary)+'</p>'+
      '<p class="text-xs leading-relaxed bg-slate-50 border-l-2 border-slate-300 pl-3 py-2"><strong>Outcome / limits:</strong> '+esc(r.latest)+'</p>'+
      '<div class="flex flex-wrap gap-3">'+renderLinks(r)+'</div>'+
      '<div class="text-[10px] text-slate-500">Record ID: '+esc(r.id)+' • '+(r.aff?'Official affiliation ID supplied':'Campus link not automated')+'</div></article>';
  }
  function render(){
    const stateOptions=(window.INDIA_STATES||[]).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>{
      const n=records.filter(r=>r.state===s.code).length;
      return '<option value="'+esc(s.code)+'" '+(filter.state===s.code?'selected':'')+'>'+esc(s.name)+' ('+n+')</option>';
    }).join('');
    const typeOptions=Object.entries(types).map(([id,label])=>'<option value="'+esc(id)+'" '+(filter.type===id?'selected':'')+'>'+esc(label)+' ('+counts[id]+')</option>').join('');
    return '<section id="national-records-panel" class="space-y-4">'+
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">'+
      [[records.length,'New source entries'],[covered,'States / UTs with entries'],[counts['criminal-court']+counts['civil-court'],'Court-linked entries'],[counts['fir-reported'],'Reported investigations']].map(([n,l])=>'<div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-card"><div class="font-display text-2xl font-extrabold text-navy-900">'+n.toLocaleString('en-IN')+'</div><p class="mt-1 text-xs font-semibold text-slate-600">'+esc(l)+'</p></div>').join('')+'</div>'+
      '<div class="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed"><strong>Coverage & fair reporting:</strong> Dated, partial public records, not a national criminal-history certificate. A reported FIR, arrest, charge-sheet or bail is not a conviction. CBSE action is administrative, not criminal. Schools without an entry have unknown case history. Records may refer to officials or third parties, and a grouped report can name multiple schools. Sensitive child-identity records are not linked to campuses. Always consult the most recent official order. <strong>All 36 state/UT filters are available; a zero count means no record in this batch, not no cases.</strong></div>'+
      '<div class="bg-white rounded-2xl border border-slate-200 shadow-card p-4 grid md:grid-cols-3 gap-3">'+
      '<label class="block text-xs font-bold text-slate-600">School, district, FIR or affiliation number<input class="mt-1 w-full rounded-xl px-3 py-2.5 border border-slate-300 text-sm font-normal" id="national-record-search" placeholder="Search public records" value="'+esc(filter.query)+'"></label>'+
      '<label class="block text-xs font-bold text-slate-600">State / UT<select id="national-record-state" class="mt-1 w-full rounded-xl px-3 py-2.5 border border-slate-300 text-sm font-normal"><option value="All">All India ('+records.length+')</option>'+stateOptions+'</select></label>'+
      '<label class="block text-xs font-bold text-slate-600">Record category<select id="national-record-type" class="mt-1 w-full rounded-xl px-3 py-2.5 border border-slate-300 text-sm font-normal"><option value="All">All categories</option>'+typeOptions+'</select></label>'+
      '<button type="button" id="national-record-clear" class="text-left text-xs font-bold text-navy-800 underline">Clear filters</button></div>'+
      '<div id="national-record-results" aria-live="polite"></div>'+
      '<div class="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 space-y-2"><h3 class="font-bold text-sm text-navy-900">Official source access & correction</h3><p>CBSE SARAS snapshot: '+register.rows.length+' Indian entries ('+register.sourceTotal+' source rows minus '+register.foreignExcluded+' overseas entries and '+register.demoExcluded+' demonstration entry). The additional '+events.length+' dated records are independent source entries, not necessarily unique schools; some overlap earlier Delhi/MP datasets.</p>'+
      '<div class="flex flex-wrap gap-4 font-bold text-navy-800"><a href="'+esc(sourceUrl)+'" target="_blank" rel="noopener noreferrer">CBSE SARAS ↗</a><a href="https://services.ecourts.gov.in/ecourtindia_v6/" target="_blank" rel="noopener noreferrer">eCourts case lookup ↗</a><a href="https://www.sci.gov.in/judgements/" target="_blank" rel="noopener noreferrer">Supreme Court judgments ↗</a><a href="#report" data-nav="report">Submit a correction / updated order</a></div><p>Read the source before admission or making an allegation. Primary documents and news reports are labelled separately; child-identifying details and unverified school matches are excluded.</p></div></section>';
  }
  function refresh(){
    const target=document.getElementById('national-record-results');if(!target)return;
    const found=selectRecords(filter.state,filter.type,filter.query), max=Math.max(1,Math.ceil(found.length/PAGE));
    filter.page=Math.min(Math.max(1,filter.page),max);const start=(filter.page-1)*PAGE,shown=found.slice(start,start+PAGE);
    target.innerHTML='<div class="flex flex-wrap justify-between items-center gap-2 mb-3"><p class="text-sm font-bold text-slate-700">'+found.length.toLocaleString('en-IN')+' source entries'+(found.length?' • showing '+(start+1)+'–'+(start+shown.length):'')+'</p><span class="text-xs text-slate-500">Not a count of unique FIRs or schools</span></div>'+
      (shown.length?'<div class="grid lg:grid-cols-2 gap-4">'+shown.map(card).join('')+'</div>':'<div class="rounded-2xl border border-slate-200 bg-white p-8 text-center"><h3 class="font-bold text-navy-900">No matching record in this batch</h3><p class="text-sm text-slate-600 mt-2">This does not establish that there are no cases. Broaden your search or check the issuing authority.</p></div>')+
      (max>1?'<div class="flex gap-3 items-center justify-center mt-4"><button type="button" id="nr-prev" '+(filter.page===1?'disabled':'')+' class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span class="text-xs font-bold text-slate-600">Page '+filter.page+' / '+max+'</span><button type="button" id="nr-next" '+(filter.page===max?'disabled':'')+' class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold disabled:opacity-40">Next</button></div>':'');
    for(const [id,step] of [['nr-prev',-1],['nr-next',1]])document.getElementById(id)?.addEventListener('click',()=>{filter.page+=step;refresh();target.scrollIntoView({block:'start',behavior:'smooth'});});
  }
  function bind(){
    if(!document.getElementById('national-records-panel'))return;
    document.getElementById('national-record-search').addEventListener('input',e=>{filter.query=e.target.value;filter.page=1;refresh();});
    document.getElementById('national-record-state').addEventListener('change',e=>{filter.state=e.target.value;filter.page=1;refresh();});
    document.getElementById('national-record-type').addEventListener('change',e=>{filter.type=e.target.value;filter.page=1;refresh();});
    document.getElementById('national-record-clear').addEventListener('click',()=>{filter={state:'All',type:'All',query:'',page:1};document.getElementById('national-record-search').value='';document.getElementById('national-record-state').value='All';document.getElementById('national-record-type').value='All';refresh();});
    refresh();
  }
  function forSchool(school){
    // Only explicit issuer affiliation number + exact state. Never guess from name.
    const aff=String(school.affiliationCode||'').trim();
    if(!/^\d{5,8}$/.test(aff)||!school.stateCode||school.board!=='CBSE')return [];
    return records.filter(r=>r.aff===aff&&r.state===school.stateCode);
  }
  function profile(school){
    const linked=forSchool(school);
    return '<section class="mb-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-card"><div class="flex flex-wrap justify-between items-center gap-2"><h2 class="font-display font-bold text-base text-navy-900">National public records</h2><a href="#records" data-nav="records" class="text-xs font-bold text-navy-800 underline">Search all India records</a></div>'+
      '<p class="mt-2 text-xs text-slate-600">'+(linked.length?linked.length+' record(s) linked by exact CBSE affiliation and state. Historical board actions do not prove a crime; check source and current status.':'No national entry has been linked by an exact verified affiliation ID. A missing match does not establish that the school has no cases. Search public records by campus name and district.')+'</p>'+
      (linked.length?'<div class="mt-3 grid gap-3">'+linked.map(card).join('')+'</div>':'')+'</section>';
  }
  return {render,bind,profile,forSchool,selectRecords,counts,records,covered};
})();
