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
 let id='anchor_packer',v={Hset:1000,rho_fl:1000};
 check(id,v,[9.80665e6/101325]);check(id,{...v,Hset:0},[0]);
 reject(id,{...v,Hset:''});reject(id,{...v,rho_fl:-1});
 assert.deepEqual(Array.from(map.get(id).fields,f=>f.id),['Hset','rho_fl']);
 id='nkt_torque';v={min:1000,opt:1250,max:1500,confirmed:'yes',actual:1000};
 for(const actual of [999,1000,1250,1500,1501]){
  const r=check(id,{...v,actual},[actual-1250,(actual-1250)*.08]);
  assert.match(r[2][1],actual<1000?/Ниже|Below/:actual>1500?/Выше|Above/:/В пределах|Within/);
 }
 reject(id,{...v,confirmed:'no'});reject(id,{...v,opt:1600});
 id='pipe_expansion_comp';v={len:100,dt:50};
 check(id,v,[60,60]);check(id,{...v,dt:-50},[-60,60]);check(id,{...v,dt:0},[0,0]);
 reject(id,{...v,len:-1});reject(id,{...v,dt:''});
 id='pipe_sag';v={span:5,d:100,s:5};
 check(id,v,[11.7142,2.768984609]);check(id,{...v,span:10},[11.7142,44.303754]);
 reject(id,{...v,s:50});reject(id,{...v,span:0});
 id='cable_tension';v={load:10,n:4,eff:.85};
 assert.match(check(id,v,[98.1,10*9.80665/3.4,2.94218])[2][1],/тс|tf/);
 check(id,{...v,n:1,eff:1},[98.1,98.1,10.0034]);
 for(const x of [{n:0},{n:1.5},{eff:''},{eff:1.1},{eff:0},{load:-1}])reject(id,{...v,...x});
 id='mast_capacity';v={cap:100,load:80};
 check(id,v,[100,80,1.25,20]);check(id,{...v,load:125},[100,125,.8,-25]);
 reject(id,{...v,cap:-10});reject(id,{...v,load:0});
 id='well_tubing_movement_complete';
 v={L:1000,od:100,wall:10,E:200,nu:.3,alpha:12,dT:0,dpi:0,dpo:0,aeff:0,lfree:10,kfac:1,fcomp:0};
 // Uniform pressure change: both transverse stresses = -10 MPa; no net piston force.
 check(id,{...v,dpi:10,dpo:10,aeff:20},[0,0,30,30,57.20658]);
 check(id,{...v,dpi:9},[0,0,-48,-48]);
 check(id,{...v,dpo:9},[0,0,75,75]);
 // Effective area equal to steel area: 10 MPa axial stress.
 check(id,{...v,nu:0,aeff:9*Math.PI,dpi:10,dT:-10,kfac:2},[-120,50,0,-70,14.30165]);
 assert.equal(calc(id,{...v,fcomp:60})[5][2],'red');
 for(const x of [{wall:50},{lfree:1200},{kfac:0},{fcomp:-1}])reject(id,{...v,...x});
 id='well_annular_pressure_buildup';v={V:20,p0:2,dT:30,alpha:.00045,beta:.00045,comp:.0001,pallow:20};
 check(id,v,[.27,24.54545,26.54545,-6.54545]);check(id,{...v,V:40},[.54,24.54545,26.54545,-6.54545]);
 check(id,{...v,dT:0},[0,0,2,18]);reject(id,{...v,dT:-100});reject(id,{...v,beta:0});
 id='field_packer_load';v={pb:20,pa:12,area:80,mech:20,tallow:300,calloc:250};
 check(id,v,[8,64,84,28]);check(id,{...v,pa:28},[-8,-64,-44,17.6]);
 assert.match(check(id,{...v,mech:-64},[8,64,0,0])[2][1],/нулевая|zero load/);
 reject(id,{...v,area:0});reject(id,{...v,pa:-5});
 id='field_expansion_joint_stroke';v={up:120,down:80,reserve:20,stroke:300};
 assert.match(check(id,v,[240,96,300,60])[1][1],/156/);
 const short=check(id,{...v,stroke:239.9},[240,,239.9,-.1]);
 assert.equal(short[1][1],'—');assert.equal(short[4][2],'red');
 assert.equal(check(id,{...v,stroke:240},[240,96,240,0])[4][2],'orange');
 reject(id,{...v,up:-1});reject(id,{...v,reserve:-1});
 console.log({language,mechanicsCards:ids.size,runs,checks});
};
