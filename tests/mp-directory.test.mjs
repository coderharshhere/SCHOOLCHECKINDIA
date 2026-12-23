import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const rows=Array.from({length:6},(_,i)=>JSON.parse(readFileSync('data/mp/schools-'+i+'.json','utf8'))).flat();
test('MP private directory has unique identifiers, consistent class ranges and separate aided records',()=>{
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
  assert.ok(rows.every(([code,name,district,,,first,last,mgt])=>/^23\d{9}$/.test(code)&&name&&district&&first>=1&&last>=first&&last<=12&&[4,5,97].includes(mgt)));
  const p=rows.filter(r=>r[7]!==4);
  assert.equal(p.length,28583);
  assert.equal(rows.length-p.length,489);
  assert.equal(new Set(p.map(r=>r[2])).size,55);
  assert.deepEqual([5,8,10,12].map((top,i)=>p.filter(r=>r[6]<=top&&r[6]>[0,5,8,10][i]).length),[1772,17649,3262,5900]);
});
