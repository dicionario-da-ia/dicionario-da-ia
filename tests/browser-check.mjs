// Verificação funcional em navegador real, sem dependências: abre o Chrome em modo headless e o
// controla pelo protocolo DevTools usando o WebSocket nativo do Node.
//
// Uso: node scripts/build.mjs && node tests/browser-check.mjs
// Requer Chrome ou Edge instalado (ou a variável CHROME_PATH). Não roda no CI nem em `node --test`.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../scripts/serve.mjs';

const SITE = resolve(fileURLToPath(new URL('../site', import.meta.url)));
const WIDTHS = [320, 375, 390, 640, 768, 1024, 1280, 1536, 1920];
const LESSON = '/lessons/01-fundamentos/01-introducao-a-ia/';
const PAGES = ['/', LESSON, '/termos/rag/', '/tutoriais/mcp-primeiro-servidor/', '/pagina-inexistente'];
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((path) => path && existsSync(path));

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const problems = [];
const report = {};
let context = 'início';
const fail = (message) => problems.push(`${context}: ${message}`);

if (!existsSync(join(SITE, 'index.html'))) throw new Error('site/ não existe. Rode antes: node scripts/build.mjs');
if (!CHROME) throw new Error('Chrome ou Edge não encontrado. Defina CHROME_PATH.');

const server = createServer(SITE).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = mkdtempSync(join(tmpdir(), 'dia-chrome-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

async function connect() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return new WebSocket(page.webSocketDebuggerUrl);
    } catch { /* o navegador ainda está subindo */ }
    await sleep(200);
  }
  throw new Error('não foi possível conectar ao navegador');
}

const socket = await connect();
await new Promise((done) => socket.addEventListener('open', done, { once: true }));

let nextId = 0;
const pending = new Map();
const listeners = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const { done, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else done(message.result);
  } else (listeners.get(message.method) ?? []).forEach((listener) => listener(message.params));
});
const send = (method, params = {}) => new Promise((done, reject) => {
  pending.set(++nextId, { done, reject });
  socket.send(JSON.stringify({ id: nextId, method, params }));
});
const on = (method, listener) => listeners.set(method, [...(listeners.get(method) ?? []), listener]);
const once = (method) => new Promise((done) => {
  const listener = (params) => {
    listeners.set(method, listeners.get(method).filter((item) => item !== listener));
    done(params);
  };
  on(method, listener);
});

