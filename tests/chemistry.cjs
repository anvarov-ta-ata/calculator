// Run through node tests/legacy.cjs. SI unless the card specifies otherwise.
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
 const cost={q_dose:20,Q_liq:100,n_wells:2,rho_rea:.8,price_rea:50};
 check('reagent_cost',cost,[200,4,3.2,96,120,160]);
 check('reagent_cost',{...cost,dose_basis:'ml'},[200,4,3.2,96,120,160]);
 check('reagent_cost',{...cost,dose_basis:'g'},[200,5,4,120,150,200]);
 const plan={n_w:2,q_avg2:50,dose_inh:10,price_inh:5,dose_dem:20,dose_bact:2};
 const bill=check('cluster_reagent_plan',plan,[3000,,30,150,,60,6,150]);
 assert.match(bill[7][0],/Частичная|Subtotal/);
 check('chem_inhibitor',{Q:120,dose:40,rho:800},[4.8,6,.25]);
 check('chemical_inhibitor',{Q_fluid:100,dose:40,rho_chem:.8,conc_chem:50,dose_unit:'mgl'},[4,10,10000/24,300]);
 check('tech_chemical_dosing',{q:100,rho_liq:1200,ppm:40,rho_prod:.8,active:50},[120000,4.8,12,.5]);
 check('chem_reagents',{Q_w:100,reagent:'inh_corr',dose:40,rho_w:1200,conc:50},[9.6,.4]);
 check('paraffin_capacity',{dia:100,thick:10,q0:50},[80,64,36,50,32]);
 check('paraffin_capacity',{dia:100,thick:0},[100,100,0]);
 for(const [tin,tout,x,len] of [[20,40,250,250],[40,20,750,250],[25,40,0,0],[40,25,1000,0],[25,25,,1000],[20,20,,1000],[30,30,,0]]){
   const values=[,len,len/10];if(x!==undefined)values[0]=x;
   check('field_wax_start_location',{tin,tout,len:1000,wat:25},values);
 }
 check('field_wax_pigging_interval',{cur:2,max:6,rate:.2,id:120,reserve:25},[20,15,108,19]);
 check('field_demulsifier_efficiency',{q:200,wi:60,wf:20,dose:.1,price:20},[80,100,200/3,20,400,4,5]);
 // All three concentrations 1 mmol/L; check log arithmetic, not activity models.
 check('field_barium_strontium_scale',{ba:137.327,sr:87.62,so4:96.06,gba:.1,gsr:1,gso4:.1,logkba:-10,logksr:-6},[2,-1]);
 // 20% active in final water + product mixture: 0.6*500=0.2*(1000+500).
 check('adv_hydrate_inhibitor',{th:15,top:5,eff:.5,active:60,qw:1,rhow:1000},[10,20,300,500]);
 check('hydrate_formation',{p:8,temp:10,confirmed:'yes'},[11.17,-1.17]);
 for(const [id,v] of [
  ...[{n_wells:1.5},{rho_rea:0},{price_rea:-1},{dose_basis:'ppm'}].map(o=>['reagent_cost',{...cost,...o}]),
  ['cluster_reagent_plan',{...plan,dose_dem:-1}],['cluster_reagent_plan',{...plan,n_w:1.1}],
  ['chem_inhibitor',{Q:50,dose:30,rho:0}],['paraffin_capacity',{dia:62,thick:-2}],
  ['paraffin_capacity',{dia:0,thick:1}],['hydrate_formation',{p:9,temp:10,confirmed:'yes'}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 console.log({language,chemistryCards:ids.size,runs,checks});
};
