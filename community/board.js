'use strict';
const main=document.querySelector('#main');
const query=new URLSearchParams(location.search);
const view=query.get('view')||'';
const page=Math.max(0,parseInt(query.get('page'),10)||0);
const school=query.get('school')||'';
const id=query.get('id')||'';
const enc=encodeURIComponent;
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h=escapeHTML;
const login='<a class="button" target="_top" href="/signin-with-chatgpt?return_to='+enc('/'+location.search)+'">Sign in with ChatGPT</a>';
let session;
const writable=()=>session.signed&&!session.blocked;
const representative=s=>session.claims.some(c=>c.status==='approved'&&c.school===s);
const link=s=>'/?school='+enc(s);
const notice=()=>session.blocked?'<p class="notice">Your account has been blocked from contributing.</p>':
  '<p>Reading is public. Sign in or create a ChatGPT account to contribute. Your email is visible only to you and the Super Admin.</p>'+login;
const hidden=(key,value)=>'<input type="hidden" name="'+key+'" value="'+h(value)+'">';
const form=(action,body,target='')=>'<form data-action="'+action+'">'+(target?hidden('id',target):'')+body+'<p class="error" role="alert"></p></form>';
const banner=(title,desc)=>'<div class="intro"><p class="eyebrow">SchoolCheck India</p><h1>'+h(title)+'</h1><p>'+h(desc)+'</p></div>';
const doc=(r,kind='main',label='View document')=>'<a target="_blank" rel="noopener noreferrer" href="/api/document?kind='+kind+'&amp;id='+enc(r.id)+'">'+label+' ↗</a>';
const upload=required=>'<label>Supporting document '+(required?'':'(optional)')+'<input '+(required?'required':'')+' name="document" type="file" accept="image/jpeg,image/png,application/pdf"></label><small>JPG, PNG or plain PDF up to 3 MB. Remove names, faces, addresses, IDs and hidden metadata before uploading.</small><div id="preview"></div>';
const pledge=()=>'<label class="pledge"><input type="checkbox" name="undertaking" value="v1" required>'+h(session.pledge)+'<br><span lang="hi">मैंने सही जानकारी दी है और निजी विवरण हटाए हैं। मुझे यह दस्तावेज़ साझा करने की अनुमति है। गलत जानकारी देने पर मेरा खाता ब्लॉक किया जा सकता है।</span></label>';
const reason=(max=400,min=5)=>'<label>Reason<textarea name="reason" required minlength="'+min+'" maxlength="'+max+'"></textarea></label>';
async function get(path,options={}) {
  const response=await fetch('/api/'+path,{cache:'no-store',...options});
  const body=await response.json();
  if(!response.ok) throw Error(body.error||'Could not load this page.');
  return body;
}
function pagination(more) {
  const url=n=>{const q=new URLSearchParams(query);q.set('page',n);return '/?'+h(q.toString());};
  return '<div class="row">'+(page?'<a href="'+url(page-1)+'">← Previous</a>':'')+(more?'<a href="'+url(page+1)+'">Next →</a>':'')+'</div>';
}
function picker() {
  return '<label>Find your school<input id="find" type="search" placeholder="School name or directory ID" maxlength="90" autocomplete="off"></label>'+
    '<label>Select school<select name="school" id="school" required><option value="">Choose a school</option></select></label><small id="results"></small>';
}
async function setupPicker() {
  const input=document.querySelector('#find'),select=document.querySelector('#school');
  if(!input) return;
  let counter=0, timer;
  async function find(q,initial=false) {
    const seq=++counter;
    select.replaceChildren(new Option('Choose a school',''));
    const note=document.querySelector('#results');
    try {
      const rows=await get('find?q='+enc(q));
      if(seq!==counter)return;
      for(const [key,label] of rows) select.add(new Option(label+' · '+key,key));
      if(initial&&school) select.value=school;
      note.textContent=rows.length?'Showing up to 30 matches. Check the school ID.':'No match. Try another name.';
    }catch(err){note.textContent=err.message;}
  }
  input.oninput=()=>{counter++;select.value='';clearTimeout(timer);timer=setTimeout(()=>find(input.value),250);};
  if(input.form.id==='lookup') select.onchange=()=>{if(select.value)location.href=link(select.value);};
  await find(school,true);
}
function submitPage() {
  const intro=banner('Add a school record','Public records and their documents appear immediately for community review. Use Private concern for child safety or confidential issues.');
  if(!writable())return intro+'<div class="panel">'+notice()+'</div>';
  return intro+'<div class="panel">'+form('submit',picker()+
    '<label>Category<select name="category">'+session.categories.map(c=>'<option>'+h(c)+'</option>').join('')+'</select></label>'+
    '<label>Title<input name="title" required minlength="6" maxlength="120"></label>'+
    '<label>What does the document show?<textarea name="detail" required minlength="15" maxlength="1800" placeholder="Include the source, issue date and relevant facts."></textarea></label>'+
    upload(true)+pledge()+'<label id="public"><input type="checkbox" name="public" required value="yes">I agree to publish my text and redacted document for anyone to read and download.</label>'+
    '<p id="private" class="notice" hidden>Only you and the Super Admin can see this report. It will never enter public voting.</p>'+
    '<div class="actions"><button id="publish">Publish for review</button></div>')+'</div>';
}
function helperPage() {
  const intro=banner('School Helper','Represent a school? Request access with proof of authority. Once approved, open a record from your school and submit a public response. The Super Admin makes the final decision.');
  if(!writable())return intro+'<div class="panel">'+notice()+'</div>';
  return intro+session.claims.map(c=>'<article class="row"><a href="'+link(c.school)+'">'+h(c.schoolName)+'</a><span class="tag">'+h(c.status)+'</span></article>').join('')+
    '<div class="panel"><h2>Request representative access</h2><p>Only the Super Admin can open this proof. Provide an official authorisation letter with a school contact for independent verification. Do not upload a personal identity card.</p>'+
    form('claim',picker()+'<label>Your position and authority<textarea name="role" required minlength="5" maxlength="300"></textarea></label>'+upload(true)+pledge()+'<button>Send private proof</button>')+'</div>';
}
function participation(r) {
  if(!writable())return notice();
  let out='';
  if(['open','supported'].includes(r.stage)&&!r.mine) {
    if(representative(r.school))out='<details><summary>School Helper · Object and respond</summary><p>Your response and any attachment will be public. This freezes voting and requests a final decision.</p>'+
      form('object','<label>School response<textarea name="response" minlength="15" maxlength="1600" required></textarea></label>'+upload(false)+pledge()+
      '<label><input type="checkbox" required name="public" value="yes">Publish this response and its redacted attachment.</label><div class="actions"><button>Raise objection</button></div>',r.id)+'</details>';
    else if(!session.admin)out=form('vote','<h3>Does the document support this claim?</h3>Read it first. You can change your vote while voting is open.<div class="actions">'+
      [1,0].map(n=>'<button name="support" value="'+n+'" aria-pressed="'+(r.vote===n)+'">'+(n?'Yes, supported':'No, insufficient evidence')+'</button>').join('')+'</div>'+(r.vote===undefined?'':'<small>Your current vote is '+(r.vote?'Yes':'No')+'.</small>'),r.id);
  }
  return out+'<details><summary>Report a privacy problem or misleading information</summary>'+form('flag',reason(400,6)+'<button>Send privately to Super Admin</button>',r.id)+'</details>';
}
function card(r,admin=false) {
  const pub=!r.private&&r.stage!=='hidden';
  return '<article><div class="row"><span class="tag '+h(r.stage)+'">'+h(session.stages[r.stage])+'</span><span class="meta">'+h(r.created)+' UTC</span></div>'+
    '<p class="meta"><a href="'+link(r.school)+'">'+h(r.schoolName)+'</a> · '+h(r.category)+'</p><h2>'+h(r.title)+'</h2><p class="text">'+h(r.detail)+'</p>'+
    (r.attached?doc(r)+'<p class="meta">User upload. PDFs download to your device. Treat files as untrusted.</p>':'')+
    (pub?'<p><b>'+r.yes+' of '+r.total+' votes</b> support this record.</p>':'<p class="notice">This record is not public.</p>')+
    (r.objection?'<div class="reply"><h3>School response</h3><p class="text">'+h(r.objection)+'</p>'+(r.replyAttached?doc(r,'reply','School document'):'')+'</div>':'')+
    (r.reason?'<div class="notice"><strong>Super Admin decision</strong> · '+h(r.decided)+' UTC<p>'+h(r.reason)+'</p></div>':'')+
    (admin?moderate(r):pub?(id&&view===''?participation(r):'<a class="button secondary" href="/?id='+enc(r.id)+'">Open record &amp; review →</a>'):'')+'</article>';
}
async function records() {
  const mine=view==='mine';
  if(mine&&!session.signed)return banner('My records','Track your public contributions and private reports.')+notice();
  const data=await get('list?school='+enc(school)+'&id='+enc(id)+'&page='+page+(mine?'&mine=1':''));
  let out=banner(mine?'My records':id?'Review a record':data.label||'Community records',mine?'Track your submissions and decisions.':'At least 3 eligible accounts must vote. Two-thirds support adds a record to the school profile automatically. Votes are opinions, never proof. A school objection pauses voting for a Super Admin decision.');
  if(!mine&&!id) {
    if(!school) out+='<form class="panel" id="lookup" action="/">'+picker()+'<div class="actions"><button>View school</button><a href="/?view=submit">Add a record</a></div></form>';
    else {
      const rating=(await get('ratings')).ratings.find(r=>r.school===school);
      out+='<section class="panel"><h2>Community rating</h2><p>'+(rating?'★ '+(rating.total/rating.count).toFixed(1)+' / 5 · '+rating.count+' ratings':'No ratings yet')+'</p>'+
        (writable()?form('rate',hidden('school',school)+'<div class="actions">'+[1,2,3,4,5,...(rating?.mine?[0]:[])].map(n=>'<button name="stars" value="'+n+'" aria-pressed="'+(rating?.mine===n)+'">'+(n?n+' ★':'Remove')+'</button>').join('')+'</div>'+(rating?.mine?'Your rating is '+rating.mine+' / 5.':'Choose one rating. You can update it later.')):notice())+
        '<div class="actions"><a href="'+galleryUrl(school)+'">School photos · Upload</a><a href="/?view=submit&amp;school='+enc(school)+'">Add a record</a><a href="/?view=helper&amp;school='+enc(school)+'">School Helper</a></div></section>';
    }
  }
  return out+(data.rows.length?data.rows.map(r=>card(r)).join(''):'<div class="panel"><h2>'+(id?'Record unavailable':'No records here yet')+'</h2><p>Absence of reports does not establish safety or compliance.</p></div>')+pagination(data.more);
}
function block(uid) {
  return '<details><summary>Block this account</summary>'+form('block',reason()+'<button name="blocked" value="1">Block contributions</button>',uid)+'</details>';
}
function moderate(r) {
  return '<div class="pledge">Submitted by '+h(r.contact)+'<br><small>'+h(r.undertaking)+'</small></div>'+
    (r.flags?'<p class="notice">Reports · '+h(r.flags)+'</p>':'')+(r.stage==='hidden'?'':form('decide',
      '<label>Final decision<select name="stage">'+(r.decided?'':'<option value="accepted">Accept</option><option value="rejected">Reject</option>')+'<option value="hidden">Hide from public view</option></select></label>'+
      '<p>Reasons on public records will be published. Never include personal details.</p>'+reason(600)+'<button>Save decision</button>',r.id))+block(r.author);
}
const galleryUrl=code=>'/?view=photos&school='+enc(code);
const photoUrl=id=>'/api/campus-photo?id='+enc(id);
const photoFigure=r=>`<figure><a href="${photoUrl(r.id)}" target="_blank" rel="noopener"><img alt="${h(r.caption)}" loading="lazy" src="${photoUrl(r.id)}"></a><figcaption>${h(r.caption)}</figcaption></figure>`;
async function photosPage(){
  if(!school){
    return banner('School photos','स्कूल चुनें और परिसर की तस्वीरें देखें या अपनी फोटो भेजें।')+
      '<form class="panel" id="photo-picker" action="/">'+hidden('view','photos')+picker()+
      '<p><button>View photos &amp; upload</button></p><a href="https://coderharshhere.github.io/SCHOOLCHECKINDIA/mp.html">Browse MP private schools →</a></form>';
  }
  const data=await get('photos?school='+enc(school)+'&page='+page);
  const uploadBox=writable()?form('upload-photo',hidden('school',school)+`
    <label>School photo · स्कूल की फोटो<input required type="file" name="document" accept="image/jpeg,image/png,image/webp"></label>
    <small>JPG, PNG or WebP up to 8 MB. The browser resizes the photo before sending.</small><div id="preview"></div>
    <label>Caption · विवरण<input required name="caption" maxlength="100" minlength="2" placeholder="Main entrance / मुख्य प्रवेश द्वार"></label>
    <label class="pledge"><input type="checkbox" name="photoConsent" value="campus-v1" required>I permit public display of this campus photo. No people, personal information or private documents are visible.</label>`+
    pledge()+'<button>Submit for review · जाँच के लिए भेजें</button>'):notice();
  return banner(data.label,'School photos · '+school)+
    (query.get('sent')==='1'&&writable()?'<p class="reply" role="status">Photo submitted for review. मंज़ूरी मिलने के बाद फोटो सार्वजनिक होगी।</p>':'')+
    '<div class="actions"><a href="/?view=photos">Choose another school</a><a href="https://coderharshhere.github.io/SCHOOLCHECKINDIA/mp.html">MP private schools</a><a href="'+link(school)+'">Reviews &amp; records</a></div>'+
    '<section class="panel"><h2>Upload school photo · स्कूल की फोटो जोड़ें</h2><p>Only upload a building, playground or empty facility. No students, faces, vehicles with visible plates, IDs or documents. Photos require Super Admin approval.</p><p lang="hi">सिर्फ़ परिसर की फोटो भेजें। बच्चों, लोगों, गाड़ी के नंबर या निजी जानकारी वाली तस्वीरें न भेजें।</p>'+uploadBox+'</section>'+
    '<h2>School gallery</h2>'+(data.photos.length?'<div class="gallery">'+data.photos.map(photoFigure).join('')+'</div>':'<p>No approved photos yet.</p>')+pagination(data.more);
}
async function preparePhoto(file){
  if(!file||!file.size||file.size>8388608||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Select a JPG, PNG or WebP up to 8 MB.');
  let bitmap;
  try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});}
  catch{throw Error('Could not read the photo. Try a smaller JPG or PNG.');}
  const canvas=document.createElement('canvas');
  try{
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  }finally{bitmap.close();}
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.87));
  if(!jpeg||jpeg.size>3145728)throw Error('Try a smaller image.');
  return jpeg;
}
function adminCard(r,tab) {
  if(tab==='photos'||tab==='gallery')return '<article><h2>'+h(r.schoolName)+'</h2><p>'+h(r.school)+' · '+h(r.created)+' UTC</p>'+photoFigure(r)+
    (tab==='photos'?'<p>Check the campus, permission, caption and privacy before approving. Open the full image to inspect details.</p>':'')+
    form('review-photo','<div class="actions">'+(tab==='photos'?'<button name="decision" value="approved">Approve &amp; publish</button><button class="secondary" name="decision" value="rejected">Reject</button>':'<button class="secondary" name="decision" value="hidden">Remove from gallery</button>')+'</div>',r.id)+block(r.author)+'</article>';
  if(tab==='claims')return '<article><h2>'+h(r.schoolName)+'</h2><p>'+h(r.school)+' · '+h(r.email)+' · '+h(r.status)+'</p><p>'+h(r.role)+'</p>'+doc(r,'proof','Private authority letter')+
    form('claim-status','<p>Verify authority independently with the school first.</p><div class="actions"><button name="status" value="approved">Approve</button><button class="secondary" name="status" value="rejected">Reject</button><button class="secondary" name="status" value="revoked">Revoke</button></div>',r.id)+block(r.applicant)+'</article>';
  if(tab==='people') return '<article><b>'+h(r.email)+'</b> · '+(r.blocked?'Blocked':'Active')+(r.blocked?form('block',reason()+'<button name="blocked" value="0">Unblock</button>',r.uid):block(r.uid))+'</article>';
  if(tab==='audit')return '<article><h2>'+h(r.action)+'</h2><p>'+h(r.target)+' · '+h(r.created)+' UTC</p><p>'+h(r.note)+'</p></article>';
  return card(r,true);
}
async function adminPage() {
  const intro=banner('Super Admin','Only the authorised owner can review private documents, verify schools, block accounts and resolve objections.');
  if(!session.signed)return intro+'<div class="panel">'+login+'</div>';
  if(!session.admin)return intro+'<p class="notice">This account has no administrator access.</p>';
  const tabs={disputes:'School objections',claims:'School requests',photos:'Pending photos',gallery:'Published photos',private:'Private concerns',flags:'Reported items',records:'All records',people:'Accounts',audit:'Activity'};
  const tab=query.get('tab')||'disputes';
  const data=await get('admin?tab='+enc(tab)+'&page='+page);
  return intro+'<div class="actions"><a class="button" href="/news/write">＋ Write a post</a><a class="button secondary" href="/news/manage">Manage posts</a><a href="/directory#admin">Manage school directory →</a></div><div class="filters">'+Object.entries(tabs).map(([k,v])=>'<a class="button secondary '+(k===tab?'selected':'')+'" href="/?view=admin&amp;tab='+k+'">'+v+'</a>').join('')+'</div>'+
    (data.rows.length?data.rows.slice(0,20).map(r=>adminCard(r,tab)).join(''):'<p class="panel">No entries in this queue.</p>')+pagination(data.rows.length>20);
}
main.addEventListener('submit',async event=>{
  const f=event.target,action=f.dataset.action;
  if(!action)return;
  event.preventDefault();
  if(f.dataset.busy)return;
  if(['decide','block','claim-status','object','review-photo'].includes(action)&&!confirm('Confirm this action?'))return;
  const body=new FormData(f,event.submitter);
  const error=f.querySelector('.error');
  f.dataset.busy='1';
  f.querySelectorAll('button').forEach(b=>b.disabled=true);
  error.textContent='';
  try{
    if(action==='upload-photo'){
      error.textContent='Preparing photo…';
      body.set('document',await preparePhoto(body.get('document')),'campus.jpg');
      error.textContent='Sending for review…';
    }
    const result=await get(action,{method:'POST',headers:{'X-SchoolCheck':'1'},body});
    if(action==='upload-photo')location.assign(galleryUrl(body.get('school'))+'&sent=1');
    else if(action==='submit')location.assign(body.get('category')==='Private concern'?'/?view=mine':'/?id='+enc(result.id));
    else if(action==='flag')f.replaceChildren('Sent to the Super Admin.');
    else location.reload();
  }catch(err){
    error.textContent=err.message;
    delete f.dataset.busy;
    f.querySelectorAll('button').forEach(b=>b.disabled=false);
  }
});
async function start() {
  session=await get('session');
  document.querySelector('#account').innerHTML=session.signed?h(session.email)+' · <a target="_top" href="/signout-with-chatgpt?return_to=%2F">Sign out</a>':login;
  document.querySelectorAll('nav a').forEach(a=>{if(new URL(a.href).pathname==='/'&&(new URL(a.href).searchParams.get('view')||'')===view)a.setAttribute('aria-current','page');});
  main.innerHTML=view==='photos'?await photosPage():view==='submit'?submitPage():view==='helper'?helperPage():view==='admin'?await adminPage():await records();
  const category=main.querySelector('[name=category]');
  const file=main.querySelector('[name=document]');
  if(category)category.onchange=()=>{
    const priv=category.value==='Private concern';
    document.querySelector('#public').hidden=priv;
    document.querySelector('#private').hidden=!priv;
    const publish=document.querySelector('#public input');
    file.required=publish.required=!(publish.disabled=priv);
    publish.checked=false;
    document.querySelector('#publish').textContent=priv?'Send privately':'Publish for review';
  };
  if(file)file.onchange=()=>{
    const f=file.files[0],preview=document.querySelector('#preview');
    preview.replaceChildren();
    const max=view==='photos'?8:3;
    file.setCustomValidity(f?.size>max*1024*1024?'Maximum file size is '+max+' MB.':'');
    if(f&&['image/jpeg','image/png','image/webp'].includes(f.type)&&file.validity.valid) {
      const img=new Image();img.alt='Upload preview';img.src=URL.createObjectURL(f);img.onload=()=>URL.revokeObjectURL(img.src);preview.append(img);
    }
  };
  await setupPicker();
}
start().catch(err=>{main.textContent=err.message;});
