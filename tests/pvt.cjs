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
 function reject(id,v){
  const r=calc(id,v);
  assert.ok(!r?.length||!Number.isFinite(parseFloat(r[0][1])),id+JSON.stringify(r));
 }
 // Fixed reference values check equation implementations, not accuracy for field fluids.
 let id='z_factor',v={P:5,Pc:5,T:26.85,Tc:-73.15};
 check(id,v,[1,1.5,.897726555268]);check(id,{...v,P:10,T:126.85},[2,2,.948962533166]);
 reject(id,{...v,P:16});reject(id,{...v,T:v.Tc});reject(id,{...v,Pc:0});
 id='oil_fvf';v={Rs:50,T:80,SG_g:.65,API:35};
 check(id,v,[1.166752806,16.6752806,465.51]);
 reject(id,{...v,Rs:-1});reject(id,{...v,SG_g:0});
 id='dew_point';v={Pabs:100,y:23367.27117682812,Tgas:25};
 check(id,v,[2.33672711768,20,5]);check(id,{...v,Pabs:200,y:v.y/2,Tgas:17},[2.33672711768,20,-3]);
 reject(id,{...v,Tgas:-280});reject(id,{...v,y:100});reject(id,{...v,Pabs:201});
 id='oil_viscosity';v={api:35,t1:40,t2:90};
 check(id,v,[7.9492780806,1.8902253877]);check(id,{...v,t2:40},[7.9492780806,7.9492780806]);
 reject(id,{...v,api:16});reject(id,{...v,t1:20});
 id='bubble_point_temp';v={Rs:500,sg:.8,api:35,t1:50,t2:100};
 check(id,v,[12.203470441,14.772586479]);check(id,{...v,t1:100,t2:50},[14.772586479,12.203470441]);
 reject(id,{...v,Rs:20});reject(id,{...v,sg:.96});reject(id,{...v,t2:130});
 id='oil_visc_temp';v={v1:100,t1:40,v2:10,t2:100,tx:70};
 check(id,v,[25.31114,.2531114]);check(id,{...v,tx:40},[100,1]);check(id,{...v,tx:100},[10,.1]);
 // At geometric mean T, ln(viscosity + .7) is the geometric mean of endpoint logs.
 const vm=Math.exp(Math.sqrt(Math.log(100.7)*Math.log(10.7)))-.7;
 check(id,{...v,tx:Math.sqrt(313.15*373.15)-273.15},[vm,vm/100]);
 reject(id,{...v,tx:110});reject(id,{...v,t2:40});reject(id,{...v,v2:1});
 id='rate_std_conditions';v={q_res:120,bo:1.2};
 check(id,v,[120,1.2,100]);check(id,{...v,q_res:0},[0,1.2,0]);
 for(const bo of [0,-1,'',undefined])reject(id,{...v,bo});
 reject(id,{...v,q_res:-1});reject(id,{...v,q_res:''});
 id='joule_thomson_screen';v={tin:20,pin:8,pout:3,mu:3,thyd:7};
 check(id,v,[5,-15,5,-2]);check(id,{...v,mu:-1},[5,5,25,18]);check(id,{...v,mu:0},[5,0,20,13]);
 reject(id,{...v,pout:9});reject(id,{...v,tin:-270});reject(id,{...v,thyd:-300});
 id='final_flash_rachford_rice';v={z1:60,k1:2,z2:40,k2:.5,z3:0,z4:0,z5:0};
 // Binary mixture: x1=1/3, y1=2/3. Lever rule gives 80% vapor.
 const rows=check(id,v,[,80,20]);
 assert.match(rows[0][1],language==='en'?/TWO PHASES/:/ДВЕ ФАЗЫ/);
 for(let j=0;j<2;j++){
  const [x,y]=rows[j+3][1].split(' / ').map(Number);
  assert.ok(Math.abs(.2*x+.8*y-[.6,.4][j])<.0001);
  assert.ok(Math.abs(y-x*[2,.5][j])<.00011);
 }
 check(id,{...v,k1:.8},[,0,100]);check(id,{...v,k2:1.5},[,100,0]);
 for(const change of [{k1:1,k2:1},{k1:0},{z1:61},{k2:''}]){
  const failed=calc(id,{...v,...change});
  assert.ok(!failed?.some(row=>Number.isFinite(parseFloat(row[1]))));
 }
 id='units_oilfield';
 for(const [a,b,x,y] of [['m3d_bbld','bbld_m3d',.158987294928,1],['atm_psi','psi_atm',1,14.6959487755],['mpa_atm','atm_mpa',.101325,1],['mpa_psi','psi_mpa',10,1450.3773773],['m_ft','ft_m',.3048,1],['t_m3','m3_t',.8,1],['t_bbl','bbl_t',.8,6.28981077],['c_f','f_c',100,212]]){
  check(id,{val:x,conv:a,rho:800},[y]);check(id,{val:y,conv:b,rho:800},[x]);
 }
 for(const rho of [0,-10,'',undefined])reject(id,{val:1,conv:'t_bbl',rho});
 check(id,{val:-40,conv:'c_f'},[-40]);
 assert.ok(Math.abs(parseFloat(calc(id,{val:1e-5,conv:'psi_mpa'})[0][1])-6.894757e-8)<1e-13);
 console.log({language,pvtCards:ids.size,runs,checks});
};
