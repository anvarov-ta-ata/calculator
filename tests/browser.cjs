// Run on a GitHub-hosted Linux runner with Chrome. No user profiles or remote data.
const fs=require('node:fs'),{spawnSync}=require('node:child_process'),path=require('node:path'),os=require('node:os');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ata-test-'));
function check(){
 const $=k=>document.getElementById(k);
 function ok(x,k){if(!x)throw Error(k)}
 window.confirm=()=>true;
 window.alert=m=>{throw Error(m)};
 ok(window.calcs.length===417,'inventory');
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
try{
 const source=fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*src="https?:[^>]*><\/script>/gi,'');
 const html=source.replace(/$/,()=>'<script>window.addEventListener("load",()=>{let s="ok";try{('+check.toString()+')()}catch(e){s=e.message}document.body.replaceChildren();document.body.dataset.ataTest=s})</script></body>');
 const file=path.resolve('.ata-browser-test.html');
 fs.writeFileSync(file,html,{flag:'wx'});
 try{
 const r=spawnSync('google-chrome',['--headless','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--user-data-dir='+folder,'--dump-dom','file://'+file],{encoding:'utf8',maxBuffer:32e6,timeout:60000});
 const state=r.stdout?.match(/data-ata-test="([^"]+)"/)?.[1];
 if(state!=='ok')throw Error('Chrome smoke: '+(state||r.error||r.stderr?.slice(-350)));
 console.log('Chrome workflow passed');
 }finally{fs.unlinkSync(file)}
}finally{fs.rmSync(folder,{recursive:true,force:true})}
