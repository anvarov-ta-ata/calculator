const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('index.html','utf8'), scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
const elements={},ctx=new Proxy({},{get:(a,k)=>()=>{}});
for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
 elements[id]={style:{},_v:'',set value(v){this._v=String(v)},get value(){return this._v},getContext:()=>ctx,width:320,height:180,
 set innerHTML(s){this.textContent=s.replace(/<[^>]*>/g,'')},textContent:''};
}
const scope={elements,console,appLang:'ru',document:{getElementById:id=>elements[id]}};
scope.window=scope;
const src=scripts.find(x=>x.includes('function buildTwinModel()'));
const part=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<i)throw Error(a);return src.slice(i,j)};
const tmp=scripts.find(x=>x.includes('function calcTMPN()'));
for(const s of scripts)new vm.Script(s);
vm.runInNewContext([
 fs.readFileSync('field/core.js','utf8'),
 tmp.slice(tmp.indexOf('function calcTMPN()')),
 part('var twinModel=null','function renderTwin()'),
 part('function calcTwin()', 'function navigateTo('),
 part('function applyManualTwin()', 'window.exportJournalJSON'),
 part('window.ESP_CATALOG=', 'var MANUAL=')
].join('\n'),scope);
 
const run=()=>{
const $=id=>document.getElementById(id),set=(k,v)=>$(k).value=String(v),put=o=>Object.entries(o).forEach(([k,v])=>set(k,v)),out=k=>$(k).textContent;
let tests=[];function ok(x,k){if(!x)throw Error(k);tests.push(k)}
window.alert=s=>{throw Error(s)};
put({tmpn_unet:380,tmpn_uped:1000,tmpn_i:0,tmpn_s:16,tmpn_t:20,tmpn_l:1000,tmpn_f:50,tmpn_f0:50,tmpn_filter_pct:5});calcTMPN();
ok(parseFloat(out('tmpn_r_uped'))===1000&&parseFloat(out('tmpn_r_otpay'))===1050,'tap');
set('tmpn_out',980);calcTMPN();ok(parseFloat(out('tmpn_r_load'))===93,'secondary');
put({tmpn_i:20,tmpn_out:1100});calcTMPN();
ok(parseFloat(out('tmpn_r_uped'))===1012.1&&parseFloat(out('tmpn_r_otpay'))===1087.9,'cable and filter');
put({vfd_mkw50:40,vfd_kva_v:1000,vfd_kva_i:50});calcVFDAdvanced();
ok(!out('res_vfd_adv').includes('cos')&&out('res_vfd_adv').includes('86.60'),'VFD');
window.ESP_CATALOG=[['TEST','A','РФ',90,50,100,100,5,120]];
put({esp_sel_q:100,esp_sel_h:1000,esp_sel_wc:0});calcESPSelect();
ok(/55%/.test(out('res_esp_sel'))&&/860/.test(out('res_esp_sel'))&&!/NaN/.test(out('res_esp_sel')),'ESP');
ok(out('res_esp_sel').includes('17.7 кВт'),'shaft power');
window.getJournal=()=>[];buildTwin();put({twin_man_q:100,twin_man_f:50,twin_man_ppl:150,twin_man_depth:1500,twin_man_nd:700});applyManualTwin();
ok(twinModel.q_base===100&&!twinModel.kpr,'manual');
put({twin_nkt1:62,twin_nkt2:76,twin_nkt_depth:1500,twin_nkt_gf:0});simNKT();
ok(out('twin_nkt_result').includes('Кпр')&&!out('twin_nkt_result').includes('Q прогноз'),'missing PI');
openTwinEdit();set('twin_edit_kpr',2);applyTwinEdit();
ok(out('twin_ipr_info').includes('300.0'),'IPR');simNKT();
ok(out('twin_nkt_result').includes('Q прогноз'),'NKT');
ok(out('twin_nkt_result').includes('100.7 м³/сут'),'NKT numeric');
openTwinEdit();set('twin_edit_ppl',51);applyTwinEdit();
put({twin_nkt1:40,twin_nkt2:76});simNKT();
ok(out('twin_nkt_result').includes('вне диапазона модели')&&!out('twin_nkt_result').includes('Q прогноз'),'IPR upper bound');
put({twin_nkt1:76,twin_nkt2:15});simNKT();
ok(out('twin_nkt_result').includes('вне диапазона модели')&&!out('twin_nkt_result').includes('Q прогноз'),'IPR lower bound');
set('twin_nkt_gf',50);simNKT();ok(out('twin_nkt_result').includes('PVT'),'gas');
put({p_skv:'1'});window.getJournal=()=>[{skv:'1',f:50,nd:800,qm3:100},{skv:'1',f:51,nd:820,qm3:120}];buildTwin();ok(!twinModel.kpr&&!twinModel.ppl&&!out('twin_ipr_info').includes('300.0'),'journal');
openTwinEdit();set('twin_edit_kpr',2);set('twin_edit_ppl',150);applyTwinEdit();
ok(out('twin_ipr_info').includes('300.0'),'journal + edit');
openTwinEdit();set('twin_edit_ppl','');applyTwinEdit();
ok(!out('twin_ipr_info').includes('300.0'),'clear IPR');
twinModel=buildTwinModel();
for(const k of ['f_cur','f_new','nkt_cur','nkt_new','result','freq_result','recommendation','nkt_rows'])
 elements['twin_'+k]={value:'',style:{}};
put({twin_nkt_cur:90,twin_nkt_new:40});calcTwin();
ok(elements.twin_nkt_rows.innerHTML.includes('>0.0 м³/сут'),'legacy NKT floor');
put({tmpn_taps:'1000;1070;1100',tmpn_out:''});calcTMPN();
ok(parseFloat(out('tmpn_r_uped'))===1012.1&&out('tmpn_r_otpay').includes('1100'),'passport tap');
put({vfd_pkw50:20,vfd_mkw50:80,vfd_shaft50:60,vfd_thermal:55,vfd_cooling:60});calcVFDAdvanced();
ok(out('res_vfd_adv').includes('Нет пересечения'),'no frequency overlap');
put({vfd_cooling:40});calcVFDAdvanced();ok(out('res_vfd_adv').includes('от 40 до 55.0'),'frequency range');
window.getJournal=()=>[{field:'Y',skv:'1',kp:'12',qm3:100},{field:'X',skv:'1',kp:'12',qm3:40,nd:200,depth:1200,h2o:0,ppl:150,kpr:'1,5'}];
buildTwin();ok(twinModel===null,'ambiguous well');
put({p_field:'X',p_kp:'12'});buildTwin();
ok(twinModel.kpr===1.5&&twinModel.ppl===150&&twinModel.h2o_base===0&&twinModel.depth===1200&&twinModel.q_base===40,'journal link');
put({twin_f1:50,twin_q1:100,twin_f2:55});simVSD();
const result=()=>out('twin_vsd_result');
ok(result().includes('110.0 м³/сут')&&result().includes('33.1%'),'affinity');
for(const id of ['twin_f1','twin_f2','twin_q1']){
 put({twin_f1:50,twin_q1:100,twin_f2:55});set(id,-10);simVSD();ok(result().includes('больше нуля'),id);
}
set('twin_q1',100);set('twin_f2',50);simVSD();ok(!/[▲▼]/.test(result()),'unchanged');
twinModel.sourceEntries=['40,1','40,2','40,3'].map((qm3,i)=>({qm3,nd:200+i}));
put({twin_f1:50,twin_q1:40,twin_f2:51});simVSD();let comma=result();
twinModel.sourceEntries.forEach(x=>x.qm3=x.qm3.replace(',','.'));simVSD();ok(result()===comma&&comma.includes('208 м'),'comma');
twinModel.q_base=150;put({twin_nkt1:62,twin_nkt2:76,twin_nkt_depth:1500,twin_nkt_gf:0});simNKT();ok(out('twin_nkt_result').includes('Переходная'),'transition');
return tests
}; console.log(vm.runInNewContext("("+run.toString()+")()",scope));
