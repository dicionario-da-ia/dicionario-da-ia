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
  querySelectorAll(q){return q==='button'?this.children.filter(x=>x.tag==='button'):[];}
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
const ids=['gameStage','gameCanvas','overlay','overlayTitle','overlayText','heroSnake','loadingMeter','loadingBar','roundSummary','summaryScore','summaryFruits','summaryLevel','dialogActions','keyboardHint','assetNotice','announcer','scoreValue','recordValue','fruitValue','levelValue','levelProgressFill','levelProgress','levelProgressLabel','pauseButton','soundButton','soundIcon','dialogSoundButton','dialogSoundIcon','dialogSoundLabel'];
const nodes=new Map(ids.map(id=>[id,new E(id==='gameCanvas'?'canvas':'div',id)]));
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
const deterministicMath=Object.create(Math);deterministicMath.random=()=>0;
const sandbox={console,Math:deterministicMath,document:doc,EDEN_ASSET_MANIFEST:manifest,EdenAssetLoader:LoaderStub,AudioContext:AudioContextStub,performance:{now:()=>clock},requestAnimationFrame:cb=>{rafQueue.push(cb);return rafQueue.length;},devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener:win.addEventListener.bind(win),ResizeObserver:class{observe(){}},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}};
const context=vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(root,'script.js'),'utf8'),context);
const node=id=>nodes.get(id);
function frame(ms){clock+=ms;const q=rafQueue;rafQueue=[];for(const cb of q)cb(clock);}
function clickAction(i=0){const b=node('dialogActions').children[i];assert.ok(b);b.emit('click');}
function swipe(dx,dy){const c=node('gameCanvas');c.emit('pointerdown',{pointerId:1,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});c.emit('pointermove',{pointerId:1,clientX:100+dx,clientY:100+dy});c.emit('pointerup',{pointerId:1,clientX:100+dx,clientY:100+dy});}
(async()=>{
 await new Promise(resolve=>setImmediate(resolve));frame(1);
 assert.equal(node('gameStage').dataset.state,'menu');
 assert.equal(node('soundButton')['aria-pressed'],'false');
 node('dialogSoundButton').emit('click');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(node('soundButton')['aria-pressed'],'true');assert.ok(audioVoices>0);
 clickAction();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(node('gameStage').dataset.state,'playing');
 // Coleta a primeira fruta e desvia da próxima: a sequência consegue terminar sem interrupção.
 frame(180);assert.equal(node('fruitValue').textContent,'1 fruta');
 swipe(0,-50);for(let i=0;i<6;i++)frame(180);
 assert.ok(atlasDraws.some(f=>f.id==='feeding.bite'));assert.ok(atlasDraws.some(f=>f.id==='feeding.chew'));assert.ok(atlasDraws.some(f=>f.id==='feeding.happy'));
 assert.ok(atlasDraws.some(f=>f.id==='vfx.collect'));assert.ok(atlasDraws.some(f=>f.id==='vfx.growth'));
 node('soundButton').emit('click');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(node('soundButton')['aria-pressed'],'false');assert.equal(JSON.parse(map.get('eden_game_v1')).settings.soundEnabled,false);
 node('pauseButton').emit('click');clickAction(1);clickAction();
 assert.equal(node('gameStage').dataset.state,'playing');assert.equal(node('overlay').hidden,true);
 frame(1);const before=headDraws.at(-1);
 swipe(0,-50);frame(180);frame(90);const after=headDraws.at(-1);
 assert.ok(after.y<before.y,'Swipe para cima precisa alterar a posição vertical');
 node('pauseButton').emit('click');assert.equal(node('gameStage').dataset.state,'paused');const score=node('scoreValue').textContent;
 frame(1000);assert.equal(node('scoreValue').textContent,score);
 clickAction();assert.equal(node('gameStage').dataset.state,'playing');
 doc.hidden=true;doc.emit('visibilitychange');assert.equal(node('gameStage').dataset.state,'paused');
 doc.hidden=false;clickAction();assert.equal(node('gameStage').dataset.state,'playing');
 for(let i=0;i<25&&node('gameStage').dataset.state==='playing';i++)frame(180);
 assert.equal(node('gameStage').dataset.state,'gameover');
 clickAction();assert.equal(node('gameStage').dataset.state,'playing');assert.equal(node('scoreValue').textContent,'0');
 node('pauseButton').emit('click');clickAction(1);assert.equal(node('overlayTitle').textContent,'Reiniciar partida?');
 clickAction();assert.equal(node('gameStage').dataset.state,'playing');
 node('pauseButton').emit('click');clickAction(2);assert.equal(node('overlayTitle').textContent,'Voltar ao início?');
 clickAction();assert.equal(node('gameStage').dataset.state,'menu');
 // Sorteio determinístico: quatro frutas à direita, uma abaixo, então o nível 2.
 clickAction();assert.equal(node('gameStage').dataset.state,'playing');
 for(let i=0;i<4;i++)frame(180);
 assert.equal(node('fruitValue').textContent,'4 frutas');
 swipe(0,50);frame(180);
 assert.equal(node('gameStage').dataset.state,'levelup');
 assert.equal(node('levelValue').textContent,'Nível 2');
 assert.equal(node('summaryLevel').textContent,'2');
 assert.equal(node('levelProgress')['aria-valuenow'],'0');
 assert.ok(node('levelProgressLabel').textContent.includes('nível 3'));
 frame(1000);assert.equal(node('gameStage').dataset.state,'levelup');assert.equal(node('fruitValue').textContent,'5 frutas');
 clickAction();assert.equal(node('gameStage').dataset.state,'playing');
 frame(154);assert.equal(node('fruitValue').textContent,'5 frutas');
 frame(1);assert.equal(node('gameStage').dataset.state,'playing');
 node('pauseButton').emit('click');clickAction(1);clickAction();
 assert.equal(node('levelValue').textContent,'Nível 1');
 assert.equal(node('fruitValue').textContent,'0 frutas');
 console.log('PASS: integração JS simulada: boot, menu, swipe, pausa, fim de partida, reinício, HUD, transição de nível, retomada, reset da progressão, atlas completos, VFX e chave de som persistida.');
})().catch(e=>{console.error(e);process.exitCode=1;});
