import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BuildError, isSafeUrl, loadSite, safeJoin } from '../scripts/validate.mjs';
import { BUILD, fixture, tempDir } from './helpers.mjs';

/** Devolve as mensagens de erro de loadSite, ou [] se passar. */
function errorsOf(root) {
  try {
    loadSite(root);
    return [];
  } catch (err) {
    assert.ok(err instanceof AggregateError);
    assert.ok(err.errors.every((e) => e instanceof BuildError));
    return err.errors.map((e) => e.message);
  }
}

const config = (mutate) => errorsOf(fixture('config/site.json', mutate));

test('fixture válida carrega', () => {
  assert.equal(loadSite(fixture()).config.name, 'Site de Teste');
});

test('config real do projeto é válida', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  assert.equal(loadSite(root).config.name, 'Dicionário da IA');
});

test('V-01: JSON inválido aponta o arquivo', () => {
  const root = fixture();
  writeFileSync(join(root, 'config/site.json'), '{ "name": ');
  const errors = errorsOf(root);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^config\/site\.json: \(arquivo\): JSON inválido/);
});

test('V-01: arquivo ausente aponta o arquivo', () => {
  const errors = errorsOf(tempDir());
  assert.match(errors[0], /^config\/site\.json: \(arquivo\): não encontrado/);
});

test('V-02: campo obrigatório ausente aponta o campo', () => {
  assert.match(config((c) => { delete c.tagline; })[0], /^config\/site\.json: tagline: /);
  assert.match(config((c) => { c.author.bio = '  '; })[0], /^config\/site\.json: author\.bio: /);
  assert.match(config((c) => { c.nav = []; })[0], /^config\/site\.json: nav: /);
});

test('V-02: todos os erros são acumulados', () => {
  const errors = config((c) => { delete c.name; delete c.lang; delete c.licenses; });
  assert.equal(errors.length, 3);
});

test('V-10: URL com esquema não permitido é recusada', () => {
  assert.match(config((c) => { c.links.github = 'javascript:alert(1)'; })[0], /links\.github: /);
  assert.match(config((c) => { c.links.youtube = 'http://example.test'; })[0], /links\.youtube: /);
  assert.match(config((c) => { c.nav[0].href = '//evil.test'; })[0], /nav\[0\]\.href: /);
  assert.match(config((c) => { c.legal.terms = 'ftp://x'; })[0], /legal\.terms: /);
});

test('V-17: baseUrl exige https e sem barra final', () => {
  assert.match(config((c) => { c.baseUrl = 'http://x.test'; })[0], /baseUrl: deve ser uma URL https:/);
  assert.match(config((c) => { c.baseUrl = 'https://x.test/'; })[0], /baseUrl: não deve terminar com barra/);
  assert.match(config((c) => { c.baseUrl = 'nada'; })[0], /baseUrl: /);
});

test('isSafeUrl', () => {
  for (const ok of ['https://a.test/x', 'mailto:a@b.test', '/termos/rag/', '/#trilhas']) {
    assert.equal(isSafeUrl(ok), true, ok);
  }
  for (const bad of ['http://a.test', 'javascript:alert(1)', 'data:text/html,x', '//a.test',
    '/\\a.test', 'termos/rag', '', null, undefined, 42]) {
    assert.equal(isSafeUrl(bad), false, String(bad));
  }
});

test('safeJoin mantém o caminho dentro da base', () => {
  const base = tempDir();
  assert.equal(safeJoin(base, 'a/b.md'), join(base, 'a', 'b.md'));
  assert.ok(safeJoin(base, '.').length <= base.length + sep.length);
  assert.throws(() => safeJoin(base, '../fora.md'));
  assert.throws(() => safeJoin(base, 'a/../../fora.md'));
});

