(function(root){
'use strict';
const HEADERS=['Template name','Pre-operative Diagnosis','Procedure','Medication','Sedation','Complications','Procedure in detail'];
const clean=v=>String(v??'').replace(/\r\n?/g,'\n').trim(), key=v=>clean(v).toLocaleLowerCase('en');
function parseCSV(text){
 const src=String(text).replace(/^\uFEFF/,'');if(src.length>4e6)throw Error('Template list exceeds supported size.');
 let rows=[], row=[], cell='', quoted=false, afterQuote=false;
 for(let i=0;i<src.length;i++){
  const c=src[i];
  if(quoted){if(c==='"'){if(src[i+1]==='"'){cell+='"';i++;}else{quoted=false;afterQuote=true;}}else cell+=c;continue;}
  if(afterQuote&&c!==','&&c!=='\r'&&c!=='\n')throw Error('Invalid CSV quoting.');
  if(c==='"'&&cell===''&&!afterQuote){quoted=true;continue;}
  if(c===','){row.push(cell);cell='';afterQuote=false;continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&src[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';afterQuote=false;continue;}
  cell+=c;
 }
 if(quoted)throw Error('Unclosed CSV field.');
 if(row.length||cell!==''||afterQuote){row.push(cell);rows.push(row);}
 return rows;
}
function records(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>1002)throw Error('Unexpected template register size.');
 const header=rows[0].map(key), cols=HEADERS.map(h=>header.indexOf(key(h)));
 if(cols.some(i=>i<0)||new Set(cols).size!==cols.length)throw Error('Template register headings do not match. Do not rename header cells.');
 const instructionCol=header.indexOf(key('POST OPERATIVE INSTRUCTION'));
 const seen=new Set(), out=[];let rejected=0;
 for(const row of rows.slice(1)){
  if(!Array.isArray(row))continue;
  const [title,diagnosis,operation,medication,sedation,complications,detail]=cols.map(i=>clean(row[i]));
  if(!title){if(row.some(x=>clean(x)))rejected++;continue;}
  const instructions=instructionCol<0?'':clean(row[instructionCol]);
  const id='sheet:'+key(title);
  if(seen.has(id)||title.length>250||diagnosis.length>12000||operation.length>12000||[medication,sedation,complications,detail,instructions].some(s=>s.length>24000)||!operation){rejected++;continue;}
  seen.add(id);out.push({id,title,diagnosis,operation,medication,sedation,complications,detail,instructions});
 }
 out.sort((a,b)=>a.title.localeCompare(b.title,'en',{sensitivity:'base'}));return {items:out,rejected};
}
function note(t){
 if(!t)return {diagnosis:'',operation:'',operative:'',instructions:''};
 return {diagnosis:t.diagnosis||'',operation:t.operation||t.title,instructions:t.instructions||'',operative:[
  'Medication: '+(t.medication||'[Enter actual medication or none]'),
  'Sedation: '+(t.sedation||'[Enter actual sedation or none]'),
  'Complications: '+(t.complications||'[Enter actual complications or none]'),
  'Procedure in detail: '+(t.detail||'[Document the procedure actually performed]')
 ].join('\n\n')};
}
function unresolved(text){return /\(\s*Field\s*#\s*\d+|\[\s*(?:Enter actual|Document the procedure)/i.test(text);}
async function live(url){
 if(!url||new URL(url).origin!=='https://docs.google.com')throw Error('Template feed not configured.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const u=new URL(url);u.searchParams.set('_aps',String(Date.now()));
  const r=await fetch(u.href,{signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'follow'});
  if(!r.ok)throw Error('Template feed returned HTTP '+r.status);
  return records(parseCSV(await r.text()));
 }finally{clearTimeout(timer);}
}
root.APSProcedureRegister={parseCSV,records,note,unresolved,live,key};
})(typeof window==='object'?window:globalThis);
