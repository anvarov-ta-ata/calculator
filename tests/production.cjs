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
 const stop={Q_oil:'24',Q_liq:'120',t_stop:'6',wc:'75',price:''};
 const absent=check('downtime_loss',stop,[6,30,22.5,7.5,.25]);
 assert(!absent.some(r=>r[1].includes('₽')));
 check('downtime_loss',{...stop,price:'100'},[6,600,30,22.5,7.5,.25,100]);
 check('downtime_loss',{...stop,price:'0'},[6,0,30,22.5,7.5,.25,0]);
 check('downtime_loss',{...stop,t_stop:0},[0,0,0,0,0]);
 check('downtime_loss',{...stop,Q_oil:'',wc:100},[30,30,0,.25]);
 check('natural_loss',{mass:500,norm:0},[500,0,0,0]);
 check('natural_loss',{mass:500,norm:.2},[500,.2,1,1000]);
 const field={Q_oil:80,rho_oil:800,Q_wat:100,Q_inj:160,n_prod:4,n_inj:2};
 check('field_balance',field,[200,50,160,80,50,80,.5]);
 check('field_balance',{...field,Q_wat:0,Q_inj:0,n_inj:0},[100,0,0,0,25,0]);
 check('field_balance',{...field,Q_oil:0},[100,100,160,160,25,80,.5]);
 const cluster={n_wells:4,q_avg:50,wc_avg:50,rho_oil:800,q_inj:160};
 check('cluster_balance',cluster,[200,80,100,100,2400,.8]);
 check('cluster_balance',{...cluster,wc_avg:100,q_inj:0},[200,0,0,200,0,0]);
 const deferred={qcur:100,wcur:50,qpot:100,wpot:25,rho:800};
 check('prod_deferred',deferred,[40,60,20,600,7300]);
 check('prod_deferred',{...deferred,wpot:75},[40,20,0,0,0,20]);
 check('field_oil_loss_water',{qw:2000,c:100,price:10},[200,6,73,730]);
 check('field_oil_loss_water',{qw:2000,c:0,price:''},[0,0,0]);
 check('prod_test_factor',{qtest:120,qcalc_test:100,qcalc_now:50},[1.2,20,60,10]);
 check('wc_from_density',{ro_mix:850,ro_oil:800,ro_water:1000},[850,25,75]);
 for(const [id,v] of [
  ...[{wc:101},{t_stop:-1},{price:-2},{Q_liq:-5}].map(o=>['downtime_loss',{...stop,...o}]),
  ...['',-1,101].map(norm=>['natural_loss',{mass:500,norm}]),
  ...[{n_prod:1.5},{rho_oil:0},{Q_wat:''},{n_inj:0}].map(o=>['field_balance',{...field,...o}]),
  ...[{n_wells:1.2},{wc_avg:''},{wc_avg:105},{rho_oil:0}].map(o=>['cluster_balance',{...cluster,...o}]),
  ['prod_deferred',{...deferred,price:-1}],['field_oil_loss_water',{qw:2000,c:5,price:-1}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 console.log({language,productionCards:ids.size,runs,checks});
};
