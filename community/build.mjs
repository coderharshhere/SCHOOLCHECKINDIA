// Run from community/ or from a Sites checkout with a portal/ source copy.
import fs from 'node:fs';
import vm from 'node:vm';
const root=fs.existsSync('portal/index.html')?'portal/':'../';
const read=path=>fs.readFileSync(path,'utf8');
const assets={'/':read('board.html'),'/board.js':read('board.js'),'/board.css':read('board.css'),'/editor.css':read('editor.css')};
assets['/news.js']=read('news.js');
assets['/news.css']=read('news.css');
const html=read(root+'index.html').replace(/<link rel="preconnect"[\s\S]+?(?=<link rel="stylesheet" href="css\/styles.css")/,'<link rel="stylesheet" href="/editor.css">\n  ');
assets['/directory']=html;
for(const [,path] of html.matchAll(/(?:src|href)="((?:js|css)\/[\w./-]+\.(?:js|css))(?:\?[^"]*)?"/g)) assets['/'+path]=read(root+path);
const window={};
for(const file of ['states-config','delhi-data','cbse-data','delhi-records','mp-data','mp-udise-data','directory','store']){
  vm.runInNewContext(assets['/js/'+file+'.js'],{window},{filename:file});
}
await window.Store.init();
const schools=window.Store.getSchools();
const names=Object.fromEntries(schools.map(s=>[s.id,s.isMpUdise?s.name+' · '+s.block+', '+s.district:s.name]));
if(schools.length!==Object.keys(names).length||schools.length===0)throw Error('Directory index is inconsistent');
// Keep the snapshot API separate from live community posts and ratings.
const snapshot={date:window.Store.getMeta().asOfDate,recordsDate:window.Store.getMeta().records.asOfDate,profiles:{},records:{}};
for(const s of schools) {
  if(!s.isMpUdise) {
    const {id,schoolId,name,stateCode,board,affiliationCode,district,block,address,pincode,udiseCode,levelLabel,management,cbseSchoolCode,sarasUrl,recognition}=s;
    snapshot.profiles[id]={id,schoolId,name,stateCode,board,affiliationCode,district,block,address,pincode,udiseCode,levelLabel,management,cbseSchoolCode,sarasUrl,recognition,feesStatus:s.fees.status};
  }
  const records=window.Store.getPublicRecordsForSchool(s);
  if(records.feeOrders.length||records.cbseHistory.length||records.registerEntry) snapshot.records[s.id]=records;
}
fs.mkdirSync('worker',{recursive:true});
// Inline the newsroom module for the single-file Worker target.
const service=read('service.mjs').replace("import { cleanCampusPhoto } from './photos.mjs';",'').replace("import { readNews, writeNews } from './news.mjs';",'');
fs.writeFileSync('worker/index.js',read('photos.mjs')+'\n'+read('news.mjs')+'\n'+service.replace('export function makeService','function makeService')+
  '\nexport default makeService('+JSON.stringify(assets)+','+JSON.stringify(names)+','+JSON.stringify(JSON.stringify(snapshot))+');\n');
console.log('Bundled '+schools.length+' directory profiles and '+Object.keys(assets).length+' assets.');
