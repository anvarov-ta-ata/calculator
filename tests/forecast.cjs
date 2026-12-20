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
 const mb={Np:100,Boi:1,Bo:1.1,Pi:200,Pav:100,Ct:.001};
 check('material_balance',mb,[100,.1,.1,.1,550,100/5.5]);
 reject('material_balance',{...mb,Ct:''});
 reject('material_balance',{...mb,Pav:250});
 const oil={np:200,gp:30,bo:1.2,boi:1.1,rs:100,rsi:150,bg:.002};
 // 240k reservoir oil + 20k free gas. Eo=0.2.
 check('final_oil_mbe_ooip',oil,[150,260000,.2,1.3,200/13]);
 reject('final_oil_mbe_ooip',{...oil,gp:1});
 reject('final_oil_mbe_ooip',{...oil,rs:''});
 const aq={...oil,n:1.3,wp:50,bw:1.02};
 check('final_oil_mbe_water_influx',aq,[.311,.26,.051,.255]);
 check('final_oil_mbe_water_influx',{...aq,n:2},[.311,.4,-.089,-.445]);
 reject('final_oil_mbe_water_influx',{...aq,n:.1});
 const ar={Q0:100,Di:0,b:0,T:1,Q_min:50};
 check('dca_arps',ar,[100,3050]);
 check('dca_arps',{...ar,Di:100,b:1},[50,3050*Math.LN2,1]);
 check('dca_arps',{...ar,Di:100,b:.5},[400/9,3050*2/3,2*(Math.SQRT2-1)]);
 reject('dca_arps',{...ar,T:-1});
 const a={qi:100,Di:0,b:1,Dlim:0,qec:0,tmax:2};
 check('decline_eur',a,[73,2,100]);
 check('decline_eur',{...a,Di:1,b:0,qec:50},[18.25,Math.LN2,50]);
 check('decline_eur',{...a,Di:1},[36.5*Math.log(3),2,100/3]);
 check('decline_eur',{...a,Di:1,Dlim:.5},[36.5*(Math.LN2+1-Math.exp(-.5)),2,50*Math.exp(-.5)]);
 check('decline_eur',{...a,Di:1,Dlim:.5,tmax:5,qec:25},[36.5*(Math.LN2+.5),1+2*Math.LN2,25]);
 check('decline_eur',{...a,qec:120},[0,0,100]);
 reject('decline_eur',{...a,tmax:0});
 reject('decline_eur',{...a,Di:.1,Dlim:.2});
 const dc={horizon:1},wc={jump:10};
 for(let j=1;j<=5;j++){dc['t'+j]=wc['t'+j]=j-1;dc['q'+j]=160/2**(j-1);wc['w'+j]=25*(j-1)}
 const r=check('prod_decline_models_compare',dc,[1]);
 assert.ok(r.some(a=>a[1]==='5.00 м³/сут'));
 for(const x of [{t6:5},{t3:1},{q3:0},{horizon:-1}])reject('prod_decline_models_compare',{...dc,...x});
 const rr=check('prod_watercut_diagnostic',wc,[,,25,25]);
 assert.ok(!/Infinity|NaN/.test(JSON.stringify(rr)));
 for(const x of [{t6:5},{t3:1},{w5:101}])reject('prod_watercut_diagnostic',{...wc,...x});
 const w={W0:0,W1:50,mon:6,Wcr:75};
 check('watercut_forecast',w,[12,3,50/6,1/6,1]);
 check('watercut_forecast',{...w,Wcr:100},[,6]);
 check('watercut_forecast',{...w,W1:100},[0]);
 reject('watercut_forecast',{...w,mon:0});
 const flow={tvd:1000,rhoo:800,rhow:1000,wc:50,dp:10};
 check('flowing_watercut',flow,[900,8.825985,1.174015]);
 reject('flowing_watercut',{...flow,wc:-1});
 const bh={H:1000,rho:800,rhoW:1000,WC:50,Pwh:1,Ppl:11};
 check('bhp_flowing',bh,[9.825985,900,.8825985,8.825985,1,1.174015]);
 check('bhp_flowing',{...bh,WC:100},[10.80665,1000]);
 reject('bhp_flowing',{...bh,WC:101});
 reject('bhp_flowing',{...bh,WC:''});
 const ce={Rk_ce:Math.exp(6),rw_ce:1,C1_ce:2,C2_ce:4,Q_perf_ce:200};
 check('well_completion_eff',ce,[2,4,6,6,,50,100,50]);
 reject('well_completion_eff',{...ce,rw_ce:500});
 const gas={Pplas_g:10,Pzab_frac:.6,a_coef:.32,b_coef:.32,Pus_g:0};
 check('gas_well_ipr',gas,[10,6,64,,1,1000000]);
 check('gas_well_ipr',{...gas,pwMode:'mpa',Pzab_frac:1,b_coef:0,a_coef:1},[10,1,99,,.99,990000,1]);
 check('gas_well_ipr',{...gas,Pzab_frac:1},[10,10,0,,0,0]);
 reject('gas_well_ipr',{...gas,Pzab_frac:2});
 reject('gas_well_ipr',{...gas,b_coef:-1});
 const nod={P_res:100,PI:2,P_wh:10,H:101325*40/9806.65,rho:1000,f:0,d_nkt:100};
 check('nodal_analysis',nod,[40,100]);
 check('nodal_analysis',{...nod,P_res:40},[40,0]);
 reject('nodal_analysis',{...nod,f:''});
 const drain={k:100,h:10,dP:10,Q:2*Math.PI*9.869233e-13*1013250*86400/.001/Math.log(1000),mu:1,Rw:.1};
 check('well_drainage',drain,[100]);
 reject('well_drainage',{...drain,Q:.00001});
 const rock={phi:20,Sw:25,h:10,k_perm:100,A_area:1,rho_oil:800,Bo:1.25};
 check('porosity_perm',rock,[75,15,1000,100,12,9.6]);
 check('porosity_perm',{...rock,Sw:100},[0,0,1000,100,0,0]);
 reject('porosity_perm',{...rock,Bo:-1});
 console.log({language,forecastCards:ids.size,runs,checks});
};
