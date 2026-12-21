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
 const pi=Math.PI;
 check('esp_autoselect',{Hp:1000,Hd:0},[1000]);
 reject('esp_autoselect',{Hp:1000,Hd:''});
 reject('esp_autoselect',{Hp:1000,Hd:1001});
 // Smooth tube: verify laminar losses independently via Poiseuille.
 const s={Qreq:86.4*pi/4,Hd:0,H_pump:1000,P_ufl:0,rho_fl:800,D_nkt:100};
 const dp=32*.005*1000*.1/.01,h=dp/(800*9.80665);
 check('esp_select',s,[.1,h,0,h,dp/101325,dp*s.Qreq/86400000,h*1.15]);
 reject('esp_select',{...s,Qreq:s.Qreq*2});
 reject('esp_select',{...s,Hd:1100});
 reject('esp_select',{...s,P_ufl:''});
 const stage={q:100,qmin:90,qmax:100,tdh:1000,hstage:10,pstage:.2,margin:10,em:80,es:80,motor:25};
 check('esp_auto_sizing',stage,[100,110,22,34.375,3]);
 check('esp_auto_sizing',{...stage,tdh:1001,motor:20},[101,111,22.2,34.6875,-2.2]);
 reject('esp_auto_sizing',{...stage,q:101});
 reject('esp_auto_sizing',{...stage,em:101});
 const d={i0:20,i1:25,q0:50,q1:40,p0:2,p1:1,confirmed:'yes'};
 check('esp_diag',d,[25,-20,-50]);
 check('esp_diag',{...d,i1:0,q1:0},[-100,-100,-50]);
 reject('esp_diag',{...d,confirmed:'no'});
 reject('esp_diag',{...d,i0:0});
 const a={target:50,actual:49,dt:5,da:7,confirmed:'yes'};
 check('esp_protection_setpoints',a,[-1,-2,2]);
 check('esp_protection_setpoints',{...a,actual:50,da:5},[0,0,0]);
 for(const x of [{confirmed:'no'},{dt:-1},{target:0},{actual:''}])reject('esp_protection_setpoints',{...a,...x});
 const m={exposure:10000,failures:5,horizon:2000};
 check('esp_mtbf',m,[.5,2000,100/Math.E]);
 reject('esp_mtbf',{...m,failures:1.5});
 assert.ok(isNaN(parseFloat(calc('esp_mtbf',{...m,failures:0})[1][1])));
 // Construct median ranks from known Weibull beta=2, eta=100.
 const t=[.7,1.7,2.7].map(x=>100*Math.sqrt(-Math.log(1-x/3.4)));
 const w={run1:t[2],run2:t[0],run3:t[1],t_now:100};
 check('esp_weibull_mtbf',w,[(t[0]+t[1]+t[2])/3,2,100,63.21206,49.84239,78.98639,92.646]);
 check('esp_weibull_mtbf',{...w,t_now:0},[,2,100,0,8.60688,30.23237,55.51419]);
 reject('esp_weibull_mtbf',{...w,run2:-1});
 reject('esp_weibull_mtbf',{run1:1,run2:1,t_now:50});
 const e={eff_pump:50,eff_ped:80,eff_cable:100,eff_trans:100,eff_vfd:80,has_vfd:'1',P_hydr:32};
 check('esp_system_eff',e,[50,80,100,100,80,32,64,64,100,68]);
 check('esp_system_eff',{...e,has_vfd:'0',eff_vfd:''},[50,80,100,100,40,80,64,80,48]);
 for(const bad of [{eff_pump:0},{eff_cable:120},{P_hydr:-1},{eff_vfd:''}])reject('esp_system_eff',{...e,...bad});
 const ramp={f0:10,fw:50,rate:2};
 check('esp_vfd_ramp',ramp,[40,20]);
 check('esp_vfd_ramp',{...ramp,rate:'',tr:20},[40,2]);
 for(const x of [{f0:-1},{rate:0},{tr:5},{fw:10}])reject('esp_vfd_ramp',{...ramp,...x});
 check('esp_dogleg',{i:10,la:60,idop:8},[180/pi,60,180000/pi*(1-Math.sqrt(3)/2),2]);
 check('esp_dogleg',{i:0,la:25},[,0,0]);
 reject('esp_dogleg',{i:1,la:-1});
 const shaft={d_shaft:40,rpm:3000,N_actual:10*pi,tau_allow:50},stress=25/pi;
 check('esp_shaft_strength',shaft,[100,stress,20*pi*pi,2*pi]);
 reject('esp_shaft_strength',{...shaft,rpm:0});
 const nd={esp_type_q:1440*.0075*pi,dek_id:200,nkt_size:100,nd_fact_5:7,nd_fact_10:8};
 check('esp_nd_drop_rate',nd,[5,10,20,60,1,2,-2]);
 reject('esp_nd_drop_rate',{...nd,dek_id:100});
 const vs={Qnom:100,Hnom:1000,Pnom:20};
 const rows=calc('vsd_table',vs);
 for(const [j,exp] of [[0,[70,490,6.9]],[4,[100,1000,20]],[8,[120,1440,34.6]],[10,[140,1960,54.9]]]){
  const match=rows[j][1].match(/^([\d.]+).*H:([\d.]+).*P:([\d.]+)/);
  assert.deepEqual(match.slice(1).map(Number),exp);checks+=3;
 }
 reject('vsd_table',{...vs,Qnom:-1});
 console.log({language,espCards:ids.size,runs,checks});
};
