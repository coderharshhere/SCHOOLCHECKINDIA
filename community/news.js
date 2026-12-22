'use strict';
const copy=document.querySelector('#copy');
if(copy)copy.onclick=async()=>{
  try{
    await navigator.clipboard.writeText(location.origin+location.pathname);
    copy.textContent='Link copied';
  }catch{window.prompt('Copy the article link',location.origin+location.pathname);}
};

const form=document.querySelector('#editor');
if(form)setupEditor(form);

function setupEditor(form){
  const find=id=>document.getElementById(id);
  const field=key=>form.elements.namedItem(key);
  const output=find('save-result'),image=find('photo'),picker=field('school');
  const dialog=find('preview'),sample=find('sample');
  const original=image.getAttribute('src');
  let changed=false,busy=false,objectURL='',searchNumber=0,timer;
  const setMessage=(msg,error=false)=>{
    output.className=error?'error':'saved';
    output.textContent=msg;
  };
  const success={draft:'Draft saved · ड्राफ्ट सेव हो गया।',publish:'Published · आपकी पोस्ट अब सार्वजनिक है।',unpublish:'Unpublished · आपकी पोस्ट अब निजी है।'};
  const done=new URLSearchParams(location.search).get('saved');
  const state=find('status').textContent;
  if(field('id').value && Object.hasOwn(success,done) &&
    (done==='publish'?state==='Published':done==='unpublish'?state==='Draft':state!=='Published')){
    setMessage(success[done]);
    find('status').textContent=success[done];
    history.replaceState(null,'',location.pathname+'?id='+encodeURIComponent(field('id').value));
  }
  function count(){
    find('words').textContent=(field('body').value.trim().match(/\S+/g)||[]).length+' words';
  }
  count();
  form.addEventListener('input',e=>{
    if(e.target!==find('lookup')){
      changed=true;
      setMessage('Unsaved changes · बदलाव सेव करें');
    }
    count();
  });
  window.addEventListener('beforeunload',event=>{
    if(changed){event.preventDefault();event.returnValue='';}
  });

  const lookup=find('lookup'),hint=find('search-feedback');
  lookup.addEventListener('input',()=>{
    const n=++searchNumber,q=lookup.value.trim();
    clearTimeout(timer);
    const selected=picker.value?picker.selectedOptions[0].cloneNode(true):null;
    picker.replaceChildren(new Option('No linked school',''));
    if(selected){
      selected.selected=true;
      picker.add(selected);
      picker.value=selected.value;
    }
    hint.textContent=q?'Searching…':'';
    if(!q)return;
    timer=setTimeout(async()=>{
      try{
        const response=await fetch('/api/find?q='+encodeURIComponent(q));
        if(!response.ok)throw Error();
        const rows=await response.json();
        if(n!==searchNumber)return;
        for(const [id,label] of rows)if(id!==picker.value)picker.add(new Option(label+' · '+id,id));
        hint.textContent=rows.length?'Select a match above to link the profile.':'No matches. Try a different name.';
      }catch{if(n===searchNumber)hint.textContent='Search unavailable. Please retry.';}
    },275);
  });
  picker.onchange=()=>{hint.textContent='';};
  function showPicture(){
    const file=field('document').files[0];
    if(objectURL)URL.revokeObjectURL(objectURL);
    const valid=!file||(['image/jpeg','image/png'].includes(file.type)&&file.size<=3145728);
    field('document').setCustomValidity(valid?'':'Choose a JPG or PNG up to 3 MB.');
    objectURL=file&&valid?URL.createObjectURL(file):'';
    const src=objectURL||(field('remove')?.checked?'':original);
    image.hidden=!src;
    if(src)image.src=src;
    else image.removeAttribute('src');
  }
  field('document').onchange=()=>{
    if(field('remove'))field('remove').checked=false;
    showPicture();
  };
  if(field('remove'))field('remove').onchange=()=>{
    if(field('remove').checked)field('document').value='';
    showPicture();
  };
  find('return').onclick=()=>dialog.close();
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy)return;
    const action=event.submitter?.value||'draft';
    if(action==='publish'&&!confirm('Publish this post and its cover for everyone to read?'))return;
    if(action==='unpublish'&&!confirm('Hide the live post? Your last saved draft will remain. Unsaved changes will be lost.'))return;
    const data=new FormData(form);
    data.set('action',action);
    if(action==='preview'||action==='unpublish')data.delete('document');
    const controls=Array.from(form.elements);
    controls.forEach(el=>el.disabled=true);
    busy=true;
    setMessage(action==='preview'?'Preparing preview…':'Saving…');
    try{
      const res=await fetch('/api/news',{method:'POST',headers:{'X-SchoolCheck':'1'},body:data});
      const body=await res.json();
      if(!res.ok)throw Error(body.error||'Could not save the post.');
      if(action==='preview'){
        sample.innerHTML=body.html;
        if(!image.hidden){
          const photo=new Image();
          photo.src=image.src;
          photo.alt=field('alt').value;
          photo.className='cover';
          sample.querySelector('.prose').before(photo);
        }
        sample.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer';});
        dialog.showModal();
        dialog.scrollTop=0;
        setMessage(changed?'Preview only · Remember to save your draft.':'');
      }else{
        changed=false;
        location.replace('/news/write?id='+encodeURIComponent(body.id)+'&saved='+action);
      }
    }catch(error){setMessage(error.message||'Save failed. Keep this page open and retry.',true);}
    finally{controls.forEach(el=>el.disabled=false);busy=false;}
  });
}
