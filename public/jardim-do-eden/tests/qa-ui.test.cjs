'use strict';
/* Exercita a integração JS com DOM/Canvas simulados. Não substitui teste em navegador real. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8'));
let clock=1000, rafQueue=[], active=null, headDraws=[], atlasDraws=[], audioVoices=0,backgroundDraws=0,releases=0;
let viewport={width:390,height:693.333};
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
  getBoundingClientRect(){return viewport;}
  setPointerCapture(){}
  releasePointerCapture(){releases++;}
  getContext(){return context2d;}
}
let tx=0,ty=0;
const context2d=new Proxy({}, {get(_,p){
 if(p==='translate')return (x,y)=>{tx=x;ty=y;};
 if(p==='drawImage')return (image,...args)=>{if(image?.id==='background.eden_mobile')backgroundDraws++;if(image?.id?.startsWith('snake.head_'))headDraws.push({x:tx,y:ty,id:image.id});};
 return ()=>{};
},set(){return true;}});
const ids=['gameStage','gameHud','gameFooter','gameCanvas','overlay','overlayTitle','overlayText','heroSnake','loadingMeter','loadingBar','roundSummary','summaryScore','summaryFruits','summaryLevel','dialogActions','keyboardHint','assetNotice','announcer','scoreValue','recordValue','fruitValue','levelValue','levelProgressFill','levelProgress','levelProgressLabel','pauseButton','soundButton','soundIcon','dialogSoundButton','dialogSoundIcon','dialogSoundLabel','educationOverlay','educationTitle','learningButton','learningHud'];
const nodes=new Map(ids.map(id=>[id,new E(id==='gameCanvas'?'canvas':id.endsWith('Button')?'button':'div',id)]));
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
const fail=process.argv.includes('--fallback');
const motion=new E('mediaQuery');motion.matches=false;
const deterministicMath=Object.create(Math);deterministicMath.random=()=>0;
const sandbox={console,Math:deterministicMath,document:doc,EDEN_ASSET_MANIFEST:fail?undefined:manifest,EdenAssetLoader:fail?class{constructor(){throw Error('manifesto ausente');}}:LoaderStub,AudioContext:AudioContextStub,performance:{now:()=>clock},requestAnimationFrame:cb=>{rafQueue.push(cb);return rafQueue.length;},devicePixelRatio:1,matchMedia:()=>motion,addEventListener:win.addEventListener.bind(win),ResizeObserver:class{observe(){}},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}};
const context=vm.createContext(sandbox);for(const script of ['desafios-biblicos.js','education.js','script.js'])vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),context);
const node=id=>nodes.get(id);
function frame(ms){clock+=ms;const q=rafQueue;rafQueue=[];for(const cb of q)cb(clock);}
function button(cls,index=0){const b=body.querySelectorAll('.'+cls)[index];assert.ok(b,cls+' '+index);assert.equal(b.disabled,false);b.emit('click');}
function clickAction(i=0){const b=node('dialogActions').children[i];assert.ok(b);b.emit('click');}
function swipe(dx,dy){const c=node('gameCanvas');c.emit('pointerdown',{pointerId:1,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});c.emit('pointermove',{pointerId:1,clientX:100+dx,clientY:100+dy});c.emit('pointerup',{pointerId:1,clientX:100+dx,clientY:100+dy});}


(async()=>{
 await new Promise(resolve=>setImmediate(resolve));frame(1);
 const state=()=>node('gameStage').dataset.state;
 const settings=()=>JSON.parse(map.get('eden_game_v1')).settings;
 assert.equal(state(),'menu');assert.equal(rafQueue.length,0);assert.equal(node('gameHud').inert,true);
 if(fail){
  assert.equal(node('assetNotice').hidden,false);assert.equal(node('loadingMeter').hidden,true);
  clickAction();frame(180);assert.equal(state(),'playing');assert.equal(node('fruitValue').textContent,'1 fruta');
  node('learningButton').emit('click');assert.equal(state(),'education');assert.equal(body.querySelectorAll('.lesson-row').length,6);
  close.emit('click');assert.equal(state(),'paused');console.log('PASS: manifesto/loader ausente, fallback gráfico, jogo e estudo operacionais.');return;
 }
 assert.equal(backgroundDraws,1);
 frame(60000);assert.equal(rafQueue.length,0);assert.equal(backgroundDraws,1);
 // A configuração persiste, atualiza o texto e respeita mudança no sistema.
 clickAction(2);assert.equal(node('overlayTitle').textContent,'Configurações');
 clickAction(0);assert.equal(node('gameStage').dataset.reducedMotion,'true');assert.equal(settings().reducedMotion,true);
 assert.equal(node('dialogActions').children[0]['aria-pressed'],'true');
 clickAction(0);assert.equal(settings().reducedMotion,false);
 motion.matches=true;motion.emit('change');assert.equal(node('gameStage').dataset.reducedMotion,'true');
 motion.matches=false;motion.emit('change');assert.equal(node('gameStage').dataset.reducedMotion,'false');
 doc.emit('keydown',{key:'Escape'});assert.equal(node('overlayTitle').textContent,'Jardim do Éden');
 clickAction();assert.equal(state(),'playing');assert.equal(node('gameHud').inert,false);assert.equal(rafQueue.length,1);
 frame(16);const bg=backgroundDraws;
 for(let i=0;i<5;i++)frame(16);assert.equal(backgroundDraws,bg,'Fundo não deve ser redesenhado na camada estática a cada frame.');
 // Liberação da captura ao pausar, congelamento por atraso e retorno explícito.
 node('gameCanvas').emit('pointerdown',{pointerId:1,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});
 node('pauseButton').emit('click');assert.ok(releases>0);assert.equal(state(),'paused');frame(1);assert.equal(rafQueue.length,0);
 clickAction(1);assert.equal(node('overlayTitle').textContent,'Reiniciar partida?');
 doc.emit('keydown',{key:'Escape'});assert.equal(state(),'paused');assert.equal(node('overlayTitle').textContent,'Pausa');
 clickAction(4);assert.equal(node('overlayTitle').textContent,'Configurações');doc.emit('keydown',{key:'Escape'});assert.equal(node('overlayTitle').textContent,'Pausa');
 clickAction();const score=node('scoreValue').textContent;frame(1500);
 assert.equal(state(),'paused');assert.equal(node('scoreValue').textContent,score);assert.equal(rafQueue.length,0);
 clickAction();frame(10);viewport={width:562.5,height:1000};sandbox.devicePixelRatio=3;win.emit('resize');
 assert.equal(state(),'paused');frame(1);const c=node('gameCanvas');assert.ok(c.width*c.height<=1800000);
 assert.ok(Math.abs(c.width/c.height-9/16)<.003);assert.equal(rafQueue.length,0);
 clickAction();frame(15);c.emit('contextlost');assert.equal(state(),'paused');frame(1);assert.equal(rafQueue.length,0);
 c.emit('contextrestored');frame(1);assert.equal(rafQueue.length,0);assert.equal(state(),'paused');
 // Abrir biblioteca, isolar o fundo, manter foco no diálogo e atualizar a descrição do menu.
 clickAction(2);clickAction();assert.equal(state(),'menu');clickAction(1);assert.equal(state(),'education');
 assert.equal(node('gameHud').inert,true);button('lesson-row',0);button('education-button');button('answer-choice',0);close.emit('click');
 assert.equal(state(),'menu');assert.ok(node('overlayText').textContent.includes('1/6 temas concluídos'));frame(1);assert.equal(rafQueue.length,0);
 console.log('PASS: loop ocioso, cache de cenário, preferência de movimento, confirmação, captura por toque, pausa por atraso, resize, restauração do Canvas e biblioteca.');
})().catch(e=>{console.error(e);process.exitCode=1;});