test('CLI --check: sai 0 se válido e 1 com mensagem se inválido', () => {
  const ok = spawnSync(process.execPath, [BUILD, '--check', '--root', fixture()], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);

  const bad = spawnSync(process.execPath,
    [BUILD, '--check', '--root', fixture('config/site.json', (c) => { c.baseUrl = 'http://x'; })],
    { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /config\/site\.json: baseUrl: /);
});

const data = (file, mutate) => errorsOf(fixture(`data/${file}`, mutate));

test('V-03: status e formato fora da lista são recusados', () => {
  assert.match(data('videos.json', (v) => { v[0].status = 'publicado'; })[0], /^data\/videos\.json: videos\[0\]\.status: valor inválido/);
  assert.match(data('videos.json', (v) => { v[0].format = 'podcast'; })[0], /videos\[0\]\.format: valor inválido/);
});

test('V-04: identificador inválido ou duplicado é recusado', () => {
  assert.match(data('technologies.json', (t) => { t.items[1].slug = 'tec-a'; })[0], /items\[1\]\.slug: identificador duplicado "tec-a"/);
  assert.match(data('technologies.json', (t) => { t.items[0].slug = 'Tec A'; })[0], /items\[0\]\.slug: identificador deve ter/);
});

test('categoria de tecnologia precisa existir', () => {
  assert.match(data('technologies.json', (t) => { t.items[0].category = 'nada'; })[0], /items\[0\]\.category: valor inválido/);
});

test('tecnologia exige exatamente um entre docsUrl e internalUrl', () => {
  assert.match(data('technologies.json', (t) => { t.items[0].internalUrl = '/#x'; })[0], /exatamente um entre docsUrl e internalUrl/);
  assert.match(data('technologies.json', (t) => { delete t.items[0].docsUrl; })[0], /exatamente um entre docsUrl e internalUrl/);
  assert.match(data('technologies.json', (t) => { t.items[0].docsUrl = 'mailto:a@b.test'; })[0], /docsUrl: deve ser uma URL https:/);
  assert.match(data('technologies.json', (t) => { t.items[1].internalUrl = 'https://x.test'; })[0], /internalUrl: deve começar com "\/"/);
});

test('V-12: trilha de destino precisa existir', () => {
  assert.match(data('paths.json', (p) => { p[0].trackId = '08'; })[0], /^data\/paths\.json: paths\[0\]\.trackId: valor inválido/);
  assert.match(data('highlights.json', (h) => { h[0].trackId = '6'; })[0], /highlights\[0\]\.trackId: valor inválido/);
});

test('V-13: material publicado exige endereço; não publicado não pode ter', () => {
  assert.match(data('videos.json', (v) => { v[0].status = 'published'; })[0], /videos\[0\]\.url: URL ausente/);
  assert.match(data('videos.json', (v) => { v[0].url = 'https://example.test/v'; })[0], /videos\[0\]\.url: só conteúdo publicado/);
  assert.deepEqual(data('videos.json', (v) => { v[0].status = 'published'; v[0].url = 'https://example.test/v'; }), []);
});

test('V-02: listas e textos obrigatórios dos dados', () => {
  assert.match(data('faq.json', (f) => { f.length = 0; })[0], /^data\/faq\.json: faq: lista obrigatória/);
  assert.match(data('faq.json', (f) => { f[0].answer = ''; })[0], /faq\[0\]\.answer: /);
  assert.match(data('technologies.json', (t) => { t.items[0].uses = []; })[0], /items\[0\]\.uses: /);
});

test('V-09: termo relacionado precisa existir e ser outro termo', () => {
  assert.match(data('glossary.json', (g) => { g.terms[0].related = ['nao-existe']; })[0],
    /^data\/glossary\.json: terms\[0\]\.related\[0\]: termo relacionado inexistente "nao-existe"/);
  assert.match(data('glossary.json', (g) => { g.terms[0].related = ['rag']; })[0], /não pode se relacionar consigo mesmo/);
  assert.match(data('glossary.json', (g) => { delete g.terms[0].related; })[0], /terms\[0\]\.related: lista obrigatória/);
});

test('glossário: categoria, duplicata e referência inválidas são recusadas', () => {
  assert.match(data('glossary.json', (g) => { g.terms[0].category = 'nada'; })[0], /terms\[0\]\.category: valor inválido/);
  assert.match(data('glossary.json', (g) => { g.terms[1].slug = 'rag'; }).join('\n'), /terms\[1\]\.slug: identificador duplicado "rag"/);
  assert.match(data('glossary.json', (g) => { g.terms[0].references[0].url = 'http://x.test'; })[0], /references\[0\]\.url: deve ser uma URL https:/);
  assert.match(data('glossary.json', (g) => { g.terms[0].technical = ''; })[0], /terms\[0\]\.technical: /);
});

test('glossário real: 21 termos, em ordem alfabética', () => {
  const { glossary } = loadSite(fileURLToPath(new URL('..', import.meta.url)));
  assert.equal(glossary.terms.length, 21);
  assert.equal(glossary.terms[0].term, 'Agentes de IA');
  assert.equal(glossary.terms.at(-1).term, 'Vibe Coding');
});

test('V-05: exatamente sete trilhas, de 01 a 07, em ordem', () => {
  assert.match(data('curriculum.json', (t) => { t.pop(); })[0], /^data\/curriculum\.json: curriculum: devem existir exatamente 7 trilhas/);
  assert.match(data('curriculum.json', (t) => { t[1].id = '03'; })[0], /curriculum\[1\]\.id: esperado "02"/);
  assert.match(data('curriculum.json', (t) => { t[1].dir = '03-dois'; })[0], /curriculum\[1\]\.dir: deve ter o formato "02-/);
});

test('V-06: aula publicada exige metadados e texto', () => {
  const semTexto = fixture();
  writeFileSync(join(semTexto, 'content/phases/01-teste/01-aula-teste/docs/pt-br.md'), '  \n');
  assert.match(errorsOf(semTexto)[0], /^content\/phases\/01-teste\/01-aula-teste\/docs\/pt-br\.md: \(arquivo\): aula publicada sem texto/);

  const publicadaSemArquivos = data('curriculum.json', (t) => { t[0].modules[0].lessons[1].status = 'published'; });
  assert.ok(publicadaSemArquivos.some((e) => /02-aula-futura\/metadata\.json: \(arquivo\): não encontrado/.test(e)));
  assert.ok(publicadaSemArquivos.some((e) => /02-aula-futura\/docs\/pt-br\.md: \(arquivo\): aula publicada sem texto/.test(e)));

  const meta = 'content/phases/01-teste/01-aula-teste/metadata.json';
  assert.match(errorsOf(fixture(meta, (m) => { m.durationMinutes = 0; }))[0], /metadata\.json: durationMinutes: /);
  assert.match(errorsOf(fixture(meta, (m) => { delete m.description; }))[0], /metadata\.json: description: /);
  assert.match(errorsOf(fixture(meta, (m) => { m.provisional = 'sim'; }))[0], /metadata\.json: provisional: /);
});

test('V-07: trilha publicada precisa de aula publicada, e aula publicada precisa de trilha publicada', () => {
  assert.match(data('curriculum.json', (t) => { t[1].status = 'published'; })[0], /curriculum\[1\]\.status: trilha publicada precisa de ao menos uma aula publicada/);
  assert.match(data('curriculum.json', (t) => { t[1].modules[0].lessons[0].status = 'published'; })[0], /aula publicada em trilha não publicada/);
});

test('V-14: diretório de aula não pode escapar da pasta de conteúdo', () => {
  assert.match(data('curriculum.json', (t) => { t[0].modules[0].lessons[0].dir = '../../config'; })[0], /lessons\[0\]\.dir: deve ter o formato/);
  assert.match(data('curriculum.json', (t) => { t[0].modules[0].lessons[1].dir = '01-aula-teste'; })[0], /aula duplicada "01-aula-teste"/);
});

test('currículo real: sete trilhas publicadas, uma aula publicada em cada', () => {
  const site = loadSite(fileURLToPath(new URL('..', import.meta.url)));
  assert.equal(site.lessons.length, 7);
  assert.deepEqual(site.lessons.map((l) => l.trackId), ['01', '02', '03', '04', '05', '06', '07']);
  assert.ok(site.lessons.every((l) => l.provisional));
});

test('V-08: quiz exige resposta válida, explicação e opções coerentes com o tipo', () => {
  const file = 'content/phases/01-teste/01-aula-teste/quiz.json';
  const quiz = (mutate) => errorsOf(fixture(file, mutate));
  assert.match(quiz((q) => { q.questions[0].answer = 3; })[0], /quiz\.json: questions\[0\]\.answer: deve ser o índice da opção correta, de 0 a 2/);
  assert.match(quiz((q) => { q.questions[0].answer = '1'; })[0], /questions\[0\]\.answer: /);
  assert.match(quiz((q) => { delete q.questions[0].answer; })[0], /questions\[0\]\.answer: /);
  assert.match(quiz((q) => { q.questions[0].explanation = ' '; })[0], /questions\[0\]\.explanation: /);
  assert.match(quiz((q) => { q.questions[1].options.push('Talvez'); })[0], /questions\[1\]\.options: verdadeiro ou falso deve ter exatamente 2 opções/);
  assert.match(quiz((q) => { q.questions[0].options = ['A']; q.questions[0].answer = 0; })[0], /múltipla escolha deve ter ao menos 2 opções/);
  assert.match(quiz((q) => { q.questions[0].type = 'dissertativa'; })[0], /questions\[0\]\.type: valor inválido/);
  assert.match(quiz((q) => { q.questions = []; })[0], /quiz\.json: questions: lista obrigatória/);
});

test('V-11: tutorial precisa apontar para tecnologia, categoria e nível existentes', () => {
  assert.match(data('tutorials.json', (t) => { t.items[0].technology = 'nao-existe'; })[0], /^data\/tutorials\.json: items\[0\]\.technology: valor inválido "nao-existe"/);
  assert.match(data('tutorials.json', (t) => { t.items[0].category = 'nada'; })[0], /items\[0\]\.category: valor inválido/);
  assert.match(data('tutorials.json', (t) => { t.items[0].level = 'expert'; })[0], /items\[0\]\.level: valor inválido/);
  assert.match(data('tutorials.json', (t) => { t.items[1].slug = 'tutorial-a'; }).join('\n'), /items\[1\]\.slug: identificador duplicado/);
});

test('tutorial publicado exige texto; não publicado não', () => {
  assert.match(data('tutorials.json', (t) => { t.items[1].status = 'published'; })[0],
    /^content\/tutorials\/tutorial-b\.md: \(arquivo\): tutorial publicado sem texto/);
  const site = loadSite(fixture());
  assert.equal(site.tutorials.items[0].url, '/tutoriais/tutorial-a/');
  assert.equal(site.tutorials.items[1].url, undefined);
});

test('tutoriais reais: 15 publicados, um para cada assunto previsto', () => {
  const { tutorials } = loadSite(fileURLToPath(new URL('..', import.meta.url)));
  assert.equal(tutorials.items.length, 15);
  assert.ok(tutorials.items.every((item) => item.url && item.provisional));
  const technologies = new Set(tutorials.items.map((item) => item.technology));
  for (const slug of ['python', 'typescript', 'apis', 'mcp', 'langgraph', 'claude-agent-sdk', 'openai-agents-sdk',
    'ollama', 'react', 'nextjs', 'postgresql', 'sqlite', 'docker']) assert.ok(technologies.has(slug), slug);
});

test('laboratório: tipo, passos e texto de exemplo são obrigatórios conforme o tipo', () => {
  assert.match(data('lab.json', (l) => { l[0].type = 'video'; })[0], /^data\/lab\.json: lab\[0\]\.type: valor inválido/);
  assert.match(data('lab.json', (l) => { l[0].steps = []; })[0], /lab\[0\]\.steps: lista obrigatória/);
  assert.match(data('lab.json', (l) => { l[0].steps[0].highlight = []; })[0], /lab\[0\]\.steps\[0\]\.highlight: /);
  assert.match(data('lab.json', (l) => { l[0].steps[0].highlight = ['a b']; })[0], /nomes de parte devem ter só letras minúsculas/);
  assert.match(data('lab.json', (l) => { delete l[1].sample; })[0], /lab\[1\]\.sample: /);
  assert.match(data('lab.json', (l) => { l[1].slug = 'fluxo-de-agentes'; }).join('\n'), /lab\[1\]\.slug: identificador duplicado/);
});

test('laboratório real: as oito experiências previstas, uma delas de tokens', () => {
  const { lab } = loadSite(fileURLToPath(new URL('..', import.meta.url)));
  assert.deepEqual(lab.map((item) => item.slug), [
    'anatomia-de-um-prompt', 'compreensao-de-tokens', 'fluxo-de-agentes', 'arquitetura-rag',
    'comunicacao-via-mcp', 'orquestracao-multiagentes', 'engenharia-de-contexto', 'harness-engineering',
  ]);
  assert.deepEqual(lab.filter((item) => item.type === 'tokens').map((item) => item.slug), ['compreensao-de-tokens']);
});

test('quiz é opcional; os sete quizzes reais são válidos e têm verdadeiro ou falso', () => {
  const semQuiz = fixture();
  rmSync(join(semQuiz, 'content/phases/01-teste/01-aula-teste/quiz.json'));
  assert.equal(loadSite(semQuiz).lessons[0].quiz, null);

  const site = loadSite(fileURLToPath(new URL('..', import.meta.url)));
  for (const lesson of site.lessons) {
    assert.ok(lesson.quiz.questions.length >= 3, lesson.id);
    assert.ok(lesson.quiz.questions.some((q) => q.type === 'true-false'), lesson.id);
  }
});
