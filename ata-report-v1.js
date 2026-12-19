/* ATA REPORT — local period reporting. No network or generated production data. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),L=(r,e)=>window.atLang==='en'?e:r;
const MAX_ROWS=5000,MAX_COLS=100,MAX_FILE=10*1024*1024,MAX_XML=30*1024*1024;
const node=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
const option=(s,v,t)=>{const n=node('option',t);n.value=v;s.append(n);};
const blank=v=>v==null||typeof v!=='object'&&String(v).trim()==='';
const invalid=v=>v!==null&&typeof v==='object';
const scalar=v=>invalid(v)?'#FORMULA/ERROR':String(v??'');
const normalize=v=>scalar(v).trim();
const numeric=v=>{if(blank(v)||invalid(v))return NaN;let x=String(v).trim().replace(/[\u00a0\u202f ]/g,'').replace(',','.');return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)?Number(x):NaN;};
const F=[
 ['id','Объект / скважина','Asset / well'],
 ['oil_plan','План нефти, т','Oil plan, t'],
 ['oil_fact','Факт нефти, т','Actual oil, t'],
 ['liquid','Жидкость, м³','Liquid, m³'],
 ['water','Вода, м³','Water, m³'],
 ['downtime','Простой, ч','Downtime, h'],
 ['energy','Энергия, кВт·ч','Energy, kWh'],
 ['note','Примечание','Note']
];
const show=v=>v==null?'—':typeof v==='number'?v.toLocaleString(window.atLang==='en'?'en-US':'ru-RU',{maximumFractionDigits:4}):String(v);
const msg={
 key:['Нет корректного идентификатора','Missing or invalid asset ID'],
 dup:['Повтор идентификатора; строка исключена','Duplicate ID; row excluded'],
 num:['Некорректное или отрицательное число','Invalid or negative value'],
 hours:['Простой больше длительности периода','Downtime exceeds period'],
 water:['Вода больше жидкости; пара исключена','Water exceeds liquid; pair excluded'],
 note:['Некорректное примечание','Invalid note']
};
let manual=[Array(8).fill('')],sheets=[],raw=[],map=Array(8).fill(''),result=null,sourceName='',ticket=0,busy=false;
function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');let lines=text.split(/\r?\n/,1)[0],sep=[';','\t',','].sort((a,b)=>{const count=s=>{let n=0,q=false;for(let ch of lines){if(ch==='"')q=!q;else if(!q&&ch===s)n++;}return n;};return count(b)-count(a)})[0];
 let out=[], row=[], field='',quoted=false;
 function cell(){row.push(field);field='';if(row.length>MAX_COLS)throw Error('columns');}
 function line(){cell();out.push(row);row=[];if(out.length>MAX_ROWS+1)throw Error('rows');}
 for(let i=0;i<text.length;i++){let ch=text[i];
 if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
 else if(ch==='"'&&!field)quoted=true;
 else if(ch===sep)cell();
 else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;line();}
 else field+=ch;
 }if(quoted)throw Error('CSV quotes');if(field||row.length)line();return out;
}
const utf8=new TextDecoder('utf-8'), encoder=new TextEncoder();
function xml(s){if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('XML');let d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('XML');return d;}
const tags=(d,t)=>Array.from(d.getElementsByTagNameNS('*',t));
function path(base,p){let parts=(p.startsWith('/')?p.slice(1):base+'/'+p).split('/'),out=[];for(let x of parts){if(x==='..')out.pop();else if(x&&x!=='.')out.push(x);}return out.join('/');}
function zipRead(buffer){
 let bytes=new Uint8Array(buffer),dv=new DataView(buffer),u16=p=>dv.getUint16(p,true),u32=p=>dv.getUint32(p,true),end=-1;
 for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break;}
 if(end<0||u16(end+4)||u16(end+6))throw Error('ZIP');let count=u16(end+10),off=u32(end+16),entries=new Map();if(count>3000||off>=end)throw Error('ZIP');
 for(let i=0;i<count;i++){if(off+46>end||u32(off)!==0x02014b50)throw Error('ZIP index');let size=u32(off+24),comp=u32(off+20),n=u16(off+28),ext=u16(off+30),com=u16(off+32),pos=u32(off+42),flags=u16(off+8),method=u16(off+10),name=utf8.decode(bytes.subarray(off+46,off+46+n));entries.set(name,{size,comp,pos,flags,method});off+=46+n+ext+com;}
 let totalRead=0;
 return async name=>{let e=entries.get(name);if(!e)throw Error('Missing '+name);totalRead+=e.size;if(e.size>MAX_XML||totalRead>MAX_XML*2||e.flags&1||e.pos+30>bytes.length||u32(e.pos)!==0x04034b50)throw Error('ZIP limit');let start=e.pos+30+u16(e.pos+26)+u16(e.pos+28);if(start+e.comp>bytes.length)throw Error('ZIP data');let a=bytes.subarray(start,start+e.comp);
 if(e.method===0){if(a.length!==e.size)throw Error('ZIP length');return utf8.decode(a);}
 if(e.method!==8||typeof DecompressionStream==='undefined')throw Error('ZIP compression');
 const reader=new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],length=0;
 try{while(true){let {done,value}=await reader.read();if(done)break;length+=value.length;if(length>e.size||length>MAX_XML)throw Error('ZIP size');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
 if(length!==e.size)throw Error('ZIP size');return await new Blob(parts).text();
 };
}
async function loadXlsx(buffer){
 const read=zipRead(buffer),wb=xml(await read('xl/workbook.xml')),rels=xml(await read('xl/_rels/workbook.xml.rels'));
 const rel=new Map(tags(rels,'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 let ss=[];const sr=tags(rels,'Relationship').find(r=>(r.getAttribute('Type')||'').endsWith('/sharedStrings'));
 if(sr)ss=tags(xml(await read(path('xl',sr.getAttribute('Target')))),'si').map(t=>tags(t,'t').map(n=>n.textContent).join(''));
 let list=tags(wb,'sheet').filter(s=>s.getAttribute('state')!=='hidden'&&s.getAttribute('state')!=='veryHidden').map(s=>({name:s.getAttribute('name'),target:rel.get(s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'))})).filter(s=>s.target);
 if(!list.length)throw Error('No sheets');
 return list.map(s=>{let cache;return {name:s.name,load:async()=>{if(cache)return cache;let doc=xml(await read(path('xl',s.target))),r=[];
 for(let el of tags(doc,'row')){
 let rn=Number(el.getAttribute('r'))||r.length+1;if(rn<1||rn>MAX_ROWS+1)throw Error('rows');let arr=[];
 for(let c of tags(el,'c')){
 let a=(c.getAttribute('r')||'').match(/^([A-Z]+)\d+$/),i=0;if(!a)continue;for(let ch of a[1])i=i*26+ch.charCodeAt(0)-64;i--;let t=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent??'',f=tags(c,'f').length>0;
 if(i>=MAX_COLS){if(v||f||t==='inlineStr')throw Error('columns');continue;}
 arr[i]=f||t==='e'||t==='b'||t==='d'?{invalid:true}:t==='s'?ss[Number(v)]??'':t==='inlineStr'?tags(c,'t').map(n=>n.textContent).join(''):v;
 }r[rn-1]=arr;
 }return cache=Array.from(r,a=>a||[]);}};});
}
function normalizeRows(r){if(!r.length||!r[0].some(v=>typeof v!=='object'&&String(v??'').trim()))throw Error('headers');if(r.some(row=>row.some(v=>!invalid(v)&&String(v??'').length>32767)))throw Error('cell length');let width=r.reduce((n,x)=>Math.max(n,x.length),0);return r.map(a=>Array.from({length:width},(_,i)=>a[i]??''));}

const escape=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function col(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
function zipWrite(files){
 let chunks=[],central=[],offset=0,size=0;const crcTable=Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
 const crc=b=>{let c=-1;for(let x of b)c=(c>>>8)^crcTable[(c^x)&255];return (c^-1)>>>0;};
 const arr=n=>new Uint8Array(n),set=(b,p,v,w=4)=>{let d=new DataView(b.buffer);w===2?d.setUint16(p,v,true):d.setUint32(p,v,true);};
 for(let [name,s] of Object.entries(files)){let n=encoder.encode(name),data=encoder.encode(s),c=crc(data),h=arr(30),d=arr(46);
 set(h,0,0x04034b50);set(h,4,20,2);set(h,14,c);set(h,18,data.length);set(h,22,data.length);set(h,26,n.length,2);
 set(d,0,0x02014b50);set(d,4,20,2);set(d,6,20,2);set(d,16,c);set(d,20,data.length);set(d,24,data.length);set(d,28,n.length,2);set(d,42,offset);
 chunks.push(h,n,data);central.push(d,n);offset+=h.length+n.length+data.length;size+=d.length+n.length;
 }let e=arr(22),count=Object.keys(files).length;set(e,0,0x06054b50);set(e,8,count,2);set(e,10,count,2);set(e,12,size);set(e,16,offset);return new Blob([...chunks,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

function workbook(tables){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',rels='http://schemas.openxmlformats.org/package/2006/relationships';
 const files={};
 files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+tables.map((t,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']='<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tables.map(([name],i)=>'<sheet name="'+escape(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="'+rels+'">'+tables.map((t,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>';
 tables.forEach(([,rows],i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']='<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>{let ref=col(k)+(j+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';});
 return zipWrite(files);
}
function download(blob,name){let url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function calculate(rows,hours){
 const active=rows.filter(x=>x.values.some(v=>!blank(v))),counts=new Map(),issues=[],details=[];
 for(const a of active){let id=a.values[0];if(!blank(id)&&!invalid(id)){let k=normalize(id);counts.set(k,(counts.get(k)||0)+1);}}
 let totals=Array(6).fill(null),coverage=Array(6).fill(0),pairs={oil:[0,0,0],water:[0,0,0],energy:[0,0,0]},included=0;
 for(const a of active){
  const v=a.values,id=normalize(v[0]),valid=Array(8).fill(null),codes=[];
  const issue=(field,code)=>{issues.push([a.line,id,F[field][0],scalar(v[field]),code]);codes.push(code+':'+F[field][0]);};
  if(blank(v[0])||invalid(v[0]))issue(0,'key');else if(counts.get(id)>1)issue(0,'dup');
  else{
   included++;valid[0]=id;
   for(let j=1;j<=6;j++){if(blank(v[j]))continue;let n=numeric(v[j]);if(!Number.isFinite(n)||n<0||n>1e15)issue(j,'num');else if(j===5&&n>hours)issue(j,'hours');else valid[j]=n;}
   if(valid[3]!=null&&valid[4]!=null&&valid[4]>valid[3]){issue(4,'water');valid[3]=valid[4]=null;}
   if(invalid(v[7]))issue(7,'note');else valid[7]=scalar(v[7]);
   for(let j=1;j<=6;j++)if(valid[j]!=null){totals[j-1]=(totals[j-1]??0)+valid[j];coverage[j-1]++;}
   for(const [name,i,j] of [['oil',1,2],['water',3,4],['energy',3,6]])if(valid[i]!=null&&valid[j]!=null){let p=pairs[name];p[0]+=valid[i];p[1]+=valid[j];p[2]++;}
  }
  details.push({line:a.line,raw:v.map(scalar),valid,codes});
 }
 return {total:active.length,included,totals,coverage,pairs,details,issues};
}
function dirty(){result=null;$('ar_output').hidden=true;$('ar_status').textContent='';}
function control(tag,id,value){let n=node(tag);n.id=id;if(value!==undefined)n.value=value;return n;}
function renderManual(){const root=$('ar_manual_rows');root.replaceChildren();manual.forEach((v,i)=>{const card=node('div');card.className='ar_row';let head=node('div');head.className='ar_rowhead';head.append(node('b',L('Объект ','Asset ')+(i+1)));let del=node('button',L('Удалить','Remove'));del.className='btn btn-outline ar_small';del.type='button';del.onclick=()=>{manual.splice(i,1);if(!manual.length)manual.push(Array(8).fill(''));dirty();renderManual();};head.append(del);card.append(head);let grid=node('div');grid.className='ar_grid';F.forEach((f,j)=>{let label=node('label',L(f[1],f[2])),inp=node('input');inp.value=v[j];inp.type='text';if(j>0&&j<7)inp.inputMode='decimal';inp.oninput=()=>{v[j]=inp.value;dirty();};label.append(inp);grid.append(label);});card.append(grid);root.append(card);});$('ar_add').disabled=manual.length>=50;}
function renderMap(){const root=$('ar_mapping');root.replaceChildren();if(!raw.length)return;F.forEach((f,j)=>{let label=node('label',L(f[1],f[2])),s=node('select');option(s,'',L('— не выбран —','— not mapped —'));raw[0].forEach((v,i)=>option(s,String(i),col(i)+' · '+normalize(v)));s.value=map[j];s.onchange=()=>{map[j]=s.value;dirty();};label.append(s);root.append(label);});}
function autoMap(){map=F.map(f=>{let matches=raw[0].map((v,i)=>[normalize(v).toLowerCase(),i]).filter(([v])=>[f[0],f[1].toLowerCase(),f[2].toLowerCase()].includes(v));return matches.length===1?String(matches[0][1]):'';});}
function sourceMode(){let imp=$('ar_mode').value==='import';$('ar_manual').hidden=imp;$('ar_import').hidden=!imp;dirty();}
async function chooseSheet(index){const t=++ticket;busy=true;raw=[];map=Array(8).fill('');renderMap();dirty();$('ar_run').disabled=true;try{const rows=normalizeRows(await sheets[index].load());if(t!==ticket)return;raw=rows;autoMap();renderMap();$('ar_file_status').textContent=L('Строк данных: ','Data rows: ')+Math.max(0,rows.length-1);}catch(e){if(t===ticket)$('ar_file_status').textContent=L('Не удалось прочитать лист. Проверьте заголовок и ограничения.','Cannot read the sheet. Check headers and limits.');}finally{if(t===ticket){busy=false;$('ar_run').disabled=false;}}}
async function readFile(file){const t=++ticket;dirty();raw=[];map=Array(8).fill('');sheets=[];renderMap();$('ar_sheet').replaceChildren();sourceName='';if(!file){busy=false;$('ar_run').disabled=false;$('ar_file_status').textContent='';return;}busy=true;$('ar_run').disabled=true;$('ar_file_status').textContent=L('Чтение файла…','Reading file…');try{if(file.size>MAX_FILE)throw Error('size');let list;if(/\.xlsx$/i.test(file.name))list=await loadXlsx(await file.arrayBuffer());else if(/\.csv$/i.test(file.name))list=[{name:'CSV',load:async()=>parseCSV(await file.text())}];else throw Error('format');if(t!==ticket)return;sheets=list;sourceName=file.name;list.forEach((s,i)=>option($('ar_sheet'),String(i),s.name));await chooseSheet(0);}catch(e){if(t===ticket){busy=false;$('ar_run').disabled=false;$('ar_file_status').textContent=L('Файл не прочитан. Поддерживаются XLSX и CSV UTF-8 до 10 МБ.','Cannot read file. Use XLSX or UTF-8 CSV up to 10 MB.');}}}
function metricRows(r){const p=r.pairs.oil,w=r.pairs.water,e=r.pairs.energy;let a=F.slice(1,7).map((f,i)=>[L(f[1],f[2]),r.totals[i],r.coverage[i]]);a.push([L('План сопоставимых объектов, т','Matched plan, t'),p[2]?p[0]:null,p[2]],[L('Факт сопоставимых объектов, т','Matched actual, t'),p[2]?p[1]:null,p[2]],[L('Отклонение нефти, т','Oil variance, t'),p[2]?p[1]-p[0]:null,p[2]],[L('Выполнение плана, %','Plan achievement, %'),p[0]>0?100*p[1]/p[0]:null,p[2]],[L('Обводнённость, %','Water cut, %'),w[0]>0?100*w[1]/w[0]:null,w[2]],[L('Удельная энергия, кВт·ч/м³','Energy intensity, kWh/m³'),e[0]>0?e[1]/e[0]:null,e[2]]);return a;}
function run(){dirty();const daily=$('ar_period').value==='daily',h=daily?24:numeric($('ar_hours').value),date=$('ar_date').value,time=$('ar_time').value;if(!date||!time||!Number.isFinite(h)||h<1||h>24){$('ar_status').textContent=L('Укажите дату, время начала и длительность 1–24 ч.','Enter date, start time and duration of 1–24 h.');return;}let imp=$('ar_mode').value==='import',rows;if(imp){let used=map.filter(v=>v!=='');if(busy||!raw.length||map[0]===''||new Set(used).size!==used.length){$('ar_status').textContent=L('Выберите лист, идентификатор и уникальные столбцы.','Select a sheet, ID and distinct columns.');return;}rows=raw.slice(1).map((r,i)=>({line:i+2,values:map.map(v=>v===''?'':r[+v]??'')}));}else rows=manual.map((v,i)=>({line:i+1,values:v.slice()}));const r=calculate(rows,h);if(!r.total){$('ar_status').textContent=L('Нет заполненных строк.','No populated rows.');return;}result={...r,meta:{date,time,h,daily,area:$('ar_area').value,author:$('ar_author').value,note:$('ar_note').value,source:imp?sourceName+' / '+sheets[+$('ar_sheet').value]?.name:'manual'}};renderOutput();}
function makeTable(headers,rows){let t=node('table'),thead=node('thead'),tr=node('tr');headers.forEach(v=>tr.append(node('th',v)));thead.append(tr);t.append(thead);let body=node('tbody');rows.forEach(row=>{let tr=node('tr');row.forEach((v,i)=>tr.append(node('td',show(v))));body.append(tr);});t.append(body);return t;}
function renderOutput(){if(!result)return;let r=result,summary=$('ar_summary'),issues=$('ar_issues');summary.replaceChildren(node('p',L('Строк: ','Rows: ')+r.total+L(' · объектов учтено: ',' · assets included: ')+r.included+L(' · ошибок: ',' · issues: ')+r.issues.length),makeTable([L('Показатель','Metric'),L('Значение','Value'),L('Объектов','Assets')],metricRows(r)));issues.replaceChildren();if(r.issues.length){issues.append(node('p',L('Показаны первые 100 ошибок; полный перечень в XLSX.','First 100 issues shown; all included in XLSX.')),makeTable([L('Строка','Row'),L('Объект','Asset'),L('Поле','Field'),L('Причина','Reason')],r.issues.slice(0,100).map(([line,id,f,v,k])=>[line,id,L(...F.find(x=>x[0]===f).slice(1)),L(...msg[k])])));}$('ar_output').hidden=false;}
function exportReport(){if(!result)return;let r=result,m=r.meta;let summary=[['ATA REPORT'],['Date',m.date],['Start',m.time],['Duration, h',m.h],['Period',m.daily?'Daily':'Shift'],['Area',m.area],['Author',m.author],['Source',m.source==='manual'?'Manual':m.source],['Notes',m.note],['Input rows',r.total],['Included assets',r.included],['Issues',r.issues.length],[],[L('Показатель','Metric'),L('Значение','Value'),L('Объектов','Assets')],...metricRows(r)];let details=[['Source row',...F.map(f=>f[0]+'_input'),...F.map(f=>f[0]+'_accepted'),'Issues'],...r.details.map(d=>[d.line,...d.raw,...d.valid,d.codes.join('; ')])];let issues=[['Row','Asset','Field','Input','Reason'],...r.issues.map(a=>[...a.slice(0,4),L(...msg[a[4]])])];download(workbook([['Summary',summary],['Details',details],['Issues',issues]]),'ATA_REPORT_'+m.date+'.xlsx');}
function template(){download(workbook([['Data',[F.map(f=>f[0])]],['Info',F.map(f=>[f[0],f[1],f[2]]).concat([['Units','Итоги за период, не суточные дебиты','Period totals, not daily rates']])]]),'ATA_REPORT_template.xlsx');}
function syncPeriod(){$('ar_hours').disabled=$('ar_period').value==='daily';if($('ar_hours').disabled)$('ar_hours').value='24';dirty();}
const help=[
 ['Назначение и период','Purpose and period','Суточная или сменная сводка. Укажите дату и время начала, продолжительность смены от 1 до 24 ч либо сутки (24 ч). Все объёмы, массы и энергия — накопленные за один и тот же период, не дебиты в сутки. Если учёт ведётся на разных уровнях (скважины и кусты), не смешивайте их во избежание двойного учёта.','Create a daily or shift report. Enter period start and duration (1–24 hours); daily is 24 hours. Volumes, mass and energy must be totals over the same period, not daily rates. Avoid mixing asset hierarchy levels to prevent double counting.'],
 ['Ввод и импорт','Input and import','Введите до 50 объектов вручную или загрузите XLSX/CSV UTF-8 (до 10 МБ, 5000 строк, 100 столбцов). Первая строка — заголовки. Выберите лист и соответствие столбцов; шаблон можно скачать. Идентификатор обязателен и уникален (например, КП-скважина). Формулы Excel нужно заменить рассчитанными значениями, старый XLS не поддерживается.','Enter up to 50 assets manually or import XLSX/UTF-8 CSV (10 MB, 5000 rows, 100 columns). Row 1 is the header. Choose sheet and column mapping or use the template. IDs must be unique. Paste formula results as values; legacy XLS is unsupported.'],
 ['Контроль и ограничения','Validation and limits','Пустое поле не считается нулём. Дубликаты и строки без ключа исключаются целиком; неверные числовые поля исключаются отдельно. Если вода больше жидкости, обе величины исключаются. Простой больше длительности периода не учитывается. Число объектов рядом с итогом — охват данных, не количество всех скважин.','Blank does not mean zero. Duplicate or missing IDs exclude the entire row; invalid numeric values exclude only that field. Water greater than liquid excludes both values. Downtime greater than period is excluded. Asset counts show coverage, not total inventory.'],
 ['Как читать показатели','Reading metrics','Итог простоя — сумма скважино-часов, не длительность остановки предприятия. Отклонение нефти = факт − план только по объектам с обеими величинами; выполнение = факт / план × 100% при положительном суммарном плане. Обводнённость = Σ воды / Σ жидкости × 100%; удельная энергия = Σ энергии / Σ жидкости, только для парных значений и ненулевого знаменателя. Объёмы воды и жидкости должны быть сопоставимы по условиям измерения.','Downtime totals are asset-hours, not facility elapsed downtime. Oil variance = actual − plan on paired records; achievement = actual / plan × 100% with positive total plan. Water cut = Σ water / Σ liquid × 100%; energy intensity = Σ energy / Σ liquid, using paired data and a positive denominator. Volumes must have comparable measurement conditions.'],
 ['Пример и экспорт','Example and export','Если по двум объектам план 10 и 20 т, факт 9 и 24 т, итог отклонения +3 т, выполнение 110%. Для жидкости 100 и 300 м³, воды 20 и 150 м³ обводнённость 42,5%, а не среднее процентов. XLSX: Summary — сводка, Details — исходные и принятые значения, Issues — ошибки. Данные не отправляются на сервер и не сохраняются после перезагрузки.','For two assets, plan 10 and 20 t and actual 9 and 24 t yield +3 t and 110% achievement. Liquid 100 and 300 m³ with water 20 and 150 m³ gives 42.5%, not the mean of percentages. XLSX has Summary, Details and Issues sheets. Data stays in the browser and is lost on reload.']
];
function labels(){let words={nav_ata_report_label:['ATA\nОТЧЁТЫ','ATA\nREPORT'],ar_back:['← МЕНЮ','← MENU'],ar_title:['ATA ОТЧЁТЫ','ATA REPORT'],ar_intro:['Суточная и сменная производственная отчётность','Daily and shift production reporting'],ar_period_label:['Период','Period'],ar_daily:['Сутки (24 ч)','Daily (24 h)'],ar_shift:['Смена','Shift'],ar_date_label:['Дата начала','Start date'],ar_time_label:['Время начала','Start time'],ar_hours_label:['Длительность, ч','Duration, h'],ar_area_label:['Месторождение / подразделение','Field / unit'],ar_author_label:['Составитель','Prepared by'],ar_mode_label:['Источник данных','Data source'],ar_man_opt:['Ручной ввод','Manual entry'],ar_imp_opt:['Импорт XLSX / CSV','Import XLSX / CSV'],ar_add:['+ Объект','+ Asset'],ar_template:['Скачать шаблон XLSX','Download XLSX template'],ar_sheet_label:['Лист','Sheet'],ar_note_label:['Примечание к отчёту','Report notes'],ar_run:['СФОРМИРОВАТЬ ОТЧЁТ','GENERATE REPORT'],ar_export:['Скачать отчёт XLSX','Download XLSX report'],ar_help_title:['ⓘ Пояснение к отчётам','ⓘ Reporting guide']};Object.entries(words).forEach(([id,v])=>$(id).textContent=L(...v));let h=$('ar_help');h.replaceChildren();help.forEach(a=>h.append(node('h4',L(a[0],a[1])),node('p',L(a[2],a[3]))));renderManual();renderMap();if(result)renderOutput();}
function init(){let n=new Date();$('ar_date').value=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');$('ar_time').value='00:00';$('ar_hours').value='24';$('ar_period').onchange=syncPeriod;$('ar_mode').onchange=sourceMode;$('ar_add').onclick=()=>{if(manual.length<50){manual.push(Array(8).fill(''));dirty();renderManual();}};$('ar_file').onchange=e=>readFile(e.target.files[0]);$('ar_sheet').onchange=e=>chooseSheet(+e.target.value);$('ar_template').onclick=template;$('ar_run').onclick=run;$('ar_export').onclick=exportReport;for(let id of ['ar_date','ar_time','ar_hours','ar_area','ar_author','ar_note'])$(id).oninput=dirty;labels();syncPeriod();sourceMode();$('lang_toggle_btn')?.addEventListener('click',()=>setTimeout(labels,0));if(window.MANUAL?.ru&&window.MANUAL?.en)for(let k of ['ru','en'])window.MANUAL[k].push({icon:'',title:k==='en'?'ATA REPORT':'ATA ОТЧЁТЫ',body:help.map(a=>a[k==='en'?3:2])});}
window.ataOpenReport=()=>{labels();nav('v_ata_report');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
