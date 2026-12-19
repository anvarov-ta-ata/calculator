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
const AGG=[['sum','Сумма','Sum'],['avg','Среднее','Average'],['min','Минимум','Min'],['max','Максимум','Max'],['count','Количество чисел','Numeric count']];
const TYPES=[['kpi','Карточка KPI','KPI card'],['bar','Столбчатая','Bar'],['line','Линейная','Line'],['combo','Накопительная + линия','Stacked + line'],['donut','Кольцевая','Doughnut'],['pareto','Парето','Pareto'],['plan','План — факт','Plan vs actual'],['table','Сводная таблица','Pivot table']];
const PALETTES=[['ocean','Океан','Ocean'],['steel','Сталь','Steel'],['forest','Бирюза','Teal'],['amber','Янтарь','Amber']];
const colors={ocean:['#46a7e8','#33b99b','#b17cec','#f2ad55','#6c82d9','#e87991','#8ab8c7','#c0c6d0'],steel:['#7ba6db','#9abccc','#a78bca','#d8a56b','#5ea5ac','#c97788','#b4c7df','#a0a9ba'],forest:['#35bba5','#7aa8d8','#9abf63','#e1b45e','#aa8fe6','#e17985','#85c8d6','#b0c1bf'],amber:['#e8ae56','#55a9da','#67bd9e','#bc88df','#db7c79','#a7b5ca','#98c6d5','#c6bd83']};
const val=(a,agg)=>agg==='count'?a.n:!a.n?null:agg==='sum'?a.sum:agg==='avg'?a.sum/a.n:agg==='min'?a.min:a.max;
const fresh=()=>({n:0,sum:0,min:Infinity,max:-Infinity});
function push(a,n){a.n++;a.sum+=n;a.min=Math.min(a.min,n);a.max=Math.max(a.max,n);}
function dateKey(v,mode='iso'){if(invalid(v)||blank(v))return '';let s=normalize(v);if(mode==='serial'){let n=numeric(v);if(!Number.isInteger(n)||n<1||n===60||n>2958465)return '';let d=new Date(Date.UTC(1899,11,n<60?31:30)+n*86400000);return d.toISOString().slice(0,10);}if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';let t=Date.parse(s+'T00:00:00Z');return finite(t)&&new Date(t).toISOString().slice(0,10)===s?s:'';}
const T=(r,e)=>[r,e], label=(arr,k)=>{let a=arr.find(x=>x[0]===k);return a?L(a[1],a[2]):k;};
const err=(r,e)=>{throw Error(L(r,e));};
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
const indexOK=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const cellText=v=>blank(v)||invalid(v)?'':normalize(v);
function defaultWidget(){return {id:'w'+(++serial),title:'',type:'bar',group:-1,a:-1,b:-1,c:-1,agg:'sum',aggB:'sum',aggC:'avg',unit:'',unitC:'%',palette:'ocean',size:'half',sort:'label',lineMode:'ratio',groupDate:false};}
let serial=0;
function selectRows(rows,filters,date){let selected=[],rejectedDate=0;for(let r of rows){if(filters.some(f=>f.col>=0&&f.value!==''&&cellText(r.v[f.col])!==f.value))continue;if(date.col>=0&&(date.from||date.to)){let d=dateKey(r.v[date.col],date.mode);if(!d){rejectedDate++;continue;}if(date.from&&d<date.from||date.to&&d>date.to)continue;}selected.push(r);}return {selected,rejectedDate};}
function calcWidget(w,rows,head,dateMode){
 const type=w.type,stats=[],issues=[],buckets=new Map(),whole={a:fresh(),b:fresh(),c:fresh(),pairs:0,aa:0,bb:0,rows:0},isPair=['combo','plan'].includes(type),grouped=type!=='kpi',needB=isPair,needC=type==='combo'&&w.lineMode==='column';
 if(!TYPES.some(x=>x[0]===type)||!AGG.some(x=>x[0]===w.agg)||!AGG.some(x=>x[0]===w.aggB)||!AGG.some(x=>x[0]===w.aggC))err('Настройка недействительна.','Invalid configuration.');
 if(!indexOK(w.a,head.length)||grouped&&!indexOK(w.group,head.length)||needB&&!indexOK(w.b,head.length)||needC&&!indexOK(w.c,head.length))err('Выберите необходимые столбцы.','Select the required columns.');
 if(needB&&!normalize(w.unit))err('Укажите общую единицу A и B.','Enter the common unit of A and B.');
 if(needB&&w.a===w.b)err('Выберите два разных показателя.','Choose two distinct metrics.');
 if(needC&&[w.a,w.b].includes(w.c))err('Линия требует отдельного столбца.','Line requires a separate column.');
 if(['combo','plan','donut','pareto'].includes(type)&&!['sum','count'].includes(w.agg))err('Для этой диаграммы выберите сумму или количество.','Choose sum or count for this chart.');
 if(isPair&&w.agg!=='sum')err('Для парных показателей используется сумма.','Paired metrics require sum.');
 const bad=(r,why)=>issues.push([r.line,why]);
 for(let r of rows){let key=grouped?(w.groupDate?dateKey(r.v[w.group],dateMode):cellText(r.v[w.group])):'all';if(!key){bad(r,L('Нет корректной группы','Missing valid group'));continue;}
  let a=numeric(r.v[w.a]),b=numeric(r.v[w.b]),c=numeric(r.v[w.c]);
  if(isPair&&(!finite(a)||!finite(b))){bad(r,L('Неполная или неверная пара A/B','Incomplete or invalid A/B pair'));continue;}
  if(!isPair&&!finite(a)){if(!blank(r.v[w.a]))bad(r,L('Нечисловое значение A','Nonnumeric A'));continue;}
  if(['combo','plan','donut','pareto'].includes(type)&&w.agg==='sum'&&(a<0||isPair&&b<0)){bad(r,L('Отрицательное значение для неотрицательной диаграммы','Negative value for nonnegative chart'));continue;}
  if(!buckets.has(key))buckets.set(key,{key,a:fresh(),b:fresh(),c:fresh(),pairs:0,aa:0,bb:0,rows:0});let g=buckets.get(key);g.rows++;whole.rows++;
  for(let t of [g,whole]){push(t.a,a);if(isPair){push(t.b,b);t.pairs++;t.aa+=a;t.bb+=b;}if(needC&&finite(c))push(t.c,c);}
  if(needC&&!finite(c)&&!blank(r.v[w.c]))bad(r,L('Нечисловое значение линии','Nonnumeric line metric'));
 }
 let make=g=>{let a=val(g.a,w.agg),b=needB?g.bb:null,c=needC?val(g.c,w.aggC):type==='combo'&&g.aa+g.bb>0?100*g.aa/(g.aa+g.bb):null;return {key:g.key,a,b,c,n:g.a.n,nc:g.c.n,delta:type==='plan'&&g.pairs?g.bb-g.aa:null,pct:type==='plan'&&g.aa>0?100*g.bb/g.aa:null};};
 let items=[...buckets.values()].map(make),total=make(whole);
 if(['pareto','donut'].includes(type)||w.sort==='desc')items.sort((a,b)=>(b.a??0)-(a.a??0));else if(w.sort==='asc')items.sort((a,b)=>(a.a??0)-(b.a??0));else items.sort((a,b)=>a.key.localeCompare(b.key,undefined,{numeric:true}));
 if(type==='pareto'){let sum=items.reduce((x,g)=>x+(g.a??0),0),q=0;items.forEach(g=>{q+=g.a??0;g.c=sum>0?100*q/sum:null;});}
 return {items,total,issues,type,labels:{a:head[w.a],b:head[w.b]||'',c:type==='combo'&&w.lineMode==='ratio'?L('A / (A+B), %','A / (A+B), %'):type==='pareto'?L('Накопленная доля, %','Cumulative share, %'):head[w.c]||''},accepted:whole.rows};
}
function summaryTable(w,r){let cols=[L('Группа','Group'),r.labels.a,L('N A','N A')];if(['combo','plan'].includes(w.type))cols.push(r.labels.b,L('Пар A/B','A/B pairs'));if(['combo','pareto'].includes(w.type))cols.push(r.labels.c,L('N линии','Line N'));if(w.type==='plan')cols.push(L('Отклонение, факт − план','Variance, actual − plan'),L('Выполнение, %','Achievement, %'));let data=r.items.map(g=>{let a=[g.key,g.a,g.n];if(['combo','plan'].includes(w.type))a.push(g.b,g.n);if(['combo','pareto'].includes(w.type))a.push(g.c,g.nc||null);if(w.type==='plan')a.push(g.delta,g.pct);return a;});return [cols,...data];}
function table(headers,rows){let t=node('table'),h=node('thead'),r=node('tr');headers.forEach(x=>r.append(node('th',x)));h.append(r);t.append(h);let b=node('tbody');rows.forEach(a=>{let tr=node('tr');a.forEach(x=>tr.append(node('td',fmt(x))));b.append(tr);});t.append(b);return t;}
function chartCanvas(w,r,choose){
 let canvas=node('canvas');canvas.className='bi_canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',w.title||label(TYPES,w.type));
 const ctx=canvas.getContext('2d');if(!ctx)return canvas;
 let pal=colors[w.palette]||colors.ocean,items=r.items.filter(g=>g.a!==null),type=w.type;let hit=[];
 let light=document.body.classList.contains('light-theme'),fg=light?'#344158':'#c6d3e2',grid=light?'#dce4ec':'#334258',paper=light?'#fff':'#182433';
 if(type==='donut'){
  let data=items.filter(g=>g.a>0),all=data.reduce((a,g)=>a+g.a,0);if(data.length>8){let tail=data.slice(7);data=data.slice(0,7).concat([{key:L('Прочие','Other'),a:tail.reduce((a,g)=>a+g.a,0),other:true}]);}
  canvas.width=480;canvas.height=290;ctx.clearRect(0,0,480,290);let cx=240,cy=143,R=111,inner=70,angle=-Math.PI/2;
  for(let [i,g] of data.entries()){let end=angle+2*Math.PI*g.a/all;ctx.fillStyle=pal[i%pal.length];ctx.beginPath();ctx.arc(cx,cy,R,angle,end);ctx.arc(cx,cy,inner,end,angle,true);ctx.closePath();ctx.fill();hit.push({start:angle,end,g});angle=end;}
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 23px system-ui';ctx.fillText(fmt(all),cx,cy-7);ctx.font='13px system-ui';ctx.fillText(L('Всего','Total'),cx,cy+19);if(!all){ctx.font='15px system-ui';ctx.fillText(L('Нет положительных значений','No positive values'),cx,cy+105);}
  canvas.onclick=e=>{let b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*480/b.width-cx,y=(e.clientY-b.top)*290/b.height-cy,rad=Math.hypot(x,y),a=Math.atan2(y,x);if(a< -Math.PI/2)a+=2*Math.PI;let v=hit.find(t=>a>=t.start&&a<t.end);if(rad>=inner&&rad<=R&&v&&!v.g.other)choose(v.g.key);};
  return canvas;
 }
 if(w.groupDate&&type!=='pareto'&&w.sort==='label')items=items.slice(-30);else items=items.slice(0,30);
 let W=Math.max(560,items.length*48+120),H=320,lp=65,rp=['combo','pareto'].includes(type)?68:25,top=22,bottom=H-62,span=W-lp-rp;
 canvas.width=W;canvas.height=H;canvas.style.minWidth=Math.min(W,Math.max(560,items.length*40+100))+'px';ctx.clearRect(0,0,W,H);
 let values=items.flatMap(g=>type==='combo'?[g.a+g.b]:type==='plan'?[g.a,g.b]:[g.a]).filter(finite),lo=Math.min(0,...values),hi=Math.max(0,...values);if(hi===lo)hi=lo+1;let y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top),step=span/Math.max(1,items.length),x=i=>lp+(i+.5)*step;
 let dual=['combo','pareto'].includes(type),lines=items.map(g=>g.c).filter(finite),lo2=0,hi2=type==='pareto'||w.lineMode==='ratio'?100:Math.max(0,...lines);if(type==='combo'&&w.lineMode==='column')lo2=Math.min(0,...lines);if(hi2===lo2)hi2=lo2+1;let y2=v=>bottom-(v-lo2)/(hi2-lo2)*(bottom-top);
 ctx.font='11px system-ui';ctx.textBaseline='middle';for(let i=0;i<5;i++){let v=lo+(hi-lo)*i/4,yy=y(v);ctx.strokeStyle=grid;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lp,yy);ctx.lineTo(W-rp,yy);ctx.stroke();ctx.fillStyle=fg;ctx.textAlign='right';ctx.fillText(Number(v.toPrecision(4)),lp-7,yy);if(dual){ctx.textAlign='left';ctx.fillText(Number((lo2+(hi2-lo2)*i/4).toPrecision(4))+(type==='pareto'||w.lineMode==='ratio'?'%':''),W-rp+5,yy);}}
 let bw=Math.min(42,step*.65);
 function bar(xx,a,b,color){if(a==null||b==null)return;ctx.fillStyle=color;let ya=y(a),yb=y(b);ctx.fillRect(xx-bw/2,Math.min(ya,yb),bw,Math.max(1,Math.abs(yb-ya)));}
 function line(key,yy,color){ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.beginPath();let started=false;for(let i=0;i<items.length;i++){let v=items[i][key];if(!finite(v)){started=false;continue;}if(started)ctx.lineTo(x(i),yy(v));else ctx.moveTo(x(i),yy(v));started=true;}ctx.stroke();for(let i=0;i<items.length;i++)if(finite(items[i][key])){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(i),yy(items[i][key]),3.3,0,Math.PI*2);ctx.fill();}}
 for(let [i,g] of items.entries()){if(type==='combo'){bar(x(i),0,g.a,pal[0]);bar(x(i),g.a,g.a+g.b,pal[1]);}else if(type==='plan'){let old=bw;bw=old*.46;bar(x(i)-old*.25,0,g.a,pal[0]);bar(x(i)+old*.25,0,g.b,pal[1]);bw=old;}else if(type!=='line')bar(x(i),0,g.a,pal[0]);ctx.save();ctx.translate(x(i),bottom+10);ctx.rotate(-.53);ctx.fillStyle=fg;ctx.textAlign='right';ctx.font='11px system-ui';let t=g.key.length>19?g.key.slice(0,17)+'…':g.key;ctx.fillText(t,0,0);ctx.restore();}
 if(type==='line')line('a',y,pal[0]);if(dual)line('c',y2,pal[2]);if(!items.length){ctx.fillStyle=fg;ctx.textAlign='center';ctx.font='15px system-ui';ctx.fillText(L('Нет корректных измерений','No valid measurements'),W/2,H/2);}
 function point(e){let b=canvas.getBoundingClientRect(),xx=(e.clientX-b.left)*W/b.width,i=Math.floor((xx-lp)/step);return items[i];}
 canvas.onmousemove=e=>{let g=point(e);canvas.title=g?[g.key,r.labels.a+': '+fmt(g.a),...(['combo','plan'].includes(type)?[r.labels.b+': '+fmt(g.b)]:[]),...(dual?[r.labels.c+': '+fmt(g.c)]:[])].join(' · '):'';};canvas.onclick=e=>{let g=point(e);if(g)choose(g.key);};return canvas;
}
function chartLegend(w,r){let root=node('div');root.className='bi_legend';let pal=colors[w.palette]||colors.ocean;if(w.type==='donut')return root;let a=[[r.labels.a,pal[0]]];if(['combo','plan'].includes(w.type))a.push([r.labels.b,pal[1]]);if(['combo','pareto'].includes(w.type))a.push([r.labels.c,pal[2]]);for(let [name,color] of a){let n=node('span'),dot=node('i');dot.style.background=color;n.append(dot,node('span',name));root.append(n);}return root;}
let sheets=[],head=[],rows=[],source='',sheetIndex=0,widgets=[],filters=[],date={col:-1,from:'',to:'',mode:'iso'},ticket=0,busy=false,activeDetail=null,results=[],lastSelected=[],presentation=false;
const blankWidget=()=>defaultWidget();
const clean=()=>{head=[];rows=[];results=[];lastSelected=[];activeDetail=null;filters=[];date={col:-1,from:'',to:'',mode:'iso'};};
function setStatus(r,e){$('bi_status').textContent=L(r,e);}
function fieldLabel(title,input){let l=node('label',title);l.append(input);return l;}
function selectField(title,opts,value,onChange){let s=node('select');for(let [v,t] of opts)option(s,String(v),t);s.value=String(value);s.onchange=()=>onChange(s.value);return fieldLabel(title,s);}
function textField(title,value,onChange,type='text'){let n=node('input');n.type=type;n.value=value||'';n.maxLength=100;n.onchange=()=>onChange(n.value);return fieldLabel(title,n);}
function columns(){return [[-1,L('— не выбран —','— not selected —')],...head.map((h,i)=>[i,col(i)+' · '+h])];}
function choices(a){return a.map(x=>[x[0],L(x[1],x[2])]);}
function controlField(w,k,title,opts,cast=String){return selectField(title,opts,w[k],v=>{w[k]=cast(v);renderCards();});}
function nameFor(w,i){return w.title||label(TYPES,w.type)+' '+(i+1);}
function renderFilters(){
 let root=$('bi_filters');root.replaceChildren();if(!head.length)return;let group=node('div');group.className='bi_fields';
 filters.forEach((f,i)=>{let item=node('div');item.className='bi_filter';let cc=selectField(L('Столбец фильтра','Filter column'),columns(),f.col,v=>{f.col=+v;f.value='';activeDetail=null;renderFilters();renderCards();});
 let vals=f.col>=0?[...new Set(rows.map(r=>cellText(r.v[f.col])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})):[];
 let vv=selectField(L('Значение','Value'),[['',L('Все','All')],...vals.map(v=>[v,v])],f.value,v=>{f.value=v;activeDetail=null;renderCards();});
 let del=node('button',L('Удалить','Remove'));del.className='btn btn-outline bi_small';del.type='button';del.onclick=()=>{filters.splice(i,1);activeDetail=null;renderFilters();renderCards();};item.append(cc,vv,del);group.append(item);});
 root.append(group);
 let opts=columns(),d=node('div');d.className='bi_fields';
 d.append(selectField(L('Столбец даты','Date column'),opts,date.col,v=>{date.col=+v;date.from=date.to='';activeDetail=null;renderFilters();renderCards();}),selectField(L('Формат дат','Date format'),[['iso','YYYY-MM-DD'],['serial',L('Число Excel (1900)','Excel serial (1900)')]],date.mode,v=>{date.mode=v;activeDetail=null;renderCards();}),textField(L('Начало периода','From'),date.from,v=>{date.from=v;activeDetail=null;renderCards();},'date'),textField(L('Конец периода','To'),date.to,v=>{date.to=v;activeDetail=null;renderCards();},'date'));root.append(d);
 $('bi_add_filter').disabled=filters.length>=5||!head.length;
}
function renderSource(){let s=$('bi_sheet');s.replaceChildren();sheets.forEach((a,i)=>option(s,String(i),a.name));s.value=String(sheetIndex);$('bi_source').textContent=head.length?source+' · '+rows.length+' '+L('строк','rows')+' · '+head.length+' '+L('столбцов','columns'):'';$('bi_controls').hidden=!head.length;$('bi_empty').hidden=!!head.length;$('bi_file').disabled=busy;$('bi_sheet').disabled=busy||!sheets.length;renderFilters();renderCards();}
async function chooseSheet(i){let t=++ticket;busy=true;sheetIndex=i;clean();renderSource();setStatus('Чтение листа…','Reading sheet…');try{let raw=normalizeRows(await sheets[i].load());if(t!==ticket)return;head=raw[0].map((v,j)=>cellText(v)||L('Столбец ','Column ')+col(j));rows=raw.slice(1).map((v,j)=>({v,line:j+2})).filter(r=>r.v.some(v=>!blank(v)));if(!rows.length)err('В листе нет строк данных.','No data rows.');widgets=widgets.length?widgets.map(w=>({...w,group:-1,a:-1,b:-1,c:-1,editOpen:true})):[defaultWidget()];setStatus('','');}catch(e){if(t===ticket){clean();setStatus('Лист не прочитан: проверьте заголовок, строки и лимиты.','Cannot read sheet: check header, data and limits.');}}finally{if(t===ticket){busy=false;renderSource();}}}
async function readFile(file){let t=++ticket;busy=true;clean();sheets=[];source='';renderSource();if(!file){busy=false;renderSource();return;}setStatus('Чтение файла…','Reading file…');try{if(file.size>MAX_FILE)throw Error();let a;if(/\.xlsx$/i.test(file.name))a=await loadXlsx(await file.arrayBuffer());else if(/\.csv$/i.test(file.name))a=[{name:'CSV',load:async()=>parseCSV(await file.text())}];else throw Error();if(t!==ticket)return;sheets=a;source=file.name;await chooseSheet(0);}catch(e){if(t===ticket){busy=false;setStatus('Поддерживаются XLSX и CSV UTF-8 до 10 МБ. Файл не прочитан.','Supports XLSX and UTF-8 CSV up to 10 MB. File unreadable.');renderSource();}}}
function detailsFor(w,key){activeDetail={id:w.id,key};renderDetail();$('bi_detail').scrollIntoView?.({behavior:'smooth',block:'start'});}
function renderDetail(){let root=$('bi_detail');root.replaceChildren();root.hidden=!activeDetail;if(!activeDetail)return;let w=widgets.find(x=>x.id===activeDetail.id);if(!w){activeDetail=null;root.hidden=true;return;}let key=activeDetail.key,all=lastSelected.filter(r=>(w.groupDate?dateKey(r.v[w.group],date.mode):cellText(r.v[w.group]))===key);root.append(node('h3',L('Исходные строки: ','Source rows: ')+key),node('p',L('Строк в текущей выборке: ','Rows in current selection: ')+all.length+L(' · включая возможные пропуски и ошибки',' · including possible missing or invalid values')));
 let b=node('button',L('Применить как общий фильтр','Apply as global filter'));b.className='btn btn-outline bi_small';b.type='button';b.onclick=()=>{if(w.groupDate){date.col=w.group;date.from=date.to=key;}else{let f=filters.find(x=>x.col===w.group);if(f)f.value=key;else if(filters.length<5)filters.push({col:w.group,value:key});else{setStatus('Достигнут лимит пяти фильтров.','Five-filter limit reached.');return;}}activeDetail=null;renderFilters();renderCards();};
 let close=node('button',L('Закрыть','Close'));close.className='btn btn-outline bi_small';close.type='button';close.onclick=()=>{activeDetail=null;renderDetail();};root.append(b,close);let wrap=node('div');wrap.className='bi_scroll';wrap.append(table([L('Строка','Row'),...head],all.slice(0,100).map(r=>[r.line,...r.v.map(scalar)])));root.append(wrap);if(all.length>100)root.append(node('p',L('Первые 100 строк. Полная выборка в XLSX.','First 100 rows. Full selection in XLSX.')));}
