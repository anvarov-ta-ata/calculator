// Profiles and printouts stay on this device. No form data sent to a server.
globalThis.ATAField=(()=>{
 const $=id=>document.getElementById(id), U=ATAUnits, version='2026.12.21-F1';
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
 function card(parent,c,group){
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
 return {card,version};
})();
