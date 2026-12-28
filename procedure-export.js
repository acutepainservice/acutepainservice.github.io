(function(root){
'use strict';
const ENC=new TextEncoder(), enc=s=>ENC.encode(s), DOC='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const xml=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const safe=s=>String(s||'').replace(/[\\/:*?"<>|\x00-\x1F]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'');
const datePrint=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return s||'';const [y,m,d]=s.split('-');return d+'-'+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m)-1]+'-'+y};
const timePrint=s=>String(s||'').replace(':','');
const val=s=>String(s??'').trim();
function filename(d){const clean=safe(d.operation)||'Procedure';return [safe(d.date),safe(d.name).slice(0,85),clean.slice(0,115)].join('_').slice(0,220);}
function rows(d){
 const row=(...cells)=>cells, cell=(label,text)=>({label,text:val(text)});
 const operations=d.blocks.map((b,i)=>[
   (d.blocks.length>1?(i+1)+') ':'')+b.title,
   ...b.details.filter(x=>val(x.value)).map(x=>x.label+': '+val(x.value)),
   val(b.technique)?'Technique / findings: '+val(b.technique):''
 ].filter(Boolean).join('\n')).join('\n\n');
 const details=[['IV MEDICATIONS GIVEN DURING PROCEDURE',d.iv],['MEDICATIONS INJECTED',d.injected],['LOCAL ANAESTHETIC INJECTED',d.local],['OPERATIVE DETAILS',operations],['Consent / time-out / preparation',d.prep],['Estimated blood loss',d.ebl],['Complications / tolerance',d.complications],['Pre-procedure pain score',d.prePain],['Post-procedure pain score',d.postPain]].filter(([,v])=>val(v));
 const part1=[
 row(cell('WAD',d.ward),cell('NAMA',d.name)),
 row(cell('UNIT',d.unit),cell('NO. PEND',d.rn)),
 row(cell('TARIKH PEMBEDAHAN',datePrint(d.date)),cell('NO. K/P',d.ic)),
 row(cell('MASA MULA',timePrint(d.start)),cell('K/ETNIK',d.race)),
 row(cell('MASA TAMAT',timePrint(d.end)),cell('JANTINA',d.sex)),
 row(cell('NO. TEL',d.phone),cell('ALAMAT',d.address)),
 row(cell('SURGEON',d.surgeon),cell('ASSISTANTS',d.assistants)),
 row(cell('ANAESTHETIST',d.anaesthetist)),
 row(cell('PREOPERATIVE DIAGNOSIS / INDICATION',d.diagnosis)),
 row(cell('OPERATION',d.operation)),
 ...details.map(([k,v])=>row(cell(k,v))),
 row(cell('SPECIMEN',d.specimen))
 ];
 const part2=[row(cell('POST OPERATIVE INSTRUCTION',d.instructions)),row(cell('SURGEON',d.surgeon),cell('SIGNATURE','__________________________'))];
 return [part1,part2];
}
let logoPromise;
function getLogo(){return logoPromise||=(async()=>{const r=await fetch('procedure-logo.jpg');if(!r.ok)throw Error('Operation-sheet logo unavailable; reload and retry.');const bytes=new Uint8Array(await r.arrayBuffer());const im=new Image();const u=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));try{await new Promise((res,rej)=>{im.onload=res;im.onerror=rej;im.src=u;});return {bytes,im};}finally{URL.revokeObjectURL(u);}})();}
function wrap(ctx,value,width){const lines=[];for(const para of String(value??'').split('\n')){if(!para){lines.push('');continue;}let line='';for(const word of para.split(/\s+/u)){let v=line?line+' '+word:word;if(ctx.measureText(v).width<=width){line=v;continue;}if(line){lines.push(line);line='';}
for(const char of Array.from(word)){if(ctx.measureText(line+char).width>width&&line){lines.push(line);line='';}line+=char;}}
lines.push(line);}return lines;}
async function renderPages(d){
 const {im}=await getLogo(), W=794,H=1123,M=48,R=746,inner=R-M,scale=2,limit=1060, pages=[];
 let canvas,ctx,y;
 function newPage(section,continuation=false){canvas=document.createElement('canvas');canvas.width=W*scale;canvas.height=H*scale;ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#121212';ctx.strokeStyle='#222';ctx.lineWidth=1;ctx.drawImage(im,M,37,115,80);ctx.font='bold 17px Arial';ctx.fillText('HOSPITAL UNIVERSITI SAINS MALAYSIA',M+132,59);ctx.font='bold 14px Arial';ctx.fillText('KAMPUS KESIHATAN, KUBANG KERIAN, KELANTAN',M+132,81);ctx.font='13px Arial';ctx.fillText('Tel: 09-767 3000',M+132,101);ctx.font='bold 15px Arial';ctx.fillText(section===1?'CATATAN PEMBEDAHAN (Operation sheet)':'POST OPERATIVE INSTRUCTION',M,135);if(continuation||section===2){ctx.font='11px Arial';const label=(continuation?'CONTINUED · ':'')+'RN '+d.rn+' · '+d.name;ctx.fillText(label,M,152,inner);}y=continuation||section===2?162:147;pages.push(canvas);}
 function font(bold){ctx.font=(bold?'bold ':'')+'12.5px Arial, sans-serif';}
 function drawRow(cells,section){let widths=cells.map(()=>inner/cells.length), positions=cells.map((c,i)=>{const w=widths[i]-20;font(true);const heads=wrap(ctx,c.label,w).map(t=>({t,b:true}));font(false);return [...heads,...wrap(ctx,c.text,w).map(t=>({t,b:false}))];});
 let off=0, n=Math.max(...positions.map(a=>a.length));
 while(off<n){
  let room=Math.floor((limit-y-10)/15);if(room<2){newPage(section,true);room=Math.floor((limit-y-10)/15);}
  // Keep short rows together instead of splitting a label from its value.
  if(n-off<=8&&n-off>room){newPage(section,true);room=Math.floor((limit-y-10)/15);}
  const count=Math.min(n-off,room), minH=cells[0].label==='POST OPERATIVE INSTRUCTION'&&off===0?180:0, h=Math.max(count*15+10,Math.min(minH,limit-y));
  cells.forEach((_,i)=>{const x=M+i*widths[i];ctx.strokeRect(x,y,widths[i],h);positions[i].slice(off,off+count).forEach(({t,b},j)=>{font(b);ctx.fillText(t,x+10,y+15+j*15);});});
  y+=h;off+=count;if(off<n)newPage(section,true);
 }
 }
 rows(d).forEach((rs,i)=>{newPage(i+1);rs.forEach(r=>drawRow(r,i+1));});
 pages.forEach((c,i)=>{let p=c.getContext('2d');p.font='11px Arial';p.fillStyle='#222';p.textAlign='right';p.fillText('RP131/03/2005 (P1)  ·  '+(i+1)+' / '+pages.length,R,1090);p.textAlign='left';});
 return pages;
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
const run=(t,b=false,size=20)=>'<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(b?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(t)+'</w:t></w:r>';
const para=(t,b=false,size=20)=>'<w:p><w:pPr><w:spacing w:after="15" w:line="220" w:lineRule="auto"/></w:pPr>'+String(t??'').split('\n').map((s,i)=>(i?'<w:r><w:br/></w:r>':'')+run(s,b,size)).join('')+'</w:p>';
const border='<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(x=>'<w:'+x+' w:val="single" w:sz="6" w:color="222222"/>').join('')+'</w:tblBorders>';
const tbl=rs=>'<w:tbl><w:tblPr><w:tblW w:w="10000" w:type="dxa"/><w:tblLayout w:type="fixed"/>'+border+'<w:tblCellMar><w:top w:w="35" w:type="dxa"/><w:bottom w:w="35" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="5000"/><w:gridCol w:w="5000"/></w:tblGrid>'+rs.map(r=>'<w:tr>'+r.map(c=>'<w:tc><w:tcPr><w:tcW w:w="'+(r.length===1?10000:5000)+'" w:type="dxa"/>'+(r.length===1?'<w:gridSpan w:val="2"/>':'')+'</w:tcPr>'+para(c.label,true)+para(c.text)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
const imageRun='<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="1050000" cy="732000"/><wp:docPr id="1" name="USM logo"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="procedure-logo.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1050000" cy="732000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
async function makeDOCX(d){const {bytes}=await getLogo();const heading='<w:p>'+imageRun+'<w:r><w:br/></w:r>'+run('HOSPITAL UNIVERSITI SAINS MALAYSIA',true,25)+'<w:r><w:br/></w:r>'+run('KAMPUS KESIHATAN, KUBANG KERIAN, KELANTAN',true,20)+'<w:r><w:br/></w:r>'+run('Tel: 09-767 3000')+'</w:p>';const [one,two]=rows(d);
 const body=heading+para('CATATAN PEMBEDAHAN (Operation sheet)',true,24)+tbl(one)+para('RP131/03/2005 (P1)',false,16)+'<w:p><w:r><w:br w:type="page"/></w:r></w:p>'+para('POST OPERATIVE INSTRUCTION',true,24)+para('RN '+d.rn+' · '+d.name)+tbl(two);
 return zip({
 '[Content_Types].xml':X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/_rels/document.xml.rels':X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/procedure-logo.jpg"/></Relationships>',
 'word/media/procedure-logo.jpg':bytes,
 'word/document.xml':X+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="680" w:right="953" w:bottom="680" w:left="953" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr></w:body></w:document>'
 });
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);}
function printPages(pages,win){const doc=win.document;doc.title='Catatan Pembedahan';const style=doc.createElement('style');style.textContent='@page{size:A4;margin:0}body{margin:0;background:white}img{display:block;width:210mm;height:297mm;object-fit:contain;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}';doc.head.append(style);const imgs=pages.map(c=>{const im=doc.createElement('img');im.src=c.toDataURL('image/png');doc.body.append(im);return im;});Promise.all(imgs.map(i=>i.decode())).then(()=>{if(!win.closed){win.focus();win.print();}}).catch(()=>win.close());}
root.APSProcedureExport={rows,filename,renderPages,makePDF,makeDOCX,download,printPages,DOC};
})(window);
