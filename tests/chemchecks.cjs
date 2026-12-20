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
 let id='acid_treatment',v={H_perf:10,r_treat:1,phi:10};
 const numeric=r=>r.filter(row=>Number.isFinite(parseFloat(row[1]))).length;
 assert.equal(numeric(check(id,v,[Math.PI])),1);
 check(id,{...v,pv_factor:2,D_nkt:100,length_m:1200,tvd:1000,density:1000,rate:.15*Math.PI},[Math.PI,2*Math.PI,200*Math.PI,3*Math.PI,1,9.80665/.101325]);
 assert.equal(numeric(calc(id,{...v,tvd:100})),1);
 for(const x of [{r_treat:''},{phi:0},{phi:100},{density:-1},{D_nkt:0}])reject(id,{...v,...x});
 for(const [key,t] of [['paraffin_deposition','T_cloud'],['paraffin_temp','T_par']]){
  assert.equal(map.get(key).fields.length,2);
  for(const temp of [-5,0,20])check(key,{[t]:0,T_fluid:temp},[-temp]);
  for(const temp of ['',null,-274])reject(key,{[t]:temp,T_fluid:1});
 }
 const ratio=9*32.04/2335,x=ratio/(1+ratio),m=100*ratio;
 id='methanol_dose';v={water:100,dT:5,purity:100};
 check(id,v,[x*100,m,m]);check(id,{...v,purity:80},[x*100,100*x/(.8-x),80*x/(.8-x)]);
 check(id,{...v,dT:0},[0,0,0]);
 for(const a of [{purity:10},{purity:101},{water:0},{dT:11},{dT:''}])reject(id,{...v,...a});
 id='methanol_cluster';v={T_gas:5,T_hyd:10,Q_gas:10,n_wells2:2,water_per:5};
 assert.equal(numeric(check(id,v,[5,x*100,100,m,m/.792])),5);
 check(id,{...v,price_m:30},[,,,,,30*m/.792]);
 check(id,{...v,T_gas:12,price_m:0},[0,0,100,0,0,0]);
 for(const a of [{price_m:-1},{water_per:0},{T_gas:-1},{n_wells2:1.5},{Q_gas:''}])reject(id,{...v,...a});
 id='langelier_scale';v={pH:7.8,TDS:400,Ca:100,alk:150,T:25};
 check(id,v,[7.3597,.4403]);check(id,{...v,pH:7,Ca:200},[7.3597-Math.log10(2),7-7.3597+Math.log10(2)]);
 for(const a of [{TDS:1001},{Ca:401},{alk:0},{T:41},{pH:5}])reject(id,{...v,...a});
 id='stiff_davis_index';v={ph:7,ca:40.078,alk:50.043,k:1};
 check(id,v,[3,3,0]);check(id,{...v,k:0,ca:400.78},[2,3,2]);
 for(const a of [{k:''},{k:null},{ca:0},{alk:Infinity}])reject(id,{...v,...a});
 id='matrix_acidizing_advanced';v={v:1,wt:7.292188,rho:1,eff:100,h:10,phi:10,rw:.1,pvm:2};
 check(id,v,[1000,72.92188,.1000869,.5,Math.sqrt(.01+.5/Math.PI)]);
 check(id,{...v,rt:1,eff:50},[,,.05004345,,,.99*Math.PI,1.98*Math.PI]);
 for(const a of [{rt:.1},{rt:'abc'},{pvm:0},{eff:101},{phi:100}])reject(id,{...v,...a});
 id='field_water_compatibility';v={ba1:274.654,sr1:175.24,ca1:80.156,so41:0,ba2:0,sr2:0,ca2:0,so42:192.12,f:50};
 check(id,v,[137.327,87.62,96.06,233.39,183.68,136.14,40.078,233.39]);
 check(id,{...v,f:0},[274.654,175.24,0,0,0,0,80.156,0]);
 check(id,{...v,f:100},[0,0,192.12,0,0,0,0,0]);
 for(const a of [{f:101},{ba2:-10},{sr2:''},{ca1:-1}])reject(id,{...v,...a});
 console.log({language,chemChecksCards:ids.size,runs,checks});
};
