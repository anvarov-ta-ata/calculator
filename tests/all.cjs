// node tests/all.cjs — run from the repository root.
const {execFileSync}=require('node:child_process');
for(const name of ['legacy','engineering','audit-inputs','power-twin','field','shift']){
 execFileSync(process.execPath,['tests/'+name+'.cjs'],{stdio:'inherit'});
}
