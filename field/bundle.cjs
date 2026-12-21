// Run from project root after editing field/*.js. No external dependencies.
const fs=require('node:fs');
let html=fs.readFileSync('index.html','utf8');
for(const name of ['core','tools','shift']){
 const src=fs.readFileSync('field/'+name+'.js','utf8');
 const start='/* ATA:'+name+' */\n',stop='/* /ATA:'+name+' */';
 if(html.split(start).length!==2||html.split(stop).length!==2||/<\/script/i.test(src))throw Error(name);
 const i=html.indexOf(start)+start.length,j=html.indexOf(stop,i);
 if(j<i)throw Error('Missing end marker');
 html=html.slice(0,i)+src+html.slice(j);
}
fs.writeFileSync('index.html',html);
