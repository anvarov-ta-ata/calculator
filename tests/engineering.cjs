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
