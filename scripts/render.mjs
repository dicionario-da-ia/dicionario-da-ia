import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BuildError, isSafeUrl } from './validate.mjs';
import { Marked } from '../assets/vendor/marked/marked.esm.mjs';
import hljs from '../assets/vendor/highlight/highlight.min.mjs';
import dockerfile from '../assets/vendor/highlight/dockerfile.min.mjs';

hljs.registerLanguage('dockerfile', dockerfile);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** HTML já seguro. Único tipo que a tag `html` e `{{{x}}}` não escapam. */
class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

/** Marca uma string como HTML já seguro. Usar só com saída de `html` ou de renderizadores próprios. */
export function raw(htmlString) {
  return new SafeHtml(String(htmlString));
}

function interpolate(value) {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(interpolate).join('');
  if (value === false || value === null || value === undefined) return '';
  return escapeHtml(value);
}

/** Template literal que escapa toda interpolação, exceto SafeHtml. Devolve SafeHtml, então aninha. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => { out += interpolate(value) + strings[i + 1]; });
  return new SafeHtml(out);
}

/**
 * Preenche um template: {{x}} escapado, {{{x}}} bruto, {{{asset:caminho}}} URL versionada.
 * Marcador sem valor é erro de build.
 */
export function fillTemplate(template, vars, assetUrl, file = 'template') {
  const lookup = (name) => {
    if (!Object.hasOwn(vars, name)) throw new BuildError(file, name, 'marcador sem valor');
    return vars[name];
  };
  return template.replace(/\{\{\{\s*([\w:./-]+)\s*\}\}\}|\{\{\s*([\w.-]+)\s*\}\}/g, (_, triple, double) => {
    if (double) return escapeHtml(lookup(double));
    if (triple.startsWith('asset:')) return escapeHtml(assetUrl(triple.slice(6)));
    return String(lookup(triple));
  });
}

/** JSON-LD serializado de forma que não possa fechar o <script> que o contém. */
export function jsonLd(object) {
  return JSON.stringify(object).replace(/</g, '\\u003c');
}

/** Texto sem acentos e em minúsculas. Mesmo algoritmo de DIA.normalize no navegador. */
export function normalize(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function slugify(text) {
  return normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Markdown do projeto → { html, toc }. HTML bruto é escapado, links têm o esquema conferido,
 * imagens só internas. `file` aparece nas mensagens de erro.
 */
export function renderMarkdown(source, file = 'markdown') {
  const toc = [];
  const usedIds = new Set();

  const renderer = {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (href.startsWith('#')) return `<a href="${escapeHtml(href)}">${text}</a>`;
      if (!isSafeUrl(href)) return text;
      const external = href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeHtml(href)}"${external}>${text}</a>`;
    },
    image({ href, text }) {
      if (!href.startsWith('/') || !isSafeUrl(href)) throw new BuildError(file, href, 'imagem deve usar caminho interno iniciado por "/"');
      if (!text.trim()) throw new BuildError(file, href, 'imagem sem texto alternativo');
      return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" loading="lazy">`;
    },
    heading({ tokens, depth }) {
      const level = Math.max(depth, 2);
      const inner = this.parser.parseInline(tokens);
      const plain = tokens.map((t) => t.text ?? t.raw).join('');
      let id = slugify(plain) || 'secao';
      for (let n = 2; usedIds.has(id); n++) id = `${slugify(plain) || 'secao'}-${n}`;
      usedIds.add(id);
      if (level <= 3) toc.push({ id, text: plain, level });
      return `<h${level} id="${id}">${inner}</h${level}>\n`;
    },
    code({ text, lang }) {
      const language = (lang ?? '').trim().split(/\s+/)[0].toLowerCase();
      const known = language && hljs.getLanguage(language);
      const body = known ? hljs.highlight(text, { language }).value : escapeHtml(text);
      return `<figure class="code" data-lang="${escapeHtml(language || 'texto')}">`
        + `<figcaption>${escapeHtml(language || 'texto')}</figcaption>`
        + `<pre tabindex="0"><code class="hljs">${body}</code></pre></figure>\n`;
    },
  };

  const marked = new Marked({ gfm: true, renderer });
  return { html: raw(marked.parse(source)), toc };
}

/** Lê templates/*.html de `dir` em um mapa { nome: conteúdo }. */
export function loadTemplates(dir) {
  const templates = {};
  for (const name of readdirSync(dir)) {
    if (name.endsWith('.html')) templates[name.slice(0, -5)] = readFileSync(join(dir, name), 'utf8');
  }
  return templates;
}

/** Mesma regra de estimateTokens em assets/js/lab.js, para o HTML já sair com o exemplo dividido. */
export function estimateTokens(text) {
  const pieces = String(text ?? '').match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];
  const tokens = [];
  for (const piece of pieces) {
    for (let i = 0; i < piece.length; i += 4) tokens.push(piece.slice(i, i + 4));
  }
  return tokens;
}

