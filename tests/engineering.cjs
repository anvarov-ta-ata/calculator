// Run from the repository root: node tests/engineering.cjs
const assert=require('node:assert/strict'),fs=require('node:fs');
const els={},mem={};
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.classList={contains:()=>false};}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(){} setAttribute(){} before(){} after(){}
 getContext(){return null}
}
const doc={readyState:'loading',addEventListener(){},createElement:t=>new El(t),createTextNode:t=>t,getElementById:id=>els[id]??=new El(id)};
const w={},ls={getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v};
let src=fs.readFileSync('ata-suite-v1.js','utf8').replace('window.ataOpenSuite=id=>','window.test={compute,explain,ST,carry,run,readProjects,writeProjects,saveProjectResult,bridge,configs};window.ataOpenSuite=id=>');
new Function('window','document','localStorage','nav','confirm',src)(w,doc,ls,()=>{},()=>true);
let t=w.test;
const calc=(id,a,s={})=>t.compute(id,a.map((v,i)=>({line:i+1,v})),s);
function find(x,label){if(x.textContent===label)return x;for(let n of x.children||[]){let a=find(n,label);if(a)return a;}}
for(let lang of ['ru','en']){
 w.atLang=lang;
 for(let id of Object.keys(t.configs))w.ataOpenSuite(id);
 const flow=['X',100,110,20,20,850,850,240,220,4,100,0,10];
 t.bridge('workflow',[flow]);t.run();let r=t.ST().output;
 assert.ok(r,els.as_status.textContent);assert.equal(r.rows[0][2],68);assert.ok(Math.abs(r.rows[0][9]-7600)<1e-6);
 assert.ok(t.explain('workflow',r).includes('X'));
 find(els.as_result_content,lang==='ru'?'Передать в ATA ENERGY':'Transfer to ATA ENERGY').onclick();
 t.run();r=t.ST().output;assert.equal(r.rows[0][8],800);assert.equal(r.rows[0][2],2.4);assert.equal(r.rows[0][3],2);
 assert.equal(calc('energy',[['Z',0,1,0,1,22,22,5,1]]).rows[0][4],null);
 assert.equal(calc('energy',[['Z',0,1,1,1,22,22,5,1]]).issues.length,1);
 assert.equal(calc('compare',[['a','p','m',5,4,'down'],['b','p','m',1,2,'up']]).rows[0][1],'b');
 assert.equal(calc('control',[['X','P','bar',48,40,45]]).rows[0][8],3);
 assert.equal(calc('twin',[['X',1500,1000,800,1200,1300]]).rows[0][7],200);
 assert.equal(calc('verify',[['X','t',100,90,10,0]]).rows[0][3],0);
 assert.equal(calc('loss',[['1','X','A',12,24]]).rows[0][2],12);
 t.bridge('shift',[['X','A','Owner','2026-12-19','open','abc'],['X','B','Owner','2026-12-19','done','']],{asof:'2026-12-20'});t.run();
 r=t.ST().output;assert.equal(r.rows[0][7],1);
 t.writeProjects({active:'x',items:[{id:'x',name:'test',notes:'',snapshots:[]}]});t.saveProjectResult(r);w.ataOpenSuite('project');
 t.carry(JSON.parse(t.readProjects().items[0].snapshots[0].text));assert.equal(t.ST().manual.length,1);assert.equal(t.ST().manual[0][3],'2026-12-19');
 console.log(lang,Object.keys(t.configs).length,'modules passed');
}

const docsrc=fs.readFileSync('ata-doc/ata-doc-v2.js','utf8');
const parts=docsrc.slice(docsrc.indexOf('function median('),docsrc.indexOf('async function canvasForPhoto'))+'\n'+docsrc.slice(docsrc.indexOf('function layoutBlocks('),docsrc.indexOf('function layoutBlocks(')+docsrc.slice(docsrc.indexOf('function layoutBlocks(')).indexOf('\n}')+2);
const ocr=new Function(parts+';return {fromOcr,layoutBlocks}')();
const data=['header',...['Имя','Тонн','А','12'].map((v,i)=>[5,0,0,0,0,0,i%2*200,Math.floor(i/2)*22,40,16,92,v].join('\t'))].join('\n');
const table=ocr.layoutBlocks(ocr.fromOcr(data,500,700))[0];assert.equal(table.kind,'table');assert.equal(table.rows[1][1],'12');
console.log('OCR table passed');

