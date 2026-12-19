/* ATA engineering tools — original, local-only, bilingual. */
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
const numeric=v=>{if(blank(v)||invalid(v))return NaN;let x=String(v).trim();if(/[\u00a0\u202f ]/.test(x)){if(!/^[+-]?\d{1,3}(?:[\u00a0\u202f ]\d{3})+(?:[.,]\d+)?(?:[eE][+-]?\d+)?$/.test(x))return NaN;x=x.replace(/[\u00a0\u202f ]/g,'');}x=x.replace(',','.');return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)?Number(x):NaN;};
const N=v=>{let n=numeric(v);return Number.isFinite(n)&&Math.abs(n)<=1e15?n:NaN;};
const finite=Number.isFinite,fmt=v=>v==null||typeof v==='number'&&!finite(v)?'—':typeof v==='number'?v.toLocaleString(window.atLang==='en'?'en-US':'ru-RU',{maximumFractionDigits:6}):String(v);
const field=(key,r,e,type='text',opts)=>({key,r,e,type,opts});
const T=(k,r,e)=>field(k,r,e),Q=(k,r,e)=>field(k,r,e,'num'),D=(k,r,e)=>field(k,r,e,'date'),S=(k,r,e,opts)=>field(k,r,e,'select',opts);
const today=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const day=v=>{let s=normalize(v);if(invalid(v)||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;let t=Date.parse(s+'T00:00:00Z');return finite(t)&&new Date(t).toISOString().slice(0,10)===s?t/86400000:NaN;};
const textOK=v=>!blank(v)&&!invalid(v);
const pair=(r,e)=>[r,e];
const words=(r,e)=>L(r,e);
const heading=(...t)=>t.map(v=>Array.isArray(v)?L(...v):v);
const issue=(r,e)=>L(r,e);
const configs={
 control:{name:['КОНТРОЛЬ','CONTROL'],title:['Технологический контроль','Process control'],intro:['Контроль измерений по заданным вами границам.','Check measurements against your own limits.'],fields:[T('asset','Скважина / объект','Well / asset'),T('parameter','Параметр','Parameter'),T('unit','Единица','Unit'),Q('value','Факт','Actual'),Q('low','Нижняя граница','Lower limit'),Q('high','Верхняя граница','Upper limit')],help:[
 ['Как настроить','Setup','Для каждой строки задайте объект, показатель, единицу, факт и хотя бы одну границу. Границы должны соответствовать утверждённому режиму и условиям измерения. Программа не назначает технологические нормы.','Enter asset, parameter, unit, value and at least one approved limit. Limits must match measurement conditions. The tool does not assign operating norms.'],
 ['Интерпретация','Interpretation','Факт ниже минимума или выше максимума — отклонение; точное равенство считается в границах. Перепутанные границы, отсутствие факта или дубликаты ключа объект + показатель + единица не оцениваются. Например, 48 при диапазоне 40–45 — выше на 3.','Below lower or above upper is a deviation; equality is within limits. Reversed limits, missing values or duplicate asset/parameter/unit keys are unassessed. Example: 48 versus 40–45 is 3 above.']]},
 forecast:{name:['ПРОГНОЗ','FORECAST'],title:['Прогноз по истории','Historical forecast'],intro:['Линейная экстраполяция одного временного ряда.','Linear extrapolation of one time series.'],fields:[D('date','Дата (ГГГГ-ММ-ДД)','Date (YYYY-MM-DD)'),Q('value','Значение','Value')],settings:[T('unit','Показатель и единица','Metric and unit'),Q('horizon','Горизонт, дней (1–90)','Horizon, days (1–90)')],defaults:{horizon:'7'},help:[
 ['Исходные данные','Input','Загрузите один сопоставимый ряд одного объекта и показателя (например, дебит в м³/сут). Даты в формате ГГГГ-ММ-ДД; в Excel преобразуйте даты в текст этого формата. Минимум три уникальные даты, не более одного измерения на дату.','Import one comparable series for one asset and metric. Dates must be text YYYY-MM-DD. At least three unique dates; one measurement per date.'],
 ['Модель и ограничения','Model & limitations','Метод наименьших квадратов: y = a + b·t, где t — число дней от первой даты. R² показывает соответствие историческим данным, не вероятность будущего результата. Прогноз условный, не учитывает ремонты, сезонность, режимы, ограничения. Отрицательные значения не обрезаются; проверяйте физический смысл. Не используйте прогноз как оперативную уставку.','Least squares y = a + b·t with t in days from first observation. R² measures historical fit, not future probability. Conditional extrapolation ignores interventions, seasons and constraints. Negative values are not clipped; verify physical meaning. Do not use as an operating setpoint.']]},
 economics:{name:['ЭКОНОМИКА','ECONOMICS'],title:['Экономический эффект','Economic effect'],intro:['Сравнение денежных потоков мероприятия с базой.','Compare intervention cash flows with baseline.'],fields:[T('action','Мероприятие','Intervention'),Q('base_revenue','Выручка до, ₽/сут','Baseline revenue, RUB/day'),Q('new_revenue','Выручка после, ₽/сут','New revenue, RUB/day'),Q('base_cost','Затраты до, ₽/сут','Baseline cost, RUB/day'),Q('new_cost','Затраты после, ₽/сут','New cost, RUB/day'),Q('investment','Разовые затраты, ₽','One-time cost, RUB'),Q('days','Период, сут','Period, days')],help:[
 ['Ввод','Inputs','Для каждого мероприятия задайте сопоставимые суточные денежные потоки в рублях и разовые затраты. Все суммы без смешения НДС и других учётных методик. Если показатель действительно нулевой, введите 0; пустое поле не считается нулём.','Enter comparable daily cash flows in RUB and one-time cost. Use consistent tax/accounting treatment. Enter zero explicitly; blanks are not zero.'],
 ['Формулы','Formulas','Прирост маржи за сутки = (выручка после − затраты после) − (выручка до − затраты до). Чистый эффект = прирост × дни − разовые затраты. Простая окупаемость = разовые затраты / положительный прирост за сутки. ROI = чистый эффект / разовые затраты × 100% (если затраты > 0). Это упрощённая недисконтированная оценка без налогов, рисков и изменения потоков.','Daily margin increase = (new revenue − new cost) − (baseline revenue − baseline cost). Net effect = increase × days − one-time cost. Simple payback = one-time cost / positive daily increase. ROI = net effect / one-time cost × 100% when cost > 0. Simplified undiscounted estimate excluding taxes, risk and changing flows.']]},
 audit:{name:['АУДИТ','AUDIT'],title:['Аудит данных','Data audit'],intro:['Поиск пропусков, дубликатов и статистических выбросов.','Detect missing fields, duplicates and statistical outliers.'],fields:[T('asset','Идентификатор записи','Record ID'),T('parameter','Параметр / однородная группа','Metric / homogeneous group'),T('unit','Единица','Unit'),Q('value','Значение','Value')],help:[
 ['Качество данных','Data quality','Ключ — идентификатор + параметр + единица. Пустые поля, нечисловые значения и повторяющиеся ключи отмечаются, исключаются из статистики. Объединяйте только сопоставимые значения одного показателя и единицы.','Key is ID + metric + unit. Missing fields, non-numeric values and duplicated keys are flagged and excluded from statistics. Group only comparable values of the same metric and unit.'],
 ['Выбросы','Outliers','Для групп от 8 корректных записей рассчитываются квартиль Q1, Q3 (линейная интерполяция), IQR = Q3−Q1. Выброс: значение ниже Q1−1,5·IQR или выше Q3+1,5·IQR. При IQR=0 статистическая оценка пропускается. Выброс — повод для проверки, не доказательство ошибки.','For groups with at least 8 valid records, calculate Q1 and Q3 by linear interpolation, IQR=Q3−Q1. Flag values outside Q1−1.5·IQR and Q3+1.5·IQR. Skip statistical assessment if IQR=0. An outlier is not proof of error.']]},
 atlas:{name:['АТЛАС','ATLAS'],title:['Инженерный атлас','Engineering atlas'],intro:['Интерактивные учебные схемы и назначение узлов.','Interactive educational diagrams and component functions.'],fields:[],help:[
 ['Использование','Use','Выберите оборудование и узел на схеме. Пояснения описывают назначение элементов. Схемы условные, без привязки к конкретной конструкции и масштабу. Для монтажа, ремонта и эксплуатации используйте утверждённую документацию и паспорт оборудования.','Select equipment and a component. Descriptions explain functions. Schematics are conceptual and not to scale or tied to a specific design. Use approved documentation and equipment manuals for installation, maintenance and operation.']]},
 builder:{name:['КОНСТРУКТОР','BUILDER'],title:['Конструктор расчётов','Calculator builder'],intro:['Создание собственного расчёта на пользовательской формуле.','Create your own calculation using a custom formula.'],fields:[T('variable','Переменная (латиница)','Variable (Latin characters)'),Q('value','Значение','Value'),T('unit','Единица (справочно)','Unit (reference)')],settings:[T('name','Название расчёта','Calculation name'),T('formula','Формула (например a*b/100)','Formula (e.g. a*b/100)'),T('unit','Единица результата','Result unit')],help:[
 ['Формула','Formula','Имена переменных: латинские буквы, цифры и подчёркивание, начало с буквы. До 20 уникальных переменных. Поддерживаются +, −, *, /, ^, скобки и функции sqrt(x), abs(x), min(a,b), max(a,b), ln(x). Десятичная точка в формуле; запятая разделяет аргументы. Пример a*b/100 при a=200, b=15 даёт 30.','Variable names start with a Latin letter, followed by letters, digits or underscore. Up to 20 unique variables. Operators +, -, *, /, ^, parentheses and functions sqrt, abs, min, max, ln. Decimal point in formulas; comma separates arguments. Example a*b/100 with a=200, b=15 gives 30.'],
 ['Проверка','Validation','Формула разбирается локальным арифметическим парсером, не выполняется как JavaScript. Неизвестные переменные, математически недопустимые результаты и деление на ноль отклоняются. Единицы вводятся справочно; размерность, применимость и инженерную корректность формулы проверяет автор.','A local arithmetic parser evaluates the formula, not JavaScript. Unknown variables, invalid math and division by zero are rejected. Units are informational; the author verifies dimensional consistency, applicability and engineering correctness.']]},
 planner:{name:['ПЛАНИРОВЩИК','PLANNER'],title:['Планирование мероприятий','Intervention planner'],intro:['Реестр задач, сроки, ответственные и просрочки.','Task register, deadlines, owners and overdue actions.'],fields:[T('id','ID','ID'),T('asset','Объект','Asset'),T('task','Мероприятие','Action'),T('owner','Ответственный','Owner'),D('due','Срок (ГГГГ-ММ-ДД)','Due date (YYYY-MM-DD)'),S('status','Статус','Status',[['planned','План','Planned'],['doing','В работе','In progress'],['done','Выполнено','Done']])],settings:[D('asof','Дата контроля','Review date')],help:[
 ['Реестр','Register','Введите уникальный ID, объект, работу, ответственного, дату срока и статус. Для импорта используйте текстовые даты ГГГГ-ММ-ДД и статусы planned, doing, done (допустимы русские подписи). Дата контроля задаётся вручную.','Enter unique ID, asset, action, owner, due date and status. Import dates as YYYY-MM-DD and statuses planned, doing, done (Russian labels also accepted). Choose review date.'],
 ['Сроки и сохранение','Due dates and saving','Невыполненная задача со сроком раньше даты контроля просрочена; дата контроля — срок сегодня. Выполненные задачи не считаются просроченными; фактическая дата выполнения не оценивается. Сохраните черновик только если это разрешено политикой предприятия; он хранится в браузере устройства, не синхронизируется.','An unfinished task due before review date is overdue; equal is due today. Completed tasks are not flagged overdue; actual completion date is not assessed. Save a draft only if company policy permits; it stays in this browser without synchronization.']]},
 compare:{name:['СРАВНЕНИЕ','COMPARE'],title:['Сравнение до и после','Before/after comparison'],intro:['Сопоставление результатов одного мероприятия.','Compare intervention results.'],fields:[T('asset','Объект','Asset'),T('parameter','Показатель','Metric'),T('unit','Единица','Unit'),Q('before','До','Before'),Q('after','После','After'),S('goal','Желаемое изменение','Desired change',[['up','Рост','Increase'],['down','Снижение','Decrease'],['neutral','Без оценки','No judgement']])],help:[
 ['Сопоставимость','Comparability','Сравнивайте один и тот же показатель, единицу и условия измерения. Используйте сопоставимые периоды, не смешивайте суточные дебиты и накопленные объёмы. Задайте цель: рост, снижение или без оценки.','Compare the same metric, unit and measurement conditions. Use comparable periods; do not mix daily rates and cumulative volumes. Choose increase, decrease or no judgement.'],
 ['Отклонения','Differences','Абсолютная разница = после−до; относительная = разница / |до| × 100% при ненулевой базе. При нуле процент не определён. Оценка по направлению цели не доказывает причинный эффект мероприятия и не учитывает другие ограничения.','Absolute change = after−before; relative = change / |before| × 100% for nonzero baseline. Percent is undefined at zero. Direction-based assessment does not establish causality or account for other constraints.']]},
 dashboard:{name:['ДАШБОРД','DASHBOARD'],title:['Конструктор дашборда','Dashboard builder'],intro:['Группировка числового показателя из таблицы и диаграмма.','Group a numeric field from a table and visualize it.'],fields:[T('group','Группа / объект','Group / asset'),Q('value','Значение','Value')],settings:[T('unit','Показатель и единица','Metric and unit'),S('aggregation','Агрегация','Aggregation',[['sum','Сумма','Sum'],['avg','Среднее','Average'],['min','Минимум','Minimum'],['max','Максимум','Maximum'],['count','Количество','Count']])],help:[
 ['Данные и график','Data and chart','Загрузите таблицу, выберите лист, столбец группировки и числовой показатель. Например, куст и объём нефти за один период. Укажите единицу. Сумма, среднее, минимум, максимум или количество корректных значений считаются по каждой группе.','Import a table, select sheet, grouping column and numeric metric; e.g., pad and oil volume over one period. Enter the unit. Sum, mean, min, max or valid count is calculated per group.'],
 ['Ограничения','Limits','Пустые группы и нечисловые значения исключаются с указанием строки. Суммируйте только аддитивные объёмы; проценты обычно нельзя суммировать, а среднее процентов может требовать весов. На диаграмме до 50 крупнейших по модулю значений; в Excel — все группы.','Missing groups and nonnumeric values are excluded with source row. Sum only additive quantities; percentages generally cannot be summed and averages may require weighting. Chart shows up to 50 largest absolute values; Excel includes every group.']]}
};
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
const headers=(...x)=>heading(...x);
const rowLabel=pair('Строка','Row'),statusLabel=pair('Результат','Result'),assetLabel=pair('Объект','Asset'),metricLabel=pair('Показатель','Metric'),unitLabel=pair('Единица','Unit');
const fail=(r,e)=>{throw Error(L(r,e));};
const keyOf=(v,idx)=>idx.every(i=>textOK(v[i]))?JSON.stringify(idx.map(i=>normalize(v[i]))):null;
function keyCounts(rows,idx){let m=new Map();for(let {v} of rows){let k=keyOf(v,idx);if(k!==null)m.set(k,(m.get(k)||0)+1);}return m;}
const validKey=(v,idx,m)=>{let k=keyOf(v,idx);return k!==null&&m.get(k)===1;};
const quantile=(a,p)=>{let t=(a.length-1)*p,i=Math.floor(t);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(t-i);};
function evaluateFormula(expression,vars){
 let s=String(expression).trim().replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');if(!s||s.length>500)throw Error('formula');
 let tok=[],p=0;while(p<s.length){let rest=s.slice(p),m=rest.match(/^\s+/)||rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)||rest.match(/^[A-Za-z][A-Za-z0-9_]*/)||rest.match(/^[+\-*/^(),]/);if(!m)throw Error('token');if(!/^\s/.test(m[0]))tok.push(m[0]);p+=m[0].length;}if(tok.length>250)throw Error('tokens');
 let i=0;const peek=()=>tok[i],take=t=>peek()===t?(i++,true):false,check=x=>{if(!finite(x))throw Error('nonfinite');return x;};
 const fn={sqrt:[1,Math.sqrt],abs:[1,Math.abs],ln:[1,Math.log],min:[2,Math.min],max:[2,Math.max]};
 function atom(){if(take('(')){let x=expr();if(!take(')'))throw Error('paren');return x;}let t=tok[i++];if(!t)throw Error('operand');if(/^[.\d]/.test(t))return check(Number(t));if(!/^[A-Za-z]/.test(t))throw Error('identifier');if(take('(')){if(!Object.hasOwn(fn,t))throw Error('function');let args=[expr()];while(take(','))args.push(expr());if(!take(')')||args.length!==fn[t][0])throw Error('args');return check(fn[t][1](...args));}if(!vars.has(t))throw Error('unknown');return vars.get(t);}
 function power(){let x=atom();if(take('^'))x=check(x**unary());return x;}
 function unary(){if(take('+'))return unary();if(take('-'))return -unary();return power();}
 function term(){let x=unary();while(peek()==='*'||peek()==='/'){let op=tok[i++],y=unary();x=check(op==='*'?x*y:x/y);}return x;}
 function expr(){let x=term();while(peek()==='+'||peek()==='-'){let op=tok[i++],y=term();x=check(op==='+'?x+y:x-y);}return x;}
 let v=expr();if(i!==tok.length)throw Error('trailing');return check(v);
}
function compute(id,rows,s){
 let result={headers:[],rows:[],summary:[],issues:[],chart:[]};let r=result;
 const bad=(line,why)=>r.issues.push([line,why]);
 const count=(label,n)=>r.summary.push([label,n]);
 if(!rows.length)fail('Нет заполненных строк.','No populated rows.');
 switch(id){
 case 'control':{
  r.headers=headers(rowLabel,assetLabel,metricLabel,unitLabel,pair('Факт','Actual'),pair('Низ','Low'),pair('Верх','High'),statusLabel,pair('Отклонение от границы','Limit deviation'));
  let keys=keyCounts(rows,[0,1,2]),ok=0,low=0,high=0;
  for(let {line,v} of rows){let x=N(v[3]),lo=N(v[4]),hi=N(v[5]),status,delta=null;
   if(!validKey(v,[0,1,2],keys)||!finite(x)||(!blank(v[4])&&!finite(lo))||(!blank(v[5])&&!finite(hi))||(!finite(lo)&&!finite(hi))||(finite(lo)&&finite(hi)&&lo>hi)){status=L('Не оценено','Unassessed');bad(line,L('Ключ, факт или границы некорректны','Invalid key, value or limits'));}
   else if(finite(lo)&&x<lo){status=L('Ниже границы','Below limit');delta=x-lo;low++;}
   else if(finite(hi)&&x>hi){status=L('Выше границы','Above limit');delta=x-hi;high++;}
   else{status=L('В границах','Within limits');delta=0;ok++;}
   r.rows.push([line,...v.slice(0,3).map(scalar),finite(x)?x:null,finite(lo)?lo:null,finite(hi)?hi:null,status,delta]);}
  count(L('В границах','Within limits'),ok);count(L('Ниже','Below'),low);count(L('Выше','Above'),high);count(L('Не оценено','Unassessed'),r.issues.length);break;}
 case 'forecast':{
  let h=N(s.horizon);if(!textOK(s.unit)||!Number.isInteger(h)||h<1||h>90)fail('Укажите показатель, единицу и горизонт 1–90 дней.','Specify metric, unit and horizon of 1–90 days.');
  let dateCounts=new Map();rows.forEach(({v})=>{let d=day(v[0]);if(finite(d))dateCounts.set(d,(dateCounts.get(d)||0)+1);});let a=[];
  for(let {line,v} of rows){let d=day(v[0]),y=N(v[1]);if(!finite(d)||!finite(y)||dateCounts.get(d)!==1)bad(line,L('Дата, значение или повтор даты','Invalid date, value or duplicate date'));else a.push({d,y});}
  a.sort((a,b)=>a.d-b.d);if(a.length<3)fail('Нужно не менее трёх корректных уникальных дат.','At least three valid unique dates required.');
  let start=a[0].d,last=a.at(-1).d,n=a.length,meanX=a.reduce((q,z)=>q+z.d-start,0)/n,meanY=a.reduce((q,z)=>q+z.y,0)/n,ssx=0,sxy=0,ssy=0;
  a.forEach(z=>{let dx=z.d-start-meanX,dy=z.y-meanY;ssx+=dx*dx;sxy+=dx*dy;ssy+=dy*dy;});let b=sxy/ssx,intercept=meanY-b*meanX,predict=d=>intercept+b*(d-start),sse=a.reduce((q,z)=>q+(z.y-predict(z.d))**2,0),r2=ssy>0?Math.max(0,Math.min(1,1-sse/ssy)):null;
  if(!finite(b)||!finite(predict(last+h)))fail('Модель не рассчитана.','Model cannot be calculated.');
  const dates=d=>new Date(d*86400000).toISOString().slice(0,10);
  r.headers=headers(pair('Дата','Date'),pair('Тип','Type'),pair('Факт','Actual'),pair('Линия тренда / прогноз','Trend / forecast'));
  r.rows=a.map(z=>[dates(z.d),L('История','History'),z.y,predict(z.d)]);for(let i=1;i<=h;i++)r.rows.push([dates(last+i),L('Прогноз','Forecast'),null,predict(last+i)]);
  r.lineChart={history:a.map(z=>({x:z.d,y:z.y})),trend:[{x:start,y:predict(start)},{x:last,y:predict(last)}],forecast:[{x:last,y:predict(last)},{x:last+h,y:predict(last+h)}]};
  count(L('Показатель','Metric'),scalar(s.unit));count(L('Корректных дат','Valid dates'),n);count(L('Наклон за день','Slope per day'),b);count('R²',r2);count(L('Прогноз на последний день','Final day forecast'),predict(last+h));count(L('Ошибки исключены','Issues excluded'),r.issues.length);break;}
 case 'economics':{
  r.headers=headers(rowLabel,pair('Мероприятие','Action'),pair('Прирост маржи, ₽/сут','Margin gain, RUB/day'),pair('Чистый эффект, ₽','Net effect, RUB'),pair('Простая окупаемость, сут','Simple payback, days'),pair('ROI, %','ROI, %'));
  let valid=0;for(let {line,v} of rows){let a=v.slice(1).map(N);if(!textOK(v[0])||a.some(x=>!finite(x)||x<0)||a[5]<=0){bad(line,L('Заполните название, суммы ≥ 0 и период > 0','Enter name, nonnegative amounts and positive period'));continue;}let [br,nr,bc,nc,c,d]=a,margin=(nr-nc)-(br-bc),net=margin*d-c;valid++;r.rows.push([line,scalar(v[0]),margin,net,margin>0?c/margin:null,c>0?100*net/c:null]);}count(L('Рассчитано','Calculated'),valid);count(L('Ошибки','Issues'),r.issues.length);break;}
 case 'audit':{
  let counts=keyCounts(rows,[0,1,2]),groups=new Map(),valid=0,outliers=0,unassessed=0;
  r.headers=headers(rowLabel,assetLabel,metricLabel,unitLabel,pair('Значение','Value'),pair('Низ IQR','IQR lower'),pair('Верх IQR','IQR upper'),statusLabel);
  for(let {v} of rows)if(validKey(v,[0,1,2],counts)&&finite(N(v[3]))){let k=keyOf(v,[1,2]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(N(v[3]));}
  let bounds=new Map();for(let [k,a] of groups){a.sort((x,y)=>x-y);if(a.length>=8){let q1=quantile(a,.25),q3=quantile(a,.75),iqr=q3-q1;if(iqr>0)bounds.set(k,[q1-1.5*iqr,q3+1.5*iqr]);}}
  for(let {line,v} of rows){let n=N(v[3]),b=bounds.get(keyOf(v,[1,2])),st;
   if(!validKey(v,[0,1,2],counts)||!finite(n)){st=L('Ошибка данных','Data issue');bad(line,L('Пропуск, дубликат или нечисловое значение','Missing, duplicate or nonnumeric value'));b=null;}
   else{valid++;if(!b){st=L('Недостаточно данных / IQR=0','Insufficient data / IQR=0');unassessed++;}else if(n<b[0]||n>b[1]){st=L('Выброс','Outlier');outliers++;}else st=L('В диапазоне IQR','Within IQR fences');}
   r.rows.push([line,...v.slice(0,3).map(scalar),finite(n)?n:null,b?.[0]??null,b?.[1]??null,st]);}
  count(L('Корректных записей','Valid records'),valid);count(L('Ошибки данных','Data issues'),r.issues.length);count(L('Выбросы','Outliers'),outliers);count(L('Без статистической оценки','Not statistically assessed'),unassessed);break;}
 case 'builder':{
  if(!textOK(s.name)||!textOK(s.formula)||!textOK(s.unit)||rows.length>20)fail('Введите название, формулу, единицу и до 20 переменных.','Enter name, formula, unit and up to 20 variables.');
  let vars=new Map();for(let {line,v} of rows){let k=normalize(v[0]),n=N(v[1]);if(!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(k)||!finite(n)||vars.has(k)||invalid(v[0]))fail('Некорректная или повторная переменная: строка '+line,'Invalid or duplicate variable: row '+line);vars.set(k,n);}
  let answer;try{answer=evaluateFormula(s.formula,vars);}catch(e){fail('Проверьте синтаксис, имена переменных и допустимость операций.','Check syntax, variable names and mathematical domain.');}
  count(L('Расчёт','Calculation'),scalar(s.name));count(L('Формула','Formula'),scalar(s.formula));count(L('Результат','Result'),answer);count(L('Единица','Unit'),scalar(s.unit));r.headers=headers(pair('Переменная','Variable'),pair('Значение','Value'),unitLabel);r.rows=rows.map(({v})=>[normalize(v[0]),N(v[1]),scalar(v[2])]);break;}
 case 'planner':{
  let asof=day(s.asof);if(!finite(asof))fail('Укажите дату контроля.','Enter review date.');let keys=keyCounts(rows,[0]),todo=0,overdue=0,done=0,todayCount=0;
  r.headers=headers(rowLabel,pair('ID','ID'),assetLabel,pair('Мероприятие','Action'),pair('Ответственный','Owner'),pair('Срок','Due'),pair('Статус','Status'),pair('Контроль','Review'),pair('Дней просрочки','Overdue days'));
  for(let {line,v} of rows){let d=day(v[4]),st=normalize(v[5]).toLowerCase(),state=new Map(Object.entries({'planned':'planned','план':'planned','doing':'doing','в работе':'doing','in progress':'doing','done':'done','выполнено':'done'})).get(st),review,late=null;
   if(!validKey(v,[0],keys)||!v.slice(1,4).every(textOK)||!finite(d)||!state){review=L('Не оценено','Unassessed');bad(line,L('Ключ, поля, дата или статус некорректны','Invalid key, fields, date or status'));}
   else if(state==='done'){done++;review=L('Выполнено','Done');}
   else{todo++;late=Math.max(0,asof-d);if(late>0){overdue++;review=L('Просрочено','Overdue');}else if(d===asof){todayCount++;review=L('Срок сегодня','Due today');}else review=L('В сроке','Not due');}
   r.rows.push([line,...v.map(scalar),review,late]);}
  count(L('Открыто','Open'),todo);count(L('Просрочено','Overdue'),overdue);count(L('Срок сегодня','Due today'),todayCount);count(L('Выполнено','Done'),done);count(L('Ошибки','Issues'),r.issues.length);break;}
 case 'compare':{
  let keys=keyCounts(rows,[0,1,2]),valid=0;
  r.headers=headers(rowLabel,assetLabel,metricLabel,unitLabel,pair('До','Before'),pair('После','After'),pair('Разница','Change'),pair('Изменение, %','Change, %'),pair('По цели','Goal direction'));
  for(let {line,v} of rows){let a=N(v[3]),b=N(v[4]),g=normalize(v[5]).toLowerCase(),direction=new Map(Object.entries({'up':'up','рост':'up','increase':'up','down':'down','снижение':'down','decrease':'down','neutral':'neutral','без оценки':'neutral','no judgement':'neutral','':'neutral'})).get(g);
   if(!validKey(v,[0,1,2],keys)||!finite(a)||!finite(b)||!direction){bad(line,L('Ключ, значения или цель некорректны','Invalid key, values or goal'));continue;}
   let d=b-a,st=direction==='neutral'?L('Без оценки','Not assessed'):d===0?L('Без изменения','Unchanged'):(direction==='up'?d>0:d<0)?L('В сторону цели','Toward goal'):L('Против цели','Against goal');valid++;r.rows.push([line,...v.slice(0,3).map(scalar),a,b,d,a!==0?100*d/Math.abs(a):null,st]);}
  count(L('Сравнено','Compared'),valid);count(L('Ошибки','Issues'),r.issues.length);break;}
 case 'dashboard':{
  let agg=s.aggregation;if(!textOK(s.unit)||!['sum','avg','min','max','count'].includes(agg))fail('Укажите показатель, единицу и агрегацию.','Enter metric, unit and aggregation.');
  let groups=new Map(),valid=0;
  for(let {line,v} of rows){let n=N(v[1]);if(!textOK(v[0])||!finite(n)){bad(line,L('Пустая группа или нечисловое значение','Missing group or nonnumeric value'));continue;}let k=normalize(v[0]);let a=groups.get(k)||{n:0,sum:0,min:Infinity,max:-Infinity};a.n++;a.sum+=n;a.min=Math.min(a.min,n);a.max=Math.max(a.max,n);groups.set(k,a);valid++;}
  const val=a=>({sum:a.sum,avg:a.sum/a.n,min:a.min,max:a.max,count:a.n})[agg];
  r.headers=headers(pair('Группа','Group'),pair('Значение','Value'),pair('Корректных записей','Valid records'));r.rows=[...groups].map(([k,a])=>[k,val(a),a.n]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
  r.chart=r.rows.slice(0,50).map(a=>[a[0],a[1]]);count(L('Показатель','Metric'),scalar(s.unit));count(L('Агрегация','Aggregation'),L(...configs.dashboard.settings[1].opts.find(x=>x[0]===agg).slice(1)));count(L('Групп','Groups'),groups.size);count(L('Корректных записей','Valid records'),valid);count(L('Ошибки','Issues'),r.issues.length);break;}
 default:fail('Модуль недоступен.','Module unavailable.');
 }
 return r;
}
const atlas=[
 {title:['УЭЦН в скважине','ESP in a well'],kind:'well',parts:[
  ['Устье','Wellhead','Обеспечивает герметизированное присоединение подземного оборудования к наземной обвязке.','Provides a sealed interface between downhole equipment and surface piping.'],
  ['НКТ','Tubing','Канал подъёма добываемой жидкости к поверхности.','Conveys produced fluid to the surface.'],
  ['ЭЦН','ESP','Многоступенчатый центробежный насос передаёт энергию жидкости.','Multistage centrifugal pump transfers energy to the fluid.'],
  ['Приём','Intake','Область поступления жидкости в насосную компоновку.','Fluid entry into the pump assembly.'],
  ['Гидрозащита','Protector','Разделяет среды и компенсирует изменение объёма жидкости двигателя в зависимости от исполнения.','Separates fluids and compensates motor fluid volume changes, depending on design.'],
  ['ПЭД','Motor','Приводит насос во вращение.','Drives the pump.'],
  ['Обсадная колонна','Casing','Формирует и поддерживает конструкцию ствола скважины.','Forms and supports the wellbore structure.']]},
 {title:['Устьевая арматура','Wellhead assembly'],kind:'tree',parts:[
  ['Верхний узел','Top assembly','Предусматривает подключение оборудования над центральным проходом в зависимости от исполнения.','Provides a connection above the central bore, depending on design.'],
  ['Боковой отвод','Side outlet','Подключает технологическую линию к центральному проходу.','Connects process piping to the central bore.'],
  ['Запорный узел','Isolation valve','Предназначен для перекрытия потока согласно конструкции и регламенту.','Used to isolate flow according to design and procedures.'],
  ['Трубная головка','Tubing head','Обеспечивает подвеску и герметизацию НКТ согласно конструкции.','Supports and seals tubing according to design.']]},
 {title:['Трёхфазный сепаратор','Three-phase separator'],kind:'separator',parts:[
  ['Вход','Inlet','Вводит многофазный поток в ёмкость.','Introduces multiphase flow into the vessel.'],
  ['Газовая зона','Gas space','Пространство над жидкой фазой для отделения газа.','Space above liquid for gas separation.'],
  ['Нефтяная зона','Oil region','Область накопления отделяемой нефтяной фазы.','Region for accumulation of separated oil.'],
  ['Водяная зона','Water region','Область накопления отделяемой водной фазы.','Region for accumulation of separated water.'],
  ['Выходы','Outlets','Отдельные линии отвода фаз; реальная конфигурация зависит от исполнения.','Separate phase outlets; actual layout depends on design.']]},
 {title:['Центробежный насос','Centrifugal pump'],kind:'pump',parts:[
  ['Всасывание','Suction','Подвод жидкости к входу рабочего колеса.','Feeds fluid to the impeller inlet.'],
  ['Рабочее колесо','Impeller','Передаёт энергию жидкости при вращении.','Transfers energy to fluid through rotation.'],
  ['Корпус','Casing','Ограждает проточную часть и направляет поток.','Encloses the wetted passage and guides flow.'],
  ['Нагнетание','Discharge','Отвод жидкости из насоса.','Carries fluid away from the pump.'],
  ['Привод','Drive','Передаёт механическую энергию рабочему колесу.','Transfers mechanical energy to the impeller.']]},
 {title:['Узел учёта','Metering assembly'],kind:'meter',parts:[
  ['Входной участок','Inlet section','Подводит среду к измерительному участку.','Conveys fluid to the measurement section.'],
  ['Расходомер','Flowmeter','Измеряет расход по принципу, зависящему от типа прибора.','Measures flow using a principle dependent on instrument type.'],
  ['Датчик давления','Pressure sensor','Измеряет давление в точке установки.','Measures pressure at the installation point.'],
  ['Датчик температуры','Temperature sensor','Измеряет температуру среды в точке установки.','Measures fluid temperature at the installation point.'],
  ['Вычислитель','Flow computer','Обрабатывает сигналы измерений по настроенной методике.','Processes measurements using configured methodology.']]}
];
let atlasIndex=0,atlasPart=0;
function drawAtlas(canvas,eq,selected){
 const c=canvas.getContext('2d');if(!c)return;const w=640,h=360;canvas.width=w;canvas.height=h;
 const bg='#122032',grid='#213348',fg='#b8d5ed',active='#ffb547',blue='#477ba8';c.fillStyle=bg;c.fillRect(0,0,w,h);c.lineWidth=1;c.strokeStyle=grid;for(let x=0;x<w;x+=24){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}for(let y=0;y<h;y+=24){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
 const color=i=>i===selected?active:fg;
 function box(x,y,a,b,i,fill='#24415d'){c.fillStyle=fill;c.strokeStyle=color(i);c.lineWidth=i===selected?4:2;c.fillRect(x,y,a,b);c.strokeRect(x,y,a,b);}
 function pipe(points,i,thick=8){c.strokeStyle=color(i);c.lineWidth=thick;c.lineJoin='round';c.beginPath();points.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
 function circle(x,y,r,i,fill='#24415d'){c.fillStyle=fill;c.strokeStyle=color(i);c.lineWidth=i===selected?4:2;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();}
 function badge(x,y,i){circle(x,y,13,i,bg);c.font='bold 13px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color(i);c.fillText(String(i+1),x,y);}
 if(eq.kind==='well'){box(242,64,156,278,6,'#162a3d');box(302,70,36,116,1);box(284,186,72,48,2);box(284,234,72,24,3);box(284,258,72,28,4);box(284,286,72,42,5);box(270,30,100,34,0);pipe([[320,30],[320,16],[430,16]],0);[[385,47],[350,126],[368,210],[368,246],[368,272],[368,309],[410,326]].forEach(([x,y],i)=>badge(x,y,i));}
 if(eq.kind==='tree'){pipe([[320,52],[320,278]],0,18);box(283,30,74,36,0);pipe([[320,140],[510,140]],1,18);box(436,121,42,38,1);box(295,173,50,45,2);box(245,248,150,60,3);badge(380,48,0);badge(510,112,1);badge(368,195,2);badge(415,280,3);}
 if(eq.kind==='separator'){box(140,90,360,192,1,'#243b55');box(142,150,356,65,2,'#795824');box(142,215,356,65,3,'#205a83');pipe([[45,136],[140,136]],0);pipe([[320,90],[320,42],[550,42]],4);pipe([[500,180],[555,180],[555,210]],4);pipe([[500,250],[585,250],[585,295]],4);badge(90,110,0);badge(180,120,1);badge(320,180,2);badge(320,248,3);badge(570,42,4);}
 if(eq.kind==='pump'){circle(310,180,104,2);pipe([[55,180],[208,180]],0,20);circle(310,180,65,1,blue);for(let j=0;j<6;j++){let a=j*Math.PI/3;pipe([[310+20*Math.cos(a),180+20*Math.sin(a)],[310+59*Math.cos(a+.5),180+59*Math.sin(a+.5)]],1,5);}pipe([[340,80],[340,35],[565,35]],3,18);box(455,145,120,70,4);pipe([[414,180],[455,180]],4);badge(95,150,0);badge(310,180,1);badge(240,270,2);badge(560,62,3);badge(515,235,4);}
 if(eq.kind==='meter'){pipe([[30,185],[610,185]],0,20);box(215,152,90,66,1);pipe([[365,185],[365,125]],2);circle(365,105,24,2);pipe([[435,185],[435,125]],3);circle(435,105,24,3);box(280,20,110,42,4);c.setLineDash([5,5]);pipe([[260,152],[260,41],[280,41]],4,2);pipe([[365,81],[365,62]],4,2);pipe([[435,81],[435,41],[390,41]],4,2);c.setLineDash([]);badge(95,150,0);badge(260,185,1);badge(365,105,2);badge(435,105,3);badge(335,41,4);}
}
function renderAtlas(root){
 root.replaceChildren();let select=node('select');atlas.forEach((v,i)=>option(select,String(i),L(...v.title)));select.value=String(atlasIndex);select.onchange=()=>{atlasIndex=+select.value;atlasPart=0;renderAtlas(root);};let label=node('label',L('Оборудование','Equipment'));label.append(select);root.append(label);let eq=atlas[atlasIndex],canvas=node('canvas');canvas.className='as_diagram';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',L(...eq.title));root.append(canvas);drawAtlas(canvas,eq,atlasPart);let picks=node('div');picks.className='as_picks';eq.parts.forEach((p,i)=>{let b=node('button',(i+1)+' · '+L(p[0],p[1]));b.type='button';b.className='btn btn-outline as_small'+(i===atlasPart?' as_selected':'');b.setAttribute('aria-pressed',String(i===atlasPart));b.onclick=()=>{atlasPart=i;renderAtlas(root);};picks.append(b);});root.append(picks);let desc=node('div');desc.className='as_card';let p=eq.parts[atlasPart];desc.append(node('h4',L(p[0],p[1])),node('p',L(p[2],p[3])),node('p',L('Условная схема · не в масштабе','Conceptual diagram · not to scale')));root.append(desc);
}
const ids=Object.keys(configs),states={};let current='control';
function getState(id){if(!states[id]){let c=configs[id],settings={};for(let f of c.settings||[])settings[f.key]=c.defaults?.[f.key]??(f.type==='date'?today():f.type==='select'?f.opts[0][0]:'');states[id]={settings,manual:[Array(c.fields.length).fill('')],mode:'manual',raw:[],sheets:[],sheet:0,map:[],name:'',ticket:0,busy:false,output:null,fileStatus:''};}return states[id];}
const C=()=>configs[current],ST=()=>getState(current);
function invalidate(st=ST()){st.output=null;if(st===ST()){$('as_result').hidden=true;$('as_status').textContent='';}}
function clearState(){let st=ST();st.ticket++;delete states[current];render();}
function control(f,v,change){let el=node(f.type==='select'?'select':'input');if(f.type==='select'){option(el,'',L('— выберите —','— select —'));f.opts.forEach(x=>option(el,x[0],L(x[1],x[2])));}else{el.type=f.type==='date'?'date':'text';if(f.type==='num')el.inputMode='decimal';el.maxLength=f.type==='num'?40:500;}el.value=v??'';el.oninput=()=>change(el.value);el.onchange=()=>change(el.value);let lab=node('label',L(f.r,f.e));lab.append(el);return lab;}
function renderSettings(){let root=$('as_settings'),c=C(),st=ST();root.replaceChildren();root.hidden=!c.settings?.length;for(let f of c.settings||[])root.append(control(f,st.settings[f.key],v=>{st.settings[f.key]=v;invalidate(st);}));}
function renderManual(){let root=$('as_manual_rows'),c=C(),st=ST();root.replaceChildren();st.manual.forEach((v,i)=>{let card=node('div');card.className='as_row';let head=node('div');head.className='as_rowhead';head.append(node('b',L('Строка ','Row ')+(i+1)));let del=node('button',L('Удалить','Remove'));del.className='btn btn-outline as_small';del.type='button';del.onclick=()=>{st.manual.splice(i,1);if(!st.manual.length)st.manual.push(Array(c.fields.length).fill(''));invalidate(st);renderManual();};head.append(del);card.append(head);let grid=node('div');grid.className='as_grid';c.fields.forEach((f,j)=>grid.append(control(f,v[j],x=>{v[j]=x;invalidate(st);})));card.append(grid);root.append(card);});$('as_add').disabled=st.manual.length>=(current==='builder'?20:50);}
function renderMap(){let root=$('as_mapping'),st=ST(),c=C();root.replaceChildren();if(!st.raw.length)return;for(let [j,f] of c.fields.entries()){let label=node('label',L(f.r,f.e)),select=node('select');option(select,'',L('— не выбран —','— not mapped —'));st.raw[0].forEach((v,i)=>option(select,String(i),col(i)+' · '+normalize(v)));select.value=st.map[j]??'';select.onchange=()=>{st.map[j]=select.value;invalidate(st);};label.append(select);root.append(label);}}
const setFileStatus=(st,r,e)=>{st.fileStatus=[r,e];if(st===ST())$('as_file_status').textContent=L(r,e);};
function fileUI(){let st=ST();$('as_sheet').replaceChildren();st.sheets.forEach((s,i)=>option($('as_sheet'),String(i),s.name));$('as_sheet').value=String(st.sheet);$('as_file_status').textContent=st.fileStatus?L(...st.fileStatus):'';$('as_run').disabled=st.busy;renderMap();}
function autoMap(st,c){st.map=c.fields.map(f=>{let matches=st.raw[0].map((v,i)=>[normalize(v).toLowerCase(),i]).filter(([v])=>[f.key,f.r.toLowerCase(),f.e.toLowerCase()].includes(v));return matches.length===1?String(matches[0][1]):'';});}
async function chooseSheet(id,index){let st=getState(id),c=configs[id],t=++st.ticket;st.sheet=index;st.raw=[];st.map=[];st.busy=true;invalidate(st);if(st===ST())fileUI();try{let raw=normalizeRows(await st.sheets[index].load());if(t!==st.ticket)return;st.raw=raw;autoMap(st,c);setFileStatus(st,st.name+' · '+(raw.length-1)+' строк',st.name+' · '+(raw.length-1)+' rows');}catch(e){if(t===st.ticket)setFileStatus(st,'Лист не прочитан: проверьте первую строку и ограничения.','Cannot read sheet: check header and limits.');}finally{if(t===st.ticket){st.busy=false;if(st===ST())fileUI();}}}
async function readFile(id,file){let st=getState(id),t=++st.ticket;st.raw=[];st.sheets=[];st.map=[];st.name='';st.sheet=0;invalidate(st);if(!file){st.busy=false;setFileStatus(st,'','');if(st===ST())fileUI();return;}st.busy=true;setFileStatus(st,'Чтение файла…','Reading file…');if(st===ST())fileUI();try{if(file.size>MAX_FILE)throw Error('size');let list;if(/\.xlsx$/i.test(file.name))list=await loadXlsx(await file.arrayBuffer());else if(/\.csv$/i.test(file.name))list=[{name:'CSV',load:async()=>parseCSV(await file.text())}];else throw Error('format');if(t!==st.ticket)return;st.sheets=list;st.name=file.name;await chooseSheet(id,0);}catch(e){if(t===st.ticket){st.busy=false;setFileStatus(st,'Поддерживаются XLSX и CSV UTF-8 до 10 МБ. Файл не прочитан.','Supports XLSX and UTF-8 CSV up to 10 MB. File unreadable.');if(st===ST())fileUI();}}}
function modeUI(){let st=ST();$('as_manual').hidden=st.mode!=='manual';$('as_import').hidden=st.mode!=='import';$('as_mode').value=st.mode;$('as_save').hidden=$('as_load').hidden=$('as_forget').hidden=!['planner','builder'].includes(current);$('as_run').disabled=st.mode==='import'&&st.busy; }
function dataRows(st){let rows;if(st.mode==='manual')rows=st.manual.map((v,i)=>({line:i+1,v:v.slice()}));else{let used=st.map.filter(x=>x!==''&&x!==undefined);if(st.busy||!st.raw.length||!used.length||new Set(used).size!==used.length)fail('Выберите лист и уникальные столбцы.','Select sheet and distinct columns.');rows=st.raw.slice(1).map((r,i)=>({line:i+2,v:C().fields.map((f,j)=>st.map[j]===''||st.map[j]===undefined?'':r[+st.map[j]]??'')}));}return rows.filter(a=>a.v.some(v=>!blank(v)));}
function makeTable(headers,rows){let t=node('table'),thead=node('thead'),tr=node('tr');headers.forEach(v=>tr.append(node('th',v)));thead.append(tr);t.append(thead);let body=node('tbody');rows.forEach(row=>{let tr=node('tr');row.forEach((v,i)=>{let td=node('td',fmt(v));if(typeof v==='string'){if(/^(В границах|В сроке|Выполнено|В сторону цели|Within limits|Not due|Done|Toward goal)$/.test(v))td.className='as_ok';if(/^(Ниже границы|Выше границы|Просрочено|Выброс|Против цели|Below limit|Above limit|Overdue|Outlier|Against goal)$/.test(v))td.className='as_bad';if(/^(Не оценено|Ошибка данных|Срок сегодня|Unassessed|Data issue|Due today)$/.test(v))td.className='as_warn';}tr.append(td);});body.append(tr);});t.append(body);return t;}
function lineChart(data){let cv=node('canvas');cv.className='as_diagram';cv.width=720;cv.height=340;cv.setAttribute('role','img');cv.setAttribute('aria-label',L('Исторический ряд и прогноз','History and forecast'));let c=cv.getContext('2d');if(!c)return cv;let all=[...data.history,...data.trend,...data.forecast],xmin=Math.min(...all.map(a=>a.x)),xmax=Math.max(...all.map(a=>a.x)),ymin=Math.min(...all.map(a=>a.y)),ymax=Math.max(...all.map(a=>a.y));if(ymin===ymax){let d=Math.max(1,Math.abs(ymin)*.05);ymin-=d;ymax+=d;}let x=v=>66+(v-xmin)/(xmax-xmin)*620,y=v=>280-(v-ymin)/(ymax-ymin)*245;c.fillStyle='#122032';c.fillRect(0,0,720,340);c.font='12px system-ui';c.fillStyle='#c9d6e5';c.strokeStyle='#31465e';c.lineWidth=1;for(let i=0;i<5;i++){let val=ymin+(ymax-ymin)*i/4,yy=y(val);c.beginPath();c.moveTo(66,yy);c.lineTo(686,yy);c.stroke();c.fillText(Number(val.toPrecision(4)),5,yy+4);}function path(a,color,dash){c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=2;c.beginPath();a.forEach((p,i)=>i?c.lineTo(x(p.x),y(p.y)):c.moveTo(x(p.x),y(p.y)));c.stroke();c.setLineDash([]);}path(data.history,'#61bdf9',[]);path(data.trend,'#e1e9f2',[4,4]);path(data.forecast,'#ffb547',[8,4]);c.fillStyle='#c9d6e5';c.fillText(new Date(xmin*86400000).toISOString().slice(0,10),66,305);c.fillText(new Date(xmax*86400000).toISOString().slice(0,10),610,305);return cv;}
function renderResult(){let st=ST(),r=st.output;if(!r)return;let root=$('as_result_content');root.replaceChildren();let cards=node('div');cards.className='as_metrics';r.summary.forEach(([k,v])=>{let a=node('div');a.className='as_metric';a.append(node('span',k),node('strong',fmt(v)));cards.append(a);});root.append(cards);
 if(r.lineChart){root.append(lineChart(r.lineChart),node('p',L('Голубой — история · белый пунктир — тренд · оранжевый пунктир — прогноз','Blue — history · white dashed — trend · orange dashed — forecast')));}
 if(r.chart.length){let chart=node('div');chart.className='as_chart';let max=Math.max(...r.chart.map(a=>Math.abs(a[1])),1e-100);for(let [g,n] of r.chart){let row=node('div');row.className='as_barrow';let text=node('div');text.className='as_bartext';text.append(node('span',g),node('b',fmt(n)));let track=node('div');track.className='as_track';let bar=node('div');bar.className='as_bar '+(n<0?'negative':'positive');bar.style.width=(Math.abs(n)/max*50)+'%';track.append(bar);row.append(text,track);chart.append(row);}root.append(chart,node('p',L('Шкала симметрична относительно нуля; цветом выделен знак.','Symmetric scale around zero; color indicates sign.')));}
 const table=node('div');table.className='as_scroll';table.append(makeTable(r.headers,r.rows.slice(0,100)));root.append(table);if(r.rows.length>100)root.append(node('p',L('Первые 100 строк. Полный результат в XLSX.','First 100 rows. Full results in XLSX.')));
 if(r.issues.length){let a=node('div');a.className='as_scroll';a.append(node('h4',L('Замечания','Issues')),makeTable(headers(rowLabel,pair('Причина','Reason')),r.issues.slice(0,100)));root.append(a);if(r.issues.length>100)root.append(node('p',L('Полный список замечаний в XLSX.','All issues are in XLSX.')));}
 $('as_result').hidden=false;
}
function run(){let st=ST();invalidate(st);try{const rows=dataRows(st);let r=compute(current,rows,st.settings);r.input=rows;r.settings={...st.settings};r.source=st.mode==='import'?st.name+' / '+st.sheets[st.sheet]?.name:'manual';st.output=r;renderResult();}catch(e){$('as_status').textContent=e.message||L('Ошибка расчёта','Calculation error');}}
function exportResult(){let r=ST().output;if(!r)return;try{let c=C(),summary=[['ATA '+current.toUpperCase()],['Source',r.source],...Object.entries(r.settings),[],...r.summary];download(workbook([['Summary',summary],['Results',[r.headers,...r.rows]],['Issues',[[L('Строка','Row'),L('Причина','Reason')],...r.issues]],['Input',[['Row',...c.fields.map(f=>f.key)],...r.input.map(a=>[a.line,...a.v.map(scalar)])]]]),'ATA_'+current.toUpperCase()+'_'+today()+'.xlsx');}catch(e){$('as_status').textContent=L('Не удалось создать файл.','Cannot create file.');}}
function template(){let c=C();download(workbook([['Data',[c.fields.map(f=>f.key)]],['Info',c.fields.map(f=>[f.key,f.r,f.e,f.opts?.map(a=>a[0]).join(', ')||''])]]),'ATA_'+current.toUpperCase()+'_template.xlsx');}
function saveDraft(){let st=ST();if(!['builder','planner'].includes(current)||st.mode!=='manual'){ $('as_status').textContent=L('Сохранение черновика доступно для ручного ввода.','Draft saving is available for manual entry.');return;}try{localStorage.setItem('ata-suite-draft-'+current,JSON.stringify({settings:st.settings,manual:st.manual}));$('as_status').textContent=L('Черновик сохранён в этом браузере.','Draft saved in this browser.');}catch(e){$('as_status').textContent=L('Сохранение недоступно.','Draft storage unavailable.');}}
function loadDraft(){try{let raw=JSON.parse(localStorage.getItem('ata-suite-draft-'+current)||'null'),c=C(),st=ST();if(!raw||!Array.isArray(raw.manual)||raw.manual.length>50||!raw.manual.length||raw.manual.some(v=>!Array.isArray(v)||v.length!==c.fields.length||v.some(x=>typeof x!=='string')))throw Error();st.manual=raw.manual;for(let f of c.settings||[])if(typeof raw.settings?.[f.key]==='string')st.settings[f.key]=raw.settings[f.key];st.mode='manual';invalidate(st);render();$('as_status').textContent=L('Черновик открыт.','Draft loaded.');}catch(e){$('as_status').textContent=L('Сохранённый черновик не найден.','No saved draft found.');}}
function forgetDraft(){try{localStorage.removeItem('ata-suite-draft-'+current);$('as_status').textContent=L('Черновик удалён из браузера.','Draft removed from this browser.');}catch(e){$('as_status').textContent=L('Хранилище недоступно.','Storage unavailable.');}}
function renderLabels(){for(let id of ids){let el=$('nav_ata_'+id+'_label');if(el)el.textContent='ATA\n'+L(...configs[id].name);}let w={as_back:['← МЕНЮ','← MENU'],as_help_label:['ⓘ Пояснение к модулю','ⓘ Module guide'],as_mode_label:['Источник данных','Data source'],as_manual_opt:['Ручной ввод','Manual input'],as_import_opt:['Импорт XLSX / CSV','Import XLSX / CSV'],as_add:['+ Строка','+ Row'],as_template:['Скачать шаблон XLSX','Download XLSX template'],as_sheet_label:['Лист','Sheet'],as_run:['РАССЧИТАТЬ / ПРОВЕРИТЬ','CALCULATE / CHECK'],as_export:['Скачать XLSX','Download XLSX'],as_clear:['Очистить ввод','Clear input'],as_save:['Сохранить черновик на устройстве','Save draft on device'],as_load:['Открыть черновик','Load draft'],as_forget:['Удалить черновик','Delete draft']};for(let [k,v] of Object.entries(w))$(k).textContent=L(...v);}
function render(){renderLabels();let c=C(),st=ST();$('as_title').textContent='ATA '+L(...c.name);$('as_intro').textContent=L(...c.intro);let h=$('as_help');h.replaceChildren();for(let a of c.help)h.append(node('h4',L(a[0],a[1])),node('p',L(a[2],a[3])));if(current!=='atlas')h.append(node('h4',L('Импорт, экспорт и конфиденциальность','Import, export and privacy')),node('p',L('До 50 строк вручную (в конструкторе 20); XLSX/CSV UTF-8 до 10 МБ, 5000 строк, 100 столбцов, первая строка — заголовки. Выберите соответствие столбцов. Формулы Excel нужно заменить значениями. Данные не отправляются на сервер; черновики только по отдельной кнопке. XLSX содержит сводку, результаты, замечания и исходные строки.','Up to 50 manual rows (20 in builder); XLSX/UTF-8 CSV up to 10 MB, 5000 rows, 100 columns, first row headers. Map fields. Replace Excel formulas with values. No upload; drafts saved only by an explicit button. XLSX includes summary, results, issues and input.')));
 $('as_atlas').hidden=current!=='atlas';$('as_tools').hidden=current==='atlas';$('as_result').hidden=true;$('as_status').textContent='';if(current==='atlas'){renderAtlas($('as_atlas'));return;}renderSettings();renderManual();fileUI();modeUI();$('as_file').value='';if(st.output){try{let old=st.output,r=compute(current,old.input,old.settings);r.input=old.input;r.settings=old.settings;r.source=old.source;st.output=r;renderResult();}catch(e){invalidate(st);}}
}
function init(){renderLabels();$('as_mode').onchange=()=>{ST().mode=$('as_mode').value;invalidate();modeUI();};$('as_add').onclick=()=>{let st=ST();if(st.manual.length<(current==='builder'?20:50)){st.manual.push(Array(C().fields.length).fill(''));invalidate();renderManual();}};$('as_file').onchange=e=>readFile(current,e.target.files[0]);$('as_sheet').onchange=e=>chooseSheet(current,+e.target.value);$('as_run').onclick=run;$('as_export').onclick=exportResult;$('as_template').onclick=template;$('as_clear').onclick=clearState;$('as_save').onclick=saveDraft;$('as_load').onclick=loadDraft;$('as_forget').onclick=forgetDraft;$('lang_toggle_btn')?.addEventListener('click',()=>setTimeout(render,0));if(window.MANUAL?.ru&&window.MANUAL?.en)for(let k of ['ru','en'])for(let [id,c] of Object.entries(configs))window.MANUAL[k].push({icon:'',title:'ATA '+c.name[k==='en'?1:0],body:c.help.map(a=>a[k==='en'?3:2])});}
window.ataOpenSuite=id=>{if(!Object.hasOwn(configs,id))return;current=id;render();nav('v_ata_suite');};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
