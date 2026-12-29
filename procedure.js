(function(root){
'use strict';
const ex=root.APSProcedureExport, config=root.APSProcedureConfig;
const host=document.getElementById('procedureRoot');if(!host)return;
const q=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
const register=root.APSProcedureRegister;
const cacheKey='apsPublicProcedureTemplatesV1';
let templateState={items:[],rejected:0}, templateSource='not loaded', templateGeneration=0, selectedTemplate='',genericCached=false;
let recentTemplateRows=new Map();
try{const raw=localStorage.getItem(cacheKey);if(raw){templateState=register.records(JSON.parse(raw));templateSource='cached public templates';genericCached=true;}}catch(_){}
const lookup=id=>templateState.items.find(t=>t.id===id);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fields=[
 ['ward','WAD'],['unit','UNIT'],['date','TARIKH PEMBEDAHAN',true,'date'],['start','MASA MULA','','time'],['end','MASA TAMAT','','time'],
 ['name','NAMA',true,'text','proc-wide'],['rn','No. PEND',true],['ic','No. K/P'],['race','K/ETNIK'],['sex','JANTINA','','select'],['phone','NO. TEL','','tel','proc-wide'],['address','ALAMAT','','area','proc-wide'],
 ['surgeon','SURGEON',true],['assistants','ASSISTANTS'],['anaesthetist','ANAESTHETIST','','text','proc-wide'],['diagnosis','PREOPERATIVE DIAGNOSIS / INDICATION',true,'area','proc-wide'],['operation','OPERATION',true,'area','proc-wide'],
 ['operative','OPERATIVE DETAILS',true,'area','proc-wide'],['specimen','SPECIMEN','','text','proc-wide'],['instructions','POST OPERATIVE INSTRUCTION','','area','proc-wide'],['signedBy','Signed by:','','text','proc-wide']
];
let dirty=false, revision=0, epoch=0, noteKey='', attemptRN='', saved=null, busy=false, aborter=null, previewTimer=null;
const fieldMap=new Map(fields.map(f=>[f[0],f]));
function inputField(spec,parent){const [key,label,required,type='text',cls='']=spec;const box=el('div','',cls||'');const l=el('label',label+(required?' *':''));let input=el(type==='area'?'textarea':type==='select'?'select':'input');input.id='proc_'+key;l.htmlFor=input.id;input.name=key;input.autocomplete='off';input.spellcheck=false;input.required=!!required;input.maxLength=type==='area'?24000:250;if(type==='select'){const blank=new Option('Select','',true,true);blank.disabled=true;input.append(blank,new Option('Lelaki','Lelaki'),new Option('Perempuan','Perempuan'));}else if(type!=='area')input.type=type;box.append(l,input);parent.append(box);return input}
function card(title,content){const box=el('section','','card proc-card');const head=el('div','','proc-heading');head.append(el('h3',title));box.append(head,content);return box;}
function grid(keys){const g=el('div','','proc-grid');keys.forEach(k=>inputField(fieldMap.get(k),g));return g}
function button(text,fn,secondary=true){const b=el('button',text,'btn'+(secondary?' secondary':''));b.type='button';b.onclick=fn;return b}
function status(message,error=false){q('procStatus').textContent=message;q('procStatus').dataset.error=String(error);renderSavedActions();}
function authorised(){return !!(typeof S!=='undefined'&&S.token&&q('gate').classList.contains('hidden'));}
function edit(){dirty=true;revision++;status('Unsaved changes.');clearTimeout(previewTimer);q('procPreview').replaceChildren(el('p','Select “Preview” to refresh the operation sheet.','proc-note'));updateButtons();}
function renderSavedActions(){
 const box=q('procSavedActions'),link=q('procDriveLink');if(!box||!link)return;
 const show=!!saved&&authorised();box.hidden=!show;
 if(show){link.href='https://drive.google.com/file/d/'+encodeURIComponent(saved.id)+'/view';q('procSavedHint').textContent=(dirty?'These actions refer to the last saved version. ':'')+'Drive access requires an authorized Google account. Download the saved DOCX here without Google sign-in.';}
 else link.removeAttribute('href');
}
function downloadSaved(){if(!saved||!authorised())return;ex.download(saved.blob,saved.filename);}
const templateSpecs=[['operation','Procedure / operation'],['diagnosis','Pre-operative diagnosis'],['medication','Medication'],['sedation','Sedation'],['complications','Complications'],['detail','Procedure in detail'],['instructions','POST OPERATIVE INSTRUCTION']];
function splitOperative(text){
 const fields={medication:'',sedation:'',complications:'',detail:''};
 const labels={medication:'medication',sedation:'sedation',complications:'complications','procedure in detail':'detail'};
 const source=String(text||'');const matches=[...source.matchAll(/(?:^|[\n;])[ \t]*(Medication|Sedation|Complications|Procedure in detail)[ \t]*:[ \t]*/gi)];
 if(!matches.length){fields.detail=source.trim();return fields}
 const prefix=source.slice(0,matches[0].index).trim();if(prefix)fields.detail=prefix;
 for(let i=0;i<matches.length;i++){const m=matches[i],key=labels[m[1].toLowerCase()],content=source.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:source.length).trim();if(content)fields[key]=[fields[key],content].filter(Boolean).join('\n\n');}
 for(const key of Object.keys(fields))if(/^\[\s*(?:Enter actual (?:medication|sedation|complications) or none|Document the procedure actually performed)\s*\]$/i.test(fields[key]))fields[key]='';
 return fields;
}
function genericTitle(operation){return String(operation||'').replace(/\s+/g,' ').trim()}
function templateContainsIdentity(t){
 const d=data(),normalize=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const plain=Object.values(t).join('\n'),normalized=normalize(plain);
 if(/\b\d{6}-?\d{2}-?\d{4}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:RN|MRN|No\.\s*PEND|No\.\s*K\/P|patient name)\s*:\s*[A-Z0-9-]+|\b(?:19|20)\d{2}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/](?:19|20)\d{2}\b|\b0(?:1[0-9])[- ]?\d{7,8}\b/i.test(plain))return true;
 return [d.name,d.rn,d.ic,d.phone,d.address].some(v=>{const x=normalize(v);return x.length>=5&&normalized.includes(x)});
}
function defaultTemplateName(operation){q('procTplName').value=genericTitle(operation).slice(0,250);}
function closeTemplateDialog(){const dlg=q('procTemplateDialog');if(!dlg)return;if(dlg.open)dlg.close();q('procTplForm').reset();q('procTplStatus').textContent='';}
function buildTemplateDialog(){
 const dlg=el('dialog','','proc-template-dialog');dlg.id='procTemplateDialog';dlg.setAttribute('aria-labelledby','procTplHeading');
 const form=el('form');form.id='procTplForm';form.autocomplete='off';
 const h=el('h3','Save as template');h.id='procTplHeading';form.append(h,el('p','This template will appear in the public generic template register. Remove names, RN, dates, contact details and all patient-specific findings; use placeholders where appropriate.','proc-note'));
 const title=el('input');title.id='procTplName';title.required=true;title.maxLength=250;title.autocomplete='off';const label=el('label','Template name');label.htmlFor=title.id;form.append(label,title);
 for(const [key,name] of templateSpecs){const box=el('div','','proc-template-field');const l=el('label',name);const a=el('textarea');a.id='procTpl_'+key;a.required=key==='operation';a.maxLength=['operation','diagnosis'].includes(key)?12000:24000;l.htmlFor=a.id;box.append(l,a);form.append(box)}
 form.addEventListener('input',e=>{if(e.target.id==='procTplConfirm')return;q('procTplConfirm').checked=false;q('procTplStatus').textContent='';});
 const confirmLabel=el('label','','proc-confirm'),check=el('input');check.id='procTplConfirm';check.type='checkbox';confirmLabel.append(check,el('span','I confirm this template contains only generic, patient-free information and may be published in the public template feed.'));form.append(confirmLabel);
 const st=el('p','','proc-template-status');st.id='procTplStatus';st.setAttribute('role','status');form.append(st);
 const buttons=el('div','','proc-actions');const cancel=button('Cancel',closeTemplateDialog);cancel.id='procTplCancel';const saveButton=button('Add to template sheet',submitTemplate,false);saveButton.id='procTplSubmit';buttons.append(cancel,saveButton);form.append(buttons);
 form.onsubmit=e=>{e.preventDefault();submitTemplate()};dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dlg.addEventListener('close',()=>{if(!dlg.open)form.reset()});dlg.append(form);host.append(dlg);
}
function openTemplateDialog(){
 if(!authorised())return status('Unlock APS Rounds first.',true);if(busy)return;
 const d=data();const t={operation:d.operation,diagnosis:d.diagnosis,instructions:d.instructions,...splitOperative(d.operative)};
 for(const [k] of templateSpecs)q('procTpl_'+k).value=t[k]||'';
 defaultTemplateName(t.operation);q('procTplConfirm').checked=false;q('procTplStatus').textContent='';q('procTemplateDialog').showModal();
}
async function submitTemplate(){
 const error=msg=>{q('procTplStatus').textContent=msg};if(busy||!q('procTemplateDialog').open)return;
 if(!q('procTplForm').reportValidity())return;
 const t={};for(const [k] of templateSpecs)t[k]=q('procTpl_'+k).value.trim();
 const title=genericTitle(q('procTplName').value);t.title=title;
 if(!title||title.length>250||!t.operation)return error('Enter a template name of at most 250 characters and a procedure. Other template fields are optional.');
 if(templateContainsIdentity(t))return error('Possible patient identifiers detected. Remove them before saving.');
 if(!q('procTplConfirm').checked)return error('Confirm that the template is patient-free.');
 const e=epoch;setBusy(true);q('procTplSubmit').disabled=true;q('procTplCancel').disabled=true;error('Adding template to Google Sheets…');
 try{
  const result=await procedureRequest('procedureTemplateSave',{template:t,genericConfirmed:true});
  if(e!==epoch||!authorised())return;
  templateGeneration++;applyTemplateRows(result.rows);const added=templateState.items.find(x=>register.key(x.title)===register.key(result.title));if(added)recentTemplateRows.set(added.id,{template:added,expires:Date.now()+10*60*1000});
  closeTemplateDialog();status((result.alreadyExists?'Template already exists: ':'Template saved: ')+result.title+'. Available in Procedure templates.');
 }catch(err){if(e===epoch)error(err.message||'Template save not confirmed. Retry the same template.');}
 finally{q('procTplSubmit').disabled=false;q('procTplCancel').disabled=false;if(e===epoch)setBusy(false);}
}
function paintTemplates(){
 const select=q('proc_template'),old=selectedTemplate;select.replaceChildren(new Option('Custom / no template',''));
 const dictations=el('optgroup');dictations.label='Dictation templates';
 templateState.items.forEach(t=>dictations.append(new Option(t.title,t.id)));
 if(dictations.childElementCount)select.append(dictations);
 else if(templateSource!=='Google Sheets'){const unavailable=new Option(templateSource==='not loaded'?'Loading dictation templates…':'Dictation templates unavailable — refresh when online','__unavailable');unavailable.disabled=true;select.append(unavailable);}
 if(old&&!Array.from(select.options).some(o=>o.value===old))select.append(new Option('Current draft (template no longer listed)',old));
 select.value=old;
 select.title=templateSource==='Google Sheets'?'Updated from APS Google Sheets.':genericCached?'Showing cached generic templates; refresh when online.':'Google Sheets templates unavailable; use manual entry and refresh when online.';
}
async function procedureRequest(action,data={},signal){
 if(!authorised()||!S.apiUrl)throw Error('Unlock APS Rounds first.');
 if(!navigator.onLine)throw Error('Offline — the APS backend is unavailable.');
 const response=await fetch(S.apiUrl,{method:'POST',redirect:'follow',credentials:'omit',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token:S.token,...data}),signal,cache:'no-store'});
 if(!response.ok)throw Error('APS backend returned HTTP '+response.status+'.');
 const result=await response.json();
 if(!result.ok)throw Error(result.error||'APS backend could not confirm the request.');
 return result;
}
function applyTemplateRows(rows){
 templateState=register.records(rows);templateSource='Google Sheets';genericCached=true;paintTemplates();cacheTemplates();
}
function cacheTemplates(){try{localStorage.setItem(cacheKey,JSON.stringify([['Template name','Pre-operative Diagnosis','Procedure','Medication','Sedation','Complications','Procedure in detail','POST OPERATIVE INSTRUCTION'],...templateState.items.map(t=>[t.title,t.diagnosis,t.operation,t.medication,t.sedation,t.complications,t.detail,t.instructions])]));}catch(_){}}
async function refreshTemplates(){
 const generation=++templateGeneration;
 try{
  const result=await register.live(config.templateFeedUrl);
  if(generation!==templateGeneration)return;
  // Published CSV may lag a just-written row. Retain its confirmed response until the feed catches up.
  const items=new Map(result.items.map(t=>[t.id,t]));for(const [id,entry] of recentTemplateRows){if(entry.expires<Date.now()||(items.has(id)&&JSON.stringify(items.get(id))===JSON.stringify(entry.template)))recentTemplateRows.delete(id);else items.set(id,entry.template)}
  templateState={...result,items:[...items.values()].sort((a,b)=>a.title.localeCompare(b.title,'en',{sensitivity:'base'}))};
  templateSource='Google Sheets';genericCached=true;paintTemplates();cacheTemplates();
 }catch(err){
  if(generation!==templateGeneration)return;
  templateSource=genericCached?'cached public templates':'feed unavailable';paintTemplates();
 }
}
function chooseTemplate(){
 const select=q('proc_template'),id=select.value;
 if(id===selectedTemplate)return;
 if(!id){selectedTemplate='';edit();return;}
 const t=lookup(id);if(!t){select.value=selectedTemplate;return;}
 const targets=['diagnosis','operation','operative','instructions'].map(k=>q('proc_'+k));
 if(targets.some(x=>x.value.trim())&&!confirm('Replace the current diagnosis, operation, operative details and post-operative instructions with this template? Patient identifiers and team details will be kept.')){select.value=selectedTemplate;return;}
 const draft=register.note(t);
 for(const k of ['diagnosis','operation','operative','instructions'])q('proc_'+k).value=draft[k];
 selectedTemplate=id;edit();
 status('Template inserted. Replace every placeholder with actual case details before saving.');
}
function data(){const d={};for(const [key] of fields)d[key]=q('proc_'+key).value.trim();return d}
function validated(){
 if(!authorised())throw Error('Unlock APS Rounds first.');
 if(!q('procForm').reportValidity())throw Error('Complete the required fields.');
 const d=data();for(const [k,,required] of fields)if(required&&!d[k])throw Error('Complete the required fields.');
 if(register.unresolved([d.diagnosis,d.operation,d.operative,d.instructions,d.signedBy].join('\n')))throw Error('Replace all template placeholders with the actual case details before exporting.');
 return d;
}
function updateButtons(){for(const id of ['procPrint','procDocx','procPdf','procSave','procNew','procTemplateSave'])q(id).disabled=busy; q('procSave').disabled=busy; q('procSave').textContent=busy?'Working…':'Save to Google Drive';}
function setBusy(b){busy=b;updateButtons()}
function confirmUnsaved(){return !dirty||confirm('You have not saved the latest note to Google Drive yet. Are you sure you want to proceed without saving?');}
function reset(force=false){if(!force&&!confirmUnsaved())return;epoch++;aborter?.abort();aborter=null;busy=false;noteKey=crypto.randomUUID();attemptRN='';saved=null;selectedTemplate='';q('procForm').reset();q('proc_date').value=today();q('proc_unit').value='Acute Pain Service';closeTemplateDialog();paintTemplates();dirty=false;revision++;q('procPreview').replaceChildren(el('p','Preview the completed note before exporting.','proc-note'));status('New note. Patient information is kept only in this session until you save or export.');updateButtons();}
function build(){
 const h=el('div','','proc-layout'),form=el('form');form.id='procForm';form.autocomplete='off';form.onsubmit=e=>e.preventDefault();
 const identity=el('div','','proc-identity');const left=grid(['ward','unit','date','start','end']);left.classList.add('proc-left');const right=grid(['name','rn','ic','race','sex','phone','address']);identity.append(left,right);
 form.append(card('CATATAN PEMBEDAHAN — patient details',identity));
 const operation=grid(['surgeon','assistants','anaesthetist']);
 const templateBox=el('div','','proc-wide');const templateLabel=el('label','Procedure templates');const select=el('select');select.id='proc_template';templateLabel.htmlFor=select.id;select.onchange=chooseTemplate;templateBox.append(templateLabel,select);operation.append(templateBox);
 ['diagnosis','operation'].forEach(key=>inputField(fieldMap.get(key),operation));form.append(card('Operation',operation));
 const details=grid(['operative']);form.append(card('Operative details',details));
 form.append(card('Specimen',grid(['specimen'])));
 const second=grid(['instructions','signedBy']);second.append(el('p','Signed by fills the surgeon name beside SIGNATURE on page 2. The signature box stays blank for signing.','proc-note proc-wide'));form.append(card('Post-operative instruction & signature (page 2)',second));
 const out=el('aside','','proc-output');const tools=el('div');const actions=el('div','','proc-actions');
 for(const [id,label,fn,secondary] of [['procPreviewBtn','Preview',preview,true],['procSave','Save to Google Drive',save,false],['procTemplateSave','Save as template',openTemplateDialog,true],['procPrint','Print',()=>localExport('print'),true],['procDocx','Save DOCX',()=>localExport('docx'),true],['procPdf','Save PDF',()=>localExport('pdf'),true],['procNew','New / Clear',()=>reset(),true]]){const b=button(label,fn,secondary);b.id=id;actions.append(b)}
 tools.append(actions);const st=el('p','','proc-status');st.id='procStatus';st.setAttribute('role','status');st.setAttribute('aria-live','polite');const driveLink=el('a','Open saved file in Google Drive ↗','proc-ref');driveLink.id='procDriveLink';driveLink.target='_blank';driveLink.rel='noopener noreferrer';const savedBox=el('div','','proc-saved-actions');savedBox.id='procSavedActions';savedBox.hidden=true;const download=button('Download saved DOCX',downloadSaved);download.id='procSavedDownload';const hint=el('p','Drive access requires an authorized Google account. Download the saved DOCX here without Google sign-in.','proc-note');hint.id='procSavedHint';savedBox.append(driveLink,download,hint);tools.append(st,savedBox);out.append(card('Document actions',tools));
 const p=el('div','','proc-preview');p.id='procPreview';out.append(card('Operation sheet preview',p));h.append(form,out);host.append(h);buildTemplateDialog();
 form.addEventListener('input',e=>{if(e.target.id==='proc_template')return;edit()});form.addEventListener('change',e=>{if(e.target.id==='proc_template')return;if(e.target.tagName==='SELECT'&&e.target.id.startsWith('proc_'))edit();});
 reset(true);
}
async function preview(){if(!authorised())return status('Unlock APS Rounds first.',true);const e=epoch,r=revision;try{const pages=await ex.renderPages(data());if(e!==epoch||r!==revision)return;q('procPreview').replaceChildren(...pages);status('Preview generated. Check all details against the clinical record.');}catch(err){status(err.message,true)}}
async function localExport(kind){let d,win;try{d=validated();if(kind==='print'){win=window.open('','_blank');if(!win)throw Error('Allow pop-ups to print the operation sheet.');win.opener=null;}}catch(err){return status(err.message,true);}const e=epoch, rev=revision;setBusy(true);try{let result;if(kind==='docx')result=await ex.makeDOCX(d);else result=await ex.renderPages(d);if(e!==epoch||rev!==revision){win?.close();return;}if(kind==='print'){ex.printPages(result,win);status('Print opened. Confirm the printer and page range.');}else{ex.download(kind==='docx'?result:ex.makePDF(result),ex.filename(d)+(kind==='docx'?'.docx':'.pdf'));status('Downloaded '+kind.toUpperCase()+'. Save to Drive separately if required.');}}catch(err){win?.close();if(e===epoch)status(err.message,true)}finally{if(e===epoch)setBusy(false);}}
async function save(){
 let d;try{
  d=validated();
  if(!S.apiUrl)throw Error('APS backend is not configured.');
  if(!navigator.onLine)throw Error('Offline — Drive cannot be saved.');
  if(attemptRN&&attemptRN!==d.rn)throw Error('Patient RN changed. Start a new note before saving for another patient.');
  if(saved&&saved.rev===revision){status('Already saved to APS Google Drive.');return;}
 }catch(err){return status(err.message,true);}
 const e=epoch,rev=revision;setBusy(true);status('Preparing the operation sheet…');aborter=new AbortController();const signal=aborter.signal;let uploadStarted=false;
 try{
  const blob=await ex.makeDOCX(d);if(e!==epoch||rev!==revision)return;
  const bytes=new Uint8Array(await blob.arrayBuffer());if(e!==epoch||rev!==revision)return;
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const filename=ex.filename(d)+'.docx';
  attemptRN=d.rn;uploadStarted=true;status('Saving the operation sheet to APS Google Drive…');
  const response=await fetch(S.apiUrl,{method:'POST',redirect:'follow',credentials:'omit',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'procedureSave',token:S.token,noteKey,filename,rn:d.rn,docxBase64:btoa(binary)}),signal,cache:'no-store'});
  if(!response.ok)throw Error('APS backend returned HTTP '+response.status+'.');
  let result;try{result=await response.json();}catch(_){throw Error('APS backend returned an unreadable response.');}
  if(!result.ok){if(/session expired/i.test(result.error||''))throw Error('APS session expired. The note has not been saved; keep or export your draft before signing in again.');throw Error(result.error||'APS backend could not confirm the save.');}
  if(!/^[a-zA-Z0-9_-]+$/.test(result.id||'')||result.name!==filename)throw Error('No matching Drive file confirmation was returned.');
  if(e!==epoch)return;saved={id:result.id,rn:d.rn,rev,blob,filename};dirty=revision!==rev;status('Saved to APS Google Drive: '+filename+(dirty?' · Newer changes are not yet saved.':''));renderSavedActions();
 }catch(err){if(e===epoch)status((uploadStarted?'Drive save not confirmed. Your draft is retained; retry the same note. ':'')+err.message,true);}
 finally{if(e===epoch){aborter=null;setBusy(false)}}
}
build();refreshTemplates();root.APSProcedure={clear(){reset(true)},enter(){refreshTemplates()},dirty(){return dirty},confirmUnsaved};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
})(window);
