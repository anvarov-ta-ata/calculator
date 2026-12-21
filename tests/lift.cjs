// Run via node tests/legacy.cjs. Numerical fixtures, not equipment operating limits.
// https://datatool.pumps.org/pump-fundamentals/pump-curves
// https://web.mit.edu/2.972/www/reports/sucker_rod_pump/sucker_rod_pump.html
// https://glossary.slb.com/terms/p/productivity_index_pi
// https://www.purdue.edu/freeform/statics/wp-content/uploads/sites/13/2018/10/LectureNotes_Period_16-Posted.pdf
const assert=require('node:assert/strict');
module.exports=function(map){
 const ids=new Set(),calc=(id,v)=>map.get(id).calc(v);
 let runs=0,checks=0;
 function check(id,v,expected){
  const rows=calc(id,v);
  const title=id+' '+JSON.stringify(v);
  assert.ok(Array.isArray(rows),title);
  expected.forEach((value,i)=>{
   const m=String(rows[i]?.[1]).match(/^([+-]?\d+(?:\.(\d+))?)(?:\s|%|$)/);
   assert.ok(m,title+' row '+i);
   assert.ok(Math.abs(+m[1]-value)<=.500001*10**-(m[2]?.length||0),title+' row '+i+' '+m[1]+' != '+value);
   checks++;
  });
  ids.add(id);runs++;
  return rows;
 }
 const A=mm=>Math.PI*(mm/2000)**2;
 for(const D of [44,57]){
  const vol=A(D)*3*6*1440,q=vol*.75,fluid=A(D)*870*9.80665,rod=A(22)*7850*9.80665;
  const args={D_plung:D,H_pump:1000,D_rod:22,rho_fl:870,S:3};
  const r=check('shgn_calc',{...args,n:6,eta:.75},[A(D)*1e4,q,q*.87,q/.158987294928,fluid,rod]);
  assert.match(r[0][1],/ см²$/);
  check('shgn_rod_stress',{...args,n_spm:6},[rod,rod*(1-870/7850),fluid]);
  for(const Q_fact of [0,q])check('shgn_efficiency',{Q_fact,D_pl:String(D),S_stroke:3,n_strokes:6},[A(D)*1e4,vol,Q_fact,Q_fact/vol*100]);
 }
 for(const f2 of [40,50,60]){
  const k=f2/50;
  const rows=check('vsd_freq',{Q1:120,H1:1400,P1:30,f1:50,f2},
    [k,120*k,120*k/.158987294928,120*(k-1),100*(k-1),1400*k*k,30*k**3,30*(k**3-1)]);
  assert.doesNotMatch(JSON.stringify(rows),/справляется|перегрузка|overload|handles pump/i);
  check('esp_zone',{Qnom:120,Freq:f2,Qleft:90,Qright:150,Qfact:120*k},[,120*k,90*k,150*k,0]);
 }
 for(const wc of [0,50,100]){
  const rho=800+wc*2,hydro=600*rho*9.80665/101325;
  check('ppl_from_nd',{H_pump:1500,Nd:900,rho_fl:800,P_ust:4,wc,rho_wat:1000},[600,rho,4+hydro]);
  check('esp_intake',{Hp:1500,Hd:900,Pz:4,rho},[600,,4+hydro,hydro,4]);
  check('esp_nd_from_tms',{L_sp:1500,P_d:4+hydro,P_z:4,rho_fl:rho},[600,900]);
  const oil=120*(1-wc/100);
  const energy=check('esp_energy_specific',{P_kw:30,Q_m3d:120,wc,rho_o:800},oil?[,6,720/oil,720/(oil*.8)]:[,6]);
  assert.doesNotMatch(JSON.stringify(energy),/Infinity|NaN|Целевое норм/);
 }
 for(const flow of ['production','injection']){
  const p=15+9806650/101325+(flow==='production'?3:-3);
  check('bhp',{pwell:15,dpfric:3,rho:1000,depth:1000,flow},[9806650/101325,p,p*.101325,p*101325/6894.757293]);
 }
 for(const sidpp of [0,3.8]){
  const ph=1100*9.80665*1800/1e6,p=ph+sidpp;
  check('adv_formation_pressure_sidpp',{tvd:1800,rho:1100,sidpp},[ph,p,p/1.8,p*1e6/1800/9.80665]);
 }
 for(const dh of [-20,0,20]){
  const correction=dh*.013*48;
  check('esp_inflow_calc',{Q_agzu:90,Nd1:800,Nd2:800+dh,T_min:30,V_ann_pm:'0.013'},[,90,dh,.013,correction,,90-correction]);
 }
 for(const Hd of [300,600]){
  const pw=(1500-Hd)*900*9.80665/101325;
  check('inflow',{Ppl:180,Hzab:1500,Hd,rho_fl:900,Qfact:72},[pw,180-pw,72/(180-pw),72*180/(180-pw)]);
 }
 check('productivity_2pt',{q1:60,pwf1:130,q2:30,pwf2:140},[3,150,450]);
 check('esp_pump_eff',{q:172.8,h:800,ro:900,nv:30,z:80},[1.44*9.80665,4.8*9.80665,10,375]);
 const gap=A(129)-A(103);
 check('esp_qmin_cooling',{D_ek:'146',S_ek:8.5,D_ped:'103',V_cool:.2,Q_fact:120},[gap*1e4,gap*.2*86400,120/86400/gap]);
 for(const [id,v] of [
  ['shgn_calc',{D_plung:44,H_pump:1000,D_rod:22,rho_fl:870,S:3,n:6,eta:1.5}],
  ['vsd_freq',{Q1:100,P1:20,H1:800,f1:-5,f2:40}],
  ['inflow',{Hzab:1000,Hd:1100,rho_fl:900,Qfact:72,Ppl:180}],
  ['adv_formation_pressure_sidpp',{tvd:1000,rho:1100,sidpp:''}],
  ['esp_energy_specific',{P_kw:30,Q_m3d:120,wc:110,rho_o:800}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d/,id);
 console.log({liftCards:ids.size,runs,checks});
};