async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(`${context}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
  return result.value;
}

async function open(path, width = 1280) {
  context = `${path} em ${width}px`;
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url: origin + path });
  await loaded;
  await sleep(120);
}

async function press(key, code, keyCode, modifiers = 0) {
  const event = { key, code, windowsVirtualKeyCode: keyCode, modifiers };
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...event });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
}

await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable'].map((method) => send(method)));
on('Runtime.exceptionThrown', ({ exceptionDetails }) => fail(`exceção: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`));
on('Runtime.consoleAPICalled', ({ type, args }) => {
  if (type === 'error' || type === 'warning') fail(`console.${type}: ${args.map((arg) => arg.value ?? arg.description).join(' ')}`);
});
on('Log.entryAdded', ({ entry }) => {
  // A página inexistente responde 404 de propósito; o navegador registra isso no console.
  if (entry.level === 'error' && !(entry.url ?? '').endsWith('/pagina-inexistente')) fail(`console: ${entry.text} ${entry.url ?? ''}`);
});
on('Network.requestWillBeSent', ({ request }) => {
  if (!request.url.startsWith(origin) && !/^(data|about|blob):/.test(request.url)) fail(`requisição a outra origem: ${request.url}`);
});
on('Network.responseReceived', ({ response }) => {
  if (response.status >= 400 && !response.url.endsWith('/pagina-inexistente')) fail(`resposta ${response.status}: ${response.url}`);
});

try {
  // 1. Nove larguras × cinco páginas: sem rolagem horizontal, sem erro de console, sem recurso externo.
  report.larguras = {};
  for (const width of WIDTHS) {
    const overflowing = [];
    for (const path of PAGES) {
      await open(path, width);
      const overflow = await evaluate('document.documentElement.scrollWidth - window.innerWidth');
      if (overflow > 0) { overflowing.push(path); fail(`rolagem horizontal de ${overflow}px`); }
    }
    report.larguras[width] = overflowing.length ? `transborda em ${overflowing.join(', ')}` : 'ok';
  }

  // 2. Teclado: percorre a página inicial inteira com Tab; todo elemento focado precisa ter contorno visível.
  await open('/', 1280);
  const stops = [];
  for (let i = 0; i < 600; i++) {
    await press('Tab', 'Tab', 9);
    const stop = await evaluate(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return { name: el.tagName.toLowerCase() + ' "' + (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40) + '"',
        outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0, visible: box.width > 0 && box.height > 0 };
    })()`);
    if (!stop) break;
    stops.push(stop);
  }
  report.teclado = {
    paradas: stops.length,
    primeira: stops[0]?.name,
    semContorno: stops.filter((stop) => !stop.outline).map((stop) => stop.name),
    invisiveis: stops.filter((stop) => !stop.visible).map((stop) => stop.name),
  };
  if (!stops[0]?.name.includes('Pular para o conteúdo')) fail('o primeiro Tab não leva ao link "Pular para o conteúdo"');
  for (const name of report.teclado.semContorno) fail(`foco sem contorno visível: ${name}`);
  for (const name of report.teclado.invisiveis) fail(`foco em elemento invisível: ${name}`);

  // 3. Pesquisa global pelo teclado: Ctrl+K abre, Escape fecha.
  await open(LESSON, 1280);
  await press('k', 'KeyK', 75, 2);
  const searchOpen = await evaluate('!!document.querySelector(".search-dialog")?.open && document.activeElement.id === "search-input"');
  await press('Escape', 'Escape', 27);
  const searchClosed = await evaluate('!document.querySelector(".search-dialog").open');
  report.pesquisa = { ctrlK: searchOpen, escape: searchClosed };
  if (!searchOpen) fail('Ctrl+K não abriu a pesquisa com o foco no campo');
  if (!searchClosed) fail('Escape não fechou a pesquisa');

  // 4. Progresso: concluir a aula e recarregar.
  await evaluate('localStorage.clear(); document.querySelector("[data-lesson-complete]").click()');
  await open(LESSON, 1280);
  const kept = await evaluate('document.querySelector("[data-lesson-complete]").getAttribute("aria-pressed") === "true"');
  await open('/', 1280);
  const track = await evaluate('document.querySelector(\'[data-track-progress="01"] [data-progress-text]\').textContent');
  await evaluate('localStorage.clear()');
  report.progresso = { mantidoAoRecarregar: kept, trilha01: track };
  if (!kept || !track.startsWith('1 de 1')) fail('progresso não persistiu após recarregar');

  // 5. Sem JavaScript: o conteúdo continua legível e o menu móvel fica aberto.
  await send('Emulation.setScriptExecutionDisabled', { value: true });
  await open(LESSON, 320);
  const lessonNoJs = await evaluate(`({
    texto: document.querySelector('.prose').innerText.length,
    menuVisivel: getComputedStyle(document.getElementById('nav')).display !== 'none',
    botaoMenuOculto: getComputedStyle(document.querySelector('.nav-toggle')).display === 'none',
    gabaritos: [...document.querySelectorAll('.quiz-answer')].filter((el) => getComputedStyle(el).display !== 'none').length,
    controlesOcultos: [...document.querySelectorAll('[data-js]')].every((el) => getComputedStyle(el).display === 'none'),
    transborda: document.documentElement.scrollWidth - window.innerWidth,
  })`);
  await open('/', 320);
  const homeNoJs = await evaluate(`({
    termos: [...document.querySelectorAll('[data-term]')].filter((el) => getComputedStyle(el).display !== 'none').length,
    tutoriais: [...document.querySelectorAll('[data-filter-item]')].filter((el) => getComputedStyle(el).display !== 'none').length,
    passosDoLaboratorio: [...document.querySelectorAll('.lab-steps li')].filter((el) => getComputedStyle(el).display !== 'none').length,
    controlesOcultos: [...document.querySelectorAll('[data-js]')].every((el) => getComputedStyle(el).display === 'none'),
    transborda: document.documentElement.scrollWidth - window.innerWidth,
  })`);
  await send('Emulation.setScriptExecutionDisabled', { value: false });
  report.semJavaScript = { aula: lessonNoJs, inicio: homeNoJs };
  context = 'sem JavaScript';
  if (lessonNoJs.texto < 1000) fail('texto da aula não está legível');
  if (!lessonNoJs.menuVisivel || !lessonNoJs.botaoMenuOculto) fail('menu móvel não ficou aberto');
  if (lessonNoJs.gabaritos !== 3) fail(`gabarito do quiz visível em ${lessonNoJs.gabaritos} de 3 questões`);
  if (!lessonNoJs.controlesOcultos || !homeNoJs.controlesOcultos) fail('há controle que depende de script visível');
  if (homeNoJs.termos !== 21 || homeNoJs.tutoriais !== 15) fail(`listagem incompleta: ${homeNoJs.termos} termos, ${homeNoJs.tutoriais} tutoriais`);
  if (homeNoJs.passosDoLaboratorio < 40) fail(`só ${homeNoJs.passosDoLaboratorio} passos do laboratório visíveis`);
  if (lessonNoJs.transborda > 0 || homeNoJs.transborda > 0) fail('rolagem horizontal');
} finally {
  socket.close();
  chrome.kill();
  server.close();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}

console.log(JSON.stringify(report, null, 2));
if (problems.length) {
  console.error(`\n${problems.length} problema(s):\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else console.log('\nNenhum problema encontrado.');
