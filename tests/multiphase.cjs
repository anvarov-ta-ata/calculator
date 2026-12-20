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
 let id='choke_dp',v={mode:'q_from_dp',D_ch:10,P1:20,P2:0,rho:1013.25,Cd:.75};
 // DeltaP=2,026,500 Pa. Ideal velocity sqrt(4000) m/s.
 const u=.75*Math.sqrt(4000),q=u*25*Math.PI*.0864;
 check(id,v,[20,u,q,q/.158987294928]);
 check(id,{...v,mode:'dp_from_q',Q_m3d:q,P1:'',P2:''},[u,20]);
 check(id,{...v,mode:'d_from_q',Q_m3d:q,D_ch:''},[10,10]);
 for(const x of [{D_ch:-1},{P2:''},{P1:0},{rho:-1},{Cd:2},{mode:'other'},{mode:'dp_from_q',Q_m3d:-1}])reject(id,{...v,...x});
 for(const diameter of [2,6.6,10,60]){
  const Q=q*(diameter/10)**2;
  const a=check(id,{...v,mode:'d_from_q',Q_m3d:Q},[diameter]);
  const b=check('choke_sizing',{Q_l:Q,P_up:20,P_dn:0,rho:v.rho,Cd:v.Cd},[diameter,u,20,,,Math.PI*diameter**2/4]);
  assert.equal(a[1][1],b[4][1]);
  if(diameter===2)assert.equal(b[3][1],'—');
  if(diameter===60)assert.equal(b[4][1],'—');
  if(diameter===6.6)assert.equal(parseFloat(b[4][1]),7);
 }
 reject('choke_sizing',{Q_l:100,P_up:20,P_dn:'',rho:900,Cd:.7});
 id='choke_gilbert';v={P_up:500/14.6959487755,P_dn:9,P_atm:1,d_ch:12.7,GLR:500,critical:'yes'};
 check(id,v,[10/(1+v.P_up),186.822105]);
 reject(id,{...v,critical:'no'});reject(id,{...v,P_dn:25});reject(id,{...v,GLR:0});
 id='glr_column';v={ql:150,gor:80,wc:40};
 check(id,v,[90,60,7200]);check(id,{...v,wc:100},[0,150,0]);reject(id,{...v,gor:''});reject(id,{...v,wc:101});
 id='multiphase_dp';v={qo:300,qw:100,qg:.8,dia:100};
 const unit=400/(216*Math.PI);
 check(id,v,[unit,2*unit,3*unit]);check(id,{...v,qg:0},[unit,0,unit]);
 reject(id,{...v,qg:-1});reject(id,{...v,qo:''});
 id='beggs_brill_iterative';v={ml:.3,mg:.015,rhoL:998,rhoG:4.5,muL:1,muG:.018,sigma:72,d:38.1,len:20,ang:0,pin:.4,confirmed:'yes'};
 // Independent horizontal intermittent branch: Brent friction root and DOP853 integration in Pa.
 check(id,v,[305.18821652191,.21030816506,.39385904548688,.00614095451312,0]);
 reject(id,{...v,confirmed:'no'});reject(id,{...v,ang:91});reject(id,{...v,mg:0});
 id='altshul_lambda';v={Q:9*Math.PI,D:100,nu:100,eps:'custom',eps_custom:0,L:1000,rho:1000};
 // Poiseuille loss = 32 mu L v / D² = 320000 Pa.
 check(id,v,[1,,,0,,.064,,,.32,320000/101325,.32]);
 check(id,{...v,nu:1,eps:'0.05'},[1,,,.0005,,.11*.00118**.25]);
 reject(id,{...v,nu:35});reject(id,{...v,eps_custom:''});reject(id,{...v,Q:-1});
 id='field_deposit_hydraulics';v={id:100,layer:10,q:216*Math.PI,len:1000,rho:1000,mu:100,eps:0};
 check(id,v,[80,,.32,.32*1.25**4,1.25**4]);check(id,{...v,layer:0},[100,,.32,.32,1]);
 reject(id,{...v,layer:50});reject(id,{...v,mu:40});
 id='erosional_velocity_screen';v={ql:216*Math.PI,qg:0,p:.101325,temp:20,z:1,sg:1,rhoL:900,d:100,c:100};
 for(const gas of [0,1]){
  const rho=(900+gas*101325*.02896546/(8.314462618*293.15))/(1+gas);
  const ve=30.48/Math.sqrt(rho*.3048**3/.45359237);
  check(id,{...v,qg:gas*v.ql/1000},[rho,1+gas,ve,(1+gas)/ve,100*Math.sqrt((1+gas)/ve)]);
 }
 reject(id,{...v,ql:0});reject(id,{...v,c:0});
 id='pipe_liquid_slug';v={id:200,slugL:100,holdup:50,dist:600,vel:2,free:2,sf:1.5};
 check(id,v,[Math.PI/2,5,.75*Math.PI,37.5*Math.PI,2-.75*Math.PI]);
 reject(id,{...v,sf:.8});reject(id,{...v,holdup:105});
 console.log({language,multiphaseCards:ids.size,runs,checks});
};
