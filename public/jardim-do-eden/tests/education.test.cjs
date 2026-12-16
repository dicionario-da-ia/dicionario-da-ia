'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {LearningEngine}=require('../education.js');
const {SaveStore,SnakeEngine}=require('../script.js');
const content=require('../desafios-biblicos.js');
const cases=[];
const test=(name,fn)=>cases.push([name,fn]);
function storage(seed){const map=new Map();if(seed)map.set('eden_game_v1',JSON.stringify(seed));return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};}
function create(s=storage()){const store=new SaveStore(s);return {store,model:new LearningEngine(store,content),storage:s};}
test('JSON autoritativo e JS local são idênticos; conteúdo completo, seis imagens e referências',()=>{
 const json=require('../desafios-biblicos.json');
 assert.deepEqual(content,json);
 assert.equal(content.questions.length,6);
 assert.equal(new Set(content.questions.map(c=>c.id)).size,6);
 content.questions.forEach((c,i)=>{
  assert.equal(c.threshold,(i+1)*5);assert.equal(c.choices.length,3);
  assert.ok(c.correct_index>=0&&c.correct_index<3);
  for(const k of ['reference','question','title','teaching','doctrine','feedback'])assert.ok(c[k].length>10);
  assert.equal(new Set(c.choices).size,3);assert.ok(fs.existsSync(path.join(__dirname,'..',c.art)));
 });
});
test('descobertas acumuladas a cada cinco frutas, inclusive em novas partidas',()=>{
 const {store,model}=create();
 for(let i=1;i<=30;i++){
  store.recordCollect(i*10,i%5+1);
  if(i%3===0)store.recordRound(i*10);
  assert.equal(model.syncDiscoveries().length,i%5===0?1:0);
  assert.equal(model.progress.discovered,Math.floor(i/5));
 }
 assert.equal(model.progress.completed,0);assert.equal(model.syncDiscoveries().length,0);
});
test('migração de partidas antigas calcula descobertas pelo total existente',()=>{
 const {model}=create(storage({version:1,stats:{totalFruits:17,bestScore:90}}));
 assert.equal(model.progress.discovered,3);
 assert.equal(model.progress.completed,0);
});
test('todos os conteúdos podem ser estudados sem frutas nem pontos',()=>{
 const {store,model}=create();
 for(const card of model.cards){
  assert.equal(model.isDiscovered(card.id),false);assert.equal(model.answer(card.id,card.correct_index).correct,true);
 }
 assert.deepEqual(model.progress,{discovered:0,completed:6,total:6});
 assert.equal(store.best,0);assert.equal(store.data.stats.totalFruits,0);
});
test('resposta incorreta registra tentativa, explica e não conclui; tentativa correta conclui',()=>{
 const {model}=create();const card=model.cards[0];
 const wrong=model.answer(card.id,(card.correct_index+1)%3);
 assert.equal(wrong.correct,false);assert.equal(wrong.correctChoice,card.choices[card.correct_index]);
 assert.equal(wrong.reference,card.reference);assert.ok(wrong.feedback);assert.equal(model.isCompleted(card.id),false);
 assert.equal(model.data.attemptsByCard[card.id],1);
 assert.equal(model.answer(card.id,card.correct_index).newlyCompleted,true);
 assert.equal(model.data.attemptsByCard[card.id],2);assert.equal(model.progress.completed,1);
});
test('revisão não duplica conclusão e permite errar sem perder conclusão',()=>{
 const {model}=create();const c=model.cards[1];
 model.answer(c.id,c.correct_index);assert.equal(model.answer(c.id,c.correct_index).newlyCompleted,false);
 model.answer(c.id,(c.correct_index+1)%3);assert.equal(model.progress.completed,1);assert.equal(model.data.attemptsByCard[c.id],3);
});
test('entrada inválida não altera tentativas nem conclusões',()=>{
 const {model}=create();for(const [id,n] of [['bad',0],['creation',-1],['creation',3],['creation',.5],['creation','0']])assert.equal(model.answer(id,n),null);
 assert.equal(model.progress.completed,0);assert.deepEqual(model.data.attemptsByCard,{});
});
test('persistência mantém respostas, tentativas e descobertas após reload',()=>{
 const {store,model,storage:s}=create();
 for(let i=0;i<10;i++)store.recordCollect(20);
 model.syncDiscoveries();model.answer('creation',0);model.answer('provision',0);
 const restored=create(s).model;
 assert.deepEqual(restored.progress,{discovered:2,completed:1,total:6});
 assert.equal(restored.data.attemptsByCard.provision,1);
});
test('estado corrompido e IDs desconhecidos são sanitizados',()=>{
 const {model}=create(storage({version:1,learning:{unlocked:['creation','creation','fake',null],completed:['provision','provision','fake'],attemptsByCard:{creation:2.5,provision:3,fall:-1,fake:10}}}));
 assert.deepEqual(model.data.unlocked,['creation']);assert.deepEqual(model.data.completed,['provision']);assert.deepEqual(model.data.attemptsByCard,{provision:3});
});
test('armazenamento ausente ou indisponível: aprendizagem funciona durante sessão',()=>{
 for(const storage of [null,{getItem(){throw Error()},setItem(){throw Error()}}]){
  const {model}=create(storage);assert.equal(model.answer('creation',0).correct,true);assert.equal(model.progress.completed,1);
 }
});
test('limpar respostas preserva descobertas, recordes e preferências',()=>{
 const {store,model,storage:s}=create();
 for(let i=0;i<5;i++)store.recordCollect(50,2);
 store.data.settings.soundEnabled=true;store.recordRound(50,2);
 model.syncDiscoveries();model.answer('creation',0);const stats={...store.data.stats};
 model.clearAnswers();assert.equal(model.progress.completed,0);assert.equal(model.progress.discovered,1);
 assert.deepEqual(store.data.stats,stats);assert.equal(store.data.settings.soundEnabled,true);assert.deepEqual(model.data.attemptsByCard,{});
 assert.equal(create(s).model.progress.completed,0);
});
test('pontuação, corpo e nível da partida permanecem independentes de respostas e revisão',()=>{
 const {store,model}=create();const game=new SnakeEngine();game.start();game.pause();
 const before=game.snapshot(),stats={...store.data.stats};
 model.answer('creation',2);model.answer('creation',0);model.clearAnswers();
 assert.deepEqual(game.snapshot(),before);assert.deepEqual(store.data.stats,stats);
});
test('conclusão dos seis temas e revisão não representam pontos ou condição espiritual',()=>{
 const {model,store}=create();let result;
 for(const c of model.cards)result=model.answer(c.id,c.correct_index);
 assert.equal(result.complete,true);assert.equal(model.progress.completed,6);assert.equal(store.data.stats.bestScore,0);
 assert.ok(model.getCard('redemption').doctrine.includes('não por mérito humano'));
 assert.ok(model.getCard('command').feedback.includes('não identifica o fruto'));
});
let failures=0;
for(const [n,f] of cases){try{f();console.log('PASS '+n);}catch(e){failures++;console.error('FAIL '+n+'\n'+e.stack);}}
console.log((cases.length-failures)+'/'+cases.length+' testes de aprendizagem aprovados');if(failures)process.exitCode=1;
