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
 let id='shgn_torque',v={P_max_kn:35,P_min_kn:0};
 function bad(...changes){for(const x of changes)reject(id,{...v,...x})}
 check(id,v,[35]);check(id,{...v,P_min_kn:35},[0]);
 bad({P_min_kn:''},{P_min_kn:36},{P_min_kn:-1},{P_max_kn:Infinity});
 id='plunger_lift';v={id:100,slug:20,tvd:15,rho:1000,cycles:4};
 check(id,v,[Math.PI/20,50*Math.PI,Math.PI/5,.14709975]);
 check(id,{...v,tvd:0,cycles:0},[Math.PI/20,50*Math.PI,0,0]);
 bad({tvd:21},{cycles:1.5},{cycles:-1},{cycles:''},{slug:0});
 id='srp_efficiency';v={q:86.4,h:1000,ro:1000,p_mot:20};
 check(id,v,[9.80665,20,49.03325]);check(id,{...v,q:0},[0,20,0]);
 bad({ro:''},{ro:0},{q:-1},{p_mot:9},{p_mot:0},{h:-1});
 id='srp_balance';v={pmax:80,pmin:20,r:1.25};
 check(id,v,[50,62.5,60]);check(id,{...v,pmin:0},[40,50,80]);
 bad({pmin:''},{pmin:81},{r:0},{r:''});
 id='liquid_turnover';v={vol:30,q:40};
 check(id,v,[18,.75,4/3]);check(id,{...v,q:60},[12,.5,2]);
 bad({q:0},{q:-1},{vol:0},{q:''});
 id='well_util_coef';v={t_cal:24,t_work:0};
 check(id,v,[0,24,0,0]);check(id,{...v,t_work:24},[24,0,1,100]);
 check(id,{...v,t_work:7.5},[7.5,16.5,.3125,31.25]);
 bad({t_cal:''},{t_cal:0},{t_work:''},{t_work:24.1},{t_work:-1});
 id='flushing_period';v={d_crit:1,rate:4};
 check(id,v,[1,4,.25,1460]);check(id,{...v,rate:.4},[1,.4,2.5,146]);
 bad({rate:0},{rate:-1},{d_crit:''},{d_crit:0});
 id='booster_compressor';v={p_in:2,p_out:8};
 check(id,v,[4]);check(id,{...v,p_out:2},[1]);
 bad({p_in:0},{p_out:1},{p_in:''});
 id='esp_eff_class';v={qn:100,qopt:100,e1:55,e2:60,e3:70,verified:'yes',eff:70};
 for(const [eff,cls] of [[54,0],[55,1],[60,2],[70,3]])assert.equal(check(id,{...v,eff},[0])[1][1],'е'+cls);
 for(const [qn,qopt,cls] of [[30,25,3],[46,40,3],[110,100,3],[110.01,100,0],[90,100,3],[90.01,100,3]])
  assert.equal(check(id,{...v,qn,qopt},[Math.abs(qn/qopt-1)*100])[1][1],'е'+cls);
 bad({verified:'no'},{qn:30.5},{qn:51},{qn:50.5},{e1:60},{eff:101});
 id='field_multistage_compressor';v={pin:1,pout:4,tin:26.85,q:86.4,mw:20,k:1.4,z:1,eta:80,stages:2,tstd:26.85,zstd:1};
 // Standard flow = 1 m³/s. Eliminate molecular weight and R from power.
 const mass=101325*.02/(8.314462618*300);
 for(const [stages,ratio] of [[1,4],[2,2]]){
  const increment=(ratio**(2/7)-1)/.8,kw=101.325*3.5*increment;
  check(id,{...v,stages},[ratio,26.85+300*increment,mass,kw,kw*stages]);
  check(id,{...v,stages,zstd:2},[ratio,26.85+300*increment,mass/2,kw/2,kw*stages/2]);
 }
 bad({stages:1.5},{stages:0},{eta:101},{k:1},{pout:1},{tstd:-273.15},{zstd:''},{tin:''});
 console.log({language,liftOpsCards:ids.size,runs,checks});
};
