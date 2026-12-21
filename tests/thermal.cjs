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
 // Gas velocity exactly 1 m/s, one square metre of free section.
 const g={qg:86400,rhog:8,rhol:808,k:.1};
 check('adv_separator_souders_brown',g,[1,1,2/Math.sqrt(pi)]);
 reject('adv_separator_souders_brown',{...g,rhol:8});
 const sep={qg:86400,qo:1440,qw:720,rho_oil:808,rho_gas:8,ks:.1,fg:.5,to:2,tw:6};
 check('separator_design',sep,[1,1,Math.sqrt(8/pi),2,3,5]);
 reject('separator_design',{...sep,fg:1.1});
 const M=8*8.314462618*293.15*1000/(10*101325);
 const size={Q_liq:720,P_sep:10,T_sep:20,rho_l:808,Q_gas:864000,M,Z:1,K:.1,hold:4};
 check('separator_sizing',size,[86400,8,1,1,2000/Math.sqrt(pi),2]);
 reject('separator_sizing',{...size,Z:0});
 const balance={in:100,sep:70,carry:30,confirmed:'yes'};
 check('shgn_gas_sep',balance,[0,0,70]);
 check('shgn_gas_sep',{...balance,in:1,sep:.7,carry:.29},[.01,1,70]);
 assert.ok(isNaN(parseFloat(check('shgn_gas_sep',{...balance,carry:28},[2,2])[2][1])));
 reject('shgn_gas_sep',{...balance,confirmed:'no'});
 const hc={q:800,cap:250,load:80,dp:.3,dpmin:.4,cin:100,cout:20};
 assert.equal(check('field_deoiling_hydrocyclone',hc,[4,200,80,.3,80])[3][2],'orange');
 check('field_deoiling_hydrocyclone',{...hc,q:801,cout:0},[5,160.2,64.08,.3,100]);
 reject('field_deoiling_hydrocyclone',{...hc,cout:''});
 // Particle buoyant weight = 3 pi mu d v.
 const part={dp:.03,ro_p:2000,ro_f:1000,mu:1};
 check('settling_velocity',part,[.05*9.80665,.18*9.80665,.0015*9.80665]);
 reject('settling_velocity',{...part,ro_p:900});
 const sand={dp:30,rhop:2000,rhof:1000,mu:1,q:216*pi,id:100},vel=.0004903325;
 check('tech_sand_settling_stokes',sand,[vel,30*vel,1,1/vel]);
 assert.equal(calc('tech_sand_settling_stokes',{...sand,dp:100})[4][2],'orange');
 reject('tech_sand_settling_stokes',{...sand,q:''});
 const drop={v:.001,rhol:1001,rhog:1,mu:.01};
 check('adv_separator_min_droplet',drop,[Math.sqrt(180/9.80665),.0004284]);
 reject('adv_separator_min_droplet',{...drop,rhog:0});
 assert.equal(calc('adv_separator_min_droplet',{...drop,v:.05})[2][2],'orange');
 const hx={Th1:100,Th2:70,Tc1:20,Tc2:50,k_htc:'custom',k_custom:200,Q_kw:100,flow:'1'};
 check('heat_exchanger',hx,[,50,10,22]);
 check('heat_exchanger',{...hx,flow:'2'},[,60/Math.log(4),500*Math.log(4)/60,25]);
 check('heat_exchanger',{...hx,Th1:50.01,Th2:20.018,Q_kw:.001},[,.008/Math.log(1.8),.625*Math.log(1.8),1]);
 for(const x of [{Tc1:''},{Th2:110},{Tc2:10},{flow:'3'},{Tc2:70,flow:'2'}])reject('heat_exchanger',{...hx,...x});
 // Fluid heat capacity rate = 1000 W/K; length halves temperature excess.
 const pipe={D_out:100,T_fl:80,T_amb:0,ins_th:0,ins_lam:0,L_pipe:1000*Math.LN2/pi,Q_fl:3.6,rho_fl:1000,cp_fl:1,h_ext:10};
 check('heat_loss_pipe',pipe,[80*pi,40,40,40]);
 check('heat_loss_pipe',{...pipe,ins_th:50,ins_lam:Math.LN2},[80*pi,40,40,40]);
 check('heat_loss_pipe',{...pipe,T_fl:0,T_amb:80},[-80*pi,-40,40,-40]);
 reject('heat_loss_pipe',{...pipe,T_amb:''});
 const profile={tin:80,ta:0,u:10,do:100,len:4*pipe.L_pipe,q:86.4,rho:1000,cp:1};
 check('adv_pipeline_thermal_profile',profile,[40,20,10,5,4*Math.LN2]);
 reject('adv_pipeline_thermal_profile',{...profile,tin:-274});
 const cool={t0:80,ta:0,tt:40,u:10,do:100,len:1000/pi,vf:1,rho:1000,cpf:3.1,mp:1,cps:.5};
 check('adv_pipeline_cooldown',cool,[1,Math.LN2,3.6]);
 reject('adv_pipeline_cooldown',{...cool,tt:0});
 const oil={t0:80,tk:40,tg:0,d:100,rho:900,cp:1600,k:.1,u:.1};
 check('oil_cooling_time',oil,[.025,100,100*Math.LN2]);
 assert.ok(isNaN(parseFloat(calc('oil_cooling_time',{...oil,u:1})[1][1])));
 reject('oil_cooling_time',{...oil,tg:-280});
 const well={T_surf:0,grad:2,H_pump:500,H_well:1000};
 check('thermal_well',well,[0,10,20,10,5,10,15]);
 check('thermal_well',{...well,T_surf:-10},[-10,0,10,0]);
 reject('thermal_well',{...well,H_pump:1001});
 const motor={Q_fl:648*pi,D_ek:200,D_ped:100};
 check('ped_thermal',motor,[1]);
 reject('ped_thermal',{...motor,D_ek:100});
 reject('ped_thermal',{...motor,Q_fl:''});
 console.log({language,thermalCards:ids.size,runs,checks});
};
