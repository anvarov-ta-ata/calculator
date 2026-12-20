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
 let id='pressure_test',v={P_work:100,factor:1.25,P_max:150,hold:30,drop:2};
 check(id,v,[125,150,30,2,25]);
 assert.equal(check(id,{...v,P_max:120},[125,120,30,2,-5])[0][2],'red');
 reject(id,{...v,drop:126});
 id='nkt_pressure_test';v={nkt_size:'73_5.5',grade:'D',wear:0};
 check(id,v,[5.5,2*373*5.5*.875/73]);
 check(id,{...v,wear:20},[4.4,2*373*4.4*.875/73]);
 check(id,{nkt_size:'60_5',grade:'K',wear:0},[5,2*490*5*.875/60.3]);
 reject(id,{...v,wear:100});reject(id,{...v,grade:'unknown'});
 id='adv_pressure_test_integrity';v={ps:10,rho:1000,tvd:1000,equip:25,form:18};
 check(id,v,[9.80665,19.80665,5.19335,-1.80665,-1.80665]);
 check(id,{...v,form:''},[9.80665,19.80665,5.19335,,5.19335]);
 check(id,{...v,form:'0'},[,,,-19.80665,-19.80665]);reject(id,{...v,form:-1});
 id='manometer_conv';v={P_val:0,P_unit:'atm',P_mode:'gauge'};
 check(id,v,[,.101325,1,1.03322745,1.01325,14.695948775,101.325,,0,0]);
 check(id,{...v,P_val:-1},[,0]);reject(id,{...v,P_val:-1.1});
 reject(id,{...v,P_val:-1,P_mode:'abs'});reject(id,{...v,P_val:''});
 for(const [P_unit,mpa] of Object.entries({atm:.101325,kgscm2:.0980665,bar:.1,mpa:1,kpa:.001,psi:.006894757293168}))
  check(id,{P_unit,P_val:1,P_mode:'absolute'},[,mpa,mpa/.101325,mpa/.0980665]);
 id='safety_valve_dp';v={q:8.64*Math.PI,d_seat:20,ro:1000,cd:.5};
 check(id,v,[1,2000/101325,2]);
 for(const x of [{ro:0},{ro:''},{cd:0},{cd:1.1},{cd:''},{q:-1}])reject(id,{...v,...x});
 id='tech_maasp_estimate';v={depth:1000,fg:1.8,rho:1000,wellhead:20,casing_surface:7,packer_surface:6};
 check(id,v,[18,9.80665,8.19335,6]);
 check(id,{...v,fg:.9},[9,9.80665,-.80665,-.80665]);
 check(id,{...v,wellhead:0},[,,,0]);reject(id,{...v,packer:5});
 id='adv_maasp_shoe';v={shoe:1000,rho:1000,fg:18};
 check(id,v,[18,9.80665,8.19335]);check(id,{...v,fg:9},[9,9.80665,-.80665]);
 check(id,{...v,fg:14.709975},[,,4.903325]);
 id='adv_lot_fit_gradient';v={tvd:1000,rho:1000,plot:4.903325};
 check(id,v,[9.80665,14.709975,14.709975,1500]);reject(id,{...v,tvd:0});
 id='pump_intake_pressure';v={nd:0,H_pump:1000,rho:1000,P_zat:0};
 check(id,v,[1000,9.80665/.101325,0,9.80665/.101325]);
 check(id,{...v,nd:1000,P_zat:3},[0,0,3,3]);
 for(const x of [{nd:1001},{nd:-1},{rho:0},{P_zat:''}])reject(id,{...v,...x});
 id='wellhead_backpressure';v={q:216*Math.PI,len:1000,dia:100,p_man:0,ro:1000,mu:100,eps:0};
 check(id,v,[1,1000,320000/101325,320000/101325]);
 const loss=.11*(.0005+.00068)**.25*5e6/101325;
 check(id,{...v,mu:1,eps:.05,p_man:3},[1,100000,loss,loss+3]);
 for(const x of [{mu:''},{eps:''},{mu:35},{p_man:''}]){
  const r=check(id,{...v,...x},[1]);
  assert.ok(!r.some(row=>/ атм| atm/.test(row[1])));
 }
 console.log({language,pressureCards:ids.size,runs,checks});
};
