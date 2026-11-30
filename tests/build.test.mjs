import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { build, checkInternalLinks, checkOgImage, createAssetUrl } from '../scripts/build.mjs';
import { createServer } from '../scripts/serve.mjs';
import { BuildError } from '../scripts/validate.mjs';
import { fixture, tempDir } from './helpers.mjs';

function buildFixture(file, mutate) {
  const out = join(tempDir(), 'site');
  build({ root: fixture(file, mutate), out, check: false });
  return out;
}

test('build gera index.html e 404.html com o conteúdo da configuração', () => {
  const out = buildFixture();
  const index = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(index, /<html lang="pt-BR">/);
  assert.match(index, /<h1>Site de Teste<\/h1>/);
  assert.match(index, /<link rel="canonical" href="https:\/\/example\.test\/">/);
  assert.ok(existsSync(join(out, '404.html')));
});

test('INV-03: texto da configuração chega escapado ao HTML', () => {
  const out = buildFixture('config/site.json', (c) => { c.name = '<script>alert(1)</script>'; });
  const index = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(!index.includes('<script>alert(1)'));
  assert.ok(index.includes('&lt;script&gt;alert(1)'));
});

test('--check não escreve nada', () => {
  const out = join(tempDir(), 'site');
  build({ root: fixture(), out, check: true });
  assert.equal(existsSync(out), false);
});

test('build não copia vendor nem o logo original', () => {
  const out = buildFixture();
  assert.equal(existsSync(join(out, 'assets', 'vendor')), false);
  assert.equal(existsSync(join(out, 'assets', 'images', 'brand', 'logo-original.png')), false);
  assert.ok(existsSync(join(out, 'assets', 'images', 'author', 'vinicius-istofel.webp')));
});

test('build recusa diretório de saída que conteria o projeto', () => {
  assert.throws(() => build({ root: fixture(), out: join(import.meta.dirname, '..'), check: false }),
    /saída recusado/);
});

test('createAssetUrl: hash estável pelo conteúdo; asset ausente é BuildError', () => {
  const out = tempDir();
  mkdirSync(join(out, 'assets', 'css'), { recursive: true });
  writeFileSync(join(out, 'assets', 'css', 'a.css'), 'body{}');
  const first = createAssetUrl(out)('css/a.css');
  assert.match(first, /^\/assets\/css\/a\.css\?v=[0-9a-f]{8}$/);
  assert.equal(createAssetUrl(out)('css/a.css'), first);
  writeFileSync(join(out, 'assets', 'css', 'a.css'), 'body{margin:0}');
  assert.notEqual(createAssetUrl(out)('css/a.css'), first);
  assert.throws(() => createAssetUrl(out)('css/nada.css'), BuildError);
  assert.throws(() => createAssetUrl(out)('../../fora.css'), BuildError);
});

test('INV-02: link interno quebrado interrompe o build apontando origem e destino', () => {
  const out = tempDir();
  mkdirSync(join(out, 'termos', 'rag'), { recursive: true });
  writeFileSync(join(out, 'termos', 'rag', 'index.html'), '');
  writeFileSync(join(out, 'index.html'),
    '<a href="/termos/rag/">ok</a><a href="/#x">ok</a><a href="https://a.test/">ok</a>'
    + '<a href="/termos/nada/">x</a><img src="/assets/x.png?v=1">');
  assert.throws(() => checkInternalLinks(out), (err) => {
    assert.deepEqual(err.errors.map((e) => e.message).sort(), [
      'index.html: /assets/x.png: link interno quebrado',
      'index.html: /termos/nada/: link interno quebrado',
    ]);
    return true;
  });
});

