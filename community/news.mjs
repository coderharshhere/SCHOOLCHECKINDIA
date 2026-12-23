// Public pages are rendered on the server. Never pass draft data into public HTML or feeds.
const home='https://coderharshhere.github.io/SCHOOLCHECKINDIA/';
const topics=['Admissions','Exams','Fees','School notices','Policy','Student life','Other'];
const types=['News','Article'];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validId=id=>typeof id==='string' && /^[a-f0-9-]{36}$/.test(id);
const date=value=>new Date(value.replace(' ','T')+'Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const options=(list,current)=>list.map(item=>`<option ${current===item?'selected':''}>${esc(item)}</option>`).join('');
const summary=post=>post.summary || post.body.replace(/^## /gm,'').replace(/\s+/g,' ').slice(0,215)+(post.body.length>215?'…':'');
const state=r=>!r.live_revision?'Draft':r.live_revision===r.revision?'Published':'Published · unpublished changes';

function reading(post,cover,byline) {
  const body=post.body.split(/\n/).map(s=>s.trim()).filter(Boolean).map(s=>
    s.startsWith('## ')?`<h2>${esc(s.slice(3))}</h2>`:`<p>${esc(s)}</p>`).join('');
  return `<article class="story">
    <div class="kicker">${esc(post.kind)} &nbsp; / &nbsp; ${esc(post.topic)}</div>
    <h1 dir="auto">${esc(post.title)}</h1>
    ${post.summary?`<p class="standfirst">${esc(post.summary)}</p>`:''}
    <div class="meta">${esc(post.author||'SchoolCheck India')} · ${byline}</div>
    ${cover?`<img class="cover" src="${esc(cover)}" alt="${esc(post.alt)}">`:''}
    <div class="prose" dir="auto">${body}</div>
    ${post.source?`<p><a href="${esc(post.source)}" rel="noopener noreferrer" target="_blank">View original source ↗</a></p>`:''}
    ${post.school?`<p><a href="${home}${post.school.startsWith('udise-')?'mp.html?id='+encodeURIComponent(post.school.slice(6)):'#school/'+encodeURIComponent(post.school)}">${esc(post.schoolName)} · View school →</a></p>`:''}
  </article>`;
}
function editor(row) {
  const p=row?JSON.parse(row.draft):{};
  return `<div class="row heading"><h1>${row?'Edit post':'Write a post'}</h1><a href="/news/manage">Manage posts →</a></div>
    <p class="meta" lang="hi">खबर या लेख हिंदी या अंग्रेज़ी में लिखें। निजी जानकारी और बच्चों की पहचान साझा न करें।</p>
    <form id="editor" method="post" action="/api/news" enctype="multipart/form-data">
    <input type="hidden" name="id" value="${row?.id||''}">
    <input type="hidden" name="revision" value="${row?.revision||0}">
    <div class="compose"><section class="panel">
      <div class="row"><span class="tag" id="status">${row?state(row):'New draft'}</span>
      <span id="words" class="meta"></span></div>
      <label>Headline · शीर्षक<input class="headline" name="title" maxlength="180" required value="${esc(p.title)}" placeholder="खबर का शीर्षक लिखें"></label>
      <label>Short summary · सारांश <small>(optional)</small><textarea name="summary" maxlength="360" placeholder="मुख्य बात एक या दो वाक्यों में">${esc(p.summary)}</textarea></label>
      <label>Full story · पूरा लेख<textarea id="story" name="body" maxlength="30000" placeholder="यहाँ पूरी खबर या लेख लिखें…">${esc(p.body)}</textarea></label>
      <small>Start a line with <b>## </b> for a subheading. Press Enter for a new paragraph.</small>
    </section>
    <aside class="panel">
      <h2>Post details</h2>
      <label>Type · प्रकार<select name="kind">${options(types,p.kind)}</select></label>
      <label>Topic · विषय<select name="topic">${options(topics,p.topic||'Other')}</select></label>
      <label>Public author name<input name="author" maxlength="75" placeholder="SchoolCheck India" value="${esc(p.author)}"></label>
      <label>Source link <small>(optional)</small><input type="url" name="source" maxlength="1200" placeholder="https://" value="${esc(p.source)}"></label>
      <label>Link to a school <small>(optional)</small><input type="search" id="lookup" autocomplete="off" placeholder="Find by name or ID"></label>
      <select name="school" aria-label="Select school"><option value="">No linked school</option>
        ${p.school?`<option selected value="${esc(p.school)}">${esc(p.schoolName)} · ${esc(p.school)}</option>`:''}</select>
      <small id="search-feedback"></small>
      <label>Cover image <small>(optional)</small><input type="file" name="document" accept="image/jpeg,image/png"></label>
      <small>JPG or PNG up to 3 MB. Only use images you may publish. Remove private details and metadata first.</small>
      <img id="photo" class="cover" alt="Cover preview" ${p.cover?`src="/news/media/${row.id}?draft=1"`:'hidden'}>
      ${p.cover?'<label><input type="checkbox" name="remove" value="yes">Remove current image</label>':''}
      <label>Image description<input name="alt" maxlength="180" value="${esc(p.alt)}"></label>
    </aside></div>
    <div class="controls panel"><div class="actions">
      <button name="action" value="draft" class="secondary">Save draft</button>
      <button name="action" value="preview" class="secondary">Preview</button>
      <button name="action" value="publish">${row?.live_revision?'Publish changes':'Publish'}</button>
      ${row?.live_revision?`<a target="_blank" rel="noopener" href="/news/${row.id}">View live ↗</a>
      <button name="action" value="unpublish" class="secondary remove" formnovalidate>Unpublish</button>`:''}
    </div>
    <div role="status" id="save-result"></div>
    <small lang="hi">Save draft से बदलाव निजी रहेंगे। Publish से सभी पढ़ सकेंगे।</small></div></form>
    <dialog id="preview"><div class="row"><b>Preview · सिर्फ़ आपको दिखेगा</b><button type="button" class="secondary" id="return">Back to editor</button></div><div id="sample"></div></dialog>`;
}
export async function readNews({url,all,one,env,admin,signed,isAdmin,demand,fresh,json}) {
  const path=url.pathname, q=url.searchParams, manage=path==='/news/manage', write=path==='/news/write';
  const page=(title,body,meta={},code=200)=>new Response(`<!doctype html>
  <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(title)} · SchoolCheck India</title>
    <meta name="description" content="${esc(meta.description||'School news, admission updates and articles for families.')}">
    ${write||manage||code!==200?'<meta name="robots" content="noindex,nofollow">':''}
    <meta property="og:title" content="${esc(title)}">
    ${meta.description?`<meta property="og:type" content="article"><meta property="og:description" content="${esc(meta.description)}"><link rel="canonical" href="${esc(url.origin+path)}">`:''}
    ${meta.photo?`<meta property="og:image" content="${esc(url.origin+meta.photo)}">`:''}
    <link rel="stylesheet" href="/board.css"><link rel="stylesheet" href="/news.css"><script defer src="/news.js"></script>
  </head><body><header><div class="wrap bar">
    <a class="brand" href="${home}"><span class="mark" aria-hidden="true">✓</span>SchoolCheck <em>India</em></a>
    <a href="${admin?'/news/write':'/?view=admin'}">${admin?'＋ Write a post':'Super Admin'}</a></div>
    <nav class="wrap"><a href="${home}">School directory</a><a aria-current="page" href="/news">Latest News</a><a href="/">Community</a>
    ${admin?'<a href="/news/manage">Manage posts</a><a href="/?view=admin">Admin panel</a><a target="_top" href="/signout-with-chatgpt?return_to=%2Fnews">Sign out</a>':''}</nav></header>
    <main class="wrap">${body}</main><footer class="wrap">SchoolCheck India · Independent school directory
    <p>Confirm dates and requirements with the school or issuing authority.</p></footer></body></html>`,
    {status:code,headers:{...fresh,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
  const missing=()=>page('Post unavailable','<h1>This post is unavailable.</h1><a href="/news">See latest news →</a>',{},404);
  if((manage||write)&&!admin) {
    const back=encodeURIComponent(path+url.search);
    return page('News editor',`<section class="intro"><p class="eyebrow">Super Admin</p><h1>News &amp; articles</h1>
      <p lang="hi">खबर लिखने और प्रकाशित करने के लिए वेबसाइट के मालिक वाले खाते से साइन इन करें।</p></section>
      ${signed?'<p class="notice">Only the site owner can edit posts.</p>':`<a class="button" target="_top" href="/signin-with-chatgpt?return_to=${back}">Sign in with ChatGPT</a>`}`,{},signed?403:200);
  }
  if(write) {
    const id=q.get('id');
    const row=id&&validId(id)?await one('SELECT id,draft,revision,live_revision FROM school_posts WHERE id=?',id):null;
    if(id&&!row)return missing();
    return page('News editor',editor(row));
  }
  const media=path.startsWith('/news/media/');
  if(path.startsWith('/news/')&&!manage&&path!=='/news/') {
    const id=path.split('/').at(-1);
    if(!validId(id)||path!==(media?'/news/media/':'/news/')+id)return missing();
    const draft=media&&q.get('draft')==='1';
    if(draft)isAdmin();
    const row=await one('SELECT '+(draft?'draft':'live')+' AS data,published,revised FROM school_posts WHERE id=?',id);
    if(!row?.data)return missing();
    const post=JSON.parse(row.data);
    if(media) {
      demand(post.cover,'Image unavailable.',404);
      const obj=await env.BUCKET.get(post.cover.key);
      demand(obj,'Image unavailable.',404);
      return new Response(obj.body,{headers:{...fresh,'Content-Type':post.cover.mime,'Content-Security-Policy':"default-src 'none'; sandbox"}});
    }
    const photo=post.cover?'/news/media/'+id:'';
    const byline=date(row.published)+(row.revised!==row.published?' · Updated '+date(row.revised):'');
    return page(post.title,`<div class="row heading"><a href="/news">← Latest News</a>
      <div class="actions">${admin?`<a href="/news/write?id=${id}">Edit</a>`:''}<button class="secondary" id="copy">Copy link</button></div></div>`+
      reading(post,photo,byline),{photo,description:summary(post)});
  }

  const kind=types.includes(q.get('kind'))?q.get('kind'):'';
  const term=(q.get('q')||'').trim().slice(0,100);
  const school=(q.get('school')||'').slice(0,80);
  const offset=Math.min(100000,Math.max(0,parseInt(q.get('page'),10)||0));
  const api=path==='/api/news',limit=api?Math.min(20,Math.max(1,parseInt(q.get('limit'),10)||10)):10;
  const column=manage?'draft':'live';
  const filters=[column+' IS NOT NULL'],binds=[];
  if(kind){filters.push(`json_extract(${column},'$.kind')=?`);binds.push(kind);}
  if(school){filters.push(`json_extract(${column},'$.school')=?`);binds.push(school);}
  if(term){
    filters.push(`instr(lower(json_extract(${column},'$.title') || ' ' || json_extract(${column},'$.body')),lower(?))>0`);
    binds.push(term);
  }
  const rows=await all(`SELECT id,${column} AS data,published,updated,revision,live_revision FROM school_posts WHERE ${filters.join(' AND ')}
    ORDER BY ${manage?'updated':'published'} DESC,rowid DESC LIMIT ? OFFSET ?`,...binds,limit+1,offset*limit);
  const more=rows.length>limit;
  const posts=rows.slice(0,limit).map(r=>{
    const p=JSON.parse(r.data);
    return {id:r.id,title:p.title,kind:p.kind,topic:p.topic,summary:summary(p),date:date(manage?r.updated:r.published),
      cover:!!p.cover,alt:p.alt,...(manage?{status:state(r)}:{})};
  });
  if(api)return json({posts,more},200,true);
  const route=manage?'/news/manage':'/news';
  function href(k,n=0) {
    const params=new URLSearchParams();
    if(k)params.set('kind',k);
    if(term)params.set('q',term);
    if(school)params.set('school',school);
    if(n)params.set('page',n);
    return route+(params.size?'?'+esc(params.toString()):'');
  }
  const heading=manage?'Manage posts':'Latest News';
  const list=posts.map(p=>`<a class="news-item" href="${manage?'/news/write?id=':'/news/'}${p.id}">
    <div class="copy"><div class="kicker">${esc(p.kind)} &nbsp; / &nbsp; ${esc(p.topic)} <span> · ${p.date}</span></div>
    <h2 dir="auto">${esc(p.title)}</h2><p dir="auto">${esc(p.summary)}</p>
    ${manage?`<span class="tag">${p.status} · Edit →</span>`:'<b>Read more →</b>'}</div>
    ${p.cover?`<img loading="lazy" src="/news/media/${p.id}${manage?'?draft=1':''}" alt="${esc(p.alt)}">`:''}</a>`).join('');
  const empty=term||kind||offset||school?'No matches for this search.':manage?'Write your first story.':'No news or articles have been published yet.';
  return page(heading,`<div class="mast"><div class="kicker">${manage?'Super Admin':'SchoolCheck India'}</div>
    <div class="row"><h1>${heading}</h1>${manage?'<a class="button" href="/news/write">＋ Write a post</a>':'<span lang="hi">स्कूल की खबरें और लेख</span>'}</div></div>
    <div class="row tools"><div class="filters">${['',...types].map(k=>`<a href="${href(k)}" class="button secondary ${k===kind?'selected':''}">${k||'All'}${k==='Article'?'s':''}</a>`).join('')}</div>
    <form action="${route}" class="search">${school?`<input type="hidden" name="school" value="${esc(school)}">`:''}<input type="hidden" name="kind" value="${kind}"><input type="search" aria-label="Search posts" name="q" placeholder="Search news and articles" value="${esc(term)}" maxlength="100"><button>Search</button></form></div>
    ${list||`<section class="panel empty"><h2>${empty}</h2><a href="${manage?'/news/write':term||kind||school||offset?'/news':home}">${manage?'Write a post':term||kind||school||offset?'All stories':'Explore the school directory'} →</a></section>`}
    <div class="row actions">${offset?`<a href="${href(kind,offset-1)}">← Previous</a>`:''}${more?`<a href="${href(kind,offset+1)}">Next →</a>`:''}</div>`);
}


export async function writeNews({form,one,stmt,schoolName,demand,json,write,readFile,env}) {
  const action=form.get('action'),key=form.get('id')||'',rev=Number(form.get('revision')||0);
  demand(['draft','publish','preview','unpublish'].includes(action),'Choose a valid action.',400);
  demand(!key||validId(key),'Invalid post ID.',400);
  const row=key?await one('SELECT * FROM school_posts WHERE id=?',key):null;
  demand(!key||row,'Post not found.',404);
  demand((row?.revision||0)===rev,'Another tab has changed this post. Copy your text before reloading.',409);
  const id=key||crypto.randomUUID();
  const current=row?JSON.parse(row.draft):{},published=row?.live?JSON.parse(row.live):{};
  const get=(name,limit)=>{
    const value=form.get(name)??'';
    demand(typeof value==='string'&&value.trim().length<=limit,'Check '+name+' (maximum '+limit+' characters).',400);
    return value.trim();
  };
  const post={kind:get('kind',15),topic:get('topic',35),title:get('title',180),body:get('body',30000).replace(/\r\n?/g,'\n'),
    summary:get('summary',360),author:get('author',75),source:get('source',1200),school:get('school',80),alt:get('alt',180)};
  if(action==='unpublish'){
    demand(row?.live,'This post is already private.',409);
  }else{
    demand(types.includes(post.kind)&&topics.includes(post.topic),'Choose News or Article and a topic.',400);
    demand(post.title,'Enter a headline.',400);
    demand(action==='draft'||post.body,'Enter your full story before preview or publication.',400);
    if(post.school) {
      post.schoolName=await schoolName(post.school);
      demand(post.schoolName,'Select a school from the directory.',400);
    }
    if(post.source){
      let parsed;
      try{parsed=new URL(post.source);}catch{}
      demand(parsed&&['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password,'Provide a valid http or https source link.',400);
      post.source=parsed.href;
    }
    if(form.get('remove')!=='yes'&&current.cover)post.cover=current.cover;
  }
  if(action==='preview')return json({html:reading(post,'','Preview')});
  const file=action==='unpublish'?null:await readFile(form,false);
  if(file?.key){
    demand(['image/jpeg','image/png'].includes(file.mime),'Use a JPG or PNG cover.',415);
    post.cover={key:file.key,mime:file.mime};
  }
  const data=JSON.stringify(post),publish=action==='publish';
  let statement;
  if(action==='unpublish'){
    statement=stmt(`UPDATE school_posts SET live=NULL,live_revision=NULL,published=NULL,revised=NULL,
      revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=? AND revision=?`,id,rev);
  }else if(row){
    statement=publish?stmt(`UPDATE school_posts SET draft=?,live=?,revision=revision+1,live_revision=revision+1,
      published=COALESCE(published,CURRENT_TIMESTAMP),revised=CURRENT_TIMESTAMP,updated=CURRENT_TIMESTAMP
      WHERE id=? AND revision=?`,data,data,id,rev):
      stmt('UPDATE school_posts SET draft=?,revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=? AND revision=?',data,id,rev);
  }else{
    statement=publish?stmt(`INSERT INTO school_posts(id,draft,live,live_revision,published,revised)
      VALUES(?,?,?,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,id,data,data):
      stmt('INSERT INTO school_posts(id,draft) VALUES(?,?)',id,data);
  }
  const result=await write(statement,'news-'+action,id,'',file);
  // Only retire old files once neither snapshot references them.
  const keep=[(action==='unpublish'?current:post).cover?.key,(publish?post:action==='draft'?published:{}).cover?.key];
  for(const old of new Set([current.cover?.key,published.cover?.key])){
    if(old&&!keep.includes(old)){
      try{await env.BUCKET.delete(old);}catch{console.warn('Could not remove a retired cover');}
    }
  }
  return result;
}
