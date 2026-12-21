// Run through node tests/legacy.cjs. SI unless the card specifies otherwise.
// https://iadc.org/wp-content/uploads/2018/05/WSP-FormulaSheet_FieldUnits_rev3.pdf
// https://glossary.slb.com/terms/t/true_vertical_depth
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
 // Numerical fixtures only. Not a well-control procedure.
 const area=d=>Math.PI*(d/2000)**2;
 const tubing={D_out:'73',D_in:'62.0',L:10};
 const geo={D_col:130.1,D_nkt_out:'73',D_nkt_in:62,Hzab:1200,H_nkt:900,Ppl:128};
 const density={...geo,K_excess:1.04,rho_base:1000,rho_bar:4200};
 const ann={D_ek_out:146.1,D_ek_in:130.1,nkt_type:'73',H_top:100,H_pump:1000,rho_fl:870};
 const refill={d_ek:130.1,d_nkt:73,drop:75};
 const metal=area(73)-area(62),gap=area(130.1)-area(73);
 for(const H_spusk of [10,1000,1001]){
  const n=H_spusk===10?1:H_spusk===1000?100:101;
  check('nkt_calc',{...tubing,H_spusk},[5.5,metal*78500,area(62)*10000,n,metal*n*78.5,area(62)*10*n,area(62)*H_spusk,metal*H_spusk*7.85]);
  check('adv_pipe_displacement',{od:73,id:62,len:H_spusk},[area(73)*H_spusk,area(62)*H_spusk,metal*H_spusk,metal*1000]);
 }
 for(const H_nkt of [600,900,1200]){
  const total=area(130.1)*1200-metal*H_nkt;
  const volumes=[gap*H_nkt,area(62)*H_nkt,area(130.1)*(1200-H_nkt),total];
  const rho=128*101325/(1200*9.80665);
  check('kill_fluid',{...geo,H_nkt,rho_kill:1100},[...volumes,1100*9.80665*1200/101325,rho]);
  const fraction=(rho*1.04-1000)/3200;
  check('kill_density',{...density,H_nkt},[rho,rho*1.04,128*1.04,...volumes,total*fraction*4.2,total*(1-fraction)]);
 }
 for(const od of [0,73]){
  const a=area(130.1)-area(od);
  check('annu_volume',{...ann,nkt_type:String(od)},[a*100,a*900,a*900000,a*900*.87,1/a]);
  check('well_refill_kill',{...refill,d_nkt:od},[a*1e4,a*75000,a*75]);
 }
 check('adv_kill_mud_weight',{tvd:1250,pf:14,margin:20},[14e6/1250/9.80665,14e6/1250/9.80665+20]);
 check('rate_by_nkt_rise',{dnkt_in:62,dnkt_inM:62,dh:35,dt:20},[area(62),area(62)*35*72]);
 check('nkt_thermal',{len:850,t1:15,t2:45},[30,306]);
 check('mud_mix_density',{rho1:1000,V1:15,rho2:1600,V2:5,rho_t:1150,V_t:20},[,20,1150,,,1150,20,15,5]);
 check('mud_weight_blend',{ro1:1000,v1:10,ro2:1400,v2:5,ro3:1200,v3:5},[20,23,1150,1.15]);
 const v=area(200)*1250;
 check('mud_volume',{D_bit:200,H:1250,k_cav:1,rho_mud:1320,rho_base:1000,rho_bar:4200,reserve:20},[v,v*.2,v*1.2,420,v*1.2*.42,v*1.2*.9]);
 const bad=[
  ['kill_fluid',{...geo,rho_kill:1100,H_nkt:1300}],
  ['kill_fluid',{...geo,rho_kill:1100,D_nkt_in:74}],
  ['kill_fluid',{...geo,rho_kill:1100,D_col:73}],
  ['kill_density',{...density,D_nkt_in:73}],
  ['kill_density',{...density,K_excess:''}],
  ['well_refill_kill',{...refill,d_nkt:146}],
  ['well_refill_kill',{...refill,d_nkt:''}],
  ['well_refill_kill',{...refill,drop:-5}],
  ['annu_volume',{...ann,D_ek_in:150}],
  ['annu_volume',{...ann,H_top:-10}],
  ['annu_volume',{...ann,H_top:1100}],
  ['nkt_calc',{...tubing,D_in:73}]
 ];
 for(const [id,v] of bad){
  const rows=calc(id,v);
  assert.ok(!rows||!rows.some(r=>/^[-+]?\d|NaN|Infinity/.test(String(r[1]))),id+JSON.stringify(v));
 }
 console.log({language,workoverCards:ids.size,runs,checks,rejections:bad.length});
};
