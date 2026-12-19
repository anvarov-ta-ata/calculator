/* ATA DASHBOARD Studio. Local-only data processing; no sample production records. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),L=(r,e)=>window.atLang==='en'?e:r;
const MAX_ROWS=5000,MAX_COLS=100,MAX_FILE=10*1024*1024,MAX_XML=30*1024*1024;
const node=(tag,txt)=>{let n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
const option=(s,v,t)=>{let n=node('option',t);n.value=v;s.append(n);};
const blank=v=>v==null||typeof v!=='object'&&String(v).trim()==='';
const invalid=v=>v!==null&&typeof v==='object';
const scalar=v=>invalid(v)?'#FORMULA/ERROR':String(v??'');
const normalize=v=>scalar(v).trim();
const numeric=v=>{if(blank(v)||invalid(v))return NaN;let x=String(v).trim();if(/[\u00a0\u202f ]/.test(x)){if(!/^[+-]?\d{1,3}(?:[\u00a0\u202f ]\d{3})+(?:[.,]\d+)?(?:[eE][+-]?\d+)?$/.test(x))return NaN;x=x.replace(/[\u00a0\u202f ]/g,'');}x=x.replace(',','.');let n=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)?Number(x):NaN;return Number.isFinite(n)&&Math.abs(n)<=1e15?n:NaN;};
const finite=Number.isFinite,fmt=v=>v==null||typeof v==='number'&&!finite(v)?'—':typeof v==='number'?v.toLocaleString(window.atLang==='en'?'en-US':'ru-RU',{maximumFractionDigits:4}):String(v);
const today=()=>new Date().toISOString().slice(0,10);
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
// ATA CONTROL: user-defined screening thresholds, not automated process control.
const STATUS=[['ok','В пределах','Within limits'],['unknown','Нет данных','Insufficient data'],['warn','Отклонение','Deviation'],['crit','Критическое отклонение','Critical deviation']];
const statusName=n=>L(STATUS[n][1],STATUS[n][2]);
const keyOK=(n,h)=>Number.isInteger(n)&&n>=0&&n<h.length;
const bound=v=>blank(v)?null:numeric(v);
function compile(r,head){
 if(!keyOK(r.col,head))throw Error(L('Выберите показатель.','Select a metric.'));
 let b=['lo','hi','clo','chi'].map(k=>bound(r[k])),[lo,hi,clo,chi]=b;
 if(b.some(x=>x!==null&&!finite(x))||lo===null&&hi===null||lo!==null&&hi!==null&&lo>hi||clo!==null&&(lo===null||clo>=lo)||chi!==null&&(hi===null||chi<=hi))throw Error(L('Проверьте границы: критические должны быть строго за пределами обычных.','Check limits: critical limits must be strictly outside normal limits.'));
 return {...r,lo,hi,clo,chi,name:head[r.col]};
}
function evaluate(v,r){
 let n=numeric(v);if(!finite(n))return {status:1,n:null,delta:null,side:'missing'};
 let low=r.lo!==null&&n<r.lo,high=r.hi!==null&&n>r.hi;
 if(!low&&!high)return {status:0,n,delta:0,side:'within'};
 let critical=low&&r.clo!==null&&n<r.clo||high&&r.chi!==null&&n>r.chi;
 return {status:critical?3:2,n,delta:low?n-r.lo:n-r.hi,side:low?'below':'above'};
}
function analyze(rows,head,obj,rules){
 if(!keyOK(obj,head))throw Error(L('Выберите столбец объекта.','Select object column.'));
 if(!rules.length)throw Error(L('Добавьте правило.','Add a rule.'));
 let compiled=rules.map(r=>compile(r,head));
 if(compiled.some(r=>r.col===obj)||new Set(compiled.map(r=>r.col)).size!==compiled.length)throw Error(L('Каждый показатель должен быть уникальным и отличаться от объекта.','Metrics must be unique and different from object.'));
 let groups=new Map(),unidentified=0,checks=0,missing=0;
 for(let row of rows){
 let id=invalid(row.v[obj])?'':normalize(row.v[obj]);if(!id)unidentified++;
 let key=id?'id:'+id:'row:'+row.line;
 let g=groups.get(key)||{key,id,records:[],status:0,missing:0,alerts:0};
 let a=compiled.map(r=>({...evaluate(row.v[r.col],r),rule:r})),status=Math.max(...a.map(x=>x.status),id?0:1);
 g.status=Math.max(g.status,status);g.missing+=a.filter(x=>x.status===1).length;g.alerts+=a.filter(x=>x.status>=2).length;
 g.records.push({line:row.line,v:row.v,a,status});groups.set(key,g);checks+=a.length;missing+=a.filter(x=>x.status===1).length;
 }
 let list=[...groups.values()].sort((a,b)=>b.status-a.status||b.alerts-a.alerts||b.missing-a.missing||a.id.localeCompare(b.id,undefined,{numeric:true}));
 let counts=[0,0,0,0];list.forEach(g=>counts[g.status]++);
 return {list,counts,unidentified,checks,missing,compiled};
}
let sheets=[],head=[],rows=[],source='',sheetIndex=0,obj=-1,rules=[],result=null,query='',filter=-1,detail=null,page=0,ticket=0,busy=false;
const $c=id=>$(id),status=(r,e)=>$c('ctl_status').textContent=L(r,e);
const elem=(tag,cls,txt)=>{let x=node(tag,txt);x.className=cls||'';return x;};
function select(title,opts,value,fn){let l=node('label',title),s=node('select');opts.forEach(([k,t])=>option(s,String(k),t));s.value=String(value);s.onchange=()=>fn(s.value);l.append(s);return l;}
function field(title,value,fn,number=false){let l=node('label',title),x=node('input');x.type='text';if(number)x.inputMode='decimal';x.maxLength=100;x.value=value??'';x.oninput=()=>{fn(x.value);invalidate();};l.append(x);return l;}
function btn(title,fn){let b=elem('button','btn btn-outline ctl_small',title);b.type='button';b.onclick=fn;return b;}
function cols(){return [[-1,L('— выберите —','— select —')],...head.map((h,i)=>[i,col(i)+' · '+h])];}
function newRule(){return {col:-1,unit:'',lo:'',hi:'',clo:'',chi:''};}
function invalidate(){result=null;detail=null;page=0;renderResult();status('Настройки изменены. Нажмите «Проверить».','Settings changed. Press Check.');}
function renderEditor(){let root=$c('ctl_rules');root.replaceChildren();if(!head.length)return;
 root.append(select(L('Столбец объекта (скважина, куст, оборудование)','Object column (well, pad, equipment)'),cols(),obj,v=>{obj=+v;invalidate();}));
 rules.forEach((r,i)=>{let a=elem('div','ctl_rule'),g=elem('div','ctl_fields');
 a.append(node('h3',L('Правило ','Rule ')+(i+1)));
 g.append(select(L('Показатель','Metric'),cols(),r.col,v=>{r.col=+v;invalidate();}),field(L('Единица измерения','Unit'),r.unit,v=>r.unit=v),field(L('Нижняя граница нормы','Normal lower limit'),r.lo,v=>r.lo=v,true),field(L('Верхняя граница нормы','Normal upper limit'),r.hi,v=>r.hi=v,true),field(L('Критическая нижняя (необязательно)','Critical lower (optional)'),r.clo,v=>r.clo=v,true),field(L('Критическая верхняя (необязательно)','Critical upper (optional)'),r.chi,v=>r.chi=v,true));
 a.append(g,btn(L('Удалить правило','Remove rule'),()=>{rules.splice(i,1);invalidate();renderEditor();}));root.append(a);
 });
 $c('ctl_add').disabled=rules.length>=10;
}
function renderSource(){let s=$c('ctl_sheet');s.replaceChildren();sheets.forEach((x,i)=>option(s,String(i),x.name));s.value=String(sheetIndex);s.disabled=busy||!sheets.length;$c('ctl_file').disabled=busy;$c('ctl_setup').hidden=!head.length;$c('ctl_source').textContent=head.length?source+' · '+rows.length+' '+L('строк','rows'):'';renderEditor();renderResult();}
function clear(){head=[];rows=[];obj=-1;rules=[];result=null;detail=null;query='';filter=-1;page=0;}
async function chooseSheet(i){let t=++ticket;busy=true;sheetIndex=i;clear();renderSource();status('Чтение листа…','Reading sheet…');try{let raw=normalizeRows(await sheets[i].load());if(t!==ticket)return;head=raw[0].map((v,j)=>invalid(v)||blank(v)?L('Столбец ','Column ')+col(j):normalize(v));rows=raw.slice(1).map((v,j)=>({v,line:j+2})).filter(r=>r.v.some(v=>!blank(v)));if(!rows.length)throw Error();rules=[newRule()];status('Выберите объект и задайте границы.','Select object and enter limits.');}catch(e){if(t===ticket){clear();status('Лист не прочитан или не содержит данных.','Sheet unreadable or has no data.');}}finally{if(t===ticket){busy=false;renderSource();}}}
async function readFile(file){let t=++ticket;busy=true;clear();sheets=[];source='';renderSource();if(!file){busy=false;renderSource();return;}status('Чтение файла…','Reading file…');try{if(file.size>MAX_FILE)throw Error();let a;if(/\.xlsx$/i.test(file.name))a=await loadXlsx(await file.arrayBuffer());else if(/\.csv$/i.test(file.name))a=[{name:'CSV',load:async()=>parseCSV(await file.text())}];else throw Error();if(t!==ticket)return;sheets=a;source=file.name;await chooseSheet(0);}catch(e){if(t===ticket){busy=false;status('Файл не прочитан. Поддерживаются XLSX и CSV UTF-8 до 10 МБ.','Unreadable file. Supports XLSX and UTF-8 CSV up to 10 MB.');renderSource();}}finally{$c('ctl_file').value='';}}
function check(){try{result=analyze(rows,head,obj,rules);detail=null;page=0;filter=-1;query='';status('Проверка выполнена по заданным границам.','Check completed using specified limits.');renderResult();}catch(e){result=null;renderResult();$c('ctl_status').textContent=e.message;}}
const displayId=g=>g.id||L('Без объекта · строка ','No object · row ')+g.records[0].line;
function makeTable(headers,body){let t=node('table'),h=node('thead'),r=node('tr');headers.forEach(v=>r.append(node('th',v)));h.append(r);t.append(h);let b=node('tbody');body.forEach(arr=>{let row=node('tr');arr.forEach(v=>{let c=node('td');if(v&&typeof v==='object'&&v.tagName)c.append(v);else c.textContent=String(v??'');row.append(c);});b.append(row);});t.append(b);let w=elem('div','ctl_scroll');w.append(t);return w;}
const badge=n=>elem('span','ctl_badge ctl_'+STATUS[n][0],statusName(n));
function renderResult(){let root=$c('ctl_result');root.replaceChildren();$c('ctl_result').hidden=!result;if(!result)return;
 let k=elem('div','ctl_kpis');for(let i of [3,2,1,0]){let b=elem('button','ctl_kpi ctl_'+STATUS[i][0]);b.type='button';b.append(node('strong',result.counts[i]),node('span',statusName(i)));b.onclick=()=>{filter=filter===i?-1:i;page=0;detail=null;renderResult();};b.setAttribute('aria-pressed',String(filter===i));k.append(b);}root.append(k,node('p',L('Объектов/неопознанных записей: ','Objects/unidentified records: ')+result.list.length+' · '+L('Строк: ','Rows: ')+rows.length+' · '+L('Проверок без данных: ','Missing checks: ')+result.missing+'/'+result.checks+' · '+L('Строк без ID: ','Rows without ID: ')+result.unidentified));
 let bar=elem('div','ctl_bar');for(let i of [0,1,2,3]){let p=elem('span','ctl_'+STATUS[i][0]);p.style.width=(100*result.counts[i]/Math.max(1,result.list.length))+'%';bar.append(p);}root.append(bar);
 let a=elem('div','ctl_fields'),search=node('input');search.type='search';search.value=query;search.placeholder=L('Поиск объекта','Find object');search.onchange=()=>{query=search.value;page=0;detail=null;renderResult();};let sl=node('label',L('Поиск (Enter)','Search (Enter)'));sl.append(search);
 a.append(sl,select(L('Статус','Status'),[[-1,L('Все','All')],...STATUS.map((_,i)=>[i,statusName(i)])],filter,v=>{filter=+v;page=0;detail=null;renderResult();}));root.append(a);
 let list=result.list.filter(g=>(filter<0||g.status===filter)&&displayId(g).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),maxPage=Math.max(0,Math.ceil(list.length/50)-1);page=Math.min(page,maxPage);
 root.append(node('h3',L('Приоритеты проверки','Review priorities')),makeTable([L('Объект','Object'),L('Статус','Status'),L('Отклонений','Deviations'),L('Без данных','Missing'),L('Строк','Rows')],list.slice(page*50,page*50+50).map(g=>[btn(displayId(g),()=>{detail=g.key;renderResult();$c('ctl_detail')?.scrollIntoView?.({behavior:'smooth'});}),badge(g.status),g.alerts,g.missing,g.records.length])));
 let actions=elem('div','ctl_actions');actions.append(btn(L('Назад','Previous'),()=>{if(page>0){page--;renderResult();}}),node('span',(page+1)+' / '+(maxPage+1)+' · '+list.length),btn(L('Вперёд','Next'),()=>{if(page<maxPage){page++;renderResult();}}),btn(L('Excel: все результаты','Excel: all results'),exportXlsx));root.append(actions);
 let g=result.list.find(g=>g.key===detail);if(g){let d=elem('div','ctl_card');d.id='ctl_detail';d.append(node('h3',displayId(g)),btn(L('Закрыть','Close'),()=>{detail=null;renderResult();}),node('p',L('Отклонение от ближайшей границы нормы (в единицах показателя). Если данных нет, отклонение не вычисляется.','Deviation from nearest normal limit, in metric units. Missing data has no calculated deviation.')));
 let detailRows=g.records.flatMap(rec=>rec.a.map(x=>[rec.line,x.rule.name,fmt(x.n),x.rule.unit,fmt(x.rule.lo),fmt(x.rule.hi),fmt(x.delta),badge(x.status)]));
 d.append(makeTable([L('Строка','Row'),L('Показатель','Metric'),L('Факт','Actual'),L('Ед.','Unit'),L('Мин.','Min'),L('Макс.','Max'),L('Откл.','Deviation'),L('Статус','Status')],detailRows.slice(0,200)));if(detailRows.length>200)d.append(node('p',L('Первые 200 проверок. Все — в Excel.','First 200 checks. All in Excel.')));d.append(node('p',L('Сначала проверьте исходные данные, единицы и применимость границ. Для уточнения причин используйте диагностику или тренды.','First verify data, units and applicability of limits. Use diagnostics or trends to investigate causes.')),btn(L('ATA Диагностика','ATA Insight'),()=>window.ataOpenInsight()),btn(L('Тренд скважины','Well trend'),()=>nav('v_trend')),btn(L('Все расчёты','All calculations'),()=>nav('v_allcalcs')));root.append(d);}
}
function exportXlsx(){if(!result)return;try{let s=[['Object','Status','Records','Deviations','Missing checks'],...result.list.map(g=>[displayId(g),statusName(g.status),g.records.length,g.alerts,g.missing])],a=[['Object','Source row','Metric','Actual','Unit','Normal low','Normal high','Critical low','Critical high','Deviation','Status']],r=[['Metric','Unit','Normal low','Normal high','Critical low','Critical high'],...result.compiled.map(x=>[x.name,x.unit,x.lo,x.hi,x.clo,x.chi])];for(let g of result.list)for(let rec of g.records)for(let x of rec.a)a.push([displayId(g),rec.line,x.rule.name,x.n,x.rule.unit,x.rule.lo,x.rule.hi,x.rule.clo,x.rule.chi,x.delta,statusName(x.status)]);download(workbook([['Objects',s],['Checks',a],['Rules',r],['Source',[['Source row',...head],...rows.map(x=>[x.line,...x.v.map(scalar)])]]]),'ATA_CONTROL.xlsx');status('Отчёт сформирован.','Report created.');}catch(e){status('Не удалось создать Excel.','Cannot create Excel.');}}
const help=[
 ['Назначение','Purpose','Проверка загруженных записей по заданным вами пределам. Это не онлайн-телеметрия и не система управления оборудованием. Пороги должны соответствовать объекту, методике и единицам; универсальные нормативы не подставляются.','Review imported records against your own limits. This is not live telemetry or equipment control. Limits must match the object, procedure and units; no universal thresholds are assumed.'],
 ['Загрузка','Import','XLSX или CSV UTF-8 (до 10 МБ, 5000 строк данных, 100 столбцов). Первая строка — заголовки. Выберите лист, столбец объекта и до десяти числовых показателей. Формулы Excel предварительно замените значениями; пустое поле не равно нулю.','XLSX or UTF-8 CSV (up to 10 MB, 5000 data rows, 100 columns). First row headers. Select sheet, object column and up to ten numeric metrics. Replace Excel formulas with values; blanks are not zero.'],
 ['Границы и статусы','Limits and statuses','Введите хотя бы одну границу нормы для каждого показателя. Равенство границе не является её превышением. Критические границы необязательны, но должны лежать строго вне обычных. Например, без критической границы отклонение остаётся жёлтым. Красный статус означает только превышение установленного вами критического порога.','Enter at least one normal limit for each metric. Equality is not a breach. Critical limits are optional but must be strictly outside normal limits. Without a critical limit, deviation stays yellow. Red means only a breach of your specified critical limit.'],
 ['Приоритеты','Priorities','Все строки объекта учитываются совместно: красный выше жёлтого, затем неполные данные и зелёный. Если часть проверок пропущена при красном или жёлтом статусе, пропуски видны отдельно. Строки без ID учитываются отдельно. Один объект с несколькими датами получает худший статус за весь загруженный период, а не за последнюю дату. Для текущего состояния предварительно отберите актуальные записи.','All rows for an object are considered: red outranks yellow, then incomplete data and green. Missing checks are counted separately even for red/yellow objects. Records without ID are counted separately. Multiple dates use worst status across imported period, not latest date. Preselect current records for current status.'],
 ['Детализация и экспорт','Details and export','Нажмите на объект для просмотра фактических значений и отклонений. Отрицательное отклонение — ниже нижней границы, положительное — выше верхней. Показатели не сравниваются между собой по размеру отклонений в разных единицах. Excel содержит все результаты, правила и исходные строки. Файл обрабатывается в браузере; загрузка на сервер и сохранение исходных строк в localStorage не выполняются.','Select an object to inspect actual values and deviations. Negative means below lower limit, positive means above upper limit. Deviations in different units are not ranked by size. Excel includes all results, rules and source rows. File is processed in browser, not uploaded or saved in localStorage.']
];
function labels(){let map={ctl_back:['← МЕНЮ','← MENU'],ctl_title:['ATA КОНТРОЛЬ','ATA CONTROL'],ctl_intro:['Цифровой ситуационный центр · анализ загруженных данных','Digital situation center · imported data analysis'],ctl_help_label:['ⓘ Руководство по модулю','ⓘ Module guide'],ctl_file_label:['Таблица XLSX / CSV','XLSX / CSV table'],ctl_sheet_label:['Лист','Sheet'],ctl_add:['+ Правило','+ Rule'],ctl_check:['Проверить','Check'],ctl_clear:['Очистить данные','Clear data']};for(let id in map)$c(id).textContent=L(...map[id]);$c('nav_ata_control_label').replaceChildren(node('span','ATA'),node('br'),node('span',L('КОНТРОЛЬ','CONTROL')));let h=$c('ctl_help');h.replaceChildren();help.forEach(x=>h.append(node('h4',L(x[0],x[1])),node('p',L(x[2],x[3]))));renderSource();}
function init(){labels();$c('ctl_file').onchange=e=>readFile(e.target.files[0]);$c('ctl_sheet').onchange=e=>chooseSheet(+e.target.value);$c('ctl_add').onclick=()=>{if(rules.length<10){rules.push(newRule());invalidate();renderEditor();}};$c('ctl_check').onclick=check;$c('ctl_clear').onclick=()=>{ticket++;busy=false;clear();sheets=[];source='';$c('ctl_file').value='';status('Данные очищены.','Data cleared.');renderSource();};$c('ctl_back').onclick=()=>nav('dash');$c('lang_toggle_btn')?.addEventListener('click',()=>setTimeout(labels,0));if(window.MANUAL?.ru&&window.MANUAL?.en)for(let k of ['ru','en']){let en=k==='en';window.MANUAL[k].push({icon:'',title:en?'ATA CONTROL':'ATA КОНТРОЛЬ',body:help.map(x=>x[en?3:2])});}}
window.ataOpenControl=()=>{labels();nav('v_ata_control');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
