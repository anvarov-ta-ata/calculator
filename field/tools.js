// Profiles and printouts stay on this device. No form data sent to a server.
globalThis.ATAField=(()=>{
 const $=id=>document.getElementById(id), U=ATAUnits, version='2026.12.21-F3';
 const L=(ru,en)=>window.appLang==='en'?en:ru;
 const storage='ata.field.profiles.1';
 const fields='p_field p_kp p_skv p_depth p_h2o_vis field_kpr field_ppl pump_depth pump_gf esp_sel_ek tmpn_s tmpn_l field_esp field_cable tmpn_taps twin_nkt1'.split(' ');
 function read(){const r=JSON.parse(localStorage.getItem(storage)||'[]');if(!Array.isArray(r))throw Error();return r}
 function values(group){return Object.fromEntries(Object.entries(group).map(([k,el])=>{
   if(el.validity?.badInput)throw Error();
   const v=el.value;
   return [k,el.hasAttribute?.('list')&&Number.isFinite(U.number(v))?String(U.number(v)):v];
 }))}
 function set(el,v){
   if(!el||typeof v!=='string')return;
   el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function id(){return U.key({field:$('p_field').value,kp:$('p_kp').value,skv:$('p_skv').value})}
 function active(){return read().find(x=>x.id===id())}
 function message(){alert(L('Проверьте ввод и доступность локального хранилища.','Check your inputs and local storage availability.'))}
 function list(){
   const sel=$('field_list');
   sel.replaceChildren(new Option(L('Выберите профиль','Choose profile'),''));
   for(const x of read())sel.add(new Option(JSON.parse(x.id).filter(Boolean).join(' / '),x.id));
   sel.value=active()?.id||'';
 }
 function save(){
   const data=values(Object.fromEntries(fields.map(k=>[k,$(k)])));
   if(!data.p_field.trim()||!data.p_skv.trim())return alert(L('Укажите месторождение и номер скважины.','Enter field and well number.'));
   for(const k of fields.filter(k=>!['p_field','p_kp','p_skv','field_esp','field_cable','tmpn_taps'].includes(k))){
     if(!data[k])continue;
     const n=U.number(data[k]);
     if(!(n>=0)||(!n&&!['p_h2o_vis','pump_gf'].includes(k))||(k==='p_h2o_vis'&&n>100))return alert('Проверьте: '+k);
   }
   const records=read(),old=records.find(x=>x.id===id());
   if(old&&!confirm(L('Обновить профиль этой скважины?','Update this well profile?')))return;
   const row={id:id(),data,sets:old?.sets||{}};
   localStorage.setItem(storage,JSON.stringify([...records.filter(x=>x.id!==row.id),row]));
   list();$('field_info').textContent=L('Сохранено на устройстве','Saved on device');
 }
 function load(remove){
   const records=read(),row=records.find(x=>x.id===$('field_list').value);if(!row)return;
   if(remove){
     if(confirm(L('Удалить профиль и его сценарии?','Delete profile and presets?'))){
       localStorage.setItem(storage,JSON.stringify(records.filter(x=>x!==row)));list();
       $('field_info').textContent=L('Профиль удалён. Поля не очищены.','Profile removed. Fields retained.');
     }return;
   }
   const d=row.data;
   if(!confirm(L('Подставить профиль и очистить предыдущие рабочие замеры в форме? Журнал сохранится.','Apply profile and clear previous readings from the form? Journal retained.')))return;
   for(const k of 'nd rz rb rl f i z ppr tdv tgr qm3 nst_zat nst_nkt note'.split(' '))set($('p_'+k),'');
   for(const k of fields)set($(k),d[k]??'');
   for(const k of ['pump_wc','esp_sel_wc'])set($(k),d.p_h2o_vis??'');
   for(const k of ['pump_nd','pump_ru','pump_pz','tmpn_out','esp_sel_q','esp_sel_h'])set($(k),'');
   for(const k of ['res_params','res_tmpn','res_pump_head','res_esp_sel','res_vfd_adv'])if($(k))$(k).style.display='none';
   $('field_info').textContent=L('Профиль загружен. Проверьте поля перед расчётом.','Profile applied. Verify inputs.');
 }
 function preset(name,group,write){
   try{
    const records=read(),row=records.find(x=>x.id===id());
    if(!row)return alert(L('Сначала сохраните или выберите скважину в параметрах.','Save or select a well first.'));
    const caption=JSON.parse(row.id).join(' / ');
    if(write){
      if(!confirm(L('Сохранить исходные данные для ','Save inputs for ')+caption+'?'))return;
      row.sets[name]=values(group);localStorage.setItem(storage,JSON.stringify(records));
    }else{
      const data=row.sets[name];
      if(!data)return alert(L('Нет сохранённого сценария для ','No preset for ')+caption);
      if(!confirm(L('Заменить поля данными профиля ','Replace inputs with preset for ')+caption+'?'))return;
      for(const [k,el] of Object.entries(group))set(el,data[k]);
    }
   }catch{message()}
 }
 function btn(parent,label,fn){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.style.cssText='font:inherit;font-size:.71rem;color:inherit;background:transparent;border:1px solid #8886;border-radius:8px;padding:8px;cursor:pointer';
   b.onclick=ev=>{ev.stopPropagation();fn()};parent.appendChild(b);
 }
 function toolbar(parent,key,group){
   const bar=document.createElement('div');bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:8px 0';
   parent.appendChild(bar);
   btn(bar,L('Сохранить сценарий','Save preset'),()=>preset(key(),group(),true));
   btn(bar,L('Подставить','Apply preset'),()=>preset(key(),group(),false));
   return bar;
 }
 function protocol(card,group){
   const local=v=>v&&typeof v==='object'?v[window.appLang]||v.ru||v.en||'':String(v??'');
   const data=values(group),rows=card.calc(data);
   if(!Array.isArray(rows)||!rows.length||rows.some(r=>/NaN|Infinity/.test(String(r[1]))))return alert(L('Проверьте исходные данные','Check inputs'));
   const w=window.open('','_blank');if(!w)return alert(L('Разрешите всплывающие окна для печати','Allow pop-ups for printing'));
   const doc=w.document;
   function add(tag,text){const el=doc.createElement(tag);el.textContent=text;doc.body.appendChild(el);return el}
   doc.title='ATA — '+local(card.title);
   add('style','body{font:15px/1.45 Arial,sans-serif;max-width:850px;margin:5%;color:#191c22}p{margin:5px 0;white-space:pre-line}h2{break-after:avoid}button{padding:12px}@media print{button{display:none}}');
   add('button',L('Печать / Сохранить в PDF','Print / Save as PDF')).onclick=()=>w.print();
   add('h1',doc.title);add('p',new Date().toLocaleString()+' · '+version+' · '+card.id);
   add('h2',L('Исходные данные','Inputs'));
   for(const f of card.fields){const el=group[f.id];add('p',local(f.label)+': '+(el.selectedOptions?.[0]?.textContent||data[f.id]||'—'))}
   add('h2',L('Результаты и предупреждения','Results and warnings'));
   for(const r of rows)add('p',[local(r[0]),local(r[1])].filter(Boolean).join(' — '));
   add('h2',L('Методика и ограничения','Method and limits'));
   const help=document.createElement('div');help.innerHTML=local(card.help);
   for(const br of help.querySelectorAll('br'))br.replaceWith('\n');
   for(const item of help.querySelectorAll('h4,li,p'))item.append('\n');
   const sections=Array.from(help.querySelectorAll('section'));
   const body=sections.length?sections.filter(x=>!/^04/.test(x.textContent.trim())):[help];
   for(const section of body)if(section.textContent.trim())add('p',section.textContent.trim());
   if(!help.textContent.trim())add('p',L('Отдельное описание методики отсутствует.','No method description available.'));
 }
 const groups=[
  {name:['Парафин','Paraffin'],items:{paraffin_deposition:['По WAT','WAT'],paraffin_temp:['По температуре кристаллизации','Crystallization temperature'],paraffin_capacity:['Сужение прохода','Bore restriction']}},
  {name:['Ингибитор','Inhibitor'],items:{chemical_inhibitor:['С учётом концентрации','With concentration'],chem_inhibitor:['Расход и запас','Dose and stock']}},
  {name:['Опрессовка','Pressure test'],items:{pressure_test:['Параметры испытания','Test inputs'],nkt_pressure_test:['Стенка НКТ','Tubing wall'],adv_pressure_test_integrity:['Проверка ограничений','Pressure limits'],adv_pressure_test_volume:['Объём жидкости','Liquid volume']}}
 ];
 function tag(id){const g=groups.find(x=>Object.hasOwn(x.items,id));return g?L(...g.name)+' · '+L(...g.items[id]):''}
 function add(p,t,s){const a=document.createElement(t);if(s!=null)a.textContent=s;p.appendChild(a);return a}
 const title=c=>typeof c.title==='string'?c.title:c.title[window.appLang]||c.title.ru;
 const recentKey='ata.field.last5';
 function recentIds(){try{const r=JSON.parse(sessionStorage.getItem(recentKey)||'[]');return Array.isArray(r)?r.slice(0,5):[]}catch{return []}}
 function recent(){
  const p=$('field_recent');if(!p)return;p.replaceChildren();
  const list=recentIds().map(id=>window.calcs.find(c=>c.id===id)).filter(Boolean);
  if(!list.length)return;
  add(p,'small',L('Недавние в этой вкладке','Recent in this tab'));
  const bar=add(p,'div');bar.style.cssText='display:flex;flex-wrap:wrap;gap:5px;margin:8px 0';
  const slot=add(p,'div');
  for(const c of list)btn(bar,title(c),()=>{
    const old=Array.from($('fav_grid').children).find(x=>x.dataset.calcId===c.id);
    if(old)return old.scrollIntoView({block:'start'});
    if(slot.firstChild?.dataset.calcId!==c.id)slot.replaceChildren(window.buildAcCard(c,true));
    slot.scrollIntoView({block:'nearest'});
  });
  btn(bar,L('Очистить','Clear'),()=>{try{sessionStorage.removeItem(recentKey);recent()}catch{message()}});
 }
 function checks(kind){
  return ({
   left:L('Сверьте дебит и время замера. Проверьте частоту и паспортные границы. Сопоставьте динамический уровень и давление на приёме с предыдущим замером.','Verify flow and timestamp. Check frequency and rated limits. Compare dynamic level and intake pressure with previous readings.'),
   right:L('Перепроверьте дебит и единицы. Сверьте характеристику насоса при текущей частоте. Проверьте тренды тока и давления на приёме.','Verify flow and units. Check the pump curve at actual frequency. Review current and intake pressure trends.'),
   voltage:L('Сверьте напряжение высокой стороны и ток по журналу СУ. Проверьте длину, сечение и температуру кабеля. Уточните потери фильтра и паспортные отпайки.','Verify secondary voltage and current in controller logs. Check cable length, section and temperature. Verify filter loss and rated taps.'),
   mad:L('Сверьте дату и единицы замера. Сравните с соседними точками и режимом скважины. Подтвердите отклонение повторным замером.','Check timestamps and units. Compare nearby readings and operating conditions. Confirm with a repeat reading.')
  })[kind];
 }
 function matrix(p,kind){
  if(!p)return;
  p.querySelector?.('.field-checks')?.remove();
  if(!kind)return;
  const box=add(p,'details');box.className='field-checks';box.style.cssText='font:inherit;font-size:.78rem;line-height:1.55;margin:8px 0;grid-column:1/-1';
  add(box,'summary',L('Что проверить','What to check'));
  const ul=add(box,'ul');for(const line of checks(kind).split('. '))add(ul,'li',line);
 }
 function diff(plan,fact,unit){
  const x=U.number(fact),d=x-plan,p=100*(d/Math.abs(plan));
  const fmt=v=>(v>0?'+':'')+Number(v.toPrecision(6));
  if(!Number.isFinite(d))return L('Проверьте факт','Check actual');
  return 'Δ '+fmt(d)+' '+(unit==='%'?L('п.п.','pp'):unit)+' · '+(plan===0?L('план = 0, % не определён','zero plan, % undefined'):Number.isFinite(p)?fmt(p)+'%':'—');
 }
 function transfer(bar,k,v){
  const el=$(k);if(!el||!Number.isFinite(v))return;
  const name=k==='pump_wc'?L('Напор','Head'):L('Подбор УЭЦН','ESP selection');
  const label=name+' ← '+(k==='esp_sel_q'?'Q = '+v+' м³/сут':'WC = '+v+'%');
  btn(bar,label,()=>{
   if(!confirm(label+'\n'+L('Перенести значение? Остальные поля проверьте вручную.','Transfer value? Verify other fields manually.')))return;
   window.nav('v_uezn');set(el,String(v));
   $(k==='pump_wc'?'res_pump_head':'res_esp_sel').style.display='none';
   el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
  });
 }
 function result(panel,c,data,rows){
  const p=add(panel,'div');p.className='field-work';p.style.cssText='font-size:.77rem;line-height:1.5;overflow-wrap:anywhere;padding:6px 0';
  panel.prepend(p);
  const text=v=>String(typeof v==='object'&&v?v[window.appLang]??v.ru??'':v??'').replace(/\s+/g,' ').trim();
  const items=(rows||[]).map(r=>[text(r[0]),text(r[1]),r[2]]);
  const bad=!items.length||items.some(([k,v])=>/NaN|Infinity|undefined|Проверьте исход|недопустим|ошибка ввода|введите |не хватает|check input|invalid input|please enter/i.test(k+' '+v));
  const blank=c.fields.some(f=>!String(data[f.id]??'').trim());
  const def=c.fields.some(f=>f.def!=null&&f.def!==''&&String(f.def)===String(data[f.id]));
  const quality=bad?L('Проверьте исходные данные','Check inputs'):blank?L('Есть пустые поля — возможны допущения','Blank fields — defaults may apply'):def?L('Есть значения, совпадающие с исходными','Some values match defaults'):L('Все поля заполнены','All fields filled');
  add(p,'div',quality);
  globalThis.ATAShift?.issue(panel,c,data,rows);
  if(bad)return;
  const usable=items.filter(([k,v])=>k&&v&&!/статус инженерной|engineering audit|ограничения|limitations|границы примен|method limit/i.test(k));
  if(!usable.length)return;
  try{sessionStorage.setItem(recentKey,JSON.stringify([c.id,...recentIds().filter(x=>x!==c.id)].slice(0,5)))}catch{}
  if(c.id==='esp_zone'){
   const zone=items.find(r=>/^(ЗОНА РАБОТЫ|OPERATING ZONE)$/.test(r[0]));
   if(zone?.[2]==='red')matrix(p,/Ниже|Below/.test(zone[1])?'left':'right');
  }
  const box=add(p,'details');box.style.marginTop='6px';
  const numeric=[];
  for(const [label,v] of usable){
   const m=v.match(/^([+−-]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?)\s*([^\d\s]*|[a-zа-яё°%₽µ][a-zа-яё°%₽µ²³·/⁻^0-9.-]*)$/i);
   if(!m||/[:=<>]/.test(m[2])||m[2].startsWith('/'))continue;
   const n=U.number(m[1].replace('−','-'));if(Number.isFinite(n))numeric.push({label,v,n,unit:m[2]});
  }
  add(box,'summary',numeric.length?L('План / факт · Рапорт','Plan / actual · Report'):L('Рапорт','Report'));
  const pick=add(box,'select');pick.setAttribute('aria-label',L('Показатель','Metric'));pick.style.width='100%';
  const options=numeric.length?numeric:usable.map(([label,v])=>({label,v}));
  options.forEach((r,i)=>pick.add(new Option(r.label+': '+r.v,String(i))));
  const actual=add(box,'input');actual.placeholder=L('Факт (необязательно)','Actual (optional)');actual.inputMode='decimal';actual.setAttribute('aria-label',L('Факт','Actual'));actual.hidden=!numeric.length;
  const well=add(box,'input');well.placeholder=L('Куст / скважина (необязательно)','Pad / well (optional)');well.maxLength=80;
  const delta=add(box,'div'),preview=add(box,'textarea');preview.readOnly=true;preview.rows=3;preview.style.width='100%';preview.setAttribute('aria-label',L('Рапорт','Report'));
  function update(){
   const r=options[pick.selectedIndex]||options[0],val=actual.value.trim();
   actual.placeholder=L('Факт','Actual')+(r.unit?' ('+r.unit+')':'');
   delta.textContent=val?diff(r.n,val,r.unit):'';
   msg.textContent='';preview.value=[well.value.trim(),title(c),quality,r.label+': '+r.v,val?L('Факт: ','Actual: ')+val+' '+r.unit+' '+delta.textContent:'',...usable.filter(x=>x[2]==='red'&&x[0]!==r.label).map(x=>x[0]+': '+x[1])].filter(Boolean).join(' | ');
  }
  const msg=add(box,'div');well.oninput=update;pick.onchange=()=>{actual.value='';update()};actual.oninput=update;update();
  btn(box,L('Скопировать для рапорта','Copy for report'),async()=>{
   if(actual.value.trim()&&!Number.isFinite(U.number(actual.value)))return actual.focus();
   try{await navigator.clipboard.writeText(preview.value);msg.textContent=L('Скопировано','Copied')}
   catch{preview.focus();preview.select();msg.textContent=L('Скопируйте выделенный текст','Copy selected text')}
  });
  if(c.id==='watercut'&&String(data.wc??'').trim()&&+data.wc>=0&&+data.wc<=100){
   transfer(p,'pump_wc',+data.wc);transfer(p,'esp_sel_wc',+data.wc);
  }
  if(c.id==='direct'&&+data.v>0&&+data.t>0)transfer(p,'esp_sel_q',Number((1440*data.v/data.t/1000).toPrecision(12)));
 }

 function card(parent,c,group){
   if(parent.dataset)parent.dataset.calcId=c.id;
   const hint=tag(c.id);if(hint)add(parent,'small',hint);
   const resultBox=parent.querySelector?.('.ac-result');
   if(resultBox)for(const el of Object.values(group))el.addEventListener('input',()=>{resultBox.replaceChildren();resultBox.className='ac-result'});

   const bar=toolbar(parent,()=>c.id,()=>group);
   btn(bar,L('Протокол / PDF','Report / PDF'),()=>{try{protocol(c,group)}catch{alert(L('Ошибка протокола. Проверьте поля.','Check report inputs.'))}});
 }
 async function status(){
   const out=$('field_version');
   out.textContent='ATA · '+version+' · '+L('Кэш не подтверждён','Cache unverified');
   try{
     if(!navigator.serviceWorker?.controller)return;
     const cache=await caches.open('ata-calc-v26');
     const paths=['./','index.html','manifest.json','balance.html','kompanovka.html','monitoring.html',...Array.from(document.scripts,x=>x.src).filter(x=>x&&new URL(x).origin===location.origin)];
     const files=await Promise.all(paths.map(x=>cache.match(new URL(x,location.href).href)));
     if(files.every(x=>x?.ok)&& (await Promise.all(files.slice(0,2).map(x=>x.text()))).every(t=>t.includes('data-field-build="'+version+'"')))
       out.textContent='ATA · '+version+' · '+L('Основные файлы в кэше. Онлайн-данные требуют сети.','Core files cached. Live data requires network.');
   }catch{}
 }
 function init(){
   const ops={field_save:save,field_load:()=>load(false),field_delete:()=>load(true)};
   for(const [k,fn] of Object.entries(ops))$(k).onclick=()=>{try{fn()}catch{message()}};
   try{list()}catch{$('field_info').textContent=L('Хранилище недоступно','Storage unavailable')}
   $('field_convert').onclick=()=>{
     const v=k=>$('field_'+k).value;
     const p=U.pressure(v('pressure'),v('from'),v('to'),v('mode'),v('target'),v('atm'));
     $('field_conversion').textContent=Number.isFinite(p)?Number(p.toPrecision(10))+' '+$('field_to').selectedOptions[0].textContent+' · '+$('field_target').selectedOptions[0].textContent:L('Проверьте давление','Check pressure');
   };
   $('field_pressure_box').oninput=()=>{$('field_conversion').textContent=''};
   toolbar($('field_sim'),()=>'sim:'+ $('ata_sim_preset').value,()=>Object.fromEntries(Array.from($('ata_sim_inputs').querySelectorAll('input'),el=>[el.id,el])));
   for(const k of ['p_field','p_kp','p_skv'])$(k).addEventListener('input',()=>{
     $('field_kpr').value='';$('field_ppl').value='';$('field_info').textContent='';
   });
   status();window.addEventListener('online',status);navigator.serviceWorker?.addEventListener('controllerchange',status);
   document.addEventListener('paste',ev=>{
     const el=ev.target;if(el.type!=='number')return;
     const raw=ev.clipboardData?.getData('text');if(raw?.includes(',')&&Number.isFinite(U.number(raw))){ev.preventDefault();set(el,String(U.number(raw)))}
   });
 }
 document.addEventListener('DOMContentLoaded',init);
 return {card,version,recent,tag,result,matrix,diff};
})();
