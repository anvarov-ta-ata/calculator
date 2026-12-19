/* ATA DATA — local two-table reconciliation; no network or changes to input files. */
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
const numeric=v=>{if(blank(v)||invalid(v))return NaN;let x=String(v).trim().replace(/[\u00a0\u202f ]/g,'').replace(',','.');return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)?Number(x):NaN;};
const headerName=(rows,i)=>String(i+1)+' · '+(normalize(rows[0]?.[i])||L('(без названия)','(unnamed)'));
const heads=rows=>rows[0]||[];
const newSide=()=>({version:0,sheets:[],rows:[],name:'',busy:false,sheet:0});
let sides={a:newSide(),b:newSide()},keys=[{a:'',b:''}],fields=[{a:'',b:'',type:'text',tol:'0'}],result=null,currentLang='';
const reasons={
 missing_key:['Пустой ключ','Missing key'],invalid_key:['Некорректный ключ','Invalid key'],duplicate:['Дубликат ключа','Duplicate key'],ambiguous:['Ключ неоднозначен в другой таблице','Ambiguous key in other table'],
 only_a:['Только в таблице A','Only in table A'],only_b:['Только в таблице B','Only in table B'],same:['Совпадает','Match'],different:['Расхождение','Difference'],missing_a:['Пусто в A','Missing in A'],missing_b:['Пусто в B','Missing in B'],missing_both:['Пусто в обеих','Missing in both'],invalid:['Формула или ошибка Excel','Excel formula or error'],not_number:['Не числовое значение','Non-numeric input'],overflow:['Числовая разность неопределённа','Numerical difference undefined']};
