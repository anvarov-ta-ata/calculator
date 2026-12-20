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
   const m=String(r?.[i]?.[1]).match(/^([+-]?\d+(?:\.(\d+))?)(?:\s|°|%|$)/);
   assert.ok(m&&Math.abs(Number(m[1])-value)<=.500001*10**-(m[2]?.length||0),id+' '+JSON.stringify(v)+' row '+i+': '+r?.[i]?.[1]+' vs '+value);
   checks++;
  });
  return r;
 }
 function reject(id,v){
  const r=calc(id,v);
  assert.ok(!r?.length||!Number.isFinite(parseFloat(r[0][1])),id+JSON.stringify(r));
 }
 const pi=Math.PI,g=9.80665;
 // Radius 100 and 70 mm; 900 m annular interval, 1000 m casing.
 const raw=4.59*pi,v=raw*1.2,cap=3.6*pi;
 const c1={H_top:100,H_bot:1000,D_skv:200,D_col_out:140,D_col_in:120,k_loss:1.2,rho_cem:1850};
 const c2={H_cem:100,H_shoe:1000,D_sk:200,D_out:140,D_in:120,K_cav:1.2,rho_cem:1850};
 check('cement_calc',c1,[900,raw,v,v*1.85,cap]);
 check('cementing',c2,[v,v*1.85,cap,900]);
 for(const x of [{H_top:''},{H_top:1001},{D_skv:140},{D_col_in:145},{k_loss:0}])reject('cement_calc',{...c1,...x});
 for(const x of [{H_cem:''},{H_cem:-1},{D_out:200}])reject('cementing',{...c2,...x});
 const squeeze={H_top:0,H_bot:100,D_col:100,k_abs:2,rho_cem:1800,P_inj:0};
 check('rir_squeezing',squeeze,[100,pi/4,pi/2,.9*pi,0,0]);
 reject('rir_squeezing',{...squeeze,H_bot:-1});
 // Area 900π mm². The same metal section is used in three different cards.
 const mass=.9*pi*7.85,load=450*pi;
 check('pipe_stress',{D_out:100,D_in:80,sigma_t:500,H:1000,rho_fl:1000},[10,87.5,load,mass,g/.101325]);
 reject('pipe_stress',{D_out:100,D_in:100,sigma_t:500});
 const casing={D_out:100,wall:10,H:1000,rho_st:7850,rho_fl:1000,steel:500};
 check('casing_load',casing,[mass,mass*g,.9*pi*6.85*g,load,load/(mass*g)]);
 reject('casing_load',{...casing,wall:50});
 const axial={od:100,wall:10,ys:500,force:90*pi};
 check('casing_biaxial_derating',axial,[100]);
 check('casing_biaxial_derating',{...axial,force:0},[0]);
 reject('casing_biaxial_derating',{...axial,wall:55});
 // Equal pressure on closed ends: hydrostatic stress plus 100 MPa tension.
 const tri={od:100,wall:10,pi:12,po:12,fax:90*pi,sy:500};
 check('adv_casing_triaxial',tri,[-12,-12,100,-12,-12,100,88]);
 // Internal 9 MPa, external zero: axial=16, deviatoric pairs ±25 and ±16.
 check('adv_casing_triaxial',{...tri,pi:9,po:0,fax:0},[41,-9,25*Math.sqrt(3),32,0,16*Math.sqrt(3),16]);
 for(const k of ['pi','po','fax'])reject('adv_casing_triaxial',{...tri,[k]:''});
 const rated={br:45,cr:35,tr:900,bl:15,cl:14,tl:450};
 check('casing_combined_design',rated,[3,2.5,2]);
 reject('casing_combined_design',{...rated,br:-5});
 const col={tvd:1000,ri:1000,ro:1000,psi:0,pso:0,br:50,cr:35};
 const eq=check('casing_pressure_depth',col,[g,g,0]);
 assert.match(eq[3][1],/Нет перепада|No differential/);assert.ok(!Number.isFinite(parseFloat(eq[4][1])));
 check('casing_pressure_depth',{...col,psi:5},[g+5,g,5,,10]);
 check('casing_pressure_depth',{...col,pso:7},[g,g+7,-7,,5]);
 const joint={airw:800,rho:1600,steel:8000,over:60,dyn:1.2,rating:1260};
 check('casing_joint_strength_check',joint,[.8,640,840,1.5]);
 reject('casing_joint_strength_check',{...joint,rho:8000});
 // Horizontal arc across north, 359 to 1 degree. Chord projected north.
 const arc={dmd:30,i1:90,i2:90,a1:359,a2:1},rad=2700/pi,dx=2*rad*Math.sin(pi/180);
 const survey={alpha1:90,alpha2:90,phi1:359,phi2:1,dL:30};
 check('inclinometry',survey,[dx,0,0,2/3,2]);
 check('adv_minimum_curvature',arc,[2,2,Math.tan(pi/180)*180/pi,0,dx,0]);
 check('adv_minimum_curvature',{dmd:pi*10,i1:0,i2:90,a1:90,a2:90},[90,270/pi,4/pi,20,0,20]);
 const build={...arc,md1:0,md2:30};
 check('dir_build_turn_radius',build,[0,2,2,rad]);
 check('dir_build_turn_radius',{...build,a1:1,a2:359},[0,-2,2,rad]);
 reject('dir_build_turn_radius',{...build,i2:190});
 const proj={dmd:30,inc:90,azi:359,br:0,tr:2};
 check('adv_projection_ahead',proj,[90,1,0,dx,0]);
 reject('adv_projection_ahead',{...proj,tr:''});
 reject('adv_projection_ahead',{...proj,tr:180});
 reject('adv_minimum_curvature',{...arc,a2:179});
 reject('inclinometry',{...survey,phi2:179});
 reject('inclinometry',{...survey,dL:-1});
 check('adv_toolface_components',{build:0,turn:-4},[4,270]);
 reject('adv_toolface_components',{build:0,turn:0});
 const elastic=check('adv_max_dls_elastic',{sig:100,E:200,od:100},[,100,54/pi]);
 assert.equal(parseFloat(elastic[0][1]),.01);checks++;
 const motor={yield:10,target:4,stand:30};
 check('adv_motor_slide_fraction',motor,[40,12,18]);
 reject('adv_motor_slide_fraction',{...motor,target:11});
 const mode={yield:10,slide:12,rot:18,eff:100,target:4};
 check('dir_motor_yield_advanced',mode,[40,4,40,12]);
 check('dir_motor_yield_advanced',{...mode,eff:80,target:0},[40,3.2,0,0]);
 reject('dir_motor_yield_advanced',{...mode,eff:101});
 assert.match(calc('dir_motor_yield_advanced',{...mode,target:11})[2][1],/недостижима|exceeds/);
 console.log({language,casingCards:ids.size,runs,checks});
};