const smart=calc('smart',[['Скважина 125, дебит жидкости 120 м³/сут, обводнённость 85%, плотность нефти 850 кг/м³']]);
assert.deepEqual(smart.rows[0],[1,'125',120,85,850]);
assert.equal(calc('smart',[['Well 42, liquid rate 100 m³/d, water cut 80%, oil density 820 kg/m³']]).rows.length,1);
assert.equal(calc('smart',[['Well 42, liquid rate 100 m³/h, water cut 80%, oil density 820 kg/m³']]).rows.length,0);
for(let i=1;i<=4;i++){let v=['A',120,85,850,15.3],target=v[i];v[i]='';let a=calc('reverse',[v]);assert.ok(Math.abs(a.rows[0][i+1]-target)<1e-8);}
for(let v of [['A','',100,850,0],['A',120,'',850,150],['A',0,'',850,0],['A',20,'','',0]])assert.equal(calc('reverse',[v]).issues.length,1);
let watch=calc('watch',[['A','Q','t','2026-01-02',110],['A','Q','t','2026-01-01',100],['B','Q','t','2026-01-01',0],['B','Q','t','2026-01-02',2],['C','Q','t','2026-01-01',2]],{threshold:10});
assert.equal(watch.summary[1][1],2);assert.equal(watch.issues.length,1);
assert.equal(calc('twin',[['A',1800,1400,900,1500,1650,700,1700]]).rows[0][10],200);
const skew=new Function(docsrc.slice(docsrc.indexOf('function estimateSkew'),docsrc.indexOf('function straighten'))+';return estimateSkew')();
function scan(deg){let im=new Uint8ClampedArray(500*400*4).fill(255);for(let y=40;y<360;y+=30)for(let x=30;x<460;x++)if(x%15<11){let i=(x+500*(y+Math.round(x*Math.tan(deg*Math.PI/180))))*4;im.fill(0,i,i+4);}return im;}
assert.equal(skew(scan(0),500,400),0);assert.equal(skew(scan(2),500,400),2);
console.log('Smart, reverse, watch, twin and scan skew checks passed');

t.bridge('smart',[['Well 42, liquid rate 100 m³/d, water cut 80%, oil density 820 kg/m³']]);t.run();
assert.ok(t.ST().output);assert.equal(t.ST().output.rows.length,1);
t.bridge('reverse',[['X',120,85,850,'']]);t.run();assert.ok(t.explain('reverse',t.ST().output).includes('15.3'));
t.bridge('twin',[['X',1800,1400,900,1500,1650,700,1700]]);t.run();assert.equal(els.as_status.textContent,'');
console.log('Integrated checks passed');
const change=(x,y,p)=>calc('watch',[['A','Q','t','2026-01-01',x],['A','Q','t','2026-01-02',y]],{threshold:p}).summary[1][1];
assert.equal(change(1,1.2,20),1);
assert.equal(change(1,0.8,20),1);
assert.equal(change(1,1.1999999,20),0);
assert.equal(change(0,0,20),0);
assert.equal(change(0,1,20),1);
assert.equal(change(1,1,1e-14),0);
for(const prefix of ['Скважина','Скважина №','неcкв','скважина без номера','wellness','Скважина 5, скважина 6']){
 assert.equal(calc('smart',[[prefix+', дебит жидкости 120 м³/сут, обводнённость 85%, плотность нефти 850 кг/м³']]).rows.length,0,prefix);
}
assert.equal(calc('smart',[['скв. № 125А, дебит жидкости 120,5 м³/сут, обводнённость 85%, плотность нефти 850 кг/м³']]).rows[0][1],'125А');
console.log('Threshold and well identifier checks passed');
