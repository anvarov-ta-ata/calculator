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
  assert.ok(!r?.some(x=>Number.isFinite(parseFloat(x[1]))),id+JSON.stringify(r));
 }
 const pi=Math.PI,g=9.80665;
 const run={dH:60,dt_drill:2,dt_trip:1,WOB:1,D_bit:200,RPM:60,torque:1};
 // One tonne-force and 120 revolutions per metre.
 check('rop_calc',run,[30,360,720,20,(9806.65+240000*pi)/(10000*pi)]);
 reject('rop_calc',{...run,dt_trip:-1});
 const mud={FV:45,rho_mud:1250,T600:40,T300:20};
 check('mud_funnel',mud,[45,1250,20,0,1,10200/511]);
 for(const x of [{FV:-1},{T300:''},{T600:10},{Gel10s:1}])reject('mud_funnel',{...mud,...x});
 // Ten cubic metres of base plus two cubic metres of weighting material.
 const wt={rho_i:1200,rho_f:1700,rho_wt:4200,V_mud:10};
 check('mud_density_weight',wt,[8400,12,840,1700]);
 check('mud_density_weight',{...wt,rho_f:1200},[0,10,0,1200]);
 reject('mud_density_weight',{...wt,rho_f:4200});
 const pres={H:2000,P_meas:200,rho_fl:1000,grad_n:10};
 check('avpd_calc',pres,[200,200,19.6133/.101325,1,10,10132.5/g]);
 reject('avpd_calc',{...pres,grad_n:0});
 const win={ppg:g,fgg:2*g,lowm:100,upm:200};
 check('adv_mud_window',win,[1100,1800,700]);
 for(const lowm of [900,'',-1])reject('adv_mud_window',{...win,lowm});
 // Three nozzles, diameter 16/32 in = 12.7 mm. Set jet speed to 80 m/s.
 const A=3*pi*6.35**2,q=A*.08,kw=5*q,hp=kw/.745699872;
 const bit={Q:q,D_noz1:16,D_noz2:16,D_noz3:16};
 check('bit_hydraulics',bit,[A,80]);
 reject('bit_hydraulics',{...bit,D_noz3:-1});
 const jet={q,rho:1000,cd:.8};
 check('drill_pdc_flow',{...jet,area:A},[80,5,kw]);
 reject('drill_pdc_flow',{...jet,area:0});
 check('adv_bit_hsi',{...jet,d1:12.7,d2:12.7,d3:12.7,bit:254},[A,80,5,kw,hp,hp/(25*pi)]);
 check('drill_nozzle_optimize',{...jet,dp:5,nn:3},[A,12.7,80,kw,80*q]);
 for(const x of [{nn:2.5},{cd:1.2}])reject('drill_nozzle_optimize',{...jet,dp:5,nn:3,...x});
 const pump={D_liner:100,S_stroke:200,ev:.8,n_stroke:60};
 check('drill_pump_rate',pump,[.4*pi,1.2*pi,1.2*pi,72*pi,.072*pi]);
 reject('drill_pump_rate',{...pump,ev:80});
 const circ={vd:12,va:24,out:8,spm:50};
 let rows=check('drill_circulation_strokes',circ,[1500,3000,4500]);
 [30,60,90].forEach((t,i)=>{assert.equal(parseFloat(rows[i][1].split('=')[1]),t);checks++});
 reject('drill_circulation_strokes',{...circ,spm:0});
 const ann={D_hole:200,D_pipe:100,Q_pump:7.5*pi,V_req:.5};
 check('drill_annular_velocity',ann,[75*pi,1,60,3.75*pi]);
 reject('drill_annular_velocity',{...ann,D_pipe:200});
 // Re=1, settling speed 0.01 m/s, drag correction 1.15.
 const sphere={d:1,rhos:1000+2070/g,rhof:1000,mu:10,vann:.1};
 check('adv_cuttings_drag',sphere,[.01,1,.09]);
 reject('adv_cuttings_drag',{...sphere,rhos:900});
 const wob={WOB:80,q_dc:2,rho_mud:1600,rho_dc:8000,f_safety:0};
 for(const f of [0,20]){
  const expected=[];expected[3]=.8;expected[10]=50+f/2;expected[11]=100;expected[12]=80000/g;
  check('drill_bit_wob',{...wob,f_safety:f},expected);
 }
 for(const x of [{rho_mud:8000},{q_dc:0},{f_safety:-1}])reject('drill_bit_wob',{...wob,...x});
 check('drill_pipe_strength',{sigma_t:640,F_pipe:25},[1600]);
 reject('drill_pipe_strength',{sigma_t:640,F_pipe:-1});
 const trip={depth:101,l_stand:20,t_stand:5};
 check('trip_speed',trip,[6,.5,101/30,202]);
 for(const x of [{l_stand:0},{t_stand:0},{depth:-1}])reject('trip_speed',{...trip,...x});
 const refill={n_pipe:10,l_pipe:10,v_steel:4};
 check('refill_spo',refill,[10,100,400,.4]);
 for(const x of [{n_pipe:1.5},{v_steel:0}])reject('refill_spo',{...refill,...x});
 const spo={n_stands:5,l_stand:20,v_disp:.004,v_pipe_in:.008,v_col:.04,rho_mud:1200,end_mode:'open'};
 check('drill_spo_pressure',spo,[.4,10,.1176798]);
 check('drill_spo_pressure',{...spo,end_mode:'closed'},[1.2,30,.3530394]);
 for(const x of [{n_stands:1.1},{end_mode:'closed',v_pipe_in:0},{v_col:.01}])reject('drill_spo_pressure',{...spo,...x});
 const drag={L:1000,inc:0,dls:0,kgm:25,bf:.8,mu:.2,tavg:100,od:100};
 check('drill_torque_drag_screen',drag,[20*g,0,0,0,20*g,20*g,0]);
 check('drill_torque_drag_screen',{...drag,inc:90},[0,20*g,0,4*g,4*g,-4*g,200*g]);
 console.log({language,drillingCards:ids.size,runs,checks});
};
