'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {SnakeEngine, FixedStepper, SaveStore, DIRECTIONS:D, DEFAULT_FRUITS, getLevelInfo, DEFAULT_LEVELS, DEFAULT_OBSTACLES} = require('../script.js');
const cases=[];
function test(name,fn){cases.push([name,fn]);}
function fresh(opts={}){const g=new SnakeEngine({random:()=>0,...opts});g.start();return g;}
function setBody(g,body,dir){g.body=body.map(([x,y])=>({x,y}));g.previousBody=g.body.map(p=>({...p}));g.direction={...dir};g.previousDirection={...dir};g.queued=[];}
test('estado inicial, grade 9×17, três segmentos, fruta válida',()=>{
 const g=new SnakeEngine({random:()=>0});assert.equal(g.state,'ready');assert.equal(g.cols,9);assert.equal(g.rows,17);assert.equal(g.body.length,3);assert.equal(g.score,0);
 assert.ok(g.inside(g.fruit));assert.ok(!g.body.some(p=>p.x===g.fruit.x&&p.y===g.fruit.y));
});
test('start e movimento automático uma célula',()=>{
 const g=fresh();const x=g.body[0].x,y=g.body[0].y;
 g.fruit={x:0,y:0,id:'fruit.apple',points:10};
 assert.equal(g.step().type,'move');assert.deepEqual(g.body[0],{x:x+1,y});assert.equal(g.body.length,3);
 assert.deepEqual(g.previousBody[0],{x,y});
});
test('bloqueia reversão, direção igual e vetor inválido',()=>{
 const g=fresh();assert.equal(g.enqueue(D.LEFT),false);assert.equal(g.enqueue(D.RIGHT),false);assert.equal(g.enqueue({x:1,y:1}),false);
 assert.equal(g.enqueue(D.UP),true);assert.equal(g.enqueue(D.DOWN),false);
});
test('fila de dois giros rápidos, um por passo',()=>{
 const g=fresh();assert.equal(g.enqueue(D.UP),true);assert.equal(g.enqueue(D.LEFT),true);assert.equal(g.enqueue(D.DOWN),false);
 const h={...g.body[0]};g.step();assert.deepEqual(g.body[0],{x:h.x,y:h.y-1});g.step();assert.deepEqual(g.body[0],{x:h.x-1,y:h.y-1});
});
test('oito frutas: pontos, crescimento e nova fruta desocupada',()=>{
 for(const f of DEFAULT_FRUITS){const g=fresh();const p=g.body[0];g.fruit={x:p.x+1,y:p.y,...f};const ev=g.step();assert.equal(ev.type,'collect');assert.equal(g.score,f.points);assert.equal(g.collected,1);assert.equal(g.body.length,4);assert.ok(!g.body.some(p=>p.x===g.fruit.x&&p.y===g.fruit.y));}
});
test('a cauda pode liberar sua célula no mesmo movimento',()=>{
 const g=fresh();setBody(g,[[2,2],[2,3],[1,3],[1,2]],D.UP);g.fruit={x:4,y:4,id:'fruit.apple',points:10};
 assert.equal(g.enqueue(D.LEFT),true);assert.equal(g.step().type,'move');assert.deepEqual(g.body[0],{x:1,y:2});assert.equal(g.body.length,4);
});
test('entrada na célula da cauda é proibida quando há crescimento',()=>{
 const g=fresh();setBody(g,[[2,2],[2,3],[1,3],[1,2]],D.UP);g.fruit={x:1,y:2,id:'fruit.apple',points:10};
 g.enqueue(D.LEFT);assert.deepEqual(g.step(),{type:'collision',reason:'self'});
});
test('colisão com corpo',()=>{
 const g=fresh();setBody(g,[[2,2],[2,3],[1,3],[1,2],[1,1]],D.UP);g.fruit={x:4,y:4,id:'fruit.apple',points:10};
 g.enqueue(D.LEFT);assert.equal(g.step().reason,'self');assert.equal(g.state,'gameover');
});
test('colisão com parede encerra rodada sem alterar células',()=>{
 const g=fresh();setBody(g,[[8,8],[7,8],[6,8]],D.RIGHT);const b=g.snapshot().body;
 assert.equal(g.step().reason,'wall');assert.equal(g.state,'gameover');assert.deepEqual(g.body,b);assert.equal(g.step().type,'ignored');
});
test('colisão com obstáculo suportada no núcleo',()=>{
 const g=fresh();let h=g.body[0];g.obstacles.add((h.x+1)+','+h.y);assert.equal(g.step().reason,'obstacle');
});
test('pausa ignora movimento e input, retoma corretamente',()=>{
 const g=fresh();g.enqueue(D.UP);const b=g.snapshot().body;assert.equal(g.pause(),true);assert.equal(g.queued.length,0);assert.equal(g.step().type,'ignored');assert.equal(g.enqueue(D.DOWN),false);assert.equal(g.resume(),true);g.step();assert.notDeepEqual(g.body,b);
});
test('reinício limpa estado da rodada e fila',()=>{
 const g=fresh();let h=g.body[0];g.fruit={x:h.x+1,y:h.y,id:'fruit.pear',points:10};g.step();g.enqueue(D.UP);g.reset();assert.equal(g.state,'ready');assert.equal(g.score,0);assert.equal(g.collected,0);assert.equal(g.body.length,3);assert.equal(g.queued.length,0);
});
test('spawn nunca escolhe obstáculo nem segmento ocupado',()=>{
 const g=fresh();for(let x=0;x<g.cols;x++)g.obstacles.add(x+',0');
 for(let i=0;i<100;i++){const f=g.spawnFruit();assert.ok(f);assert.equal(g.obstacles.has(f.x+','+f.y),false);assert.ok(!g.body.some(p=>p.x===f.x&&p.y===f.y));}
});
test('spawn preserva alcançabilidade da posição',()=>{
 const g=fresh();for(let y=0;y<g.rows;y++)g.obstacles.add('6,'+y);
 for(const p of g.freeReachableCells())assert.ok(p.x<6);
});
test('tabuleiro sem célula disponível conclui ao coletar a última',()=>{
 const g=fresh({columns:3,rows:3});setBody(g,[[1,0],[0,0],[0,1],[1,1],[1,2],[0,2]],D.RIGHT);
 g.obstacles.add('2,1');g.obstacles.add('2,2');
 g.fruit={x:2,y:0,id:'fruit.apple',points:10};
 const ev=g.step();assert.equal(ev.complete,true);assert.equal(g.state,'complete');assert.equal(g.fruit,null);assert.equal(g.score,10);
});
test('passo fixo, interpolação e limite de recuperação',()=>{
 const s=new FixedStepper(180,5);let n=0;s.advance(90,()=>{n++});assert.equal(n,0);assert.equal(s.alpha,.5);s.advance(90,()=>{n++});assert.equal(n,1);assert.equal(s.alpha,0);s.advance(5000,()=>{n++});assert.equal(n,6);assert.equal(s.alpha,0);
});
test('passo fixo interrompe após condição terminal',()=>{
 const s=new FixedStepper(180,5);let n=0;s.advance(800,()=>{n++;return false;});assert.equal(n,1);assert.equal(s.alpha,0);
});
test('persistência preserva recorde, frutas e aprendizagem',()=>{
 const m=new Map(),store={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};const s=new SaveStore(store);s.data.learning.unlocked.push('creation');s.recordCollect(10);s.recordRound(10);s.recordCollect(5);const t=new SaveStore(store);assert.equal(t.best,10);assert.equal(t.data.stats.totalFruits,2);assert.equal(t.data.stats.roundsPlayed,1);assert.deepEqual(t.data.learning.unlocked,['creation']);
});
test('localStorage inacessível e JSON inválido não bloqueiam partida',()=>{
 const s=new SaveStore({getItem(){throw Error()},setItem(){throw Error()}});s.recordCollect(20);assert.equal(s.best,20);assert.equal(s.save(),false);const bad=new SaveStore({getItem:()=>'{inválido',setItem:()=>{}});assert.equal(bad.best,0);
});
test('manifesto e arquivos dos assets são coerentes',()=>{
 const root=path.resolve(__dirname,'..');const m=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8'));
 assert.equal(m.assets.length,86);assert.equal(m.board.grid.columns,9);assert.equal(m.board.grid.rows,17);
 for(const a of m.assets)assert.ok(fs.existsSync(path.join(root,a.path)),a.path);
 for(const a of m.atlases)assert.ok(fs.existsSync(path.join(root,a.path)),a.path);
 assert.equal(m.assets.filter(a=>a.role==='collectible').length,8);
});
test('estresse determinístico: cem rodadas, invariantes de posições, score e ocupação',()=>{
 let seed=6869;const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 for(let round=0;round<100;round++){
  const g=fresh({random:rng});
  for(let i=0;i<500&&g.state==='playing';i++){
   if(rng()<.35)g.enqueue(Object.values(D)[Math.floor(rng()*4)]);
   const priorLength=g.body.length,priorScore=g.score;
   const ev=g.step();
   if(ev.type==='collect'){assert.equal(g.body.length,priorLength+1);assert.equal(g.score,priorScore+ev.fruit.points);}
   else{assert.equal(g.body.length,priorLength);assert.equal(g.score,priorScore);}
   assert.equal(new Set(g.body.map(p=>p.x+','+p.y)).size,g.body.length);
   assert.ok(g.body.every(p=>g.inside(p)));
   if(g.fruit){assert.ok(g.inside(g.fruit));assert.ok(!g.body.some(p=>p.x===g.fruit.x&&p.y===g.fruit.y));}
  }
 }
});
test('cinco níveis: limiares, intervalos e barra de progresso',()=>{
 const expected=[[0,1,180,0],[4,1,180,0],[5,2,155,1],[9,2,155,1],[10,3,135,2],[19,3,135,2],[20,4,115,3],[29,4,115,3],[30,5,90,4],[100,5,90,4]];
 for(const [collected,level,tick,max] of expected){const info=getLevelInfo(collected);assert.equal(info.level,level);assert.equal(info.tickMs,tick);assert.equal(info.maxObstacles,max);assert.ok(info.progress>=0&&info.progress<=1);}
 assert.equal(getLevelInfo(4).progress,.8);assert.equal(getLevelInfo(30).progress,1);assert.equal(getLevelInfo(30).remaining,0);assert.equal(getLevelInfo(30).nextLevel,null);
});
test('coleta no limiar dispara evento de nível, velocidade e nova fruta segura',()=>{
 const g=fresh();g.collected=4;const h=g.body[0];g.fruit={x:h.x+1,y:h.y,id:'fruit.apple',points:10};const ev=g.step();
 assert.equal(ev.type,'collect');assert.equal(g.collected,5);assert.equal(g.level,2);assert.equal(g.tickMs,155);assert.equal(ev.levelUp.from,1);assert.equal(ev.levelUp.to,2);assert.equal(ev.levelUp.added.length,1);
 assert.equal(g.obstacleObjects.length,1);assert.ok(g.fruit&&!g.obstacles.has(g.fruit.x+','+g.fruit.y));
 assert.ok(g.freeReachableCells().some(p=>p.x===g.fruit.x&&p.y===g.fruit.y));
});
test('transição dos níveis adiciona até quatro objetos mantendo área conectada, sem sobreposições',()=>{
 let seed=281; const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 for(let trial=0;trial<12;trial++){
  const g=fresh({random:rng});g.fruit=null;
  for(const threshold of [5,10,20,30]){
   g.collected=threshold;const event=g.updateProgression();assert.ok(event);assert.equal(g.level,event.to);
   assert.equal(g.obstacleObjects.length,event.maxObstacles);
   const cells=g.obstacleObjects.flatMap(o=>g.obstacleFootprint(o));const set=new Set(cells.map(p=>p.x+','+p.y));
   assert.equal(set.size,cells.length);assert.equal(set.size,g.obstacles.size);
   assert.ok(cells.every(p=>g.inside(p)&&!g.body.some(b=>p.x===b.x&&p.y===b.y)&&Math.abs(p.x-g.body[0].x)+Math.abs(p.y-g.body[0].y)>=3));
   assert.equal(g.floodCells(g.body[0],g.obstacles).length,g.cols*g.rows-g.obstacles.size);
   const f=g.spawnFruit();assert.ok(f);assert.ok(!g.obstacles.has(f.x+','+f.y));
  }
 }
});
test('obstáculos não sobrepõem corpo, fruta, obstáculos ou vizinhança imediata da cabeça',()=>{
 const g=fresh();g.fruit={x:0,y:0,id:'fruit.apple',points:10};g.obstacles.add('8,16');
 const h=g.body[0];
 for(const [x,y] of [[0,0],[8,16],[h.x,h.y],[h.x+1,h.y],[h.x+2,h.y]])assert.equal(g.obstaclePlacementSafe({x,y,width:1,height:1}),false);
 assert.equal(g.obstaclePlacementSafe({x:-1,y:0,width:1,height:1}),false);
 assert.equal(g.obstaclePlacementSafe({x:8,y:16,width:2,height:2}),false);
});
test('rejeita criação de uma barreira que divide o tabuleiro',()=>{
 const g=fresh({columns:7,rows:5});setBody(g,[[1,0],[0,0],[0,1]],D.RIGHT);g.fruit=null;
 for(const y of [0,1,3,4])g.obstacles.add('3,'+y);
 assert.equal(g.obstaclePlacementSafe({x:3,y:2,width:1,height:1}),false);
 assert.equal(g.floodCells(g.body[0],g.obstacles).length,31);
});
test('se nenhuma posição é segura, pula obstáculo sem travar e mantém velocidade do nível',()=>{
 const g=fresh({columns:3,rows:3});setBody(g,[[1,1],[0,1],[0,0]],D.RIGHT);g.fruit=null;
 const before=new Set(g.obstacles);g.collected=5;const event=g.updateProgression();
 assert.equal(event.to,2);assert.equal(g.tickMs,155);assert.equal(event.added.length,0);assert.deepEqual(g.obstacles,before);
 assert.ok(g.spawnFruit());
});
test('não insere novos obstáculos fora de uma transição de nível',()=>{
 const g=fresh();g.collected=5;g.fruit=null;g.updateProgression();const count=g.obstacleObjects.length;
 g.collected=6;assert.equal(g.updateProgression(),null);assert.equal(g.obstacleObjects.length,count);
});
test('colisão lógica cobre todas as células de um obstáculo maior',()=>{
 const g=fresh();setBody(g,[[2,3],[1,3],[0,3]],D.RIGHT);g.fruit={x:0,y:0,id:'fruit.apple',points:10};
 const o={x:3,y:2,width:2,height:2};for(const p of g.obstacleFootprint(o))g.obstacles.add(p.x+','+p.y);
 assert.equal(g.step().reason,'obstacle');assert.equal(g.state,'gameover');
});
test('reset volta ao primeiro nível, tempo e mapa sem obstáculos; passo fixo muda intervalo sem acumular atraso',()=>{
 const g=fresh();g.collected=30;g.fruit=null;g.updateProgression();assert.equal(g.level,5);
 g.reset();assert.equal(g.level,1);assert.equal(g.tickMs,180);assert.equal(g.obstacles.size,0);assert.equal(g.obstacleObjects.length,0);
 const s=new FixedStepper(180);s.advance(90,()=>{});s.setInterval(155);assert.equal(s.interval,155);assert.equal(s.alpha,0);let n=0;s.advance(154,()=>n++);assert.equal(n,0);s.advance(1,()=>n++);assert.equal(n,1);
});
test('migração de armazenamento preserva progresso e inclui melhor nível',()=>{
 const m=new Map([['eden_game_v1',JSON.stringify({version:1,stats:{bestScore:50,totalFruits:4,roundsPlayed:1},learning:{unlocked:['creation'],completed:[]}})]]);
 const store={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};
 const s=new SaveStore(store);assert.equal(s.highestLevel,1);s.recordCollect(60,2);s.recordRound(60,2);
 const t=new SaveStore(store);assert.equal(t.highestLevel,2);assert.equal(t.best,60);assert.equal(t.data.stats.totalFruits,5);assert.deepEqual(t.data.learning.unlocked,['creation']);
});
test('partida simulada completa alcança 30 coletas, nível 5 e quatro obstáculos',()=>{
 let seed=1;const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};const g=fresh({random:rng}),ds=Object.values(D),k=p=>p.x+','+p.y;
 function route(){
  const head=g.body[0],goal=g.fruit,blocked=new Set([...g.obstacles,...g.body.slice(1).map(k)]),q=[{p:head,first:null}],seen=new Set([k(head)]);
  if(!goal)return null;
  for(let i=0;i<q.length;i++){
   const {p,first}=q[i];if(p.x===goal.x&&p.y===goal.y)return first;
   for(const d of ds){const n={x:p.x+d.x,y:p.y+d.y};if(!g.inside(n)||seen.has(k(n))||blocked.has(k(n)))continue;seen.add(k(n));q.push({p:n,first:first||d});}
  }
  for(const d of ds){if(d.x===-g.direction.x&&d.y===-g.direction.y)continue;const n={x:head.x+d.x,y:head.y+d.y};if(g.inside(n)&&!g.obstacles.has(k(n))&&!g.body.slice(0,-1).some(p=>k(p)===k(n)))return d;}
  return null;
 }
 const transitions=[];let steps=0;
 for(;steps<3000&&g.state==='playing'&&g.level<5;steps++){
  const d=route();assert.ok(d,'Sem rota');g.enqueue(d);const ev=g.step();if(ev.levelUp)transitions.push(ev.levelUp.to);
 }
 assert.equal(g.level,5);assert.equal(g.collected,30);assert.equal(g.obstacleObjects.length,4);assert.equal(g.body.length,33);
 assert.deepEqual(transitions,[2,3,4,5]);assert.ok(steps<3000);
});
let failures=0;
for(const [name,fn] of cases){try{fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+'\n'+e.stack);}}
console.log((cases.length-failures)+'/'+cases.length+' testes aprovados');if(failures)process.exitCode=1;
