const vm=require('vm'),fs=require('fs'),scripts=[...fs.readFileSync('index.html','utf8').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
let c={navigator:{userAgent:'test'},appLang:'ru',lang:'ru',localStorage:{getItem(){return null}},document:{readyState:'complete',getElementById(){return null},querySelector(){return null},querySelectorAll(){return []},addEventListener(){}},addEventListener(){},setTimeout(){},setInterval(){},console:{log(){},warn(){},error(){}}};c.window=c;vm.createContext(c);
// Run from root with node tests/legacy.cjs. Exercise the inline definitions, not UI-only help patches.
const assert=require('node:assert/strict');
for(let i=9;i<=83;i++)if(i<12||i>=36&&i!==78&&scripts[i].includes('calcs'))vm.runInContext(scripts[i],c,{timeout:3000,filename:'index-script-'+i});
const cards=c.calcs.filter(Boolean),map=new Map(cards.map(x=>[x.id,x]));
assert.equal(map.size,cards.length);assert.ok(cards.length>=416);
const numeric=new Set();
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
 });numeric.add(id);cases++;
}
check('productivity',[100,12,7],[5,20]);
check('vogel',[100,10,5],[70]);
check('direct',[50,2],[25,1.5,.05*720]);
check('pkv',[200,15,45],[60,25,24,200/15]);
check('sep_gor',[12,40],[12000/40]);
check('sep_split',[.1,850,50,1000],[.4]);
check('watercut',[120,25,850,1000],[90]);
check('economics',[30,20000,50000,10,40,20],[600]);
check('krs_payback',[1000,10,20000,7000,5],[,13000,130000]);
check('dogleg_severity',[15,40,21,40,30],[,6,2,6]);
check('kin_recovery',[800,300,100,50,10],[,.375,.5,37.5]);
check('chemical_inhibitor',[200,50,1,100,'mgl',1000],[10,10]);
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
check('ata_tech_phase_balance',[48,50,52,400,404,396],[50,4,400,1]);
check('ata_tech_oil_factors',[100,80,120,85],[20,18,-2,3.5,-5.5]);
const resistance=Math.log(1.4)/(2*Math.PI*.04)+Math.log(.2/.14)/(2*Math.PI*.06)+1/(Math.PI*.2*10);
check('ata_tech_thermal_cover',[100,1,20,.04,30,.06,10,40,-20],[60/resistance,60/resistance]);
check('ata_tech_solute_mix',[100,20,300,40],[400,35,14]);
check('ata_tech_filter_eff',[100,20,95,5,.1,.15],[2,.475,76.25,.05]);
check('ata_tech_esp_energy',[240,100,180,100],[2.4,1.8,-.6,-25]);
check('ata_tech_interval_rate',[80,20],[4]);
const speed=d=>.04/(Math.PI*d*d),v1=speed(.1),v2=speed(.05);
const p1=21*v1*v1/2000,p2=22*v2*v2/2000;
check('ata_tech_pipe_sections',[864,1000,100,100,.02,1,50,50,.02,2],[v1,v2,p1,p2,p1+p2]);
const area=Math.PI*121,stress=10000/area;
check('ata_tech_rod_extension',[10,100,22,200],[area,stress,stress/2]);
check('ata_diag_deposits_measured',[100,98,90,96,10],[1,5,2,.4,3,60,19,7.84]);
check('ata_diag_flush_balance',[60,55,5,7],[5,2,3,5500/60,5]);

