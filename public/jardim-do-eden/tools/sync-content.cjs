'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const json=JSON.parse(fs.readFileSync(path.join(root,'desafios-biblicos.json'),'utf8'));
fs.writeFileSync(path.join(root,'desafios-biblicos.js'),
  '(function(global){\n  "use strict";\n  const content = '+JSON.stringify(json,null,2)+';\n  if(typeof module!=="undefined"&&module.exports)module.exports=content;\n  global.EDEN_LEARNING_CONTENT=content;\n})(typeof globalThis!=="undefined"?globalThis:this);\n');
console.log('Conteúdo sincronizado.');
