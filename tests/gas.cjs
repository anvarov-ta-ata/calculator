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
 const R=8.314462618,p=1.01325,M=18,rho=1013250*.018/(R*300);
 check('gas_density',{P:p,T:26.85,M,Z:1},[rho,M/28.965,M/rho]);
 check('gas_liquid_loading',{P:p,T:26.85,SG:M/28.96546,Z:1},[rho]);
 check('turner_critical',{pres:10,temp:26.85,M,Z:1},[rho]);
 reject('gas_density',{P:p,T:'',M,Z:1});
 reject('turner_critical',{pres:10,temp:-273.15,M,Z:1});
 check('gas_orifice_rate',{d0:25,dpipe:100},[.25]);
 reject('gas_orifice_rate',{d0:100,dpipe:100});
 check('ejector_gas',{Pw:10,Ps:2,Po:6},[3]);
 reject('ejector_gas',{Pw:5,Ps:2,Po:6});
 const v={v1:0,p1:2,t1:26.85,z1:.8,p2:1,t2:26.85,z2:1};
 check('adv_gas_standard_conditions',v,[0,2.5]);
 check('adv_gas_standard_conditions',{...v,v1:100},[250,2.5]);
 check('adv_gas_standard_conditions',{...v,v1:250,p1:1,p2:2,z1:1,z2:.8},[100,.4]);
 reject('adv_gas_standard_conditions',{...v,p2:0});
 const h=4.903325/.101325;
 check('gaslift_calc',{Hzab:1000,rho_mix:500,Q_liq:100,GLR:150},[h,15000]);
 const lift={P_res:105+h,P_wh:5,H:1000,rho_fl:870,PI:1,Q_gas:15,GLR:150,rho_mix:500};
 check('gaslift_debit',lift,[5+h,100,15,150]);
 reject('gaslift_debit',{...lift,rho_mix:900});
 const u={pc:7,pt:1,gg:1,gl:6,dp:1,maxd:500,target:400};
 check('gaslift_unloading_static',u,[1000,500,3.5,4,4]);
 check('gaslift_unloading_static',{...u,maxd:1200},[1000,1000,1,4,4]);
 reject('gaslift_unloading_static',{...u,target:600});
 const b={p1:10,z1:1,g1:0,p2:6,z2:.75,g2:20,p3:6,z3:1,g3:40,pab:2,zab:1};
 check('gas_pz_material_balance',b,[3,1,10,100,40,60,80,40]);
 reject('gas_pz_material_balance',{...b,z3:''});
 reject('gas_pz_material_balance',{...b,g1:-1});
 const a={pr:10,q1:12,pw1:8,q2:16,pw2:6,pwt:10};
 const rows=check('gas_aof_rawlins_schellhardt',a,[.5,,1,20,0]);
 assert.equal(parseFloat(rows[1][1]),2);checks++;
 reject('gas_aof_rawlins_schellhardt',{...a,q3:20});
 reject('gas_aof_rawlins_schellhardt',{...a,pwt:11});
 // Critical and subcritical mass rates from isentropic enthalpy drop.
 const c={p1:1,temp:26.85,d:10,cd:1,sg:1,k:1.4,z:1,p2:.25};
 check('gas_choke_compressible',c,[,.25,.528281788,.1832620988584,13.149627181]);
 check('gas_choke_compressible',{...c,p2:.8},[,.8,.528281788,.150055783429,10.76697048]);
 reject('gas_choke_compressible',{...c,p2:1});
 const pi=Math.PI;
 check('gas_linepack_inventory',{len:10,d:200,pa:2.0265,ta:20,za:1,pb:1.01325,tb:20,zb:1},[100*pi,.002*pi,.001*pi,-.001*pi,pi]);
 const cool={mg:2,cpg:2,tin:120,tout:60,twi:20,two:40,cpw:4};
 check('field_gas_cooler',cool,[240,3,10.8]);
 reject('field_gas_cooler',{...cool,two:130});
 const pp={p1:1,p2:2,p3:3,mu1:.02,mu2:.02,mu3:.02,z1:1,z2:1,z3:1};
 check('adv_gas_pseudopressure',pp,[,400,.02]);
 reject('adv_gas_pseudopressure',{...pp,p3:2});
 reject('adv_gas_pseudopressure',{...pp,z3:''});
 const t={dt1:5,mu1:.02,ct1:.1,dt2:10,mu2:.01,ct2:.1};
 check('adv_gas_pseudotime',t,[15,25,5/3,2]);
 reject('adv_gas_pseudotime',{...t,dt3:1});
 reject('adv_gas_pseudotime',{...t,dt1:-1});
 const n={q1:1,q2:2,q3:3,m1:3,m2:8,m3:15};
 check('adv_gas_nondarcy',n,[2,1,1,60]);
 reject('adv_gas_nondarcy',{...n,q2:1});
 const i={mr:20,mw:5,A:2,B:1};
 check('adv_gas_inflow_pseudopressure',i,[15,3,60]);
 for(const B of [0,1e-12])check('adv_gas_inflow_pseudopressure',{...i,B},[15,7.5,0]);
 const pipe={p1:2,p2:1,len:10000,id:100,f:.02,temp:26.85,z:1,mw:18,pstd:100,tstd:26.85,zstd:1};
 const r=1e6*.018/(R*300),G=Math.sqrt(3e6*r/2000),md=G*pi/400;
 check('final_gas_pipeline_isothermal',pipe,[md/(r/10)*86.4,md,G/(2*r),G/r,G]);
 reject('final_gas_pipeline_isothermal',{...pipe,p2:2});
 const tvd=Math.log(1.2)*R*300/(.018*9.80665),s={pwh:2,tvd,temp:26.85,z:1,mw:18};
 check('final_gas_static_bhp',s,[2.4,.4,40/tvd,Math.log(1.2)]);
 reject('final_gas_static_bhp',{...s,temp:-273.15});
 console.log({language,gasCards:ids.size,runs,checks});
};