/** Lê templates/icons/*.svg em um mapa { nome: SafeHtml }. São arquivos do projeto, não conteúdo. */
export function loadIcons(dir) {
  const icons = {};
  for (const name of readdirSync(dir)) {
    if (name.endsWith('.svg')) icons[name.slice(0, -4)] = raw(readFileSync(join(dir, name), 'utf8').trim());
  }
  return icons;
}

function icon(ctx, name) {
  if (!ctx.icons[name]) throw new BuildError('templates/icons', name, 'ícone não existe');
  return ctx.icons[name];
}

/** Link externo: sempre em nova aba, sem repassar referência nem acesso à janela de origem. */
function extLink(href, content, attrs = raw('')) {
  return html`<a href="${href}" target="_blank" rel="noopener noreferrer"${attrs}>${content}</a>`;
}

const SOCIAL = [
  ['github', 'GitHub'], ['instagram', 'Instagram'], ['threads', 'Threads'],
  ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'],
];
const LEGAL = [['privacy', 'Política de Privacidade'], ['terms', 'Termos de Uso']];

function renderHeader({ config }, ctx) {
  return html`  <header class="site-header">
    <div class="container site-header-inner">
      <a class="brand" href="/">
        <img src="${ctx.assetUrl('images/brand/logo.svg')}" alt="" width="32" height="32">
        <span>${config.name}</span>
      </a>
      <button class="search-open button button--secondary" type="button" data-search-open data-js aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
        ${icon(ctx, 'search')}<span class="search-open-label">Pesquisar</span><kbd class="search-open-key">Ctrl K</kbd>
      </button>
      <button class="nav-toggle button button--secondary" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
      <nav class="site-nav" id="nav" aria-label="Principal">
        <ul>
          ${config.nav.map((item) => html`<li><a href="${item.href}">${item.label}</a></li>`)}
          <li>${extLink(config.links.github, html`${icon(ctx, 'github')}<span class="nav-icon-label">GitHub</span>`,
            raw(' class="nav-icon" aria-label="GitHub (abre em nova aba)"'))}</li>
        </ul>
      </nav>
    </div>
  </header>`;
}

function renderFooter({ config }, ctx) {
  const email = config.links.email.replace(/^mailto:/, '');
  return html`  <footer class="site-footer">
    <div class="container site-footer-grid">
      <div>
        <p class="brand">
          <img src="${ctx.assetUrl('images/brand/logo.svg')}" alt="" width="32" height="32" loading="lazy">
          <span>${config.name}</span>
        </p>
        <p>${config.tagline}</p>
        <p>Portal educacional aberto sobre Inteligência Artificial, do letramento digital à construção de aplicações.</p>
      </div>
      <nav aria-label="Links rápidos">
        <h2 class="site-footer-title">Links rápidos</h2>
        <ul>${config.nav.map((item) => html`<li><a href="${item.href}">${item.label}</a></li>`)}</ul>
      </nav>
      <div>
        <h2 class="site-footer-title">Acompanhe</h2>
        <ul>
          ${SOCIAL.map(([key, label]) => html`<li>${extLink(config.links[key], label)}</li>`)}
          <li><a href="${config.links.email}">${email}</a></li>
        </ul>
      </div>
      <div>
        <h2 class="site-footer-title">Institucional</h2>
        <ul>
          ${LEGAL.map(([key, label]) => (config.legal[key]
            ? html`<li><a href="${config.legal[key]}">${label}</a></li>`
            : html`<li>${label} <span class="tag tag--pending">pendente de publicação</span></li>`))}
        </ul>
      </div>
    </div>
    <div class="container site-footer-bottom">
      <p>© ${ctx.year} ${config.author.name}. Código sob licença ${config.licenses.code}. Conteúdo sob licença ${config.licenses.content}.</p>
    </div>
  </footer>`;
}

/** Envolve `main` no layout. `path` é a URL da página a partir da raiz. */
function renderPage(site, ctx, { title, description, path, main, ogType = 'website', scripts = [], structured = [] }) {
  const { config } = site;
  return fillTemplate(ctx.templates.layout, {
    lang: config.lang,
    siteName: config.name,
    title,
    description,
    canonical: config.baseUrl + path,
    ogType,
    ogImage: `${config.baseUrl}/og.png`,
    scripts: html`${scripts.map((src) => html`  <script src="${ctx.assetUrl(src)}" defer></script>\n`)}`,
    jsonLd: html`${structured.map((data) => raw(`  <script type="application/ld+json">${jsonLd(data)}</script>\n`))}`,
    header: renderHeader(site, ctx),
    main,
    footer: renderFooter(site, ctx),
  }, ctx.assetUrl, 'templates/layout.html');
}

