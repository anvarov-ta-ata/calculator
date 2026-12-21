// ATA F3. No network calls. Speech and sharing use the device's own services on request.
globalThis.ATAShift=(()=>{
 const U=ATAUnits,$=id=>document.getElementById(id),L=(r,e)=>window.appLang==='en'?e:r;
 const journal='ata_journal_v1',bin='ata_f3_bin',prefs='ata_f3_limits';
 const stores=[journal,'ata_defect_acts','ata_downtime_acts','ata_fail_log'];
 const keys=new Set(('ata_btn_style ata_calc_history ata_calc_history_v1 ata_disclaimer_v1 ata_fail_log_v1 ata_favorites ata_journal ata_krs_plan ata_krs_plan_v1 ata_lang ata_monitoring_v1 ata_templates ata_templates_v1 ata_theme ata_urals_discount ata_auto_calc_working ata.field.profiles.1 ata_flow_custom_v1 esp_passport esp_passports_v6 ata-suite-projects-v1 ata-dashboard-studio-v1-config ata_f3_params ata_f3_defect ata_f3_downtime').split(' ').concat(stores,bin,prefs));
 const allowed=k=>keys.has(k)||/^ata-suite-draft-[a-z0-9_-]+$/i.test(k);
 const read=(k,f=[])=>{try{return JSON.parse(localStorage.getItem(k)??'null')??f}catch{return f}};
 const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const num=(x,k)=>U.number(x[k]),fmt=n=>Number.isFinite(n)?String(+n.toFixed(2)):'—';
 const add=(p,t,s)=>{const x=document.createElement(t);if(s!=null)x.textContent=s;p.appendChild(x);return x};
 function btn(p,s,f){const b=add(p,'button',s);b.type='button';b.className='btn btn-outline';b.onclick=async()=>{try{await f()}catch(e){alert(L('Операция не завершена. Проверьте данные и свободное место.','Operation failed. Check data and storage.'))}};return b}
 function section(p,name){const d=add(p,'details');d.className='f3';add(d,'summary',name);return d}
 function snapshot(){return Object.fromEntries(Object.keys(localStorage).filter(allowed).map(k=>[k,localStorage.getItem(k)]))}
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 function pack(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
 function unpack(s){const x=atob(s),b=new Uint8Array(x.length);for(let i=0;i<b.length;i++)b[i]=x.charCodeAt(i);return b}
 async function derive(password,salt){
  if(password.length<10||salt.length!==16)throw Error();
  const raw=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function encrypt(data,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const plain=enc.encode(JSON.stringify({data,exported:new Date().toISOString()}));
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(password,salt),plain);
  return {type:'ATA-F3',salt:pack(salt),iv:pack(iv),body:pack(new Uint8Array(body))};
 }
 async function unlock(obj,password){
  if(obj.type!=='ATA-F3')throw Error();
  const iv=unpack(obj.iv);if(iv.length!==12)throw Error();
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await derive(password,unpack(obj.salt)),unpack(obj.body))));
 }
 function check(data){
  if(!data||typeof data!=='object'||Array.isArray(data)||!Object.keys(data).length)throw Error();
  for(const [k,v] of Object.entries(data)){
   if(!allowed(k)||typeof v!=='string'||v.length>10*1024*1024)throw Error();
   if([...stores,bin,'ata.field.profiles.1','ata_favorites','ata_calc_history'].includes(k)&&!Array.isArray(JSON.parse(v)))throw Error();
  }
 }
 function restore(data){
  check(data);
  const before=new Map(Object.keys(data).map(k=>[k,localStorage.getItem(k)])),done=[];
  try{for(const [k,v] of Object.entries(data)){localStorage.setItem(k,v);done.push(k)}}
  catch(e){for(const k of done.reverse()){const v=before.get(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}throw e}
 }
 async function backup(file){
  const pw=$('f3pw'),pass=pw.value;pw.value='';
  try{
   if(file){
    if(file.size>32*1024*1024)throw Error();
    const obj=JSON.parse(await file.text()),legacy=obj.type==='full_backup'&&obj.version===2;
    const box=legacy?obj:await unlock(obj,pass);
    const data=legacy?Object.fromEntries(Object.entries(box.data).filter(([k])=>allowed(k))):box.data;
    check(data);
    if(!confirm((legacy?L('Старая копия без защиты. ','Unprotected legacy file. '):'')+L('Только для своей доверенной копии. Заменить перечисленные разделы? Остальные сохранятся.','Use only your own trusted backup. Replace listed sections? Others remain.')+'\n'+String(box.exported).slice(0,10)+'\n'+Object.keys(data).join(', ')))return;
    restore(data);location.reload();return;
   }
   if(pass.length<10)return alert(L('Задайте пароль от 10 символов.','Use at least 10 characters.'));
   const data=snapshot();check(data);
   const payload=await encrypt(data,pass),a=document.createElement('a');
   const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
   a.download='ATA_F3_'+Date.now()+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch{alert(L('Не удалось обработать копию. Проверьте пароль, файл, данные, свободное место и поддержку Web Crypto (HTTPS).','Check password, backup file, data, storage and Web Crypto (HTTPS).'))}
 }
 function discard(k,id){
  if(!stores.includes(k))return false;
  try{
   const rows=JSON.parse(localStorage.getItem(k)||'[]'),removed=rows.filter(r=>id===undefined||r.id===id);
   if(!removed.length)return false;
   const old=localStorage.getItem(bin),next=rows.filter(r=>!removed.includes(r));
   write(bin,[{k,removed,at:Date.now()},...read(bin)].slice(0,10));
   try{write(k,next)}catch(e){if(old===null)localStorage.removeItem(bin);else localStorage.setItem(bin,old);throw e}
   return true;
  }catch{alert(L('Удаление отменено: проверьте место в хранилище.','Deletion cancelled. Check device storage.'));return false}
 }
 function recover(x){
  const list=read(bin),i=list.findIndex(y=>y.at===x.at&&y.k===x.k);
  if(i<0||!stores.includes(x.k))return;
  const rows=JSON.parse(localStorage.getItem(x.k)||'[]'),items=list[i].removed;
  if(items.some(r=>rows.some(a=>a.id===r.id)))throw Error();
  write(x.k,items.concat(rows));list.splice(i,1);write(bin,list);
 }
 function draft(name){
  const root=$('v_'+name),key='ata_f3_'+name;
  if(!root)return;const inputs=[...root.querySelectorAll('input[id],select[id],textarea[id]')].filter(x=>/^(p_|def_|dt_|field_(kpr|ppl|esp|cable)|map_coords_input)/.test(x.id)&&x.type!=='file');
  const box=add(root,'div');box.className='f3';root.querySelector('.back-btn').after(box);
  const status=add(box,'small');let pending=!!read(key,null);
  const load=btn(box,L('Открыть черновик','Load draft'),()=>{
   const x=read(key,null);if(!x||!confirm(L('Заменить поля формы черновиком? Фото не сохраняются.','Replace form fields with draft? Photos not included.')))return;
   if(name==='defect'&&window._defectPhotos?.length)return alert(L('Сначала сохраните акт с фото.','Save the act with photos first.'));
   pending=false;for(const f of inputs)if(Object.hasOwn(x.data,f.id))f.value=x.data[f.id];
   if(name==='defect'&&Number.isInteger(x.severity))window.setDefectSev(x.severity);
   if(name==='downtime')window.calcDowntime();
   if(name==='params')for(const id of ['res_params','journal_save_msg','f3notice'])if($(id))$(id).style.display='none';
   status.textContent=L('Загружено. Проверьте дату и поля.','Loaded. Verify date and fields.');
  });
  const clear=btn(box,L('Удалить черновик','Discard draft'),()=>{if(confirm(L('Удалить черновик?','Discard draft?'))){pending=false;reset()}});
  function show(x){box.hidden=!x;status.textContent=x?L('Черновик · ','Draft · ')+new Date(x.at).toLocaleString()+(name==='defect'?L(' · без фото',' · no photos'):''):''}
  function reset(){if(pending)return;localStorage.removeItem(key);show(null)}
  function update(ev){
   if(!windowReady)return;
   if(pending){
    if(!ev?.isTrusted)return;
    if(!confirm(L('Заменить ранее сохранённый черновик текущей формой? При отмене прежний черновик сохранится.','Replace existing draft with this form? Cancel to keep the previous draft.'))){status.textContent=L('Сохранён прежний черновик','Previous draft retained');return}
    pending=false;
   }
   if(inputs.some(x=>x.validity?.badInput))return;
   if(name==='params')$('f3notice').style.display='none';
   try{const x={at:Date.now(),data:Object.fromEntries(inputs.map(el=>[el.id,el.value])),severity:name==='defect'?window.defectSev:undefined};write(key,x);show(x)}
   catch{box.hidden=false;status.textContent=L('Черновик не сохранён','Draft not saved')}
  }
  show(read(key,null));for(const f of inputs)for(const type of ['input','change'])f.addEventListener(type,update);
  if(name==='defect')for(const b of root.querySelectorAll('[id^="def_sev_"]'))b.addEventListener('click',update);
  resets[name]=reset;
 }
 let windowReady=false;
 const resets={};
 function clearDraft(k){try{resets[k]?.()}catch{}}
 function stamp(r){
  const s=String(r.date||''),d=s.includes('.')?s.split('.').reverse().join('-'):s,t=r.time||'00:00';
  if(!/^\d{4}-\d\d-\d\d$/.test(d)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))return NaN;
  const n=Date.parse(d+'T'+t);if(!Number.isFinite(n)||new Date(n).getDate()!==+d.slice(-2))return NaN;return n;
 }
 function series(rows,well,until=Date.now()){
  if(!String(well.skv??'').trim()||!String(well.field||well.mest||'').trim()||!String(well.kp??'').trim())return [];
  const unique=new Map();
  for(const row of rows){if(!row||U.key(row)!==U.key(well))continue;
   const t=stamp(row);if(t<until&&!unique.has(t))unique.set(t,row)}
  return [...unique.values()].sort((a,b)=>stamp(b)-stamp(a));
 }
 const defaults={qm3:15,h2o:10,i:10,tdv:10};
 const metrics={qm3:'Q ↓ %',h2o:'WC ↑ '+L('п.п.','pp'),i:'I ↑ %',tdv:'T ↑ °C'};
 function alerts(now,prev,limits){
  if(!prev)return [];
  const list=[];
  for(const k of Object.keys(defaults)){
   const a=num(prev,k),b=num(now,k),pct=k==='qm3'||k==='i';
   if(![a,b].every(Number.isFinite)||pct&&(a<=0||b<0)||k==='h2o'&&(a<0||b<0||a>100||b>100))continue;
   const diff=pct?(b-a)/a*100:b-a;
   if((k==='qm3'?-diff:diff)>limits[k])list.push(metrics[k]+': '+a+' → '+b+' ('+fmt(diff)+')');
  }return list;
 }
 function forecast(rows,k,target){
  if(!['qm3','h2o'].includes(k)||!Number.isFinite(target)||target<0||k==='h2o'&&target>100)return null;
  const a=rows.slice(0,10),t=a.length?stamp(a[0]):NaN;
  const points=a.map(r=>[(stamp(r)-t)/86400000,num(r,k)]);
  if(points.length<3||points.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||y<0||k==='h2o'&&y>100)||points.at(-1)[0]>-1)return null;
  const mean=points.reduce((s,[x])=>s+x,0)/points.length;
  const rate=points.reduce((s,[x,y])=>s+(x-mean)*(y-points[0][1]),0)/points.reduce((s,[x])=>s+(x-mean)**2,0);
  const gap=target-points[0][1],sign=k==='qm3'?-1:1;
  if(gap*sign<=0)return 0;
  const days=gap/rate;
  return rate*sign>0&&Number.isFinite(days)&&days<=365?days:null;
 }
 function well(){return Object.fromEntries(['field','kp','skv'].map(k=>[k,$('p_'+k).value.trim()]))}
 function limits(x){return {...defaults,...read(prefs,{})[U.key(x)]}}
 function previous(row,rows){return series(rows,row,Math.min(Date.now(),stamp(row)))[0]}
 function notice(row,prev){
  const p=$('f3notice');p.style.display='block';p.style.color=prev&&alerts(row,prev,limits(row)).length?'var(--gold)':'';
  if(prev&&!Object.keys(defaults).some(k=>Number.isFinite(num(prev,k))&&Number.isFinite(num(row,k)))){p.textContent=L('Нет пар значений для сравнения.','No comparable readings.');return}
  p.textContent=prev?L('Сравнение с ','Compared with ')+prev.date+' '+prev.time+' · '+(alerts(row,prev,limits(row)).join(' · ')||L('Пороги не превышены по доступным парам.','No thresholds exceeded for available pairs.')):L('Нет предыдущего замера. Проверьте месторождение, куст, скважину и дату.','No prior reading. Check field, pad, well and date.');
 }
 function passport(p){
  const w=well(),key=U.key(w),rows=series(read(journal),w),x=rows[0];
  if(!w.field||!w.kp||!w.skv){add(p,'p',L('В параметрах укажите месторождение, куст и скважину.','Set field, pad and well first.'));return}
  add(p,'h3',Object.values(w).join(' / '));
  const profile=read('ata.field.profiles.1').find(r=>r.id===key)?.data;
  if(profile)add(p,'p',[profile.field_esp,profile.field_cable,profile.p_depth?profile.p_depth+' м':''].filter(Boolean).join(' · '));
  if(x){
   add(p,'p',x.date+' '+x.time+' · '+L('часов с замера: ','hours since reading: ')+fmt((Date.now()-stamp(x))/3600000));
   const changes=alerts(x,rows[1],limits(w));if(changes.length)add(p,'p',changes.join(' · '));
   const hist=section(p,L('История замеров','Measurements')+' · '+rows.length);
   for(const r of rows)add(hist,'p',r.date+' '+r.time+' · Q '+fmt(num(r,'qm3'))+' м³/сут · WC '+fmt(num(r,'h2o'))+'% · I '+fmt(num(r,'i'))+' A · T '+fmt(num(r,'tdv'))+' °C');
   const trend=section(p,L('Сколько осталось до порога','Time to threshold'));
   add(trend,'p',L('Линейная оценка от последнего замера по 3–10 точкам за период от суток. Только для сопоставимых режимов. Горизонт до года.','Linear estimate from latest reading, 3–10 points over at least a day. Comparable conditions only, up to one year.'));
   for(const k of ['qm3','h2o']){
    const label=add(trend,'label',k==='qm3'?'Q ↓ (м³/сут)':'WC ↑ (%)'),el=add(label,'input'),out=add(trend,'p');
    el.inputMode='decimal';el.value=k==='h2o'?'95':'';
    el.oninput=()=>{const days=forecast(rows,k,U.number(el.value));out.textContent=days===null?L('Нет оценки: проверьте цель, данные и направление тренда.','No estimate: check target, data and direction.'):days===0?L('Порог достигнут','Threshold reached'):'≈ '+Math.ceil(days)+L(' сут.',' d')};el.oninput();
   }
  }else add(p,'p',L('Нет датированных замеров','No dated readings'));
  const box=section(p,L('Пороги изменений для скважины','Change thresholds for this well')),inputs={};
  add(box,'p',L('Примерные пороги уведомлений, не уставки оборудования.','Example alerts, not equipment limits.'));
  for(const [k,v] of Object.entries(limits(w))){const el=add(add(box,'label',metrics[k]),'input');el.value=v;el.inputMode='decimal';inputs[k]=el}
  btn(box,L('Сохранить пороги','Save thresholds'),()=>{
   const values=Object.fromEntries(Object.entries(inputs).map(([k,el])=>[k,U.number(el.value)]));
   if(!Object.values(values).every(v=>v>0&&Number.isFinite(v))||values.qm3>100||values.h2o>100)throw Error();
   write(prefs,{...read(prefs,{}),[key]:values});open();
  });
 }
 function parseVoice(text){
  const names={'нд':'nd','динамический уровень':'nd','рз':'rz','затрубное':'rz','рб':'rb','буферное':'rb','частота':'f','f':'f','ток':'i','i':'i'};
  const out={};
  const tail=text.toLowerCase().replace(/(динамический уровень|нд|рз|рб|затрубное|буферное|частота|ток|f|i)\s*[:=]?\s*(-?\d+(?:[.,]\d+)?)/gu,(_,key,val)=>{
   const v=U.number(val),id=names[key];if(!Number.isFinite(v)||v<0||id in out)throw Error();out[id]=v;return '';
  });
  if(!Object.keys(out).length||tail.replace(/[\s.,;]+/g,''))throw Error();return out;
 }
 function voice(p){
  const box=section(p,L('Диктовка параметров','Dictate readings')),speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  add(box,'p',L('Назовите или введите пары: Нд 800, Рз 5, Рб 7, частота 50, ток 31.','Speak or enter pairs in Russian: Нд 800, Рз 5, Рб 7, F 50, I 31.'));
  const el=add(box,'textarea');el.rows=3;el.setAttribute('aria-label',L('Данные замера','Measurements'));
  if(speech)btn(box,L('Диктовать','Dictate'),()=>{
   if(!confirm(L('Браузер может отправить звук на внешний сервер. Продолжить?','Your browser may send audio to a remote service. Continue?')))return;
   const rec=new speech();rec.lang='ru-RU';rec.onresult=e=>{el.value=e.results[0][0].transcript};rec.onerror=()=>alert(L('Введите параметры вручную','Type the readings instead'));rec.start();
  });
  btn(box,L('Проверить и подставить','Review and apply'),()=>{
   let values;try{values=parseVoice(el.value)}catch{return alert(L('Проверьте названия и числа по примеру.','Check names and numbers against the example.'))}
   if(!confirm(Object.entries(values).map(([k,v])=>k.toUpperCase()+' = '+v).join('\n')+L('\nЗаменить эти значения?','\nReplace these values?')))return;
   for(const [k,v] of Object.entries(values)){const input=$('p_'+k);input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}))}
   window.nav('v_params');
  });
 }
 function open(){
  window.nav('v_f3');const p=$('f3main');p.replaceChildren();
  const menu=add(p,'div');menu.className='grid2';
  btn(menu,L('Параметры','Well readings'),()=>window.nav('v_params'));
  for(const [k,name] of [['q_liters',L('Замер дебита','Flow rate')],['probe_hl',L('Вода по пробе','Water cut')],['tmpn_unet',L('ТМПН','Transformer')]]){
   btn(menu,name,()=>{
    const card=$(k).closest('.card'),root=card.closest('.view');window.nav(root.id);
    const bar=add(root,'div');bar.className='f3';root.prepend(bar);
    const hidden=[...root.children].filter(x=>x!==bar&&x!==card&&!x.contains(card));
    hidden.forEach(x=>x.classList.add('f3hide'));card.classList.add('f3large');
    function leave(){hidden.forEach(x=>x.classList.remove('f3hide'));bar.remove();card.classList.remove('f3large');watch.disconnect()}
    const watch=new MutationObserver(()=>{if(!root.classList.contains('active'))leave()});watch.observe(root,{attributes:true,attributeFilter:['class']});
    btn(bar,L('← Смена','← Shift'),()=>{leave();open()});card.scrollIntoView({block:'nearest'});
   });
  }
  btn(menu,L('Рапорт смены','Shift report'),()=>{
   const area=p.querySelector('.f3report')||add(p,'div');area.className='f3report';area.replaceChildren();
   const preview=add(area,'textarea');preview.readOnly=true;preview.rows=7;preview.value=window.buildReportText();
   btn(area,L('Поделиться рапортом','Share report'),()=>window.ataShareData?window.ataShareData({title:'ATA',text:preview.value}):navigator.clipboard.writeText(preview.value));
   preview.focus();preview.scrollIntoView({block:'center'});
  });
  btn(menu,L('Журнал','Journal'),()=>window.nav('v_journal'));
  voice(p);
  const info=section(p,L('Паспорт скважины и прогноз','Well profile and trend'));info.open=true;passport(info);
  const trash=section(p,L('Корзина · последние 10 удалений','Trash · last 10 deletions'));
  const records=read(bin);
  if(!records.length)add(trash,'p',L('Корзина пуста','Trash is empty'));
  for(const x of records)btn(trash,L('Вернуть: ','Restore: ')+[L('Замеры','Measurements'),L('Дефекты','Defects'),L('Простои','Downtime'),L('Отказы','Failures')][stores.indexOf(x.k)]+' × '+x.removed.length+' · '+new Date(x.at).toLocaleString(),()=>{recover(x);open()});
  if(records.length)btn(trash,L('Очистить корзину','Empty trash'),()=>{if(confirm(L('Удалить безвозвратно?','Delete permanently?'))){localStorage.removeItem(bin);open()}});
 }
 function compare(p,total,hf){
  const d=section(p,L('Сравнить: с трением и без','Compare: with and without friction'));
  add(d,'p',L('Без трения: ','Without friction: ')+fmt(total-hf)+' м · '+L('С трением: ','With friction: ')+fmt(total)+' м · Δ '+fmt(hf)+' м');
  add(d,'p',L('Одна и та же однофазная модель. Разница равна заданным потерям, не независимая проверка.','Same single-phase model. Difference equals input losses; not an independent check.'));
 }
 function search(q,all){
  const norm=x=>String(x).toLowerCase().replace(/ё/g,'е').replace(/³/g,'3').replace(/²/g,'2').replace(/[^a-zа-я0-9%]+/g,' ').trim();
  const query=norm(q);if(!query)return [];
  const tokens=query.split(' ').map(t=>({гф:'газовый фактор',квт:'kw',бар:'bar'}[t]||t));
  return all.filter(c=>{
   const line=norm([c.title,...c.fields.map(x=>x.label)].map(x=>typeof x==='string'?x:[x?.ru,x?.en].join(' ')).join(' '));
   const words=line.split(' ');return tokens.every(t=>t==='газовый фактор'?/газов\w* фактор|газовый фактор|газового фактора|гф |\bgor\b|газофактор/.test(line):t==='bar'?words.some(v=>['бар','bar','bara','barg'].includes(v)):t==='kw'?words.includes('квт')||words.includes('kw'):words.some(w=>w===t||t.length>=4&&w.startsWith(t)));
  });
 }
 function gas(p,z,omega){
  if(!p)return;
  const d=section(p,L('Сравнить с идеальным газом','Compare with ideal gas'));
  add(d,'p',(omega===null?'DAK':'Pitzer')+' · Z = '+z.toFixed(4)+' / '+L('идеальный газ','ideal gas')+' · Z = 1 · ΔZ = '+(z-1).toFixed(4));
  add(d,'p',L('Z = 1 — ориентир, не модель реального газа при высоком давлении.','Z = 1 is a reference, not a high-pressure real gas model.'));
 }
 function pipe(data,mu){
  const [f,len,d,rho,v]=['f','L','D','rho','v'].map(k=>num(data,k)),diam=d/1000,visc=mu/1000;
  const re=rho*v*diam/visc,darcy=f*len*rho*v*v/(2*diam)/1e6,poiseuille=32*visc*len*v/diam**2/1e6;
  if(![f,len,diam,rho,v,visc,re,darcy,poiseuille].every(n=>Number.isFinite(n)&&n>0)||re>=2000)return null;
  return {re,darcy,poiseuille};
 }
 function pair(p,data){
  const d=section(p,L('Сравнить: Дарси–Вейсбах / Пуазейль','Compare: Darcy–Weisbach / Poiseuille'));
  add(d,'p',L('Прямая круглая труба, установившееся ламинарное течение ньютоновской жидкости, Re < 2000. Для Дарси используется введённый f.','Straight circular pipe, fully developed laminar Newtonian flow, Re < 2000. Uses entered Darcy f.'));
  const el=add(d,'input');el.placeholder=L('Динамическая вязкость, мПа·с','Dynamic viscosity, mPa·s');el.inputMode='decimal';
  const output=add(d,'p');
  el.oninput=()=>{const r=pipe(data,U.number(el.value));output.textContent=r?'Re = '+fmt(r.re)+' · Darcy = '+r.darcy.toPrecision(5)+' MPa · Poiseuille = '+r.poiseuille.toPrecision(5)+' MPa · Δ = '+(r.darcy-r.poiseuille).toPrecision(4)+' MPa':L('Проверьте данные: положительные значения, Re < 2000.','Check inputs: positive values, Re < 2000.')};
 }
 function issue(p,c,data,rows){
  if(c.id==='friction_loss'&&rows?.length)pair(p,data);
  const d=section(p,L('Сообщить об ошибке','Report an issue'));
  d.ontoggle=()=>{
   if(!d.open||d.querySelector('textarea'))return;
   add(d,'p',L('Удалите закрытые данные перед отправкой. Ничего не отправляется автоматически.','Remove confidential data before sharing. Nothing is sent automatically.'));
   const a=add(d,'textarea');a.rows=6;a.value=['ATA '+ATAField.version+' · '+c.id,JSON.stringify(data),JSON.stringify(rows??null),L('Ожидалось: ','Expected: ')].join('\n');
   btn(d,L('Копировать текст','Copy text'),async()=>{try{await navigator.clipboard.writeText(a.value)}catch{a.focus();a.select()}});
  };
 }
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
  for(const k of ['params','defect','downtime'])draft(k);
  windowReady=true;
 });
 return {pipe,gas,open,previous,notice,clearDraft,discard,backup,compare,issue,search,series,forecast,alerts,parseVoice,encrypt,unlock,restore,snapshot,recover,limits};
})();
