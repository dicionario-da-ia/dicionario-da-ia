(function(global){
  'use strict';
  /* Progresso de aprendizagem: nenhuma mutação de score, nível ou corpo. */
  class LearningEngine {
    constructor(store,content){
      this.store=store;
      this.cards=content.questions.slice().sort((a,b)=>a.threshold-b.threshold);
      this.byId=new Map(this.cards.map(c=>[c.id,c]));
      const old=store.data.learning||{};
      const valid=items=>Array.isArray(items)?[...new Set(items.filter(id=>this.byId.has(id)))]:[];
      const attempts={};
      for(const c of this.cards){
        const n=old.attemptsByCard?.[c.id];
        if(Number.isSafeInteger(n)&&n>0)attempts[c.id]=n;
      }
      store.data.learning={unlocked:valid(old.unlocked),completed:valid(old.completed),attemptsByCard:attempts};
      this.syncDiscoveries();
    }
    get data(){return this.store.data.learning;}
    get progress(){return {discovered:this.data.unlocked.length,completed:this.data.completed.length,total:this.cards.length};}
    getCard(id){return this.byId.get(id)||null;}
    isDiscovered(id){return this.data.unlocked.includes(id);}
    isCompleted(id){return this.data.completed.includes(id);}
    syncDiscoveries(){
      const total=this.store.data.stats.totalFruits||0;
      const unlocked=this.cards.filter(c=>total>=c.threshold&&!this.isDiscovered(c.id));
      for(const card of unlocked)this.data.unlocked.push(card.id);
      if(unlocked.length)this.store.save();
      return unlocked;
    }
    answer(id,index){
      const card=this.getCard(id);
      if(!card||!Number.isInteger(index)||index<0||index>=card.choices.length)return null;
      this.data.attemptsByCard[id]=Math.min(Number.MAX_SAFE_INTEGER,(this.data.attemptsByCard[id]||0)+1);
      const correct=index===card.correct_index,newlyCompleted=correct&&!this.isCompleted(id);
      if(newlyCompleted)this.data.completed.push(id);
      this.store.save();
      return {correct,newlyCompleted,correctChoice:card.choices[card.correct_index],feedback:card.feedback,reference:card.reference,complete:this.progress.completed===this.progress.total};
    }
    clearAnswers(){
      this.data.completed=[];this.data.attemptsByCard={};this.store.save();
    }
  }
  class EducationScreen {
    constructor({model,root,onClose,onAnswer,onChange}){
      this.model=model;this.root=root;this.onClose=onClose;this.onAnswer=onAnswer;this.onChange=onChange;
      this.body=root.querySelector('.education-body');
      this.title=root.querySelector('.education-title');
      this.closeButton=root.querySelector('.education-close');
      this.closeButton.addEventListener('click',()=>this.close());
      this.opened=false;this.current=null;this.view='library';
    }
    el(tag,cls,text){
      const elem=document.createElement(tag);
      if(cls)elem.className=cls;
      if(text!==undefined)elem.textContent=text;
      return elem;
    }
    button(label,fn,cls='education-button'){
      const b=this.el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;
    }
    art(card,thumbnail=false){
      const wrap=this.el('div',thumbnail?'lesson-thumb':'lesson-art');
      const img=this.el('img');img.src=card.art;img.alt='';img.draggable=false;img.loading=thumbnail?'lazy':'eager';
      img.addEventListener('error',()=>{wrap.hidden=true;});wrap.append(img);return wrap;
    }
    setView(title,view){
      this.view=view;this.title.textContent=title;this.body.replaceChildren();this.body.scrollTop=0;
    }
    focusHeading(){this.title.focus({preventScroll:true});}
    show(id=null){
      this.opened=true;this.root.hidden=false;
      if(id&&this.model.getCard(id))this.lesson(id);else this.library();
    }
    close(){
      if(!this.opened)return;
      this.opened=false;this.root.hidden=true;this.current=null;this.onClose?.();
    }
    handleKey(e){
      if(!this.opened)return false;
      if(e.key==='Escape'){
        e.preventDefault();if(this.view!=='library')this.library();else this.close();return true;
      }
      if(e.key==='Tab'){
        const buttons=Array.from(this.root.querySelectorAll('button')).filter(b=>!b.disabled&&!b.hidden);
        if(buttons.length){
          const first=buttons[0],last=buttons[buttons.length-1];
          if(e.shiftKey&&(document.activeElement===first||document.activeElement===this.title)){e.preventDefault();last.focus();}
          else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        }
      }
      return true;
    }
    library(){
      this.current=null;this.setView('Biblioteca bíblica','library');
      const p=this.model.progress;
      const progress=this.el('div','learning-summary');
      const bar=this.el('progress','learning-meter');bar.max=p.total;bar.value=p.completed;bar.setAttribute('aria-label','Temas concluídos');
      progress.append(this.el('strong','',p.completed+' de '+p.total+' temas concluídos'),bar,
        this.el('p','learning-muted',p.discovered+' de '+p.total+' cartões descobertos no jardim.'));
      if(p.completed===p.total)progress.append(this.el('p','learning-completed','Trilha de estudo concluída! Revise os seis temas abaixo sempre que desejar.'));
      this.body.append(progress);
      const list=this.el('div','lesson-list');
      for(const card of this.model.cards){
        const item=this.button('',()=>this.lesson(card.id),'lesson-row');
        const details=this.el('div','lesson-row-text');
        const state=this.model.isCompleted(card.id)?'Concluído · Revisar':this.model.isDiscovered(card.id)?'Descoberto · Estudar':'Estudar livremente · Descoberta: '+card.threshold+' frutas';
        details.append(this.el('strong','',card.title),this.el('span','lesson-reference',card.reference),this.el('span','lesson-status',state));
        item.append(this.art(card,true),details);list.append(item);
      }
      this.body.append(list,
        this.el('p','learning-note','As referências indicam leituras na Bíblia. Os textos são paráfrases e explicações reformadas. A cobrinha é fictícia. Nenhuma conquista no jogo representa mérito espiritual.'));
      const reset=this.button('Limpar respostas registradas',()=>this.confirmClear(),'education-text-button');reset.disabled=p.completed===0&&!Object.keys(this.model.data.attemptsByCard).length;
      this.body.append(reset);this.focusHeading();
    }
    confirmClear(){
      this.setView('Limpar aprendizagem?','confirm');
      this.body.append(this.el('p','learning-paragraph','Serão apagadas as respostas, tentativas e conclusões dos seis temas. Suas descobertas no jardim, recordes, partidas e preferências serão preservados.'),
        this.button('Limpar respostas',()=>{this.model.clearAnswers();this.onChange?.();this.library();}),
        this.button('Cancelar',()=>this.library(),'education-button secondary'));this.focusHeading();
    }
    lesson(id){
      const card=this.model.getCard(id);if(!card)return this.library();
      this.current=id;this.setView(card.title,'lesson');
      this.body.append(this.art(card),this.el('p','lesson-reference detail-reference',card.reference),
        this.el('h3','lesson-subtitle','O que a Bíblia ensina'),this.el('p','learning-paragraph',card.teaching),
        this.el('div','doctrine-box'));
      const doctrinal=this.body.lastElementChild;
      doctrinal.append(this.el('h3','lesson-subtitle','Compreensão reformada'),this.el('p','learning-paragraph',card.doctrine));
      this.body.append(this.button(this.model.isCompleted(id)?'Refazer desafio':'Responder desafio',()=>this.question(id)),
        this.button('Ver todos os temas',()=>this.library(),'education-button secondary'));
      this.focusHeading();
    }
    question(id){
      const card=this.model.getCard(id);if(!card)return this.library();
      this.current=id;this.setView('Desafio bíblico','question');
      this.body.append(this.el('p','lesson-reference detail-reference',card.title+' · '+card.reference),
        this.el('h3','question-text',card.question));
      const options=this.el('div','question-options');
      let answered=false;
      card.choices.forEach((choice,index)=>{
        options.append(this.button(choice,()=>{
          if(answered)return;answered=true;
          const result=this.model.answer(id,index);
          if(result){this.onChange?.();this.onAnswer?.(result);this.feedback(id,result);}
        },'answer-choice'));
      });
      this.body.append(options,this.button('Rever o conteúdo',()=>this.lesson(id),'education-button secondary'));
      this.focusHeading();
    }
    feedback(id,result){
      const card=this.model.getCard(id);
      this.setView(result.correct?'Resposta correta!':'Vamos aprender juntos','feedback');
      const box=this.el('div','feedback-box '+(result.correct?'correct':'review'));
      box.append(this.el('strong','',result.correct?'Muito bem!':'Resposta correta: '+result.correctChoice),
        this.el('p','learning-paragraph',result.feedback),this.el('p','lesson-reference',result.reference));
      this.body.append(box);
      if(result.correct){
        this.body.append(this.el('p','learning-paragraph',result.complete?'Você concluiu os seis temas da trilha. Releia as referências e revise o conteúdo na biblioteca.':'Tema registrado como concluído. Continue estudando as Escrituras.'));
        this.body.append(this.button('Ver biblioteca',()=>this.library()));
      }else{
        this.body.append(this.el('p','learning-paragraph','Você pode tentar novamente sem perder pontos ou alterar a partida.'),
          this.button('Tentar novamente',()=>this.question(id)),this.button('Rever o conteúdo',()=>this.lesson(id),'education-button secondary'));
      }
      this.body.append(this.button('Fechar estudo',()=>this.close(),'education-button secondary'));
      this.focusHeading();
    }
  }
  const exported={LearningEngine,EducationScreen};
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;
  global.EdenEducation=exported;
})(typeof globalThis!=='undefined'?globalThis:this);