const labelStatus=k=>L(...reasons[k]);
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
function group(rows,keyCols){
 let map=new Map(),bad=[],count=0;
 for(let i=1;i<rows.length;i++){
  const row=rows[i];if(row.every(blank))continue;count++;
  const raw=keyCols.map(c=>row[c]), vals=raw.map(normalize),rep=vals.length===1?vals[0]:JSON.stringify(vals),item={row,i:i+1,key:rep,parts:vals};
  if(raw.some(invalid)){bad.push({...item,status:'invalid_key'});continue;}
  if(raw.some(blank)){bad.push({...item,status:'missing_key'});continue;}
  const token=JSON.stringify(vals);if(!map.has(token))map.set(token,[]);map.get(token).push(item);
 }
 return {map,bad,count};
}
function compareValue(a,b,p){
 if(invalid(a)||invalid(b))return {status:'invalid',a:scalar(a),b:scalar(b)};
 if(blank(a)||blank(b))return {status:blank(a)&&blank(b)?'missing_both':blank(a)?'missing_a':'missing_b',a:scalar(a),b:scalar(b)};
 if(p.type==='text')return {status:normalize(a)===normalize(b)?'same':'different',a:scalar(a),b:scalar(b)};
 let x=numeric(a),y=numeric(b);if(!Number.isFinite(x)||!Number.isFinite(y))return {status:'not_number',a:scalar(a),b:scalar(b)};
 let delta=y-x;if(!Number.isFinite(delta))return {status:'overflow',a:x,b:y};
 let pct=x===0?null:delta/Math.abs(x)*100;
 const gap=Math.abs(delta)-p.tol,rounding=p.tol>0?Math.min(Number.EPSILON*Math.max(Math.abs(x),Math.abs(y),p.tol)*2,p.tol*1e-9):0;
 return {status:gap<=rounding?'same':'different',a:x,b:y,delta,pct:Number.isFinite(pct)?pct:null};
}
function reconcile(A,B,K,P){
 const a=group(A,K.map(k=>+k.a)),b=group(B,K.map(k=>+k.b)),quality=[],checks=[];
 const stats={rowsA:a.count,rowsB:b.count,matched:0,matchedSame:0,matchedDiff:0,matchedIncomplete:0,onlyA:0,onlyB:0,duplicateRowsA:0,duplicateRowsB:0,ambiguousA:0,ambiguousB:0,badA:a.bad.length,badB:b.bad.length,sameCells:0,diffCells:0,unknownCells:0};
 for(const [side,g] of [['A',a],['B',b]])for(const item of g.bad)quality.push({side,...item});
 const tokens=new Set([...a.map.keys(),...b.map.keys()]);
 for(const token of tokens){
  const aa=a.map.get(token)||[],bb=b.map.get(token)||[];
  if(aa.length>1||bb.length>1){
   for(const [side,list] of [['A',aa],['B',bb]])for(const item of list){let dup=list.length>1;quality.push({side,...item,status:dup?'duplicate':'ambiguous'});stats[(dup?'duplicateRows':'ambiguous')+side]++;}
   continue;
  }
  if(!aa.length||!bb.length){
   const side=aa.length?'A':'B',item=(aa[0]||bb[0]);quality.push({side,...item,status:aa.length?'only_a':'only_b'});stats['only'+side]++;continue;
  }
  const x=aa[0],y=bb[0];stats.matched++;let diff=false,unknown=false;
  for(let j=0;j<P.length;j++){
   const p=P[j],r=compareValue(x.row[+p.a],y.row[+p.b],p);
   checks.push({key:x.key,parts:x.parts,rowA:x.i,rowB:y.i,pair:j,...r});
   if(r.status==='same')stats.sameCells++;
   else if(r.status==='different'){stats.diffCells++;diff=true;}
   else{stats.unknownCells++;unknown=true;}
  }
  if(diff)stats.matchedDiff++;else if(unknown)stats.matchedIncomplete++;else stats.matchedSame++;
 }
 return {stats,quality,checks};
}
function status(s,err=false){let a=$('ad_status');a.textContent=s;a.classList.toggle('ad_error',err);}
function loaded(side,msg,err=false){let a=$('ad_file_status_'+side);a.textContent=msg;a.classList.toggle('ad_error',err);}
const ready=()=>sides.a.rows.length>0&&sides.b.rows.length>0&&!sides.a.busy&&!sides.b.busy;
function clearResult(){result=null;$('ad_summary').replaceChildren();$('ad_result').replaceChildren();$('ad_filter_wrap').hidden=true;$('ad_export').disabled=true;status('');}
function uniqueMatch(rows,head){let matches=heads(rows).map((v,i)=>[normalize(v).toLowerCase(),i]).filter(([x])=>x&&x===normalize(head).toLowerCase());return matches.length===1?String(matches[0][1]):'';}
function autoMap(){
 keys=[{a:'',b:''}];fields=[{a:'',b:'',type:'text',tol:'0'}];
 if(!ready())return;
 const A=sides.a.rows,B=sides.b.rows;
 const possible=['скважина','номер скважины','well','well id','объект','object','asset','id'];
 for(const h of possible){let a=uniqueMatch(A,h),b=uniqueMatch(B,h);if(a!==''&&b!==''){keys=[{a,b}];break;}}
}
function updateButtons(){
 $('ad_mapping_card').hidden=!ready();$('ad_run').disabled=!ready();
 $('ad_add_key').disabled=keys.length>=3;$('ad_add_field').disabled=fields.length>=10;
}
function makeSelect(parent,title,side,value,onchange){
 const lab=node('label',title),s=node('select');option(s,'',L('Выберите столбец','Choose column'));
 heads(sides[side].rows).forEach((_,i)=>option(s,String(i),headerName(sides[side].rows,i)));
 s.value=value;s.addEventListener('change',()=>{onchange(s.value);clearResult();});lab.append(s);parent.append(lab);return s;
}
function makeButton(parent,caption,onClick,disabled=false){let b=node('button',caption);b.type='button';b.className='btn btn-outline ad_action';b.disabled=disabled;b.onclick=onClick;parent.append(b);return b;}
function renderMapping(){
 updateButtons();const kr=$('ad_keys'),fr=$('ad_fields');kr.replaceChildren();fr.replaceChildren();if(!ready())return;
 keys.forEach((k,i)=>{let box=node('div');box.className='ad_pair';box.append(node('h4',L('Ключ ','Key ')+(i+1)));let g=node('div');g.className='ad_grid';makeSelect(g,'A', 'a',k.a,v=>k.a=v);makeSelect(g,'B','b',k.b,v=>k.b=v);box.append(g);if(keys.length>1)makeButton(box,L('Убрать ключ','Remove key'),()=>{keys.splice(i,1);clearResult();renderMapping();});kr.append(box);});
 fields.forEach((f,i)=>{let box=node('div');box.className='ad_pair';box.append(node('h4',L('Показатель ','Field ')+(i+1)));let g=node('div');g.className='ad_grid';makeSelect(g,'A','a',f.a,v=>f.a=v);makeSelect(g,'B','b',f.b,v=>f.b=v);
 let label=node('label',L('Режим сравнения','Comparison mode')),s=node('select');option(s,'text',L('Текст','Text'));option(s,'number',L('Число','Number'));s.value=f.type;s.onchange=()=>{f.type=s.value;clearResult();renderMapping();};label.append(s);g.append(label);
 if(f.type==='number'){let l=node('label',L('Допуск, абсолютный (в ед. поля)','Absolute tolerance (field units)')),v=node('input');v.type='text';v.inputMode='decimal';v.value=f.tol;v.setAttribute('aria-label',L('Допуск','Tolerance'));v.oninput=()=>{f.tol=v.value;clearResult();};l.append(v);g.append(l);}
 box.append(g);if(fields.length>1)makeButton(box,L('Убрать показатель','Remove field'),()=>{fields.splice(i,1);clearResult();renderMapping();});fr.append(box);});
}
function suggestFields(){
 if(!ready())return;const A=sides.a.rows,B=sides.b.rows,existingA=new Set(keys.map(k=>k.a)),existingB=new Set(keys.map(k=>k.b)),out=[];
 for(let i=0;i<heads(A).length&&out.length<10;i++){
  let h=A[0][i],a=String(i),b=uniqueMatch(B,h);
  if(!normalize(h)||uniqueMatch(A,h)!==a||b===''||existingA.has(a)||existingB.has(b))continue;
  out.push({a,b,type:'text',tol:'0'});
 }
 if(!out.length){status(L('Одинаковые уникальные заголовки не найдены. Укажите показатели вручную.','No unique matching headers found. Map fields manually.'),true);return;}
 fields=out;clearResult();renderMapping();
}
async function selectSheet(side){
 let st=sides[side],v=++st.version;st.busy=true;st.rows=[];clearResult();renderMapping();loaded(side,L('Чтение листа…','Reading sheet…'));
 try{const item=st.sheets[st.sheet],r=normalizeRows(await item.load());if(v!==st.version)return;st.rows=r;
 const n=r.slice(1).filter(x=>!x.every(blank)).length;loaded(side,L('Строк данных: ','Data rows: ')+n+' · '+heads(r).length+L(' столбцов',' columns'));}
 catch(e){if(v===st.version)loaded(side,L('Не удалось прочитать лист. Проверьте заголовки и ограничения.','Unable to read sheet. Check headers and limits.'),true);}
 finally{if(v===st.version){st.busy=false;autoMap();renderMapping();}}
}
async function readFile(side,file){
 let st=sides[side],v=++st.version;st.sheets=[];st.rows=[];st.sheet=0;st.name=file?.name||'';st.busy=!!file;$('ad_sheet_wrap_'+side).hidden=true;clearResult();renderMapping();
 if(!file){loaded(side,'');return;}
 loaded(side,L('Чтение файла…','Reading file…'));
 try{
  if(file.size>MAX_FILE)throw Error('limit');let list;
  if(/\.csv$/i.test(file.name)){let buf=await file.arrayBuffer(),a=new TextDecoder('utf-8',{fatal:true}),s;try{s=a.decode(buf)}catch(_){s=new TextDecoder('windows-1251').decode(buf);}list=[{name:file.name,load:async()=>parseCSV(s)}];}
  else if(/\.xlsx$/i.test(file.name))list=await loadXlsx(await file.arrayBuffer());else throw Error('format');
  if(v!==st.version)return;st.sheets=list;let el=$('ad_sheet_'+side);el.replaceChildren();list.forEach((s,i)=>option(el,String(i),s.name));$('ad_sheet_wrap_'+side).hidden=list.length<2;await selectSheet(side);
 }catch(e){if(v===st.version){st.busy=false;loaded(side,L('Не удалось загрузить файл. Выберите .xlsx или CSV до 10 МБ. Для старого браузера используйте CSV.','Cannot load file. Choose .xlsx or CSV up to 10 MB. Use CSV in older browsers.'),true);renderMapping();}}
}
function validConfig(){
 const chosen=[...keys,...fields];for(const k of ['a','b']){let values=chosen.map(v=>v[k]);if(values.some(v=>v===''||!Number.isInteger(+v)||+v<0||+v>=heads(sides[k].rows).length)||new Set(values).size!==values.length)return false;}
 return fields.every(f=>f.type==='text'||(Number.isFinite(numeric(f.tol))&&numeric(f.tol)>=0));
}
function compare(){
 clearResult();if(!ready()||!validConfig()){status(L('Выберите отдельные столбцы для каждого ключа и показателя в обеих таблицах. Допуск должен быть числом не меньше нуля.','Map distinct columns for each key and field in both tables. Tolerance must be a nonnegative number.'),true);return;}
 const P=fields.map(f=>({...f,tol:f.type==='number'?numeric(f.tol):0})),K=keys.map(k=>({...k}));
 const r=reconcile(sides.a.rows,sides.b.rows,K,P);result={...r,K,P,files:{a:sides.a.name,b:sides.b.name},sheetNames:{a:sides.a.sheets[sides.a.sheet]?.name,b:sides.b.sheets[sides.b.sheet]?.name},headersA:heads(sides.a.rows).slice(),headersB:heads(sides.b.rows).slice()};
 renderResults();$('ad_export').disabled=false;
}
const statsLabels={
 rowsA:['Строк в A','Rows in A'],rowsB:['Строк в B','Rows in B'],matched:['Однозначно сопоставлено объектов','Unique matched assets'],
 matchedSame:['Без расхождений','Fully matching'],matchedDiff:['С расхождениями','With differences'],matchedIncomplete:['Без расхождений, но есть непроверенные поля','No differences but incomplete checks'],
 onlyA:['Только в A','Only in A'],onlyB:['Только в B','Only in B'],duplicateRowsA:['Строки-дубликаты в A','Duplicate rows in A'],duplicateRowsB:['Строки-дубликаты в B','Duplicate rows in B'],
 ambiguousA:['Исключено в A из-за дубля в B','Excluded in A due to duplicate in B'],ambiguousB:['Исключено в B из-за дубля в A','Excluded in B due to duplicate in A'],badA:['Пустой/некорректный ключ A','Missing/invalid key A'],badB:['Пустой/некорректный ключ B','Missing/invalid key B'],
 sameCells:['Совпавшие значения','Matching values'],diffCells:['Расхождения значений','Value differences'],unknownCells:['Непроверенные значения','Unverifiable values']};
