'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const form=$('filters'),fields=form.elements,host=window.Community.origin;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const params=new URLSearchParams(location.search);
  const names=['q','district','block','level','grade','management'];
  const labels={5:'Primary',8:'Upper Primary',10:'High School',12:'Higher Secondary'};
  const types={5:'Private unaided',97:'Private unaided madrasa',4:'Government aided (state label)'};
  const format=n=>n.toLocaleString('en-IN');
  const band=r=>r[6]<=5?5:r[6]<=8?8:r[6]<=10?10:12;
  const district=d=>d==='HOSHANGABAD'?'NARMADAPURAM / HOSHANGABAD':d;
  const input=k=>fields.namedItem(k);
  const value=k=>input(k).value;
  const single=params.get('id');
  const limit=24;
  let rows=[],matches=[],page=Math.max(1,parseInt(params.get('page'),10)||1);
  function options(select,values,label=x=>x){
    select.length=1;
    for(const x of [...new Set(values)].filter(Boolean).sort())select.add(new Option(label(x),x));
  }
  function blocks(){
    options(input('block'),rows.filter(r=>!value('district')||r[2]===value('district')).map(r=>r[3]));
  }
  function query(id){
    const p=new URLSearchParams();
    for(const k of names)if(value(k))p.set(k,value(k));
    if(page>1)p.set('page',page);
    if(id)p.set('id',id);
    return 'mp.html'+(p.size?'?'+p:'');
  }
  function renderCard(r){
    const [code,name,d,b,ward,from,to,m,pin]=r;
    const campus='udise-'+code;
    return `<article class="${single?'single':''}">
      <div class="row"><span class="tag">${labels[band(r)]} · ${from}–${to}</span><span>UDISE+ ${code}</span></div>
      <h2><a href="${esc(query(code))}">${esc(name)}</a></h2>
      <p>${[ward,b,district(d),pin].filter(Boolean).map(esc).join(' · ')}</p>
      <p class="meta">${types[m]} · कक्षा ${from} से ${to}</p>
      <div class="links"><a class="button" href="index.html#school/${campus}">पूरी रिपोर्ट कार्ड देखें →</a>
      <a href="${host}/?view=photos&amp;school=${campus}">फोटो देखें / जोड़ें</a>
      ${single?`<a href="${host}/?school=${campus}">रेटिंग और रिकॉर्ड</a>
      <a href="${host}/?view=submit&amp;school=${campus}">रिकॉर्ड जोड़ें</a>
      <a href="${host}/?view=helper&amp;school=${campus}">School Helper</a>
      <a href="${host}/news?school=${campus}">खबरें</a>
      <a href="https://kys.udiseplus.gov.in/">UDISE+ पर जाँचें ↗</a>`:`<a href="${esc(query(code))}">स्कूल का विवरण →</a>`}</div>
      ${single?'<div id="pictures" class="pictures"></div>':''}</article>`;
  }
  function list(){
    const terms=value('q').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const d=value('district'),b=value('block'),level=Number(value('level')),grade=Number(value('grade')),m=Number(value('management'));
    matches=rows.filter(r=>(m?r[7]===m:r[7]!==4)&&(!d||d===r[2])&&(!b||b===r[3])&&
      (!level||band(r)===level)&&(!grade||(r[5]<=grade&&r[6]>=grade))&&terms.every(t=>r.search.includes(t)));
    const pages=Math.ceil(matches.length/limit);
    page=Math.min(page,pages||1);
    const offset=(page-1)*limit;
    history.replaceState(null,'',query());
    $('summary').textContent=matches.length?`${format(matches.length)} स्कूल  ·  ${format(offset+1)}–${format(Math.min(offset+limit,matches.length))} दिख रहे हैं`:'कोई स्कूल नहीं मिला। अंग्रेज़ी में नाम या UDISE कोड खोजें, या फ़िल्टर हटाएँ।';
    $('list').innerHTML=matches.slice(offset,offset+limit).map(renderCard).join('');
    $('download').disabled=!matches.length;
    $('pages').innerHTML=pages>1?`<button class="clear" data-step="-1" ${page===1?'disabled':''}>← पिछला</button>
      <span>${page} / ${format(pages)}</span><button data-step="1" ${page===pages?'disabled':''}>अगला →</button>`:'';
  }
  function download(){
    const cell=x=>{
      const s=String(x??'');
      return '"'+(/^\s*[=+\-@]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    };
    const lines=[['UDISE+','School','District','Block','Village or ward','First class','Last class','Highest level','Management','Pincode','Session','Source / licence'],
      ...matches.map(r=>[...r.slice(0,7),labels[band(r)],types[r[7]],r[8],'2026-27','UDISE+ / D.C. Nelson v1.0 / ODbL 1.0 https://github.com/DavidChristopherNelson/india-school-coordinates'])];
    const href=URL.createObjectURL(new Blob(['\ufeff',lines.map(line=>line.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=href;a.download='MP-Schools-2026-27-'+matches.length+'.csv';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  async function start(){
    if(single)form.hidden=true;
    const parts=await Promise.all(Array.from({length:6},async(_,i)=>{
      const response=await fetch('data/mp/schools-'+i+'.json');
      if(!response.ok)throw Error();
      return response.json();
    }));
    rows=parts.flat();
    if(rows.length!==29072)throw Error();
    options(input('district'),rows.map(r=>r[2]),district);
    for(let n=1;n<=12;n++)input('grade').add(new Option('कक्षा '+n,n));
    for(const key of names){
      if(key==='block')blocks();
      const v=params.get(key);
      if(v!==null)input(key).value=v.slice(0,100);
      if(input(key).selectedIndex===-1)input(key).selectedIndex=0;
    }
    if(single){
      const r=rows.find(row=>row[0]===single);
      $('summary').innerHTML=`<a href="${esc(query())}">← स्कूल सूची</a>`;
      if(!r){$('list').textContent='स्कूल नहीं मिला।';return;}
      $('list').innerHTML=renderCard(r);
      document.title=r[1]+' | SchoolCheck India';
      try{
        const data=await window.Community.read('photos?school=udise-'+r[0]);
        $('pictures').innerHTML=data.photos.map(p=>`<figure><img loading="lazy" src="${host}/api/campus-photo?id=${encodeURIComponent(p.id)}" alt="${esc(p.caption)}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join('')||'अभी कोई स्वीकृत फोटो नहीं है।';
      }catch{$('pictures').textContent='फोटो देखने के लिए ऊपर दिए लिंक का उपयोग करें।';}
      return;
    }
    for(const r of rows)r.search=[...r.slice(0,5),r[8],district(r[2]),labels[band(r)],types[r[7]]].join(' ').toLowerCase();
    form.oninput=e=>{if(e.target===input('district'))blocks();page=1;list();};
    form.onsubmit=e=>{e.preventDefault();list();$('summary').scrollIntoView();};
    form.onreset=e=>{e.preventDefault();for(const k of names)input(k).value='';blocks();page=1;list();};
    $('download').onclick=download;
    $('pages').onclick=e=>{if(e.target.dataset.step){page+=Number(e.target.dataset.step);list();$('summary').scrollIntoView();}};
    list();
  }
  start().catch(()=>{$('summary').innerHTML='सूची नहीं खुली। <a href="mp.html">फिर से कोशिश करें</a>';});
})();