function editor(w,i){let d=node('details');d.className='bi_editor';d.open=w.editOpen??true;d.ontoggle=()=>{w.editOpen=d.open;};d.append(node('summary',L('Настройки окна','Panel settings')));let g=node('div');g.className='bi_fields';
 g.append(textField(L('Заголовок','Title'),w.title,v=>{w.title=v;renderCards();}),controlField(w,'type',L('Тип','Type'),choices(TYPES)),controlField(w,'size',L('Размер','Size'),[['half',L('Половина','Half')],['full',L('На всю ширину','Full width')]]),controlField(w,'palette',L('Цветовая палитра','Palette'),choices(PALETTES)));
 if(w.type!=='kpi'){g.append(controlField(w,'group',L('Группировка','Group by'),columns(),Number),controlField(w,'groupDate',L('Группа — дата?','Date grouping?'),[['false',L('Нет','No')],['true',L('Да','Yes')]],v=>v==='true'),controlField(w,'sort',L('Сортировка','Sort'),[['label',L('По названию / дате','Label / date')],['desc',L('По убыванию A','A descending')],['asc',L('По возрастанию A','A ascending')]]));}
 let pair=['combo','plan'].includes(w.type);g.append(controlField(w,'a',w.type==='plan'?L('A · план','A · plan'):L('Показатель A','Metric A'),columns(),Number));
 if(!pair)g.append(controlField(w,'agg',L('Агрегация A','Aggregation A'),choices(['donut','pareto'].includes(w.type)?AGG.filter(a=>['sum','count'].includes(a[0])):AGG)));
 else g.append(controlField(w,'b',w.type==='plan'?L('B · факт','B · actual'):L('Показатель B','Metric B'),columns(),Number));
 g.append(textField(L('Единица A (и B, если выбран)','Unit of A (and B if selected)'),w.unit,v=>{w.unit=v;renderCards();}));
 if(w.type==='combo'){g.append(controlField(w,'lineMode',L('Линия','Line'),[['ratio','A / (A+B), %'],['column',L('Отдельный показатель','Separate metric')]]));if(w.lineMode==='column')g.append(controlField(w,'c',L('Столбец линии','Line column'),columns(),Number),controlField(w,'aggC',L('Агрегация линии','Line aggregation'),choices(AGG)),textField(L('Единица линии','Line unit'),w.unitC,v=>{w.unitC=v;renderCards();}));}
 d.append(g);if(pair)d.append(node('p',L('A и B должны быть неотрицательными аддитивными величинами в одинаковых единицах. Суммируются только строки с обеими величинами.','A and B must be nonnegative additive quantities in the same unit. Only paired rows are summed.')));
 let actions=node('div');actions.className='bi_actions';for(let [name,fn] of [[L('Дублировать','Duplicate'),()=>{if(widgets.length<12){widgets.splice(i+1,0,{...w,id:'w'+(++serial)});renderCards();}}],[L('Выше','Move up'),()=>{if(i>0){[widgets[i-1],widgets[i]]=[widgets[i],widgets[i-1]];renderCards();}}],[L('Ниже','Move down'),()=>{if(i<widgets.length-1){[widgets[i+1],widgets[i]]=[widgets[i],widgets[i+1]];renderCards();}}],[L('Удалить','Remove'),()=>{widgets.splice(i,1);if(activeDetail?.id===w.id)activeDetail=null;renderCards();}]]){let b=node('button',name);b.type='button';b.className='btn btn-outline bi_small';b.onclick=fn;actions.append(b);}d.append(actions);return d;}
