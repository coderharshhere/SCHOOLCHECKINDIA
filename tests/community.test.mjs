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
  const worker=makeService({'/':'portal','/directory':'staff'},{[school]:'School A','dl-999':'School B'});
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
  await api('rate','member',{school,stars:1});
  await api('rate','member',{school,stars:5});
  await api('rate','another',{school,stars:3});
  assert.deepEqual((await api('ratings')).ratings[0],{school,total:8,count:2,mine:null});
  await api('rate','member',{school,stars:0});
  assert.equal((await api('ratings')).ratings[0].count,1);
});
