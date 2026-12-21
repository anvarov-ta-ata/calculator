const vm=require('vm'),fs=require('fs'),scripts=[...fs.readFileSync('index.html','utf8').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
let c={navigator:{userAgent:'test'},appLang:'ru',lang:'ru',localStorage:{getItem(){return null}},document:{readyState:'complete',getElementById(){return null},querySelector(){return null},querySelectorAll(){return []},addEventListener(){}},addEventListener(){},setTimeout(){},setInterval(){},console:{log(){},warn(){},error(){}}};c.window=c;vm.createContext(c);
// Run from root with node tests/audit-inputs.cjs. Exercise the inline definitions, not UI-only help patches.
const assert=require('node:assert/strict');
vm.runInContext(fs.readFileSync("field/core.js","utf8"),c);
for(let i=9;i<=83;i++)if(i<12||i>=36&&i!==78&&scripts[i].includes('calcs'))vm.runInContext(scripts[i],c,{timeout:3000,filename:'index-script-'+i});
const cards=c.calcs.filter(Boolean),map=new Map(cards.map(x=>[x.id,x]));
assert.equal(map.size,cards.length);assert.ok(cards.length>=416);
for(const lang of ['ru','en']){
 c.appLang=c.lang=lang;
 let checks=0;
 function test(id,input,invalid){
  function run(v){checks++;return map.get(id).calc(v)}
  const rows=run(input);
  const hasNumbers=r=>r?.some(a=>Number.isFinite(parseFloat(a[1])));
  assert.ok(hasNumbers(rows),id+': valid input');
  for(const [key,values] of Object.entries(invalid))for(const value of values){
   const result=run({...input,[key]:value});
   assert.ok(!hasNumbers(result)&&!/NaN|Infinity/.test(JSON.stringify(result)),id+': '+key+'='+value);
  }
  return rows;
 }
 const pos=[0,-1,NaN,Infinity,''];
 test('pkv',{vc:0,tw:5,ts:0},{tw:pos,vc:[-1],ts:[-1]});
 const econ=test('economics',{Q_oil:10,P_oil:100,OPEX_day:0,CAPEX:1,tax_pct:100,decline:5},{CAPEX:[-1],tax_pct:[-1,101],OPEX_day:[-1]});
 assert.match(JSON.stringify(econ),/Нет окупаемости|No payback/);
 const krs=test('krs_payback',{cost_krs:1000,dQ_oil:10,P_oil:20000,op_cost:0,decline:5},{op_cost:[-1]});
 assert.equal(parseFloat(krs[1][1]),20000);
 test('kin_recovery',{N_init:100,N_acc:0,N_rem:0},{N_acc:[-1,101],N_rem:[-1,101]});
 const mud=test('mud_weight',{H:1000,rho_mud:1000,Pfrac:9.80665/.101325},{H:pos,rho_mud:pos,Pfrac:[-1],Ppore:[-1]});
 assert.match(JSON.stringify(mud),/запаса нет|no margin/);
 test('mud_funnel',{FV:40,rho_mud:1200,T300:20,T600:35},{T300:[0],T600:[0]});
 test('reserves_vol',{calc_type_res:'gas',F_km2:1,h_net:10,m_por:.2,Sn:.7,KIN:.5,Pplas_res:12,T_plas_res:40,z_res:.9},{z_res:pos});
 test('mud_weight_blend',{ro1:1000,v1:3,ro2:1200,v2:2,ro3:0,v3:0},{ro1:pos,v2:[-1],ro3:[-1],v3:[1]});
 test('esp_pump_eff',{q:100,h:1000,ro:1000,nv:20},{q:pos,h:pos,ro:pos,nv:pos});
 test('rate_by_nkt_rise',{dnkt_in:62,dt:10,dh:0},{dh:['',-1,NaN,Infinity],dt:pos});
 assert.equal(map.get('esp_dogleg').calc({i:0,la:25})[0][1],'∞');
 test('casing_pressure_depth',{tvd:1000,ri:1000,ro:1000,psi:0,pso:0,br:50,cr:35},{psi:[-1],pso:[-1]});
 console.log(lang,checks+1,'boundary cases passed');
}