function renderCards(){let root=$('bi_grid');root.replaceChildren();results=[];if(!head.length){$('bi_detail').hidden=true;return;}let selection;if((date.from||date.to)&&date.col<0||date.from&&date.to&&date.from>date.to){setStatus('Выберите столбец даты и корректный период.','Select date column and a valid range.');lastSelected=[];$('bi_coverage').textContent='';}else{selection=selectRows(rows,filters,date);lastSelected=selection.selected;$('bi_coverage').textContent=L('В выборке: ','Filtered: ')+lastSelected.length+' / '+rows.length+(selection.rejectedDate?L(' · исключено без даты: ',' · missing dates excluded: ')+selection.rejectedDate:'');}
 $('bi_add').disabled=widgets.length>=12;$('bi_export').disabled=!widgets.length;
 for(let [i,w] of widgets.entries()){if(['combo','plan'].includes(w.type)||['donut','pareto'].includes(w.type)&&!['sum','count'].includes(w.agg))w.agg='sum';let card=node('article');card.className='bi_card '+(w.size==='full'?'bi_wide':'');card.append(node('h3',nameFor(w,i)),editor(w,i));try{if((date.from||date.to)&&date.col<0||date.from&&date.to&&date.from>date.to)err('Проверьте даты.','Check dates.');let r=calcWidget(w,lastSelected,head,date.mode);results.push({w,r});let info=node('p',L('Учтено строк: ','Accepted rows: ')+r.accepted+' / '+lastSelected.length+L(' · замечаний: ',' · issues: ')+r.issues.length);info.className='bi_meta';card.append(info,node('p',L('Агрегация: ','Aggregation: ')+label(AGG,w.agg)));
 if(w.type==='kpi'){let val=node('div',fmt(r.total.a));val.className='bi_kpi';card.append(val,node('p',r.labels.a+' · '+label(AGG,w.agg)+(w.unit?' · '+w.unit:'')));}
 else if(w.type==='table'){let wrap=node('div');wrap.className='bi_scroll';let [h,...a]=summaryTable(w,r);wrap.append(table(h,a.slice(0,100)));card.append(wrap);}
 else{let wrap=node('div');wrap.className='bi_scroll';wrap.append(chartCanvas(w,r,key=>detailsFor(w,key)));card.append(chartLegend(w,r),wrap);if(w.unit)card.append(node('p',L('Единица основной шкалы: ','Primary axis unit: ')+(w.agg==='count'?L('записи','records'):w.unit)+(w.type==='combo'?L(' · линия: ',' · line: ')+(w.lineMode==='ratio'?'%':w.unitC||'—'):'')));if(w.type==='plan'){let total=r.total;let b=node('div');b.className='bi_plan';for(let [k,v] of [[L('План','Plan'),total.n?total.a:null],[L('Факт','Actual'),total.n?total.b:null],[L('Отклонение','Variance'),total.delta],[L('Выполнение, %','Achievement, %'),total.pct]]){let x=node('div');x.append(node('span',k),node('strong',fmt(v)));b.append(x);}card.append(b);}
 if(w.type==='donut'){let a=r.items.filter(g=>g.a>0),max=a.reduce((q,g)=>q+g.a,0);let leg=node('div');leg.className='bi_donut_legend';let pal=colors[w.palette]||colors.ocean;a.slice(0,a.length>8?7:8).forEach((g,j)=>{let b=node('button');b.type='button';b.className='bi_legend_item';let dot=node('i');dot.style.background=pal[j%pal.length];b.append(dot,node('span',g.key),node('b',fmt(g.a)+' · '+fmt(100*g.a/max)+'%'));b.onclick=()=>detailsFor(w,g.key);leg.append(b);});if(a.length>8){let tail=a.slice(7),sum=tail.reduce((q,g)=>q+g.a,0);let b=node('p',L('Прочие: ','Other: ')+fmt(sum)+' · '+fmt(100*sum/max)+'% ('+tail.length+')');leg.append(b);}card.append(leg);}
 card.append(node('p',L('Щёлкните на графике или выберите группу ниже.','Click the chart or select a group below.')+(r.items.length>30&&w.type!=='donut'?L(' На графике до 30 групп.',' Chart shows up to 30 groups.'):'')));
 }
 if(w.type!=='kpi'&&r.items.length){let sel=node('select');option(sel,'',L('Детализация группы…','Group drill-down…'));r.items.forEach(g=>option(sel,g.key,g.key+' · '+fmt(g.a)));sel.onchange=()=>{if(sel.value)detailsFor(w,sel.value);};card.append(sel);}
 if(r.issues.length){let d=node('details');d.append(node('summary',L('Замечания','Issues')+' · '+r.issues.length));let z=node('div');z.className='bi_scroll';z.append(table([L('Строка','Row'),L('Причина','Reason')],r.issues.slice(0,50)));d.append(z);card.append(d);}
 }catch(e){card.append(node('p',e.message||L('Проверьте настройки.','Check settings.')));}
 root.append(card);}renderDetail();
}
function configObject(){return {version:1,headers:head.slice(),widgets:widgets.map(w=>({...w})),filters:filters.map(f=>({col:f.col,value:''})),date:{col:date.col,mode:date.mode,from:'',to:''}};}
function applyConfig(x){if(!x||x.version!==1||!Array.isArray(x.headers)||JSON.stringify(x.headers)!==JSON.stringify(head)||!Array.isArray(x.widgets)||x.widgets.length>12)err('Конфигурация не соответствует заголовкам листа.','Configuration does not match sheet headers.');let next=[];
 for(let q of x.widgets){if(!q||!TYPES.some(a=>a[0]===q.type))err('Неизвестный тип окна.','Unknown panel type.');let w=defaultWidget();for(let key of ['group','a','b','c'])w[key]=indexOK(q[key],head.length)?q[key]:-1;for(let key of ['title','unit','unitC'])w[key]=typeof q[key]==='string'?q[key].slice(0,100):'';w.type=q.type;w.agg=AGG.some(a=>a[0]===q.agg)?q.agg:'sum';w.aggC=AGG.some(a=>a[0]===q.aggC)?q.aggC:'avg';w.palette=Object.hasOwn(colors,q.palette)?q.palette:'ocean';w.size=q.size==='full'?'full':'half';w.sort=['label','asc','desc'].includes(q.sort)?q.sort:'label';w.lineMode=q.lineMode==='column'?'column':'ratio';w.groupDate=q.groupDate===true;next.push(w);}
 widgets=next;filters=Array.isArray(x.filters)?x.filters.slice(0,5).filter(f=>f&&indexOK(f.col,head.length)).map(f=>({col:f.col,value:''})):[];date={col:indexOK(x.date?.col,head.length)?x.date.col:-1,mode:x.date?.mode==='serial'?'serial':'iso',from:'',to:''};activeDetail=null;renderFilters();renderCards();}
