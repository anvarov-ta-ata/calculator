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
   const m=String(r?.[i]?.[1]).match(/^([+-]?\d+(?:\.(\d+))?)(?:\s|°|%|$)/);
   assert.ok(m&&Math.abs(Number(m[1])-value)<=.500001*10**-(m[2]?.length||0),id+' '+JSON.stringify(v)+' row '+i+': '+r?.[i]?.[1]+' vs '+value);
   checks++;
  });
  return r;
 }
 function reject(id,v){
  const r=calc(id,v);
  assert.ok(!r?.length||!Number.isFinite(parseFloat(r[0][1]))&&!/^Q/.test(r[0][1]),id+JSON.stringify(r));
 }
 const pump={disp:.5,rpm:120}; // 1 L/s, pressure 8 MPa, two turns/s
 check('pcp_theoretical_rate',pump,[60,3.6,86.4,86.4/.158987294928]);
 reject('pcp_theoretical_rate',{...pump,disp:0});
 for(const f of [0,.5,1,1.01]){
  let rows=check('pcp_volumetric_efficiency',{...pump,qact:86.4*f},[86.4,86.4*f,100*f,86.4*(1-f),100*(1-f),.5*f]);
  assert.equal(rows[2][2]==='red',f>1);
 }
 const req={disp:.5,qtarget:43.2,rpmmax:150},hyd={dp:8,q:86.4,pdrive:20},
 drive={rpm:120,pmotor:10,etag:100,tmax:1},press={dp:8,disp:.5,tavail:1};
 const table={disp:.5,rpmmin:120,rpmmax:121,step:.5};
 for(const eta of [1,50,80,100]){
  const f=eta/100,p=8/f,n=60/f,t=10*f/(4*Math.PI),ideal=8/(4*Math.PI);
  check('pcp_required_rpm',{...req,eta},[n,43.2/f,150,n/1.5,150-n]);
  check('pcp_hydraulic_power',{...hyd,eta},[8,p,p*24,p*5,20-p]);
  check('pcp_drive_torque',{...drive,etam:eta},[10*f,t*1000,t,t*100,1-t]);
  check('pcp_pressure_torque',{...press,etam:eta},[ideal*1000,ideal/f,ideal/f-ideal,100*ideal/f,1-ideal/f]);
  let rows=calc('pcp_rpm_table',{...table,eta}).filter(x=>/^Q/.test(x[1]));
  assert.equal(rows.length,3);
  rows.forEach(([label,val],i)=>{
   assert.equal(parseFloat(label),120+i/2);
   const q=86.4+i*.36,nums=val.match(/[0-9]+\.[0-9]+/g);
   assert.ok(Math.abs(+nums[0]-q)<.050001&&Math.abs(+nums[1]-q*f)<.050001);
   checks+=3;
  });
 }
 for(const [name,v,key] of [['required_rpm',req,'rpmmax'],['hydraulic_power',hyd,'pdrive'],['pressure_torque',press,'tavail'],['drive_torque',drive,'tmax'],['rod_combined_stress',{torque:.1,d:25,fax:5},'allow']]){
  reject('pcp_'+name,{...v,eta:80,etam:80,[key]:-1});
 }
 reject('pcp_rpm_table',{...table,eta:80,step:0});
 reject('pcp_rpm_table',{...table,eta:80,step:.01});
 reject('pcp_required_rpm',{...req,eta:101});
 reject('pcp_drive_torque',{...drive,etam:80,etag:0});
 const stage='pcp_stage_pressure';
 check(stage,{dp:2.1,dpallow:.7,nstage:3},[.7,.7,100,3,3]);
 check(stage,{dp:2.11,dpallow:.7,nstage:3},[2.11/3,.7,211/2.1,4,3]);
 for(let nstage of [0,.4,2.7])reject(stage,{dp:10,dpallow:3,nstage});
 // r=10 mm, axial stress 40 MPa and surface shear 30 MPa.
 const rod={d:20,fax:4*Math.PI,torque:.015*Math.PI,allow:100};
 const vm=Math.sqrt(4300);
 check('pcp_rod_combined_stress',rod,[40,30,vm,vm,100/vm]);
 const zero=check('pcp_rod_combined_stress',{...rod,torque:0,fax:0},[0,0,0,0]);
 assert.doesNotMatch(zero[4][1],/∞|NaN|Infinity/);
 // Surface strain 30/75000 over 100 m at r=0.01 m -> 4 rad.
 const twist={torque:rod.torque,d:20,length:100,gmod:75};
 const rows=check('pcp_rod_twist_energy',twist,[,720/Math.PI,2/Math.PI,2*rod.torque]);
 assert.ok(Math.abs(parseFloat(rows[0][1])-Math.PI/2e8)<5.01e-13);checks++;
 reject('pcp_rod_twist_energy',{...twist,gmod:0});
 console.log({language,pcpCards:ids.size,runs,checks});
};
