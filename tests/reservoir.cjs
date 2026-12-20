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
 const slab={k:100,A:1,mu:2,L:100};
 for(const dp of [10,-10,0])check('darcy',{...slab,dp},[dp*.05,dp*.00432,dp*.00432/.158987294928]);
 const rock={k:100,h:10,mu:2},rad={...rock,Ppl:150,Pbhp:100,Rw:.1};
 // Choose re/rw=e^8. 1 mD at 1 atm across 1 m with 1 cP gives ~1e-7 m/s.
 const re=.1*Math.exp(8),B=1.2;
 for(const skin of [-2,0,2]){
  const J=2*Math.PI*1000*1e-7*86400/(2*(8+skin)),surface=J/B/.101325;
  check('darcy_radial',{...rad,Re:re,S:skin},[50*J,J,50]);
  check('dupuit_formula',{...rad,Rk:re,skin},[50*J,J,50]);
  check('adv_pi_skin_si',{...rock,bo:B,re,rw:.1,skin},[8+skin,surface,surface/10]);
  if(!skin)for(const dp of [0,5.06625])check('horizontal_inflow',{...rock,B,reh:re,rw:.1,dp},[dp*surface]);
 }
 reject('horizontal_inflow',{...rock,B,reh:re,rw:.1,dp:''});
 reject('darcy_radial',{...rad,Re:re,S:-9});
 reject('dupuit_formula',{...rad,Rk:.1,skin:0});
 for(const skin of ['',undefined,-9])reject('adv_pi_skin_si',{...rock,bo:B,re,rw:.1,skin});
 const res={phi:.2,mu:1,k:50,ct:.001},a=.246730825,t=9/a;
 check('pressure_stab_time',{...res,re:360,ct:.000101325},[a,t]);
 const id='adv_pressure_propagation_radius';
 check(id,{...res,t1:0,t2:t,t3:'',t4:t*4},[a,0,360,720]);
 for(const x of [{},{t1:-1,t2:1},{t1:1,phi:20},{t1:'2x'},{t1:1,ct:0}])reject(id,{...res,...x});
 const buildup={...rock,P_ws:122.49350362723789,P_wf:100,Q:100,Rw:.1,phi:20,Ct:.0001,tp:24,dt:1,B,radial:'yes'};
 // Effective production time 0.96 h, pressure synthesized for S=-1.
 check('skin_factor',buildup,[.22397741757,-1]);
 for(const x of [{dt:.000001},{radial:'no'}])reject('skin_factor',{...buildup,...x});
 const pts={t1:1,t2:Math.E,t3:Math.exp(3),t4:Math.exp(4)};
 // d=4+ln²(t) and d=20-ln²(t), nonuniform log spacing.
 check('diag_pressure_derivative',{...pts,d1:4,d2:5,d3:13,d4:20},[2,2,6]);
 check('diag_pressure_derivative',{...pts,d1:20,d2:19,d3:11,d4:4},[2,-2,-6]);
 reject('diag_pressure_derivative',{...pts,t2:1,d1:4,d2:5,d3:13,d4:20});
 console.log({language,reservoirCards:ids.size,runs,checks});
};