const STORE='ata-dashboard-studio-v1-config';
function saveConfig(){try{localStorage.setItem(STORE,JSON.stringify(configObject()));setStatus('Настройки сохранены в этом браузере, без строк данных и значений фильтров.','Settings saved in this browser without data rows or filter values.');}catch(e){setStatus('Не удалось сохранить настройки.','Settings cannot be saved.');}}
function loadConfig(){try{let x=JSON.parse(localStorage.getItem(STORE)||'null');applyConfig(x);setStatus('Настройки восстановлены.','Settings restored.');}catch(e){$('bi_status').textContent=e.message||L('Нет подходящих настроек.','No matching settings.');}}
function exportConfig(){download(new Blob([JSON.stringify(configObject(),null,2)],{type:'application/json'}),'ATA_DASHBOARD_config.json');}
async function importConfig(file){if(!file)return;try{if(file.size>500000)throw Error('size');applyConfig(JSON.parse(await file.text()));setStatus('Конфигурация загружена.','Configuration loaded.');}catch(e){$('bi_status').textContent=L('Не удалось загрузить конфигурацию: проверьте формат и заголовки.','Cannot load configuration: check format and headers.');}finally{$('bi_config_file').value='';}}
function exportXlsx(){if(!results.length){setStatus('Сначала настройте хотя бы одно окно.','Configure at least one panel first.');return;}try{let sum=[['ATA DASHBOARD'],['Source',source],['Sheet',sheets[sheetIndex]?.name],['Selected rows',lastSelected.length],['Source rows',rows.length],['Configured panels',widgets.length],['Exported panels',results.length],['Date column',head[date.col]||''],['From',date.from],['To',date.to],...filters.filter(f=>f.col>=0).map(f=>[head[f.col],f.value]),[],['Panel','Type','A','B','Aggregation','Unit','Accepted','Issues','KPI / total A','Total B','Variance','Achievement %']];
 let tables=[['Summary',sum],['Filtered',[['Source row',...head],...lastSelected.map(r=>[r.line,...r.v.map(scalar)])]]];for(let [i,{w,r}] of results.entries()){sum.push([nameFor(w,widgets.indexOf(w)),w.type,r.labels.a,r.labels.b,w.agg,w.unit,r.accepted,r.issues.length,r.total.a,['combo','plan'].includes(w.type)&&r.total.n?r.total.b:null,r.total.delta,r.total.pct]);let data=summaryTable(w,r);if(w.type==='kpi'&&data.length===1)data.push(['Total',r.total.a,r.total.n]);tables.push(['Panel '+(i+1),data],['Issues '+(i+1),[['Source row','Reason'],...r.issues]]);}download(workbook(tables),'ATA_DASHBOARD_'+today()+'.xlsx');setStatus('Выгружено окон: '+results.length+' / '+widgets.length,'Exported panels: '+results.length+' / '+widgets.length);}catch(e){setStatus('Не удалось сформировать XLSX.','Cannot create XLSX.');}}
