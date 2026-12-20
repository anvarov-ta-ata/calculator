const vm=require('vm'),fs=require('fs'),scripts=[...fs.readFileSync('index.html','utf8').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
let c={navigator:{userAgent:'test'},appLang:'ru',lang:'ru',localStorage:{getItem(){return null}},document:{readyState:'complete',getElementById(){return null},querySelector(){return null},querySelectorAll(){return []},addEventListener(){}},addEventListener(){},setTimeout(){},setInterval(){},console:{log(){},warn(){},error(){}}};c.window=c;vm.createContext(c);
// Run from root with node tests/legacy.cjs. Exercise the inline definitions, not UI-only help patches.
const assert=require('node:assert/strict');
for(let i=9;i<=83;i++)if(i<12||i>=36&&i!==78&&scripts[i].includes('calcs'))vm.runInContext(scripts[i],c,{timeout:3000,filename:'index-script-'+i});
const cards=c.calcs.filter(Boolean),map=new Map(cards.map(x=>[x.id,x]));
assert.equal(map.size,cards.length);assert.ok(cards.length>=416);
let cases=0,checks=0;
function check(id,args,expected){
 let card=map.get(id);assert.ok(card,id);
 assert.equal(args.length,card.fields.length,id);
 const result=card.calc(Object.fromEntries(card.fields.map((f,i)=>[f.id,args[i]])));
 assert.ok(Array.isArray(result),id);
 expected.forEach((v,i)=>{
  let actual=parseFloat(String(result[i]?.[1]).replace(',','.'));
  assert.ok(Math.abs(actual-v)<=0.00051,id+' row '+i+': '+actual+' expected '+v);
  checks++;
 });cases++;
}
check('productivity',[100,12,7],[5,20]);
check('vogel',[100,10,5],[70]);
check('ata_tech_weighted_rate',['10;20','2;3'],[5,80/24,16]);
check('ata_tech_measure_uncertainty',['10;11;12',1],[3,11,1,1/Math.sqrt(3),Math.sqrt(4/3)]);
check('ata_tech_depth_gradient',[100,10,200,20],[100,0.1]);
const inner=Math.PI/4*(100*.062**2+200*.05**2),outer=Math.PI/4*(100*.073**2+200*.06**2);
check('ata_tech_tubing_segments',['100;200','62;50','73;60',7850],[300,inner,(outer-inner)*7850]);
check('ata_tech_injection_spread',['10;20;30'],[3,60,20,10,30,Math.sqrt(200/3)*5]);
check('ata_diag_gtm_increment',['12;15','10;11','1;1'],[2,27,21,6,3,600/21]);
check('ata_diag_pzpi',[100,12,7,110,12,7],[5,5,20,22,2,10]);
check('ata_diag_passport_deviation',[105,100,80,120,'ratio'],[5,5,25,15]);
check('ata_diag_correlation',['1;2;3;4','2;4;6;8'],[4,1,1,2,2.5,5]);
check('ata_diag_outliers',['1;2;3;4;5;6;7;8;9;10'],[10,5.5,2.5,0]);
check('ata_diag_threshold_trend',['0;1;2;3;4','1;2;3;4;5',10,'up',20],[5,5,1,1,5]);
console.log({cards:cards.length,cases,checks});
