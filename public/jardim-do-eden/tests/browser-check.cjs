'use strict';
/* QA opcional de navegador, sem dependências para executar o próprio jogo.
   Requer Playwright e Chromium instalados apenas no ambiente de teste.
   npm install --no-save playwright && npx playwright install chromium
   node tests/browser-check.cjs
   O teste não substitui dispositivos físicos. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const viewports=[
 {width:320,height:568,mobile:true},{width:390,height:844,mobile:true},
 {width:430,height:932,mobile:true},{width:768,height:1024,mobile:true},
 {width:844,height:390,mobile:true},{width:1366,height:768,mobile:false}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const viewport of viewports){
   const {width,height,mobile}=viewport;
   const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?3:1,offline:true});
   const page=await context.newPage();const errors=[],remote=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/i.test(r.url()))remote.push(r.url());});
   await page.addInitScript(()=>{Math.random=()=>0;});
   await page.goto(url);await page.locator('#gameStage[data-state="menu"]').waitFor();
   const stage=await page.locator('#gameStage').boundingBox();
   assert.ok(stage&&Math.abs(stage.width/stage.height-9/16)<.005);
   const canvas=await page.locator('#gameCanvas').evaluate(e=>({width:e.width,height:e.height}));
   assert.ok(canvas.width*canvas.height<=1800000);
   async function checkDialog(selector){
    const r=await page.locator(selector).boundingBox();
    assert.ok(r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=width+1&&r.y+r.height<=height+1,JSON.stringify(r));
   }
   await checkDialog('.dialog-panel');
   await page.getByRole('button',{name:'Biblioteca bíblica',exact:true}).click();
   await checkDialog('.education-panel');
   assert.equal(await page.locator('.lesson-row').count(),6);
   await page.locator('.lesson-row').last().click();
   await page.getByRole('button',{name:'Responder desafio',exact:true}).click();
   await page.getByRole('button',{name:'Jesus Cristo',exact:true}).click();
   await page.getByText('Resposta correta!',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Fechar estudo',exact:true}).click();
   assert.match(await page.locator('#overlayText').textContent(),/1\/6 temas concluídos/);
   await page.getByRole('button',{name:'Configurações',exact:true}).click();
   await page.getByRole('button',{name:'Movimento reduzido: desligado',exact:true}).click();
   assert.equal(await page.locator('#gameStage').getAttribute('data-reduced-motion'),'true');
   await page.getByRole('button',{name:'Voltar',exact:true}).click();
   await page.getByRole('button',{name:'Jogar',exact:true}).click();
   await page.waitForFunction(()=>document.getElementById('fruitValue').textContent==='1 fruta');
   // Emular gesto pelas APIs do Chromium quando o contexto é touch.
   if(mobile){
    const c=await page.locator('#gameCanvas').boundingBox(),x=c.x+c.width*.5,y=c.y+c.height*.55;
    const cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-45}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
   }else await page.keyboard.press('ArrowUp');
   await page.getByRole('button',{name:'Pausar partida',exact:true}).click();
   await page.locator('#gameStage[data-state="paused"]').waitFor();
   const score=await page.locator('#scoreValue').textContent();
   await page.waitForTimeout(350);assert.equal(await page.locator('#scoreValue').textContent(),score);
   await page.getByRole('button',{name:'Continuar',exact:true}).click();
   await page.locator('#gameStage[data-state="playing"]').waitFor();
   assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
   await page.close();await context.close();
   console.log('PASS navegador '+width+'×'+height+'; proporção, orçamento, estudo, configurações, controles, pausa, sem requisições externas.');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
