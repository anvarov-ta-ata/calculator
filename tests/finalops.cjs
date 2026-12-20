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
 let id='kpd_kwd',v={Pbhp:70,P1:100-10*Math.log10(91),P2:90,tp:90,Q:100,mu:5,h:10,B:1.2,radial:'yes'};
 const bad=(...xs)=>xs.forEach(x=>reject(id,{...v,...x}));
 const blank=(r,i)=>assert.ok(!Number.isFinite(parseFloat(r[i]?.[1])));
 const kh=Math.log(10)*100/86400*1.2*.005/(4*Math.PI*10*101325*9.869233e-16);
 check(id,v,[10,100,30,90-v.P1,kh,kh/10]);
 for(const x of [{B:''},{radial:'no'},{h:''}])blank(check(id,{...v,...x},[10,100,30,90-v.P1]),4);
 bad({P2:75},{P2:v.P1},{Pbhp:85},{tp:0});
 id='mto_materials';v={Q_liq:100,wc:50,norm_dem:50,norm_inh:25,norm_scl:15,rho_oil:800};
 check(id,v,[50,50,,2,60,2.5,1.5,6,180]);
 check(id,{...v,wc:100},[0,100,,0,0,2.5,1.5,4,120]);
 check(id,{...v,wc:0},[100,0,,4,120,2.5,1.5,8,240]);
 bad({wc:''},{wc:101},{norm_dem:-1},{rho_oil:0});
 id='north_bonus';v={base:50000000,north:5000000,confirmed:'yes'};
 check(id,v,[9402000,650000,10052000]);
 for(const [base,tax] of [[2400000,312000],[5000000,702000],[20000000,3402000],[51000000,9622000]])check(id,{...v,base,north:6000000},[tax,800000,tax+800000]);
 bad({confirmed:'no'},{north:-1});
 id='mun_calc';v={N_ooip:1000,Np_fact:0};
 check(id,v,[0]);check(id,{...v,Np_fact:1000},[100]);bad({Np_fact:''},{Np_fact:1001},{N_ooip:0});
 id='horizontal_length_npv';v={Lh:1000,q:100,price:1000,rho:1000,opex:1.5,capB:20,capM:10,disc:10,yrs:2,dec:50};
 check(id,v,[-30+35/1.1+16.75/1.21,30,100,,1,54.75,10]);
 check(id,{...v,disc:0,capB:0,capM:0},[51.75,0]);
 bad({rho:''},{capB:-1},{capM:-1},{yrs:1.5});
 const p=Math.PI;
 id='pipe_pigging';v={L:3600,id:100,vel:1,liq:25,qact:0};
 check(id,v,[9*p,1,216*p,2.25*p,0]);bad({qact:-1},{vel:0},{liq:101});
 id='final_ct_geometry';v={len:1000,id:40,od:50,wid:100,q:.024*p};
 check(id,v,[.4*p,.225*p,1.875*p,1,.4/1.875,50]);
 check(id,{...v,q:0},[.4*p,.225*p,1.875*p,0]);bad({id:50},{wid:49},{q:-1});
 id='final_ct_friction';v={len:1000,id:100,q:.15*p,rho:1000,mu:100,eps:0};
 check(id,v,[1,1000,.064,.32,.8*p]);
 const f=.25/Math.log10(.0005/3.7+5.74/1e5**.9)**2;
 check(id,{...v,mu:1,eps:.05},[1,100000,f,5*f,12.5*p*f]);
 blank(check(id,{...v,mu:35},[1,1e5/35]),2);bad({eps:100},{mu:0});
 id='final_ct_buoyed_load';v={len:1000,id:40,od:50,rhos:7850,rhoin:1000,rhoout:1000};
 const steel=.000225*p*7850;
 for(const rhoin of [1000,800]){
  const mass=steel+.0004*p*rhoin-.625*p;
  check(id,{...v,rhoin},[steel,.0004*p*rhoin,.625*p,mass,mass*9.80665]);
 }
 bad({od:40},{rhoin:-1});
 id='final_nitrogen_cushion';v={vbh:1,pbh:1,tbh:26.85,zbh:1,pstd:100,tstd:26.85,zstd:1,purity:80};
 check(id,v,[10,12.5,1e6*.0280134/(8.314462618*300),10]);
 check(id,{...v,zbh:.8,purity:100},[12.5,12.5]);
 bad({pstd:0},{tbh:-273.15},{purity:101},{purity:0},{zbh:0});
 assert.equal(ids.size,10);
 console.log({language,finalOpsCards:ids.size,runs,checks});
};
