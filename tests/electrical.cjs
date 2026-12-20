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
 // Balanced three-phase load. Nameplate sizing and protection are not tested.
 const tx='transformer_select',t={P_load:80,cosf:.8,U_vn:'10',U_nn:'1000',k_zap:.8};
 // 100 kVA of load, independent of capacity margin. Schneider Electric FA338225.
 check(tx,t,[100,125,57.735,5.7735]);
 check(tx,{...t,k_zap:.5},[100,200,57.735,5.7735]);
 check(tx,{...t,P_load:8000},[10000,12500,5773.50269,577.35027]);
 const motor='ped_work',m={Pnom:40,U:1000,I_fact:50/Math.sqrt(3),I_nom:100/Math.sqrt(3),cos_fi:.8,eff_ped:90};
 check(motor,m,[50,40,36,4,,90]);
 check(motor,{...m,I_fact:0},[0,0,0,0,,0]);
 const energy='energy_consumption',e={P_active:2.5,hours:4,days:7,tariff:3.25,cos_fi:.5};
 check(energy,e,[5,10,70,227.5,32.5]);
 check(energy,{...e,cos_fi:1},[2.5,10,70,227.5,32.5]);
 check(energy,{...e,hours:0},[5,0,0,0,0]);
 check(energy,{...e,tariff:0},[5,10,70,0,0]);
 assert(!check(energy,{...e,tariff:''},[5,10,70]).some(row=>/₽|RUB/.test(row[1])));
 const cable='cable_esp',c={I:20,L:500,A:10,U:1000,T_conductor:20};
 check(cable,c,[.86,29.79127,1.032]);
 check(cable,{...c,T_conductor:70},[1.032,35.74953,1.2384]);
 check(cable,{...c,I:0},[.86,0,0]);
 const drop='cable_voltage_drop',line={I:20,L:.5,S:10,U_trans:1000,cos_fi:1,T_cable:20,X:.2,limit:5};
 check(drop,line,[1.75,30.31089,969.68911,1.05]);
 check(drop,{...line,cos_fi:.8},[1.75,26.32717,973.67283,1.05]);
 const heat='cable_thermal',h={I:20,r20:1,tref:20,alpha:0,T_fl:20,Rth:5,T_max_ins:80};
 check(heat,h,[1.2,26,Math.sqrt(4000)]);
 // At 30 C conductor temperature: 1.04 ohm/km, 1.248 W/m.
 check(heat,{...h,alpha:.004,Rth:10/1.248,T_max_ins:30},[1.248,30,20]);
 const drive='vfd_select',v={inom:50,ktemp:.8,kalt:.9,ksw:.5,ireq:27,confirmed:'yes'};
 check(drive,v,[18,-9,150]);
 check(drive,{...v,ireq:9},[18,9,50]);
 for(const [id,b,changes] of [
  [tx,t,[{cosf:1.1},{k_zap:0},{k_zap:1.2},{U_nn:10000}]],
  [motor,m,[{eff_ped:101},{cos_fi:0},{I_fact:-1}]],
  [energy,e,[{tariff:-1},{hours:25},{hours:''},{cos_fi:0},{days:0},{days:1.5}]],
  [cable,c,[{T_conductor:'',T_fluid:60},{A:-1}]],
  [drop,line,[{cos_fi:2}]], [heat,h,[{alpha:.004,I:500}]], [drive,v,[{confirmed:'no'}]]
 ])for(const change of changes)assert.doesNotMatch(String(calc(id,{...b,...change})?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 console.log({language,electricalCards:ids.size,runs,checks});
};
