(function(root){
'use strict';
const ENC=new TextEncoder(), enc=s=>ENC.encode(s), DOC='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const xml=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const safe=s=>String(s||'').replace(/[\\/:*?"<>|\x00-\x1F]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'');
const datePrint=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return s||'';const [y,m,d]=s.split('-');return d+'-'+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m)-1]+'-'+y};
const timePrint=s=>String(s||'').replace(':','');
const val=s=>String(s??'').trim();
function filename(d){const clean=safe(String(d.operation||'').split(/\n/)[0])||'Procedure';return [safe(d.date),safe(d.name).slice(0,85),clean.slice(0,115)].join('_').slice(0,220);}
// One narrative area, matching the hospital operation-sheet template.
function narrative(d){return val(d.operative);}
// The source has a fixed two-line OPERATION box. Preserve the entire entry by
// moving any overflow into the beginning of the operative narrative.
function printData(d){
 const raw=val(d.operation);if(!raw)return d;
 const ctx=makeCanvas(1).ctx;let lines=raw.split(/\n+/).map(val).filter(Boolean),first=lines.shift()||'',remainder=lines.join('\n');
 try{fieldMulti(ctx,first,46,326,521,339,'OPERATION',{firstX:111});}
 catch(err){
  // Keep a readable portion in the header, not a smaller unreadable font.
  const words=first.split(/\s+/),prefix=[];
  font(ctx,10,true);
  while(words.length&&ctx.measureText([...prefix,words[0]].join(' ')).width<=660)prefix.push(words.shift());
  if(!prefix.length){prefix.push(first.slice(0,70));words.splice(0,words.length,first.slice(70));}
  first=prefix.join(' ');remainder=[words.join(' '),remainder].filter(Boolean).join('\n');
 }
 if(!remainder)return d;
 return {...d,operation:first,operative:'Operation (continued):\n'+remainder+'\n\n'+val(d.operative)};
}
// Original blank form art, not patient information. Coordinates follow the supplied A4 PDF.
const W=595.32,H=841.92, FONT='Arial, sans-serif', BODY=10, LEAD=12.7;
let imagePromises=new Map();
function asset(name,mime='image/png'){if(!imagePromises.has(name))imagePromises.set(name,(async()=>{const r=await fetch(name);if(!r.ok)throw Error('Operation-sheet template unavailable. Reload and retry.');const bytes=new Uint8Array(await r.arrayBuffer());const im=new Image();const u=URL.createObjectURL(new Blob([bytes],{type:mime}));try{await new Promise((res,rej)=>{im.onload=res;im.onerror=rej;im.src=u;});return {bytes,im};}finally{URL.revokeObjectURL(u);}})());return imagePromises.get(name)}
function getLogo(){return asset('procedure-logo.jpg','image/jpeg')}
function wrap(ctx,value,width){const lines=[];for(const para of String(value??'').replace(/\r/g,'').split('\n')){if(!para){lines.push('');continue;}let line='';for(const word of para.split(/\s+/u)){let v=line?line+' '+word:word;if(ctx.measureText(v).width<=width){line=v;continue;}if(line){lines.push(line);line='';}for(const char of Array.from(word)){if(ctx.measureText(line+char).width>width&&line){lines.push(line);line='';}line+=char;}}lines.push(line);}return lines;}
function makeCanvas(scale=3){const c=document.createElement('canvas');c.width=Math.round(W*scale);c.height=Math.round(H*scale);const ctx=c.getContext('2d');ctx.scale(c.width/W,c.height/H);ctx.fillStyle='#000';ctx.textBaseline='alphabetic';return {c,ctx}}
function font(ctx,size=BODY,bold=false){ctx.font=(bold?'bold ':'')+size+'px '+FONT}
function fieldLine(ctx,value,x,y,end,label,min=8,max=10){const str=val(value).replace(/\s+/g,' ');if(!str)return;let size=max;for(;size>=min;size-=.5){font(ctx,size,true);if(ctx.measureText(str).width<=end-x){ctx.fillText(str,x,y);return;}}throw Error(label+' is too long for its fixed space on the operation sheet. Shorten it or move extra detail to Operative details.')}
function fieldMulti(ctx,value,x,y,end,limit,label,{size=10,min=8,firstX=x}={}){
 const s=val(value);if(!s)return;for(let f=size;f>=min;f-=.5){font(ctx,f,true);const all=wrap(ctx,s,end-x);let lines=all;
 if(firstX!==x){let words=s.replace(/\r/g,'').split(/\s+/),first='';while(words.length&&ctx.measureText((first?first+' ':'')+words[0]).width<=end-firstX){first+=(first?' ':'')+words.shift();}lines=[first,...(words.length?wrap(ctx,words.join(' '),end-x):[])];}
 const lineStep=f+1.5;if(y+(lines.length-1)*lineStep<=limit){lines.forEach((t,i)=>ctx.fillText(t,i===0?firstX:x,y+i*lineStep));return;}}
 throw Error(label+' is too long for its fixed space on the operation sheet. Shorten it or move additional information to Operative details.');
}
function overlayHeader(ctx,d){
 fieldLine(ctx,d.ward,77,130.7,252,'WAD');fieldLine(ctx,d.unit,78,155.9,252,'UNIT');
 fieldLine(ctx,datePrint(d.date),163,177.4,252,'TARIKH PEMBEDAHAN');
 fieldLine(ctx,timePrint(d.start),115,199,252,'MASA MULA');fieldLine(ctx,timePrint(d.end),121,220.5,252,'MASA TAMAT');
 fieldMulti(ctx,d.name,262,130.7,521,143,'NAMA',{firstX:300});
 fieldLine(ctx,d.rn,313,155.9,361,'NO. PEND',7.5,9.5);
 fieldLine(ctx,d.ic,405,155.9,521,'NO. K/P',8,9.5);
 fieldLine(ctx,d.race,310,177.4,361,'K/ETNIK',7.5,9.5);
 fieldLine(ctx,d.sex,415,177.4,521,'JANTINA');
 fieldLine(ctx,d.phone,308,199,521,'NO. TEL');
 fieldMulti(ctx,d.address,262,220.5,521,233,'ALAMAT',{firstX:312});
 fieldLine(ctx,d.surgeon,101,253,252,'SURGEON');fieldLine(ctx,d.assistants,330,253,521,'ASSISTANTS');
 fieldLine(ctx,d.anaesthetist,130,273.5,521,'ANAESTHETIST');
 fieldMulti(ctx,d.diagnosis,46,294,521,307,'PREOPERATIVE DIAGNOSIS / INDICATION',{firstX:251});
 fieldMulti(ctx,d.operation,46,326,521,339,'OPERATION',{firstX:111});
 fieldLine(ctx,d.specimen,105,777.5,521,'SPECIMEN');
}
function pagePlan(d,ctx){
 font(ctx);const details=val(narrative(d)),opLines=details?wrap(ctx,details,474):[];
 const instructions=val(d.instructions)?wrap(ctx,d.instructions,474):[];
 const pages=[{kind:1,lines:opLines.splice(0,31)},{kind:2,heading:'POST OPERATIVE INSTRUCTION:',lines:instructions.splice(0,54)}];
 // Page two is reserved for postoperative instructions, exactly as on the revised form.
 // Additional pages preserve every line without overlaying the fixed label or signature box.
 while(instructions.length)pages.push({kind:3,heading:'POST OPERATIVE INSTRUCTION (CONTINUED):',lines:instructions.splice(0,54)});
 while(opLines.length)pages.push({kind:3,heading:'OPERATIVE DETAILS (CONTINUED):',lines:opLines.splice(0,54)});
 return pages;
}
async function renderPages(d){
 d=printData(d);
 const [first,second]=await Promise.all([asset('procedure-form-1.png'),asset('procedure-form-2.png')]), plan=pagePlan(d,makeCanvas(1).ctx);
 return plan.map((p,i)=>{const {c,ctx}=makeCanvas();ctx.drawImage((p.kind===1?first:second).im,0,0,W,H);if(p.kind===1)overlayHeader(ctx,d);
 if(p.kind===3){ctx.fillStyle='#fff';ctx.fillRect(44,46,480,16);ctx.fillStyle='#000';font(ctx,10);ctx.fillText(p.heading,46,58.3);}
 font(ctx);p.lines.forEach((line,j)=>ctx.fillText(line,46,(p.kind===1?371.3:71)+j*LEAD));
 if(p.kind!==1){
  // Add the identity on continuation pages to keep detached pages attributable.
  if(i>1){font(ctx,9,true);ctx.fillText('No. PEND: '+val(d.rn)+'  |  '+val(d.name)+'  |  Page '+(i+1)+' / '+plan.length,46,37,474);}
  if(p.kind===2||i===plan.length-1)fieldLine(ctx,d.signedBy,101,781.9,302,'Signed by');
 }
 return c;});
}
function makePDF(pages){const parts=[],offsets=[0];let length=0;const put=x=>{const a=typeof x==='string'?enc(x):x;parts.push(a);length+=a.length}; const obj=(n,fn)=>{offsets[n]=length;put(n+' 0 obj\n');fn();put('\nendobj\n')};
 put('%PDF-1.4\n%');put(new Uint8Array([226,227,207,211,10]));obj(1,()=>put('<< /Type /Catalog /Pages 2 0 R >>'));
 obj(2,()=>put('<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>'));
 pages.forEach((c,i)=>{const p=3+i*3,im=p+1,cs=p+2,b64=c.toDataURL('image/jpeg',0.94).split(',')[1],jpeg=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 obj(p,()=>put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Img '+im+' 0 R >> >> /Contents '+cs+' 0 R >>'));
 obj(im,()=>{put('<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');put(jpeg);put('\nendstream')});
 const stream='q\n595.28 0 0 841.89 0 0 cm\n/Img Do\nQ\n';obj(cs,()=>put('<< /Length '+enc(stream).length+' >>\nstream\n'+stream+'endstream'));
 });
 const xref=length;put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');offsets.slice(1).forEach(o=>put(String(o).padStart(10,'0')+' 00000 n \n'));put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
}
// Minimal OOXML package with a stored ZIP: all note text remains editable in Word.
const tableCRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=tableCRC[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(entries){let pos=0,parts=[],central=[];for(const [name,value] of Object.entries(entries)){const n=enc(name),b=typeof value==='string'?enc(value):value,c=crc32(b),h=new Uint8Array(30),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,c,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);parts.push(h,n,b);const ch=new Uint8Array(46),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,c,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,pos,true);central.push(ch,n);pos+=h.length+n.length+b.length;}const size=central.reduce((a,b)=>a+b.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,Object.keys(entries).length,true);ev.setUint16(10,Object.keys(entries).length,true);ev.setUint32(12,size,true);ev.setUint32(16,pos,true);return new Blob([...parts,...central,end],{type:DOC});}
const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const run=(t,b=false,size=20,italic=false)=>'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial"/>'+(b?'<w:b/>':'')+(italic?'<w:i/>':'')+'<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(t)+'</w:t></w:r>';
const paraRuns=(content,{line=240,after=0,before=0,align='left',indent=0,pageBreak=false,tabs=false}={})=>'<w:p><w:pPr>'+(pageBreak?'<w:pageBreakBefore/>':'')+'<w:spacing w:before="'+before+'" w:after="'+after+'" w:line="'+line+'" w:lineRule="exact"/><w:jc w:val="'+align+'"/>'+(indent?'<w:ind w:left="'+indent+'"/>':'')+(tabs?'<w:tabs><w:tab w:val="left" w:pos="2060"/></w:tabs>':'')+'</w:pPr>'+content+'</w:p>';
const para=(t,b=false,size=20,opt={})=>paraRuns(String(t??'').split('\n').map((s,i)=>(i?'<w:r><w:br/></w:r>':'')+run(s,b,size)).join(''),opt);
const field=(label,value,opt={})=>paraRuns(run(label+' ',false,20)+run(val(value),true,19),opt);
const paired=(l,v,l2,v2,opt={})=>paraRuns(run(l+' ',false,19)+run(val(v),true,18)+'<w:r><w:tab/></w:r>'+run(l2+' ',false,19)+run(val(v2),true,18),{...opt,tabs:true});
const border=(on=true)=>'<w:tcBorders>'+['top','left','bottom','right'].map(x=>'<w:'+x+' w:val="'+(on?'single':'nil')+'" w:sz="4" w:color="000000"/>').join('')+'</w:tcBorders>';
const tc=(content,width,{span=1,borders=true,merge='',dir='',center=false,pad=90}={})=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+(merge?'<w:vMerge'+(merge==='restart'?' w:val="restart"':'')+'/>':'')+border(borders)+'<w:tcMar><w:top w:w="70" w:type="dxa"/><w:left w:w="'+pad+'" w:type="dxa"/><w:bottom w:w="35" w:type="dxa"/><w:right w:w="'+pad+'" w:type="dxa"/></w:tcMar>'+(dir?'<w:textDirection w:val="'+dir+'"/>':'')+'<w:vAlign w:val="'+(center?'center':'top')+'"/></w:tcPr>'+content+'</w:tc>';
const tr=(cells,height)=>'<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="'+Math.round(height*20)+'" w:hRule="exact"/></w:trPr>'+cells.join('')+'</w:tr>';
const table=(grid,rs)=>'<w:tbl><w:tblPr><w:tblW w:w="'+grid.reduce((a,b)=>a+b,0)+'" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+grid.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+rs.join('')+'</w:tbl>';
const imageRun='<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="1120000" cy="770000"/><wp:docPr id="1" name="USM logo"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="procedure-logo.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1120000" cy="770000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
async function makeDOCX(d){
 d=printData(d);
 // Use the same line plan and validate all fixed-size fields before generating Word.
 const measure=makeCanvas(1).ctx;overlayHeader(measure,d);fieldLine(measure,d.signedBy,101,781.9,302,'Signed by');const plan=pagePlan(d,measure);const {bytes}=await getLogo();
 const header=table([2310,7410],[tr([tc('<w:p>'+imageRun+'</w:p>',2310,{borders:false,pad:80}),tc(para('HOSPITAL UNIVERSITI SAINS MALAYSIA',true,28,{line:322})+para('KAMPUS KESIHATAN, KUBANG KERIAN, KELANTAN',true,27,{line:322})+para('Tel: 09-767 3000',true,28,{line:322}),7410,{borders:false,pad:0})],67)]);
 const title=paraRuns(run('CATATAN PEMBEDAHAN (',true,24)+run('Operation sheet)',true,24,true),{line:293,indent:630});
 const L=4326,R=5394,F=L+R,SIDE=340;const sidebar=(first=false)=>tc(first?para('CATATAN PEMBEDAHAN',true,28,{align:'center'}):para(''),SIDE,{borders:false,merge:first?'restart':'continue',dir:first?'tbRl':'',center:true,pad:0});
 const left=field('WAD:',d.ward,{after:260})+field('UNIT:',d.unit,{after:140})+field('TARIKH PEMBEDAHAN:',datePrint(d.date),{after:180})+field('MASA MULA:',timePrint(d.start),{after:180})+field('MASA TAMAT:',timePrint(d.end));
 const right=field('NAMA:',d.name,{after:260})+paired('No. PEND:',d.rn,'No. K/P:',d.ic,{after:140})+paired('K/ETNIK:',d.race,'JANTINA:',d.sex,{after:180})+field('NO. TEL:',d.phone,{after:180})+field('ALAMAT:',d.address);
 const detail=para('OPERATIVE DETAILS:',false,20,{line:250})+para(plan[0].lines.join('\n'),false,19,{line:254});
 const first=table([L,R,SIDE],[
 tr([tc(left,L),tc(right,R),sidebar(true)],122.3),
 tr([tc(field('SURGEON:',d.surgeon),L),tc(field('ASSISTANTS:',d.assistants),R),sidebar()],20.5),
 tr([tc(field('ANAESTHETIST:',d.anaesthetist),F,{span:2}),sidebar()],20.5),
 tr([tc(field('PREOPERATIVE DIAGNOSIS / INDICATION:',d.diagnosis),F,{span:2}),sidebar()],32),
 tr([tc(field('OPERATION:',d.operation),F,{span:2}),sidebar()],32),
 tr([tc(detail,F,{span:2}),sidebar()],419.5),
 tr([tc(field('SPECIMEN:',d.specimen),F,{span:2}),sidebar()],21)
 ]);
 let body=header+title+first+para('RP131/03/2005 (P1)',true,20,{line:260,align:'right'});
 for(let i=1;i<plan.length;i++){
  const p=plan[i],last=i===plan.length-1;
  body+=para(i>1?'No. PEND: '+val(d.rn)+'  |  '+val(d.name)+'  |  Page '+(i+1)+' / '+plan.length:'',false,i>1?18:2,{line:i>1?178:168,pageBreak:true});
  body+=table([5330,4390],[tr([tc(para(p.heading,false,20,{line:254})+para(p.lines.join('\n'),false,19,{line:254}),9720,{span:2})],723.5),tr([tc(field('SURGEON:',p.kind===2||last?d.signedBy:''),5330),tc(para('SIGNATURE:',false,20),4390)],33.5)]);
 }
 return zip({
 '[Content_Types].xml':X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/_rels/document.xml.rels':X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/procedure-logo.jpg"/></Relationships>',
 'word/media/procedure-logo.jpg':bytes,
 'word/document.xml':X+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="700" w:right="800" w:bottom="600" w:left="804" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr></w:body></w:document>'
 });
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);}
function printPages(pages,win){const doc=win.document;doc.title='Catatan Pembedahan';const style=doc.createElement('style');style.textContent='@page{size:A4;margin:0}body{margin:0;background:white}img{display:block;width:210mm;height:297mm;object-fit:contain;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}';doc.head.append(style);const imgs=pages.map(c=>{const im=doc.createElement('img');im.src=c.toDataURL('image/png');doc.body.append(im);return im;});Promise.all(imgs.map(i=>i.decode())).then(()=>{if(!win.closed){win.focus();win.print();}}).catch(()=>win.close());}
root.APSProcedureExport={narrative,filename,renderPages,makePDF,makeDOCX,download,printPages,DOC};
})(window);
