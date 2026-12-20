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
 let id='adv_surface_pump_system_curve',v={hs:10,len:1000,d:100,eps:0,rho:1000,mu:100,q:9*Math.PI};
 // Hagen-Poiseuille pressure loss for a 1 m/s mean velocity.
 const loss=32*.1*1000/(.1**2*1000*9.80665);
 const r=check(id,v,[1,1000,.064,loss,10+loss]);
 assert.ok(Math.abs(parseFloat(r[5][1])-loss/v.q**2)<1e-6);
 assert.ok(r[6][1].includes((10+.5*loss).toFixed(2)+' / '+(10+1.5*loss).toFixed(2)));
 reject(id,{...v,mu:33});reject(id,{...v,d:0});
 // Reference from implicit Colebrook relation, within 2% for this turbulent case.
 const turb=check(id,{...v,mu:1},[1,100000]);
 assert.ok(Math.abs(parseFloat(turb[2][1])/.01798977-1)<.02);
 id='adv_surface_pump_operating_point';v={h0:120,qref:100,href:80,hs:40,k:.004};
 const one=check(id,v,[,100,80,100]);
 assert.equal(parseFloat(one[0][1]),.004);
 reject(id,{...v,href:-1});reject(id,{...v,hs:120});
 for(const type of ['series','parallel']){
  id='adv_surface_pumps_'+type;
  check(id,{...v,np:1},type==='series'?[100,80,80,1]:[100,100,80,1]);
  reject(id,{...v,np:1.6});reject(id,{...v,np:0});reject(id,{...v,np:2,href:-1});
 }
 check(id,{...v,np:2,k:.001},[200,100,80,2]);
 id='adv_surface_pumps_series';
 check(id,{...v,np:2,hs:120},[100,160,80,2]);
 assert.match(JSON.stringify(calc(id,{...v,np:2})),/Экстраполяция|Extrapolation/);
 id='adv_pump_affinity';v={n1:3000,n2:1500,q1:100,h1:80,p1:40};
 check(id,v,[.5,50,20,5]);check(id,{...v,n2:3000},[1,100,80,40]);reject(id,{...v,n1:0});
 id='pump_efficiency';v={kpd_nas:80,kpd_ped:90,kpd_kab:100,kpd_trans:100,kpd_chp:95,P_gidro:68.4};
 check(id,v,[80,90,100,100,95,68.4,72,100,31.6]);
 check(id,{...v,P_gidro:0},[,,,,,,,0,0]);
 reject(id,{...v,kpd_nas:101});reject(id,{...v,P_gidro:-5});reject(id,{...v,kpd_chp:0});
 id='tech_npsha_margin';v={pabs:98.0665,z:-2,hf:1,pv:9.80665,rho:1000,npshr:4};
 check(id,v,[10,1,6,4,2,1.5]);check(id,{...v,z:-6},[10,1,2,4,-2,.5]);
 reject(id,{...v,npshr:-1});reject(id,{...v,hf:-1});
 id='tech_water_hammer_joukowsky';v={rho:1000,a:1200,dv:1.5,length:600,tclose:1,pwork:5};
 check(id,v,[1.8,6.8,1]);check(id,{...v,tclose:2},[1.8,1]);
 reject(id,{...v,dv:-1});reject(id,{...v,tclose:-1});reject(id,{...v,length:''});
 id='tech_pumping_carbon_intensity';v={power:50,hours:20,ef:.4,qliq:200,toil:50};
 check(id,v,[1000,400,.4,2,8]);check(id,{...v,ef:0},[1000,0,0,0,0]);
 reject(id,{...v,qliq:-5});reject(id,{...v,hours:25});
 id='final_solids_mass_rate';v={q:1000,c:100,rho:1500};
 check(id,v,[100,3,36.5,2]);check(id,{...v,c:0},[0,0,0,0]);reject(id,{...v,rho:0});reject(id,{...v,c:-1});
 console.log({language,surfaceCards:ids.size,runs,checks});
};
