// Run on a GitHub-hosted Linux runner with Chrome. No user profiles or remote data.
const fs=require('node:fs'),{spawnSync}=require('node:child_process'),path=require('node:path'),os=require('node:os');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ata-test-'));
function check(){
 const $=k=>document.getElementById(k);
 function ok(x,k){if(!x)throw Error(k)}
 window.confirm=()=>true;
 window.alert=m=>{throw Error(m)};
 ok(window.calcs.length===417,'inventory');
 const purposes=new Set();
 for(const card of window.calcs){
   const view=buildAcCard(card,false),button=view.querySelector('.ata-help-fixed');
   ok(button,'help button '+card.id);
   button.click();
   const blocks=view.querySelectorAll('.ata-help-v8 .ata-hsec');
   ok(blocks.length===7,'help sections '+card.id);
   for(const [i,name] of ['purpose','use','inputs','formula','example','warning','advice'].entries()){
     ok(blocks[i].classList.contains('ata-h-'+name)&&blocks[i].textContent.length>20,card.id+' '+name);
   }
   const purpose=blocks[0].querySelector('p').textContent;
   ok(!purposes.has(purpose)&&!purpose.includes('указанные результаты'),'purpose '+card.id);
   purposes.add(purpose);
   button.click();
   ok(blocks[0].closest('.ata-help-v8').parentElement.style.display==='none','close '+card.id);
 }
 const guides=Array.from(document.querySelectorAll('[data-practical]'));
 ok(guides.length===36 && new Set(guides.map(x=>x.dataset.practical)).size===36,'extra help inventory');
 for(const guide of guides){
   const key=guide.dataset.practical;
   ok(guide.querySelectorAll('section p').length===7,'extra sections '+key);
   const detail=guide.closest('.ata-extra-guide');
   if(detail){
     detail.querySelector('summary').click();
     ok(detail.open,'open '+key);
     detail.querySelector('summary').click();
     ok(!detail.open,'close '+key);
   }else{
     window.toggleHelp('help_'+key);
     ok(document.querySelector('#ata_help_sheet [data-practical="'+key+'"]'),'sheet '+key);
     window.toggleHelp('help_'+key);
   }
 }
 const direct=buildAcCard(window.calcs.find(x=>x.id==='direct'),false);
 direct.querySelector('#ac_direct_v').value='50';direct.querySelector('#ac_direct_t').value='2';
 Array.from(direct.querySelectorAll('button')).find(b=>/^(РАССЧИТАТЬ|CALCULATE)$/.test(b.textContent)).click();
 const work=direct.querySelector('.field-work'),fact=work.querySelector('input');
 fact.value='30';fact.dispatchEvent(new Event('input'));
 ok(work.querySelector('textarea').value.includes('+20%'),'plan/fact');
 ok(direct.querySelector(".ac-result details.f3"),"report issue");
 ATAField.recent();ok($('field_recent').querySelector('button'),'recent');
 direct.querySelector('#ac_direct_t').dispatchEvent(new Event('input'));
 ok(!direct.querySelector('.field-work'),'stale data');
 for(const card of window.calcs){
   const panel=buildAcCard(card,false);
   ok(!Array.from(panel.querySelectorAll('button')).some(b=>/^(Сохранить сценарий|Подставить|Протокол\s*\/\s*PDF|Save preset|Apply preset|Report\s*\/\s*PDF)$/i.test(b.textContent.trim())),card.id);
 }
 const conv=buildAcCard(window.calcs.find(x=>x.id==='pressure_reference_conv'),false);
 conv.querySelector('#ac_pressure_reference_conv_pressure').value='0';
 Array.from(conv.querySelectorAll('button')).find(b=>/^(РАССЧИТАТЬ|CALCULATE)$/.test(b.textContent)).click();
 ok(conv.querySelector('.ac-result').textContent.includes('1 атм'),'pressure');
 $('p_field').value='A';$('p_kp').value='K';$('p_skv').value='1';
 $('p_depth').value='2000';$('field_kpr').value='2';$('field_save').click();
 $('p_depth').value='';$('field_load').click();ok($('p_depth').value==='2000'&&$('field_kpr').value==='2','profiles');
 $('field_delete').click();
 ok($('field_list').options.length===1,'remove');
 ok(!$('field_sim'),'sim');
 $('tmpn_taps').value='1500; 1700';$('tmpn_out').value='';$('tmpn_i').value='10';calcTMPN();
 ok($('tmpn_r_otpay').textContent.includes('1500'),'tap');
 ok(typeof window.ATAShift==='object','F3');
 $('nav_f3_btn').click();ok($('f3main').querySelectorAll('button').length>=6,'shift menu');
 $('f3main').querySelectorAll('button')[1].click();ok($('q_liters').closest('.card').classList.contains('f3large'),'single card');
 $('v_debit').querySelector('.f3 button').click();
 ok(!$('v_debit').querySelector('.f3hide'),'exit single card');
 $('p_nd').value='120';$('p_nd').dispatchEvent(new Event('input'));
 ok(JSON.parse(localStorage.getItem('ata_f3_params')).data.p_nd==='120','draft');
 ok(direct.querySelector('.ac-result')!==null,'result shell');
 ok($('f3pw'),'backup password');
 ok(ATAShift.search('кВт',calcs).length>0,'units');
}
function checkMonitoring(){
 const $=k=>document.getElementById(k);
 function ok(x,k){if(!x)throw Error(k)}
 let msg='';window.alert=m=>msg=m;
 $('f_well').value='1';$('f_wc').value='101';saveRecord();ok(!load().length&&msg,'water cut');
 $('f_wc').value='0';$('f_oil').value='0';saveRecord();
 ok(load()[0].oil===0&&load()[0].liq===null&&!load()[0].reason,'zero vs missing');
 const day='2026-01-31',rec=(h,oil,well='1')=>({schema:2,id:+new Date(2026,0,31,h),oil,well,kp:'2',status:'работает'});
 const rows=[rec(32,99),rec(31,7),rec(20,6),rec(19,8,'2'),rec(10,10),rec(8,12),rec(7,99)];
 save(rows);$('rep_date').value=day;$('rep_shift').selectedIndex=0;$('rep_plan_oil').value='20';buildReport();
 ok(window._reportText.includes('18.0 т/сут')&&window._reportText.includes('90.0%')&&window._reportText.includes('неполные данные'),'day unique');
 $('rep_shift').selectedIndex=1;buildReport();ok(window._reportText.includes('7.0 т/сут'),'night rollover');
 $('rep_shift').selectedIndex=2;buildReport();ok(window._reportText.includes('14.0 т/сут'),'calendar day');
 save([rec(10,0),rec(8,5)]);checkAlerts();ok($('alerts_list').innerHTML.includes('100%'),'zero drop');
 const stopped={...rec(8,0),id:Date.now()-3*3600000,status:'простой'};
 save([stopped]);$('al_stop_hrs').value='4';checkAlerts();ok(!$('alerts_list').innerHTML.includes('по журналу простой'),'short stop');
 $('al_stop_hrs').value='2';checkAlerts();ok($('alerts_list').innerHTML.includes('по журналу простой'),'long stop');
 save([{...rec(10,10),id:Date.now()},stopped]);checkAlerts();ok(!$('alerts_list').innerHTML.includes('по журналу простой'),'restarted');
 $('ef_after').value='0';calcEffect();ok($('effect_result').innerHTML.includes('2250 мин'),'zero time');
 renderHistory();renderAnalytics();
}
function checkBalance(){
 const $=k=>document.getElementById(k);
 function ok(x,k){if(!x)throw Error(k)}
 let msg='';window.alert=m=>msg=m;window.confirm=()=>true;
 const id=pads[0].id;
 function row(i,vals){
  const inputs=document.querySelectorAll('[data-pad="'+id+'"][data-idx="'+i+'"] input');
  vals.forEach((v,j)=>{inputs[j].value=v;inputs[j].dispatchEvent(new Event('input'))})
 }
 row(0,['1',20,0,100,90]);row(1,['2',10,10,50,50]);
 ok($('po_'+id+'_0').textContent==='0.0%'&&$('do_'+id+'_0').textContent==='-20.0','zero fact');
 const g=calcAll();ok(g.lf===140&&g.lp===150&&g.gp===null&&g.count===2,'balance totals');
 updateTotalView();ok($('g_liq_pct').textContent==='93.3%','weighted');
 saveDay();ok($('history_body').textContent.includes('93.3%'),'history');
 window.ataShareData=x=>msg=x.text;shareAll();ok(msg.includes('140.0/150.0')&&msg.includes('93.3%'),'share');
 row(1,['2',10,'',50,50]);ok(calcAll().of===null,'partial');
 row(1,['1',10,0,50,50]);ok(calcAll()===null,'duplicate');
 row(1,['2',10,-1,50,50]);ok(calcAll()===null,'negative');
 resizePad(id,1);ok(calcAll().lf===90&&pads[0].wells.length===1,'shrink');
 row(0,['1',0,0]);ok($('po_'+id+'_0').textContent==='—','zero plan');
}
try{
 for(const [page,test] of [['index',check],['monitoring',checkMonitoring],['balance',checkBalance]]){
 const source=fs.readFileSync(page+'.html','utf8').replace(/<script\b[^>]*src="https?:[^>]*><\/script>/gi,'');
 const html=source.replace(/$/,()=>'<script>window.addEventListener("load",()=>{let s="ok";try{('+test.toString()+')()}catch(e){s=e.message}document.body.replaceChildren();document.body.dataset.ataTest=s})</script></body>');
 const file=path.resolve('.ata-browser-test.html');
 fs.writeFileSync(file,html,{flag:'wx'});
 try{
 const r=spawnSync('google-chrome',['--headless','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--user-data-dir='+folder,'--dump-dom','file://'+file],{encoding:'utf8',maxBuffer:32e6,timeout:60000});
 const state=r.stdout?.match(/data-ata-test="([^"]+)"/)?.[1];
 if(state!=='ok')throw Error('Chrome '+page+' smoke: '+(state||r.error||r.stderr?.slice(-350)));
 console.log('Chrome workflow passed:',page);
 }finally{fs.unlinkSync(file)}
}
}finally{fs.rmSync(folder,{recursive:true,force:true})}
