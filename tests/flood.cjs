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
 let id='wag_inj',v={P_inj:200,Ppore:100,k:100,h:10,mu_w:.5,Re:300,Rw:.1,n_prod:4};
 check(id,v,[1356.09,100,339.02,13.561]);
 reject(id,{...v,n_prod:2.5});reject(id,{...v,Ppore:''});reject(id,{...v,Re:.1});
 id='water_flooding';v={Ko:.5,Kohv:.8,wc:25,Q_inj:120,Q_prod:100};
 assert.ok(!map.get(id).fields.some(f=>f.id==='Kp'));
 check(id,v,[40,75,25,20,1.2]);check(id,{...v,wc:100},[40,0,100,20,1.2]);
 assert.equal(check(id,{...v,Q_prod:0},[40,0,0,120])[4][1],'—');reject(id,{...v,wc:101});
 id='tech_step_rate_breakpoint';v={q1:10,p1:7,q2:20,p2:9,q3:30,p3:11,q4:50,p4:13.5,q5:60,p5:14,q6:70,p6:14.5,split:3,quality:'yes'};
 check(id,v,[.2,.05,40,13]);reject(id,{...v,quality:'no'});reject(id,{...v,q2:10});
 id='diag_injector_falloff';v={tp:48,q:300,mu:1,B:1,h:10};
 [.25,.5,1,2,4,8].forEach((t,i)=>{v['t'+(i+1)]=t;v['p'+(i+1)]=15+2*Math.log10(1+48/t)});
 const kh=Math.LN10*(300/86400)*.001/(4*Math.PI*2e6*9.869233e-16);
 check(id,v,[6,2,1,15,kh,kh/10]);reject(id,{...v,t2:.25});reject(id,{...v,p2:''});reject(id,{...v,phi:.2});
 id='wf_hall_plot';v={pres:10};
 for(let i=1;i<=4;i++){v['d'+i]=1;v['q'+i]=100;v['p'+i]=i<=2?12:14}
 const hall=check(id,v,[400,12,,,2]);
 assert.equal(parseFloat(hall[2][1]),.02);assert.equal(parseFloat(hall[3][1]),.04);
 check(id,{...v,p1:16},[400,16,,,1]);reject(id,{...v,d5:1});reject(id,{...v,pres:''});
 id='wf_inj_prod_connectivity';v={};
 [2,8,1,5,3,7,9,4].forEach((a,i)=>{v['i'+(i+1)]=a;v['p'+(i+1)]=[0,4,16,2,10,6,14,18][i]});
 check(id,v,[,1,,,1,,2]);reject(id,{...v,i2:''});reject(id,{...v,p3:-1});reject(id,{...v,i3:'',p3:''});
 for(let i=1;i<=8;i++){v['i'+i]=i;v['p'+i]=2*i}
 assert.match(check(id,v,[1,1,1,1])[4][1],/0, 1, 2, 3/);
 id='field_buckley_leverett';v={swc:.2,sor:.2,krw0:1,kro0:1,nw:2,no:2,muw:1,muo:1,phi:.2,len:100,area:50,q:10};
 for(const M of [1,4,.25]){
  // Quadratic Corey curves: shock condition reduces to (1+M)z²=1.
  const z=1/Math.sqrt(1+M),fw=(1+z)/2,slope=fw/(.6*z);
  check(id,{...v,muo:M},[.2+.6*z,100*fw,slope,1000,1/slope,100/slope]);
 }
 reject(id,{...v,nw:1});reject(id,{...v,sor:.8});
 id='field_mobility_ratio';v={krw:.25,kro:.5,muw:1,muo:4};
 check(id,v,[.25,.125,2]);check(id,{...v,krw:0},[0,.125,0]);reject(id,{...v,krw:''});
 id='adv_waterflood_pump_station_balance';v={q1:40,p1:8,q2:50,p2:9,np:2,qp:50,hp:1000,rho:1000,eta:80};
 check(id,v,[90,100,10,9.80665,.80665,306.46]);reject(id,{...v,np:1.5});reject(id,{...v,q3:-1});reject(id,{...v,p1:''});
 id='final_water_filter_sizing';v={q:5000,c:20,flux:10,hours:24,cap:5,module:10};
 check(id,v,[5000/240,3,100,100/30,1.5,30]);reject(id,{...v,c:''});
 assert.doesNotMatch(check(id,{...v,c:0},[5000/240,3,0,0,,30])[4][1],/NaN|Infinity/);
 console.log({language,floodCards:ids.size,runs,checks});
};