// Regression against embedded examples, NOT independent validation of engineering models.
const examples=new Set();
const clean=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
for(const x of cards){
 const h=x.help?.ru?.split('04 ·')[1]||'';
 const out=h.match(/ata-h-result"><span>(.*?)<\/span><strong>(.*?)<\/strong>/);
 if(!out)continue;
 const inputs={};
 for(let [,key,val] of h.matchAll(/<li><span>(.*?)<\/span> <strong>(.*?)<\/strong>/g)){
  const field=x.fields.find(f=>clean(f.label.ru||String(f.label))===clean(key));
  assert.ok(field,x.id+': '+key);
  val=clean(val);
  const opt=field.options?.find(o=>[o.l,o.l?.ru,o.v].includes(val));
  inputs[field.id]=opt?opt.v:val!==''&&isFinite(val)?Number(val):val;
 }
 assert.ok(Object.keys(inputs).length,x.id);
 const [label,value]=out.slice(1).map(clean);
 const result=x.calc(inputs);
 const rows=result.filter(a=>clean(String(a[0]?.ru??a[0]))===label);
 assert.ok(rows.length,x.id+': '+label);
 assert.ok(rows.some(row=>clean(String(row[1]))===value),x.id+': '+label);
 examples.add(x.id);
}

const preview=map.get('esp_passport').calc({action:'preview',esp_model:'M',esp_serial:'N'});
assert.equal(preview[0][1],'M');
assert.equal(preview[1][1],'N');
assert.match(preview[2][1],/не изменены/);
const entries=[
 {kp:'1',skv:'2',date:'2026-01-02',qm3:80,h2o:40,nd:120,tdv:90},
 {kp:'1',skv:'2',date:'2026-01-01',qm3:100,h2o:30,nd:100,tdv:80}
];
c.localStorage.getItem=k=>k==='ata_journal_v1'?JSON.stringify(entries):null;
const passport=()=>map.get('diag_well_state_passport').calc({kp:'1',skv:'2'});
const ranking=()=>map.get('adv_field_well_ranking').calc({minn:2,dq:10,dw:5,dnd:5,dt:5});
entries.push({...entries[0],date:'2026-02-31',qm3:0});
const report=passport();
assert.equal(report[0][1],'2');
assert.equal(report[1][1],'1');
assert.equal(report[3][1],'80.0 м³/сут');
assert.equal(report[4][1],'-20.00 %');
assert.equal(report[6][1],'10.00 п.п.');
assert.equal(report[9][1],'—');
assert.match(ranking()[1][1],/^4 \/ 4 /);
delete entries[0].tdv;
assert.match(ranking()[1][1],/^3 \/ 3 /);
const special=new Set(['esp_passport','diag_well_state_passport','adv_field_well_ranking']);
const inventory=Array.from(cards,({id})=>({id,numeric:numeric.has(id),example:examples.has(id),scenario:special.has(id)}));
assert.deepEqual(inventory.filter(x=>!x.numeric&&!x.example&&!x.scenario),[]);
assert.ok(examples.size>=391);
if(process.argv.includes('--inventory'))console.table(inventory);
console.log({cards:cards.length,cases,checks,examples:examples.size,scenarios:special.size});
require('./hydraulics.cjs')(map);
require('./lift.cjs')(map);
require('./injection.cjs')(map,'ru');
require('./workover.cjs')(map,c.appLang);
require('./integrity.cjs')(map,c.appLang);
require('./chemistry.cjs')(map,c.appLang);
require('./production.cjs')(map,c.appLang);
require('./electrical.cjs')(map,c.appLang);
require('./storage.cjs')(map,c.appLang);
require('./reservoir.cjs')(map,c.appLang);
require('./pcp.cjs')(map,c.appLang);
require('./frac.cjs')(map,c.appLang);
require('./drilling.cjs')(map,c.appLang);
require('./casing.cjs')(map,c.appLang);
require('./gas.cjs')(map,c.appLang);
require('./thermal.cjs')(map,c.appLang);
require('./esp.cjs')(map,c.appLang);
require('./levels.cjs')(map,c.appLang);
require('./forecast.cjs')(map,c.appLang);
c.appLang=c.lang='en';require('./lift.cjs')(map);
require('./injection.cjs')(map,'en');
require('./workover.cjs')(map,c.appLang);
require('./integrity.cjs')(map,c.appLang);
require('./chemistry.cjs')(map,c.appLang);
require('./production.cjs')(map,c.appLang);
require('./electrical.cjs')(map,c.appLang);
require('./storage.cjs')(map,c.appLang);
require('./reservoir.cjs')(map,c.appLang);
require('./pcp.cjs')(map,c.appLang);
require('./frac.cjs')(map,c.appLang);
require('./drilling.cjs')(map,c.appLang);
require('./casing.cjs')(map,c.appLang);
require('./gas.cjs')(map,c.appLang);
require('./thermal.cjs')(map,c.appLang);
require('./esp.cjs')(map,c.appLang);
require('./levels.cjs')(map,c.appLang);
require('./forecast.cjs')(map,c.appLang);
