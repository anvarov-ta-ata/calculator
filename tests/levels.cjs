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
 const pi=Math.PI,h=101325/9806.65;
 const st={Hzab:100*h,Hst:0,rho_fl:1000,Pufl:2};
 check('nst_level',st,[100*h,102,10.33515,102*14.6959487755,.980665]);
 reject('nst_level',{...st,Hst:''});
 reject('nst_level',{...st,Hst:1200});
 const dyn={...st,Hd:40*h};
 check('nd_level',dyn,[60*h,100,60,40,40*h]);
 check('nd_level',{...dyn,Hst:60*h},[60*h,40,60,-20,-20*h]);
 reject('nd_level',{...dyn,Hd:-1});
 const sensor={pin:62,pzat:2,rho:1000,ldepth:100*h};
 check('lvl_by_sensor',sensor,[60*h,40*h]);
 for(const x of [{rho:0},{pzat:''},{ldepth:100}])reject('lvl_by_sensor',{...sensor,...x});
 const duty={Qinflow:30,Qesp:120,H_pump:1000,D_col:200,D_nkt_out:100};
 check('pkv_esp',duty,[25,360,1080,7.5*pi]);
 check('pkv_esp',{...duty,Qinflow:120},[100,1440,0]);
 check('pkv_esp',{...duty,Qinflow:0},[0,0,1440]);
 reject('pkv_esp',{...duty,Qinflow:121});
 reject('pkv_esp',{...duty,D_col:100});
 const tub={nkt_type:'custom',d_custom:100,dH_stat:400,Q_esp:24*pi};
 check('esp_supply_time',tub,[100,pi,60,1]);
 check('esp_supply_time',{...tub,nkt_type:'73x7'},[59,pi*.3481,60*.3481,.3481]);
 reject('esp_supply_time',{...tub,nkt_type:'unknown'});
 check('inflow_running',{...tub,T_fill:120},[100,pi,12*pi,12*pi]);
 reject('inflow_running',{...tub,T_fill:0});
 const fast={H_st:1000,Q_esp:72,F_esp:40,nkt_d:'73'};
 check('esp_supply_time_calc',fast,[3,57.6,75]);
 check('esp_supply_time_calc',{...fast,F_esp:50},[3,72,60]);
 reject('esp_supply_time_calc',{...fast,F_esp:0});
 const a=.0075*pi,rate=a*120;
 const stop={H_before:100,H_after:90,T_stop:120,ann_vol:a};
 const ann={dek:200,dnkt:100,dt:2,tper:2,qpump:10,h0:100};
 for(const sign of [-1,0,1]){
  const dh=10*sign,r=rate*sign;
  check('inflow_stopped',{...stop,H_after:100-dh},[dh,a,120,r]);
  check('inflow_by_level',{...ann,h1:100,h2:100-dh},[a,dh,r]);
  for(const id of ['inflow_drawdown','inflow_by_pumpdown'])check(id,{...ann,dh},[a,r,10-r]);
  check('level_draw_by_rate',{...ann,qnet:r},[a,dh,100+dh]);
  check('level_drawdown_period',{...ann,qnet:r},[dh,dh/2]);
 }
 reject('inflow_stopped',{...stop,ann_vol:''});
 reject('inflow_stopped',{...stop,T_stop:0});
 reject('inflow_by_level',{...ann,h1:100,h2:''});
 reject('level_draw_by_rate',{...ann,qnet:''});
 reject('level_drawdown_period',{...ann,qnet:20,dnkt:-1});
 for(const id of ['inflow_drawdown','inflow_by_pumpdown']){
  reject(id,{...ann,dh:''});reject(id,{...ann,dh:2,dt:0});
 }
 const oil={wc:50,oil_t:8,liq_m3:20,ton1:30,toff1:30,ton2:60,toff2:20};
 check('pkv_oil_delta',oil,[50,800,,,50,20,8,,,75,30,12,,,4,120,1460]);
 reject('pkv_oil_delta',{...oil,wc:100});
 reject('pkv_oil_delta',{...oil,oil_t:''});
 reject('pkv_oil_delta',{...oil,liq_m3:-1});
 for(const v of [{...oil,wc:100,oil_t:0},{...oil,liq_m3:''}]){
  const rows=calc('pkv_oil_delta',v);assert.ok(rows.length>8&&!/NaN|Infinity/.test(JSON.stringify(rows)));
 }
 const freq={fwork:40,ncur:8,ndop:27,flim:59.99};
 check('max_op_freq',freq,[60,59.99,59.99]);
 check('max_op_freq',{...freq,flim:70},[60,70,60]);
 reject('max_op_freq',{...freq,flim:''});
 console.log({language,levelCards:ids.size,runs,checks});
};
