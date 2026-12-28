(function(root){
'use strict';
const groups=root.APSProcedureTemplates, ex=root.APSProcedureExport, config=root.APSProcedureConfig;
const host=document.getElementById('procedureRoot');if(!host)return;
const q=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
const register=root.APSProcedureRegister;
const referenceTemplates=groups.flatMap(g=>g.templates).filter(t=>t.type!=='custom');
// These template titles correspond to supplied dictations. Keep a reference-only option
// only for genuinely different or missing methods, never substitute a different technique.
const represented={
 '0-0':'Cervical Interlaminar Epidural Steroid Injection','0-3':'Thoracic Interlaminar Epidural Steroid Injection','0-5':'Lumbar Interlaminar Epidural Steroid Injection','0-8':'Caudal Epidural Steroid Injection with Catheter',
 '1-0':'Cervical Facet Intra-Articular Injection','1-2':'Cervical Medial Branch Nerve Blocks','1-4':'Cervical Medial Branch Radiofrequency Ablation','1-7':'Lumbar/Thoracic Medial Branch Nerve Blocks','1-8':'Lumbar/Lumbosacral Medial Branch Radiofrequency Ablation',
 '2-0':'Sacroiliac Joint Injection with Fluoroscopy','3-0':'Glenohumeral Injection with Fluoroscopy','3-2':'Genicular Nerve Diagnostic Block','3-3':'Genicular Nerve Radiofrequency Ablation','3-6':'Greater Trochanteric Bursa Injection with Fluoroscopy','3-8':'Piriformis Injection with Fluoroscopy',
 '4-2':'Lumbar Sympathetic Block','4-4':'Ganglion Impar Block with Fluoroscopy'
};
const manualReferences=referenceTemplates;
const cacheKey='apsPublicProcedureTemplatesV1';
let templateState={items:[],rejected:0}, templateSource='not loaded', templateGeneration=0, selectedTemplate='';
let genericCached=false;
try{const raw=localStorage.getItem(cacheKey);if(raw){const parsed=JSON.parse(raw);templateState=register.records(parsed);templateSource='cached public templates';genericCached=true;}}catch(_){}

const lookup=id=>templateState.items.find(t=>t.id===id)||(id.startsWith('reference:')?manualReferences.find(t=>'reference:'+t.id===id):null);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fields=[
 ['ward','WAD'],['unit','UNIT'],['date','TARIKH PEMBEDAHAN',true,'date'],['start','MASA MULA','','time'],['end','MASA TAMAT','','time'],
 ['name','NAMA',true,'text','proc-wide'],['rn','No. PEND',true],['ic','No. K/P'],['race','K/ETNIK'],['sex','JANTINA','','select'],['phone','NO. TEL','','tel','proc-wide'],['address','ALAMAT','','area','proc-wide'],
 ['surgeon','SURGEON',true],['assistants','ASSISTANTS'],['anaesthetist','ANAESTHETIST','','text','proc-wide'],['diagnosis','PREOPERATIVE DIAGNOSIS / INDICATION',true,'area','proc-wide'],['operation','OPERATION',true,'area','proc-wide'],
 ['operative','OPERATIVE DETAILS',true,'area','proc-wide'],['specimen','SPECIMEN','','text','proc-wide'],['instructions','Post operative instructions / continuation','','area','proc-wide']
];
let dirty=false, revision=0, epoch=0, token='', tokenExpiry=0, saved=null, busy=false, gisReady=false, gisLoading=false, aborter=null, previewTimer=null;
const fieldMap=new Map(fields.map(f=>[f[0],f]));
function inputField(spec,parent){const [key,label,required,type='text',cls='']=spec;const box=el('div','',cls||'');const l=el('label',label+(required?' *':''));let input=el(type==='area'?'textarea':type==='select'?'select':'input');input.id='proc_'+key;l.htmlFor=input.id;input.name=key;input.autocomplete='off';input.spellcheck=false;input.required=!!required;input.maxLength=type==='area'?24000:250;if(type==='select'){['','Male','Female','Other / not documented'].forEach(x=>input.append(new Option(x||'Select',x)));}else if(type!=='area')input.type=type;box.append(l,input);parent.append(box);return input}
function card(title,content){const box=el('section','','card proc-card');const head=el('div','','proc-heading');head.append(el('h3',title));box.append(head,content);return box;}
function grid(keys){const g=el('div','','proc-grid');keys.forEach(k=>inputField(fieldMap.get(k),g));return g}
function button(text,fn,secondary=true){const b=el('button',text,'btn'+(secondary?' secondary':''));b.type='button';b.onclick=fn;return b}
function status(message,error=false){q('procStatus').textContent=message;q('procStatus').dataset.error=String(error);q('procDriveLink').hidden=true;}
function authorised(){return !!(typeof S!=='undefined'&&S.token&&q('gate').classList.contains('hidden'));}
function edit(){dirty=true;revision++;q('procReview').checked=false;status('Unsaved changes. Review before exporting or saving.');clearTimeout(previewTimer);q('procPreview').replaceChildren(el('p','Select “Preview” to refresh the operation sheet.','proc-note'));updateButtons();}
function paintTemplates(){
 const select=q('proc_template'),old=selectedTemplate;select.replaceChildren(new Option('Custom / no template',''));
 const dictations=el('optgroup');dictations.label='Dictation templates — '+templateSource;
 templateState.items.forEach(t=>dictations.append(new Option(t.title,t.id)));
 if(dictations.childElementCount)select.append(dictations);
 else if(templateSource!=='Google Sheets'){const unavailable=new Option(templateSource==='not loaded'?'Loading dictation templates…':'Dictation feed unavailable — refresh when online','__unavailable');unavailable.disabled=true;select.append(unavailable);}
 const refs=el('optgroup');refs.label='Other procedures — manual documentation';
 const actual=new Set(templateState.items.map(t=>register.key(t.title)));
 manualReferences.filter(t=>!actual.has(register.key(t.title))&&(!represented[t.id]||!actual.has(register.key(represented[t.id])))).forEach(t=>refs.append(new Option(t.title,'reference:'+t.id)));
 if(refs.childElementCount)select.append(refs);
 if(old&&!Array.from(select.options).some(o=>o.value===old))select.append(new Option('Current draft (template no longer listed)',old));
 select.value=old;
 select.title=templateSource==='Google Sheets'?'Updated from APS Google Sheets.':genericCached?'Showing cached public templates; refresh when online.':'Google Sheets templates unavailable; use manual entry and refresh when online.';
}
async function refreshTemplates(){
 const generation=++templateGeneration;
 try{
  const result=await register.live(config.templateFeedUrl);
  if(generation!==templateGeneration)return;
  templateState=result;templateSource='Google Sheets';genericCached=true;paintTemplates();console.info('[APS Procedure] Public template feed loaded: '+result.items.length+' templates.');
  try{localStorage.setItem(cacheKey,JSON.stringify([['Template name','Pre-operative Diagnosis','Procedure','Medication','Sedation','Complications','Procedure in detail'],...result.items.map(t=>[t.title,t.diagnosis,t.operation,t.medication,t.sedation,t.complications,t.detail])]));}catch(_){}
  if(result.rejected)status(result.rejected+' incomplete or duplicate template row(s) were skipped. Check the Templates worksheet.',true);
 }catch(err){
  if(generation!==templateGeneration)return;
  templateSource=genericCached?'cached public templates':'feed unavailable';paintTemplates();console.warn('[APS Procedure] Public template feed unavailable; '+templateSource+'.');
 }
}
function chooseTemplate(){
 const select=q('proc_template'),id=select.value;
 if(id===selectedTemplate)return;
 if(!id){selectedTemplate='';edit();return;}
 const t=lookup(id);if(!t){select.value=selectedTemplate;return;}
 const targets=['diagnosis','operation','operative'].map(k=>q('proc_'+k));
 if(targets.some(x=>x.value.trim())&&!confirm('Replace the current diagnosis, operation and operative details with this template? Patient identifiers and team details will be kept.')){select.value=selectedTemplate;return;}
 const draft=id.startsWith('reference:')?register.note({title:t.title,operation:t.title}):register.note(t);
 for(const k of ['diagnosis','operation','operative'])q('proc_'+k).value=draft[k];
 selectedTemplate=id;edit();
 status('Draft template inserted. Replace every placeholder and verify all medications, actions and outcomes before confirming clinician review.');
}
function data(){const d={};for(const [key] of fields)d[key]=q('proc_'+key).value.trim();return d}
function validated(){
 if(!authorised())throw Error('Unlock APS Rounds first.');
 if(!q('procForm').reportValidity())throw Error('Complete the required fields.');
 const d=data();for(const [k,,required] of fields)if(required&&!d[k])throw Error('Complete the required fields.');
 if(register.unresolved([d.diagnosis,d.operation,d.operative,d.instructions].join('\n')))throw Error('Replace all template placeholders with the actual case details before exporting.');
 if(!q('procReview').checked)throw Error('Confirm clinician review before saving, printing or exporting.');
 return d;
}
function updateButtons(){for(const id of ['procPrint','procDocx','procPdf','procSave','procNew'])q(id).disabled=busy; q('procSave').disabled=busy; q('procSave').textContent=busy?'Working…':'Save to Google Drive';}
function setBusy(b){busy=b;updateButtons()}
function reset(force=false){if(!force&&dirty&&!confirm('Clear this note and all unsaved details?'))return;epoch++;aborter?.abort();aborter=null;busy=false;token='';tokenExpiry=0;saved=null;selectedTemplate='';q('procForm').reset();q('proc_date').value=today();q('proc_unit').value='Acute Pain Service';q('procReview').checked=false;paintTemplates();dirty=false;revision++;q('procPreview').replaceChildren(el('p','Preview the completed note before exporting.','proc-note'));status('New note. Patient information is kept only in this session until you save or export.');updateButtons();}
function build(){
 const h=el('div','','proc-layout'),form=el('form');form.id='procForm';form.autocomplete='off';form.onsubmit=e=>e.preventDefault();
 const identity=el('div','','proc-identity');const left=grid(['ward','unit','date','start','end']);left.classList.add('proc-left');const right=grid(['name','rn','ic','race','sex','phone','address']);identity.append(left,right);
 form.append(card('CATATAN PEMBEDAHAN — patient details',identity));
 const operation=grid(['surgeon','assistants','anaesthetist']);
 const templateBox=el('div','','proc-wide');const templateLabel=el('label','Procedure templates');const select=el('select');select.id='proc_template';templateLabel.htmlFor=select.id;select.onchange=chooseTemplate;templateBox.append(templateLabel,select);operation.append(templateBox);
 ['diagnosis','operation'].forEach(key=>inputField(fieldMap.get(key),operation));form.append(card('Operation',operation));
 const details=grid(['operative']);form.append(card('Operative details',details));
 form.append(card('Specimen',grid(['specimen'])));
 const second=grid(['instructions']);second.append(el('p','The second page provides space for additional details and post-operative instructions. Surgeon is copied from page 1; signature remains blank for signing.','proc-note proc-wide'));form.append(card('Continuation & signature (page 2)',second));
 const confirmLabel=el('label','','proc-confirm');const check=el('input');check.id='procReview';check.type='checkbox';confirmLabel.append(check,el('span','I have reviewed the patient identity, procedure details, medicines, findings and post-operative instructions. This reflects the actual procedure performed.'));form.append(card('Clinician review',confirmLabel));
 const out=el('aside','','proc-output');const tools=el('div');const info=el('p','Generate an editable Word document or a printable A4 PDF. Saving to Drive requires the approved APS Google account.','proc-note');tools.append(info);const actions=el('div','','proc-actions');
 for(const [id,label,fn,secondary] of [['procPreviewBtn','Preview',preview,true],['procSave','Save to Google Drive',save,false],['procPrint','Print',()=>localExport('print'),true],['procDocx','Save DOCX',()=>localExport('docx'),true],['procPdf','Save PDF',()=>localExport('pdf'),true],['procNew','New / Clear',()=>reset(),true]]){const b=button(label,fn,secondary);b.id=id;actions.append(b)}
 tools.append(actions);const st=el('p','','proc-status');st.id='procStatus';st.setAttribute('role','status');st.setAttribute('aria-live','polite');const driveLink=el('a','Open saved file in Google Drive ↗','proc-ref');driveLink.id='procDriveLink';driveLink.target='_blank';driveLink.rel='noopener noreferrer';driveLink.hidden=true;tools.append(st,driveLink);out.append(card('Document actions',tools));
 const p=el('div','','proc-preview');p.id='procPreview';out.append(card('Operation sheet preview',p));h.append(form,out);host.append(h);
 form.addEventListener('input',e=>{if(e.target.id==='procReview'||e.target.id==='proc_template')return;edit()});form.addEventListener('change',e=>{if(e.target.id==='procReview'||e.target.id==='proc_template')return;if(e.target.tagName==='SELECT'&&e.target.id.startsWith('proc_'))edit();});
 reset(true);
}
async function preview(){if(!authorised())return status('Unlock APS Rounds first.',true);const e=epoch,r=revision;try{const pages=await ex.renderPages(data());if(e!==epoch||r!==revision)return;q('procPreview').replaceChildren(...pages);status('Preview generated. Check all details against the clinical record.');}catch(err){status(err.message,true)}}
async function localExport(kind){let d,win;try{d=validated();if(kind==='print'){win=window.open('','_blank');if(!win)throw Error('Allow pop-ups to print the operation sheet.');win.opener=null;}}catch(err){return status(err.message,true);}const e=epoch, rev=revision;setBusy(true);try{let result;if(kind==='docx')result=await ex.makeDOCX(d);else result=await ex.renderPages(d);if(e!==epoch||rev!==revision){win?.close();return;}if(kind==='print'){ex.printPages(result,win);status('Print opened. Confirm the printer and page range.');}else{ex.download(kind==='docx'?result:ex.makePDF(result),ex.filename(d)+(kind==='docx'?'.docx':'.pdf'));status('Downloaded '+kind.toUpperCase()+'. Save to Drive separately if required.');}}catch(err){win?.close();if(e===epoch)status(err.message,true)}finally{if(e===epoch)setBusy(false);}}
const scope='https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
function loadGIS(){if(!config.googleClientId||gisReady||gisLoading)return;gisLoading=true;const script=el('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=()=>{gisLoading=false;gisReady=!!root.google?.accounts?.oauth2};script.onerror=()=>{gisLoading=false;script.remove()};document.head.append(script);}
function auth(){return new Promise((resolve,reject)=>{if(token&&Date.now()<tokenExpiry-60000)return resolve(token);if(!gisReady){loadGIS();return reject(Error('Google sign-in is not ready. Check the connection and try Save again.'));}const t=google.accounts.oauth2.initTokenClient({client_id:config.googleClientId,scope,login_hint:config.driveAccount,callback:res=>{if(res.error||!res.access_token)return reject(Error('Google authorization did not complete.'));if(!google.accounts.oauth2.hasGrantedAllScopes(res,...scope.split(' ')))return reject(Error('Required Drive and account permissions were not granted.'));resolve(res.access_token);},error_callback:()=>reject(Error('Google sign-in was cancelled or blocked.'))});t.requestAccessToken({prompt:'select_account'});});}
async function save(){
 let d;try{d=validated();if(!config.googleClientId)throw Error('Google Drive is not configured. Ask the APS administrator to complete OAuth setup in SETUP.md. Local DOCX and PDF are available.');if(!navigator.onLine)throw Error('Offline — Drive cannot be saved.');if(saved&&saved.rn!==d.rn)throw Error('Patient RN changed. Start a new note before saving for another patient.');if(saved&&saved.rev===revision){status('Already saved to APS Google Drive.');q('procDriveLink').href='https://drive.google.com/open?id='+encodeURIComponent(saved.id);q('procDriveLink').hidden=false;return;}if(saved?.uncertain)throw Error('Previous upload outcome is unknown. Check Drive before starting a new note to avoid duplicate records.');}catch(err){return status(err.message,true);}
 const e=epoch,rev=revision;setBusy(true);status('Authorising APS Google Drive…');aborter=new AbortController();const signal=aborter.signal;let uploadStarted=false;
 try{
 const access=await auth();if(e!==epoch||rev!==revision)return;
 const profile=await fetch('https://www.googleapis.com/oauth2/v2/userinfo',{headers:{Authorization:'Bearer '+access},signal,cache:'no-store'});if(!profile.ok)throw Error('Could not verify Google account.');const account=await profile.json();if(!account.verified_email||String(account.email).toLowerCase()!==config.driveAccount.toLowerCase())throw Error('Wrong Google account. Select '+config.driveAccount+'; no note was uploaded.');
 if(e!==epoch||rev!==revision)return;token=access;tokenExpiry=Date.now()+20*60000;
 const blob=await ex.makeDOCX(d);if(e!==epoch||rev!==revision)return;
 const boundary='aps_'+crypto.randomUUID(),meta={name:ex.filename(d)+'.docx',mimeType:ex.DOC},id=saved?.id;
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: '+ex.DOC+'\r\n\r\n',blob,'\r\n--'+boundary+'--\r\n']);
 status('Saving the operation sheet to APS Google Drive…');uploadStarted=true;
 const res=await fetch('https://www.googleapis.com/upload/drive/v3/files'+(id?'/'+encodeURIComponent(id):'')+'?uploadType=multipart&fields=id,name,webViewLink',{method:id?'PATCH':'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'multipart/related; boundary='+boundary},body,signal,cache:'no-store'});
 if(res.status===401){token='';tokenExpiry=0;uploadStarted=false;throw Error('Google authorization expired. Try Save again.');}if(!res.ok){if(res.status<500)uploadStarted=false;throw Error('Drive rejected the upload (HTTP '+res.status+').');}const result=await res.json();if(!result.id)throw Error('No Drive file ID was returned.');
 if(e!==epoch)return;saved={id:result.id,rn:d.rn,rev};dirty=revision!==rev;status('Saved to APS Google Drive: '+meta.name+(dirty?' · Newer changes are not yet saved.':''));q('procDriveLink').href='https://drive.google.com/open?id='+encodeURIComponent(result.id);q('procDriveLink').hidden=false;
 }catch(err){if(e===epoch){if(uploadStarted&&!saved?.id)saved={uncertain:true,rn:d.rn};status((uploadStarted?'Upload outcome may be uncertain. Check Google Drive before retrying. ':'')+err.message,true)}}finally{if(e===epoch){aborter=null;setBusy(false)}}
}
build();refreshTemplates();root.APSProcedure={clear(){reset(true)},enter(){loadGIS();refreshTemplates()},dirty(){return dirty}};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
})(window);