const STATUS_LABELS = { 'in-development': 'Em desenvolvimento', 'coming-soon': 'Em breve' };
const FORMAT_LABELS = {
  videoaula: 'Videoaula', 'tutorial-em-video': 'Tutorial em vídeo', curso: 'Curso', apostila: 'Apostila',
  guia: 'Guia', artigo: 'Artigo', 'material-complementar': 'Material complementar',
};

function statusTag(status) {
  return STATUS_LABELS[status] ? html`<span class="tag tag--pending">${STATUS_LABELS[status]}</span>` : '';
}

/** Cabeçalho padrão de seção: rótulo técnico, título e texto de apoio. */
function sectionHead(figure, title, lead) {
  return html`<header class="section-head">
          <span class="eyebrow">${figure}</span>
          <h2>${title}</h2>
          ${lead && html`<p class="lead reading">${lead}</p>`}
        </header>`;
}

function renderHero({ config }, ctx) {
  return html`<section class="hero">
      <div class="container hero-inner">
        <div class="stack">
          <span class="eyebrow">${config.eyebrow}</span>
          <h1>${config.name}</h1>
          <p class="hero-tagline">${config.tagline}</p>
          <p class="lead reading">${config.description}</p>
          <div class="cluster">
            <a class="button" href="#comece">Comece a aprender</a>
            <a class="button button--secondary" href="#trilhas" data-continue data-progress hidden>Continuar aprendendo</a>
            <a class="button button--secondary" href="#trilhas">Explore as trilhas</a>
            ${extLink(config.links.github, 'Acesse o GitHub', raw(' class="button button--secondary"'))}
          </div>
        </div>
        <div class="hero-figure">${icon(ctx, 'hero-diagram')}</div>
      </div>
    </section>`;
}

function renderPaths(site, ctx) {
  return html`<section class="section" id="comece">
      <div class="container">
        ${sectionHead('FIG_02 · Ponto de partida', 'Comece de onde você está',
          'Quatro caminhos de entrada. Escolha o que mais se parece com o seu momento.')}
        <div class="grid">
          ${site.paths.map((path) => html`<article class="card card--link">
            ${icon(ctx, path.icon)}
            <h3 class="card-title"><a href="${firstLessonUrl(site, path.trackId)}">${path.title}</a></h3>
            <p>${path.description}</p>
            <span class="tag">Trilha ${path.trackId}</span>
          </article>`)}
        </div>
      </div>
    </section>`;
}

function renderTechnologies({ technologies }, ctx) {
  const names = technologies.items.map((item) => html`<li>${item.name}</li>`);
  return html`<div class="marquee" aria-hidden="true">
      <ul class="marquee-track">${names}${names}</ul>
    </div>
    <section class="section" id="tecnologias">
      <div class="container">
        ${sectionHead('FIG_03 · Ecossistema', 'Tecnologias e ecossistema',
          'As tecnologias abaixo são assuntos ensinados pelo portal. Não são dependências deste site, que é feito apenas com HTML, CSS e JavaScript.')}
        ${technologies.categories.map((category) => html`<div class="tech-category">
          <h3 class="tech-category-title">${icon(ctx, category.icon)} ${category.label}</h3>
          <div class="grid">
            ${technologies.items.filter((item) => item.category === category.id).map((item) => html`<article class="card" id="tec-${item.slug}">
              <h4 class="card-title">${item.name}</h4>
              <p>${item.summary}</p>
              <ul class="card-list">${item.uses.map((use) => html`<li>${use}</li>`)}</ul>
              <p class="card-footer">${item.docsUrl
                ? extLink(item.docsUrl, 'Documentação oficial', html` aria-label="Documentação oficial de ${item.name} (abre em nova aba)"`)
                : html`<a href="${item.internalUrl}">Ver conteúdos sobre ${item.name}</a>`}</p>
            </article>`)}
          </div>
        </div>`)}
      </div>
    </section>`;
}

function renderMaterials({ config, materials }) {
  return html`<section class="section" id="videos">
      <div class="container">
        ${sectionHead('FIG_08 · Acervo', 'Vídeos e materiais educacionais',
          'Os materiais abaixo estão em preparação. Nenhum deles está disponível ainda.')}
        <div class="grid">
          ${materials.map((item) => html`<article class="card" data-format="${item.format}">
            <div class="cluster">
              <span class="tag">${FORMAT_LABELS[item.format]}</span>
              ${statusTag(item.status)}
            </div>
            <h3 class="card-title">${item.status === 'published'
              ? extLink(item.url, item.title) : item.title}</h3>
            <p>${item.description}</p>
          </article>`)}
        </div>
        <p class="section-cta">${extLink(config.links.youtube, 'Acompanhe o canal no YouTube', raw(' class="button button--secondary"'))}</p>
      </div>
    </section>`;
}

