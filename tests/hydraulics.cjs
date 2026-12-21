// Run through node tests/legacy.cjs. Independent SI fixtures; no help values.
// NIST SP 811 B.8 https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8
// NASA https://www.grc.nasa.gov/www/k-12/airplane/reynolds.html
// DOE-HDBK-1012/3-92, Head Loss (Darcy coefficient supplied, not estimated).
// https://pressbooks.online.ucf.edu/osuniversityphysics/chapter/14-5-fluid-dynamics/
const assert=require('node:assert/strict');
module.exports=function run(map){
 const ids=new Set();
 let checks=0,cases=0;
 function test(id,input,expected){
  const result=map.get(id).calc(input);
  const title=id+' '+JSON.stringify(input);
  assert.ok(Array.isArray(result),title);
  expected.forEach((value,i)=>{
   const actual=String(result[i]?.[1]).match(/^(-?\d+(?:\.(\d+))?)(?:\s|%|$)/);
   assert.ok(actual,title+' row '+i);
   const half=.5*10**-(actual[2]?.length||0);
   const delta=Math.abs(Number(actual[1])-value);
   assert.ok(delta<=half+1e-9*Math.abs(value)+1e-11,title+' row '+i+': '+actual[1]+' vs '+value);
   checks++;
  });
  ids.add(id);cases++;
 }
 const inch=.0254,gal=231*inch**3,bbl=42*gal,psi=.45359237*9.80665/inch**2;
 function convert(id,units,factors,order=factors){
  assert.deepEqual(Array.from(map.get(id).fields[1].opts),units);
  units.forEach((unit,i)=>{
   for(const val of [1,37.25])test(id,{unit,val},order.map(to=>val*factors[i]/to));
  });
 }
 convert('pressure_conv',['МПа / MPa','бар / bar','атм / atm','psi','кПа / kPa','кгс/см² / kgf/cm²'],
  [1e6,1e5,101325,psi,1000,98066.5],[1e6,1e5,101325,98066.5,psi,1000]);
 convert('volume_conv',['м³','литр / L','барр / bbl','галлон США / gal'],[1,.001,bbl,gal]);
 convert('flow_conv',['м³/сут','барр/сут (bbl/d)','м³/ч','л/мин','л/с'],[1/86400,bbl/86400,1/3600,.001/60,.001]);
 for(const [rho,h] of [[1000,10],[1150,1234],[780,3200]]){
  const p=rho*9.80665*h; // constant g approximation, vertical depth
  test('hydrostatic',{rho,h},[p/1e6,p/101325,p/psi,p/1e5]);
  test('mud_weight',{H:h,rho_mud:rho,Ppore:0,Pfrac:0},[p/101325,p/1e6,p/psi,rho]);
 }
 for(const D of ['49.0','104.0','231.0']){
  const area=Math.PI*(Number(D)/2000)**2;
  for(const L of [12,1850]){
   const vol=area*L;
   test('pipe_vol',{D,L},[+D,area*1000,,vol,vol*1000,vol/bbl,vol*.85,vol]);
  }
  for(const v of ['0.5','2.0','3.0']){
   const q=area*Number(v);
   test('pipe_cap',{D,v},[+D,area*1e4,,q*1000,q*3600,q*86400,q*86400/bbl]);
   test('velocity',{D:+D,Q:q*3600},[area*1e4,+v,v/(12*inch)]);
  }
 }
 for(const [rho,D,v,mu,L,f] of [[1000,50,.2,10,120,.064],[830,120,2,4,1250,.025],[910,75,1,2,550,.018]]){
  const re=rho*v*(D/1000)/(mu/1000);
  test('reynolds',{rho,D,vel:v,mu},[re]);
  const dp=f*(L/(D/1000))*rho*v*v/2;
  test('friction_loss',{rho,D,v,L,f},[dp/1e6,dp/101325,dp/1e5]);
 }
 // 60/60 F: NIST SP 250-78 and https://www.eia.gov/tools/glossary/index.php?id=Api+gravity
 for(const sg of [.8,1,1.05]){
  const values=[999.016*sg,.999016*sg,sg,141.5/sg-131.5];
  ['кг/м³ (60°F)','г/см³ (60°F)','отн. плотн. (60°F/60°F)','°API'].forEach((unit,i)=>
   test('density_conv',{unit,val:values[i]},values));
 }
 test('direct',{v:50,t:2},[25,1.5,36,36/bbl]);
 test('pkv',{vc:200,tw:15,ts:45},[60,25,24,200/15,4.8,4.8/bbl]);
 test('watercut',{ql:120,wc:25,rho_oil:850,rho_wat:1000},[90,90/bbl,76.5]);
 test('productivity',{Q:100,Pr:12,Pwf:7},[5,20,20/bbl]);
 test('vsd_freq',{Q1:100,H1:1000,P1:40,f1:50,f2:40},[,80,80/bbl]);
 // https://courses.ems.psu.edu/png520/print/m18_p7.html
 // Hold reservoir volume fixed: mass must vary with stock-tank density, bbl must not.
 for(const rho of [800,950]){
  for(const Bo of [1,1.25]){
   const input={F_km2:1,h_net:10,m_por:.2,Sn:.75,calc_type_res:'oil',rho_nd_res:rho,Bo_res:Bo,KIN:.4};
   const surface=1500000/Bo,tonnes=surface*rho/1000;
   test('reserves_vol',input,[1,1.5,,tonnes/1e6,tonnes/1000,tonnes*.4/1e6,tonnes*.4/1000]);
   const line=map.get('reserves_vol').calc(input)[6][1];
   assert.ok(line.endsWith('≈ '+Math.round(surface*.4/bbl/1000)+' тыс. барр'),line);
   checks++;
  }
 }
 console.log({hydraulicCards:ids.size,cases,checks});
};
