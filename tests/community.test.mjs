import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {makeService} from '../community/service.mjs';

const origin='https://portal.example',school='dl-1234';
const pdf=new Blob(['%PDF-1.4\n%%EOF'],{type:'application/pdf'});
const submit={school,document:pdf,undertaking:'v1',public:'yes',category:'Fees',title:'New fee circular',detail:'The supplied document describes the annual fees.'};
function portal(){
  const sql=new DatabaseSync(':memory:'),objects=new Map();
  sql.exec(readFileSync('community/drizzle/0000_community.sql','utf8'));
  sql.exec(readFileSync('community/drizzle/0001_school_news.sql','utf8'));
  sql.exec(readFileSync('community/drizzle/0002_campus_photos.sql','utf8'));
  const env={
    PORTAL_OWNER_EMAIL:'owner@example.org',
    DB:{
      prepare(q){
        const st=sql.prepare(q);
        let args=[];
        return {bind(...a){args=a;return this;},first:()=>st.get(...args),all:()=>({results:st.all(...args)}),run:()=>({meta:st.run(...args)})};
      },
      batch(batch){
        sql.exec('BEGIN');
        try{const out=batch.map(stmt=>stmt.run());sql.exec('COMMIT');return out;}
        catch(error){sql.exec('ROLLBACK');throw error;}
      }
    },
    BUCKET:{put:(k,b)=>objects.set(k,b),get:k=>objects.has(k)?{body:objects.get(k)}:null,delete:k=>objects.delete(k)}
  };
  const worker=makeService({'/':'portal','/directory':'staff'},{[school]:'School A','dl-999':'School B','udise-23010800503':'MP School','mp-1000001':'MP CBSE'});
  return async(path,uid,fields,expected=200,otherOrigin=origin)=>{
    const headers={origin:otherOrigin,'x-schoolcheck':'1'};
    if(uid){headers['oai-authenticated-user-id']=uid;headers['oai-authenticated-user-email']=uid+'@example.org';}
    const init={headers};
    if(fields) {
      init.method='POST';init.body=new FormData();
      for(const [key,value] of Object.entries(fields))init.body.append(key,value);
    }
    const res=await worker.fetch(new Request(origin+(path.startsWith('/')?path:'/api/'+path),init),env);
    const body=res.headers.get('Content-Type')?.includes('application/json')?await res.json():await res.text();
    assert.equal(res.status,expected,path+' '+JSON.stringify(body).slice(0,170));
    return body;
  };
}
test('authenticated submissions, undertaking, public consent and upload checks are enforced by the service',async()=>{
  const api=portal();
  assert.equal((await api('session')).signed,false);
  await api('submit',null,submit,401);
  await api('submit','a',submit,403,'https://elsewhere.example');
  await api('submit','a',{...submit,undertaking:''},400);
  await api('submit','a',{...submit,public:'no'},400);
  await api('submit','a',{...submit,document:'empty'},400);
  await api('submit','a',{...submit,document:new Blob(['text'],{type:'image/png'})},415);
  await api('submit','a',{...submit,document:new Blob(['%PDF-1.4\n/JS\n%%EOF'],{type:'application/pdf'})},415);
  await api('submit','a',{...submit,title:'POCSO complaint'},400);
  assert.equal((await api('list')).rows.length,0);
});
test('each eligible voter counts once, 2/3 automatically lists, blocks recalculate, verified objections freeze until final decision',async()=>{
  const api=portal();
  const {id}=await api('submit','author',submit);
  const record=async()=> (await api('list?id='+id)).rows[0];
  const profile=async()=> (await api('list?profile=1&school='+school)).rows;
  const vote=(who,support=1,status=200)=>api('vote',who,{id,support},status);
  assert.equal((await record()).stage,'open');
  assert.equal((await record()).author,undefined);
  assert.equal(await api('document?id='+id),'%PDF-1.4\n%%EOF');
  await vote('author',1,409);await vote('owner',1,403);
  await vote('a');await vote('a',0);await vote('a');await vote('b');
  assert.equal((await record()).total,2);assert.equal((await profile()).length,0);
  await vote('c',0);assert.equal((await profile())[0].stage,'supported');
  await vote('d',0);assert.equal((await profile()).length,0);
  await vote('e');await vote('f');assert.equal((await profile())[0].yes,4);
  const block={id:'f',blocked:'1',reason:'Repeatedly shared false information'};
  await api('block','owner',block);
  assert.equal((await profile()).length,0);
  await vote('f',1,403);
  await api('block','owner',{...block,blocked:0});
  const objection={id,undertaking:'v1',public:'yes',response:'The school has published a replacement circular.',document:pdf};
  await api('object','rep',objection,403);
  const claim=await api('claim','rep',{school,document:pdf,role:'School principal',undertaking:'v1'});
  await api('document?kind=proof&id='+claim.id,'author',null,403);
  await api('document?kind=proof&id='+claim.id,'owner');
  const approval={id:claim.id,status:'approved'};
  await api('claim-status','rep',approval,403);
  await api('claim-status','owner',approval);
  await vote('rep',1,409);
  const other=await api('submit','author',{...submit,school:'dl-999'});
  await api('object','rep',{...objection,id:other.id},403);
  await api('object','rep',objection);
  assert.equal((await profile())[0].stage,'disputed');
  assert.equal((await record()).objection,objection.response);
  await api('document?kind=reply&id='+id);
  await vote('g',1,409);
  assert.equal((await api('admin?tab=disputes','owner')).rows[0].contact,'author@example.org');
  const decision={id,stage:'rejected',reason:'Objection substantiated after review'};
  await api('decide','rep',decision,403);
  await api('decide','owner',decision);
  await api('decide','owner',{...decision,stage:'accepted'},409);
  assert.equal((await record()).stage,'rejected');
  assert.equal((await profile()).length,0);
  await api('flag','b',{id,reason:'Please check for privacy.'});
  assert.equal((await api('admin?tab=flags','owner')).rows[0].id,id);
  await api('decide','owner',{...decision,stage:'hidden'});
  await api('document?id='+id,null,null,404);
  assert.equal(await record(),undefined);
});
test('private reports stay private before and after a decision',async()=>{
  const api=portal();
  const {id}=await api('submit','sender',{...submit,category:'Private concern',title:'Private safety concern'});
  await api('list?mine=1',null,null,401);
  assert.equal((await api('list?mine=1','sender')).rows[0].stage,'confidential');
  assert.equal((await api('admin?tab=private','owner')).rows.length,1);
  await api('vote','visitor',{id,support:1},409);
  await api('decide','owner',{id,stage:'accepted',reason:'Reviewed in private'});
  assert.equal((await api('list')).rows.length,0);
  await api('document?id='+id,'visitor',null,404);
  await api('document?id='+id,'sender');
  await api('document?id='+id,'owner');
});
test('school edits and private queues are owner only, ratings are per account',async()=>{
  const api=portal();
  await api('/directory',null,null,401);await api('/directory','owner');
  await api('admin','member',null,403);await api('changes?manage=1','member',null,403);
  const edit={school,operation:'save',payload:JSON.stringify({id:school,name:'Updated name',recognition:{},safety:{}})};
  await api('edit','member',edit,403);await api('edit','owner',edit);
  assert.equal((await api('changes'))[0].school.name,'Updated name');
  await api('edit','owner',{school,operation:'trash'});
  assert.equal((await api('changes'))[0].school,null);
  assert.equal((await api('find?q=Updated')).length,0);
  await api('edit','owner',{school,operation:'restore'});
  assert.equal((await api('find?q=Updated'))[0][0],school);
  const udiseEdit={school:campus,operation:'save',payload:JSON.stringify({id:campus,name:'Updated MP School',recognition:{},safety:{}})};
  await api('edit','member',udiseEdit,403);
  await api('edit','owner',udiseEdit);
  assert.equal((await api('find?q=Updated+MP+School'))[0][0],campus);
  await api('edit','owner',{school:campus,operation:'trash'});
  assert.equal((await api('find?q=Updated+MP+School')).length,0);
  await api('edit','owner',{school:campus,operation:'restore'});
  assert.equal((await api('find?q=Updated+MP+School'))[0][0],campus);
  await api('rate','member',{school,stars:1});
  await api('rate','member',{school,stars:5});
  await api('rate','another',{school,stars:3});
  assert.deepEqual((await api('ratings')).ratings[0],{school,total:8,count:2,mine:null});
  await api('rate','member',{school,stars:0});
  assert.equal((await api('ratings')).ratings[0].count,1);
});