function pairLabel(r,j){let p=r.P[j];return normalize(r.headersA[+p.a])+' ↔ '+normalize(r.headersB[+p.b]);}
const checkHeader=()=>[L('Ключ','Key'),L('Строка A','Row A'),L('Строка B','Row B'),L('Показатель A ↔ B','Field A ↔ B'),L('Значение A','Value A'),L('Значение B','Value B'),L('B − A','B − A'),L('Δ / |A|, %','Δ / |A|, %'),L('Статус','Status')];
function checkRow(r,x){return [x.key,x.rowA,x.rowB,pairLabel(r,x.pair),x.a,x.b,x.delta??'',x.pct??'',labelStatus(x.status)];}
const qualityHeader=()=>[L('Таблица','Table'),L('Строка','Row'),L('Ключ','Key'),L('Причина','Reason')];
const qualityRow=x=>[x.side,x.i,x.key,labelStatus(x.status)];
function display(v){return String(v??'');}
function renderTable(root,headers,rows,styles){
 let wrap=node('div');wrap.className='ad_scroll';let table=node('table'),h=node('thead'),tr=node('tr');headers.forEach(v=>tr.append(node('th',v)));h.append(tr);table.append(h);let body=node('tbody');
 rows.forEach((row,i)=>{let tr=node('tr');if(styles?.[i])tr.className=styles[i];row.forEach(v=>{let td=node('td',display(v));td.title=display(v);tr.append(td);});body.append(tr);});table.append(body);wrap.append(table);root.append(wrap);
}
function renderResults(){
 if(!result)return;let r=result,s=$('ad_summary');s.replaceChildren();
 for(const k of Object.keys(statsLabels)){let line=node('div');line.className='ad_stat';line.append(node('span',L(...statsLabels[k])),node('strong',r.stats[k]));s.append(line);}
 $('ad_filter_wrap').hidden=false;renderPreview();
 status(L('Сравнение завершено. Проверьте расхождения, пустые поля и дубликаты.','Comparison complete. Review differences, missing values and duplicates.'));
}
function renderPreview(){
 if(!result)return;let r=result,root=$('ad_result');root.replaceChildren();let f=$('ad_filter').value;
 let check=f==='all'?r.checks:f==='diff'?r.checks.filter(x=>x.status==='different'):f==='unknown'?r.checks.filter(x=>!['same','different'].includes(x.status)):f==='issues'?[]:r.checks.filter(x=>x.status!=='same');
 if(f!=='issues'){
 root.append(node('h4',L('Проверка значений: ','Value checks: ')+check.length));
 if(check.length)renderTable(root,checkHeader(),check.slice(0,100).map(x=>checkRow(r,x)),check.slice(0,100).map(x=>x.status==='same'?'':x.status==='different'?'ad_diff':'ad_error'));else root.append(node('p',L('Нет записей по фильтру.','No records for this filter.')));
 }
 if(['issues','all','problems'].includes(f)){
 root.append(node('h4',L('Проблемы ключей и отсутствующие объекты: ','Key issues and unmatched assets: ')+r.quality.length));
 if(r.quality.length)renderTable(root,qualityHeader(),r.quality.slice(0,100).map(qualityRow),r.quality.slice(0,100).map(()=> 'ad_error'));
 }
 root.append(node('p',L('Предпросмотр: до 100 строк в каждой таблице. Excel содержит полный отчёт независимо от фильтра.','Preview: up to 100 rows per table. Excel contains the full report regardless of filter.')));
}
function exportResult(){
 if(!result)return;let r=result;
 const summary=[[L('Показатель','Metric'),L('Значение','Value')],[L('Файл A','File A'),r.files.a],[L('Лист A','Sheet A'),r.sheetNames.a||''],[L('Файл B','File B'),r.files.b],[L('Лист B','Sheet B'),r.sheetNames.b||''],...Object.keys(statsLabels).map(k=>[L(...statsLabels[k]),r.stats[k]]),[],[L('Ключ A','Key A'),L('Ключ B','Key B')],...r.K.map(k=>[headerName([r.headersA],+k.a),headerName([r.headersB],+k.b)]),[],[L('Поле A','Field A'),L('Поле B','Field B'),L('Режим','Mode'),L('Допуск','Tolerance')],...r.P.map(p=>[headerName([r.headersA],+p.a),headerName([r.headersB],+p.b),p.type==='number'?L('Число','Number'):L('Текст','Text'),p.type==='number'?p.tol:'']),[],[L('Правила','Rules'),L('Ключи: точное совпадение после удаления крайних пробелов; дубликаты исключаются. Δ = B−A; относительная разность = Δ/|A|×100 при A≠0. Формулы Excel не вычисляются.','Keys: exact trimmed match; duplicates excluded. Δ = B−A; relative difference = Δ/|A|×100 when A≠0. Excel formulas are not evaluated.')] ];
 const baseChecks=[checkHeader(),...r.checks.map(x=>checkRow(r,x))],quality=[qualityHeader(),...r.quality.map(qualityRow)];
 download(workbook([['Summary',summary],['Checks',baseChecks],['KeyIssues',quality]]),'ATA_DATA_report.xlsx');
}
function reset(){
 for(const side of ['a','b']){let old=sides[side];old.version++;sides[side]=newSide();$('ad_file_'+side).value='';$('ad_sheet_wrap_'+side).hidden=true;loaded(side,'');}
 autoMap();clearResult();renderMapping();
}
const help=[
 ['Назначение','Purpose','Сравнение двух выбранных таблиц по одному или нескольким ключам. Подходит для сверки реестров скважин, план/факт, замеров, фондов оборудования и других выгрузок, если данные приведены к одинаковым единицам и сопоставимым условиям.','Compare two selected tables by one or more keys. Suitable for well registers, plan/actual, measurements and equipment lists when units and conditions are comparable.'],
 ['Подготовка файлов','Prepare files','Выберите таблицу A (базовая) и B (сравниваемая), Excel .xlsx или CSV. Первая строка — заголовки, один объект на строку. До 5000 строк, 100 столбцов и 10 МБ в каждом файле. Для нескольких листов выберите нужный. Формулы замените значениями; преобразуйте номера с ведущими нулями и даты в текст, если важен их внешний вид. Форматирование Excel не используется. При проблеме с XLSX сохраните CSV.','Select table A (baseline) and B (comparison), .xlsx or CSV. First row contains headers; one asset per row. Up to 5,000 rows, 100 columns and 10 MB per file. Select a sheet if needed. Replace formulas with values; convert IDs with leading zeros and dates to text if their display format matters. Excel formatting is not used. If XLSX fails, save as CSV.'],
 ['Ключ сопоставления','Matching key','Выберите столбец идентификатора в A и B. Если номера скважин повторяются по месторождениям или КП, добавьте до трёх частей ключа (например, месторождение + КП + скважина). Сравнение ключей точное, с учётом регистра, без крайних пробелов. Неполные ключи и дубликаты исключаются из числовой сверки, чтобы не соединять разные объекты ошибочно.','Select an identifier column in A and B. If well numbers repeat by field or pad, add up to three key parts (e.g. field + pad + well). Keys use exact case-sensitive matching after trimming surrounding spaces. Missing keys and duplicates are excluded to avoid incorrect matches.'],
 ['Показатели и допуск','Fields and tolerance','Добавьте до 10 пар столбцов, которые содержат одну величину в одинаковых единицах. Кнопка автоподбора ищет только уникальные одинаковые заголовки, не определяет смысл или единицы. В режиме «Текст» сравниваются строки после удаления крайних пробелов. В режиме «Число» укажите абсолютный допуск в единицах показателя; разделитель дробной части — точка или запятая, нулевой допуск означает точное равенство чисел. При положительном допуске учитывается машинное округление вблизи границы.','Add up to ten column pairs containing the same quantity in the same units. Auto-map uses only unique identical headers; it cannot infer meaning or units. Text compares trimmed strings. Number mode uses an absolute tolerance in field units; decimal dot or comma is accepted; zero requires exact numerical equality. Positive tolerance accounts for machine rounding near the boundary.'],
 ['Контрольный пример','Control example','Для скважины 101: A = 100 м³/сут, B = 98 м³/сут. Разность B−A = −2 м³/сут, относительно |A| = −2%. При допуске 1 м³/сут это расхождение, при допуске 2 — совпадение в пределах допуска. Когда A = 0, относительная разность не вычисляется. Пустое значение не считается нулём и не означает совпадение.','For well 101: A = 100 m³/d, B = 98 m³/d. B−A = −2 m³/d; relative to |A| = −2%. With tolerance 1 m³/d this is a difference, with 2 it is within tolerance. When A = 0, relative difference is not computed. A missing value is not zero or a match.'],
 ['Как читать сводку','Read the summary','Однозначное совпадение ключей — один объект в каждой таблице. «С расхождениями» — хотя бы одно сравнимое поле вне допуска; «Без расхождений, но есть непроверенные поля» — отсутствуют выявленные изменения, однако имеются пустые/невалидные значения. Объекты только в A/B, строки-дубликаты и неполные ключи вынесены отдельно. Если ключ дублируется в одной таблице, одиночная запись с таким ключом во второй исключается как неоднозначная. Это не означает, что объект отсутствует.','Unique match means one asset in each table. With differences: at least one comparable field differs beyond tolerance. No differences but incomplete checks: no known change, yet missing/invalid values exist. A/B-only keys, duplicates and incomplete keys are separate. If a key is duplicated in one table, its singleton in the other is excluded as ambiguous, not marked absent.'],
 ['Экспорт и конфиденциальность','Export and privacy','Скачайте XLSX с листами Summary (сводка и настройки), Checks (все проверенные пары значений) и KeyIssues (дубликаты, пустые ключи и несопоставленные объекты). Номера исходных строк позволяют найти исходную запись. Исходные файлы не изменяются и не отправляются на сервер. Перед выводами проверьте качество выгрузок и настройки ключей.','Download XLSX with Summary (metrics and settings), Checks (all compared value pairs) and KeyIssues (duplicates, missing keys and unmatched assets). Source row numbers help identify original records. Inputs remain unchanged and are not uploaded. Verify data quality and key mappings before drawing conclusions.']
];
function labels(){
 let m=window.atLang==='en'?'en':'ru';if(currentLang===m)return;currentLang=m;
 const words={nav_ata_data_label:['ATA\nАНАЛИТИКА','ATA\nDATA'],ad_back:['← МЕНЮ','← MENU'],ad_title:['ATA АНАЛИТИКА ДАННЫХ','ATA DATA'],ad_intro:['Сверка двух таблиц по идентификаторам и показателям.','Reconcile two tables by identifiers and fields.'],ad_a_title:['Таблица A · базовая','Table A · baseline'],ad_b_title:['Таблица B · сравниваемая','Table B · comparison'],ad_a_label:['Файл A (.xlsx / CSV)','File A (.xlsx / CSV)'],ad_b_label:['Файл B (.xlsx / CSV)','File B (.xlsx / CSV)'],ad_sheet_label_a:['Лист A','Sheet A'],ad_sheet_label_b:['Лист B','Sheet B'],ad_keys_title:['Ключ сопоставления (1–3 части)','Matching key (1–3 parts)'],ad_fields_title:['Показатели для сверки (до 10)','Fields to compare (up to 10)'],ad_add_key:['Добавить часть ключа','Add key part'],ad_add_field:['Добавить показатель','Add field'],ad_auto:['Подобрать по одинаковым заголовкам','Map matching headers'],ad_run:['Сравнить таблицы','Compare tables'],ad_clear:['Очистить','Clear'],ad_export:['Скачать отчёт Excel','Download Excel report'],ad_filter_label:['Показать','Show'],ad_help_title:['ⓘ Пояснения','ⓘ Instructions']};
 for(const [id,v] of Object.entries(words))$(id).textContent=L(...v);
 let s=$('ad_filter'),old=s.value;s.replaceChildren();for(const [v,r,e] of [['problems','Все проблемы','All issues'],['diff','Расхождения значений','Value differences'],['unknown','Непроверенные значения','Unverifiable values'],['issues','Проблемы ключей','Key issues'],['all','Все записи','All records']])option(s,v,L(r,e));s.value=[...s.options].some(o=>o.value===old)?old:'problems';
 let h=$('ad_help');h.replaceChildren();for(const [r,e,br,be] of help)h.append(node('h4',L(r,e)),node('p',L(br,be)));
 renderMapping();if(result)renderResults();
}
function init(){
 for(const side of ['a','b']){$('ad_file_'+side).addEventListener('change',e=>readFile(side,e.target.files[0]));$('ad_sheet_'+side).addEventListener('change',e=>{sides[side].sheet=+e.target.value;selectSheet(side);});}
 $('ad_add_key').onclick=()=>{if(keys.length<3){keys.push({a:'',b:''});clearResult();renderMapping();}};
 $('ad_add_field').onclick=()=>{if(fields.length<10){fields.push({a:'',b:'',type:'text',tol:'0'});clearResult();renderMapping();}};
 $('ad_auto').onclick=suggestFields;$('ad_run').onclick=compare;$('ad_clear').onclick=reset;$('ad_export').onclick=exportResult;$('ad_filter').onchange=renderPreview;
 labels();$('lang_toggle_btn')?.addEventListener('click',()=>setTimeout(labels,0));
 if(window.MANUAL?.ru&&window.MANUAL?.en){for(const lang of ['ru','en']){let e=lang==='en';window.MANUAL[lang].push({icon:'',title:e?'ATA DATA':'ATA АНАЛИТИКА ДАННЫХ',body:e?['Compare two spreadsheets using one to three key columns. Map up to ten fields, choose text or numeric comparison and set numeric tolerance.','Missing/duplicate keys and ambiguous matches are excluded, then listed separately. Missing cells are not assumed zero.','Download a workbook with Summary, Checks and KeyIssues. The files are processed locally; the original documents remain unchanged.']:['Сравните две таблицы по одному или составному ключу из 1–3 столбцов. Сопоставьте до 10 показателей, задайте режим сравнения и числовой допуск.','Пустые ключи, дубликаты и неоднозначные соответствия исключаются из сверки и выводятся отдельно. Пропуски не заменяются нулём.','Скачайте Excel с листами Summary, Checks и KeyIssues. Данные обрабатываются локально, исходные файлы не изменяются.']});}}
}
window.ataOpenData=()=>{labels();nav('v_ata_data');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
