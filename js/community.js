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
      '<div id="public-records" class="text-sm my-3 space-y-3"></div><div class="flex flex-wrap gap-4 text-sm font-semibold underline text-navy-700">'+
      '<a href="'+origin+'/?'+q+'">'+(hi?'सभी रिकॉर्ड देखें और वोट करें':'View all records &amp; vote')+'</a>'+
      '<a href="'+origin+'/?view=submit&amp;'+q+'">'+(hi?'रिकॉर्ड जोड़ें':'Add record')+'</a>'+
      '<a href="'+origin+'/?view=helper&amp;'+q+'">School Helper</a></div></section>';
  }
  async function bindSchool(id) {
    const box = document.getElementById('public-records');
    if (!box || !hosted) return;
    const hi = window.APP_STATE.lang === 'hi';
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
  return { origin, hosted, read, panel, bindSchool };
})();
