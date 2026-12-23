import { cleanCampusPhoto } from './photos.mjs';
import { readNews, writeNews } from './news.mjs';
// Runs only behind the Sites dispatch layer, which supplies authenticated
// identities. Never trust a client-provided email, role or account ID.
const directoryOrigin = 'https://coderharshhere.github.io';
const pledge = 'I confirm this information is accurate to the best of my knowledge. I have permission to share the document, removed personal and child-identifying details, and understand that false or misleading submissions may lead to my account being blocked.';
const categories = ['Fees','Affiliation','Facilities','Admissions','School notices','Other public record','Private concern'];
const stages = {
  open:'Allegation · unproven · open for review',
  supported:'Community supported · not officially verified',
  disputed:'School objection · allegation not proven · under review',
  confidential:'Private · awaiting review', accepted:'Accepted by Super Admin',
  rejected:'Rejected by Super Admin', hidden:'Removed from public view'
};
const publicFields = 'id,school,category,title,detail,created,stage,total,yes,objection,objected,reason,decided,file IS NOT NULL AS attached,response_file IS NOT NULL AS replyAttached';
const visible = "private=0 AND stage<>'hidden'";
const fresh = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()' };
function json(value, code=200, isPublic=false) {
  return Response.json(value, {status:code, headers:{...fresh, ...(isPublic ? {'Access-Control-Allow-Origin':directoryOrigin} : {})}});
}
function demand(pass, message='Access denied.', status=403) {
  if (!pass) throw Object.assign(new Error(message),{status});
}
function field(body, key, min, max) {
  const val=body.get(key);
  demand(typeof val==='string' && val.trim().length>=min && val.trim().length<=max,
    'Check the '+key+' field ('+min+'–'+max+' characters).',400);
  return val.trim();
}
function publicText(text) {
      demand(!/(pocso|sexual abuse|sexual assault|बाल शोषण|पॉक्सो|यौन शोषण|\b\d{10,12}\b|\S+@\S+\.\S+)/i.test(text),
        'Remove personal details. Use Private concern for child safety matters.',400);
}
async function bodyOf(req) {
  const limit=3*1024*1024+150000;
  demand((req.headers.get('content-type')||'').startsWith('multipart/form-data;') && req.body,'Form data required.',415);
  demand(Number(req.headers.get('content-length')||0)<=limit,'File too large.',413);
  const reader=req.body.getReader(), chunks=[];
  let size=0;
  while (true) {
    const {value,done}=await reader.read();
    if (done) break;
    size+=value.length;
    if(size>limit) { await reader.cancel(); demand(false,'File too large.',413); }
    chunks.push(value);
  }
  try { return await new Response(new Blob(chunks), {headers:{'Content-Type':req.headers.get('content-type')}}).formData(); }
  catch { demand(false,'Invalid form.',400); }
}
async function readFile(body, required) {
  const f=body.get('document');
  if (!f?.size) {
    demand(!required,'A supporting document is required.',400);
    return {key:null,mime:null};
  }
  demand(f.size<=3*1024*1024,'File exceeds 3 MB.',413);
  const bytes=new Uint8Array(await f.arrayBuffer());
  const starts=(...s)=>s.every((b,i)=>bytes[i]===b);
  const mime=starts(255,216,255) ? 'image/jpeg' :
    starts(137,80,78,71,13,10,26,10) ? 'image/png' :
    starts(37,80,68,70,45) ? 'application/pdf' : '';
  demand(mime && mime===f.type,'Choose a matching JPG, PNG or PDF document.',415);
  if(mime==='application/pdf') {
    const data=new TextDecoder('latin1').decode(bytes);
    demand(/%%EOF\s*$/.test(data) && !/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia|Encrypt|XFA|SubmitForm|AA)\b/i.test(data),
      'Active or encrypted PDFs are unsupported. Upload a redacted image instead.',415);
  }
  return {key:'evidence/'+crypto.randomUUID(),mime,bytes};
}
async function route(request, env, assets, names, getSnapshot) {
  const url=new URL(request.url), path=url.pathname, query=url.searchParams;
  const post=request.method==='POST';
  demand(post || request.method==='GET','Method not allowed.',405);
  const db=env.DB;
  const stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
  const one=(sql,...args)=>stmt(sql,...args).first();
  const all=async(sql,...args)=>(await stmt(sql,...args).all()).results;
  const uid=request.headers.get('oai-authenticated-user-id');
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const signed=!!(uid && email);
  const admin=!!(signed && env.PORTAL_OWNER_EMAIL && email===env.PORTAL_OWNER_EMAIL.trim().toLowerCase());
  const isAdmin=()=>demand(admin,'Super Admin access required.',signed?403:401);
  const user=()=>demand(signed,'Please sign in to continue.',401);
  const audit=(kind,target,note='')=>stmt('INSERT INTO audit(actor,action,target,note) VALUES(?,?,?,?)',uid,kind,target,note);
  const schoolName=async id=>{
    if(!id || !/^(dl|cbse|custom|mp|udise)-[a-zA-Z0-9-]+$/.test(id)) return null;
    const row=await one('SELECT payload,trashed FROM changes WHERE school=?',id);
    if(row?.trashed) return null;
    return (row?.payload && JSON.parse(row.payload).name) || names[id] || null;
  };
  const attachName=async rows=>{
    const ids=[...new Set(rows.map(r=>r.school))];
    const edited=ids.length ? await all('SELECT school,payload FROM changes WHERE payload IS NOT NULL AND school IN ('+ids.map(()=>'?').join(',')+')',...ids) : [];
    const map=new Map(edited.map(r=>[r.school,JSON.parse(r.payload).name]));
    return rows.map(r=>({...r,schoolName:map.get(r.school)||names[r.school]||r.school}));
  };
  if(!post) {
    if (Object.hasOwn(assets,path)) {
      if(path==='/directory') isAdmin();
      const contentType=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html';
      const policy="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
      const headers={...fresh,'Content-Type':contentType+'; charset=utf-8'};
      headers['Content-Security-Policy']=path==='/directory'?policy.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"):policy;
      return new Response(assets[path],{headers});
    }
    if(path==='/news'||path.startsWith('/news/')||path==='/api/news'){
      return readNews({url,all,one,env,admin,signed,isAdmin,demand,fresh,json});
    }
    if(path==='/api/health') {
      await one('SELECT count(*) FROM members');
      return json({status:'ok',schools:Object.keys(getSnapshot().profiles).length,udiseRecords:Object.keys(names).filter(k=>k.startsWith('udise-')).length,snapshot:getSnapshot().date},200,true);
    }
    if(path==='/api/schools') {
      const q=(query.get('q')||'').trim().toLowerCase();
      const state=(query.get('state')||'').trim().toUpperCase();
      const limit=Number(query.get('limit')??24),offset=Number(query.get('offset')??0);
      demand(q.length<=160 && Number.isInteger(limit) && limit>=1 && limit<=100 && Number.isSafeInteger(offset) && offset>=0,'Invalid search or pagination.',400);
      const {date,profiles}=getSnapshot();
      const matches=Object.values(profiles).filter(s=>(!state||state==='ALL'||s.stateCode===state)&&(!q||[s.id,s.schoolId,s.name,s.stateCode,s.affiliationCode,s.district,s.block,s.address,s.pincode,s.udiseCode,s.cbseSchoolCode,s.levelLabel,s.board].join(' ').toLowerCase().includes(q)));
      return json({snapshot:date,total:matches.length,offset,limit,schools:matches.slice(offset,offset+limit)},200,true);
    }
    const detail=path.match(/^\/api\/schools\/([\w-]+)(\/records)?$/);
    if(detail) {
      const {date,profiles,records,recordsDate}=getSnapshot();
      const id=detail[1];
      demand(Object.hasOwn(profiles,id),'School not found.',404);
      return json(detail[2]?{school:id,snapshot:recordsDate,records:records[id]||{feeOrders:[],cbseHistory:[],registerEntry:null}}:
        {school:profiles[id],snapshot:date},200,true);
    }
    if(path==='/api/session') {
      const member=signed ? await one('SELECT blocked FROM members WHERE uid=?',uid) : null;
      const claims=signed ? await all('SELECT id,school,status FROM claims WHERE applicant=? ORDER BY created DESC LIMIT 90',uid) : [];
      return json({signed,admin,blocked:!!member?.blocked,email:signed?email:null,claims:await attachName(claims),pledge,categories,stages});
    }
    if(path==='/api/changes') {
      const manage=query.get('manage')==='1';
      if(manage) isAdmin();
      const rows=await all('SELECT school,payload,trashed FROM changes');
      return json(rows.map(r=>({id:r.school,school:r.trashed&&!manage?null:JSON.parse(r.payload),trashed:!!r.trashed})),200,!manage);
    }
    if(path==='/api/find') {
      const q=(query.get('q')||'').trim().toLowerCase().slice(0,90);
      const changes=await all('SELECT school,payload,trashed FROM changes');
      const found=[];
      for(const r of changes) {
        if(!r.trashed && r.payload) {
          const label=JSON.parse(r.payload).name;
          if((r.school+' '+label).toLowerCase().includes(q)) found.push([r.school,label]);
        }
      }
      const changed=new Set(changes.map(r=>r.school));
      for(const id in names) {
        if(found.length>=30) break;
        if(!changed.has(id) && (id+' '+names[id]).toLowerCase().includes(q)) found.push([id,names[id]]);
      }
      return json(found.slice(0,30));
    }
    if(path==='/api/list') {
      const school=query.get('school'), id=query.get('id'), mine=query.get('mine')==='1';
      const page=Math.min(10000, Math.max(0,parseInt(query.get('page'),10)||0));
      const filters=[visible], params=[];
      if(query.get('profile')==='1') filters.push("stage IN ('supported','accepted','disputed')");
      if(mine) { user(); filters[0]='author=?'; params.push(uid); }
      if(school) { filters.push('school=?'); params.push(school); }
      if(id) { filters.push('id=?'); params.push(id); }
      const rows=await all('SELECT '+publicFields+',private FROM review WHERE '+filters.join(' AND ')+' ORDER BY created DESC,id LIMIT 21 OFFSET ?',...params,page*20);
      const label=school?await schoolName(school):'';
      if(school) demand(label,'School not found.',404);
      const data=await attachName(rows.slice(0,20));
      if(signed && id && data.length) {
        data[0].mine=(await one('SELECT author FROM records WHERE id=?',id)).author===uid;
        data[0].vote=(await one('SELECT support FROM votes WHERE voter=? AND record=?',uid,id))?.support;
      }
      return json({rows:data,more:rows.length>20,label},200,!signed && !mine);
    }
    if(path==='/api/photos') {
      const school=query.get('school');
      const label=await schoolName(school);
      demand(label,'School not found.',404);
      const page=Math.min(10000,Math.max(0,parseInt(query.get('page'),10)||0));
      const rows=await all("SELECT id,caption,created FROM campus_photos WHERE school=? AND status='approved' ORDER BY created DESC,id LIMIT 13 OFFSET ?",school,page*12);
      return json({label,photos:rows.slice(0,12),more:rows.length>12},200,true);
    }
    if(path==='/api/campus-photo') {
      const row=await one('SELECT school,object_key,status FROM campus_photos WHERE id=?',query.get('id')||'');
      demand(row&&(admin||(row.status==='approved'&&await schoolName(row.school))),'Photo unavailable.',404);
      const obj=await env.BUCKET.get(row.object_key);
      demand(obj,'Photo unavailable.',404);
      return new Response(obj.body,{headers:{...fresh,'Content-Type':'image/jpeg','Content-Security-Policy':"default-src 'none'; sandbox"}});
    }
    if(path==='/api/admin') {
      isAdmin();
      const page=Math.max(0,parseInt(query.get('page'),10)||0);
      const tab=query.get('tab')||'disputes';
      const queues={
        disputes:"stage='disputed'", private:'private=1', records:'1',
        flags:'EXISTS(SELECT 1 FROM flags WHERE record=review.id)'
      };
      if(tab==='photos'||tab==='gallery'){
        const status=tab==='photos'?'pending':'approved';
        return json({rows:await attachName(await all(
          'SELECT id,school,author,caption,created,status FROM campus_photos WHERE status=? ORDER BY created DESC,id LIMIT 21 OFFSET ?',status,page*20))});
      }
      if(tab==='people') return json({rows:await all('SELECT uid,email,blocked,joined FROM members ORDER BY blocked DESC,joined DESC,uid LIMIT 21 OFFSET ?',page*20)});
      if(tab==='audit') return json({rows:await all('SELECT action,target,note,created FROM audit ORDER BY id DESC LIMIT 21 OFFSET ?',page*20)});
      if(tab==='claims') return json({rows:await attachName(await all("SELECT c.id,c.school,c.role,c.created,c.status,c.applicant,m.email FROM claims c JOIN members m ON m.uid=c.applicant ORDER BY (c.status='pending') DESC,c.created DESC,c.id LIMIT 21 OFFSET ?",page*20))});
      demand(Object.hasOwn(queues,tab),'Unknown queue.',400);
      const rows=await all('SELECT '+publicFields+',author,private,undertaking,(SELECT email FROM members WHERE uid=author) AS contact,(SELECT group_concat(note) FROM flags WHERE record=review.id) AS flags FROM review WHERE '+queues[tab]+' ORDER BY created DESC,id LIMIT 21 OFFSET ?',page*20);
      return json({rows:await attachName(rows)});
    }
    if(path==='/api/document') {
      const id=query.get('id'), kind=query.get('kind');
      let key,mime;
      if(kind==='proof') {
        isAdmin();
        const c=await one('SELECT proof,mime FROM claims WHERE id=?',id);
        key=c?.proof; mime=c?.mime;
      } else {
        const r=await one('SELECT * FROM records WHERE id=?',id);
        demand(r && (admin || (r.private===0 && r.decision!=='hidden') || (signed && uid===r.author)),'Document unavailable.',404);
        key=kind==='reply'?r.response_file:r.file;
        mime=kind==='reply'?r.response_mime:r.mime;
      }
      demand(key,'No attachment.',404);
      const file=await env.BUCKET.get(key);
      demand(file,'Missing document.',404);
      const ext={'image/png':'png','image/jpeg':'jpg','application/pdf':'pdf'}[mime];
      return new Response(file.body,{headers:{...fresh,'Content-Type':mime,'Content-Disposition':
        (ext==='pdf'?'attachment':'inline')+'; filename="school-record.'+ext+'"','Content-Security-Policy':"default-src 'none'; sandbox"}});
    }
    if(path==='/api/ratings') {
      const rows=await all('SELECT school,count(*) AS count,sum(stars) AS total,max(CASE WHEN voter=? THEN stars END) AS mine FROM ratings JOIN members ON voter=uid WHERE blocked=0 GROUP BY school',signed?uid:'');
      return json({ratings:rows},200,!signed);
    }
    demand(false,'Page not found.',404);
  }

  user();
  demand(request.headers.get('origin')===url.origin && request.headers.get('x-schoolcheck')==='1','Invalid request origin.');
  if(path==='/api/news') isAdmin();
  const actor=await one('SELECT blocked FROM members WHERE uid=?',uid);
  demand(!actor?.blocked,'This account is blocked.');
  if(!actor) await stmt('INSERT OR IGNORE INTO members(uid,email) VALUES(?,?)',uid,email).run();
  if(!admin) {
    const limit=await one("SELECT count(*) AS n FROM audit WHERE actor=? AND created>=datetime('now','-1 minute')",uid);
    demand(limit.n<20,'Too many actions. Try again in a minute.',429);
  }
  const form=await bodyOf(request);
  const action=path.replace('/api/','');
  demand(path==='/api/'+action,'Unknown action.',404);
  const id=form.get('id'), school=form.get('school');
  const consent=()=>demand(form.get('undertaking')==='v1','Read and accept the undertaking before submitting.',400);
  const write=async(statement,kind,target,explanation='',attachment=null)=>{
    if(attachment?.key) await env.BUCKET.put(attachment.key,attachment.bytes);
    let result;
    try { result=await db.batch([statement,audit(kind,target,explanation)]); }
    catch(error) {
      if(attachment?.key) await env.BUCKET.delete(attachment.key);
      throw error;
    }
    if(result[0].meta.changes===0) {
      if(attachment?.key) await env.BUCKET.delete(attachment.key);
      demand(false,'Record changed or action unavailable. Refresh to see its current status.',409);
    }
    return json({ok:true,id:target});
  };
  if(action==='upload-photo'){
    const name=await schoolName(school);
    demand(name,'Choose a listed school.',400);
    consent();
    demand(form.get('photoConsent')==='campus-v1','Confirm permission and campus photo guidelines.',400);
    const caption=field(form,'caption',2,100);
    publicText(caption);
    const photo=cleanCampusPhoto(await readFile(form,true),demand);
    const recent=await one("SELECT count(*) AS n FROM campus_photos WHERE author=? AND created>=datetime('now','-1 day')",uid);
    demand(recent.n<6,'Six photos per day. Please try again later.',429);
    const key=crypto.randomUUID();
    const agreement=pledge+' I permit public display of this campus photo. No people, personal information or private documents are visible.';
    return write(stmt(`INSERT INTO campus_photos(id,school,author,object_key,caption,undertaking)
      SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM campus_photos WHERE author=? AND created>=datetime('now','-1 day'))<6`,
      key,school,uid,photo.key,caption,agreement,uid),action,key,'campus-v1',photo);
  }
  if(['submit','claim','object'].includes(action)) {
    consent();
    const limited=await one("SELECT count(*) AS n FROM audit WHERE actor=? AND action IN ('submit','claim','object') AND created>=datetime('now','-1 day')",uid);
    demand(admin || limited.n<10,'Daily upload limit reached.',429);
    const key=crypto.randomUUID();
    if(action==='object') {
      const r=await one("SELECT school,author FROM records WHERE id=? AND private=0 AND decision IS NULL AND objection IS NULL",id);
      demand(r && uid!==r.author && await one("SELECT id FROM claims WHERE school=? AND applicant=? AND status='approved'",r.school,uid),'Only an approved representative of this school can object.');
      const note=field(form,'response',15,1600);
      demand(form.get('public')==='yes','Confirm public disclosure.',400);
      publicText(note);
      const file=await readFile(form,false);
      return write(stmt(`UPDATE records SET objection=?,representative=?,objected=CURRENT_TIMESTAMP,response_file=?,response_mime=?
        WHERE id=? AND decision IS NULL AND objection IS NULL AND private=0 AND EXISTS
        (SELECT 1 FROM claims WHERE applicant=? AND school=records.school AND status='approved')`,note,uid,file.key,file.mime,id,uid),action,id,'undertaking v1',file);
    }
    demand(await schoolName(school),'Choose a school from the directory.',400);
    if(action==='claim') {
      const role=field(form,'role',5,300);
      const file=await readFile(form,true);
      return write(stmt(`INSERT INTO claims(id,school,applicant,role,proof,mime,undertaking) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(school,applicant) DO NOTHING`,key,school,uid,role,file.key,file.mime,pledge),action,key,'undertaking v1',file);
    }
    const cat=field(form,'category',2,40);
    demand(categories.includes(cat),'Choose a valid category.',400);
    const confidential=cat==='Private concern';
    const title=field(form,'title',6,120), detail=field(form,'detail',15,1800);
    if(!confidential) {
      demand(form.get('public')==='yes','Confirm public disclosure before posting.',400);
      publicText(title+' '+detail);
    }
    const file=await readFile(form,!confidential);
    return write(stmt('INSERT INTO records(id,school,author,category,title,detail,file,mime,private,undertaking) VALUES(?,?,?,?,?,?,?,?,?,?)',
      key,school,uid,cat,title,detail,file.key,file.mime,confidential?1:0,pledge),action,key,'undertaking v1',file);
  }
  if(action==='vote') {
    const value=form.get('support');
    demand(value==='0'||value==='1','Vote yes or no.',400);
    demand(!admin,'Super Admin resolves disputes separately.');
    return write(stmt(`INSERT INTO votes(record,voter,support)
      SELECT id,?,? FROM records r WHERE r.id=? AND r.private=0 AND r.author<>?
        AND r.decision IS NULL AND r.objection IS NULL
        AND NOT EXISTS(SELECT 1 FROM claims c WHERE c.school=r.school AND c.applicant=? AND c.status='approved')
        AND NOT EXISTS(SELECT 1 FROM members WHERE uid=? AND blocked=1)
      ON CONFLICT(record,voter) DO UPDATE SET support=excluded.support,updated=CURRENT_TIMESTAMP`,
      uid,Number(value),id,uid,uid,uid),action,id);
  }
  if(action==='rate') {
    demand(await schoolName(school),'Unknown school.',400);
    const stars=form.get('stars');
    demand(/^[0-5]$/.test(stars||''),'Invalid rating.',400);
    return write(stars==='0'?stmt('DELETE FROM ratings WHERE school=? AND voter=?',school,uid):
      stmt('INSERT INTO ratings(school,voter,stars) VALUES(?,?,?) ON CONFLICT(school,voter) DO UPDATE SET stars=excluded.stars',school,uid,Number(stars)),action,school);
  }
  if(action==='flag') {
    const reason=field(form,'reason',6,400);
    return write(stmt("INSERT INTO flags(record,reporter,note) SELECT id,?,? FROM review WHERE id=? AND "+visible+" ON CONFLICT(record,reporter) DO UPDATE SET note=excluded.note",uid,reason,id),action,id);
  }
  isAdmin();
  if(action==='review-photo'){
    const decision=form.get('decision');
    demand(['approved','rejected','hidden'].includes(decision),'Invalid decision.',400);
    const before=decision==='hidden'?'approved':'pending';
    const photo=await one('SELECT school,object_key FROM campus_photos WHERE id=? AND status=?',id,before);
    demand(photo,'This photo has already changed.',409);
    if(decision==='approved') demand(await schoolName(photo.school),'School no longer listed.',409);
    const result=await write(stmt('UPDATE campus_photos SET status=?,reviewed=CURRENT_TIMESTAMP WHERE id=? AND status=?',
      decision,id,before),action,id,decision);
    if(decision!=='approved'){
      try{await env.BUCKET.delete(photo.object_key);}catch{console.warn('Failed to remove retired photo');}
    }
    return result;
  }
  if(action==='news') return writeNews({form,one,stmt,schoolName,demand,json,write,readFile,env});
  if(action==='claim-status') {
    const status=field(form,'status',1,16);
    demand(['approved','rejected','revoked'].includes(status),'Invalid decision.',400);
    return write(stmt('UPDATE claims SET status=? WHERE id=? AND applicant<>?',status,id,uid),action,id,status);
  }
  if(action==='block') {
    const blocked=field(form,'blocked',1,1);
    const reason=field(form,'reason',5,400);
    demand((blocked==='0'||blocked==='1') && id!==uid,'Invalid account.',400);
    return write(stmt('UPDATE members SET blocked=? WHERE uid=? AND lower(email)<>?',Number(blocked),id,email),action,id,blocked+' '+reason);
  }
  if(action==='decide') {
    const stage=field(form,'stage',1,20);
    const reason=field(form,'reason',5,600);
    demand(['accepted','rejected','hidden'].includes(stage),'Unknown decision.',400);
    if(stage!=='hidden')publicText(reason);
    return write(stmt("UPDATE records SET decision=?,reason=?,decided=CURRENT_TIMESTAMP WHERE id=? AND (decision IS NULL OR ?='hidden')",stage,reason,id,stage),action,id,reason);
  }
  if(action==='edit') {
    const operation=field(form,'operation',1,15);
    demand(/^(?:dl|cbse|custom|mp|udise)-[0-9]+$/.test(school),'Invalid school ID.',400);
    if (operation==='revert') return write(stmt('DELETE FROM changes WHERE school=?',school),action,school,operation);
    if (operation==='trash'||operation==='restore') {
      return write(stmt('INSERT INTO changes(school,trashed) VALUES(?,?) ON CONFLICT(school) DO UPDATE SET trashed=excluded.trashed',school,operation==='trash'?1:0),action,school,operation);
    }
    const raw=field(form,'payload',1,90000);
    let obj; try { obj=JSON.parse(raw); } catch { demand(false,'Invalid school data.',400); }
    demand(operation==='save' && obj?.id===school && typeof obj.name==='string' && obj.name.trim() && obj.recognition && obj.safety &&
      [obj.sarasUrl,obj.websiteUrl].every(link=>!link || /^https?:\/\//i.test(link)), 'Invalid school details.',400);
    return write(stmt('INSERT INTO changes(school,payload) VALUES(?,?) ON CONFLICT(school) DO UPDATE SET payload=excluded.payload,trashed=0',school,raw),action,school,operation);
  }
  demand(false,'Unknown action.',404);
}
export function makeService(assets,names,source) {
  let snapshot;
  const getSnapshot=()=>{
    if(snapshot) return snapshot;
    const parsed=JSON.parse(source);
    const mpAsset=assets['/js/mp-udise-data.js'];
    const marker='window.MP_UDISE_ROWS = ';
    if(typeof mpAsset==='string') {
      const start=mpAsset.indexOf(marker);
      if(start>=0) {
        const end=mpAsset.indexOf(';\n',start);
        const raw=mpAsset.slice(start+marker.length,end>=0?end:undefined).replace(/;\s*$/,'');
        const mgtMap={5:'MP Private Unaided',97:'MP Private Unaided Madrasa',4:'MP Govt Aided (State Label)*'};
        for(const r of JSON.parse(raw)) {
          const code=String(r[0]||''),id='udise-'+code,rawDist=String(r[2]||''),block=String(r[3]||''),ward=String(r[4]||'');
          const firstClass=Number(r[5])||1,lastClass=Number(r[6])||12,mgtId=Number(r[7])||5,pincode=String(r[8]||'');
          const dist=rawDist==='HOSHANGABAD'?'Narmadapuram / Hoshangabad':rawDist.toLowerCase().replace(/\b\w/g,ch=>ch.toUpperCase());
          const band=lastClass<=5?'Primary':lastClass<=8?'Upper Primary':lastClass<=10?'High School':'Higher Secondary';
          parsed.profiles[id]={
            id,schoolId:code,name:r[1]||'Unnamed MP School',stateCode:'MP',board:'Unverified',affiliationCode:'Unverified',
            district:dist,block,address:[ward,block,dist,'Madhya Pradesh'].filter(Boolean).join(', ')+(pincode?' - '+pincode:''),
            pincode,udiseCode:code,levelLabel:`${band} (${firstClass}–${lastClass})`,management:mgtMap[mgtId]||'MP Private Unaided',
            cbseSchoolCode:'',sarasUrl:'',feesStatus:'Unverified',
            recognition:{status:'Listed (Expiry Unverified)',registrationNumber:'UDISE+: '+code,validUntil:'',
              educationAct:'MP RTE / State Education Portal (Verify Recognition Separately)',
              authority:mgtId===4?'UDISE+ MP (State Label: Govt Aided; General Label: Other State Govt. Managed)':'UDISE+ Know Your School — Madhya Pradesh (State Code 23)',
              acceptingAdmissionsWithIssue:false}
          };
        }
      }
    }
    return snapshot=parsed;
  };
  return {async fetch(request,env) {
    try { return await route(request,env,assets,names,getSnapshot); }
    catch(error) {
      if(!error.status) console.error('SchoolCheck request failed',error.name);
      return json({error:error.status?error.message:'Service temporarily unavailable. Please try again.'},error.status||500);
    }
  }};
}
