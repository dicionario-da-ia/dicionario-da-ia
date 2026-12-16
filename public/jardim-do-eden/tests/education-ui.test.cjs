'use strict';
/* Exercita a integração JS com DOM/Canvas simulados. Não substitui teste em navegador real. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8'));
let clock=1000, rafQueue=[], active=null, headDraws=[], atlasDraws=[], audioVoices=0;
class E {
  constructor(tag='div',id=''){this.tag=tag;this.id=id;this.hidden=false;this.dataset={};this.style={};this.children=[];this.events=new Map();this.width=900;this.height=1600;this.textContent='';this.disabled=false;}
  addEventListener(name,cb){const arr=this.events.get(name)||[];arr.push(cb);this.events.set(name,arr);}
  emit(name,detail={}){for(const f of this.events.get(name)||[])f({preventDefault(){},cancelable:true,...detail});}
  setAttribute(k,v){this[k]=v;}
  append(...els){this.children.push(...els);}
  replaceChildren(...els){this.children=els;}
  querySelector(q){return this.querySelectorAll(q)[0]||null;}
  querySelectorAll(q){
    const out=[];const match=e=>q[0]==='.'?(e.className||'').split(/\s+/).includes(q.slice(1)):e.tag===q;
    const visit=e=>{for(const c of e.children){if(match(c))out.push(c);visit(c);}};visit(this);return out;
  }
  get lastElementChild(){return this.children.at(-1)||null;}
  focus(){active=this;}
  getBoundingClientRect(){return {width:390,height:693.333};}
  setPointerCapture(){}
  releasePointerCapture(){}
  getContext(){return context2d;}
}
let tx=0,ty=0;
const context2d=new Proxy({}, {get(_,p){
 if(p==='translate')return (x,y)=>{tx=x;ty=y;};
 if(p==='drawImage')return (image,...args)=>{if(image?.id?.startsWith('snake.head_'))headDraws.push({x:tx,y:ty,id:image.id});};
 return ()=>{};
},set(){return true;}});
const ids=['gameStage','gameCanvas','overlay','overlayTitle','overlayText','heroSnake','loadingMeter','loadingBar','roundSummary','summaryScore','summaryFruits','summaryLevel','dialogActions','keyboardHint','assetNotice','announcer','scoreValue','recordValue','fruitValue','levelValue','levelProgressFill','levelProgress','levelProgressLabel','pauseButton','soundButton','soundIcon','dialogSoundButton','dialogSoundIcon','dialogSoundLabel','educationOverlay','educationTitle','learningButton','learningHud'];
const nodes=new Map(ids.map(id=>[id,new E(id==='gameCanvas'?'canvas':'div',id)]));
const educationRoot=nodes.get('educationOverlay');
educationRoot.hidden=true;
const header=new E('header'),title=nodes.get('educationTitle'),close=new E('button'),body=new E('div');
title.className='education-title';close.className='education-close';body.className='education-body';header.append(title,close);educationRoot.append(header,body);
const doc=new E('document');doc.getElementById=id=>nodes.get(id);doc.createElement=tag=>new E(tag);
doc.body=new E('body');doc.hidden=false;Object.defineProperty(doc,'activeElement',{get:()=>active});
class LoaderStub{load(id){return Promise.resolve({id});}loadAtlas(){return Promise.resolve({});}drawFrameSync(ctx,id,index){atlasDraws.push({id,index});if(id.startsWith('feeding.'))headDraws.push({x:tx,y:ty,id});}}
class Param{setValueAtTime(){}exponentialRampToValueAtTime(){}}
class Gain{constructor(){this.gain=new Param();}connect(){}disconnect(){}}
class AudioContextStub{
 constructor(){this.state='suspended';this.destination={};}
 get currentTime(){return clock/1000;}
 async resume(){this.state='running';}
 createGain(){return new Gain();}
 createOscillator(){return {frequency:new Param(),connect(){},disconnect(){},start(){audioVoices++;},stop(){}};}
}
const win=new E('window');const map=new Map();
const coincident=process.argv.includes('--coincident');
if(!coincident)map.set('eden_game_v1',JSON.stringify({version:1,stats:{totalFruits:4,bestScore:70}}));
const deterministicMath=Object.create(Math);deterministicMath.random=()=>0;
const sandbox={console,Math:deterministicMath,document:doc,EDEN_ASSET_MANIFEST:manifest,EdenAssetLoader:LoaderStub,AudioContext:AudioContextStub,performance:{now:()=>clock},requestAnimationFrame:cb=>{rafQueue.push(cb);return rafQueue.length;},devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener:win.addEventListener.bind(win),ResizeObserver:class{observe(){}},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}};
const context=vm.createContext(sandbox);for(const script of ['desafios-biblicos.js','education.js','script.js'])vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),context);
const node=id=>nodes.get(id);
function frame(ms){clock+=ms;const q=rafQueue;rafQueue=[];for(const cb of q)cb(clock);}
function button(cls,index=0){const b=body.querySelectorAll('.'+cls)[index];assert.ok(b,cls+' '+index);assert.equal(b.disabled,false);b.emit('click');}
function clickAction(i=0){const b=node('dialogActions').children[i];assert.ok(b);b.emit('click');}
function swipe(dx,dy){const c=node('gameCanvas');c.emit('pointerdown',{pointerId:1,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});c.emit('pointermove',{pointerId:1,clientX:100+dx,clientY:100+dy});c.emit('pointerup',{pointerId:1,clientX:100+dx,clientY:100+dy});}

(async()=>{
 await new Promise(resolve=>setImmediate(resolve));frame(1);
 const state=()=>node('gameStage').dataset.state;
 const progress=()=>JSON.parse(map.get('eden_game_v1')).learning;
 assert.equal(state(),'menu');
 if(coincident){
   clickAction();for(let i=0;i<4;i++)frame(180);swipe(0,50);frame(180);
   assert.equal(state(),'levelup');assert.deepEqual(progress().unlocked,['creation']);
   clickAction(1);assert.equal(state(),'education');assert.equal(title.textContent,'A bondade da criação');
   const before=node('scoreValue').textContent;frame(5000);
   button('education-button');button('answer-choice',0);assert.equal(title.textContent,'Resposta correta!');
   assert.equal(node('scoreValue').textContent,before);close.emit('click');assert.equal(state(),'levelup');clickAction();assert.equal(state(),'playing');
   console.log('PASS: descoberta simultânea ao nível, estudo opcional, retorno ao modal e retomada da partida.');
   return;
 }
 // Estudo livre no menu, sem fruta coletada na sessão. Redenção pode ser estudada antes do marco 30.
 clickAction(1);assert.equal(state(),'education');assert.equal(title.textContent,'Biblioteca bíblica');
 assert.equal(body.querySelectorAll('.lesson-row').length,6);
 button('lesson-row',5);assert.equal(title.textContent,'A promessa de redenção');
 button('education-button');assert.equal(title.textContent,'Desafio bíblico');
 button('answer-choice',0);assert.equal(title.textContent,'Resposta correta!');
 assert.deepEqual(progress().completed,['redemption']);assert.deepEqual(progress().unlocked,[]);
 close.emit('click');assert.equal(state(),'menu');assert.equal(node('recordValue').textContent,'70');
 // A quinta fruta acumulada é a primeira da nova rodada, abre o cartão e pausa a simulação.
 clickAction();frame(180);assert.equal(state(),'education');assert.equal(title.textContent,'A bondade da criação');
 assert.equal(node('fruitValue').textContent,'1 fruta');const score=node('scoreValue').textContent;
 frame(1800);swipe(0,-50);doc.emit('keydown',{key:'ArrowUp'});assert.equal(node('scoreValue').textContent,score);
 button('education-button');button('answer-choice',1);assert.equal(title.textContent,'Vamos aprender juntos');
 assert.deepEqual(progress().completed,['redemption']);assert.equal(progress().attemptsByCard.creation,1);
 button('education-button');button('answer-choice',0);assert.equal(title.textContent,'Resposta correta!');
 assert.equal(progress().attemptsByCard.creation,2);assert.equal(node('learningHud').textContent,'2/6 estudados');
 close.emit('click');assert.equal(state(),'paused');frame(3000);assert.equal(node('scoreValue').textContent,score);
 clickAction();assert.equal(state(),'playing');
 for(let i=0;i<3;i++)frame(180);assert.equal(node('fruitValue').textContent,'4 frutas');swipe(0,50);frame(180);
 assert.equal(state(),'levelup');assert.equal(node('levelValue').textContent,'Nível 2');
 clickAction(1);assert.equal(state(),'education');close.emit('click');assert.equal(state(),'levelup');clickAction();assert.equal(state(),'playing');
 // Biblioteca acessível no HUD, fechar retorna à pausa; Escape navega de conteúdo à biblioteca.
 node('learningButton').emit('click');assert.equal(state(),'education');button('lesson-row',0);
 doc.emit('keydown',{key:'Escape'});assert.equal(title.textContent,'Biblioteca bíblica');
 doc.emit('keydown',{key:'Escape'});assert.equal(state(),'paused');
 // Reinício preserva aprendizagem; limpar é confirmação explícita.
 clickAction(1);clickAction();assert.equal(state(),'playing');assert.equal(node('levelValue').textContent,'Nível 1');assert.equal(node('learningHud').textContent,'2/6 estudados');
 frame(180);assert.equal(state(),'education');assert.equal(title.textContent,'A provisão divina');button('education-button',1);assert.equal(title.textContent,'Biblioteca bíblica');
 button('education-text-button');assert.equal(title.textContent,'Limpar aprendizagem?');button('education-button',1);assert.equal(progress().completed.length,2);
 button('education-text-button');button('education-button',0);assert.equal(progress().completed.length,0);assert.deepEqual(progress().unlocked,['creation','provision']);
 assert.equal(node('learningHud').textContent,'0/6 estudados');close.emit('click');assert.equal(state(),'paused');
 console.log('PASS: estudo livre, descoberta acumulada, feedback, pausa e tempo congelados, navegação, retomada, reinício e confirmação de limpeza.');
})().catch(e=>{console.error(e);process.exitCode=1;});