function togglePresentation(on){presentation=on;$('v_ata_bi').classList.toggle('bi_present',on);$('bi_full').textContent=on?L('Выйти из полноэкранного режима','Exit full screen'):L('Полноэкранный режим','Full screen');if(on&&$('v_ata_bi').requestFullscreen){try{let p=$('v_ata_bi').requestFullscreen();p?.catch(()=>{});}catch(e){}}else if(!on&&document.fullscreenElement===$('v_ata_bi'))document.exitFullscreen?.().catch(()=>{});}
const help=[
 ['Подготовка таблицы','Prepare table','Загрузите XLSX или CSV UTF-8 до 10 МБ: до 5000 строк данных и 100 столбцов, первая строка — заголовок. Выберите лист. Формулы Excel замените значениями; пустые значения не равны нулю. Даты: текст ГГГГ-ММ-ДД или явно выбранные числа даты Excel системы 1900 (без времени).','Import XLSX or UTF-8 CSV up to 10 MB, 5000 data rows and 100 columns; first row headers. Select a sheet. Replace Excel formulas with values; blank is not zero. Dates: YYYY-MM-DD text or explicitly selected Excel 1900 date serials (no time).'],
 ['Конструктор окон','Panel builder','Добавьте до 12 окон, выберите тип, столбцы, агрегацию, заголовок, единицы, палитру и ширину. Перемещайте окна кнопками вверх/вниз. KPI, столбцы, линия, таблица — один показатель A; для плана/факта и накопительных столбцов выбираются A и B.','Add up to 12 panels; choose type, columns, aggregation, title, units, palette and width. Move panels up/down. KPI, bar, line and table use one metric A; plan/actual and stacked columns use A and B.'],
 ['Комбинированная диаграмма','Combo chart','A и B — неотрицательные величины в одних единицах, только полные пары. Столбцы показывают сумму A и B; линия — доля A/(A+B)×100% либо отдельный показатель C по правой шкале. Пример: замеряемые и незамеряемые скважины. Для C учитываются только корректные значения в строках с парой A/B. Нулевой знаменатель не даёт процента.','A and B are nonnegative quantities in identical units, complete pairs only. Bars show sums of A and B; line is share A/(A+B)×100% or separate C on right axis. Example: measured and unmeasured wells. C uses valid values on A/B-paired rows. Zero denominator gives no percentage.'],
 ['Кольцо, Парето и план-факт','Doughnut, Pareto and plan vs actual','Кольцо — доли неотрицательных сумм либо количества числовых записей; мелкие категории объединяются в «Прочие» при числе категорий больше восьми. Парето сортирует группы по убыванию и показывает их накопленную долю от суммы всех групп. План-факт: A — план, B — факт; по сопоставимым строкам считаются факт−план и факт/план×100%. Используйте неотрицательные аддитивные итоги за сопоставимые периоды.','Doughnut displays nonnegative sums or numeric counts; small categories are combined into Other if more than eight. Pareto sorts groups descending and plots cumulative share of all groups. Plan/actual: A=plan, B=actual; matched rows yield actual−plan and actual/plan×100%. Use nonnegative additive totals for comparable periods.'],
 ['Фильтры и детализация','Filters and drill-down','Добавьте до пяти фильтров по любым столбцам (точное совпадение) и диапазон дат. Нажмите на диаграмму или выберите группу, чтобы увидеть исходные строки. Можно применить группу как общий фильтр, например сначала месторождение, затем куст, скважину. На графике до 30 групп, в таблице и детализации до 100 строк; все результаты выгружаются.','Add up to five exact-match filters on any columns and a date range. Click chart or select group to inspect source records. Apply group as a global filter, e.g. field, pad, well. Up to 30 chart groups and 100 table/detail rows are previewed; full results are exported.'],
 ['Сохранение и ограничения','Save and limits','Сохранение конфигурации в браузер или JSON сохраняет названия столбцов и настройки окон, но не строки данных и не значения фильтров. Для восстановления загрузите лист с теми же заголовками. XLSX содержит текущую выборку, показатели, замечания и сводку каждого настроенного окна. Обработка локальная; не подключена к корпоративным системам. Суммирование процентов и пересекающихся итогов не допускается без корректной методики.','Save configuration to browser or JSON: headers and panel settings, but no records or filter values. Restore on a sheet with identical headers. XLSX contains filtered records, metrics, issues and each configured panel summary. Processing is local, with no corporate-system connection. Do not sum percentages or overlapping totals without a valid methodology.']
];
function labels(){let w={bi_back:['← МЕНЮ','← MENU'],bi_title:['ATA ДАШБОРД','ATA DASHBOARD'],bi_quick:['Быстрый анализ','Quick analysis'],bi_help_label:['ⓘ Руководство по конструктору','ⓘ Builder guide'],bi_intro:['Конструктор производственных аналитических панелей','Production dashboard builder'],bi_file_label:['Таблица XLSX / CSV','XLSX / CSV table'],bi_sheet_label:['Лист','Sheet'],bi_empty:['Загрузите таблицу, чтобы создать аналитическую панель.','Import a table to create a dashboard.'],bi_add:['+ Аналитическое окно','+ Add panel'],bi_add_filter:['+ Фильтр','+ Filter'],bi_reset_filters:['Сбросить фильтры','Reset filters'],bi_export:['Выгрузить Excel','Export Excel'],bi_save:['Сохранить настройки','Save settings'],bi_load:['Восстановить настройки','Restore settings'],bi_cfg_export:['Скачать JSON настроек','Download settings JSON'],bi_cfg_import_label:['Загрузить JSON настроек','Import settings JSON']};for(let [id,v] of Object.entries(w))$(id).textContent=L(...v);$('bi_full').textContent=presentation?L('Выйти из полноэкранного режима','Exit full screen'):L('Полноэкранный режим','Full screen');let h=$('bi_help');h.replaceChildren();help.forEach(a=>h.append(node('h4',L(a[0],a[1])),node('p',L(a[2],a[3]))));if(head.length)renderSource();}
function init(){labels();$('bi_file').onchange=e=>readFile(e.target.files[0]);$('bi_sheet').onchange=e=>chooseSheet(+e.target.value);$('bi_add').onclick=()=>{if(widgets.length<12){widgets.push(defaultWidget());renderCards();}};$('bi_add_filter').onclick=()=>{if(filters.length<5){filters.push({col:-1,value:''});renderFilters();}};$('bi_reset_filters').onclick=()=>{filters.forEach(f=>f.value='');date.from=date.to='';activeDetail=null;setStatus('','');renderFilters();renderCards();};$('bi_export').onclick=exportXlsx;$('bi_save').onclick=saveConfig;$('bi_load').onclick=loadConfig;$('bi_cfg_export').onclick=exportConfig;$('bi_config_file').onchange=e=>importConfig(e.target.files[0]);$('bi_full').onclick=()=>togglePresentation(!presentation);$('bi_back').onclick=()=>{if(presentation)togglePresentation(false);nav('dash');};$('bi_quick').onclick=()=>{if(presentation)togglePresentation(false);ataOpenSuite('dashboard');};document.addEventListener('fullscreenchange',()=>{if(presentation&&!document.fullscreenElement){presentation=false;$('v_ata_bi').classList.remove('bi_present');$('bi_full').textContent=L('Полноэкранный режим','Full screen');}});$('lang_toggle_btn')?.addEventListener('click',()=>setTimeout(labels,0));if(window.MANUAL?.ru&&window.MANUAL?.en)for(let k of ['ru','en']){let en=k==='en',title=en?'ATA DASHBOARD':'ATA ДАШБОРД',m=window.MANUAL[k].find(x=>x.title===title);let body=help.map(a=>a[en?3:2]);if(m&&Array.isArray(m.body))m.body.unshift(...body);else window.MANUAL[k].push({icon:'',title,body});}}
window.ataOpenBI=()=>{labels();nav('v_ata_bi');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