const item={action:'publish',kind:'News',topic:'Admissions',title:'प्रवेश की तारीख',school,
  body:'आवेदन शुरू हुए।\n## समय\nदस बजे <b>सुबह</b>',author:'स्कूल डेस्क',source:'https://example.org/notice'};
test('only the owner can write or access drafts, and preview is private and does not save',async()=>{
  const api=portal();
  assert.deepEqual(await api('news'),{posts:[],more:false});
  assert.match(await api('/news/write'),/signin-with-chatgpt/);
  assert.doesNotMatch(await api('/news/manage','reader',null,403),/id="editor"/);
  assert.match(await api('/news/write','owner'),/Save draft/);
  await api('news',null,item,401);
  await api('news','reader',item,403);
  await api('news','owner',item,403,'https://other.example');
  await api('news','owner',{...item,source:'javascript:void(0)'},400);
  await api('news','owner',{...item,body:''},400);
  await api('news','owner',{...item,school:'dl-missing'},400);
  await api('news','owner',{...item,document:pdf},415);
  const preview=await api('news','owner',{...item,action:'preview'});
  assert.match(preview.html,/<h2>समय<\/h2>/);
  assert.match(preview.html,/&lt;b&gt;सुबह/);
  assert.doesNotMatch(await api('/news/manage','owner'),/प्रवेश/);
  const {id}=await api('news','owner',{...item,body:'',action:'draft'});
  assert.match(await api('/news/manage','owner'),/प्रवेश/);
  assert.match(await api('/news/write?id='+id,'owner'),/प्रवेश/);
  assert.doesNotMatch(await api('/news/write?id='+id),/प्रवेश/);
  await api('/news/'+id,null,null,404);
  assert.doesNotMatch(await api('/news'),/प्रवेश/);
  assert.deepEqual(await api('news?draft=1'),{posts:[],more:false});
});
test('news edits and cover images stay private until publish, old versions cannot overwrite newer drafts',async()=>{
  const api=portal();
  const jpg=text=>new Blob([Uint8Array.of(255,216,255),text],{type:'image/jpeg'});
  const {id}=await api('news','owner',{...item,action:'draft',document:jpg('photo1')});
  const media='/news/media/'+id;
  await api(media,null,null,404);
  await api(media+'?draft=1','reader',null,403);
  await api(media+'?draft=1',null,null,401);
  assert.match(await api(media+'?draft=1','owner'),/photo1/);
  await api('news','owner',{...item,id,revision:1});
  assert.match(await api(media),/photo1/);
  assert.match(await api('/news/'+id),/#school\/dl-1234/);
  const next={...item,id,kind:'Article',title:'Second version',school:''};
  await api('news','owner',{...next,revision:2,action:'draft',document:jpg('photo2')});
  assert.match(await api('/news/manage','owner'),/unpublished changes/);
  assert.match(await api('/news/'+id),/प्रवेश/);
  assert.match(await api(media),/photo1/);
  assert.match(await api(media+'?draft=1','owner'),/photo2/);
  assert.doesNotMatch(await api('/news'),/Second version/);
  assert.equal((await api('news?school='+school)).posts[0].title,item.title);
  assert.equal((await api('news?q=second')).posts.length,0);
  await api('news','owner',{...next,revision:2},409);
  await api('news','owner',{...next,revision:3});
  assert.match(await api(media),/photo2/);
  assert.match(await api('/news/'+id),/Second version/);
  assert.equal((await api('news?school='+school)).posts.length,0);
  assert.equal((await api('news?kind=Article&q=second')).posts[0].id,id);
  await api('news','owner',{id,action:'unpublish',revision:4});
  await api(media,null,null,404);
  await api('/news/'+id,null,null,404);
  assert.equal((await api('news')).posts.length,0);
  assert.match(await api('/news/manage','owner'),/Second version/);
  assert.match(await api(media+'?draft=1','owner'),/photo2/);
});
test('the news archive orders, filters and pages public posts',async()=>{
  const api=portal();
  const first=await api('news','owner',item);
  const second=await api('news','owner',{...item,kind:'Article',school:'',title:'<Test> & opinion'});
  const newest=await api('news?limit=1');
  assert.equal(newest.more,true);
  assert.equal(newest.posts[0].id,second.id);
  assert.equal((await api('news?limit=1&page=1')).posts[0].id,first.id);
  assert.match(await api('/news?kind=Article'),/&lt;Test&gt; &amp; opinion/);
  assert.doesNotMatch(await api('/news?kind=News'),/opinion/);
  assert.match(await api('/news?school='+school),/name="school" value="dl-1234"/);
});

const jpeg=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAUABQDAREAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAYJ/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8Anu1TQ4AAAAAAAD//2Q==','base64');
const campus='udise-23010800503';
const picture={school:campus,document:new Blob([jpeg],{type:'image/jpeg'}),caption:'Front gate',undertaking:'v1',photoConsent:'campus-v1'};
test('campus photos require sign-in, both confirmations, a listed school and a valid image',async()=>{
  const api=portal();
  await api('upload-photo',null,picture,401);
  await api('upload-photo','parent',picture,403,'https://third-party.example');
  for (const key of ['undertaking','photoConsent','caption','school'])await api('upload-photo','parent',{...picture,[key]:''},400);
  for (const document of [pdf,new Blob(['broken'],{type:'image/jpeg'}),new Blob([jpeg,'trailing'],{type:'image/jpeg'})]){
    await api('upload-photo','parent',{...picture,document},415);
  }
  await api('upload-photo','parent',{...picture,school:'udise-00000000000'},400);
  await api('photos?school=udise-00000000000',null,null,404);
  assert.deepEqual((await api('photos?school='+campus)).photos,[]);
  assert.equal((await api('find?q=23010800503'))[0][0],campus);
  await api('upload-photo','parent',{...picture,school:'mp-1000001'});
  await api('block','owner',{id:'parent',blocked:'1',reason:'Misleading photo'});
  await api('upload-photo','parent',picture,403);
});
test('only an owner can publish or remove photos, JPEG metadata and uploader identity do not reach visitors',async()=>{
  const api=portal();
  const document=new Blob([jpeg.subarray(0,2),Uint8Array.of(255,225,0,8),'secret',jpeg.subarray(2)],{type:'image/jpeg'});
  const {id}=await api('upload-photo','parent',{...picture,document});
  const url='campus-photo?id='+id,action={id,decision:'approved'};
  await api(url,null,null,404);
  await api(url,'parent',null,404);
  await api('admin?tab=photos','parent',null,403);
  const queue=await api('admin?tab=photos','owner');
  assert.equal(queue.rows[0].id,id);
  assert.equal(queue.rows[0].schoolName,'MP School');
  assert.doesNotMatch(await api(url,'owner'),/secret/);
  await api('review-photo','parent',action,403);
  await api('review-photo','owner',action);
  await api('review-photo','owner',action,409);
  const result=await api('photos?school='+campus);
  assert.deepEqual(Object.keys(result.photos[0]).sort(),['caption','created','id']);
  assert.deepEqual((await api('photos?school='+school)).photos,[]);
  assert.equal((await api('admin?tab=gallery','owner')).rows[0].id,id);
  assert.doesNotMatch(await api(url),/secret|JFIF/);
  await api('review-photo','owner',{id,decision:'hidden'});
  await api(url,null,null,404);
  assert.equal((await api('photos?school='+campus)).photos.length,0);
  const second=await api('upload-photo','parent',picture);
  await api('review-photo','owner',{id:second.id,decision:'rejected'});
  await api('campus-photo?id='+second.id,null,null,404);
  assert.equal((await api('admin?tab=photos','owner')).rows.length,0);
});
test('campus photo submissions are limited per account and day',async()=>{
  const api=portal();
  for(let n=0;n<6;n++)await api('upload-photo','parent',picture);
  await api('upload-photo','parent',picture,429);
});
