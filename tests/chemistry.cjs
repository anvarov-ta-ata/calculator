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
 // ACS Omega DOI 10.1021/acsomega.0c04204, Tables 1–2, pure system.
 // Celsius at 3.0 to 8.0 MPa, plus independent midpoint expectations.
 const methane='hydrate_formation';
 [1.44,3.14,4.20,5.74,6.66,7.11,8.39,9.16,9.44,9.98,11.17].forEach((t,i)=>{
   check(methane,{confirmed:'yes',p:3+i/2,temp:0},[t,-t]);
 });
 check(methane,{confirmed:'yes',p:3.25,temp:5},[2.29,2.71]);
 check(methane,{confirmed:'yes',p:7.75,temp:10},[10.575,-.575]);
 for(const x of [{p:2.99},{p:8.01},{confirmed:'no'}])
   assert.doesNotMatch(String(calc(methane,{confirmed:'yes',p:4,temp:10,...x})?.[0]?.[1]),/^[-+]?\d/);
 // USGS PHREEQC example 1: SI = log IAP - log K. Synthetic free ions, not brine totals.
 const sulfate='field_barium_strontium_scale';
 const eq={ba:137.327,sr:87.62,so4:96.06,gba:1,gsr:1,gso4:1,logkba:-6,logksr:-6};
 const both=check(sulfate,eq,[0,0]);
 for(const i of [2,3])assert.match(both[i][1],/равновесие|equilibrium/);
 const mixed=check(sulfate,{...eq,logkba:-5,logksr:-7},[-1,1]);
 assert.match(mixed[2][1],/недонасыщение|undersaturated/);
 assert.match(mixed[3][1],/пересыщение|^supersaturated/);
 assert.equal(calc(sulfate,{...eq,ba:0})[0][1],'−∞');
 assert.match(calc(sulfate,{...eq,logksr:-5.999})[1][1],/^-1.00e-3/);
 // MIT 18.3 lumped heat capacity: choose UA=1000 W/K and C=3.6 MJ/K.
 // 1 hour per e-fold; first case has equal oil and steel heat capacities.
 const wax='adv_wax_shutdown_time';
 const cool={t0:40,ta:0,wat:20,u:10,do:200,len:500/Math.PI,vf:1,rho:900,cpf:2,mp:3.6,cps:.5};
 check(wax,cool,[20,Math.LN2]);
 check(wax,{...cool,mp:0},[20,Math.LN2/2]);
 check(wax,{...cool,wat:10},[30,Math.LN2*2]);
 for(const x of [{ta:20},{t0:19},{vf:6},{ta:-300}])
   assert.doesNotMatch(String(calc(wax,{...cool,...x})?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/);
 // IUPAC M03722: recover the target mass fraction from reported masses.
 const inh='adv_hydrate_inhibitor';
 const feed={th:15,top:5,eff:.5,qw:1,rhow:1000};
 for(const [active,product] of [[100,250],[70,400],[40,1000]]){
   const rows=check(inh,{...feed,active},[10,20,product*active/100,product]);
   assert.equal(parseFloat(rows[2][1])/(1000+parseFloat(rows[3][1])),.2);
 }
 for(const x of [{active:20},{eff:''},{qw:0}])
   assert.doesNotMatch(String(calc(inh,{...feed,active:60,...x})?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/);
 // Equal initial feed: 80 oil and 120 water; outlet 80 oil and 20 water.
 const dem='field_demulsifier_efficiency',sample={q:200,wi:60,wf:20};
 check(dem,{...sample,blank:50},[80,100,200/3,250/3,20,40,60,50]);
 check(dem,{...sample,blank:0},[80,100,200/3,250/3,20,120,-20,-100/6]);
 check(dem,{...sample,wf:0,dose:'',price:''},[80,120,100,100,0]);
 const none=check(dem,{...sample,wf:60,dose:.1,price:20},[80,0,0,20,400,,5,0,120]);
 assert.equal(none[5][1],'—');
 for(const x of [{wi:0},{wf:70},{blank:70},{price:20},{dose:-1}])
   assert.equal(calc(dem,{...sample,...x})[0][1],'');
 // Drag balances buoyant weight. Select density difference giving 1 mm/s.
 const stokes='surface_emulsion_settling',dr=180/9.80665;
 const sphere={d:1000,rhod:850+dr,rhoc:850,mu:10,H:3.6,q:240};
 const down=check(stokes,sphere,[1,60,10,.085]);
 assert.match(down[4][1],/осаждение|settling/);
 const up=check(stokes,{...sphere,rhod:850-dr},[1,60,10,.085]);
 assert.match(up[4][1],/всплытие|rising/);
 check(stokes,{...sphere,d:500},[.25,240,40,.010625]);
 assert.equal(calc(stokes,{...sphere,d:1500})[5][2],'orange');
 assert.equal(calc(stokes,{...sphere,d:3000})[0][1],'');
 assert.equal(calc(stokes,{...sphere,rhod:850})[0][1],'');
 const layer={cur:4,max:4,id:100,reserve:20};
 for(const cur of [4,5])assert.match(calc('field_wax_pigging_interval',{...layer,cur})[0][0],/достигнут|reached/);
 assert.equal(calc('field_wax_pigging_interval',{...layer,cur:1,rate:0})[0][1],'');
 console.log({language,chemistryCards:ids.size,runs,checks});
};
