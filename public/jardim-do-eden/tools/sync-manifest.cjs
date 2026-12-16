'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const json=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8'));
fs.writeFileSync(path.join(root,'assets-manifest.js'),'globalThis.EDEN_ASSET_MANIFEST = '+JSON.stringify(json)+';\n');
console.log('Manifesto de execução compacto e sincronizado.');