function renderHighlights({ highlights }, ctx) {
  return html`<section class="section">
      <div class="container">
        ${sectionHead('FIG_09 · Princípios', 'Boas práticas, segurança e ética',
          'Três pilares que acompanham todas as trilhas.')}
        <div class="grid grid--wide">
          ${highlights.map((item) => html`<article class="panel stack" id="${item.id}">
            ${icon(ctx, item.icon)}
            <h3>${item.title}</h3>
            <p>${item.intro}</p>
            <ul class="panel-list">${item.topics.map((topic) => html`<li>${topic}</li>`)}</ul>
            <p><a href="/#trilha-${item.trackId}">Ver a trilha ${item.trackId}</a></p>
          </article>`)}
        </div>
      </div>
    </section>`;
}

function renderAuthor({ config }, ctx) {
  const { author } = config;
  return html`<section class="section" id="sobre">
      <div class="container">
        ${sectionHead('FIG_10 · Autoria', 'Quem está por trás do projeto', '')}
        <div class="author">
          <img class="author-photo" src="${ctx.assetUrl(author.photo)}" alt="${author.photoAlt}" width="768" height="768" loading="lazy">
          <div class="stack">
            <h3>${author.name}</h3>
            <p class="author-role">${author.role}</p>
            <p class="reading">${author.bio}</p>
            <p>${extLink(config.links.linkedin, 'LinkedIn', raw(' class="button button--secondary"'))}</p>
          </div>
        </div>
      </div>
    </section>`;
}

function renderCommunity({ config }) {
  const email = config.links.email.replace(/^mailto:/, '');
  return html`<section class="section" id="comunidade">
      <div class="container">
        ${sectionHead('FIG_11 · Canais oficiais', 'Comunidade e colaboração',
          'Acompanhe o projeto, compartilhe os conteúdos com quem está aprendendo e contribua com materiais educacionais.')}
        <ul class="cluster channel-list">
          ${SOCIAL.map(([key, label]) => html`<li>${extLink(config.links[key], label, raw(' class="button button--secondary"'))}</li>`)}
          <li><a class="button button--secondary" href="${config.links.email}">${email}</a></li>
        </ul>
      </div>
    </section>`;
}

function renderFaq({ faq }) {
  return html`<section class="section" id="faq">
      <div class="container">
        ${sectionHead('FIG_12 · Dúvidas', 'Perguntas frequentes', '')}
        <div class="faq reading">
          ${faq.map((item) => html`<details class="disclosure">
            <summary>${item.question}</summary>
            <p>${item.answer}</p>
          </details>`)}
        </div>
      </div>
    </section>`;
}

/** Trilha de navegação visível e o BreadcrumbList correspondente. `items`: [{ label, url }]; o último é a página atual. */
function breadcrumbs({ config }, items) {
  const markup = html`<nav class="breadcrumbs" aria-label="Trilha de navegação">
        <ol>
          ${items.map((item, i) => (i < items.length - 1
            ? html`<li><a href="${item.url}">${item.label}</a></li>`
            : html`<li aria-current="page">${item.label}</li>`))}
        </ol>
      </nav>`;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem', position: i + 1, name: item.label, item: config.baseUrl + item.url,
    })),
  };
  return { markup, structured };
}

function categoryLabel(glossary, id) {
  return glossary.categories.find((category) => category.id === id).label;
}

const LEVEL_LABELS = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };

function firstLessonUrl(site, trackId) {
  const lesson = site.lessons.find((item) => item.trackId === trackId);
  return lesson ? lesson.url : `/#trilha-${trackId}`;
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function renderTracks(site) {
  return html`<section class="section" id="trilhas">
      <div class="container">
        ${sectionHead('FIG_05 · Currículo', 'Trilhas de aprendizagem',
          'Sete trilhas, do primeiro contato com a IA à construção de agentes. Cada trilha tem uma aula disponível; as demais estão em preparação.')}
        <div class="progress-panel" data-progress data-js>
          <p class="storage-note">O progresso fica salvo neste navegador e não é sincronizado entre dispositivos.</p>
          <div class="favorites" data-favorites hidden>
            <h3>Seus favoritos</h3>
            <ul class="cluster link-list"></ul>
          </div>
          <p class="cluster">
            <button class="button button--secondary button--small" type="button" data-clear-open>Limpar progresso</button>
            <span class="status" data-progress-status aria-live="polite"></span>
          </p>
          <dialog class="dialog" data-clear-dialog aria-labelledby="clear-title">
            <h3 id="clear-title">Apagar todo o progresso deste navegador?</h3>
            <p>Aulas concluídas, resultados de quiz e favoritos serão apagados. Esta ação não pode ser desfeita.</p>
            <p class="cluster">
              <button class="button" type="button" data-clear-confirm>Apagar progresso</button>
              <button class="button button--secondary" type="button" data-clear-cancel>Cancelar</button>
            </p>
          </dialog>
        </div>
        <p class="notice storage-warning" data-js>O armazenamento local deste navegador está indisponível, por isso o progresso não pode ser salvo.</p>
        <div class="track-list">
          ${site.tracks.map((track) => {
            const refs = track.modules.flatMap((module) => module.lessons);
            const live = refs.filter((ref) => ref.url).length;
            return html`<article class="track" id="trilha-${track.id}">
            <header class="track-head">
              <span class="track-number" aria-hidden="true">${track.id}</span>
              <div class="stack">
                <h3 class="track-title"><span class="visually-hidden">Trilha ${track.id}: </span>${track.title}</h3>
                <div class="cluster">
                  <span class="tag">${LEVEL_LABELS[track.level]}</span>
                  ${statusTag(track.status)}
                  <span class="tag">${plural(live, 'aula disponível', 'aulas disponíveis')} de ${refs.length}</span>
                </div>
                <p>${track.description}</p>
                ${live > 0 && html`<p class="track-progress" data-progress data-js data-track-progress="${track.id}">
                  <span data-progress-text>0 de ${plural(live, 'aula concluída', 'aulas concluídas')}</span>
                  <progress max="${live}" value="0" aria-label="Progresso na trilha ${track.id}"></progress>
                </p>`}
              </div>
            </header>
            <div class="track-details">
              <div>
                <h4>Objetivos</h4>
                <ul>${track.objectives.map((item) => html`<li>${item}</li>`)}</ul>
              </div>
              <div>
                <h4>Pré-requisitos</h4>
                ${track.prerequisites.length
                  ? html`<ul>${track.prerequisites.map((item) => html`<li>${item}</li>`)}</ul>`
                  : html`<p>Nenhum. Pode começar por aqui.</p>`}
              </div>
            </div>
            ${track.modules.map((module, i) => html`<details class="disclosure"${i === 0 ? raw(' open') : ''}>
              <summary>${module.title} <span class="tag">${plural(module.lessons.length, 'aula', 'aulas')}</span></summary>
              <ol class="lesson-list">
                ${module.lessons.map((ref) => html`<li>${ref.url
                  ? html`<span data-lesson-link="${track.dir}/${ref.dir}"><a href="${ref.url}">${ref.title}</a> <span class="tag tag--solid" data-lesson-done hidden>Concluída</span></span>`
                  : html`<span>${ref.title}</span> ${statusTag(ref.status)}`}</li>`)}
              </ol>
            </details>`)}
          </article>`;
          })}
        </div>
      </div>
    </section>`;
}

function renderQuiz(quiz) {
  return html`<section class="quiz" id="quiz" data-quiz aria-labelledby="quiz-title">
        <h2 id="quiz-title">Quiz</h2>
        <p class="reading">Autoavaliação formativa, para você conferir o que aprendeu. Não vale nota e não tem valor de certificação.</p>
        <p class="status" data-quiz-best data-progress data-js></p>
        <ol class="quiz-list">
          ${quiz.questions.map((question, i) => html`<li class="quiz-question" data-question data-answer="${question.answer}">
            <fieldset>
              <legend>${question.prompt}</legend>
              ${question.options.map((option, j) => html`<label class="quiz-option"><input type="radio" name="q${i + 1}" value="${j}"> <span>${option}</span></label>`)}
            </fieldset>
            <p data-js><button class="button button--secondary button--small" type="button" data-quiz-confirm>Confirmar</button></p>
            <p class="quiz-feedback" data-quiz-feedback aria-live="polite" hidden></p>
            <details class="quiz-answer">
              <summary>Ver resposta</summary>
              <p data-quiz-key><strong>Resposta: ${question.options[question.answer]}.</strong> ${question.explanation}</p>
            </details>
          </li>`)}
        </ol>
        <div class="quiz-result" data-quiz-result data-js hidden>
          <p data-quiz-score aria-live="polite"></p>
          <button class="button button--secondary" type="button" data-quiz-retry>Refazer</button>
        </div>
      </section>`;
}

export function renderLesson(site, lesson, ctx) {
  const { config } = site;
  const index = site.lessons.indexOf(lesson);
  const prev = site.lessons[index - 1];
  const next = site.lessons[index + 1];
  const { html: content, toc } = renderMarkdown(lesson.markdown, lesson.source);
  const crumbs = breadcrumbs(site, [
    { label: 'Início', url: '/' },
    { label: `Trilha ${lesson.trackId}`, url: `/#trilha-${lesson.trackId}` },
    { label: lesson.title, url: lesson.url },
  ]);
  const list = (items) => html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`;

  const main = fillTemplate(ctx.templates.lesson, {
    id: lesson.id,
    breadcrumbs: crumbs.markup,
    trackId: lesson.trackId,
    trackTitle: lesson.trackTitle,
    duration: lesson.durationMinutes,
    title: lesson.title,
    description: lesson.description,
    provisional: lesson.provisional
      ? html`<p class="notice"><strong>Conteúdo provisório, em revisão.</strong> Este texto será revisado pelo autor antes da versão definitiva.</p>` : '',
    objectives: list(lesson.objectives),
    prerequisites: lesson.prerequisites.length ? list(lesson.prerequisites) : html`<p>Nenhum.</p>`,
    content,
    quiz: lesson.quiz ? renderQuiz(lesson.quiz) : '',
    toc: toc.length ? html`<details class="toc" open>
          <summary>Nesta aula</summary>
          <ol>${toc.map((item) => html`<li class="toc-level-${item.level}"><a href="#${item.id}">${item.text}</a></li>`)}</ol>
        </details>` : '',
    nav: html`<nav class="lesson-nav" aria-label="Navegação entre aulas">
        ${prev ? html`<a class="lesson-nav-prev" href="${prev.url}"><span>Aula anterior</span><strong>${prev.title}</strong></a>` : html`<span></span>`}
        ${next
          ? html`<a class="lesson-nav-next" href="${next.url}"><span>Próxima aula</span><strong>${next.title}</strong></a>`
          : html`<a class="lesson-nav-next" href="/#trilhas"><span>Fim das aulas disponíveis</span><strong>Ver todas as trilhas</strong></a>`}
      </nav>`,
  }, ctx.assetUrl, 'templates/lesson.html');

  return renderPage(site, ctx, {
    scripts: lesson.quiz ? ['js/lesson.js', 'js/quiz.js'] : ['js/lesson.js'],
    title: `${lesson.title} | ${config.name}`,
    description: lesson.description,
    path: lesson.url,
    ogType: 'article',
    main,
    structured: [{
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: lesson.title,
      description: lesson.description,
      url: config.baseUrl + lesson.url,
      inLanguage: config.lang,
      learningResourceType: 'Aula',
      timeRequired: `PT${lesson.durationMinutes}M`,
      teaches: lesson.objectives,
      isAccessibleForFree: true,
      author: { '@type': 'Person', name: config.author.name },
      isPartOf: { '@type': 'Course', name: lesson.trackTitle, description: site.tracks.find((t) => t.id === lesson.trackId).description, provider: { '@type': 'Person', name: config.author.name } },
    }, crumbs.structured],
  });
}

function renderTutorials({ tutorials, technologies }) {
  const techName = (slug) => technologies.items.find((item) => item.slug === slug).name;
  const used = (key) => [...new Set(tutorials.items.map((item) => item[key]))];
  const select = (label, key, options) => html`<label class="field">
            <span class="field-label">${label}</span>
            <select class="field-input" data-filter="${key}">
              <option value="">Todos</option>
              ${options.map(([value, text]) => html`<option value="${value}">${text}</option>`)}
            </select>
          </label>`;

  return html`<section class="section" id="tutoriais" data-filterable>
      <div class="container">
        ${sectionHead('FIG_06 · Prática', 'Tutoriais e exemplos práticos',
          'Guias curtos, cada um com um exemplo de código que você pode copiar e adaptar.')}
        <div class="toolbar toolbar--filters" data-js>
          ${select('Tecnologia', 'technology', used('technology').map((slug) => [slug, techName(slug)]).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')))}
          ${select('Categoria', 'category', tutorials.categories.filter((cat) => used('category').includes(cat.id)).map((cat) => [cat.id, cat.label]))}
          ${select('Nível', 'level', Object.entries(LEVEL_LABELS).filter(([level]) => used('level').includes(level)))}
          <p class="toolbar-count" data-filter-count aria-live="polite">${plural(tutorials.items.length, 'tutorial', 'tutoriais')}</p>
        </div>
        <div class="grid">
          ${tutorials.items.map((item) => html`<article class="card${item.url ? ' card--link' : ''}" data-filter-item data-technology="${item.technology}" data-category="${item.category}" data-level="${item.level}">
            <div class="cluster">
              <span class="tag tag--solid">${techName(item.technology)}</span>
              <span class="tag">${LEVEL_LABELS[item.level]}</span>
              ${statusTag(item.status)}
            </div>
            <h3 class="card-title">${item.url ? html`<a href="${item.url}">${item.title}</a>` : item.title}</h3>
            <p>${item.description}</p>
          </article>`)}
        </div>
        <div class="empty" data-filter-empty hidden>
          <p>Nenhum tutorial com essa combinação de filtros.</p>
          <button class="button button--secondary" type="button" data-filter-clear>Limpar filtros</button>
        </div>
      </div>
    </section>`;
}

export function renderTutorial(site, tutorial, ctx) {
  const { config, technologies } = site;
  const technology = technologies.items.find((item) => item.slug === tutorial.technology);
  const { html: content } = renderMarkdown(tutorial.markdown, tutorial.source);
  const crumbs = breadcrumbs(site, [
    { label: 'Início', url: '/' },
    { label: 'Tutoriais', url: '/#tutoriais' },
    { label: tutorial.title, url: tutorial.url },
  ]);
  const main = fillTemplate(ctx.templates.tutorial, {
    breadcrumbs: crumbs.markup,
    technology: technology.name,
    level: LEVEL_LABELS[tutorial.level],
    title: tutorial.title,
    description: tutorial.description,
    provisional: tutorial.provisional
      ? html`<p class="notice"><strong>Conteúdo provisório, em revisão.</strong> Este texto será revisado pelo autor antes da versão definitiva.</p>` : '',
    content,
    docs: technology.docsUrl
      ? extLink(technology.docsUrl, `Documentação oficial de ${technology.name}`, raw(' class="button button--secondary"')) : '',
  }, ctx.assetUrl, 'templates/tutorial.html');

  return renderPage(site, ctx, {
    title: `${tutorial.title} | ${config.name}`,
    description: tutorial.description,
    path: tutorial.url,
    ogType: 'article',
    main,
    structured: [{
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: tutorial.title,
      description: tutorial.description,
      url: config.baseUrl + tutorial.url,
      inLanguage: config.lang,
      author: { '@type': 'Person', name: config.author.name },
      about: technology.name,
    }, crumbs.structured],
  });
}

function renderLab({ lab }, ctx) {
  const label = html`<p class="lab-label"><strong>Simulação didática.</strong> Nenhum modelo de IA é consultado.</p>`;
  const head = (item) => html`<header>
            <h3>${item.title}</h3>
            <p>${item.description}</p>
            ${label}
          </header>`;

  const steps = (item) => {
    const figure = ctx.figures[item.slug];
    if (!figure) throw new BuildError('templates/lab', `${item.slug}.svg`, 'diagrama da experiência não existe');
    const parts = new Set([...String(figure).matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]));
    for (const [i, step] of item.steps.entries()) {
      for (const part of step.highlight) {
        if (!parts.has(part)) throw new BuildError('data/lab.json', `${item.slug}.steps[${i}].highlight`, `parte "${part}" não existe no diagrama`);
      }
    }
    return html`<article class="lab" id="lab-${item.slug}" data-lab data-lab-type="steps">
          ${head(item)}
          <div class="lab-stage">
            <div class="lab-figure" tabindex="0" role="group" aria-label="Diagrama de ${item.title}">${figure}</div>
            <div class="lab-panel">
              <ol class="lab-steps" data-lab-steps aria-live="polite">
                ${item.steps.map((step) => html`<li data-highlight="${step.highlight.join(' ')}">${step.text}</li>`)}
              </ol>
              <div class="lab-controls cluster" data-lab-controls data-js>
                <button class="button button--secondary button--small" type="button" data-lab-prev>Anterior</button>
                <span class="lab-position" data-lab-position>Passo 1 de ${item.steps.length}</span>
                <button class="button button--small" type="button" data-lab-next>Próximo</button>
              </div>
            </div>
          </div>
        </article>`;
  };

  const tokens = (item) => {
    const sample = estimateTokens(item.sample);
    return html`<article class="lab" id="lab-${item.slug}" data-lab data-lab-type="tokens">
          ${head(item)}
          <label class="field" data-js>
            <span class="field-label">Digite um texto</span>
            <textarea class="field-input" rows="3" data-tokens-input spellcheck="false">${item.sample}</textarea>
          </label>
          <p class="lab-count" data-tokens-count aria-live="polite">≈ ${plural(sample.length, 'token', 'tokens')} (estimativa aproximada)</p>
          <ol class="token-list" data-tokens-list aria-label="Pedaços do texto">${sample.map((token) => html`<li>${token}</li>`)}</ol>
          <p class="lab-note">Esta é uma divisão simplificada, para dar a ideia. Cada modelo usa um tokenizador próprio e divide o mesmo texto de outra forma. O que você digita aqui não é guardado nem enviado.</p>
        </article>`;
  };

  return html`<section class="section" id="laboratorio">
      <div class="container">
        ${sectionHead('FIG_07 · Experimentos', 'Laboratório interativo',
          'Diagramas que você percorre passo a passo, para ver o que os termos descrevem. Tudo roda no seu navegador.')}
        <div class="lab-list">
          ${lab.map((item) => (item.type === 'tokens' ? tokens(item) : steps(item)))}
        </div>
      </div>
    </section>`;
}

function renderGlossary({ glossary }) {
  return html`<section class="section" id="dicionario" data-glossary>
      <div class="container">
        ${sectionHead('FIG_04 · Consulta', 'Dicionário de Inteligência Artificial',
          'Cada termo em duas versões: uma em palavras simples e outra técnica.')}
        <div class="toolbar" data-js>
          <label class="field">
            <span class="field-label">Buscar termo</span>
            <input class="field-input" type="search" data-glossary-search autocomplete="off" spellcheck="false">
          </label>
          <div class="cluster" role="group" aria-label="Filtrar por categoria">
            <button class="button button--secondary button--small" type="button" data-glossary-category="" aria-pressed="true">Todos</button>
            ${glossary.categories.map((category) => html`<button class="button button--secondary button--small" type="button" data-glossary-category="${category.id}" aria-pressed="false">${category.label}</button>`)}
          </div>
          <p class="toolbar-count" data-glossary-count aria-live="polite">${glossary.terms.length} termos</p>
        </div>
        <div class="term-list">
          ${glossary.terms.map((term) => html`<details class="disclosure" data-term data-category="${term.category}" data-search="${normalize(`${term.term} ${term.simple}`)}">
            <summary><span>${term.term} <span class="tag">${categoryLabel(glossary, term.category)}</span></span></summary>
            <div class="disclosure-body reading stack">
              <p>${term.simple}</p>
              <h4>Definição técnica</h4>
              <p>${term.technical}</p>
              <h4>Exemplo de uso</h4>
              <p>${term.example}</p>
              ${term.related.length > 0 && html`<h4>Conceitos relacionados</h4>
              <ul class="cluster link-list">${term.related.map((slug) => {
                const other = glossary.terms.find((item) => item.slug === slug);
                return html`<li><a href="${other.url}">${other.term}</a></li>`;
              })}</ul>`}
              <p><a href="${term.url}">Link permanente para ${term.term}</a></p>
            </div>
          </details>`)}
        </div>
        <div class="empty" data-glossary-empty hidden>
          <p>Nenhum termo encontrado com essa busca.</p>
          <button class="button button--secondary" type="button">Limpar busca</button>
        </div>
      </div>
    </section>`;
}

export function renderTerm(site, term, ctx) {
  const { config, glossary } = site;
  const bySlug = new Map(glossary.terms.map((item) => [item.slug, item]));
  const crumbs = breadcrumbs(site, [
    { label: 'Início', url: '/' },
    { label: 'Dicionário', url: '/#dicionario' },
    { label: term.term, url: term.url },
  ]);
  const main = fillTemplate(ctx.templates.glossary, {
    breadcrumbs: crumbs.markup,
    category: categoryLabel(glossary, term.category),
    slug: term.slug,
    term: term.term,
    simple: term.simple,
    technical: term.technical,
    example: term.example,
    related: term.related.length ? html`<h2>Conceitos relacionados</h2>
        <ul class="cluster link-list">${term.related.map((slug) => html`<li><a class="button button--secondary button--small" href="${bySlug.get(slug).url}">${bySlug.get(slug).term}</a></li>`)}</ul>` : '',
    references: term.references.length ? html`<h2>Referências</h2>
        <ul>${term.references.map((ref) => html`<li>${extLink(ref.url, ref.label)}</li>`)}</ul>` : '',
  }, ctx.assetUrl, 'templates/glossary.html');

  return renderPage(site, ctx, {
    title: `${term.term}: o que é | ${config.name}`,
    description: term.simple,
    path: term.url,
    ogType: 'article',
    main,
    structured: [{
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      name: term.term,
      description: term.simple,
      url: config.baseUrl + term.url,
      inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Dicionário de Inteligência Artificial', url: `${config.baseUrl}/#dicionario` },
    }, crumbs.structured],
  });
}