test('servidor local: 200 na raiz, 404 com a página de erro, sem escapar do diretório', async (t) => {
  const out = buildFixture();
  writeFileSync(join(out, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
  const server = createServer(out).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise((done) => server.once('listening', done));
  const base = `http://127.0.0.1:${server.address().port}`;

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await home.text(), /Site de Teste/);

  const missing = await fetch(`${base}/nada`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /Página não encontrada/);

  const escape = await fetch(`${base}/..%2F..%2Fconfig%2Fsite.json`);
  assert.equal(escape.status, 404);
});

const PROJECT = join(import.meta.dirname, '..');
const ALLOWED_COLORS = ['#fff', '#ffffff', '#000', '#000000', '#00195e'];

test('INV-06: CSS e SVG usam só as três cores, sem gradiente nem transparência', () => {
  const css = readFileSync(join(PROJECT, 'assets/css/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const svgs = readdirSync(PROJECT, { recursive: true })
    .filter((f) => f.endsWith('.svg') && /^(assets|templates|public)[\/]/.test(f))
    .map((f) => readFileSync(join(PROJECT, f), 'utf8'));

  for (const source of [css, ...svgs]) {
    for (const [color] of source.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
      assert.ok(ALLOWED_COLORS.includes(color.toLowerCase()), `cor não permitida: ${color}`);
    }
    assert.doesNotMatch(source, /gradient|rgba?\(|hsla?\(|color-mix|\bopacity\b|\bfilter\s*:/i);
  }
});

test('ADR-04: página e CSS referenciam assets com hash', () => {
  const out = buildFixture();
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /href="\/assets\/css\/style\.css\?v=[0-9a-f]{8}"/);
  const css = readFileSync(join(out, 'assets/css/style.css'), 'utf8');
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(urls.length >= 6);
  for (const url of urls) assert.match(url, /^"\/assets\/(fonts|images)\/[\w/-]+\.(woff2|svg)\?v=[0-9a-f]{8}"$/);
});

test('INV-05: HTML gerado não tem script inline, atributo style nem manipulador on*', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")/i);
  assert.doesNotMatch(html, /\sstyle\s*=/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
});

test('RF-01 e RF-18: cabeçalho, rodapé e metadados gerados a partir da configuração', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  for (const piece of [
    '<a class="skip-link" href="#conteudo">',
    'type="button" aria-expanded="false" aria-controls="nav">Menu</button>',
    '<nav class="site-nav" id="nav" aria-label="Principal">',
    '<li><a href="/#trilhas">Trilhas</a></li>',
    '<meta property="og:image" content="https://example.test/og.png">',
    `© ${new Date().getFullYear()} Pessoa Autora. Código sob licença MIT. Conteúdo sob licença CC BY 4.0.`,
  ]) assert.ok(html.includes(piece), piece);
  assert.match(html, /<noscript><link rel="stylesheet" href="\/assets\/css\/nojs\.css\?v=[0-9a-f]{8}"><\/noscript>/);
  assert.match(html, /<script src="\/assets\/js\/common\.js\?v=[0-9a-f]{8}" defer><\/script>/);
});

test('RF-18: documento legal pendente não vira link; publicado vira', () => {
  const pending = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  assert.ok(pending.includes('<li>Política de Privacidade <span class="tag tag--pending">pendente de publicação</span></li>'));
  assert.ok(!pending.includes('>Termos de Uso</a>'));

  const out = buildFixture('config/site.json', (c) => { c.legal.terms = 'https://example.test/termos'; });
  assert.ok(readFileSync(join(out, 'index.html'), 'utf8').includes('<a href="https://example.test/termos">Termos de Uso</a>'));
});

test('todo link externo abre em nova aba com rel seguro', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  const external = [...html.matchAll(/<a [^>]*href="https:[^>]*>/g)].map((m) => m[0]);
  assert.ok(external.length >= 5);
  for (const tag of external) assert.match(tag, /target="_blank" rel="noopener noreferrer"/);
});

test('home: seções institucionais na ordem do PRD', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  const order = ['class="hero"', 'id="comece"', 'class="marquee"', 'id="tecnologias"', 'id="videos"',
    'id="seguranca"', 'id="sobre"', 'id="comunidade"', 'id="faq"'].map((piece) => html.indexOf(piece));
  assert.ok(order.every((at) => at > -1), `seção ausente: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('home: conteúdo não publicado aparece com rótulo e sem link', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  assert.ok(html.includes('<span class="tag tag--pending">Em breve</span>'));
  assert.ok(html.includes('<h3 class="card-title">Vídeo A</h3>'));
});

test('build falha apontando o ícone quando ele não existe', () => {
  assert.throws(() => buildFixture('data/paths.json', (p) => { p[0].icon = 'nao-existe'; }),
    (err) => err instanceof BuildError && /templates\/icons: nao-existe: ícone não existe/.test(err.message));
});

test('RF-05: cada termo tem página própria com relacionados, referências e dados estruturados', () => {
  const out = buildFixture();
  const page = readFileSync(join(out, 'termos', 'rag', 'index.html'), 'utf8');
  for (const piece of [
    '<title>RAG: o que é | Site de Teste</title>',
    '<link rel="canonical" href="https://example.test/termos/rag/">',
    '<meta name="description" content="Busca antes de responder.">',
    '<li aria-current="page">RAG</li>',
    '<h1 class="page-title">RAG</h1>',
    'href="/termos/alucinacao/">Alucinação</a>',
    '<a href="https://example.test/rag" target="_blank" rel="noopener noreferrer">Fonte</a>',
    '"@type":"DefinedTerm"',
    '"@type":"BreadcrumbList"',
  ]) assert.ok(page.includes(piece), piece);

  const semReferencias = readFileSync(join(out, 'termos', 'alucinacao', 'index.html'), 'utf8');
  assert.ok(!semReferencias.includes('<h2>Referências</h2>'));
});

test('RF-05: home lista os termos em ordem alfabética, com texto de busca sem acentos', () => {
  const html = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  assert.ok(html.indexOf('data-search="alucinacao resposta inventada."') > -1);
  assert.ok(html.indexOf('data-search="alucinacao') < html.indexOf('data-search="rag '));
  assert.ok(html.includes('data-category="tecnicas"'));
  assert.match(html, /<script src="\/assets\/js\/glossary\.js\?v=[0-9a-f]{8}" defer><\/script>/);
  assert.ok(html.includes('"@type":"WebSite"') && html.includes('"@type":"Person"'));
});

test('INV-03: JSON-LD com texto hostil não fecha o script', () => {
  const out = buildFixture('data/glossary.json', (g) => { g.terms[0].simple = '</script><script>alert(1)</script>'; });
  const page = readFileSync(join(out, 'termos', 'rag', 'index.html'), 'utf8');
  assert.ok(!page.includes('<script>alert(1)'));
  assert.ok(page.includes('\\u003c/script>'));
});

test('RF-07: aula publicada tem página completa e legível sem scripts', () => {
  const out = buildFixture();
  const page = readFileSync(join(out, 'lessons', '01-teste', '01-aula-teste', 'index.html'), 'utf8');
  for (const piece of [
    '<title>Aula de Teste | Site de Teste</title>',
    '<link rel="canonical" href="https://example.test/lessons/01-teste/01-aula-teste/">',
    '<meta name="description" content="Descrição da aula de teste.">',
    'data-lesson-id="01-teste/01-aula-teste"',
    '<li><a href="/#trilha-01">Trilha 01</a></li>',
    'Trilha 01 · Trilha teste · 10 min',
    '<strong>Conteúdo provisório, em revisão.</strong>',
    '<li>Aprender algo.</li>',
    '<h2 id="primeira-secao">Primeira seção</h2>',
    'Texto da aula com <a href="/termos/rag/">um termo</a>.',
    '<figure class="code" data-lang="python">',
    '<li class="toc-level-2"><a href="#primeira-secao">Primeira seção</a></li>',
    '<li class="toc-level-3"><a href="#detalhe">Detalhe</a></li>',
    '<strong>Ver todas as trilhas</strong>',
    '"@type":"LearningResource"',
  ]) assert.ok(page.includes(piece), piece);
});

test('INV-01: aula e trilha não publicadas aparecem com rótulo, sem link e sem página', () => {
  const out = buildFixture();
  const home = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(home.includes('<span data-lesson-link="01-teste/01-aula-teste"><a href="/lessons/01-teste/01-aula-teste/">Aula de Teste</a>'));
  assert.ok(home.includes('<li><span>Aula Futura</span> <span class="tag tag--pending">Em breve</span></li>'));
  assert.ok(!home.includes('02-aula-futura'));
  assert.equal(existsSync(join(out, 'lessons', '01-teste', '02-aula-futura')), false);
  assert.equal(existsSync(join(out, 'lessons', '02-dois')), false);
  for (const id of ['01', '02', '03', '04', '05', '06', '07']) assert.ok(home.includes(`id="trilha-${id}"`), id);
});

test('RF-03: caminho de entrada leva à primeira aula publicada, ou ao card da trilha', () => {
  const home = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  assert.ok(home.includes('<h3 class="card-title"><a href="/lessons/01-teste/01-aula-teste/">Caminho 1</a></h3>'));
  assert.ok(home.includes('<h3 class="card-title"><a href="/#trilha-02">Caminho 2</a></h3>'));
});

test('RF-08: quiz sai com perguntas, gabarito legível sem scripts e só carrega quiz.js quando existe', () => {
  const out = buildFixture();
  const page = readFileSync(join(out, 'lessons/01-teste/01-aula-teste/index.html'), 'utf8');
  for (const piece of [
    '<li class="quiz-question" data-question data-answer="1">',
    '<legend>Pergunta um?</legend>',
    '<label class="quiz-option"><input type="radio" name="q1" value="2"> <span>C</span></label>',
    '<label class="quiz-option"><input type="radio" name="q2" value="0"> <span>Verdadeiro</span></label>',
    '<summary>Ver resposta</summary>',
    '<p data-quiz-key><strong>Resposta: B.</strong> Porque B.</p>',
    'Não vale nota e não tem valor de certificação.',
  ]) assert.ok(page.includes(piece), piece);
  assert.match(page, /<script src="\/assets\/js\/quiz\.js\?v=[0-9a-f]{8}" defer><\/script>/);

  const root = fixture();
  rmSync(join(root, 'content/phases/01-teste/01-aula-teste/quiz.json'));
  const semQuizOut = join(tempDir(), 'site');
  build({ root, out: semQuizOut, check: false });
  const semQuiz = readFileSync(join(semQuizOut, 'lessons/01-teste/01-aula-teste/index.html'), 'utf8');
  assert.ok(!semQuiz.includes('data-quiz') && !semQuiz.includes('quiz.js'));
});

test('RF-10: grade de tutoriais com dados para filtro; só o publicado tem link e página', () => {
  const out = buildFixture();
  const home = readFileSync(join(out, 'index.html'), 'utf8');
  for (const piece of [
    'id="tutoriais" data-filterable',
    '<select class="field-input" data-filter="technology">',
    '<option value="tec-a">Tec A</option>',
    'data-filter-item data-technology="tec-a" data-category="basico" data-level="iniciante"',
    '<h3 class="card-title"><a href="/tutoriais/tutorial-a/">Tutorial A</a></h3>',
    '<h3 class="card-title">Tutorial B</h3>',
  ]) assert.ok(home.includes(piece), piece);
  assert.ok(home.indexOf('id="trilhas"') < home.indexOf('id="tutoriais"') && home.indexOf('id="tutoriais"') < home.indexOf('id="videos"'));
  assert.equal(existsSync(join(out, 'tutoriais', 'tutorial-b')), false);

  const page = readFileSync(join(out, 'tutoriais', 'tutorial-a', 'index.html'), 'utf8');
  for (const piece of [
    '<title>Tutorial A | Site de Teste</title>',
    'Tutorial · Tec A · Iniciante',
    '<strong>Conteúdo provisório, em revisão.</strong>',
    '<figure class="code" data-lang="bash">',
    'href="https://example.test/docs" target="_blank" rel="noopener noreferrer" class="button button--secondary">Documentação oficial de Tec A</a>',
    '"@type":"Article"',
  ]) assert.ok(page.includes(piece), piece);
});

test('RF-11: índice de pesquisa só tem conteúdo publicado, agrupado e com texto normalizado', async () => {
  const { buildSearchIndex } = await import('../scripts/generate-search.mjs');
  const { loadSite } = await import('../scripts/validate.mjs');
  const index = buildSearchIndex(loadSite(fixture()));

  assert.deepEqual(index.map((e) => `${e.g}|${e.t}|${e.u}`), [
    'conceito|Alucinação|/termos/alucinacao/',
    'conceito|RAG|/termos/rag/',
    'aula|Aula de Teste|/lessons/01-teste/01-aula-teste/',
    'trilha|Trilha 01: Trilha teste|/#trilha-01',
    'tutorial|Tutorial A|/tutoriais/tutorial-a/',
    'tecnologia|Tec A|/#tec-tec-a',
    'tecnologia|Tec B|/#tec-tec-b',
  ]);
  assert.equal(index[0].k, 'alucinacao resposta inventada.');
  assert.ok(index.find((e) => e.g === 'aula').k.includes('teste'));

  // Publicar o material e o tutorial pendentes faz os dois entrarem no índice.
  const root = fixture('data/videos.json', (v) => { v[0].status = 'published'; v[0].url = 'https://example.test/v'; });
  assert.ok(buildSearchIndex(loadSite(root)).some((e) => e.g === 'material' && e.u === 'https://example.test/v'));
});

test('RF-11: todo destino interno do índice existe no site gerado, inclusive as âncoras', () => {
  const out = join(tempDir(), 'site');
  const { site } = build({ root: PROJECT, out, check: false });
  const data = readFileSync(join(out, 'assets/js/data.js'), 'utf8');
  const { search } = JSON.parse(data.slice(data.indexOf('{'), data.lastIndexOf('}') + 1));
  assert.equal(search.length, 21 + 7 + 7 + 15 + 19);
  assert.equal(site.materials.filter((m) => m.status === 'published').length, 0);

  const home = readFileSync(join(out, 'index.html'), 'utf8');
  for (const entry of search) {
    const [path, anchor] = entry.u.split('#');
    assert.ok(existsSync(join(out, path, 'index.html')), entry.u);
    if (anchor) assert.ok(home.includes(`id="${anchor}"`), entry.u);
  }
});

test('RF-11: toda página tem o botão de pesquisa e carrega search.js', () => {
  const out = buildFixture();
  for (const page of ['index.html', '404.html', 'termos/rag/index.html', 'lessons/01-teste/01-aula-teste/index.html', 'tutoriais/tutorial-a/index.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    assert.ok(html.includes('data-search-open data-js aria-haspopup="dialog"'), page);
    assert.match(html, /<script src="\/assets\/js\/search\.js\?v=[0-9a-f]{8}" defer><\/script>/, page);
  }
});

test('RF-12: laboratório sai com diagrama, todos os passos legíveis e rótulo de simulação', () => {
  const home = readFileSync(join(buildFixture(), 'index.html'), 'utf8');
  for (const piece of [
    'id="laboratorio"',
    '<article class="lab" id="lab-fluxo-de-agentes" data-lab data-lab-type="steps">',
    '<strong>Simulação didática.</strong> Nenhum modelo de IA é consultado.',
    '<svg class="lab-svg"',
    '<g data-part="pedido">',
    '<li data-highlight="pedido">Primeiro passo.</li>',
    '<li data-highlight="modelo laco">Segundo passo.</li>',
    '<span class="lab-position" data-lab-position>Passo 1 de 2</span>',
    '<article class="lab" id="lab-tokens-teste" data-lab data-lab-type="tokens">',
    '≈ 6 tokens (estimativa aproximada)',
    '<li>Olá</li><li>,</li><li>inte</li><li>ligê</li><li>ncia</li><li>!</li>',
  ]) assert.ok(home.includes(piece), piece);
  assert.ok(home.indexOf('id="tutoriais"') < home.indexOf('id="laboratorio"') && home.indexOf('id="laboratorio"') < home.indexOf('id="videos"'));
  assert.match(home, /<script src="\/assets\/js\/lab\.js\?v=[0-9a-f]{8}" defer><\/script>/);
});

test('V-15: parte destacada precisa existir no diagrama; experiência precisa de diagrama', () => {
  assert.throws(() => buildFixture('data/lab.json', (l) => { l[0].steps[1].highlight = ['nao-existe']; }),
    (err) => err instanceof BuildError && /data\/lab\.json: fluxo-de-agentes\.steps\[1\]\.highlight: parte "nao-existe" não existe no diagrama/.test(err.message));
  assert.throws(() => buildFixture('data/lab.json', (l) => { l[0].slug = 'sem-desenho'; }),
    (err) => err instanceof BuildError && /templates\/lab: sem-desenho\.svg: diagrama da experiência não existe/.test(err.message));
});

test('RF-12: estimativa de tokens do navegador é igual à do build', async () => {
  const { estimateTokens } = await import('../scripts/render.mjs');
  const vm = await import('node:vm');
  const window = { DIA: {} };
  vm.runInNewContext(readFileSync(join(PROJECT, 'assets/js/lab.js'), 'utf8'), { window, document: { querySelectorAll: () => [] } });

  for (const text of ['A inteligência artificial transforma textos em tokens.', 'Olá, inteligência!', '  ', '', 'x', 'GPT-4o custa R$ 3,50?', 'não-é-só-isso']) {
    assert.deepEqual([...window.DIA.estimateTokens(text)], estimateTokens(text), text);
  }
  assert.deepEqual(estimateTokens('Olá, inteligência!'), ['Olá', ',', 'inte', 'ligê', 'ncia', '!']);
  assert.deepEqual(estimateTokens('   '), []);
});

/** Caminho relativo → hash de cada arquivo de um diretório. */
function treeHashes(dir) {
  return Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => [file.slice(dir.length), createHash('sha256').update(readFileSync(file)).digest('hex')]));
}

test('INV-07: dois builds da mesma fonte produzem arquivos idênticos', () => {
  const first = join(tempDir(), 'site');
  const second = join(tempDir(), 'site');
  build({ root: PROJECT, out: first, check: false });
  build({ root: PROJECT, out: second, check: false });
  const a = treeHashes(first);
  assert.ok(Object.keys(a).length > 60);
  assert.deepEqual(a, treeHashes(second));
});

test('RF-19: sitemap lista exatamente as páginas publicadas; robots aponta para ele', () => {
  const out = join(tempDir(), 'site');
  const { site } = build({ root: PROJECT, out, check: false });
  const base = site.config.baseUrl;
  const locs = [...readFileSync(join(out, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 1 + 7 + 21 + 15);
  assert.equal(new Set(locs).size, locs.length);
  assert.equal(locs[0], `${base}/`);
  for (const loc of locs) {
    assert.ok(loc.startsWith(`${base}/`), loc);
    assert.ok(existsSync(join(out, loc.slice(base.length), 'index.html')), loc);
  }
  assert.ok(!locs.some((loc) => loc.includes('404')));
  assert.equal(readFileSync(join(out, 'robots.txt'), 'utf8'), `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
});

test('INV-01: sitemap e llms.txt não citam conteúdo não publicado', () => {
  const out = buildFixture();
  const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  const llms = readFileSync(join(out, 'llms.txt'), 'utf8');
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), [
    'https://example.test/',
    'https://example.test/lessons/01-teste/01-aula-teste/',
    'https://example.test/tutoriais/tutorial-a/',
    'https://example.test/termos/alucinacao/',
    'https://example.test/termos/rag/',
  ]);
  for (const hidden of ['aula-futura', 'Aula Futura', 'tutorial-b', 'Tutorial B', 'Vídeo A']) {
    assert.ok(!sitemap.includes(hidden) && !llms.includes(hidden), hidden);
  }
});

test('RF-19: llms.txt só tem links que existem e se declara complementar', () => {
  const out = join(tempDir(), 'site');
  const { site } = build({ root: PROJECT, out, check: false });
  const llms = readFileSync(join(out, 'llms.txt'), 'utf8');
  assert.ok(llms.startsWith('# Dicionário da IA\n\n> Inteligência Artificial para todos.'));
  assert.ok(llms.includes('recurso complementar e experimental'));
  const links = [...llms.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);
  assert.equal(links.length, 7 + 21 + 15 + 2);
  for (const link of links) {
    if (!link.startsWith(site.config.baseUrl)) { assert.equal(link, site.config.links.github); continue; }
    const [path] = link.slice(site.config.baseUrl.length).split('#');
    assert.ok(existsSync(join(out, path, 'index.html')), link);
  }
});

test('INV-04: o site gerado não carrega nada de outra origem', () => {
  const out = join(tempDir(), 'site');
  const { site } = build({ root: PROJECT, out, check: false });
  const files = readdirSync(out, { recursive: true }).filter((f) => /\.(html|css|js)$/.test(f));
  assert.ok(files.length > 45);
  for (const file of files) {
    const text = readFileSync(join(out, file), 'utf8');
    // Recursos carregados pela página: src, folhas de estilo, url() e @import.
    assert.doesNotMatch(text, /\ssrc="(?:https?:)?\/\//i, file);
    assert.doesNotMatch(text, /<link[^>]+rel="(?:stylesheet|preload|icon|modulepreload)"[^>]+href="(?:https?:)?\/\//i, file);
    assert.doesNotMatch(text, /url\(\s*["']?(?:https?:)?\/\//i, file);
    assert.doesNotMatch(text, /@import/i, file);
    // O único <link> absoluto permitido é o canônico, sempre no próprio domínio.
    for (const [, href] of text.matchAll(/<link[^>]+href="(https?:[^"]+)"/g)) assert.ok(href.startsWith(site.config.baseUrl), `${file}: ${href}`);
  }
});

test('V-16: imagem de compartilhamento precisa existir e medir 1200 × 630', () => {
  checkOgImage();
  const dir = tempDir();
  assert.throws(() => checkOgImage(join(dir, 'nada.png')), (err) => err instanceof BuildError && /não encontrada/.test(err.message));

  const real = readFileSync(join(PROJECT, 'public/og.png'));
  const wrong = Buffer.from(real.subarray(0, 24));
  wrong.writeUInt32BE(800, 16);
  writeFileSync(join(dir, 'errada.png'), wrong);
  assert.throws(() => checkOgImage(join(dir, 'errada.png')), /deve ser um PNG de 1200 × 630; encontrado 800 × 630/);

  writeFileSync(join(dir, 'texto.png'), 'isto não é uma imagem, é só um texto longo');
  assert.throws(() => checkOgImage(join(dir, 'texto.png')), /arquivo que não é PNG/);
  assert.ok(existsSync(join(buildFixture(), 'og.png')));
});

test('INV-13: nada no projeto apresenta o quiz como certificação ou avaliação oficial', () => {
  const allowed = 'não tem valor de certificação';
  const files = readdirSync(PROJECT, { recursive: true })
    .filter((f) => /^(templates|data|content|config|assets[\\/]js|scripts)[\\/]/.test(f) && /\.(html|json|md|js|mjs)$/.test(f));
  assert.ok(files.length > 30);
  for (const file of files) {
    const text = readFileSync(join(PROJECT, file), 'utf8').replaceAll(allowed, '');
    assert.doesNotMatch(text, /certifica|avaliação oficial|diploma/i, file);
  }
});

test('INV-08: só common.js acessa o localStorage, e nenhum script fala com a rede', () => {
  const dir = join(PROJECT, 'assets/js');
  for (const name of readdirSync(dir)) {
    const source = readFileSync(join(dir, name), 'utf8');
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bimport\s*\(/, name);
    assert.doesNotMatch(source, /sessionStorage|document\.cookie|indexedDB/, name);
    if (name !== 'common.js') assert.doesNotMatch(source, /localStorage/, name);
  }
  const keys = [...readFileSync(join(dir, 'common.js'), 'utf8').matchAll(/'(dia:[a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(keys)].sort(), ['dia:progress', 'dia:test']);
});

test('data.js: só conteúdo publicado, e toda página o carrega antes de common.js', () => {
  const out = buildFixture();
  const data = readFileSync(join(out, 'assets/js/data.js'), 'utf8');
  assert.ok(data.startsWith('/* Gerado por scripts/build.mjs. Não editar. */\nwindow.DIA_DATA = {'));
  assert.ok(data.includes('"01-teste/01-aula-teste"'));
  assert.ok(!data.includes('aula-futura'));
  assert.ok(data.includes('"tracks":[{"id":"01"') && data.includes('"id":"07","title":"Trilha sete","url":"/#trilha-07","lessons":[]'));
  for (const page of ['index.html', '404.html', 'termos/rag/index.html', 'lessons/01-teste/01-aula-teste/index.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    const dataAt = html.indexOf('/assets/js/data.js?v=');
    assert.ok(dataAt > -1 && dataAt < html.indexOf('/assets/js/common.js?v='), page);
  }
});

test('RF-07: anterior e próxima seguem a ordem das aulas publicadas do projeto', () => {
  const out = join(tempDir(), 'site');
  build({ root: join(import.meta.dirname, '..'), out, check: false });
  const first = readFileSync(join(out, 'lessons/01-fundamentos/01-introducao-a-ia/index.html'), 'utf8');
  assert.ok(!first.includes('lesson-nav-prev'));
  assert.ok(first.includes('href="/lessons/02-ferramentas/01-conhecendo-os-assistentes/"><span>Próxima aula</span>'));
  const last = readFileSync(join(out, 'lessons/07-etica/01-uso-responsavel/index.html'), 'utf8');
  assert.ok(last.includes('class="lesson-nav-prev" href="/lessons/06-seguranca/01-dados-e-privacidade/"'));
  assert.ok(last.includes('href="/#trilhas"><span>Fim das aulas disponíveis</span>'));
});
