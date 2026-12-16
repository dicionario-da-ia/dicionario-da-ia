(function (global) {
  'use strict';

  /* Motor lógico independente do DOM/Canvas. */
  const DIRECTIONS = Object.freeze({
    RIGHT: Object.freeze({x: 1, y: 0}),
    DOWN: Object.freeze({x: 0, y: 1}),
    LEFT: Object.freeze({x: -1, y: 0}),
    UP: Object.freeze({x: 0, y: -1})
  });
  const DEFAULT_FRUITS = Object.freeze([
    {id:'fruit.apple',name:'Maçã',points:10},
    {id:'fruit.grapes',name:'Uvas',points:15},
    {id:'fruit.pear',name:'Pera',points:10},
    {id:'fruit.pomegranate',name:'Romã',points:20},
    {id:'fruit.fig',name:'Figo',points:15},
    {id:'fruit.orange',name:'Laranja',points:10},
    {id:'fruit.strawberries',name:'Morangos',points:15},
    {id:'fruit.dates',name:'Tâmaras',points:20}
  ]);
  const KEY_DIRECTIONS = Object.freeze({
    ArrowRight:DIRECTIONS.RIGHT, d:DIRECTIONS.RIGHT,
    ArrowDown:DIRECTIONS.DOWN, s:DIRECTIONS.DOWN,
    ArrowLeft:DIRECTIONS.LEFT, a:DIRECTIONS.LEFT,
    ArrowUp:DIRECTIONS.UP, w:DIRECTIONS.UP
  });
  const GRID = Object.freeze({columns:9, rows:17});
  const TICK_MS = 180;
  const DEFAULT_LEVELS = Object.freeze([
    {level:1,threshold:0,tickMs:180,maxObstacles:0},
    {level:2,threshold:5,tickMs:155,maxObstacles:1},
    {level:3,threshold:10,tickMs:135,maxObstacles:2},
    {level:4,threshold:20,tickMs:115,maxObstacles:3},
    {level:5,threshold:30,tickMs:90,maxObstacles:4}
  ].map(Object.freeze));
  const DEFAULT_OBSTACLES = Object.freeze([
    {id:'nature.rock',name:'Rocha',width:1,height:1,minLevel:2},
    {id:'nature.shrub',name:'Arbusto',width:1,height:1,minLevel:2},
    {id:'nature.mossy_rocks',name:'Pedras com musgo',width:2,height:1,minLevel:3},
    {id:'nature.fallen_log',name:'Tronco caído',width:2,height:1,minLevel:3},
    {id:'nature.pond',name:'Lagoa',width:2,height:2,minLevel:4}
  ].map(Object.freeze));
  function getLevelInfo(collected, levels=DEFAULT_LEVELS) {
    let index=0;
    while(index+1<levels.length && collected>=levels[index+1].threshold)index++;
    const current=levels[index],next=levels[index+1]||null;
    const progress=next?clamp((collected-current.threshold)/(next.threshold-current.threshold),0,1):1;
    return {...current,nextThreshold:next?.threshold??null,nextLevel:next?.level??null,
      remaining:next?Math.max(0,next.threshold-collected):0,progress};
  }
  const equal = (a,b) => Boolean(a && b && a.x===b.x && a.y===b.y);
  const opposite = (a,b) => a.x===-b.x && a.y===-b.y;
  const key = p => p.x+','+p.y;
  const copy = p => ({x:p.x,y:p.y});
  const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
  const validDirection = d => !!d && Number.isInteger(d.x) && Number.isInteger(d.y) && Math.abs(d.x)+Math.abs(d.y)===1;
  function safeRandom(rng) {const n=rng();return Number.isFinite(n)?clamp(n,0,0.999999999999):0;}
  function directionAngle(d) { return Math.atan2(d.y,d.x); }
  function interpolateAngle(a,b,t) { let delta=(b-a+Math.PI*3)%(Math.PI*2)-Math.PI;return a+delta*t; }

  class SnakeEngine {
    constructor(options={}) {
      this.cols = Math.max(3, Math.floor(options.columns || GRID.columns));
      this.rows = Math.max(3, Math.floor(options.rows || GRID.rows));
      this.baseTickMs = Math.max(60, Number(options.tickMs) || TICK_MS);
      this.levels = Array.isArray(options.levels)&&options.levels.length?options.levels.map(l=>({...l})):DEFAULT_LEVELS.map(l=>({...l}));
      if(options.tickMs)this.levels[0].tickMs=this.baseTickMs;
      this.obstacleDefinitions = Array.isArray(options.obstacleDefinitions)?options.obstacleDefinitions.slice():DEFAULT_OBSTACLES.slice();
      this.levelInfo=getLevelInfo(0,this.levels);
      this.tickMs=this.levelInfo.tickMs;
      this.fruits = Array.isArray(options.fruits) && options.fruits.length ? options.fruits.slice() : DEFAULT_FRUITS.slice();
      this.rng = typeof options.random==='function' ? options.random : Math.random;
      this.obstacles = new Set();
      this.reset();
    }
    reset() {
      const x=clamp(Math.floor(this.cols/2),2,this.cols-1);
      const y=Math.floor(this.rows/2);
      this.body=[{x,y},{x:x-1,y},{x:x-2,y}];
      this.previousBody=this.body.map(copy);
      this.direction=copy(DIRECTIONS.RIGHT);
      this.previousDirection=copy(this.direction);
      this.queued=[];
      this.obstacles.clear();
      this.obstacleObjects=[];
      this.levelInfo=getLevelInfo(0,this.levels);
      this.level=this.levelInfo.level;
      this.tickMs=this.levelInfo.tickMs;
      this.score=0;
      this.collected=0;
      this.state='ready';
      this.result=null;
      this.fruit=this.spawnFruit();
      return this.snapshot();
    }
    start() {
      if(this.state!=='ready') return false;
      this.state='playing';
      return true;
    }
    pause() { if(this.state!=='playing') return false; this.state='paused';this.queued=[];return true; }
    resume() { if(this.state!=='paused') return false; this.state='playing';return true; }
    inside(p) { return Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<this.cols&&p.y<this.rows; }
    enqueue(dir) {
      if(this.state!=='playing'||!validDirection(dir)||this.queued.length>=2) return false;
      const last=this.queued.length?this.queued[this.queued.length-1]:this.direction;
      if(equal(dir,last)||opposite(dir,last)) return false;
      this.queued.push(copy(dir));return true;
    }
    floodCells(start,blocked) {
      if(!this.inside(start)||blocked.has(key(start)))return [];
      const queue=[start],visited=new Set([key(start)]);
      for(let index=0;index<queue.length;index++){
        const p=queue[index];
        for(const d of Object.values(DIRECTIONS)){
          const n={x:p.x+d.x,y:p.y+d.y},k=key(n);
          if(!this.inside(n)||visited.has(k)||blocked.has(k))continue;
          visited.add(k);queue.push(n);
        }
      }
      return queue;
    }
    freeReachableCells(obstacleSet=this.obstacles) {
      const blocked=new Set([...this.body.map(key),...obstacleSet]);
      const head=this.body[0];
      blocked.delete(key(head));
      return this.floodCells(head,blocked).slice(1);
    }
    obstacleFootprint(object) {
      const cells=[];
      for(let y=0;y<object.height;y++)for(let x=0;x<object.width;x++)cells.push({x:object.x+x,y:object.y+y});
      return cells;
    }
    obstaclePlacementSafe(object,baseline=this.freeReachableCells()) {
      /* Conserva o espaço livre, as rotas e a fruta existente. */
      if(!Number.isInteger(object.width)||!Number.isInteger(object.height)||object.width<1||object.height<1)return false;
      const cells=this.obstacleFootprint(object),head=this.body[0],body=new Set(this.body.map(key));
      if(cells.some(p=>!this.inside(p)||this.obstacles.has(key(p))||body.has(key(p))||equal(p,this.fruit)||
        Math.abs(p.x-head.x)+Math.abs(p.y-head.y)<3))return false;
      const candidate=new Set(this.obstacles);
      for(const p of cells)candidate.add(key(p));
      /* Não cria ilhas de terreno não conectadas, independentemente do corpo móvel. */
      if(this.floodCells(head,candidate).length!==this.cols*this.rows-candidate.size)return false;
      /* Também não desconecta o terreno que a cabeça alcança no estado atual. */
      const before=new Set(baseline.map(key));
      const removed=cells.filter(p=>before.has(key(p))).length;
      const after=this.freeReachableCells(candidate);
      if(baseline.length>0&&after.length<Math.max(1,baseline.length-removed))return false;
      if(this.fruit&&!equal(head,this.fruit)&&!after.some(p=>equal(p,this.fruit)))return false;
      return true;
    }
    tryAddObstacle(level=this.level) {
      const options=this.obstacleDefinitions.filter(d=>level>=d.minLevel&&d.width<=this.cols&&d.height<=this.rows);
      const used=new Set(this.obstacleObjects.map(o=>o.id));
      const baseline=this.freeReachableCells();
      if(!baseline.length)return null;
      /* Preferir variedade, mas não forçar colocação se nenhuma for segura. */
      const pools=[options.filter(d=>!used.has(d.id)),options.filter(d=>used.has(d.id))];
      for(const pool of pools){
        const candidates=[];
        for(const d of pool)for(let y=0;y<=this.rows-d.height;y++)for(let x=0;x<=this.cols-d.width;x++)
          candidates.push({id:d.id,name:d.name,width:d.width,height:d.height,x,y});
        for(let i=candidates.length-1;i>0;i--){const j=Math.floor(safeRandom(this.rng)*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
        for(const object of candidates){
          if(!this.obstaclePlacementSafe(object,baseline))continue;
          for(const p of this.obstacleFootprint(object))this.obstacles.add(key(p));
          this.obstacleObjects.push(object);
          return {...object};
        }
      }
      return null;
    }
    updateProgression(){
      const previous=this.level,info=getLevelInfo(this.collected,this.levels);
      this.levelInfo=info;this.level=info.level;this.tickMs=info.tickMs;
      if(previous===info.level)return null;
      const added=[];
      while(this.obstacleObjects.length<info.maxObstacles){
        const o=this.tryAddObstacle(info.level);
        if(!o)break;
        added.push(o);
      }
      return {from:previous,to:info.level,tickMs:info.tickMs,added,obstacles:this.obstacleObjects.length,maxObstacles:info.maxObstacles};
    }
    spawnFruit() {
      const free=this.freeReachableCells();
      if(!free.length) return null;
      const p=free[Math.floor(safeRandom(this.rng)*free.length)];
      const f=this.fruits[Math.floor(safeRandom(this.rng)*this.fruits.length)];
      return {x:p.x,y:p.y,id:f.id,name:f.name,points:f.points};
    }
    #finish(state, reason) {
      this.state=state;this.result=reason;this.queued=[];
      this.previousBody=this.body.map(copy);
      return {type:state==='complete'?'complete':'collision',reason};
    }
    step() {
      if(this.state!=='playing') return {type:'ignored'};
      this.previousDirection=copy(this.direction);
      if(this.queued.length) this.direction=this.queued.shift();
      const next={x:this.body[0].x+this.direction.x,y:this.body[0].y+this.direction.y};
      if(!this.inside(next)) return this.#finish('gameover','wall');
      if(this.obstacles.has(key(next))) return this.#finish('gameover','obstacle');
      const eating=equal(next,this.fruit);
      /* A cauda pode liberar sua célula neste mesmo passo, desde que não haja crescimento. */
      const bodyLimit=eating?this.body.length:this.body.length-1;
      for(let i=0;i<bodyLimit;i++) if(equal(next,this.body[i])) return this.#finish('gameover','self');
      this.previousBody=this.body.map(copy);
      this.body.unshift(next);
      if(!eating) {this.body.pop();return {type:'move'};}
      const eaten={...this.fruit};
      this.score+=Number(eaten.points)||0;
      this.collected++;
      this.fruit=null;
      const levelUp=this.updateProgression();
      this.fruit=this.spawnFruit();
      if(!this.fruit) {
        this.state='complete';this.result='no_space';this.queued=[];
        return {type:'collect',fruit:eaten,complete:true,levelUp};
      }
      return {type:'collect',fruit:eaten,complete:false,spawned:{...this.fruit},levelUp};
    }
    snapshot() {
      return {state:this.state,cols:this.cols,rows:this.rows,body:this.body.map(copy),direction:copy(this.direction),
        score:this.score,collected:this.collected,fruit:this.fruit?{...this.fruit}:null,result:this.result,level:this.level,tickMs:this.tickMs,levelInfo:{...this.levelInfo},obstacles:this.obstacleObjects.map(o=>({...o}))};
    }
  }
  /* Passo fixo: limitado para impedir rajadas de movimentos após perda de frames. */
  class FixedStepper {
    constructor(interval=TICK_MS,maxSteps=5){this.interval=interval;this.maxSteps=maxSteps;this.accumulator=0;}
    reset(){this.accumulator=0;}
    setInterval(interval){if(!Number.isFinite(interval)||interval<=0)throw new Error("Intervalo inválido");this.interval=interval;this.reset();}
    advance(dt,callback) {
      this.accumulator+=clamp(Number.isFinite(dt)?dt:0,0,this.interval*this.maxSteps);
      let steps=0;
      while(this.accumulator>=this.interval&&steps<this.maxSteps){
        this.accumulator-=this.interval;steps++;
        if(callback()===false){this.reset();break;}
      }
      if(steps===this.maxSteps&&this.accumulator>=this.interval)this.accumulator%=this.interval;
      return steps;
    }
    get alpha(){return clamp(this.accumulator/this.interval,0,1);}
  }
  /* Agenda no máximo um quadro, e somente enquanto há trabalho visual. */
  class FramePump {
    constructor(schedule,work,shouldContinue){this.schedule=schedule;this.work=work;this.shouldContinue=shouldContinue;this.pending=false;}
    request(){
      if(this.pending)return false;
      this.pending=true;
      this.schedule(time=>{
        try{this.work(time);}finally{this.pending=false;if(this.shouldContinue())this.request();}
      });
      return true;
    }
  }
  const MAX_CANVAS_PIXELS=1800000;
  function backingSize(width,height,dpr=1,maxPixels=MAX_CANVAS_PIXELS){
    const w=Math.max(1,Number.isFinite(width)?width:1),h=Math.max(1,Number.isFinite(height)?height:1);
    const limit=Math.max(1,Number.isFinite(maxPixels)?Math.floor(maxPixels):MAX_CANVAS_PIXELS);
    const scale=Math.min(clamp(Number.isFinite(dpr)?dpr:1,1,2),Math.sqrt(limit/(w*h)),4096/w,4096/h);
    let pw=Math.max(1,Math.floor(w*scale)),ph=Math.max(1,Math.floor(h*scale));
    if(pw*ph>limit){if(pw>=ph)pw=Math.max(1,Math.floor(limit/ph));else ph=Math.max(1,Math.floor(limit/pw));}
    return {width:pw,height:ph};
  }
  function bendAngle(a,b,c){
    const ax=a.x-b.x,ay=a.y-b.y,cx=c.x-b.x,cy=c.y-b.y;
    if(ax===-cx&&ay===-cy)return null;
    const x=ax+cx,y=ay+cy;
    if(x===-1&&y===1)return 0;
    if(x===-1&&y===-1)return Math.PI/2;
    if(x===1&&y===-1)return Math.PI;
    if(x===1&&y===1)return Math.PI*1.5;
    return null;
  }
  /* Armazenamento local com fallback e preservação do formato planejado. */
  class SaveStore {
    constructor(storage,storageKey='eden_game_v1') {this.storage=storage;this.storageKey=storageKey;this.data=this.#read();}
    #read() {
      const defaults={version:1,settings:{soundEnabled:false,reducedMotion:false},stats:{bestScore:0,totalFruits:0,roundsPlayed:0,highestLevel:1},learning:{unlocked:[],completed:[],attemptsByCard:{}}};
      try{
        const raw=JSON.parse(this.storage?.getItem(this.storageKey)||'null');
        if(!raw||raw.version!==1||typeof raw!=='object')return defaults;
        for(const k of Object.keys(defaults.stats)){
          const v=raw.stats?.[k];if(typeof v==='number'&&Number.isFinite(v)&&v>=0)defaults.stats[k]=Math.min(Number.MAX_SAFE_INTEGER,Math.floor(v));
        }
        defaults.stats.highestLevel=clamp(defaults.stats.highestLevel,1,DEFAULT_LEVELS.length);
        for(const k of Object.keys(defaults.settings))if(typeof raw.settings?.[k]==='boolean')defaults.settings[k]=raw.settings[k];
        if(Array.isArray(raw.learning?.unlocked))defaults.learning.unlocked=raw.learning.unlocked.filter(x=>typeof x==='string');
        if(Array.isArray(raw.learning?.completed))defaults.learning.completed=raw.learning.completed.filter(x=>typeof x==='string');
        if(raw.learning?.attemptsByCard&&typeof raw.learning.attemptsByCard==='object'&&!Array.isArray(raw.learning.attemptsByCard))defaults.learning.attemptsByCard={...raw.learning.attemptsByCard};
      }catch(_){/* localStorage indisponível ou inválido */ }
      return defaults;
    }
    save(){try{this.storage?.setItem(this.storageKey,JSON.stringify(this.data));return Boolean(this.storage);}catch(_){return false;}}
    recordCollect(score,level=1){this.data.stats.totalFruits=Math.min(Number.MAX_SAFE_INTEGER,this.data.stats.totalFruits+1);this.updateBest(score);this.updateHighestLevel(level);this.save();}
    recordRound(score,level=1){this.data.stats.roundsPlayed=Math.min(Number.MAX_SAFE_INTEGER,this.data.stats.roundsPlayed+1);this.updateBest(score);this.updateHighestLevel(level);this.save();}
    updateHighestLevel(level){if(Number.isFinite(level)&&level>this.data.stats.highestLevel)this.data.stats.highestLevel=clamp(Math.floor(level),1,DEFAULT_LEVELS.length);}
    get highestLevel(){return this.data.stats.highestLevel;}
    updateBest(score){if(Number.isFinite(score)&&score>this.data.stats.bestScore)this.data.stats.bestScore=Math.min(Number.MAX_SAFE_INTEGER,Math.floor(score));}
    get best(){return this.data.stats.bestScore;}
  }
  /* Linha do tempo de alimentação, independente da simulação da grade. */
  const FEEDING_STAGES=Object.freeze([
    {id:'feeding.bite',duration:300,frames:6},
    {id:'feeding.chew',duration:400,frames:6},
    {id:'feeding.happy',duration:400,frames:6}
  ].map(Object.freeze));
  const VFX_STAGES=Object.freeze({spawn:400,collect:300,growth:400});
  class FeedingAnimator {
    constructor(definitions={}){
      this.stages=FEEDING_STAGES.map(s=>{
        const d=definitions[s.id];
        return {id:s.id,duration:Number.isFinite(d?.duration_ms)&&d.duration_ms>0?d.duration_ms:s.duration,
          frames:Array.isArray(d?.frames)&&d.frames.length?d.frames.length:s.frames};
      });
      this.duration=this.stages.reduce((sum,s)=>sum+s.duration,0);this.reset();
    }
    reset(){this.start=null;}
    trigger(time){this.start=Math.max(0,Number(time)||0);}
    frame(time){
      if(this.start===null)return null;
      let elapsed=time-this.start;if(elapsed<0||elapsed>=this.duration)return null;
      for(const s of this.stages){
        if(elapsed<s.duration)return {id:s.id,index:Math.min(s.frames-1,Math.floor(elapsed/s.duration*s.frames)),progress:elapsed/s.duration};
        elapsed-=s.duration;
      }
      return null;
    }
  }
  class VisualClock {
    constructor(){this.reset();}
    reset(){this.time=0;}
    advance(elapsed,maxElapsed=900){
      this.time+=clamp(Number.isFinite(elapsed)?elapsed:0,0,maxElapsed);return this.time;
    }
  }
  /* SFX originais, sintetizados apenas sob ação do usuário e sem música externa. */
  const SFX=Object.freeze({
    toggle:[{freq:520,delay:0,duration:.09,volume:.09,type:'sine'}],
    start:[{freq:392,delay:0,duration:.10,volume:.08,type:'triangle'},{freq:587,delay:.09,duration:.12,volume:.085,type:'sine'}],
    collect:[{freq:660,delay:0,duration:.07,volume:.08,type:'sine'},{freq:880,delay:.055,duration:.09,volume:.065,type:'sine'}],
    level:[{freq:440,delay:0,duration:.10,volume:.08,type:'triangle'},{freq:554,delay:.10,duration:.12,volume:.075,type:'sine'},{freq:659,delay:.22,duration:.16,volume:.07,type:'sine'}],
    pause:[{freq:390,delay:0,duration:.08,volume:.055,type:'sine'}],
    resume:[{freq:480,delay:0,duration:.08,volume:.055,type:'sine'}],
    gameover:[{freq:392,delay:0,duration:.14,volume:.055,type:'sine'},{freq:294,delay:.13,duration:.19,volume:.05,type:'sine'}],
    study:[{freq:494,delay:0,duration:.10,volume:.055,type:'sine'}],
    complete:[{freq:523,delay:0,duration:.10,volume:.07,type:'triangle'},{freq:659,delay:.10,duration:.10,volume:.07,type:'sine'},{freq:784,delay:.2,duration:.17,volume:.065,type:'sine'}]
  });
  class AudioManager {
    constructor({enabled=false,contextFactory,volume=.33}={}){
      this.enabled=Boolean(enabled);this.volume=clamp(volume,0,.5);this.contextFactory=contextFactory;
      this.context=null;this.master=null;this.active=new Set();this.lastPlayed=new Map();
    }
    setEnabled(value){
      this.enabled=Boolean(value);
      if(!this.enabled){this.stopAll();if(this.master)this.master.gain.value=0;}
      else if(this.master)this.master.gain.value=this.volume;
    }
    async unlock(){
      if(!this.enabled)return false;
      try{
        if(!this.context||this.context.state==='closed'){
          this.context=this.contextFactory?.()||null;if(!this.context)return false;
          this.master=this.context.createGain();this.master.gain.value=this.enabled?this.volume:0;
          this.master.connect(this.context.destination);
        }
        if(this.context.state!=='running')await this.context.resume();
        if(!this.enabled)return false;
        this.master.gain.value=this.volume;
        return this.context.state==='running';
      }catch(_){return false;}
    }
    stopAll(){
      for(const voice of this.active){try{voice.osc.stop();}catch(_){}try{voice.osc.disconnect();voice.gain.disconnect();}catch(_){}}
      this.active.clear();this.lastPlayed.clear();
    }
    play(name){
      const notes=SFX[name],context=this.context;
      if(!this.enabled||!notes||!context||context.state!=='running'||!this.master)return false;
      const start=context.currentTime;
      if(start-(this.lastPlayed.get(name)??-Infinity)<.055)return false;
      this.lastPlayed.set(name,start);
      try{
        for(const n of notes){
          const osc=context.createOscillator(),gain=context.createGain(),t=start+n.delay;
          osc.type=n.type;osc.frequency.setValueAtTime(n.freq,t);
          gain.gain.setValueAtTime(.0001,t);
          gain.gain.exponentialRampToValueAtTime(n.volume,t+.014);
          gain.gain.exponentialRampToValueAtTime(.0001,t+n.duration);
          osc.connect(gain);gain.connect(this.master);
          const voice={osc,gain};this.active.add(voice);
          osc.onended=()=>{this.active.delete(voice);try{osc.disconnect();gain.disconnect();}catch(_){}};
          osc.start(t);osc.stop(t+n.duration+.01);
        }
        return true;
      }catch(_){this.stopAll();return false;}
    }
  }
  const exported={SnakeEngine,FixedStepper,FramePump,backingSize,bendAngle,MAX_CANVAS_PIXELS,SaveStore,FeedingAnimator,VisualClock,AudioManager,FEEDING_STAGES,VFX_STAGES,SFX,DIRECTIONS,GRID,DEFAULT_FRUITS,DEFAULT_LEVELS,DEFAULT_OBSTACLES,getLevelInfo,TICK_MS};
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;
  global.EdenCore=exported;
  if(typeof document==='undefined')return;

  /* Integração de arte, entrada, acessibilidade e controle de cena. */
  const $=id=>document.getElementById(id);
  const manifest=global.EDEN_ASSET_MANIFEST;
  const ref=manifest?.board?.reference_resolution||[900,1600];
  const area=manifest?.board?.play_rect_normalized||{x:.167906,y:.208134,width:.667375,height:.687201};
  const grid=manifest?.board?.grid||GRID;
  const fruits=manifest?.assets?.filter(a=>a.role==='collectible').map(a=>({id:a.id,name:a.nome,points:a.points}))||DEFAULT_FRUITS;
  const obstacleDefinitions=DEFAULT_OBSTACLES.map(def=>{
    const item=manifest?.assets?.find(a=>a.id===def.id&&a.collision?.enabled);
    const shape=item?.collision?.grid;
    return {...def,name:item?.nome||def.name,width:Array.isArray(shape)?shape[0]:def.width,height:Array.isArray(shape)?shape[1]:def.height};
  });
  const game=new SnakeEngine({columns:grid.columns,rows:grid.rows,fruits,obstacleDefinitions});
  const stepper=new FixedStepper(game.tickMs,5);
  let storage=null;try{storage=global.localStorage;}catch(_){}
  const save=new SaveStore(storage);
  const learning=global.EdenEducation&&global.EDEN_LEARNING_CONTENT?new global.EdenEducation.LearningEngine(save,global.EDEN_LEARNING_CONTENT):null;
  let studyReturn=null;
  const education=learning?new global.EdenEducation.EducationScreen({
    model:learning,root:$('educationOverlay'),
    onClose:closeStudy,onChange:syncLearningHud,onAnswer:()=>playStudySound()
  }):null;
  const audio=new AudioManager({enabled:save.data.settings.soundEnabled,contextFactory:()=>{
    const C=global.AudioContext||global.webkitAudioContext;return C?new C():null;
  }});
  const visualClock=new VisualClock(),feeding=new FeedingAnimator(manifest?.animations||{});
  let soundRequest=0;
  const canvas=$('gameCanvas'), ctx=canvas.getContext('2d',{alpha:false});
  const stage=$('gameStage'),overlay=$('overlay'),actions=$('dialogActions');
  const motionQuery=global.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reducedMotion=Boolean(motionQuery?.matches||save.data.settings.reducedMotion);
  stage.dataset.reducedMotion=String(reducedMotion);
  const W=ref[0],H=ref[1];
  const board={x:area.x*W,y:area.y*H,w:area.width*W,h:area.height*H};
  board.cw=board.w/game.cols;board.ch=board.h/game.rows;
  const cell=Math.min(board.cw,board.ch);
  let art=null;try{if(global.EdenAssetLoader)art=new global.EdenAssetLoader();}catch(_){}
  const images=new Map();
  const fx=[],consumed=[],floatingPoints=[];
  let vfxReady=false,feedingReady=false,fruitBorn=0;
  let missing=0,loaded=false,uiState='loading',lastTime=0,pausedAlpha=0,dirty=true,roundCounted=false;
  let staticDirty=true,staticLayer=null,staticCtx=null,staticObstacles=null,renderSuspended=false;
  let dialogMode='loading',settingsReturn='menu';
  let focusReturn=null;
  const rAF=global.requestAnimationFrame.bind(global);
  const pump=new FramePump(rAF,tick,()=>Boolean(ctx)&&!renderSuspended&&(uiState==='playing'||dirty));
  function requestDraw(){dirty=true;if(ctx&&!renderSuspended)pump.request();}
  const now=()=>performance.now();
  function announce(msg){$('announcer').textContent=msg;}
  function loadAsset(id) {
    if(!art)return Promise.resolve(false);
    return Promise.resolve().then(()=>art.load(id)).then(image=>{images.set(id,image);return true;}).catch(()=>false);
  }
  async function loadAll() {
    const ids=['background.eden_mobile','snake.head_neutral','snake.head_happy','snake.head_eating','snake.head_surprised','snake.head_focused','snake.head_sad','snake.body_straight','snake.body_curve','snake.tail',...fruits.map(f=>f.id),...obstacleDefinitions.map(o=>o.id)];
    let done=0;
    $('loadingMeter').hidden=false;
    const update=ok=>{
      done++;if(!ok)missing++;
      const pct=Math.round(100*done/(ids.length+2));
      $('loadingBar').style.width=pct+'%';$('loadingMeter').setAttribute('aria-valuenow',String(pct));
    };
    const jobs=ids.map(id=>loadAsset(id).then(update));
    jobs.push((art?art.loadAtlas('vfx').then(()=>{vfxReady=true;return true;}).catch(()=>false):Promise.resolve(false)).then(update));
    jobs.push((art?art.loadAtlas('feeding').then(()=>{feedingReady=true;return true;}).catch(()=>false):Promise.resolve(false)).then(update));
    await Promise.all(jobs);
    loaded=true;$('loadingMeter').hidden=true;
    if(missing){$('assetNotice').hidden=false;$('assetNotice').textContent=missing+' recurso(s) gráfico(s) não carregado(s). O motor utiliza uma representação alternativa.';}
    showMenu();
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();
    const {width,height}=backingSize(rect.width,rect.height,global.devicePixelRatio||1);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;staticDirty=true;requestDraw();}

  }
  function center(p){return {x:board.x+(p.x+.5)*board.cw,y:board.y+(p.y+.5)*board.ch};}
  const pointBuffer=[];
  function interpPoints(alpha){
    if(reducedMotion)alpha=1;
    pointBuffer.length=game.body.length;
    for(let i=0;i<game.body.length;i++){
      const p=game.body[i],q=game.previousBody[Math.min(i,game.previousBody.length-1)]||p;
      const point=pointBuffer[i]||(pointBuffer[i]={x:0,y:0});
      point.x=board.x+(q.x+(p.x-q.x)*alpha+.5)*board.cw;
      point.y=board.y+(q.y+(p.y-q.y)*alpha+.5)*board.ch;
    }
    return pointBuffer;
  }
  function sprite(id,x,y,w,h,angle=0){
    const im=images.get(id);if(!im)return false;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();return true;
  }
  function roundedPath(pts) {
    ctx.beginPath();const last=pts[pts.length-1];ctx.moveTo(last.x,last.y);
    for(let i=pts.length-2;i>0;i--){
      const p=pts[i],n=pts[i-1];ctx.quadraticCurveTo(p.x,p.y,(p.x+n.x)/2,(p.y+n.y)/2);
    }
    if(pts.length>1)ctx.lineTo(pts[0].x,pts[0].y);
  }
  function fallbackBackground(ctx){
    ctx.fillStyle='#408744';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#9bd34b';ctx.fillRect(board.x,board.y,board.w,board.h);
    for(let y=0;y<game.rows;y++)for(let x=0;x<game.cols;x++)if((x+y)%2===0){ctx.fillStyle='#94ca43';ctx.fillRect(board.x+x*board.cw,board.y+y*board.ch,board.cw,board.ch);}
  }
  function drawBackground(ctx){
    const im=images.get('background.eden_mobile');
    if(im)ctx.drawImage(im,0,0,W,H);else fallbackBackground(ctx);
    /* Contorno discreto da malha útil, sem impor linhas extras ao cenário. */
    ctx.save();ctx.strokeStyle='rgba(41,100,28,.32)';ctx.lineWidth=2;
    ctx.strokeRect(board.x,board.y,board.w,board.h);ctx.restore();
  }
  const assetById=new Map((manifest?.assets||[]).map(a=>[a.id,a]));
  function drawObstacle(o,ctx) {
    const x=board.x+o.x*board.cw,y=board.y+o.y*board.ch,w=o.width*board.cw,h=o.height*board.ch;
    const inset=Math.min(board.cw,board.ch)*.07;
    ctx.save();
    /* O contorno suave deixa explícita a pegada lógica, mesmo em sprites orgânicos. */
    ctx.fillStyle='rgba(38,69,29,.21)';
    ctx.strokeStyle='rgba(52,81,28,.36)';ctx.lineWidth=2;
    if(typeof ctx.roundRect==='function'){
      ctx.beginPath();ctx.roundRect(x+inset,y+inset,w-2*inset,h-2*inset,cell*.12);ctx.fill();ctx.stroke();
    }else{ctx.fillRect(x+inset,y+inset,w-2*inset,h-2*inset);ctx.strokeRect(x+inset,y+inset,w-2*inset,h-2*inset);}
    const image=images.get(o.id),asset=assetById.get(o.id);
    if(image){
      const b=asset?.content_bounds||[0,0,asset?.width||image.width,asset?.height||image.height];
      const sw=b[2]-b[0],sh=b[3]-b[1],ratio=Math.min((w-2*inset)/sw,(h-2*inset)/sh);
      const dw=sw*ratio,dh=sh*ratio;
      ctx.shadowColor='rgba(18,46,15,.27)';ctx.shadowBlur=cell*.08;ctx.shadowOffsetY=cell*.06;
      ctx.drawImage(image,b[0],b[1],sw,sh,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    }else{
      ctx.fillStyle=o.id==='nature.pond'?'#43bac4':o.id==='nature.shrub'?'#3c792f':'#7a8273';
      ctx.fillRect(x+inset,y+inset,w-2*inset,h-2*inset);
    }
    ctx.restore();
  }
  function drawFruit(f,time,opacity=1,scale=1){
    if(!f)return;const p=center(f);
    const pulse=reducedMotion?1:1+0.045*Math.sin(time/260);
    const size=cell*.91*pulse*scale;
    ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle='rgba(25,64,14,.25)';ctx.beginPath();
    ctx.ellipse(p.x,p.y+size*.30,size*.30,size*.10,0,0,Math.PI*2);ctx.fill();
    if(!sprite(f.id,p.x,p.y-size*.055,size,size,0)){
      const color=f.id.includes('grapes')?'#782b8e':f.id.includes('pear')?'#f0cf46':'#ed5035';
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,size*.31,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#477b25';ctx.beginPath();ctx.ellipse(p.x+size*.08,p.y-size*.33,size*.14,size*.06,-.65,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  function drawSnake(alpha,time){
    if(!game.body.length)return;
    const pts=interpPoints(alpha);
    if(pts.length>=2){
      /* Uma linha sob os sprites preserva a continuidade entre os módulos. */
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      
      ctx.shadowColor='rgba(18,57,22,.25)';ctx.shadowBlur=cell*.08;ctx.shadowOffsetY=cell*.07;
      ctx.strokeStyle='#085b7d';ctx.lineWidth=cell*.48;roundedPath(pts);ctx.stroke();
      ctx.shadowColor='transparent';ctx.strokeStyle='#14b4c2';ctx.lineWidth=cell*.37;roundedPath(pts);ctx.stroke();
      ctx.restore();
    }
    const topo=!reducedMotion&&alpha<.5&&game.previousBody.length===game.body.length?game.previousBody:game.body;
    for(let i=pts.length-1;i>=1;i--){
      const p=pts[i],prev=pts[i-1];const next=pts[i+1];
      if(i===pts.length-1){
        const angle=Math.atan2(prev.y-p.y,prev.x-p.x);
        sprite('snake.tail',p.x,p.y,cell*1.13,cell*1.06,angle);
      }else{
        const curve=bendAngle(topo[i-1],topo[i],topo[i+1]);
        if(curve!==null){
          sprite('snake.body_curve',p.x,p.y,cell*1.02,cell*1.02,curve);
        }else{
          const angle=Math.atan2(prev.y-next.y,prev.x-next.x);
          sprite('snake.body_straight',p.x,p.y,cell*1.18,cell*1.04,angle);
        }
      }
    }
    const p=pts[0];
    const angle=interpolateAngle(directionAngle(game.previousDirection),directionAngle(game.direction),reducedMotion?1:alpha);
    let head='snake.head_neutral';
    let frame=feeding.frame(time);
    if(currentScene()==='gameover'){head='snake.head_sad';frame=null;}
    else if(currentScene()==='complete'){head='snake.head_happy';frame=null;}
    else if(frame){head=frame.id==='feeding.happy'?'snake.head_happy':'snake.head_eating';}
    else {
      const dir=game.queued[0]||game.direction;
      const target={x:game.body[0].x+dir.x,y:game.body[0].y+dir.y};
      if(equal(game.fruit,target)){head='snake.head_focused';if(!reducedMotion)frame={id:'feeding.bite',index:alpha>.5?1:0};}
    }
    ctx.save();ctx.shadowColor='rgba(16,56,29,.3)';ctx.shadowOffsetY=cell*.08;ctx.shadowBlur=cell*.10;
    let drawn=false;
    if(frame&&feedingReady&&art&&!reducedMotion){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);
      try{art.drawFrameSync(ctx,frame.id,frame.index,-cell*.64,-cell*.61,cell*1.28,cell*1.22);drawn=true;}catch(_){}
      ctx.restore();
    }
    if(!drawn&&!sprite(head,p.x,p.y,cell*1.28,cell*1.22,angle)){
      ctx.fillStyle='#16b9c5';ctx.beginPath();ctx.arc(p.x,p.y,cell*.36,0,Math.PI*2);ctx.fill();
      ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cell*.16,-cell*.13,cell*.12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#164257';ctx.beginPath();ctx.arc(cell*.20,-cell*.12,cell*.06,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  function addFx(kind,p,duration=VFX_STAGES[kind],start=visualClock.time){
    if(!p||reducedMotion)return;
    if(fx.length>=12)fx.shift();
    fx.push({kind,x:p.x,y:p.y,start,duration});
  }
  function drawFx(time){
    if(reducedMotion)return;
    for(let i=fx.length-1;i>=0;i--){
      const e=fx[i],t=(time-e.start)/e.duration;
      if(t>=1){fx.splice(i,1);continue;}if(t<0)continue;
      const p=center(e),size=cell*(e.kind==='collect'?1.75:1.35);
      let drawn=false;
      if(vfxReady&&art){
        ctx.save();ctx.globalAlpha=clamp((1-t)*2,0,1);
        try{art.drawFrameSync(ctx,'vfx.'+e.kind,Math.min(5,Math.floor(t*6)),p.x-size/2,p.y-size/2,size,size);drawn=true;}catch(_){}
        ctx.restore();
      }
      if(!drawn){
        ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle=e.kind==='growth'?'#9ffaf2':'#fff0a3';ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(p.x,p.y,cell*(.15+t*.65),0,Math.PI*2);ctx.stroke();ctx.restore();
      }
    }
  }
  function clearVisuals(){
    fx.length=0;consumed.length=0;floatingPoints.length=0;feeding.reset();visualClock.reset();fruitBorn=0;delete $('scoreValue').dataset.pop;
  }
  function collectVisuals(ev,time){
    feeding.trigger(time);fruitBorn=time;
    const delay=Math.min(100,game.tickMs*.55);
    if(!reducedMotion){
      if(consumed.length>=8)consumed.shift();
      consumed.push({fruit:{...ev.fruit},start:time,duration:delay});
      if(floatingPoints.length>=10)floatingPoints.shift();
      floatingPoints.push({x:ev.fruit.x,y:ev.fruit.y,points:ev.fruit.points,start:time+delay,duration:580});
      addFx('collect',ev.fruit,VFX_STAGES.collect,time+delay);
      addFx('growth',game.body[game.body.length-1],VFX_STAGES.growth,time+delay);
      if(ev.spawned)addFx('spawn',ev.spawned,VFX_STAGES.spawn,time);
      $('scoreValue').dataset.pop=game.collected%2?'a':'b';
    }
  }
  function drawFruitTransition(time){
    for(let i=consumed.length-1;i>=0;i--){
      const e=consumed[i],t=(time-e.start)/e.duration;
      if(t>=1){consumed.splice(i,1);continue;}if(t<0)continue;
      drawFruit(e.fruit,time,1-t*.85,1-t*.38);
    }
    if(game.fruit){
      const f=reducedMotion?1:clamp((time-fruitBorn)/200,0,1);
      const eased=1-Math.pow(1-f,3);
      drawFruit(game.fruit,time,.65+.35*eased,.75+.25*eased);
    }
  }
  function drawFloatingPoints(time){
    if(reducedMotion)return;
    for(let i=floatingPoints.length-1;i>=0;i--){
      const e=floatingPoints[i],t=(time-e.start)/e.duration;
      if(t>=1){floatingPoints.splice(i,1);continue;}if(t<0)continue;
      const p=center(e);
      ctx.save();ctx.globalAlpha=clamp((1-t)*2.8,0,1);
      ctx.font='bold '+Math.round(cell*.43)+'px system-ui, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3.5;ctx.lineJoin='round';
      ctx.strokeStyle='rgba(22,67,30,.90)';ctx.fillStyle='#fff3ac';
      const y=Math.max(board.y+cell*.20,p.y-cell*(.18+t*.62));
      const x=clamp(p.x,board.x+cell*.36,board.x+board.w-cell*.36);
      const txt='+'+e.points;ctx.strokeText(txt,x,y);ctx.fillText(txt,x,y);ctx.restore();
    }
  }
  function currentScene(){return uiState==='education'?(studyReturn?.state||'menu'):uiState;}
  function drawStaticLayer(obstacles){
    if(!staticLayer){
      try{staticLayer=document.createElement('canvas');staticCtx=staticLayer.getContext('2d',{alpha:false});}catch(_){staticCtx=null;}
    }
    if(!staticCtx){
      ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      drawBackground(ctx);for(const o of obstacles||[])drawObstacle(o,ctx);return;
    }
    if(staticDirty||staticObstacles!==obstacles||staticLayer.width!==canvas.width||staticLayer.height!==canvas.height){
      staticLayer.width=canvas.width;staticLayer.height=canvas.height;
      staticCtx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      drawBackground(staticCtx);for(const o of obstacles||[])drawObstacle(o,staticCtx);
      staticObstacles=obstacles;staticDirty=false;
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(staticLayer,0,0);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  }
  function render(alpha,time) {
    if(!ctx||renderSuspended)return;
    const scene=currentScene(),hasBoard=loaded&&scene!=='menu'&&scene!=='loading';
    drawStaticLayer(hasBoard?game.obstacleObjects:null);
    if(hasBoard){
      drawFruitTransition(time);
      drawSnake(clamp(alpha,0,1),time);
      drawFx(time);drawFloatingPoints(time);
      if(scene==='gameover'){
        ctx.save();ctx.strokeStyle='rgba(150,85,46,.6)';ctx.lineWidth=4;
        ctx.strokeRect(board.x,board.y,board.w,board.h);ctx.restore();
      }
    }
    dirty=false;
  }
  function syncLearningHud(){
    if(!learning)return;
    const p=learning.progress;
    $('learningHud').textContent=p.completed+'/'+p.total+' estudados';
    $('learningButton').setAttribute('aria-label','Biblioteca bíblica. '+p.completed+' de '+p.total+' temas concluídos');
  }
  async function playStudySound(){
    if(!audio.enabled)return;
    if(await audio.unlock()&&audio.enabled&&uiState==='education')audio.play('study');
  }
  function openStudy(id=null){
    if(!education||uiState==='loading'||uiState==='education')return;
    if(uiState==='playing'){stopGesture();pauseGame();}
    studyReturn={state:uiState,focus:document.activeElement,overlayHidden:overlay.hidden};
    audio.stopAll();overlay.hidden=true;setState('education');education.show(id);
    announce('Estudo bíblico aberto. A partida não avança durante o estudo.');
  }
  function closeStudy(){
    if(!studyReturn)return;
    const previous=studyReturn;studyReturn=null;
    setState(previous.state);overlay.hidden=previous.overlayHidden;syncLearningHud();if(previous.state==='menu')$('overlayText').textContent=menuText();
    try{if(previous.focus&&previous.focus!==document.body)previous.focus.focus({preventScroll:true});else focusFirst();}catch(_){focusFirst();}
    announce('Estudo fechado. '+(uiState==='paused'||uiState==='levelup'?'A partida continua pausada.':''));
  }
  function addLibraryAction(){
    if(education)makeAction('Biblioteca bíblica',()=>openStudy(),'secondary','bible');
  }
  function syncHud(){
    $('scoreValue').textContent=String(game.score);
    $('recordValue').textContent=save.best>99999?new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(save.best):String(save.best);
    $('recordValue').setAttribute('aria-label',String(save.best));
    $('fruitValue').textContent=game.collected+' '+(game.collected===1?'fruta':'frutas');
    $('levelValue').textContent='Nível '+game.level;
    const info=game.levelInfo,pct=Math.round(info.progress*100);
    $('levelProgressFill').style.width=pct+'%';
    $('levelProgress').setAttribute('aria-valuenow',String(pct));
    const label=info.nextLevel?(info.remaining===1?'1 fruta':info.remaining+' frutas')+' até o nível '+info.nextLevel:'Nível máximo';
    $('levelProgressLabel').textContent=label;
    $('levelProgress').setAttribute('aria-valuetext',label);syncLearningHud();
  }
  function syncSoundUI(){
    const on=audio.enabled,label=on?'Desativar som':'Ativar som',src='assets/ui/sound_'+(on?'on':'off')+'.webp';
    $('soundIcon').src=src;$('soundButton').setAttribute('aria-pressed',String(on));
    $('soundButton').setAttribute('aria-label',label);$('soundButton').title=label;
    $('dialogSoundIcon').src=src;$('dialogSoundLabel').textContent=on?'Som ligado':'Som desligado';
    $('dialogSoundButton').setAttribute('aria-pressed',String(on));$('dialogSoundButton').setAttribute('aria-label',label);
  }
  async function unlockAndPlay(name){
    if(!audio.enabled)return false;
    const request=soundRequest,ready=await audio.unlock();
    if(request!==soundRequest)return false;
    if(ready&&audio.enabled){if(name&&uiState==='playing')audio.play(name);return true;}
    if(audio.enabled){
      audio.setEnabled(false);save.data.settings.soundEnabled=false;save.save();syncSoundUI();
      announce('Áudio indisponível neste navegador. O jogo continua sem som.');
    }
    return false;
  }
  async function toggleSound(){
    const request=++soundRequest,enabled=!audio.enabled;
    audio.setEnabled(enabled);syncSoundUI();
    if(enabled){
      const ready=await audio.unlock();
      if(request!==soundRequest)return;
      if(!ready){audio.setEnabled(false);announce('Áudio indisponível neste navegador.');if(!overlay.hidden){$('assetNotice').hidden=false;$('assetNotice').textContent='Áudio indisponível. O jogo continuará normalmente sem som.';}}
      else{audio.play('toggle');announce('Som ligado.');}
    }else announce('Som desligado.');
    save.data.settings.soundEnabled=audio.enabled;save.save();syncSoundUI();
  }
  function setState(state) {
    uiState=state;stage.dataset.state=state;
    const playing=state==='playing';
    $('pauseButton').disabled=!playing;$('soundButton').disabled=!playing;if(learning)$('learningButton').disabled=!playing;
    for(const id of ['gameHud','gameFooter','learningButton','gameCanvas']){const el=$(id);if(el)el.inert=!playing;}
    requestDraw();
  }
  function makeAction(label,handler,type='primary',icon=null){
    const b=document.createElement('button');b.type='button';b.className='action '+type;
    if(icon){const img=document.createElement('img');img.src='assets/ui/'+icon+'.webp';img.alt='';img.draggable=false;b.append(img);}
    const s=document.createElement('span');s.textContent=label;b.append(s);b.addEventListener('click',handler);actions.append(b);return b;
  }
  function setOverlay(title,text,hero,summary=false,mode='standard'){
    dialogMode=mode;const panel=overlay.querySelector('.dialog-panel');if(panel)panel.scrollTop=0;
    overlay.hidden=false;$('overlayTitle').textContent=title;$('overlayText').textContent=text;
    $('heroSnake').src='assets/snake/'+hero+'.webp';$('roundSummary').hidden=!summary;
    $('summaryScore').textContent=String(game.score);$('summaryFruits').textContent=String(game.collected);$('summaryLevel').textContent=String(game.level);
    actions.replaceChildren();$('keyboardHint').hidden=false;$('dialogSoundButton').hidden=!loaded;syncSoundUI();
  }
  function focusFirst(){const b=actions.querySelector('button');if(b)b.focus({preventScroll:true});}
  function menuText(){return 'Explore o jardim e avance pelos cinco níveis. Melhor nível: '+save.highestLevel+'.'+(learning?' Estudo: '+learning.progress.completed+'/'+learning.progress.total+' temas concluídos.':'');}
  function showMenu(){
    game.reset();staticDirty=true;stepper.setInterval(game.tickMs);clearVisuals();audio.stopAll();pausedAlpha=1;roundCounted=false;
    setState('menu');syncHud();setOverlay('Jardim do Éden',menuText(),'head_happy',false,'menu');
    makeAction('Jogar',startRound,'primary','play');addLibraryAction();addSettingsAction();focusFirst();announce('Menu principal. Selecione Jogar.');
  }
  function startRound(){
    game.reset();staticDirty=true;game.start();stepper.setInterval(game.tickMs);lastTime=now();clearVisuals();audio.stopAll();roundCounted=false;pausedAlpha=0;
    setState('playing');overlay.hidden=true;syncHud();
    addFx('spawn',game.fruit,VFX_STAGES.spawn);unlockAndPlay('start');
    $('pauseButton').focus({preventScroll:true});
    announce('Partida iniciada. Deslize no tabuleiro para mudar a direção.');
  }
  function pauseGame(auto=false){
    if(uiState!=='playing'||!game.pause())return;
    pausedAlpha=stepper.alpha;focusReturn=document.activeElement;stopGesture();setState('paused');audio.stopAll();if(!auto)audio.play('pause');
    presentPause(auto);announce('Partida pausada.');
  }
  function presentPause(auto=false){
    setOverlay('Pausa',auto?'Partida pausada automaticamente. Continue quando estiver pronto.':'Continue sua partida quando estiver pronto.','head_neutral',false,'pause');
    makeAction('Continuar',resumeGame,'primary','play');
    makeAction('Reiniciar',confirmRestart,'secondary','restart');
    makeAction('Voltar ao início',confirmMenu,'secondary','home');addLibraryAction();addSettingsAction();focusFirst();
  }
  function resumeGame(){
    if(uiState!=='paused'||!game.resume())return;
    lastTime=now();setState('playing');overlay.hidden=true;dirty=true;unlockAndPlay('resume');
    try{(focusReturn&&focusReturn!==document.body?focusReturn:$('pauseButton')).focus({preventScroll:true});}catch(_){}
    announce('Partida retomada.');
  }
  function showLevelUp(info,discovered=[]){
    if(uiState!=='playing'||!game.pause())return;
    stopGesture();
    stepper.setInterval(game.tickMs);pausedAlpha=1;staticDirty=true;
    game.previousBody=game.body.map(copy);game.previousDirection=copy(game.direction);
    setState('levelup');
    const names=info.added.map(o=>o.name);
    const obstacleText=names.length?'Novo'+(names.length>1?'s':'')+' obstáculo'+(names.length>1?'s':'')+': '+names.join(', ')+'.':'Nenhum novo obstáculo foi inserido nesta transição.';
    setOverlay('Nível '+info.to+' alcançado!', 'A cobrinha ficou mais rápida. '+obstacleText, 'head_happy',true);
    makeAction('Continuar',()=>{
      if(uiState!=='levelup'||!game.resume())return;
      stepper.reset();lastTime=now();setState('playing');overlay.hidden=true;dirty=true;unlockAndPlay('resume');
      $('pauseButton').focus({preventScroll:true});announce('Nível '+game.level+'. Partida retomada.');
    },'primary','play');
    const next=discovered.find(c=>!learning.isCompleted(c.id));
    if(next)makeAction('Novo cartão: '+next.title,()=>openStudy(next.id),'secondary','bible');
    addLibraryAction();focusFirst();announce('Nível '+info.to+' alcançado. '+obstacleText+(next?' Novo cartão bíblico disponível.':''));
  }
  function confirmRestart(){
    setOverlay('Reiniciar partida?','A pontuação desta rodada será zerada. Seu recorde será preservado.','head_neutral',false,'confirm');
    makeAction('Reiniciar',startRound,'primary','restart');makeAction('Cancelar',()=>presentPause(),'secondary');focusFirst();
  }
  function confirmMenu(){
    setOverlay('Voltar ao início?','A rodada atual será encerrada. Seu recorde permanecerá salvo.','head_neutral',false,'confirm');
    makeAction('Voltar ao início',showMenu,'primary','home');makeAction('Cancelar',()=>presentPause(),'secondary');focusFirst();
  }
  function refreshMotion(){
    reducedMotion=Boolean(motionQuery?.matches||save.data.settings.reducedMotion);
    stage.dataset.reducedMotion=String(reducedMotion);
    if(reducedMotion){fx.length=0;consumed.length=0;floatingPoints.length=0;feeding.reset();delete $('scoreValue').dataset.pop;}
    requestDraw();
  }
  function addSettingsAction(){makeAction('Configurações',()=>{settingsReturn=uiState;showSettings();},'secondary');}
  function leaveSettings(){if(settingsReturn==='paused')presentPause();else showMenu();}
  function showSettings(){
    setOverlay('Configurações','Controle o som e os efeitos visuais. A preferência de acessibilidade do dispositivo também é respeitada.','head_neutral',false,'settings');
    $('keyboardHint').hidden=true;
    const motionLabel=()=>save.data.settings.reducedMotion?'Movimento reduzido: ligado':'Movimento reduzido: desligado';
    const button=makeAction(motionLabel(),()=>{
      save.data.settings.reducedMotion=!save.data.settings.reducedMotion;
      save.save();refreshMotion();button.setAttribute('aria-pressed',String(save.data.settings.reducedMotion));
      button.querySelector('span').textContent=motionLabel();
      announce(reducedMotion?'Movimento reduzido ativo.':'Movimento reduzido inativo.');
    },'secondary');
    button.setAttribute('aria-pressed',String(save.data.settings.reducedMotion));
    makeAction('Voltar',leaveSettings,'primary','home');focusFirst();
  }
  function finish(reason,complete=false){
    if(!roundCounted){save.recordRound(game.score,game.level);roundCounted=true;}
    stopGesture();pausedAlpha=1;stepper.reset();setState(complete?'complete':'gameover');syncHud();audio.stopAll();audio.play(complete?'complete':'gameover');
    const reasons={wall:'Você chegou ao limite do jardim.',self:'A cobrinha encontrou o próprio corpo.',obstacle:'A cobrinha encontrou um obstáculo.',no_space:'Não restaram células alcançáveis para novas frutas.'};
    setOverlay(complete?'Rodada concluída!':'Fim da partida',reasons[reason]||'Jogue novamente para superar sua pontuação.',complete?'head_happy':'head_sad',true);
    makeAction('Jogar novamente',startRound,'primary','restart');makeAction('Voltar ao início',showMenu,'secondary','home');addLibraryAction();focusFirst();
    announce((complete?'Rodada concluída. ':'Fim da partida. ')+'Pontuação '+game.score+'.');
  }

  function tick(time){
    if(uiState==='playing'){
      const elapsed=lastTime?time-lastTime:0;lastTime=time;
      if(elapsed>1000){pauseGame(true);render(pausedAlpha,visualClock.time);return;}
      visualClock.advance(elapsed,game.tickMs*5);
      stepper.advance(elapsed,()=>{
        const ev=game.step();
        if(ev.type==='collect'){
          save.recordCollect(game.score,game.level);const discovered=learning?.syncDiscoveries()||[];syncHud();collectVisuals(ev,visualClock.time);
          if(!ev.complete){if(ev.levelUp)audio.stopAll();audio.play(ev.levelUp?'level':'collect');}
          announce(ev.fruit.name+' coletada. '+game.score+' pontos.');
          if(ev.complete){finish('no_space',true);return false;}
          if(ev.levelUp){showLevelUp(ev.levelUp,discovered);return false;}
          const next=discovered.find(c=>!learning.isCompleted(c.id));
          if(next&&education){game.previousBody=game.body.map(copy);game.previousDirection=copy(game.direction);openStudy(next.id);pausedAlpha=1;return false;}
        }else if(ev.type==='collision'){finish(ev.reason);return false;}
        return uiState==='playing';
      });
      if(uiState==='playing')render(stepper.alpha,visualClock.time);
      else render(1,visualClock.time);
    }else if(dirty){render(pausedAlpha,visualClock.time);}
  }

  /* Gestos por Pointer Events. O gesto inteiro permanece no canvas. */
  let gesture=null;
  function swipeThreshold(){return clamp(canvas.getBoundingClientRect().width*.055,14,28);}
  function swipe(event){
    if(!gesture||gesture.id!==event.pointerId||uiState!=='playing')return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))<swipeThreshold())return;
    const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?DIRECTIONS.RIGHT:DIRECTIONS.LEFT):(dy>0?DIRECTIONS.DOWN:DIRECTIONS.UP);
    game.enqueue(dir);gesture.x=event.clientX;gesture.y=event.clientY;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(uiState!=='playing'||gesture||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
    try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  canvas.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;swipe(e);if(e.cancelable)e.preventDefault();},{passive:false});
  canvas.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;swipe(e);gesture=null;try{canvas.releasePointerCapture(e.pointerId);}catch(_){}});
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(gesture?.id===e.pointerId)gesture=null;});
  function stopGesture(){if(gesture){const id=gesture.id;gesture=null;try{canvas.releasePointerCapture(id);}catch(_){}}}
  document.addEventListener('keydown',e=>{
    if(education?.handleKey(e))return;
    if(typeof e.key!=='string')return;
    const k=e.key.length===1?e.key.toLowerCase():e.key;
    if(uiState==='playing'&&KEY_DIRECTIONS[k]){
      e.preventDefault();game.enqueue(KEY_DIRECTIONS[k]);return;
    }
    const focusedTag=(document.activeElement?.tagName||document.activeElement?.tag||'').toLowerCase();
    if((k==='Escape'||(k===' '&&focusedTag!=='button'))&&uiState==='playing'){
      e.preventDefault();stopGesture();pauseGame();return;
    }
    if(k==='Escape'&&dialogMode==='settings'&&!overlay.hidden){e.preventDefault();leaveSettings();return;}
    if(k==='Escape'&&uiState==='paused'){e.preventDefault();if(dialogMode==='confirm')presentPause();else resumeGame();return;}
    if(k==='Tab'&&!overlay.hidden){
      const buttons=Array.from(actions.querySelectorAll('button')).filter(b=>!b.disabled&&!b.hidden);if(!$('dialogSoundButton').hidden)buttons.push($('dialogSoundButton'));
      if(buttons.length){const first=buttons[0],last=buttons[buttons.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    }
  });
  for(const [id,iconId] of [['soundButton','soundIcon'],['pauseButton','pauseIcon']]){
    const button=$(id),img=$(iconId);
    if(img){const fallback=button.querySelector('.icon-fallback');const sync=ok=>{img.hidden=!ok;if(fallback)fallback.hidden=ok;};
      img.addEventListener('error',()=>sync(false));img.addEventListener('load',()=>sync(true));
      if(img.complete&&img.naturalWidth===0)sync(false);
    }
  }
  canvas.addEventListener('contextmenu',e=>{if(uiState==='playing')e.preventDefault();});
  if(education)$('learningButton').addEventListener('click',()=>openStudy());
  $('pauseButton').addEventListener('click',()=>{stopGesture();pauseGame();});
  $('soundButton').addEventListener('click',toggleSound);$('dialogSoundButton').addEventListener('click',toggleSound);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopGesture();pauseGame(true);audio.stopAll();}});
  motionQuery?.addEventListener?.('change',refreshMotion);
  canvas.addEventListener('contextlost',e=>{e.preventDefault();stopGesture();pauseGame(true);renderSuspended=true;announce('Renderização temporariamente indisponível.');});
  canvas.addEventListener('contextrestored',()=>{renderSuspended=false;staticDirty=true;requestDraw();});
  global.addEventListener('blur',()=>{stopGesture();pauseGame(true);});
  global.addEventListener('resize',()=>{stopGesture();if(uiState==='playing')pauseGame(true);resize();});
  if(global.ResizeObserver)new ResizeObserver(resize).observe(stage);
  if(!ctx){
    setState('loading');$('loadingMeter').hidden=true;$('overlayText').textContent='Este navegador não disponibiliza o Canvas 2D. Abra o jogo em um navegador compatível.';return;
  }
  resize();syncHud();syncSoundUI();requestDraw();
  loadAll().catch(()=>{loaded=true;missing++;$('loadingMeter').hidden=true;$('assetNotice').hidden=false;$('assetNotice').textContent='Alguns recursos não puderam ser carregados. Usando gráficos alternativos.';showMenu();});
})(typeof globalThis!=='undefined'?globalThis:this);
