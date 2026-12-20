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
 const bad=(id,v,changes)=>changes.forEach(change=>reject(id,{...v,...change}));
 let id='grounding_calc',v={rho:50,len:6,d:20,confirmed:'yes'};
 check(id,v,[8.996530,300]);
 check(id,{...v,len:1,d:50},[25/Math.PI*(Math.log(160)-1),20]);
 bad(id,v,[{confirmed:'no'},{len:.39},{d:0},{rho:''}]);
 id='lightning_prot';v={h:10,hx:4,rel:'0.9',confirmed:'yes'};
 check(id,v,[8.5,12,108/17]);check(id,{...v,rel:'0.99'},[8,8,4]);
 check(id,{...v,rel:'0.999',hx:7},[7,6,0]);
 check(id,{...v,h:30,hx:0},[25.5,36,36]);
 bad(id,v,[{rel:'unknown'},{confirmed:''},{h:31},{hx:9},{hx:-1}]);
 id='breaker_select';v={P_kw:1.76,U_v:220,cosf:.8,eta:100,phase:'1'};
 check(id,v,[10]);check(id,{...v,phase:'3',eta:80},[12.5/Math.sqrt(3)]);
 bad(id,v,[{cosf:0},{eta:101},{phase:''},{U_v:Infinity},{P_kw:-1}]);
 id='pdk_gas';v={M:28,T:26.85,P:100,C_ppm:100};
 const conc=280000/(8.314462618*300);
 check(id,v,[100,conc]);check(id,{...v,C_ppm:'',C_mgm3:conc},[100,conc]);
 check(id,{...v,C_ppm:0},[0,0]);check(id,{...v,P:200},[100,2*conc]);
 bad(id,v,[{T:-273.15},{P:0},{C_ppm:''},{C_ppm:1000001},{C_mgm3:0},{C_mgm3:'abc'}]);
 id='fire_spill';v={m_bl:400,rho_l:800};
 check(id,v,[.5]);check(id,{...v,m_bl:0},[0]);
 bad(id,v,[{m_bl:''},{rho_l:0},{m_bl:-1},{m_bl:null}]);
 id='oil_spill';v={Q_spl:12,t_det:15,rho_o:800};
 check(id,v,[3,2.4]);check(id,{...v,t_det:0},[0,0]);
 bad(id,v,[{t_det:''},{t_det:-1},{rho_o:0},{Q_spl:-1}]);
 id='noise_calc';v={Lw:100,r1:1,barr:0};
 check(id,v,[89.00790136]);check(id,{...v,r1:2,barr:5},[77.98730145]);
 bad(id,v,[{barr:''},{barr:-1},{r1:0},{Lw:null}]);
 id='ond86';v={m:3,h:30,d:.8,w:3,tg:100,ta:10,a:160,eta:1.2,confirmed:'yes'};
 check(id,v,[1.507964,1.174326,1.455020,.212794,179.589660,1.075022]);
 check(id,{...v,m:6},[,,,.425588,179.589660,1.075022]);
 bad(id,v,[{confirmed:'no'},{m:0},{ta:100},{w:.02},{w:50},{eta:0},{d:0}]);
 id='flare_load';v={Q_norm:0,Q_emer:36,LHV:30};
 check(id,v,[0,300]);check(id,{...v,Q_norm:1.8,Q_emer:0},[15,0]);
 bad(id,v,[{Q_norm:''},{Q_emer:''},{Q_emer:-1},{LHV:0},{LHV:Infinity}]);
 id='flare_tip_mach';v={m:Math.PI,p:.1,tc:26.85,mw:24.943387854,k:1.225,z:1,mach:.5};
 check(id,v,[1,350,175,2000/Math.sqrt(175)]);
 check(id,{...v,m:4*Math.PI},[1,350,175,4000/Math.sqrt(175)]);
 bad(id,v,[{p:0},{tc:-273.15},{k:1},{mach:1},{mach:1.1},{z:''},{m:'1x'}]);
 id='flare_radiation_pointsource';v={q:4*Math.PI,frac:.2,tau:.5,flux:1,dist:10};
 check(id,v,[10,1]);check(id,{...v,dist:20},[10,.25]);
 const result=check(id,{...v,dist:2.5},[10,16]);
 assert.match(result[1][0],/2\.5/);assert.equal(result[1][2],'orange');
 bad(id,v,[{flux:0},{frac:1.1},{dist:0},{tau:1.01},{q:''}]);
 console.log({language,safetyCards:ids.size,runs,checks});
};
