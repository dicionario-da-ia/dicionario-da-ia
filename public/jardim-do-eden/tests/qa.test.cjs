'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {SnakeEngine,FixedStepper,FramePump,backingSize,bendAngle,MAX_CANVAS_PIXELS,SaveStore,DIRECTIONS}=require('../script.js');
const {LearningEngine}=require('../education.js');
const content=require('../desafios-biblicos.js');
const {EdenAssetLoader}=require('../assets-loader.js');
const manifest=require('../assets-manifest.json');
const cases=[];
const test=(name,fn)=>cases.push([name,fn]);
test('agendador não mantém RAF em menus e elimina requisições duplicadas',()=>{
 const queue=[];let active=false,work=0;
 const pump=new FramePump(cb=>queue.push(cb),()=>{work++;},()=>active);
 assert.equal(pump.request(),true);assert.equal(pump.request(),false);assert.equal(queue.length,1);
 queue.shift()(0);assert.equal(work,1);assert.equal(queue.length,0);
 active=true;pump.request();for(let i=0;i<100;i++){assert.equal(queue.length,1);queue.shift()(i*16);}
 active=false;queue.shift()(1600);assert.equal(queue.length,0);assert.equal(pump.pending,false);
});
test('mudanças de estado dentro do RAF não criam loops concorrentes',()=>{
 const queue=[];let active=true,work=0,pump;
 pump=new FramePump(cb=>queue.push(cb),()=>{work++;assert.equal(pump.request(),false);if(work===2)active=false;},()=>active);
 pump.request();queue.shift()(0);queue.shift()(16);assert.equal(queue.length,0);assert.equal(work,2);
});
test('limite de pixels de Canvas preserva proporção em mobile, tablet e desktop',()=>{
 const sizes=[[320,568,2],[390,844,3],[430,932,3],[768,1024,2],[1366,768,1],[1920,1080,2],[568,320,2],[844,390,3],[3840,2160,3]];
 for(const [vw,vh,dpr] of sizes){
  const w=Math.min(vw,vh*9/16,562.5),h=w*16/9;
  const px=backingSize(w,h,dpr);assert.ok(px.width>0&&px.height>0);assert.ok(px.width*px.height<=MAX_CANVAS_PIXELS);
  assert.ok(Math.abs(px.width/px.height-9/16)<.003);
  assert.ok(px.width<=w*2&&px.height<=h*2);
 }
 assert.deepEqual(backingSize(0,0,NaN),{width:1,height:1});
 assert.ok(backingSize(100000000,1,99).width<=4096);
 assert.ok(backingSize(2000,2000,2,1234).width*backingSize(2000,2000,2,1234).height<=1234);
});
test('ângulos de curvas em ambos os sentidos, sem alocações de conjuntos por segmento',()=>{
 const b={x:0,y:0},L={x:-1,y:0},R={x:1,y:0},U={x:0,y:-1},D={x:0,y:1};
 for(const [a,c,angle] of [[L,D,0],[U,L,Math.PI/2],[R,U,Math.PI],[D,R,Math.PI*1.5],[L,R,null],[U,D,null]]){
  assert.equal(bendAngle(a,b,c),angle);assert.equal(bendAngle(c,b,a),angle);
 }
});
test('persistência limita contadores corrompidos e nível a valores válidos',()=>{
 const raw={version:1,stats:{bestScore:1e100,totalFruits:1e100,roundsPlayed:1e100,highestLevel:99},settings:{soundEnabled:'true',reducedMotion:true}};
 const store=new SaveStore({getItem:()=>JSON.stringify(raw),setItem(){}});
 assert.equal(store.best,Number.MAX_SAFE_INTEGER);assert.equal(store.highestLevel,5);
 store.recordCollect(10);store.recordRound(10);
 assert.equal(store.data.stats.totalFruits,Number.MAX_SAFE_INTEGER);assert.equal(store.data.stats.roundsPlayed,Number.MAX_SAFE_INTEGER);
 assert.equal(store.data.settings.soundEnabled,false);assert.equal(store.data.settings.reducedMotion,true);
});
test('loader compartilha a mesma promessa, carrega uma única imagem e reutiliza o cache',async()=>{
 const prev=global.Image;let count=0;
 global.Image=class{constructor(){count++;}set src(v){this.url=v;queueMicrotask(()=>this.onload?.());}};
 try{
  const loader=new EdenAssetLoader('',manifest,100);
  const a=loader.load('fruit.apple'),b=loader.load('fruit.apple');assert.equal(a,b);
  const img=await a;assert.equal(await loader.load('fruit.apple'),img);assert.equal(count,1);
 }finally{global.Image=prev;}
});
test('loader expira imagem sem resposta, limpa cache e permite recuperação',async()=>{
 const prev=global.Image;let fail=true;
 global.Image=class{set src(v){if(!fail)queueMicrotask(()=>this.onload?.());}};
 try{
  const loader=new EdenAssetLoader('',manifest,100);
  await assert.rejects(loader.load('fruit.apple'),/Tempo limite/);
  assert.equal(loader.cache.size,0);assert.equal(loader.loaded.size,0);
  fail=false;await loader.load('fruit.apple');assert.equal(loader.loaded.size,1);
 }finally{global.Image=prev;}
});
test('loader reage a falha imediata e impede que callback tardio substitua recurso',async()=>{
 const prev=global.Image;let stale,good=false;
 global.Image=class{set src(v){const onload=this.onload;queueMicrotask(()=>{if(good)onload();else{stale=onload;this.onerror?.();}});}};
 try{
  const loader=new EdenAssetLoader('',manifest,100);
  await assert.rejects(loader.load('fruit.apple'),/Não foi possível/);assert.equal(loader.loaded.size,0);
  good=true;const img=await loader.load('fruit.apple');stale();
  assert.equal(loader.loaded.get(manifest.assets.find(a=>a.id==='fruit.apple').path),img);
 }finally{global.Image=prev;}
});
test('regra de tempo fixo mantém velocidade em cadências variadas de renderização',()=>{
 const interval=135;
 for(const frame of [8,16,33,100]){
  let steps=0,elapsed=0;const s=new FixedStepper(interval,5);
  while(elapsed<60000){const dt=Math.min(frame,60000-elapsed);elapsed+=dt;s.advance(dt,()=>steps++);}
  assert.equal(steps,Math.floor(60000/interval));
 }
});
test('estresse lógico integrado por mais de 10 minutos virtuais, com progresso de jogo e estudo',()=>{
 let seed=1;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const game=new SnakeEngine({random:rng}),save=new SaveStore(null),learn=new LearningEngine(save,content);
 const ds=Object.values(DIRECTIONS),k=p=>p.x+','+p.y;let elapsed=0,rounds=0,steps=0,maxLevel=1;
 const visitedLevels=new Set([1]);game.start();
 function route(){
  const h=game.body[0],goal=game.fruit,blocked=new Set([...game.obstacles,...game.body.slice(1).map(k)]),q=[{p:h,first:null}],seen=new Set([k(h)]);
  if(!goal)return null;
  for(let i=0;i<q.length;i++){
   const {p,first}=q[i];if(p.x===goal.x&&p.y===goal.y)return first;
   for(const d of ds){const n={x:p.x+d.x,y:p.y+d.y};if(!game.inside(n)||seen.has(k(n))||blocked.has(k(n)))continue;seen.add(k(n));q.push({p:n,first:first||d});}
  }
  return ds.find(d=>{const n={x:h.x+d.x,y:h.y+d.y};return !(d.x===-game.direction.x&&d.y===-game.direction.y)&&game.inside(n)&&!game.obstacles.has(k(n))&&!game.body.slice(0,-1).some(p=>k(p)===k(n));})||null;
 }
 while(elapsed<600000){
  elapsed+=game.tickMs;steps++;
  const d=route();if(d)game.enqueue(d);const ev=game.step();
  if(ev.type==='collect'){
   save.recordCollect(game.score,game.level);maxLevel=Math.max(maxLevel,game.level);visitedLevels.add(game.level);
   for(const card of learn.syncDiscoveries()){
    const before=game.snapshot(),stats={...save.data.stats};
    assert.equal(learn.answer(card.id,(card.correct_index+1)%3).correct,false);
    assert.equal(learn.answer(card.id,card.correct_index).correct,true);
    assert.deepEqual(game.snapshot(),before);assert.deepEqual(save.data.stats,stats);
   }
  }
  assert.equal(new Set(game.body.map(k)).size,game.body.length);assert.ok(game.body.every(p=>game.inside(p)&&!game.obstacles.has(k(p))));
  if(game.fruit){assert.ok(!game.obstacles.has(k(game.fruit)));assert.ok(!game.body.some(p=>k(p)===k(game.fruit)));}
  if(game.state==='gameover'||game.state==='complete'){save.recordRound(game.score,game.level);rounds++;game.reset();game.start();}
 }
 assert.ok(elapsed>=600000&&steps>3000);assert.ok(rounds>0);assert.equal(maxLevel,5);
 assert.equal(learn.progress.completed,6);assert.equal(learn.progress.discovered,6);assert.ok(save.data.stats.totalFruits>=30);
 console.log('  Tempo virtual: '+(elapsed/1000).toFixed(1)+' s; '+steps+' passos; '+rounds+' rodadas encerradas; '+save.data.stats.totalFruits+' frutas; níveis '+[...visitedLevels].join(', ')+'; 6 temas concluídos.');
});
(async()=>{let failures=0;for(const [name,fn] of cases){try{await fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+'\n'+e.stack);}}console.log((cases.length-failures)+'/'+cases.length+' testes de QA aprovados');if(failures)process.exitCode=1;})();
