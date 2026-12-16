'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const commands=[
 ['tests/core.test.cjs'],['tests/media.test.cjs'],['tests/education.test.cjs'],
 ['tests/qa.test.cjs'],['tests/package.test.cjs'],
 ['tests/ui-smoke.test.cjs'],['tests/education-ui.test.cjs'],
 ['tests/education-ui.test.cjs','--coincident'],['tests/qa-ui.test.cjs'],
 ['tests/qa-ui.test.cjs','--fallback']
];
for(const args of commands){
 console.log('\n> node '+args.join(' '));
 const result=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});
 if(result.status!==0){console.error('Falha em '+args.join(' '));process.exit(result.status||1);}
}
console.log('\nTodos os testes automatizados locais foram aprovados.');
