window.ReportView = {
  render(state) {
    const hi = state.lang === 'hi';
    const options = [
      ['',hi?'सभी रिकॉर्ड और वोट':'Review public records'],
      ['?view=submit',hi?'रिकॉर्ड या निजी शिकायत जोड़ें':'Add record or private concern'],
      ['?view=helper',hi?'School Helper · स्कूल का पक्ष':'School Helper · Respond for a school'],
      ['?view=mine',hi?'मेरे रिकॉर्ड':'My records and decisions']
    ];
    return '<section class="max-w-3xl mx-auto p-6 my-8 bg-white border rounded-2xl shadow-card"><h1 class="font-bold text-2xl mb-3">'+
      (hi?'सामुदायिक रिकॉर्ड':'Community records')+'</h1><p class="text-slate-600">'+
      (hi?'सार्वजनिक रिकॉर्ड बिना लॉगिन पढ़ें। रिकॉर्ड और दस्तावेज़ तुरंत सार्वजनिक होंगे। बच्चों की सुरक्षा और निजी जानकारी के लिए Private concern चुनें।':
      'Read public documents without signing in. A public submission is visible immediately. Choose Private concern for sensitive or child safety matters.')+
      '</p><div class="grid sm:grid-cols-2 gap-3 mt-5">'+options.map(([q,label])=>'<a class="rounded-xl bg-navy-800 text-white font-semibold px-4 py-3" href="'+window.Community.origin+'/'+q+'">'+label+' →</a>').join('')+'</div></section>';
  }
};
