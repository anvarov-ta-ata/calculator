/* ATA BATCH — local spreadsheet processing, reuses the audited calculator functions. */
(()=>{
'use strict';
const $=id=>document.getElementById(id), L=(r,e)=>window.atLang==='en'?e:r, local=x=>typeof x==='object'&&x!==null?x[window.atLang==='en'?'en':'ru']||x.ru||x.en:x;
const MAX_ROWS=5000, MAX_COLS=100, MAX_FILE=10*1024*1024, MAX_XML=30*1024*1024;
const methods={
 direct:{bounds:{v:[0],t:[0,null,true]},note:['Стабильный расход в течение замера.','Steady flow during measurement.']},
 watercut:{bounds:{ql:[0,null,true],wc:[0,100],rho_oil:[0,null,true],rho_wat:[0,null,true]},note:['Объёмы и плотности при одинаковых условиях.','Volumes and densities at matching conditions.']},
 productivity:{bounds:{Q:[0,null,true],Pr:[0,null,true],Pwf:[0]},check:v=>v.Pr>v.Pwf,note:['Линейный индекс продуктивности, установившийся режим. Pr > Pwf.','Linear productivity index, steady conditions. Pr > Pwf.']},
 hydrostatic:{bounds:{rho:[0,null,true],h:[0,null,true]},note:['Однородная статическая жидкость; вводится вертикальная глубина.','Uniform static fluid; enter true vertical depth.']},
 velocity:{bounds:{Q:[0,null,true],D:[0,null,true]},note:['Средняя скорость в заполненной трубе; внутренний диаметр.','Mean velocity in a full pipe; internal diameter.']},
 pump_efficiency:{bounds:{kpd_nas:[0,100,true],kpd_ped:[0,100,true],kpd_kab:[0,100,true],kpd_trans:[0,100,true],kpd_chp:[0,100,true],P_gidro:[0,null,true]},note:['КПД компонентов при одном режиме. При отсутствии ЧРП введите 100%.','Component efficiencies at the same operating point. Enter 100% if no VFD.']},
 energy_consumption:{bounds:{P_active:[0,null,true],cos_fi:[0,1,true],hours:[0,24,true],days:[1],tariff:[0,null,true]},check:v=>Number.isInteger(v.days),note:['Активная постоянная мощность, часы работы за сутки, целое число суток и фактический тариф.','Constant active power, operating hours per day, whole days and actual tariff.']}
};
let sheets=[], rows=[], result=null, busy=false, currentLang='', fileVersion=0;
const method=()=>{const id=$('ab_method').value;return (window.calcs||[]).find(c=>c.id===id&&methods[id]&&c.fields.every(f=>Object.hasOwn(methods[id].bounds,f.id)));};
const status=(s,err=false)=>{const a=$('ab_status');a.textContent=s;a.classList.toggle('ab_error',err);};
function node(tag,txt){let a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;return a;}
function option(select,value,txt){let a=node('option',txt);a.value=value;select.append(a);}
function clearResult(){result=null;$('ab_result').replaceChildren();$('ab_export').disabled=true;}
const norm=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
function labels(){
 const m=window.atLang==='en'?'en':'ru';if(currentLang===m)return;currentLang=m;
 const words={nav_ata_batch_label:['ATA\nПАКЕТНЫЕ','ATA\nBATCH'],ab_back:['← МЕНЮ','← MENU'],ab_title:['ATA ПАКЕТНЫЕ РАСЧЁТЫ','ATA BATCH'],ab_intro:['Один расчёт сразу для множества объектов.','One calculation for many assets.'],ab_method_label:['Методика','Method'],ab_template:['Скачать шаблон Excel','Download Excel template'],ab_file_label:['Excel (.xlsx) или CSV','Excel (.xlsx) or CSV'],ab_sheet_label:['Лист','Sheet'],ab_maps_title:['Соответствие столбцов','Column mapping'],ab_run:['Рассчитать таблицу','Calculate table'],ab_export:['Скачать результаты Excel','Download results in Excel'],ab_clear:['Очистить','Clear'],ab_help_title:['ⓘ Пояснения','ⓘ Instructions'],ab_help:['Выберите методику, скачайте шаблон либо загрузите свою таблицу. Первая строка — заголовки; каждый объект — отдельная строка. Укажите соответствие столбцов и проверьте единицы. Пустые значения и формулы Excel не подставляются; ошибки отмечаются по строкам. До 5 000 строк, 100 столбцов и 10 МБ на файл. Данные не отправляются на сервер. Расчёт выполняется существующей методикой ATA; контрольные примеры не заменяют аттестацию методики или проверку допустимого режима оборудования.','Choose a method, download a template or upload your table. First row = headers; one asset per row. Map columns and verify units. Missing values and Excel formulas are not substituted; errors are marked per row. Up to 5,000 rows, 100 columns and 10 MB per file. No data are sent to a server. Uses the existing ATA method; numerical checks do not certify a method or establish equipment operating limits.']};
 for(const [id,v] of Object.entries(words))$(id).textContent=L(...v);
 let sel=$('ab_method'),old=sel.value;sel.replaceChildren();for(const id of Object.keys(methods)){let c=(window.calcs||[]).find(x=>x.id===id);if(c&&c.fields.every(f=>Object.hasOwn(methods[id].bounds,f.id)))option(sel,id,local(c.title));}
 if([...sel.options].some(o=>o.value===old))sel.value=old;
 buildMapping();clearResult();
}
function buildMapping(){
 const c=method(), root=$('ab_mapping');root.replaceChildren();$('ab_note').textContent=c?L(...methods[c.id].note):L('Методика недоступна','Method unavailable');
 $('ab_template').disabled=!c||busy;$('ab_run').disabled=!c||!rows.length||busy;
 if(!c||!rows.length){$('ab_maps').hidden=true;return;} $('ab_maps').hidden=false;
 const header=rows[0], used=new Set();
 function map(id,title,aliases,optional=false){
  const lab=node('label',title),select=node('select');select.id='ab_col_'+id;option(select,'',optional?L('Не задан (номер строки)','Not set (row number)'):L('Выберите столбец','Choose column'));
  header.forEach((v,i)=>option(select,String(i),String(i+1)+' · '+(v||L('(без названия)','(unnamed)'))));
  let i=header.findIndex((v,j)=>!used.has(j)&&aliases.some(x=>norm(x)===norm(v)));if(i>=0){select.value=String(i);used.add(i);}
  select.addEventListener('change',clearResult);lab.append(select);root.append(lab);
 }
 map('object',L('Объект / скважина (необязательно)','Asset / well (optional)'),['object','объект','скважина','well','well id','номер скважины'],true);
 for(const f of c.fields)map(f.id,local(f.label),[f.id,local(f.label),f.label.ru,f.label.en,f.id+' · '+local(f.label),f.id+' · '+f.label.ru,f.id+' · '+f.label.en]);
}
function numeric(raw){
 if(raw==null||typeof raw==='object')return NaN;let s=String(raw).trim().replace(/[\u00a0\u202f ]/g,'').replace(',','.');
 return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)?Number(s):NaN;
}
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
function normalizeRows(r){if(!r.length||!r[0].some(v=>typeof v!=='object'&&String(v??'').trim()))throw Error('headers');let width=r.reduce((n,x)=>Math.max(n,x.length),0);return r.map(a=>Array.from({length:width},(_,i)=>a[i]??''));}
async function selectSheet(){
 const version=fileVersion;busy=true;$('ab_run').disabled=true;clearResult();rows=[];
 try{let s=sheets[Number($('ab_sheet').value)],r=normalizeRows(await s.load());if(version!==fileVersion)return;rows=r;status(L('Загружено строк: ','Rows loaded: ')+(rows.length-1));}
 catch(e){if(version===fileVersion)status(L('Не удалось открыть таблицу. Проверьте формат, заголовки и ограничения.','Could not open table. Check format, headers and limits.'),true);}
 finally{if(version===fileVersion){busy=false;buildMapping();}}
}
async function readFile(file){
 const version=++fileVersion;rows=[];sheets=[];clearResult();$('ab_sheet_wrap').hidden=true;busy=true;buildMapping();
 if(!file){busy=false;buildMapping();return;}
 status(L('Чтение файла…','Reading file…'));
 try{if(file.size>MAX_FILE)throw Error('file limit');let list;
 if(/\.csv$/i.test(file.name)){let buf=await file.arrayBuffer(),a=new TextDecoder('utf-8',{fatal:true});let s;try{s=a.decode(buf)}catch(_){s=new TextDecoder('windows-1251').decode(buf);}list=[{name:file.name,load:async()=>parseCSV(s)}];}
 else if(/\.xlsx$/i.test(file.name))list=await loadXlsx(await file.arrayBuffer());else throw Error('format');
 if(version!==fileVersion)return;sheets=list;let el=$('ab_sheet');el.replaceChildren();list.forEach((s,i)=>option(el,String(i),s.name));$('ab_sheet_wrap').hidden=list.length<2;await selectSheet();
 }catch(e){if(version===fileVersion){busy=false;buildMapping();status(L('Файл недоступен. Используйте .xlsx или CSV до 10 МБ. Для старого браузера — CSV.','File unavailable. Use .xlsx or CSV up to 10 MB. For older browsers use CSV.'),true);}}
}
function valueCell(raw){let s=String(raw??'').trim();let m=s.match(/^([+-]?(?:\d[\d \u00a0]*)(?:[.,]\d+)?)(?:\s*([^\d].*))?$/);if(!m)return {value:s,unit:''};let n=numeric(m[1]);return Number.isFinite(n)?{value:n,unit:(m[2]||'').trim()}:{value:s,unit:''};}
function run(){
 let c=method();if(!c||!rows.length||busy)return;clearResult();
 const mapping=c.fields.map(f=>[$('ab_col_'+f.id).value,f]),obj=$('ab_col_object').value, chosen=mapping.map(x=>x[0]);
 if(chosen.some(x=>x==='')||new Set(chosen).size!==chosen.length||chosen.includes(obj)){status(L('Выберите разные столбцы для каждого параметра.','Map each parameter to a different column.'),true);return;}
 const data=[],cols=new Map(),cfg=methods[c.id];let ok=0,bad=0;
 if(typeof lang!=='undefined')lang=window.atLang==='en'?'en':'ru';
 for(let i=1;i<rows.length;i++){
  const row=rows[i];if(!row.some(x=>typeof x==='object'||String(x??'').trim()))continue;let vals={},errors=[];
  for(const [col,f] of mapping){let v=numeric(row[Number(col)]),b=cfg.bounds[f.id];vals[f.id]=v;if(!Number.isFinite(v)||(b[2]?v<=b[0]:v<b[0])||(b[1]!=null&&v>b[1]))errors.push(local(f.label));}
  let name=obj===''?String(i+1):row[Number(obj)],record={i:i+1,name:typeof name==='object'?'':String(name??''),inputs:mapping.map(([col])=>typeof row[+col]==='object'?'#FORMULA/ERROR':row[+col]),values:new Map(),error:''};
  if(typeof name==='object')errors.push(L('Объект','Asset'));
  if(!errors.length&&cfg.check&&!cfg.check(vals))errors.push(L('Условия применимости','Method conditions'));
  if(errors.length)record.error=L('Проверьте: ','Check: ')+errors.join('; ');
  else try{
   let raw=c.calc(Object.fromEntries(Object.entries(vals).map(([k,v])=>[k,String(v)])));if(!Array.isArray(raw))throw Error();
   let occurrence=new Map(),temp=[];
   for(let pair of raw){if(!Array.isArray(pair))continue;let [key,v]=pair,keyText=String(local(key)||'').trim();if(!keyText||/^[─━]/.test(keyText)||v===''||v==null)continue;let a=valueCell(local(v));
    if(/NaN|Infinity|неверн|некоррект|недопуст|invalid|input check|проверка данных|ошибка|error/i.test(keyText+' '+a.value))throw Error();
    if(typeof a.value!=='number')continue; // numerical outcomes only, not heuristic recommendations
    if(c.id==='energy_consumption')keyText=keyText.replace(/за \d+ сут|for \d+ days/i,L('за период','for period'));
    let base=keyText+(a.unit?' ('+a.unit+')':''),k=(occurrence.get(base)||0)+1;occurrence.set(base,k);let label=base+(k>1?' #'+k:'');temp.push([label,a.value]);
   }
   if(!temp.length)throw Error();for(let [key,v] of temp){cols.set(key,key);record.values.set(key,v);}
  }catch(e){record.error=L('Расчёт не выполнен: проверьте исходные данные.','Calculation failed: check inputs.');}
  if(record.error)bad++;else ok++;data.push(record);
 }
 const headers=[L('Строка','Row'),L('Объект','Asset'),...c.fields.map(f=>L('Ввод: ','Input: ')+local(f.label)),L('Статус','Status'),...cols.keys()];
 const output=[headers,...data.map(r=>[r.i,r.name,...r.inputs.map(x=>{let n=numeric(x);return Number.isFinite(n)?n:String(x??'');}),r.error||'OK',...Array.from(cols.keys(),k=>r.values.get(k)??'')])];
 result={output,method:local(c.title)};status(L('Обработано: ','Processed: ')+data.length+' · '+L('Успешно: ','OK: ')+ok+' · '+L('Ошибки: ','Errors: ')+bad);$('ab_export').disabled=!data.length;
 let root=$('ab_result'),wrap=node('div'),table=node('table');wrap.className='ab_scroll';let thead=node('thead'),tr=node('tr');headers.forEach(h=>tr.append(node('th',h)));thead.append(tr);table.append(thead);let body=node('tbody');
 output.slice(1,51).forEach((a,i)=>{let r=node('tr');if(data[i].error)r.className='ab_error';a.forEach(v=>r.append(node('td',v)));body.append(r);});table.append(body);wrap.append(table);root.append(wrap);if(data.length>50)root.append(node('p',L('Предпросмотр первых 50 строк. В Excel будут все строки.','Preview of first 50 rows. Excel contains all rows.')));
}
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
function workbook(table,meta){
 const xmlns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const sheet=rows=>'<worksheet xmlns="'+xmlns+'"><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{let ref=col(j)+(i+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';
 return zipWrite({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':'<workbook xmlns="'+xmlns+'" xmlns:r="'+rel+'"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/><sheet name="Info" sheetId="2" r:id="rId2"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':sheet(table),'xl/worksheets/sheet2.xml':sheet(meta)});
}
function download(blob,name){let url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function template(){let c=method();if(!c)return;download(workbook([[L('Объект','Asset'),...c.fields.map(f=>f.id+' · '+local(f.label))]],[[L('Методика','Method'),local(c.title)],[L('Условия','Conditions'),L(...methods[c.id].note)],[L('Заполнение','Instructions'),L('Заполняйте лист Data; одна строка на объект. Не оставляйте параметры пустыми.','Fill Data sheet; one row per asset. Do not leave parameters blank.')]]),'ATA_BATCH_'+c.id+'_template.xlsx');}
function reset(){fileVersion++;busy=false;sheets=[];rows=[];$('ab_file').value='';$('ab_sheet_wrap').hidden=true;clearResult();buildMapping();status('');}
function init(){
 $('ab_method').addEventListener('change',()=>{clearResult();buildMapping();});$('ab_file').addEventListener('change',e=>readFile(e.target.files[0]));$('ab_sheet').addEventListener('change',selectSheet);$('ab_run').onclick=run;$('ab_template').onclick=template;$('ab_clear').onclick=reset;$('ab_export').onclick=()=>{if(result)download(workbook(result.output,[[L('Методика','Method'),result.method],[L('Условия','Conditions'),L(...methods[method().id].note)],[L('Примечание','Note'),L('Числовые результаты из существующей методики ATA, с её округлением. Контрольные примеры не заменяют аттестацию методики.','Numerical outputs from the existing ATA method, with its rounding. Numerical checks do not certify the method.')]]),'ATA_BATCH_results.xlsx');};
 labels();let langButton=$('lang_toggle_btn');if(langButton)langButton.addEventListener('click',()=>setTimeout(labels,0));
 if(window.MANUAL?.ru&&window.MANUAL?.en){window.MANUAL.ru.push({icon:'',title:'ATA ПАКЕТНЫЕ РАСЧЁТЫ',body:['Загрузите Excel (.xlsx) или CSV, выберите методику и сопоставьте столбцы с параметрами. Единицы указаны в названиях полей.','Шаблон Excel содержит заголовки, лист Info и условия применимости. Одна строка соответствует одному объекту.','Ошибочные или пустые значения не заменяются автоматически. Формулы Excel нужно предварительно заменить значениями. Выгрузка содержит все обработанные строки и числовые результаты.','До 5000 строк; данные обрабатываются локально.']});window.MANUAL.en.push({icon:'',title:'ATA BATCH',body:['Upload an Excel (.xlsx) or CSV file, choose the method and map columns to input fields. Check units.','The Excel template has header columns and an Info sheet with method conditions. One row per asset.','Missing/invalid inputs are never replaced. Replace Excel formulas with values before loading. Export includes processed rows and numerical results.','Up to 5000 rows; data is processed locally.']});}
}
window.ataOpenBatch=()=>{labels();nav('v_ata_batch');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
