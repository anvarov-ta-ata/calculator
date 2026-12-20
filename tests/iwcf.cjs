// Independent SI worksheet checks, not a field kill programme.
// IWCF EX-0038 v3 (May 2024), sections 10–14, pressure in kPa:
// https://www.iwcf.org/wp-content/uploads/2025/11/EX-0038-Drilling-English-SI-Formula-Sheet_New.pdf
// NIST standard gravity and atmosphere: https://physics.nist.gov/cuu/Constants/Table/allascii.txt
const assert=require('node:assert/strict');
module.exports=function(map,language){
 const value=(id,x,i)=>parseFloat(map.get(id).calc(x)[i][1]);
 let checks=0;
 function eq(a,b){assert.equal(a,b);checks++}
 // 0.00981 rounded in the worksheet, 0.00980665 in the app (kPa/m per kg/m³).
 // Example constructed to give exactly +200 kg/m³ via a 2 km column.
 const sidpp=3.92266, rho=1100,tvd=2000,krp=2.2;
 const d={rho,tvd,sidpp,krp,stb:1000,sttot:2300,spm:20};
 const form=value('adv_formation_pressure_sidpp',d,1);
 eq(form,25.4973);
 eq(value('adv_kill_mud_weight',{tvd,pf:form,margin:0},0),1300);
 eq(value('kick_control',{H_well:tvd,Ppore:form/.101325,rho_mud:rho},2),1300);
 const method=map.get('wc_drillers_method').calc(d);
 [21.5746,25.4973,1300,6.1227,2.6,50,115].forEach((a,i)=>eq(parseFloat(method[i][1]),a));
 const icp={sidpp,scr:krp,mw0:rho,mwk:1300};
 eq(value('adv_icp_fcp',icp,0),6.12);
 eq(value('adv_icp_fcp',icp,1),2.6);
 // Surface test at 1100, current density 1200: reduce margin by 100 kg/m³ head.
 const lot={rho,tvd,plot:sidpp};
 eq(value('adv_lot_fit_gradient',lot,3),1300);
 const fg=value('adv_lot_fit_gradient',lot,2);
 eq(fg,12.748645);
 const shoe={rho:1200,shoe:tvd,fg};
 eq(value('adv_maasp_shoe',shoe,2),1.9613);
 for(const sign of [-1,0,1]){
  const r=map.get('adv_maasp_shoe').calc({...shoe,fg:11.76798+sign*.000001});
  eq(Math.sign(parseFloat(r[2][1])),sign);
  if(sign<0)assert.match(r[3][1],/превышает|exceeds/);
 }
 for(const id of ['adv_maasp_shoe','adv_lot_fit_gradient','adv_formation_pressure_sidpp'])
  eq(map.get(id).fields.find(f=>f.id==='rho').def,'');
 console.log({language,iwcfCards:7,checks});
};
