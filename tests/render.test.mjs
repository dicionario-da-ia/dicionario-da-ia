import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildError } from '../scripts/validate.mjs';
import { escapeHtml, fillTemplate, html, jsonLd, normalize, raw, renderMarkdown } from '../scripts/render.mjs';

const asset = (path) => `/assets/${path}?v=abc`;
const md = (source) => String(renderMarkdown(source).html);

test('normalize remove acentos e caixa', () => {
  assert.equal(normalize('  Alucinação '), 'alucinacao');
  assert.equal(normalize('Engenharia de Prompts'), 'engenharia de prompts');
});

test('INV-03: HTML bruto no Markdown sai escapado, em bloco e em linha', () => {
  const out = md('<script>alert(1)</script>\n\nTexto com <img src=x onerror=alert(1)> no meio.');
  assert.ok(!out.includes('<script'));
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('Markdown: link com esquema perigoso perde o href; externo ganha rel seguro', () => {
  assert.equal(md('[x](javascript:alert(1))').trim(), '<p>x</p>');
  assert.equal(md('[x](http://a.test)').trim(), '<p>x</p>');
  assert.equal(md('[x](https://a.test/p)').trim(),
    '<p><a href="https://a.test/p" target="_blank" rel="noopener noreferrer">x</a></p>');
  assert.equal(md('[x](/termos/rag/)').trim(), '<p><a href="/termos/rag/">x</a></p>');
  assert.equal(md('[x](#secao)').trim(), '<p><a href="#secao">x</a></p>');
});

test('Markdown: imagem só interna e com texto alternativo', () => {
  assert.equal(md('![Diagrama](/assets/images/d.png)').trim(),
    '<p><img src="/assets/images/d.png" alt="Diagrama" loading="lazy"></p>');
  assert.throws(() => renderMarkdown('![x](https://a.test/i.png)', 'aula.md'),
    (err) => err instanceof BuildError && err.file === 'aula.md');
  assert.throws(() => renderMarkdown('![](/assets/images/d.png)'), BuildError);
});

test('Markdown: títulos ganham id único, h1 vira h2 e entram no índice', () => {
  const { html: out, toc } = renderMarkdown('# Título\n\n## O que é?\n\n### Detalhe\n\n#### Fundo\n\n## O que é?');
  assert.deepEqual(toc, [
    { id: 'titulo', text: 'Título', level: 2 },
    { id: 'o-que-e', text: 'O que é?', level: 2 },
    { id: 'detalhe', text: 'Detalhe', level: 3 },
    { id: 'o-que-e-2', text: 'O que é?', level: 2 },
  ]);
  assert.ok(String(out).includes('<h2 id="titulo">Título</h2>'));
  assert.ok(String(out).includes('<h4 id="fundo">Fundo</h4>'));
  assert.ok(!String(out).includes('<h1'));
});

test('Markdown: bloco de código vira figure.code com realce; linguagem desconhecida é só escapada', () => {
  const py = md('```python\ndef f(x):\n    return "<b>"\n```');
  assert.ok(py.startsWith('<figure class="code" data-lang="python"><figcaption>python</figcaption><pre tabindex="0"><code class="hljs">'));
  assert.ok(py.includes('<span class="hljs-keyword">def</span>'));
  assert.ok(py.includes('&lt;b&gt;'));
  assert.ok(!py.includes('<b>'));

  const other = md('```brainfuck\n<+>\n```');
  assert.ok(other.includes('data-lang="brainfuck"'));
  assert.ok(other.includes('<code class="hljs">&lt;+&gt;</code>'));

  assert.ok(md('```\nsem linguagem\n```').includes('<figcaption>texto</figcaption>'));
  for (const lang of ['typescript', 'javascript', 'json', 'bash', 'sql', 'dockerfile', 'yaml']) {
    assert.ok(md(`\`\`\`${lang}\nx\n\`\`\``).includes(`data-lang="${lang}"`), lang);
  }
});

test('escapeHtml cobre os cinco caracteres e valores vazios', () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`),
    '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(0), '0');
});

test('INV-03: html escapa toda interpolação', () => {
  assert.equal(String(html`${'<b>'}`), '&lt;b&gt;');
  assert.equal(String(html`<p title="${'"><script>'}">${'<script>alert(1)</script>'}</p>`),
    '<p title="&quot;&gt;&lt;script&gt;">&lt;script&gt;alert(1)&lt;/script&gt;</p>');
});

test('html aninha sem escapar duas vezes e aceita listas', () => {
  const items = ['a<', 'b'].map((x) => html`<li>${x}</li>`);
  assert.equal(String(html`<ul>${items}</ul>`), '<ul><li>a&lt;</li><li>b</li></ul>');
  assert.equal(String(html`<ul>${['<i>']}</ul>`), '<ul>&lt;i&gt;</ul>');
});

test('html: raw passa direto; false, null e undefined somem', () => {
  assert.equal(String(html`${raw('<hr>')}${false}${null}${undefined}${0}`), '<hr>0');
});

test('fillTemplate: duplo escapa, triplo não, asset é versionado', () => {
  const out = fillTemplate('<h1>{{ t }}</h1>{{{body}}}<link href="{{{asset:css/style.css}}}">',
    { t: 'A & B', body: html`<p>ok</p>` }, asset);
  assert.equal(out, '<h1>A &amp; B</h1><p>ok</p><link href="/assets/css/style.css?v=abc">');
});

test('fillTemplate: marcador sem valor lança BuildError com arquivo e campo', () => {
  assert.throws(() => fillTemplate('{{falta}}', {}, asset, 'templates/x.html'),
    (err) => err instanceof BuildError && err.file === 'templates/x.html' && err.field === 'falta');
  assert.throws(() => fillTemplate('{{{falta}}}', {}, asset), BuildError);
  assert.throws(() => fillTemplate('{{toString}}', {}, asset), BuildError);
});

test('jsonLd não permite fechar o script que o contém', () => {
  const out = jsonLd({ name: '</script><script>alert(1)</script>' });
  assert.ok(!out.includes('<'));
  assert.deepEqual(JSON.parse(out), { name: '</script><script>alert(1)</script>' });
});
