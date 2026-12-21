// Run through node tests/legacy.cjs. SI unless the card specifies otherwise.
// https://datatool.pumps.org/pump-fundamentals/pump-curves
// DOE-HDBK-1012/3-92, Head Loss. Smooth-pipe approximation, not field calibration.
const assert=require('node:assert/strict');
module.exports=function(map,language){
 const ids=new Set();
 let runs=0,checks=0;
 function calc(id,v){
  ids.add(id);runs++;
  return map.get(id).calc(v);
 }
 function check(id,v,expected){
  const r=calc(id,v);
  expected.forEach((value,i)=>{
   const m=String(r?.[i]?.[1]).match(/^([+-]?\d+(?:\.(\d+))?)(?:\s|%|$)/);
   assert.ok(m&&Math.abs(Number(m[1])-value)<=.500001*10**-(m[2]?.length||0),id+' '+JSON.stringify(v)+' row '+i+': '+r?.[i]?.[1]+' vs '+value);
   checks++;
  });
  return r;
 }
 const pump={Q:36,L:2,D:100,dZ:10,rho:1000,mu_cst:10,eff_pump:80};
 const water={Q_inj:864,D_in:100,L_km:2,rho:1000,mu_w:10};
 // Same hydraulic system expressed in m³/h, cSt and m³/d, mPa s.
 for(const mu of [10,100]){
  const v=.01/(Math.PI*.05**2),re=v*.1e6/mu;
  const f=mu===100?64/re:.316/Math.sqrt(Math.sqrt(re));
  const dp=mu===100?128*.1*2000*.01/(Math.PI*.1**4):f*20000*500*v*v;
  const h=10+(dp+500*v*v)/9806.65;
  check('ppd_pipeline_loss',{...water,mu_w:mu},[v,re,,f,dp/101325,dp/1e6]);
  const rows=check('pump_pipeline',{...pump,mu_cst:mu},[v,re,,dp/9806.65,h,h*.0980665,h*.0980665/.8]);
  assert.match(rows[5][0],/Гидравлическая|Hydraulic/);
  assert.match(rows[6][0],/валу|shaft/);
 }
 for(const mu of [40,1]){
  for(const rows of [calc('pump_pipeline',{...pump,mu_cst:mu}),calc('ppd_pipeline_loss',{...water,mu_w:mu})]){
   assert.match(rows[3][0],/Потери не рассчитаны|Losses not calculated/);
   assert.doesNotMatch(JSON.stringify(rows),/кВт|kW|NaN|Infinity/);
  }
 }
 assert.match(calc('pump_pipeline',{...pump,dZ:-500})[5][0],/не рассчитана|not calculated/);
 const ca={vol:500,time_s:100,p_bu:0,H:1200,rho:1050,p_pl:100};
 const p=1200*1050*9.80665/101325;
 check('ca320_injectivity',ca,[,5,18,432,p,432/(p-100)]);
 check('ca320_injectivity',{...ca,p_lin:50},[,5,18,432,50,p,432/(p-100)]);
 for(const p_pl of [p,150])assert.match(calc('ca320_injectivity',{...ca,p_pl})[5][1],/≤/);
 const bh={P_kns:20,H:1200,rho:1050,dP_fric:6};
 check('inj_well_bhp',bh,[20,p,6,p+14,(p+14)*.101325]);
 for(const [id,v] of [['pump_pipeline',{...pump,eff_pump:0}],['ppd_pipeline_loss',{...water,mu_w:0}],['ca320_injectivity',{...ca,time_s:0}],['inj_well_bhp',{...bh,H:''}],['inj_well_bhp',{...bh,rho:''}],['injectivity_index',{Q_inj:300,P_zab:120,P_res:120}]]){
  assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/);
 }
 check('injectivity_index',{Q_inj:300,P_zab:180,P_res:120},[60,5]);
 check('ppd_injectivity',{rho:1000,mu_choke:.7,d_sel:8,dpActual:5},[.7*Math.PI*.004**2*Math.sqrt(1013.25)*86400]);
 check('inj_wells_count',{V_zak:1050,K_pr_inj:40,P_inj:14,P_plas_inj:9,n_exist:3},[5,200,1050,,5.25,6,3,1200]);
 check('tech_injection_specific_energy',{q:720,dp:3.6,eta:80,tariff:6,baseline:0},[30,37.5,900,1.25,5400]);
 check('adv_pipeline_transport_energy',{q:720,dp:3.6,eta:80,tariff:6},[30,37.5,900,1.25,5400,7.5]);
 check('field_injection_profile',{q0:200,q1:170,q2:150,q3:90,q4:70,q5:40,q6:10},[190,30,20,60,20,30,30,10]);
 check('wf_injectivity_history',{pres:10,thr:20,q1:100,p1:12,q2:98,p2:12,q3:96,p3:12,q4:94,p4:12,q5:92,p5:12,q6:90,p6:12},[50,45,-10,-1]);
 for(const GOR of [20,80]){
  const gas=GOR===20?0:3;
  check('vrr_balance',{Q_inj:200,Q_liq:200,wc:25,Bo:1.2,Bw:1.02,GOR,Bg:.0005,Rs:40},[180,51,gas,231+gas,204,204/(231+gas),-27-gas]);
 }
 console.log({language,injectionCards:ids.size,runs,checks});
};
