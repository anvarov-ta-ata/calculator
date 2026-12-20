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
 const g=9.80665;
 let id='kick_control',v={H_well:1000,rho_mud:1000,Ppore:100};
 assert.equal(map.get(id).fields.length,3);
 check(id,v,[g/.101325,100-g/.101325,101325*0.1/g]);
 check(id,{...v,Ppore:90},[,90-g/.101325]);
 reject(id,{...v,H_well:0});reject(id,{...v,rho_mud:Infinity});
 id='adv_fg_eaton';v={sv:24,pp:9,nu:.25};
 check(id,v,[1/3,14,14000/g]);check(id,{...v,nu:.375},[.6,18,18000/g]);
 for(const x of [{nu:.5},{nu:-1},{pp:25},{nu:''}])reject(id,{...v,...x});
 id='adv_fg_hubbert_willis';v={sv:24,pp:9};
 check(id,v,[14,14000/g]);check(id,{sv:24,pp:0},[8,8000/g]);
 reject(id,{...v,pp:25});reject(id,{...v,pp:''});
 id='adv_icp_fcp';v={sidpp:1.96133,scr:2,mw0:1000,mwk:1200};
 check(id,v,[3.96133,2.4,1.2]);check(id,{...v,sidpp:0,mwk:1000},[2,2,1]);
 for(const x of [{scr:0},{mwk:900},{sidpp:''},{mw0:0}])reject(id,{...v,...x});
 id='adv_kick_tolerance_static';v={maasp:.980665,rhom:1200,rhoi:200,dh:200,dp:100};
 const area=.0075*Math.PI;
 check(id,v,[100,area,100*area]);check(id,{...v,dp:0},[100,.01*Math.PI,Math.PI]);
 for(const x of [{rhoi:-10},{rhoi:1200},{dp:200},{maasp:-1},{maasp:0}])reject(id,{...v,...x});
 id='wc_drillers_method';v={rho:1000,tvd:1000,sidpp:1.96133,krp:2,stb:1200,sttot:3000,spm:30};
 check(id,v,[g,11.76798,1200,3.96133,2.4,40,100]);
 check(id,{...v,sidpp:0},[g,g,1000,2,2,40,100]);
 for(const x of [{sttot:1200},{sttot:999},{stb:1.5},{spm:0},{sidpp:''},{tvd:0}])reject(id,{...v,...x});
 id='wc_wait_weight_schedule';v={rho:1000,kmw:1200,sidpp:3,krp:2,stb:7,spm:2};
 const r=check(id,v,[5,2.4,5,(5*5+2*2.4)/7,(3*5+4*2.4)/7,(2*5+5*2.4)/7,2.4,3.5]);
 assert.deepEqual(Array.from(r.slice(2,7),x=>Number(x[0].match(/\d+$/)[0])),[0,2,4,5,7]);
 check(id,{...v,stb:2},[5,2.4,5,3.7,2.4,1]);
 check(id,{...v,stb:1,kmw:1000,sidpp:0},[2,2,2,2,.5]);
 for(const x of [{stb:0},{stb:2.5},{kmw:800},{sidpp:0},{krp:0}])reject(id,{...v,...x});
 id='wc_volumetric_step';v={rho:1000,cid:200,pod:100,dp:.980665};
 check(id,v,[.00980665,100,100*area]);check(id,{...v,rho:2000},[.0196133,50,50*area]);
 for(const x of [{pod:200},{pod:-1},{dp:0},{rho:''}])reject(id,{...v,...x});
 console.log({language,controlCards:ids.size,runs,checks});
};