export function renderHome(site, ctx) {
  const { config } = site;
  const main = fillTemplate(ctx.templates.home, {
    hero: renderHero(site, ctx),
    paths: renderPaths(site, ctx),
    technologies: renderTechnologies(site, ctx),
    glossary: renderGlossary(site),
    tracks: renderTracks(site),
    tutorials: renderTutorials(site),
    lab: renderLab(site, ctx),
    materials: renderMaterials(site),
    highlights: renderHighlights(site, ctx),
    author: renderAuthor(site, ctx),
    community: renderCommunity(site),
    faq: renderFaq(site),
  }, ctx.assetUrl, 'templates/home.html');
  return renderPage(site, ctx, {
    title: `${config.name}: ${config.tagline}`,
    description: config.description,
    path: '/',
    main,
    scripts: ['js/app.js', 'js/glossary.js', 'js/lab.js'],
    structured: [{
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: config.name,
      description: config.description,
      url: `${config.baseUrl}/`,
      inLanguage: config.lang,
    }, {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: config.author.name,
      jobTitle: config.author.role,
      description: config.author.bio,
      sameAs: [config.links.linkedin],
    }],
  });
}

export function render404(site, ctx) {
  const { config } = site;
  const main = fillTemplate(ctx.templates['404'], {}, ctx.assetUrl, 'templates/404.html');
  return renderPage(site, ctx, {
    title: `Página não encontrada | ${config.name}`,
    description: 'A página procurada não existe ou foi movida.',
    path: '/404.html',
    main,
  });
}
