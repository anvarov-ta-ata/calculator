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
 // Arithmetic only: neither an inspection interval nor a serviceability assessment.
 const base={wall:5.5,d_out:73,sy:400,depth:1500};
 for(const wear of [0,.5,2]){
  const t=base.wall-wear;
  const section=Math.PI*t*(73-t);
  check('nkt_pressure_wear',{...base,wear},[t,2*.875*400*t/73]);
  check('nkt_tension_wear',{...base,wear},[section/100,section*.4,section*1e-6*7850*1500*9.80665/1000]);
 }
 check('nkt_fatigue',{sy:400,area:25,fmax:150,fmin:50},[40,20,60]);
 check('adv_pressure_test_volume',{v:4,p1:4,p2:12,cf:.0005,cs:.00025},[8,16,8,24]);
 check('adv_tubing_leak_test',{p1:20,p2:19,time:15,v:2,c:.0006},[1,1.2,80,5]);
 check('tech_corrosion_coupon',{loss_mg:785,area_cm2:10,time_h:876,rho_gcm3:7.85,blank_rate:0},[785,1,1000,785/10/876*24]);
 const wall={wall:6,wear:.3,rate:.15,limit:10};
 check('nkt_corrosion_life',wall,[.6,.3,.3,2]);
 assert.match(calc('nkt_corrosion_life',{...wall,rate:0})[3][1],/Не определён|Not determined/);
 for(const wear of [.6,.7])assert.match(calc('nkt_corrosion_life',{...wall,wear})[3][1],/достигнут|reached/);
 check('field_corrosion_remaining_life',{t0:8,t:6,tmin:5,cr:.25},[1,4,25]);
 const trend={y1:0,t1:6.8,y2:3,t2:4.4,y3:2,t3:6.3,y4:1,t4:6.55,tmin:4.5};
 const tr='field_wall_thinning_trend';
 for(const t2 of [4.4,4.5])assert.match(calc(tr,{...trend,t2})[3][1],/достигнут|reached/);
 assert.match(calc(tr,{...trend,t2:6,t1:4.4})[3][1],/предыдущий|prior/);
 check(tr,{...trend,t2:5.8},[.325,,5.8,4]);
 const equipment={life:8000,runtime:3200,load:12};
 check('equipment_residual_life',equipment,[8000,3200,40,4800,400]);
 check('equipment_residual_life',{...equipment,runtime:9000},[8000,9000,112.5,0]);
 assert.match(calc('equipment_residual_life',{...equipment,load:0})[4][1],/не определён|No estimate/);
 for(const id of ['nkt_seal_test','packer_seal_test','ek_seal_test','fa_seal_test','mkp_seal_test','cable_seal_test']){
  const v={p_start:100,p_end:99.8,t_min:10,t_sec:30,req_hold:10.5,req_p:100,max_drop:.2,vis_leak:'0'};
  const r=check(id,v,[.2,10.5,.2]);
  assert.match(r[3][1],/выполнены|criteria met/);
  const rise=check(id,{...v,p_end:103},[3,10.5,3]);
  assert.match(rise[0][0],/Рост|rise/);
  assert.match(rise[3][1],/выросло|increased/);
  assert.match(calc(id,{...v,vis_leak:'1'})[3][1],/утечка|leak/);
  assert.match(calc(id,{...v,p_end:99.799})[3][1],/превышено|exceeded/);
  assert.match(calc(id,{...v,t_sec:29})[3][1],/не достигнуты|not met/);
 }
 for(const [id,v] of [
  ['nkt_pressure_wear',{...base,wear:6}],['nkt_tension_wear',{...base,d_out:10,wear:2}],
  ['equipment_residual_life',{...equipment,runtime:-1}],['equipment_residual_life',{...equipment,load:25}],
  ['nkt_corrosion_life',{...wall,limit:''}],['nkt_corrosion_life',{...wall,rate:-.2}],
  ['field_corrosion_remaining_life',{t0:5,t:6,tmin:4,cr:.25}],
  [tr,{...trend,y4:2}],[tr,{...trend,t4:''}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 // Coupon: loss of 0.1 cm³ over 10 cm² in one tenth of a year = 1 mm/y.
 const sample={loss_mg:785,area_cm2:10,time_h:876,rho_gcm3:7.85};
 const gram={dm:.785,area:10,days:36.5,ro:7.85};
 const coupon='corrosion_coupon',tech='tech_corrosion_coupon';
 for(const factor of [0,.5,1,3]){
  const a=check(coupon,{...gram,dm:gram.dm*factor},[factor,1000*factor]);
  const b=check(tech,{...sample,loss_mg:785*factor,blank_rate:2},[785*factor,factor,1000*factor,,100-50*factor]);
  assert.equal(parseFloat(a[0][1]),parseFloat(b[1][1]));
 }
 assert.match(calc(tech,{...sample,blank_rate:0})[4][1],/Не определено|Undefined/);
 const film='final_corrosion_batch_film';
 // Exactly 1000 m², 10 L active, 40 L commercial at 25% v/v.
 const pipe={len:10000/Math.PI,id:100,dose:10,active:25,carrier:2};
 check(film,pipe,[1000,10,40,20]);
 check(film,{...pipe,active:100,carrier:''},[1000,10,10]);
 const co='co2_corrosion';
 // Ohio University, Y. Sun (2003), Eq. 2-13. Bar, kelvin. Screen not field validation.
 const wet={wet:'yes',P_co2:.01,P_total:2,T_pipe:20};
 check(co,wet,[.19806548]);
 check(co,{...wet,P_co2:1},[4.33320066]);
 check(co,{...wet,T_pipe:80},[1.94028234]);
 check(co,{...wet,T_pipe:80,P_co2:1},[42.44875234]);
 const cycle={P_max:6,P_min:2,D_out:205,wall:5};
 // Mean radius 100 mm, pressure amplitude 2 MPa, nominal hoop stress amplitude 40 MPa.
 check('metal_fatigue',cycle,[40]);
 check('metal_fatigue',{...cycle,P_min:6},[0]);
 const remaining='field_corrosion_remaining_life';
 assert.match(calc(remaining,{t:6,tmin:5,cr:0})[1][1],/Не определён|Undefined/);
 for(const t of [4,5])assert.match(calc(remaining,{t,tmin:5,cr:.1})[1][1],/достигнут|reached/);
 check(remaining,{t:7,tmin:5,cr:.4},[2,5]);
 check('equipment_residual_life',{life:1000,runtime:1000,load:12},[1000,1000,100,0]);
 for(const [id,v] of [
  ...[{wet:'no'},{T_pipe:81},{P_total:.005},{P_co2:1.1}].map(o=>[co,{...wet,...o}]),
  [coupon,{...gram,dm:-1}],[coupon,{...gram,area:0}],[tech,{...sample,blank_rate:-1}],
  [film,{...pipe,active:101}],[film,{...pipe,active:''}],['metal_fatigue',{...cycle,P_min:''}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 console.log({language,integrityCards:ids.size,runs,checks});
};
