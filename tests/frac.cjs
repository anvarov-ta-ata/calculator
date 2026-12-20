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
 // A 1 m3/s equivalent scaled to 0.05 m3/s; 1 hour at 600 kW.
 check('hydrofrac',{q:3,vol:180,dp:12},[60,600,2160,600]);
 reject('hydrofrac',{q:0,vol:180,dp:12});
 check('frac_hydraulic_power',{q:3,dp:12,eta:75},[600,800,800/.745699872]);
 reject('frac_hydraulic_power',{q:3,dp:12,eta:0});
 // Same column and surface gauge pressure expressed in two different units.
 const col={tvd:2000,rho:1000},surf=10.1325,bh=29.7458;
 check('frac_isip',{depth:2000,ro:1000,p_surf:100},[19.6133/.101325,bh/.101325]);
 check('frac_isip',{depth:2000,ro:1000,p_surf:0},[19.6133/.101325,19.6133/.101325]);
 for(const x of [{ro:0},{ro:''},{depth:-1},{p_surf:''},{p_surf:-1}])reject('frac_isip',{depth:2000,ro:1000,p_surf:100,...x});
 check('frac_isip_gradient',{...col,isip:surf},[bh,bh/2,1000*bh/19.6133]);
 reject('frac_isip_gradient',{...col,tvd:0,isip:surf});
 for(const fric of [0,2])check('frac_bhtp',{...col,ps:surf,fric},[19.6133,bh-fric]);
 for(const fric of ['',-1])reject('frac_bhtp',{...col,ps:surf,fric});
 const statuses=[-1,0,1].map(d=>check('frac_net_pressure',{pf:30+d,smin:30},[d])[1][1]);
 assert.equal(new Set(statuses).size,3);
 assert.match(statuses[1],/равно|equals/i);
 check('frac_effective_closure_stress',{pc:30,pp:32},[-2]);
 check('frac_effective_closure_stress',{pc:30,pp:15},[15]);
 // 2 wings, each 80 x 25 m, width 3 mm; 2 faces per wing.
 check('frac_geometry_volume',{xf:80,h:25,w:3},[12,8000]);
 reject('frac_geometry_volume',{xf:80,h:25,w:0});
 check('frac_fluid_efficiency',{vp:20,vf:12},[60,8]);
 check('frac_fluid_efficiency',{vp:20,vf:20},[100,0]);
 reject('frac_fluid_efficiency',{vp:20,vf:21});
 check('frac_proppant_fill',{v:12,phi:25,rho:2600},[9,23.4]);
 reject('frac_proppant_fill',{v:12,phi:100,rho:2600});
 check('frac_slurry_concentration',{v:60,c:390},[23.4,23400]);
 reject('frac_slurry_concentration',{v:60,c:-1});
 check('frac_conductivity',{kf:8000,w:3},[24,24/.3048]);
 check('frac_fcd',{kf:8000,w:3,k:1.5,xf:80},[.2,24]);
 reject('frac_fcd',{kf:8000,w:3,k:0,xf:80});
 const geom={re:1000,rw:.1,xf:20};
 check('frac_ideal_pi_gain',{...geom,s0:Math.log(100)},[10,3,-Math.log(100)]);
 reject('frac_ideal_pi_gain',{...geom,s0:''});
 reject('frac_ideal_pi_gain',{...geom,s0:0,xf:2000});
 // 4 openings with total area 100π mm². Velocity 20 m/s; effective 25 m/s.
 const perf={N:4,d:10,cd:.8,q:.12*Math.PI,rho:1000,clusters:2};
 check('frac_perforation_advanced',perf,[100*Math.PI,30*Math.PI,20,.3125,.625*Math.PI,.06*Math.PI]);
 for(const x of [{N:3.9},{clusters:2.5},{clusters:5},{target:-1},{cd:0}])reject('frac_perforation_advanced',{...perf,...x});
 // Synthetic residuals 12, 7.5, 4, 1.5 for rates 4,3,2,1 (a=1, b=0.5).
 const step={pisip:10,q1:4,p1:24,f1:2,q2:3,p2:19,f2:1.5,q3:2,p3:15,f3:1,q4:1,p4:12,f4:.5};
 check('frac_stepdown_analysis',step,[1,.5,4,8,12,200/3]);
 for(const x of [{f4:''},{p4:9},{f3:-1},{q5:1},{q1:1,q2:1,q3:1}])reject('frac_stepdown_analysis',{...step,...x});
 const leak={vinj:20,vfrac:12,af:8000,time:100/60};
 const rows=check('adv_frac_leakoff_coefficient',leak,[8,60,,.05*Math.sqrt(60)]);
 assert.ok(Math.abs(parseFloat(rows[2][1])-5e-5)<1e-10);checks++;
 reject('adv_frac_leakoff_coefficient',{...leak,vfrac:21});
 // Fixed G reference at dimensionless shut-in times 0,1,3,8. P=60-G²/2.
 const g=[0,1.4063815668774655,3.062306757446179,5.7254747281157785];
 const pts={tp:10,t1:0,t2:10,t3:30,t4:80};
 g.forEach((v,i)=>pts['p'+(i+1)]=60-v*v/2);
 check('adv_minifrac_g_function',pts,g);
 check('adv_minifrac_closure_derivative',pts,[-g[1],-g[1]*g[1],-g[2],-g[2]*g[2]]);
 reject('adv_minifrac_g_function',{...pts,tp:0});
 reject('adv_minifrac_closure_derivative',{...pts,t3:10});
 console.log({language,fracCards:ids.size,runs,checks});
};
