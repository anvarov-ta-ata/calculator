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
 const pi=Math.PI;
 const tank='tank_volume',a={type:2,D_tank:2,H_tank:4,H_liq:1,rho:800};
 for(const [h,part] of [[0,0],[.5,1/3-Math.sqrt(3)/(4*pi)],[1,.5],[1.5,2/3+Math.sqrt(3)/(4*pi)],[2,1]])
  check(tank,{...a,H_liq:h},[4*pi,4*pi*part,3.2*pi*part,100*part]);
 check(tank,{...a,type:1,dead:1,T_fill:2},[4*pi,pi,.8*pi,25,4*pi-1,1.5*pi]);
 const vertical='tank_level_volume',b={D_tank:2,H_liq:1,H_max:4,rho:800};
 check(vertical,b,[pi,pi,.8*pi,25,3*pi]);
 check(vertical,{...b,H_liq:0},[pi,0,0,0,4*pi]);
 const over=check(vertical,{...b,H_liq:5},[pi,5*pi,4*pi,125,pi]);
 assert.match(over[4][0],/Сверх|Above/);
 assert(!check(vertical,{...b,H_max:''},[pi,pi,.8*pi]).some(r=>String(r[1]).includes('%')));
 check('tank_gauge',{d:2,h:1},[pi,pi,1000*pi]);
 check('tank_gauge',{d:2,h:0},[pi,0,0]);
 const time='tank_fill_time',f={vol:100,fill:20,q:20};
 check(time,f,[80,4,1]);
 check(time,{...f,q_out:10},[80,10,8]);
 check(time,{...f,q_out:30},[80,-10,2]);
 check(time,{...f,q_out:0},[80,20,4]);
 assert.equal(check(time,{...f,q_out:20},[80,0])[2][1],'—');
 check(time,{...f,fill:100},[0,0,5]);
 const op={V_tank:100,V_cur:20,Q_rate:20,mode:'fill'};
 check('fill_time',op,[80,,4]);
 check('fill_time',{...op,mode:'drain',V_cur:0},[0,,0]);
 check('fill_time',{...op,V_cur:100},[0,,0]);
 assert.match(calc('fill_time',{...op,V_cur:99.99})[1][1],/<1/);
 const level='rate_from_level_drop';
 for(const dh of [-10,0,10])check(level,{dh,t:30,v:.01},[10*Math.abs(dh),.48*Math.abs(dh),.02*Math.abs(dh)]);
 const slug='field_slug_separator_level',s={d:2,len:4,level:0,maxlevel:50,slug:2*pi};
 check(slug,s,[0,2*pi,50,0,0,0]);
 check(slug,{...s,level:50,slug:2*pi+1},[2*pi,0,100,0,2*pi+1,1]);
 check(slug,{...s,level:100,slug:0},[4*pi,0,100,0,2*pi,0]);
 check(slug,{...s,slug:0},[0,2*pi,0,2*pi,0,0]);
 for(const [id,v] of [
  ...[{dead:-1},{dead:20},{T_fill:0},{H_liq:2.1}].map(o=>[tank,{...a,...o}]),
  [vertical,{...b,H_liq:''}],[vertical,{...b,rho:0}],['tank_gauge',{d:2,h:-1}],
  [time,{...f,q_out:-1}],[time,{...f,fill:101}],['fill_time',{...op,mode:'unknown'}],
  [level,{dh:1,t:0,v:.01}],[slug,{...s,slug:-1}]
 ])assert.doesNotMatch(String(calc(id,v)?.[0]?.[1]),/^[+-]?\d|NaN|Infinity/,id);
 console.log({language,storageCards:ids.size,runs,checks});
};
