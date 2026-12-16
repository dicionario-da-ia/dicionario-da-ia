'use strict';
const assert=require('node:assert/strict');
const {FeedingAnimator,VisualClock,AudioManager,FEEDING_STAGES,VFX_STAGES,SFX}=require('../script.js');
const manifest=require('../assets-manifest.json');
const cases=[];
const test=(name,fn)=>cases.push([name,fn]);
class Parameter {
  constructor(){this.value=0;this.events=[];}
  setValueAtTime(v,t){this.events.push(['set',v,t]);this.value=v;}
  exponentialRampToValueAtTime(v,t){this.events.push(['ramp',v,t]);this.value=v;}
}
class Gain{
  constructor(){this.gain=new Parameter();this.connected=false;}
  connect(){this.connected=true;}disconnect(){this.connected=false;}
}
class Osc {
  constructor(){this.frequency=new Parameter();this.starts=[];this.stops=[];this.onended=null;this.connected=false;}
  connect(){this.connected=true;}disconnect(){this.connected=false;}
  start(t){this.starts.push(t);}stop(t){this.stops.push(t);}
}
class AudioMock {
  constructor(){this.currentTime=10;this.state='suspended';this.destination={};this.oscs=[];this.gains=[];this.resumeCalls=0;}
  async resume(){this.resumeCalls++;this.state='running';}
  createGain(){const g=new Gain();this.gains.push(g);return g;}
  createOscillator(){const o=new Osc();this.oscs.push(o);return o;}
}
test('18 quadros: mordida, mastigação e satisfação respeitam as durações do manifesto',()=>{
 const a=new FeedingAnimator(manifest.animations);assert.equal(a.duration,1100);assert.equal(a.frame(0),null);a.trigger(1000);
 let offset=0;
 for(const phase of FEEDING_STAGES){for(let i=0;i<6;i++){const time=1000+offset+(i+.5)*phase.duration/6;const f=a.frame(time);assert.equal(f.id,phase.id);assert.equal(f.index,i);}
 offset+=phase.duration;}
 assert.equal(a.frame(2100),null);
});
test('prioriza uma nova coleta sem fila acumulada; reset remove o efeito',()=>{
 const a=new FeedingAnimator();a.trigger(0);assert.equal(a.frame(450).id,'feeding.chew');a.trigger(450);
 assert.deepEqual(a.frame(450),{id:'feeding.bite',index:0,progress:0});a.reset();assert.equal(a.frame(450),null);
});
test('relógio visual avança apenas em jogo, sem salto após pausa ou atraso excessivo',()=>{
 const clock=new VisualClock(),a=new FeedingAnimator();
 a.trigger(clock.time);clock.advance(150);const before=a.frame(clock.time);
 // Sem advance durante pausa: nenhum frame deve mudar.
 assert.deepEqual(a.frame(clock.time),before);clock.advance(50);assert.equal(clock.time,200);
 clock.advance(9000,180);assert.equal(clock.time,380);clock.advance(-20);assert.equal(clock.time,380);
 clock.reset();assert.equal(clock.time,0);
});
test('atlas de VFX preserva as três sequências, seis quadros e durações',()=>{
 for(const [name,duration] of Object.entries(VFX_STAGES)){const s=manifest.animations['vfx.'+name];assert.equal(s.frames.length,6);assert.equal(s.duration_ms,duration);}
});
test('nenhum contexto de áudio é criado enquanto desligado',async()=>{
 let called=0;const audio=new AudioManager({contextFactory:()=>{called++;return new AudioMock();}});
 assert.equal(await audio.unlock(),false);assert.equal(audio.play('collect'),false);assert.equal(called,0);
});
test('áudio liga sob interação, libera contexto suspenso e sintetiza cada efeito',async()=>{
 let context;const audio=new AudioManager({enabled:true,contextFactory:()=>context=new AudioMock()});
 assert.equal(await audio.unlock(),true);assert.equal(context.resumeCalls,1);assert.equal(context.state,'running');
 for(const [name,notes] of Object.entries(SFX)){
  const before=context.oscs.length;context.currentTime+=1;
  assert.equal(audio.play(name),true);assert.equal(context.oscs.length-before,notes.length);
  for(const osc of context.oscs.slice(before)){assert.equal(osc.starts.length,1);assert.equal(osc.stops.length,1);assert.ok(osc.stops[0]>osc.starts[0]);}
 }
 assert.equal(audio.play('unknown'),false);
});
test('áudio limita repetição e encerra todos os sons ao desligar',async()=>{
 const context=new AudioMock(),audio=new AudioManager({enabled:true,contextFactory:()=>context});
 await audio.unlock();assert.equal(audio.play('collect'),true);assert.equal(audio.play('collect'),false);
 context.currentTime+=.1;assert.equal(audio.play('collect'),true);assert.ok(audio.active.size>0);
 audio.setEnabled(false);assert.equal(audio.active.size,0);assert.equal(audio.master.gain.value,0);assert.equal(audio.play('collect'),false);
 audio.setEnabled(true);assert.equal(await audio.unlock(),true);assert.ok(audio.master.gain.value>0);
});
test('áudio sem suporte ou com política restritiva falha silenciosamente',async()=>{
 for(const factory of [()=>null,()=>{throw Error('não disponível');},()=>({state:'suspended',destination:{},createGain:()=>new Gain(),resume:async()=>{throw Error('bloqueado');}})]){
  const a=new AudioManager({enabled:true,contextFactory:factory});assert.equal(await a.unlock(),false);assert.equal(a.play('collect'),false);
 }
});
(async()=>{let failures=0;for(const [n,f] of cases){try{await f();console.log('PASS '+n);}catch(e){failures++;console.error('FAIL '+n+'\n'+e.stack);}}console.log((cases.length-failures)+'/'+cases.length+' testes de multimídia aprovados');if(failures)process.exitCode=1;})();
