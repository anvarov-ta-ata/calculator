const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
const scope={navigator:{userAgent:'test'},localStorage:{getItem(){return null}},appLang:'ru',lang:'ru',document:{getElementById(){return null},querySelector(){return null},querySelectorAll(){return []},addEventListener(){}},addEventListener(){},setTimeout(){},setInterval(){},console:{log(){},warn(){},error(){}}};
scope.window=scope;vm.createContext(scope);
for(const name of ['core','tools']){
 const src=fs.readFileSync('field/'+name+'.js','utf8');
 assert.ok(html.includes(src),name+' not bundled');
 vm.runInContext(src,scope);
}
const u=scope.ATAUnits;
assert.equal(u.number(' -2,25 '),-2.25);
for(const x of ['','1.2.3','1,2 м',Infinity,null])assert.ok(Number.isNaN(u.number(x)));
assert.equal(u.pressure(0,'bar','atm','gauge','abs',101325),1);
assert.equal(u.pressure(1,'kgf','Pa','gauge','gauge',101325),98066.5);
assert.equal(u.pressure(1,'bar','Pa','abs','gauge',98000),2000);
assert.ok(Number.isNaN(u.pressure(-2,'bar','Pa','gauge','abs',101325)));
assert.equal(u.tap('1070; 950; 1150,5',1070),1070);
assert.equal(u.tap('1070; 950; 1150,5',1071),1150.5);
assert.equal(u.tap('1070; 950',1071),null);
const a={field:'X',kp:'1',skv:'2',date:'01.12.2026'},b={...a,field:'Y'},d={...a,date:'03.12.2026'};
assert.equal(u.journal([a,b],{skv:'2'}).length,0);
assert.equal(u.journal([a,b,d],a)[0],d);
for(let i=9;i<=83;i++)if(i<12||i>=36&&i!==78&&scripts[i].includes('calcs'))vm.runInContext(scripts[i],scope,{timeout:3000});
let count=0;
// Check the final wrapped results, including language-specific row filters.
for(const lang of ['en','ru']){
 scope.lang=scope.appLang=scope.atLang=lang;
 const ru=lang==='ru';
 const calc=id=>scope.calcs.find(c=>c.id===id);
 const stages=ru?['< 30%','30% ≤ WC < 70%','70% ≤ WC < 90%','90% ≤ WC ≤ 100%']:['< 30%','30% ≤ WC < 70%','70% ≤ WC < 90%','90% ≤ WC ≤ 100%'];
 for(const [wc,index] of [[0,0],[29,0],[30,1],[69,1],[70,2],[89,2],[90,3],[100,3]]){
  const rows=calc('watercut').calc({ql:100,wc,rho_oil:870,rho_wat:1010});
  assert.equal(rows.find(r=>r[0]===(ru?'Диапазон обводнённости':'Watercut range'))?.[1],stages[index]);
 }
 const zones=ru?['Ниже левой границы','В рабочем диапазоне','Выше правой границы']:['Below lower limit','Within operating range','Above upper limit'];
 for(const [Qfact,index] of [[55,0],[56,1],[80,1],[96,1],[97,2]]){
  const rows=calc('esp_zone').calc({Qnom:100,Freq:40,Qleft:70,Qright:120,Qfact});
  assert.equal(rows.find(r=>r[0]===(ru?'ЗОНА РАБОТЫ':'OPERATING ZONE'))?.[1],zones[index]);
 }
}
for(const card of scope.calcs.filter(Boolean)){
 for(const val of ['','0','-1']){
  const data=Object.fromEntries(card.fields.map(f=>[f.id,f.type==='select'?(f.def??f.options?.[0]?.v??''):val]));
  const result=card.calc(data);
  if(result)for(const row of result){
   const value=row[1];
   assert.ok(!(typeof value==='number'&&!Number.isFinite(value))&&!/\b(?:NaN|Infinity)\b/.test(String(value)),card.id+' '+val+': '+value);
  }
  count++;
 }
}
assert.equal(count,416*3);
console.log('Field tools + input smoke cases:',count);
// UI contract test with a minimal DOM. Does not need a network or browser.
const mem=new Map(),els={},events={};
class NodeEl{
 constructor(){this.children=[];this.value='';this.style={};this.events={};this.textContent=''}
 appendChild(n){this.children.push(n);return n}
 add(n){this.children.push(n)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(k,f){this.events[k]=f}
 dispatchEvent(e){this.events[e.type]?.(e)}
 querySelectorAll(){return []}
 set innerHTML(v){this.textContent=v}
}
for(const [,key] of html.matchAll(/\bid="([\w-]+)"/g))els[key]=new NodeEl();
const doc={getElementById:k=>els[k],createElement:()=>new NodeEl(),addEventListener:(k,f)=>events[k]=f};
let popup;
const ui={document:doc,localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},
 navigator:{},confirm:()=>true,alert:s=>{throw Error(s)},addEventListener(){},open(){popup={...doc,body:new NodeEl()};return {document:popup}},
 Option:class{constructor(label,value){this.value=value}},Event:class{constructor(type){this.type=type}}};
ui.window=ui;vm.createContext(ui);
for(const name of ['core','tools'])vm.runInContext(fs.readFileSync('field/'+name+'.js','utf8'),ui);
events.DOMContentLoaded();
els.p_field.value='X';els.p_skv.value='42';els.p_depth.value='2000';els.p_h2o_vis.value='0';els.field_kpr.value='2';els.pump_depth.value='1300';
els.field_save.onclick();els.p_depth.value='';els.pump_depth.value='';els.field_load.onclick();
assert.equal(els.p_depth.value,'2000');assert.equal(els.pump_depth.value,'1300');assert.equal(els.field_kpr.value,'2');assert.equal(els.esp_sel_wc.value,'0');
const hydro=scope.calcs.find(x=>x.id==='hydrostatic'),panel=new NodeEl(),inputs={rho:new NodeEl(),h:new NodeEl()};
inputs.rho.value='1000';inputs.h.value='1000';
ui.ATAField.card(panel,hydro,inputs);
const click=i=>panel.children[0].children[i].onclick({stopPropagation(){}});
click(0);inputs.rho.value='';click(1);assert.equal(inputs.rho.value,'1000');
click(2);assert.ok(popup.body.children.some(x=>x.textContent.includes('9.8066')||x.textContent.includes('9.8067')));
els.field_delete.onclick();assert.equal(els.field_list.children.length,1);
console.log('Local profile, preset and print layout data passed');
