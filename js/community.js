// Public reads use no credentials. All account actions stay on the service origin.
window.Community = (() => {
  const origin = 'https://schoolcheck-india-records.outerraspberry2.chatgpt.site';
  const hosted = location.origin === origin || location.hostname === 'coderharshhere.github.io';
  async function read(path, authenticated = false) {
    const response = await fetch(origin + '/api/' + path, {
      credentials: authenticated ? 'same-origin' : 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw Error('Community service unavailable.');
    return response.json();
  }
  function panel(id) {
    const q = 'school=' + encodeURIComponent(id);
    const hi = window.APP_STATE.lang === 'hi';
    return '<section class="bg-white p-5 border rounded-2xl mb-5"><h2 class="font-bold text-lg">' +
      (hi?'सामुदायिक रिकॉर्ड और स्कूल का पक्ष':'Community records and school responses') + '</h2>'+
      '<a class="inline-block mt-3 text-sm text-emerald-800 font-bold underline" href="'+origin+'/?view=photos&amp;'+q+'">'+
      (hi?'स्कूल की फोटो देखें या जोड़ें':'View or upload school photos')+'</a><div class="flex flex-wrap gap-2 mt-3" id="campus-thumbs"></div>'+
      '<div id="public-records" class="text-sm my-3 space-y-3"></div><div class="flex flex-wrap gap-4 text-sm font-semibold underline text-navy-700">'+
      '<a href="'+origin+'/?'+q+'">'+(hi?'सभी रिकॉर्ड देखें और वोट करें':'View all records &amp; vote')+'</a>'+
      '<a href="'+origin+'/?view=submit&amp;'+q+'">'+(hi?'रिकॉर्ड जोड़ें':'Add record')+'</a>'+
      '<a href="'+origin+'/?view=helper&amp;'+q+'">School Helper</a></div></section>';
  }
  async function bindSchool(id) {
    const box = document.getElementById('public-records');
    if (!box || !hosted) return;
    const hi = window.APP_STATE.lang === 'hi';
    const thumbs=document.getElementById('campus-thumbs');
    if(thumbs)read('photos?school='+encodeURIComponent(id)).then(({photos})=>{
      thumbs.innerHTML=photos.slice(0,4).map(p=>`<a href="${origin}/?view=photos&amp;school=${encodeURIComponent(id)}"><img alt="${window.UI.escapeHtml(p.caption)}" loading="lazy" class="rounded-lg w-32 h-24 object-cover" src="${origin}/api/campus-photo?id=${encodeURIComponent(p.id)}"></a>`).join('');
    }).catch(()=>{ /* Direct gallery link stays available. */ });
    const status = hi ? {
      disputed:'स्कूल की आपत्ति · आरोप अभी साबित नहीं हुआ है · समीक्षा जारी है',
      supported:'समुदाय का समर्थन · आधिकारिक पुष्टि बाकी है', accepted:'सुपर एडमिन ने स्वीकार किया'
    } : {
      disputed:'School objection · allegation unproven · under review',
      supported:'Community supported · not officially verified', accepted:'Accepted by Super Admin'
    };
    try {
      const { rows } = await read('list?profile=1&school=' + encodeURIComponent(id));
      const esc = window.UI.escapeHtml;
      box.innerHTML = rows.map(r => '<article class="rounded-xl p-3 '+(r.stage==='disputed'?'bg-amber-50':'bg-slate-50')+'"><b>'+
        esc(status[r.stage])+'</b><p><a class="underline" href="'+origin+'/?id='+encodeURIComponent(r.id)+'">'+esc(r.title)+'</a> · '+
        r.yes+'/'+r.total+'</p>'+(r.objection?'<p>'+(hi?'स्कूल का पक्ष':'School response')+' — '+esc(r.objection)+'</p>':'')+
        (r.reason?'<p>'+esc(r.reason)+'</p>':'')+'</article>').join('') ||
        (hi?'अभी कोई समर्थित या विवादित रिकॉर्ड नहीं है।':'No supported or disputed records yet. See all records for open submissions.');
    } catch {
      box.textContent = hi?'लाइव रिकॉर्ड लोड नहीं हुए। नीचे दिए लिंक से देखें।':'Live records could not load. Use the links below.';
    }
  }
  function newsPanel(schoolId = '') {
    const hi = window.APP_STATE.lang === 'hi';
    const url = origin + '/news' + (schoolId ? '?school=' + encodeURIComponent(schoolId) : '');
    return `<section id="school-news" class="${schoolId ? 'mb-5' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6'}" ${schoolId ? 'hidden' : ''}>
      <div class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <h2 class="text-navy-900 font-display font-bold text-lg"><a class="inline-flex items-center gap-2 hover:underline" href="${url}">
            <i data-lucide="newspaper" class="w-5 h-5 text-emerald-700"></i>
            ${schoolId ? (hi ? 'इस स्कूल से जुड़ी खबरें' : 'News about this school') : (hi ? 'ताज़ा खबरें' : 'Latest News')}</a></h2>
          <a href="${url}" class="text-sm font-semibold text-emerald-800 hover:underline">${hi ? 'सभी खबरें और लेख देखें' : 'All news &amp; articles'} →</a>
        </div>
        <div id="news-feed"></div>
      </div></section>`;
  }
  async function bindNews(schoolId) {
    const box = document.getElementById('news-feed');
    if (!box || !hosted) return;
    try {
      const {posts} = await read('news?limit=3' + (schoolId ? '&school=' + encodeURIComponent(schoolId) : ''));
      if (!posts.length || !box.isConnected) return;
      const esc = window.UI.escapeHtml;
      box.className = 'grid md:grid-cols-3 gap-4 mt-3';
      box.innerHTML = posts.map(p => `<a href="${origin}/news/${encodeURIComponent(p.id)}"
        class="group min-w-0 border-t border-slate-200 pt-3">
        <span class="text-xs font-semibold text-emerald-800">${esc(p.kind)} · ${esc(p.topic)} · ${esc(p.date)}</span>
        <h3 class="text-navy-900 font-bold mt-1 group-hover:underline break-words" dir="auto">${esc(p.title)}</h3>
        <p class="text-sm text-slate-600 mt-1 line-clamp-2 break-words" dir="auto">${esc(p.summary)}</p></a>`).join('');
      box.closest('section').hidden = false;
    } catch {
      // The archive link is still usable if the feed is offline.
    }
  }
  return { origin, hosted, read, panel, bindSchool, newsPanel, bindNews };
})();
