'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=JSON.parse(read('assets-manifest.json'));
const js=vm.createContext({});vm.runInContext(read('assets-manifest.js'),js);
assert.deepEqual(JSON.parse(JSON.stringify(js.EDEN_ASSET_MANIFEST)),json);
console.log('PASS manifesto JSON e script clássico idênticos.');
const html=read('index.html'),css=read('style.css');
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
const scripts=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(scripts,['assets-manifest.js','assets-loader.js','desafios-biblicos.js','education.js','script.js']);
for(const file of [...html.matchAll(/(?:src|href)="([^"]+)"/g),...css.matchAll(/url\("([^"]+)"\)/g)].map(m=>m[1])){
 assert.ok(!/^(?:https?:|\/\/|data:)/.test(file),file);assert.ok(fs.existsSync(path.join(root,file)),file);
}
console.log('PASS referências locais de HTML/CSS, IDs únicos e ordem dos scripts.');
for(const a of [...json.assets,...json.atlases]){
 const p=path.join(root,a.path),raw=fs.readFileSync(p);
 assert.equal(raw.subarray(0,4).toString(),'RIFF');assert.equal(raw.subarray(8,12).toString(),'WEBP');
}
for(const atlas of json.atlases){
 const frames=Object.values(atlas.frames);
 for(const f of frames){
  assert.ok(f.x>=0&&f.y>=0&&f.width>0&&f.height>0);
  assert.ok(f.x+f.width<=atlas.width&&f.y+f.height<=atlas.height);
 }
}
for(const animation of Object.values(json.animations)){
 const atlas=json.atlases.find(a=>a.id===animation.atlas);
 assert.ok(atlas&&animation.frames.every(f=>atlas.frames[f]));
}
console.log('PASS assinaturas WebP, dimensões declaradas de atlas e quadros de animação.');
assert.match(css,/aspect-ratio:\s*9\s*\/\s*16/);
assert.match(css,/position:fixed; inset:0/);
assert.match(css,/orientation:landscape/);
assert.match(css,/prefers-reduced-motion/);
assert.match(css,/touch-action:none/);assert.match(css,/touch-action:pan-y/);
console.log('PASS presença de regras de orientação, modal, toque e movimento reduzido (análise estática, não renderização).');
console.log('4/4 testes de pacote aprovados.');
