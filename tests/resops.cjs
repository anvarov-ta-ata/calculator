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
 let id='adv_interference_test',v={q:100,r:100,t:24,h:10,phi:.2,mu:2,B:1.2,ct:.001,k:100};
 function bad(...changes){for(const x of changes)reject(id,{...v,...x})}
 // Independent reference: scipy.special.exp1, SI units, 1 mD = 9.869233e-16 m².
 const dp=.3762703302696554;
 check(id,v,[.246730825,.11727430160047975,dp]);
 check(id,{...v,dp:0},[,,,-dp]);check(id,{...v,dp:.5},[,,,.5-dp]);
 bad({dp:'abc'},{dp:-1},{phi:1},{r:0},{ct:0});
 id='adv_pulse_test';v={dq:150,ton:6,toff:6,np:3,tobs:36,r:400,k:80,h:12,phi:.2,mu:1,B:1.05,ct:.001};
 // Sum on/off step responses at times spanning all three pulses and recovery.
 for(const [tobs,ref] of [[1,3.1428721911e-15],[6,.000253061940907],[9,.00169896224453],[12,.00442944008763],[16,.00798607336257],[30,.02147836588645],[36,.02767212107688],[90,.02538891315748],[120,.02016612314844]]){
  const out=check(id,{...v,tobs},[,28.1458323841,30]);
  assert.ok(Math.abs(parseFloat(out[0][1])/ref-1)<1e-7);checks++;
 }
 check(id,{dq:100,r:100,ton:8,toff:0,np:3,tobs:24,h:10,phi:.2,mu:2,B:1.2,ct:.001,k:100},[dp,,24]);
 bad({np:1.5},{np:1001},{phi:20},{toff:''},{tobs:-1});
 for(const [key,density] of [['adv_water_coning_screen',{rhow:1000,rhoo:800}],['adv_gas_coning_screen',{rhoo:800,rhog:600}]]){
  id=key;v={...density,h:10,pi:100,c:.5,q:.980665};
  check(id,v,[.0196133,.980665,100]);check(id,{...v,q:0},[.0196133,.980665,0]);
  bad({c:0},{c:1.1},{pi:-1},{q:''},{rhoo:0},{rhog:-1,rhow:0});
 }
 id='adv_water_cone_time';v={kv:10,phi:.2,mu:.7,drho:200,h:20};
 const speed=9.869233e-15*200*9.80665*86400/.00014;
 check(id,v,[speed,20/speed]);check(id,{...v,phi:.4},[speed/2,40/speed]);bad({phi:1},{mu:0},{kv:''});
 id='prod_sand_drawdown_limit';v={pr:20,pwf:14,allow:5,pi:10};
 check(id,v,[6,5,50,120]);check(id,{...v,pwf:20,qcur:0},[0,5,50,0,50]);
 check(id,{...v,pwf:15,qcur:55},[5,5,50,100,-5]);bad({qcur:-1},{qcur:'bad'},{pwf:21},{allow:20});
 id='prod_allocation';v={total:150,q1:50,w1:20,q2:25,w2:100};
 const result=check(id,v,[75,2,100,50,80]);
 assert.match(result[2][1],/^100.0 \/ 80.0 \/ 20.0 /);
 assert.match(result[3][1],/^50.0 \/ 0.0 \/ 50.0 /);
 assert.match(result[4][1],/^80.0 \/ 70.0 /);
 check(id,{...v,total:0},[75,0,0,0,0]);check(id,{...v,w1:0},[,,,,100]);
 bad({w1:''},{w2:101},{w2:-1},{q2:-1},{q1:0,q2:0},{w6:0},{q6:20},{q2:'5x'});
 id='field_spinner_multipass';v={v1:-20,r1:6,v2:-10,r2:4,v3:5,r3:1,v4:20,r4:-2,id:100,pf:.8};
 check(id,v,[4,-.2,2,1,10,28.8*Math.PI]);
 check(id,{...v,v5:0,r5:2},[5,-.2,2,1,10,28.8*Math.PI]);
 bad({r1:16,r2:14,r3:11,r4:8},{v5:0},{v1:10,v2:1},{pf:1.1});
 id='field_production_profile';v={q0:20,q1:30,q2:30,q3:50,q4:70,q5:80,q6:100};
 assert.match(check(id,v,[80,10,0,20,20,10,20])[1][1],/12\.5 %/);
 bad({q1:31},{q0:''},{q3:-1},{q5:101});
 id='tech_gas_liquid_loading_turner';v={sigma:60,rhol:1000,rhog:20,qact:1000,id:62};
 check(id,v,[4.076624772,3.833682, .9404,60.125]);
 assert.equal(check(id,{...v,qact:0},[4.076624772,0,0])[3][1],'—');
 bad({rhog:0},{rhog:1000},{id:0},{qact:''},{sigma:0});
 console.log({language,resOpsCards:ids.size,runs,checks});
};
