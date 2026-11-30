# SPEC: Dicionário da IA

> Documento 3 de 4. Deriva de `docs/mvp-scope.md` e `docs/prd.md`.
> Especificação técnica diretamente implementável. Os RF citados são os do PRD.
> **Premissa** = suposição a confirmar antes de publicar.

---

## 1. Visão Técnica Geral

### 1.1 Arquitetura

```
 FONTES                                  GERADOR (Node, só builtins)
 config/site.json ─────────┐
 data/*.json ──────────────┤      ┌──────────────────────────────────┐
 content/**/metadata.json ─┼────► │ scripts/build.mjs  (orquestra)   │
 content/**/docs/pt-br.md ─┤      │  ├─ validate.mjs   carrega+valida│
 content/**/quiz.json ─────┤      │  ├─ render.mjs     md→html, tmpl │
 templates/*.html, *.svg ──┤      │  ├─ generate-search.mjs  data.js │
 assets/**  public/** ─────┘      │  └─ generate-sitemap.mjs seo txt │
                                  └───────────────┬──────────────────┘
        import local (sem npm):                   │ escreve
        assets/vendor/marked, highlight ──────────┤
                                                  ▼
                                  ┌──────────────────────────────────┐
                                  │ site/   (gerado, fora do Git)    │
                                  │  index.html  404.html            │
                                  │  lessons/<fase>/<aula>/index.html│
                                  │  termos/<slug>/index.html        │
                                  │  tutoriais/<slug>/index.html     │
                                  │  assets/css|js|fonts|images      │
                                  │  assets/js/data.js (gerado)      │
                                  │  sitemap.xml robots.txt llms.txt │
                                  │  _headers _redirects favicon og  │
                                  └───────────────┬──────────────────┘
                                                  │ HTTPS (Cloudflare Pages)
                                                  ▼
                                  ┌──────────────────────────────────┐
                                  │ Navegador                        │
                                  │  HTML completo sem JS            │
                                  │  common.js + data.js (todas)     │
                                  │  app|glossary|search|lesson|quiz │
                                  │  |lab.js (só onde usados)        │
                                  │  localStorage "dia:progress"     │
                                  └──────────────────────────────────┘
```

Não há servidor de aplicação, banco, autenticação nem chamada de rede em tempo de uso.

### 1.2 Convenções globais

| Aspecto | Convenção |
|---|---|
| Linguagem / versão | Node.js 22 LTS (`.node-version`) para o gerador; JavaScript ES2020 no navegador |
| Módulos | `scripts/` e `tests/` em ESM (`.mjs`); `assets/js/` em IIFE com `'use strict'`, sem `import` |
| Dependências | Nenhuma via npm. Sem `package.json`, sem `node_modules` |
| Formatter / linter | Nenhum instalado. Verificação de sintaxe com `node --check` |
| Indentação | 2 espaços em JS, CSS, HTML e JSON |
| Aspas | Simples em JS; duplas em HTML e JSON |
| Comentários | JSDoc curto em funções exportadas; CSS dividido em seções com cabeçalho `/* === NOME === */` |
| Nomes de arquivo | kebab-case; diretórios de conteúdo com prefixo numérico (`01-fundamentos`) |
| Ordem de imports | `node:*` primeiro, depois locais |
| IDs de conteúdo | slug kebab-case ASCII; ID de aula = `<dirFase>/<dirAula>` |
| Global no navegador | Um único objeto `window.DIA`; nada mais no escopo global |
| Classes CSS | Bloco e elemento com hífen duplo para modificador: `.card`, `.card-title`, `.card--featured`; estado por atributo (`[aria-expanded]`, `[hidden]`, `[data-state]`) |
| Idioma | Código e identificadores em inglês; todo texto visível em pt-BR |
| Erros de build | `BuildError` com `file` e `field`; mensagem `arquivo: campo: problema` |
| Datas | Nenhum timestamp é gravado nos arquivos gerados, exceto o ano do rodapé |

---

## 2. ADRs

**ADR-01: Sem framework, sem bundler, sem npm**

Contexto: a especificação do idealizador (seção 5.2) proíbe frameworks, bundlers, `node_modules` e `package.json`.
Decisão: HTML, um CSS e JS puro gerados por script Node que usa apenas `node:fs`, `node:path`, `node:url`, `node:crypto`, `node:http` (servidor local) e `node:test`.
Motivo: custo de manutenção e de build próximo de zero; build do Cloudflare Pages sem etapa de instalação.
Consequências: NÃO criar `package.json`. NÃO adicionar dependência. NÃO usar TypeScript, JSX, pré-processador de CSS ou minificador. Qualquer biblioteca de terceiros entra como arquivo fixado em `assets/vendor/`, com licença e hash registrados.

**ADR-02: Markdown renderizado no build**

Contexto: a referência renderiza Markdown no navegador via CDN. O PRD (RF-07, critério global 10) exige conteúdo legível sem scripts.
Decisão: `scripts/render.mjs` importa Marked e Highlight.js diretamente de `assets/vendor/` e produz HTML final. As bibliotecas não são copiadas para `site/` nem enviadas ao navegador.
Motivo: SEO e acessibilidade sem JS, menos bytes, sem superfície de XSS em tempo de execução, CSP mais simples.
Consequências: `site/` não contém `assets/vendor/`. `lesson.js` não renderiza Markdown; cuida só de índice, conclusão e copiar. HTML bruto dentro de Markdown é escapado, nunca repassado. Não há fallback para conteúdo no GitHub.

**ADR-03: Templates por substituição, componentes por função**

Contexto: é preciso gerar HTML sem motor de templates externo e sem criar um framework próprio.
Decisão: `templates/*.html` contêm apenas marcadores `{{nome}}` (valor escapado) e `{{{nome}}}` (HTML já seguro). Listas e condicionais são montadas em `render.mjs` por funções que usam a tag `html` (template literal que escapa toda interpolação, exceto valores marcados com `raw()`).
Motivo: escape por padrão em um único lugar; zero lógica em arquivo de template.
Consequências: NÃO adicionar laços, condicionais ou includes à sintaxe de template. NÃO concatenar string com dado de conteúdo fora da tag `html`. Marcador sem valor correspondente é erro de build.

**ADR-04: Versionamento de assets por hash na query string**

Contexto: é preciso cache longo com invalidação confiável, sem bundler.
Decisão: toda referência a arquivo de `assets/` (em HTML e em `url()` do CSS) recebe `?v=<8 primeiros hex do SHA-256 do arquivo>`, via função única `assetUrl()`. `_headers` aplica `Cache-Control: public, max-age=31536000, immutable` a `/assets/*`.
Motivo: não renomeia arquivos; determinístico; uma função.
Consequências: NÃO escrever caminho de asset à mão em template; usar `{{{asset:css/style.css}}}`. Páginas HTML não recebem cache longo.

**ADR-05: Progresso em uma única chave versionada do localStorage**

Contexto: RF-09 pede progresso local, versionado, tolerante a falha.
Decisão: chave `dia:progress`, objeto JSON com `version: 1`. Todo acesso passa por `DIA.store`. `sessionStorage` não é usado no MVP.
Motivo: um ponto de leitura, um de escrita, um de migração.
Consequências: NÃO chamar `localStorage` fora de `common.js`. Estrutura inválida ou versão diferente resulta em estado vazio, sem exceção.

**ADR-06: CSP estrita, zero inline**

Contexto: segurança por padrão em site estático.
Decisão: `script-src 'self'; style-src 'self'`. Nenhum `<script>` executável inline, nenhum atributo `style`, nenhum manipulador `on*`. JSON-LD fica em `<script type="application/ld+json">` (bloco de dados, não executável) com `<` escapado como `<`.
Consequências: dados para o navegador vão em `assets/js/data.js`. SVG inline usa classes, nunca `style=""`. JS altera aparência por classe ou atributo; propriedades via CSSOM só para valores calculados (largura de barra de progresso).

**ADR-07: Elementos nativos antes de JavaScript**

Decisão: expansíveis usam `<details>/<summary>`; pesquisa global e confirmação usam `<dialog>` com `showModal()`; rolagem suave por `scroll-behavior` em CSS; carregamento tardio por `loading="lazy"`.
Motivo: foco preso, Escape e acessibilidade vêm do navegador; menos código.
Consequências: NÃO implementar armadilha de foco manual para o que `<dialog>` resolve. O menu móvel é um painel controlado por `aria-expanded`, com Escape tratado em `common.js`.

**ADR-08: Esquema de URLs**

Decisão: `/` · `/lessons/<dirFase>/<dirAula>/` · `/termos/<slug>/` · `/tutoriais/<slug>/` · `/404.html`. Sempre com barra final, servidas por `index.html`. Âncoras da home: `#comece`, `#tecnologias`, `#dicionario`, `#trilhas`, `#trilha-01` … `#trilha-07`, `#tutoriais`, `#laboratorio`, `#videos`, `#boas-praticas`, `#seguranca`, `#etica`, `#sobre`, `#comunidade`, `#faq`.
Consequências: links internos são sempre absolutos a partir da raiz (`/termos/rag/`). URLs são contrato público: não renomear slug publicado sem entrada em `public/_redirects`.

**ADR-09: Laboratório dirigido por dados, um componente**

Contexto: RF-12 pede oito experiências; sete são diagramas em passos.
Decisão: `data/lab.json` descreve cada experiência (`steps[]` com `text` e `highlight[]`). O diagrama é um SVG em `templates/lab/<slug>.svg`, inserido inline no build; cada parte destacável tem `data-part="<nome>"`. `lab.js` implementa um único stepper. A experiência de tokens tem `type: "tokens"` e lógica própria no mesmo arquivo.
Consequências: nova experiência em passos = um SVG + uma entrada JSON, sem JS novo. Sem JS, o build já entrega o SVG completo e a lista numerada de passos.

**ADR-10: Fontes hospedadas localmente**

Decisão: `.woff2` de Space Grotesk, Source Serif 4, JetBrains Mono e Geist Pixel Square em `assets/fonts/`, com `font-display: swap` e subconjunto latino. Cada família acompanha seu arquivo de licença.
**Premissa:** todas sob SIL OFL. Conferir antes de publicar. Se alguma não permitir, o token cai para o fallback de sistema já declarado.
Consequências: NÃO referenciar Google Fonts nem qualquer CDN.

**ADR-11: Paleta de três cores sem tons intermediários**

Decisão: só `#FFFFFF`, `#000000`, `#00195E`. Sem `opacity`, `rgba`, `color-mix`, filtros ou gradientes para criar tons. Diferenciação por tipografia, espessura e estilo de linha (sólida, tracejada), hachura e inversão.
Consequências: "desabilitado" = borda tracejada + texto explícito; "ativo" = inversão ou sublinhado espesso; "secundário" = fonte e tamanho, nunca cinza. Exceção única: `<img>` de fotografia.

**ADR-12: Hospedagem em Cloudflare Pages**

Decisão: Framework preset None · Build command `node scripts/build.mjs` · Output `site` · Root `/` · Branch `main`.
**Premissa:** a imagem de build oferece Node 22 via `.node-version`. Conferir na documentação vigente antes de publicar.
Consequências: cabeçalhos em `public/_headers`; redirecionamentos em `public/_redirects`. Publicação só com autorização explícita do responsável.

---

## 3. Estrutura do Projeto

```
dicionario-da-ia/
├── .github/workflows/ci.yml        # check, build, testes, sintaxe JS
├── .gitignore                      # site/
├── .node-version                   # 22
├── LICENSE                         # MIT (código)
├── LICENSE-CONTENT                 # CC BY 4.0 (content/, data/)
├── README.md                       # visão, execução local, publicação
├── CLAUDE.md
├── scripts/
│   ├── build.mjs                   # CLI: orquestra; --check valida sem escrever
│   ├── validate.mjs                # carrega fontes, valida, devolve modelo Site
│   ├── render.mjs                  # tag html, templates, markdown, páginas, JSON-LD
│   ├── generate-search.mjs         # índice de busca e data.js
│   ├── generate-sitemap.mjs        # sitemap.xml, robots.txt, llms.txt
│   └── serve.mjs                   # servidor estático local de site/ (node:http)
├── config/site.json                # nome, lema, baseUrl, menu, canais, autor, licenças
├── data/
│   ├── curriculum.json             # 7 trilhas → módulos → referências de aula
│   ├── paths.json                  # 4 caminhos de entrada
│   ├── technologies.json           # 19 tecnologias, 6 categorias
│   ├── glossary.json               # 21 termos
│   ├── tutorials.json              # 15 tutoriais (metadados)
│   ├── videos.json                 # materiais (todos coming-soon no MVP)
│   ├── lab.json                    # 8 experiências
│   ├── highlights.json             # 3 quadros: boas práticas, segurança, ética
│   └── faq.json                    # 7 perguntas
├── content/
│   ├── phases/<dirFase>/<dirAula>/
│   │   ├── metadata.json           # metadados da aula
│   │   ├── docs/pt-br.md           # texto da aula
│   │   └── quiz.json               # opcional
│   └── tutorials/<slug>.md         # texto do tutorial
├── templates/
│   ├── layout.html                 # <head>, header, {{{main}}}, footer, scripts
│   ├── home.html                   # ordem das 16 seções
│   ├── lesson.html
│   ├── tutorial.html
│   ├── glossary.html               # página de termo
│   ├── 404.html
│   ├── icons/*.svg                 # ícones monocromáticos inseridos inline
│   └── lab/*.svg                   # diagramas do laboratório
├── assets/
│   ├── css/style.css               # único CSS
│   ├── js/
│   │   ├── common.js               # DIA.normalize, DIA.store, menu, seção ativa, copiar
│   │   ├── app.js                  # home: progresso das trilhas, continuar, filtros de tutoriais e materiais, limpar
│   │   ├── glossary.js             # busca e filtros do dicionário
│   │   ├── search.js               # paleta de comandos
│   │   ├── lesson.js               # índice ativo, concluir, favoritar, última aula
│   │   ├── quiz.js                 # questionário
│   │   └── lab.js                  # stepper e estimador de tokens
│   ├── vendor/
│   │   ├── marked/                 # ESM fixado + LICENSE (só build)
│   │   ├── highlight/              # ESM fixado + LICENSE (só build)
│   │   └── README.md               # versão, origem e SHA-256 de cada arquivo
│   ├── fonts/                      # .woff2 + licenças
│   └── images/
│       ├── brand/logo.svg          # símbolo monocromático
│       ├── brand/logo-original.png # logo colorido; NÃO copiado para site/
│       └── author/vinicius-istofel.webp
├── public/                         # copiado tal qual para a raiz de site/
│   ├── _headers
│   ├── _redirects
│   ├── favicon.svg
│   └── og.png                      # 1200×630, produzido uma vez
├── tests/
│   ├── validate.test.mjs
│   ├── render.test.mjs
│   ├── build.test.mjs
│   ├── store.test.mjs
│   └── fixtures/                   # mini-site válido e variações inválidas
├── docs/
│   ├── mvp-scope.md  prd.md  spec.md
│   ├── architecture.md             # resumo + decisões
│   ├── deploy-cloudflare-pages.md
│   ├── validation-report.md        # testes executados e pendências
│   └── roadmap.md
└── site/                           # gerado; nunca editar; fora do Git
```

`assets/js/data.js` não existe na fonte: é escrito pelo build em `site/assets/js/data.js`.

---

## 4. Comandos de Desenvolvimento

| Finalidade | Comando |
|---|---|
| Setup inicial | Nenhum. Requer apenas Node 22 |
| Instalar dependências | Não existe |
| Validar sem gerar | `node scripts/build.mjs --check` |
| Build de produção | `node scripts/build.mjs` |
| Servidor local de `site/` | `node scripts/serve.mjs` (porta 4173) |
| Testes | `node --test` |
| Sintaxe de um JS de navegador | `node --check assets/js/common.js` |
| Sintaxe de todos | `for f in assets/js/*.js; do node --check "$f" \|\| exit 1; done` |
| Linter / formatter | Não existe |
| Migrações | Não se aplica |

Não há modo watch: depois de editar, rodar o build de novo.

---

## 5. Constantes Globais

Em `scripts/validate.mjs` (exportadas):

```js
export const STATUSES   = ['published', 'in-development', 'coming-soon'];
export const LEVELS     = ['iniciante', 'intermediario', 'avancado'];
export const QUIZ_TYPES = ['multiple-choice', 'true-false'];
export const FORMATS    = ['videoaula', 'tutorial-em-video', 'curso', 'apostila',
                           'guia', 'artigo', 'material-complementar'];
export const URL_PROTOCOLS = ['https:', 'mailto:'];   // externos permitidos
export const SLUG_RE    = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TRACK_COUNT = 7;
export const OG_SIZE    = { width: 1200, height: 630 };
export const OUT_DIR    = 'site';
```

Rótulos de status exibidos (`render.mjs`): `published` → sem rótulo; `in-development` → "Em desenvolvimento"; `coming-soon` → "Em breve".

Em `assets/js/common.js`:

```js
var STORE_KEY = 'dia:progress';
var STORE_VERSION = 1;
var COPY_FEEDBACK_MS = 2000;
```

**Variáveis de ambiente:** nenhuma. O endereço base vem de `config/site.json` (`baseUrl`), valor provisório `https://dicionario-da-ia.pages.dev`.

---

## 6. Especificação por Módulo

### scripts/build.mjs

Responsabilidade: ponto de entrada. Não contém regra de validação nem de renderização.

```js
// node scripts/build.mjs [--check] [--root <dir>] [--out <dir>]
// --root aponta só para as fontes de conteúdo (config/, data/, content/); templates,
// assets e public/ vêm sempre do projeto. --root e --out existem para os testes.
// O build recusa um --out que contenha o próprio projeto (ele apaga o diretório de saída).
async function main(argv): Promise<void>
```

Fluxo:
1. `site = loadSite(root)` (validate.mjs). Erros → imprime todos e sai com código 1.
2. Se `--check`: imprime resumo (contagens) e sai 0, sem tocar no disco.
3. Apaga `out` e recria.
4. Copia `public/` para a raiz; copia `assets/` exceto `vendor/` e `images/brand/logo-original.png`.
5. Calcula hashes dos assets (após escrever `data.js`) e monta `assetUrl`.
6. Renderiza e escreve páginas (render.mjs).
7. Escreve `sitemap.xml`, `robots.txt`, `llms.txt`.
8. `checkInternalLinks(out)`: todo `href`/`src` iniciado por `/` deve existir em `out`. Falha → código 1.
9. Imprime resumo: páginas geradas, por tipo.

### scripts/validate.mjs

Responsabilidade: ler fontes, validar, devolver modelo normalizado. Não gera HTML.

```js
export class BuildError extends Error { constructor(file, field, message) }

/** Lê e valida tudo. Acumula erros e lança AggregateError de BuildError. */
export function loadSite(root: string): Site

/** URL externa segura ou caminho interno iniciado por "/". */
export function isSafeUrl(value: string): boolean

/** Resolve caminho dentro de base; lança se escapar de base. */
export function safeJoin(base: string, relative: string): string
```

```
Site {
  config, tracks: Track[], lessons: Lesson[] (só publicadas, em ordem),
  paths, technologies, glossary: Term[], tutorials, materials, lab, highlights, faq
}
Track  { id, dir, slug, title, description, level, status, objectives[],
         prerequisites[], modules: [{ title, lessons: LessonRef[] }] }
LessonRef { dir, title, status }                     // em curriculum.json
Lesson { id, trackId, dir, title, description, durationMinutes, objectives[],
         prerequisites[], provisional, markdown, quiz|null, url }
```

Regras verificadas (cada uma com teste):

| Código | Regra |
|---|---|
| V-01 | JSON sintaticamente válido |
| V-02 | Campos obrigatórios presentes e do tipo certo |
| V-03 | `status`, `level`, `type`, `format` dentro dos enums |
| V-04 | Slugs e dirs casam com o padrão; sem duplicata por tipo |
| V-05 | Exatamente 7 trilhas, ids `01`..`07` em ordem |
| V-06 | Aula `published` tem `metadata.json` e `docs/pt-br.md` não vazio |
| V-07 | Trilha `published` tem ao menos uma aula `published` |
| V-08 | Quiz: ≥ 1 questão; `answer` é índice válido; `explanation` não vazia; `true-false` tem exatamente 2 opções |
| V-09 | `related` de termo aponta para slug existente e diferente de si |
| V-10 | Toda URL externa passa em `isSafeUrl` |
| V-11 | `technology` de tutorial existe em `technologies.json` |
| V-12 | `trackId` de caminho de entrada e de quadro de destaque existe |
| V-13 | Material `published` tem `url`; não publicado não tem |
| V-14 | Caminhos de arquivo resolvidos por `safeJoin` ficam dentro do diretório do conteúdo |
| V-15 | `lab.json`: todo `highlight` existe como `data-part` no SVG correspondente |
| V-16 | `public/og.png` existe e mede 1200×630 (leitura do cabeçalho IHDR) |
| V-17 | `config.baseUrl` é `https:` e sem barra final |

### scripts/render.mjs

Responsabilidade: transformar o modelo em strings HTML. Não lê nem escreve disco, exceto templates.

```js
export function escapeHtml(value: unknown): string
export function raw(htmlString: string): SafeHtml
export function html(strings, ...values): SafeHtml      // escapa tudo que não for SafeHtml; aninha;
                                                        // String(x) para obter o texto

/** {{x}} escapado, {{{x}}} bruto, {{{asset:caminho}}}. Marcador sem valor → BuildError. */
export function fillTemplate(template: string, vars: object, assetUrl: fn): string

/** Markdown → { html, toc: [{ id, text, level }] }. */
export function renderMarkdown(source: string): { html: string, toc: object[] }

export function renderHome(site, ctx): string
export function renderLesson(site, lesson, ctx): string
export function renderTerm(site, term, ctx): string
export function renderTutorial(site, tutorial, ctx): string
export function render404(site, ctx): string

/** JSON-LD serializado com "<" → "<". */
export function jsonLd(object): string
```

Lógica crítica de `renderMarkdown`:

```
marked configurado com renderer próprio:
  html(token)      → escapeHtml(texto)          // HTML bruto nunca passa
  link(href,...)   → se !isSafeUrl(href): só o texto; externo ganha
                     target="_blank" rel="noopener noreferrer"
  image(src,...)   → só caminhos internos; loading="lazy", alt obrigatório
  heading(h2,h3)   → id = slug único do texto; entra no toc
  code(lang, text) → <figure class="code" data-lang="…">
                       <figcaption>linguagem</figcaption>
                       <pre><code class="hljs">…highlight…</code></pre></figure>
                     linguagem desconhecida → texto escapado, sem realce
h1 dentro do markdown é rebaixado para h2 (o h1 da página é o título).
```

O botão "Copiar" não vem do build: `common.js` o insere em cada `figure.code`.

Cada página recebe em `layout.html`: `title`, `description`, `canonical`, Open Graph, Twitter Card, JSON-LD, lista de scripts da página.

| Página | Scripts (todos com `defer`) | JSON-LD |
|---|---|---|
| Home | data, common, search, app, glossary, lab | WebSite, Person |
| Aula | data, common, search, lesson, quiz (se houver) | LearningResource, BreadcrumbList |
| Termo | data, common, search | DefinedTerm, BreadcrumbList |
| Tutorial | data, common, search | Article, BreadcrumbList |
| 404 | data, common, search | nenhum |

### scripts/generate-search.mjs

```js
/** Entradas só de conteúdo publicado. */
export function buildSearchIndex(site): SearchEntry[]
// SearchEntry { g: grupo, t: título, d: descrição, u: url, k: palavras-chave normalizadas }
// grupos, nesta ordem: conceito, aula, trilha, tutorial, tecnologia, material

/** Conteúdo de site/assets/js/data.js */
export function buildDataJs(site): string
// window.DIA_DATA = { search: [...], tracks: [{ id, title, url, lessons: [ids publicados] }],
//                     lessons: { "<id>": { title, url } } };
```

### scripts/generate-sitemap.mjs

```js
export function buildSitemap(site): string   // só páginas publicadas; sem <lastmod>
export function buildRobots(site): string    // Allow: / + linha Sitemap
export function buildLlmsTxt(site): string   // título, resumo, seções com links publicados
```

### scripts/serve.mjs

Servidor estático mínimo de `site/` em `127.0.0.1:4173`. Resolve `/caminho/` para `index.html`, responde `404.html` com status 404, aplica os cabeçalhos de `_headers` de `/*` para que a CSP seja exercitada localmente. Usa `safeJoin`.

### assets/js/common.js (todas as páginas)

```js
window.DIA = {
  normalize(text) -> string,       // NFD, remove diacríticos, minúsculas, trim
  store: {
    available: boolean,            // testado uma vez, com try/catch
    get() -> Progress,             // sempre devolve estrutura válida
    toggleCompleted(lessonId) -> boolean,
    setQuiz(lessonId, score, total),   // guarda só se score for maior que o salvo
    toggleFavorite(id) -> boolean,
    setLastLesson(lessonId),
    clear()
  },
  data: window.DIA_DATA
};
```

Também: menu móvel (`aria-expanded`, Escape, devolução de foco), marcação da seção ativa com `IntersectionObserver` (`aria-current="true"` no link), inserção do botão "Copiar" em `figure.code` com região `aria-live`, classe `js` em `<html>` para o CSS distinguir os estados sem script, e ocultação de controles de progresso quando `store.available` é falso.

### assets/js/search.js

Cria um `<dialog>` na primeira abertura. Abre por `Ctrl+K`, `Cmd+K` ou `[data-search-open]`. Filtra `DIA.data.search` por `DIA.normalize`; pontuação: título começa com a consulta (3), título contém (2), descrição ou palavras-chave contêm (1); ordena por pontuação e depois alfabeticamente; no máximo 8 por grupo. Padrão ARIA combobox com listbox; setas, Home, End, Enter. Campo vazio lista as trilhas.

### assets/js/glossary.js

Sobre os cards já renderizados (`[data-term]`, com `data-search` normalizado e `data-category` gravados pelo build): alterna `hidden` conforme texto e categoria; atualiza contador em `aria-live="polite"`; mostra o estado vazio.

### assets/js/app.js

Barras "X de Y" das trilhas a partir de `DIA.data.tracks` e `store`; botão "Continuar aprendendo" no hero; filtros combinados de tutoriais (`data-technology`, `data-category`, `data-level`) e de materiais (`data-format`); "Limpar progresso" com `<dialog>` de confirmação.

### assets/js/lesson.js

Lê `data-lesson-id` de `<main>`; chama `setLastLesson`; botão concluir e favoritar; destaque do item do índice conforme a rolagem.

### assets/js/quiz.js

O build entrega cada questão como `<fieldset>` com rádios e um `<details>` "Ver resposta" contendo gabarito e explicação. Com JS: oculta os `<details>`, adiciona "Confirmar" por questão, revela feedback, bloqueia a questão, soma a pontuação, mostra o resultado e "Refazer". Máquina de estado na seção 10.

### assets/js/lab.js

`[data-lab]` com `data-lab-type="steps"`: esconde a lista numerada, mostra um passo por vez, aplica `data-active` nas partes do SVG, botões Anterior e Próximo (vira "Recomeçar" no último), setas do teclado, texto em `aria-live`.
`data-lab-type="tokens"`: divide o texto por `/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu`; trechos com mais de 4 caracteres são fatiados de 4 em 4; exibe os pedaços como caixas e a contagem "≈ N tokens (estimativa aproximada)".

```js
// ponytail: heurística didática, não é tokenizador de modelo algum.
// Trocar só se um dia houver tokenizador compatível com um modelo específico.
```

---

## 7. Design Tokens e Identidade Visual

Vivem em `assets/css/style.css`, bloco `:root`. Nenhum valor de cor, fonte ou espaçamento aparece fora dele.

**Cores**

| Token | Valor | Uso |
|---|---|---|
| `--color-primary` | `#00195e` | Títulos, ícones, bordas, botão primário, quadros |
| `--color-background` | `#ffffff` | Fundo |
| `--color-surface` | `#ffffff` | Cards |
| `--color-text` | `#000000` | Texto corrido |
| `--color-border` | `#00195e` | Bordas e divisórias |
| `--color-on-primary` | `#ffffff` | Tudo sobre azul |

Não existem tokens de sucesso, aviso ou erro: estado é ícone e texto (ADR-11).

**Tipografia**

| Token | Valor | Uso |
|---|---|---|
| `--font-display` | `"Space Grotesk", system-ui, sans-serif` | Títulos, navegação, botões, rótulos |
| `--font-body` | `"Source Serif 4", Georgia, serif` | Texto editorial |
| `--font-code` | `"JetBrains Mono", ui-monospace, Consolas, monospace` | Código, identificadores |
| `--font-accent` | `"Geist Pixel Square", "JetBrains Mono", monospace` | Numeração de trilhas, rótulos `FIG_*` |

Escala fluida:

```css
--text-xs:   0.75rem;
--text-sm:   0.875rem;
--text-base: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
--text-lg:   clamp(1.125rem, 1.05rem + 0.4vw, 1.375rem);
--text-xl:   clamp(1.375rem, 1.2rem + 0.9vw, 2rem);
--text-2xl:  clamp(1.75rem, 1.4rem + 1.8vw, 3rem);
--text-hero: clamp(2.5rem, 1.5rem + 5vw, 6rem);
--leading-tight: 1.1;  --leading-body: 1.65;
```

**Espaçamento, bordas, layout, movimento**

```css
--space-1: 0.25rem; --space-2: 0.5rem; --space-3: 0.75rem; --space-4: 1rem;
--space-6: 1.5rem;  --space-8: 2rem;   --space-12: 3rem;   --space-16: 4rem;
--space-24: 6rem;
--border-thin: 1px;  --border-thick: 2px;
--radius: 0;                       /* cantos vivos; desenho técnico */
--container: 75rem;  --container-reading: 68ch;  --gutter: clamp(1rem, 4vw, 2.5rem);
--header-height: 4rem;  --tap-target: 2.75rem;
--transition: 150ms ease-out;
--focus-ring: 2px solid var(--color-primary);  --focus-offset: 2px;
```

Breakpoints (mobile first, `min-width`): 640, 768, 1024, 1280 px.

**Estados de interação**

| Elemento | Repouso | Hover / Active | Foco |
|---|---|---|---|
| Botão primário | fundo azul, texto branco, borda azul | inverte: fundo branco, texto azul | anel azul com deslocamento |
| Botão secundário | fundo branco, texto azul, borda azul | inverte: fundo azul, texto branco | idem |
| Link em texto | azul, sublinhado fino | sublinhado espesso | idem |
| Card clicável | borda fina | borda espessa | idem |
| Filtro | borda fina | idem card | idem; ativo = invertido + `aria-pressed="true"` |
| Sobre azul | tudo branco | inverte para fundo branco | anel branco |
| Desabilitado | borda tracejada + texto explícito | sem mudança | não focável |

**Realce de código** (tema próprio, só três cores): palavras-chave em negrito; strings em itálico; comentários em itálico com `//` ou `#` preservados e cor preta; nomes de função sublinhados; números e literais em negrito azul; demais em preto. Fundo branco, borda azul fina, legenda da linguagem em `--font-accent`.

**Motivos gráficos "Blueprint on Paper":** grade de linhas finas azuis no hero (padrão SVG, traço sólido de 1px, espaçado); cantos de registro em cards de destaque; rótulos `FIG_01 · TÍTULO` em `--font-accent`; nós e conexões (círculos e linhas) retomando o símbolo da marca.

**Marca:** `assets/images/brand/logo.svg`, balão de fala com rede de nós e as letras IA, em traço e preenchimento `#00195e`, redesenhado a partir do logo original. `public/favicon.svg` é o mesmo símbolo simplificado.

`prefers-reduced-motion: reduce` zera transições, animações e `scroll-behavior`, e para a faixa de tecnologias.

---

## 8. Estado de Sessão

Não há estado de sessão compartilhado. Estado de interface (filtro ativo, passo do laboratório, questão respondida) vive no DOM e se perde ao recarregar, por decisão. O único estado persistente é o da seção 9.2.

---

## 9. Modelagem de Dados Completa

### 9.1 Arquivos-fonte

`config/site.json`

```json
{
  "name": "Dicionário da IA",
  "tagline": "Inteligência Artificial para todos.",
  "eyebrow": "CONHECIMENTO ABERTO SOBRE INTELIGÊNCIA ARTIFICIAL",
  "description": "…",
  "baseUrl": "https://dicionario-da-ia.pages.dev",
  "lang": "pt-BR",
  "nav": [{ "label": "Educação", "href": "/#trilhas" }],
  "links": {
    "github": "https://github.com/dicionario-da-ia",
    "instagram": "https://www.instagram.com/dicionariodaia",
    "threads": "https://www.threads.com/@dicionariodaia",
    "youtube": "https://www.youtube.com/@Dicion%C3%A1riodaIA",
    "linkedin": "https://www.linkedin.com/in/vinicius-istofel-oliveira-77a401314",
    "email": "mailto:dicionariodaia@gmail.com"
  },
  "author": { "name": "Vinícius Istofel", "role": "…", "bio": "…",
              "photo": "images/author/vinicius-istofel.webp", "photoAlt": "…" },
  "licenses": { "code": "MIT", "content": "CC BY 4.0" },
  "legal": { "privacy": null, "terms": null }
}
```

`legal.*` nulo → rodapé mostra "pendente de publicação" sem link.

`data/curriculum.json`: array de 7 trilhas.

```json
{
  "id": "01", "dir": "01-fundamentos", "slug": "fundamentos-da-ia",
  "title": "Fundamentos da IA e Letramento Digital",
  "description": "…", "level": "iniciante", "status": "published",
  "objectives": ["…"], "prerequisites": [],
  "modules": [
    { "title": "…", "lessons": [
      { "dir": "01-introducao-a-ia", "title": "O que é Inteligência Artificial?", "status": "published" },
      { "dir": "02-ia-generativa", "title": "…", "status": "coming-soon" }
    ] }
  ]
}
```

Diretórios das trilhas: `01-fundamentos`, `02-ferramentas`, `03-prompts`, `04-vibe-coding`, `05-agentes`, `06-seguranca`, `07-etica`.

`content/phases/<dirFase>/<dirAula>/metadata.json` (obrigatório se publicada):

```json
{ "description": "…", "durationMinutes": 15, "objectives": ["…"],
  "prerequisites": [], "provisional": true, "keywords": ["…"] }
```

`quiz.json`:

```json
{ "questions": [
  { "type": "multiple-choice", "prompt": "…", "options": ["…", "…", "…", "…"],
    "answer": 1, "explanation": "…" },
  { "type": "true-false", "prompt": "…", "options": ["Verdadeiro", "Falso"],
    "answer": 0, "explanation": "…" }
] }
```

`data/glossary.json`

```json
{ "categories": [{ "id": "fundamentos", "label": "Fundamentos" }],
  "terms": [{ "slug": "rag", "term": "RAG", "category": "tecnicas",
              "simple": "…", "technical": "…", "example": "…",
              "related": ["embeddings", "llm"], "references": [] }] }
```

Categorias iniciais: `fundamentos`, `modelos`, `tecnicas`, `agentes`, `seguranca-e-praticas`.

`data/technologies.json`: `{ "categories": [...], "items": [{ "slug", "name", "category", "icon", "summary", "uses": [], "docsUrl" | "internalUrl" }] }`. Exatamente um entre `docsUrl` e `internalUrl`.

`data/tutorials.json`: `[{ "slug", "title", "description", "technology", "category", "level", "status", "provisional" }]`; texto em `content/tutorials/<slug>.md`.

`data/videos.json`: `[{ "slug", "title", "description", "format", "status", "url"? }]`.

`data/paths.json`: `[{ "title", "description", "icon", "trackId" }]` (4 itens: 01, 02, 04, 05).

`data/highlights.json`: `[{ "id", "title", "topics": [], "trackId" }]` (3 itens: 06, 06, 07).

`data/lab.json`: `[{ "slug", "title", "description", "type": "steps" | "tokens", "figure", "steps": [{ "text", "highlight": [] }] }]`.

`data/faq.json`: `[{ "question", "answer" }]`. `answer` aceita Markdown inline.

**Relacionamentos:** trilha 1:N módulo 1:N aula 0..1 quiz. Termo N:N termo. Tutorial N:1 tecnologia. Caminho e quadro N:1 trilha. Integridade referencial pelas regras V-09, V-11, V-12.

### 9.2 Progresso local

Chave `dia:progress`:

```json
{ "version": 1,
  "completed": ["01-fundamentos/01-introducao-a-ia"],
  "quizzes": { "01-fundamentos/01-introducao-a-ia": { "score": 3, "total": 4 } },
  "favorites": ["lesson:01-fundamentos/01-introducao-a-ia", "term:rag"],
  "lastLesson": "01-fundamentos/01-introducao-a-ia" }
```

Leitura (`store.get`):

```
se !available                       → EMPTY
texto = localStorage.getItem(KEY)   (em try/catch → EMPTY)
obj = JSON.parse(texto)             (em try/catch → EMPTY)
se obj.version !== 1                → EMPTY
coagir: completed e favorites para array de strings; quizzes para objeto com
        score e total inteiros ≥ 0 e score ≤ total; lastLesson string ou null
devolver cópia
```

**Migração:** hoje só existe a versão 1. Quando o formato mudar, `get` ganha `migrate(obj)` por versão; versão não reconhecida continua resultando em EMPTY.

IDs que não existem em `DIA.data.lessons` são ignorados nas contagens, mas não apagados.

---

## 10. Máquinas de Estado e Invariantes

### 10.1 Máquinas de estado

**Status de conteúdo** (editorial, alterado só por commit):

```
coming-soon ──edição──→ in-development ──edição──→ published
published ──edição──→ in-development | coming-soon     (despublicar)
  efeito: página, entrada de busca, sitemap e llms.txt deixam de existir no próximo build;
          se a URL já foi pública, exigir linha em public/_redirects
```

**Questão de quiz:**

```
aberta ──selecionar──→ selecionada ──Confirmar──→ respondida (terminal até Refazer)
  efeito ao confirmar: feedback visível, rádios desabilitados, pontuação somada
```

**Quiz:**

```
nao-iniciado ──1ª confirmação──→ em-andamento ──última confirmação──→ concluido
  efeito ao concluir: mostra "X de Y"; store.setQuiz (guarda só se melhor)
concluido | em-andamento ──Refazer──→ nao-iniciado
  efeito: limpa seleção e feedback; NÃO altera o melhor resultado salvo
```

**Aula:** `pendente ⇄ concluida` por clique; efeito: `store.toggleCompleted`, botão e progresso atualizados.

**Stepper do laboratório:** `passo i ──Próximo──→ i+1`; `passo N ──Recomeçar──→ 1`; `passo i>1 ──Anterior──→ i-1`. No passo 1, Anterior fica desabilitado.

### 10.2 Invariantes

```
INV-01 [Invariante] Conteúdo não publicado não tem página nem entrada em data.js,
       sitemap.xml ou llms.txt.
       Verificar em: tests/build.test.mjs (fixture com aula coming-soon).

INV-02 [Invariante] Todo href/src interno em site/ aponta para arquivo existente.
       Verificar em: checkInternalLinks no build; teste com link quebrado.

INV-03 [Invariante] Nenhum dado de conteúdo chega ao HTML sem escape.
       Verificar em: tests/render.test.mjs (título e markdown com "<script>").

INV-04 [Invariante] site/ não referencia origem externa em src, link de CSS,
       @import, url() ou fetch. Links <a> externos são a única exceção.
       Verificar em: tests/build.test.mjs (varredura dos arquivos gerados).

INV-05 [Invariante] Não há <script> executável inline, atributo style nem on*.
       Verificar em: tests/build.test.mjs (regex nos HTML gerados).

INV-06 [Invariante] style.css só contém as cores #ffffff, #000000 e #00195e
       (e currentColor, transparent, inherit); sem gradient, rgba, opacity < 1.
       Verificar em: tests/build.test.mjs (varredura do CSS).

INV-07 [Invariante] Dois builds seguidos da mesma fonte produzem arquivos idênticos.
       Verificar em: tests/build.test.mjs (hash da árvore).

INV-08 [Invariante] localStorage só é acessado em common.js, só na chave dia:progress,
       e seu conteúdo nunca é enviado pela rede.
       Verificar em: varredura de assets/js por "localStorage", "fetch", "XMLHttpRequest",
       "sendBeacon" em tests/build.test.mjs.

INV-09 [Validação] O build só escreve se todas as regras V-01..V-17 passarem.
       Verificar em: tests/validate.test.mjs, um caso por regra.

INV-10 [Validação] store.get nunca lança e sempre devolve estrutura válida.
       Verificar em: tests/store.test.mjs (ausente, JSON inválido, versão errada,
       tipos errados, storage que lança).

INV-11 [Transição de Estado] Refazer o quiz nunca reduz o melhor resultado salvo.
       Verificar em: tests/store.test.mjs (setQuiz com score menor).

INV-12 [Transição de Estado] Despublicar conteúdo remove todos os seus rastros
       públicos no build seguinte.
       Verificar em: decorre de INV-01 e INV-07.

INV-13 [Invariante] Os textos "certificado", "certificação" e "avaliação oficial" não
       aparecem em templates nem em assets/js, exceto na frase que nega valor de
       certificação.
       Verificar em: tests/build.test.mjs.
```

Não há regra de Autorização: o produto não tem atores autenticados.

---

## 11. Sequência de Build

Cada passo termina com `node scripts/build.mjs` e `node --test` passando. Não avançar com checkpoint vermelho. Conteúdo provisório segue as regras de conteúdo do PRD: pt-BR, sem travessões, sem estatística, depoimento ou referência inventados.

```
PASSO 1: Esqueleto e validação mínima
  Implementar: .gitignore, .node-version, LICENSE, LICENSE-CONTENT, config/site.json
    completo, scripts/validate.mjs (BuildError, isSafeUrl, safeJoin, carga do config,
    V-01, V-02, V-10, V-17), scripts/build.mjs com --check, --root, --out,
    tests/validate.test.mjs para o que existe.
  Checkpoint: `node scripts/build.mjs --check` sai 0; com baseUrl "http://x" sai 1 e
    imprime "config/site.json: baseUrl: …"; `node --test` passa.
  Dependências: nenhuma

PASSO 2: Motor de renderização
  Implementar: render.mjs (escapeHtml, raw, html, fillTemplate, jsonLd),
    templates/layout.html e 404.html mínimos, cópia de public/ e assets/, assetUrl
    com hash, scripts/serve.mjs, tests/render.test.mjs.
  Checkpoint: build gera site/index.html e site/404.html; teste prova que
    `html\`${'<b>'}\`` devolve "&lt;b&gt;" e que marcador sem valor lança;
    `node scripts/serve.mjs` responde 200 em / e 404 em /nada.
  Dependências: 1

PASSO 3: Design system
  Implementar: fontes .woff2 e licenças em assets/fonts/ (download exige autorização
    do responsável), style.css com tokens (seção 7), reset, tipografia, container,
    botões, links, card, rótulo de status, quadro azul, foco, reduced-motion;
    logo.svg e favicon.svg monocromáticos; public/_headers e _redirects.
  Checkpoint: página de amostra temporária mostra todos os componentes; no navegador,
    nenhuma requisição externa e nenhum erro de CSP no console; teste INV-06 passa.
  Dependências: 2

PASSO 4: Layout, cabeçalho e rodapé (RF-01, RF-18)
  Implementar: layout.html definitivo (skip link, header fixo, nav, botão de pesquisa,
    GitHub, footer com legais pendentes, licenças, ano), common.js (classe js, menu
    móvel, Escape, seção ativa), metadados SEO e Open Graph no <head>.
  Checkpoint: em 320 px o menu abre, fecha com Escape e devolve o foco; Tab percorre
    tudo com foco visível; sem JS o menu aparece expandido; testes INV-05 passam.
  Dependências: 3

PASSO 5: Home institucional estática (RF-02, 03, 04, 14, 15, 16, 17, 13)
  Implementar: data/paths.json, technologies.json, highlights.json, faq.json,
    videos.json com conteúdo provisório; regras V-03, V-12, V-13; home.html e
    renderHome para hero, comece, faixa e grade de tecnologias, quadros, autor,
    comunidade, FAQ, materiais; ícones em templates/icons/.
  Checkpoint: as seções aparecem na ordem do PRD 6.1; links externos têm rel e
    target; FAQ abre por teclado; sem rolagem horizontal em 320 e 1920 px.
  Dependências: 4

PASSO 6: Markdown e Highlight no build
  Implementar: assets/vendor/marked e highlight (download exige autorização do
    responsável; registrar versão e SHA-256 em vendor/README.md), renderMarkdown
    com renderer seguro, tema de realce no CSS, botão Copiar em common.js.
  Checkpoint: teste prova que "<script>" em markdown sai escapado, que link
    "javascript:" perde o href e que bloco ```python gera figure.code com
    data-lang; site/ não contém vendor/.
  Dependências: 2

PASSO 7: Dicionário (RF-05)
  Implementar: data/glossary.json com os 21 termos; V-04, V-09; cards na home;
    templates/glossary.html e páginas /termos/<slug>/; glossary.js; JSON-LD.
  Checkpoint: 21 páginas geradas; digitar "alucinacao" deixa visível só Alucinação;
    busca sem correspondência mostra estado vazio; related inexistente falha o
    build apontando o termo.
  Dependências: 5, 6

PASSO 8: Trilhas e aulas (RF-06, RF-07)
  Implementar: data/curriculum.json com 7 trilhas; V-05, V-06, V-07, V-14; cards
    de trilha com <details> por módulo; lesson.html e renderLesson (breadcrumbs,
    objetivos, índice, aviso de provisório, anterior e próxima); 7 aulas
    (metadata.json + pt-br.md), uma por trilha.
  Checkpoint: 7 páginas em /lessons/…; aula coming-soon aparece sem link e sem
    página (teste INV-01); com JS desativado o texto da aula é legível;
    checkInternalLinks passa.
  Dependências: 6

PASSO 9: Progresso (RF-09)
  Implementar: DIA.store em common.js; generate-search.mjs só com buildDataJs
    (tracks e lessons); lesson.js; em app.js: barras de progresso, Continuar
    aprendendo, Limpar progresso com <dialog>; tests/store.test.mjs via node:vm.
  Checkpoint: concluir uma aula, recarregar e ver "1 de 1" na trilha; Limpar
    zera; testes INV-08, INV-10, INV-11 passam.
  Dependências: 8

PASSO 10: Quiz (RF-08)
  Implementar: V-08; 7 quiz.json (3 a 4 questões, ao menos uma verdadeiro ou
    falso); marcação estática com gabarito em <details>; quiz.js.
  Checkpoint: responder, ver feedback com ícone e texto, pontuação final, Refazer;
    melhor resultado reaparece ao recarregar; sem JS o gabarito abre pelo
    <details>; teste INV-13 passa.
  Dependências: 9

PASSO 11: Tutoriais (RF-10)
  Implementar: data/tutorials.json e 15 arquivos em content/tutorials/ (curtos,
    um exemplo de código cada); V-11; grade na home; tutorial.html; filtros em
    app.js.
  Checkpoint: 15 páginas; combinar tecnologia e nível filtra corretamente; estado
    vazio com Limpar filtros; Copiar mostra "Copiado"; bloco largo rola dentro de
    si em 320 px.
  Dependências: 6, 5

PASSO 12: Pesquisa global (RF-11)
  Implementar: buildSearchIndex completo; search.js.
  Checkpoint: Ctrl+K abre em home, aula e termo; "rag" lista o termo no grupo
    Conceitos; setas, Enter e Escape funcionam e o foco volta ao botão; teste
    garante que nada não publicado está no índice.
  Dependências: 7, 8, 11

PASSO 13: Laboratório, parte 1
  Implementar: data/lab.json; V-15; seção na home; lab.js (stepper e tokens);
    SVG e passos de: Anatomia de um prompt, Compreensão de tokens, Fluxo de
    funcionamento de agentes, Arquitetura RAG.
  Checkpoint: as 4 funcionam por mouse e teclado; rótulo "Simulação didática"
    visível; tokens mostra "estimativa aproximada"; sem JS, SVG e lista de passos
    aparecem.
  Dependências: 5

PASSO 14: Laboratório, parte 2
  Implementar: SVG e passos de: Comunicação via MCP, Orquestração multiagentes,
    Engenharia de contexto, Harness Engineering.
  Checkpoint: 8 experiências na home; nenhum arquivo JS alterado neste passo.
  Dependências: 13

PASSO 15: Descoberta (RF-19)
  Implementar: generate-sitemap.mjs (sitemap, robots, llms.txt); JSON-LD restante;
    public/og.png 1200×630 produzido a partir da marca; V-16; página 404 final.
  Checkpoint: sitemap lista exatamente home + 7 aulas + 21 termos + 15 tutoriais;
    llms.txt só tem links existentes; teste INV-07 (determinismo) passa.
  Dependências: 12

PASSO 16: CI, validação e documentação
  Implementar: .github/workflows/ci.yml; testes restantes (INV-04);
    README.md; docs/architecture.md, deploy-cloudflare-pages.md, roadmap.md;
    docs/validation-report.md com teste em navegador nas nove larguras,
    teclado, console e auditoria Lighthouse real.
  Checkpoint: todos os comandos da seção 4 saem 0; o relatório lista cada um dos
    19 critérios globais do PRD como atendido ou pendente, com evidência;
    nenhuma métrica estimada.
  Dependências: todos
```

Não fazer `git push` nem criar projeto no Cloudflare sem autorização explícita.

---

## 12. Contratos de API

Não se aplica: o produto não expõe nem consome API.

## 13. Autenticação e Autorização

Não se aplica.

---

## 14. Lógica de Negócio: Implementação

```
Regra: publicação condicionada (PRD RF-06, RF-07, RF-19) | Tipo: Invariante
Trigger: build
Processo:
  1. loadSite monta site.lessons apenas com status published (trilha e aula).
  2. render gera página só para site.lessons, tutoriais e materiais published.
  3. Cards de itens não publicados são renderizados sem <a>, com rótulo de status.
  4. Índice de busca, sitemap e llms.txt iteram as mesmas listas filtradas.
Side effects: nenhum fora de site/.
```

```
Regra: navegação anterior e próxima (RF-07) | Tipo: Validação
Processo: site.lessons é uma lista única ordenada por trilha e posição no currículo;
  prev = lessons[i-1] || null; next = lessons[i+1] || null. Sem próxima, o link
  aponta para /#trilhas com o texto "Ver todas as trilhas".
```

```
Regra: destino do caminho de entrada (RF-03) | Tipo: Validação
Processo: primeira aula publicada da trilha; se não houver, "/#trilha-<id>".
```

```
Regra: busca insensível a acentos (RF-05, RF-11) | Tipo: Validação
Processo: o build grava texto já normalizado (data-search e campo k), usando a
  mesma função que o navegador: normalize('NFD') + remoção de \p{Diacritic} +
  minúsculas. No navegador só a consulta é normalizada.
```

```
Regra: progresso da trilha (RF-06, RF-09) | Tipo: Invariante
Processo: concluídas = interseção de store.completed com DIA.data.tracks[i].lessons;
  texto "X de Y aulas concluídas"; a largura da barra é o único estilo calculado.
```

```
Regra: melhor resultado do quiz (RF-08) | Tipo: Transição de Estado
Processo: setQuiz grava apenas se não houver registro ou se score > registro.score.
Rollback: falha de escrita é capturada; a interface mostra "Não foi possível salvar
  o progresso neste navegador".
```

```
Regra: documentos legais pendentes (RF-18) | Tipo: Invariante
Processo: config.legal.<doc> nulo → <span>Política de Privacidade (pendente de
  publicação)</span>; preenchido → link.
```

---

## 15. Integrações: Implementação Técnica

| Biblioteca | Onde roda | Forma | Observações |
|---|---|---|---|
| Marked | Só no build | Arquivo ESM único em `assets/vendor/marked/` | Versão estável fixada no download |
| Highlight.js | Só no build | Arquivo ESM único em `assets/vendor/highlight/` com linguagens comuns | Idem |

**Premissa:** ambas distribuem build ESM em arquivo único, importável pelo Node sem resolução de pacotes. Confirmar no momento do download; se o Highlight exigir vários arquivos, vendorizar o diretório `es/` necessário.

Linguagens necessárias no MVP: `python`, `typescript`, `javascript`, `json`, `bash`, `sql`, `dockerfile`, `yaml`.

`assets/vendor/README.md` registra, por arquivo: nome, versão, URL de origem, data, SHA-256, licença. Atualizar biblioteca é substituir o arquivo e esta linha.

Sem credenciais, sem webhooks, sem rede em tempo de build.

## 16. Processamento Assíncrono

Não se aplica.

---

## 17. Gestão de Erros

**Build**

```js
class BuildError extends Error { file; field; }   // dado ou arquivo inválido
```

| Situação | Comportamento | Saída |
|---|---|---|
| Uma ou mais `BuildError` | Lista todas, uma por linha, `arquivo: campo: problema` | código 1; nada escrito |
| Link interno quebrado após render | Lista página de origem e destino | código 1 |
| Exceção inesperada | Stack trace | código 1 |

**Navegador**

| Situação | Comportamento |
|---|---|
| JS não carrega | HTML completo; controles que dependem de JS ficam ocultos por CSS (`html:not(.js)`) |
| `localStorage` indisponível ou lançando | `store.available = false`; controles de progresso ocultos; aviso discreto |
| Falha ao gravar | Mensagem em `aria-live`; estado em memória segue válido na página |
| `navigator.clipboard` ausente ou negado | Botão mostra "Não foi possível copiar" |
| `<dialog>` não suportado | Botão de pesquisa não é exibido |

Sem relatório remoto de erros.

---

## 18. Segurança

**Entrada de conteúdo.** Toda string de JSON passa por `escapeHtml` via tag `html`. Markdown: HTML bruto escapado, protocolos de link restritos, imagens só internas. URLs validadas por `isSafeUrl` com `new URL()`. Caminhos de arquivo por `safeJoin`.

**Cabeçalhos** (`public/_headers`):

```
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

**Links externos:** `target="_blank" rel="noopener noreferrer"`.

**Segredos:** não existem. Nenhuma credencial no repositório nem no frontend.

**Domínios contatados pelo site em uso:** nenhum além da própria origem.

**Dados pessoais:** nenhum coletado. O único dado pessoal publicado é o do autor, fornecido por ele.

**Rate limiting, CORS, CSRF:** não se aplicam (sem endpoints).

---

## 19. Observabilidade

- **Build:** saída padrão com resumo de contagens; erros em stderr. Logs ficam no GitHub Actions e no painel do Cloudflare Pages.
- **Navegador:** nenhuma telemetria. Nenhum `console.log` em produção; `console.warn` apenas para falha de armazenamento.
- **Alertas:** falha de CI notifica pelo GitHub. Nada além disso no MVP.

---

## 20. Estratégia de Testes

### 20.1 Categorias

| Categoria | Escopo | Ferramenta | Infra externa |
|---|---|---|---|
| Unit | validate, render, store | `node:test` + `node:assert` | Não |
| Integração | build completo sobre fixture em diretório temporário | `node:test` | Não |
| Sintaxe | `assets/js/*.js` | `node --check` | Não |
| Funcional em navegador | fluxos UF-01 a UF-04, larguras, teclado, console | Manual ou navegador automatizado da sessão | Navegador |
| Auditoria | Lighthouse nas páginas home, aula e termo | Chrome | Navegador |

Testes Python de exemplos: fora do MVP (não há exemplos executáveis versionados).

### 20.2 Fixtures

`tests/fixtures/valid/`: mini-site com 7 trilhas, 1 aula publicada com quiz, 1 aula `coming-soon`, 2 termos relacionados, 1 tutorial, 1 experiência de laboratório. Os testes de validação copiam a fixture para um diretório temporário (`node:fs.mkdtemp`) e alteram um campo por caso.

`tests/store.test.mjs` carrega `assets/js/common.js` com `node:vm` em um contexto com `window`, `document` mínimos e um `localStorage` falso configurável (normal, vazio, corrompido, que lança).

### 20.3 Testes críticos

| Teste | Módulo | Verifica |
|---|---|---|
| um por regra V-01..V-17 | validate | mensagem aponta arquivo e campo |
| escape de interpolação | render | INV-03 |
| markdown com HTML e `javascript:` | render | INV-03 |
| marcador ausente | render | lança `BuildError` |
| JSON-LD com `</script>` | render | `<` vira `<` |
| aula não publicada | build | INV-01 |
| links internos | build | INV-02 |
| sem origem externa | build | INV-04 |
| sem inline | build | INV-05 |
| paleta | build | INV-06 |
| determinismo | build | INV-07 |
| acesso a storage e rede | build | INV-08 |
| palavras proibidas | build | INV-13 |
| leitura tolerante | store | INV-10 |
| melhor resultado | store | INV-11 |
| normalize | store | "Alucinação" → "alucinacao" |

### 20.4 Cobertura

Sem ferramenta de cobertura instalada. Alvo expresso em regras: 100% das regras V e das INV têm teste. `node --test --experimental-test-coverage` pode ser usado para consulta, sem meta numérica.

---

## 21. Deploy e Infraestrutura

### 21.1 Ambientes

| Ambiente | Finalidade | Branch | Auto-deploy |
|---|---|---|---|
| local | Desenvolvimento | qualquer | `node scripts/serve.mjs` |
| preview | Revisão | pull requests | Sim, pelo Cloudflare Pages, após o projeto ser criado |
| produção | Público | `main` | Sim, após autorização inicial do responsável |

### 21.2 CI

`.github/workflows/ci.yml`, em `push` e `pull_request`:

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .node-version }
      - run: node scripts/build.mjs --check
      - run: node scripts/build.mjs
      - run: node --test
      - run: for f in assets/js/*.js; do node --check "$f" || exit 1; done
```

**Premissa:** versões `v4` das actions ainda são as correntes; conferir ao criar o arquivo.

Rollback: reverter o commit em `main` ou usar "Rollback to this deployment" no painel do Pages.

### 21.3 Infra como código

Não se aplica. A configuração do Pages (ADR-12) fica documentada em `docs/deploy-cloudflare-pages.md`.

---

## 22. Plano de Rollout

Sem feature flags. Lançamento único após o passo 16, condicionado a: relatório de validação sem pendência crítica, revisão do conteúdo provisório pelo autor, conferência das premissas (licenças de fonte, versão do Node no Pages, links de documentação) e autorização explícita. Critério de rollback: erro de console em produção, CSP bloqueando recurso próprio ou link interno quebrado.

---

## 23. Diagramas de Sequência

**SEQ-01: Build**

```
Dev/CI      build.mjs    validate.mjs   render.mjs   gen-search   gen-sitemap   disco
  │─ node ───→│              │              │             │             │          │
  │           │─ loadSite ──→│              │             │             │          │
  │           │              │─ lê fontes ─────────────────────────────────────────→│
  │           │←─ Site | erros│             │             │             │          │
  │           │ (erros → exit 1; --check → exit 0)        │             │          │
  │           │─ limpa out, copia public e assets ─────────────────────────────────→│
  │           │─ buildDataJs ────────────────────────────→│             │          │
  │           │─ hashes → assetUrl          │             │             │          │
  │           │─ render* ───────────────────→│            │             │          │
  │           │←─ html ─────────────────────│             │             │          │
  │           │─ escreve páginas ──────────────────────────────────────────────────→│
  │           │─ sitemap, robots, llms ─────────────────────────────────→│         │
  │           │─ checkInternalLinks ───────────────────────────────────────────────→│
  │←─ resumo ─│
```

**SEQ-02: Estudar uma aula**

```
Visitante    HTML da aula   lesson.js    quiz.js     DIA.store    localStorage
  │─ abre ─────→│              │            │            │             │
  │  (texto já legível)        │            │            │             │
  │             │─ defer ─────→│─ setLastLesson ────────→│─ setItem ──→│
  │─ responde ─────────────────────────────→│            │             │
  │←─ feedback (ícone + texto) ─────────────│            │             │
  │─ última questão ───────────────────────→│─ setQuiz ─→│─ setItem ──→│
  │←─ "3 de 4" + Refazer ───────────────────│            │             │
  │─ Marcar como concluída ───→│─ toggleCompleted ──────→│─ setItem ──→│
  │←─ "Concluída ✓" ───────────│            │            │             │
```

**SEQ-03: Pesquisa global**

```
Visitante     common/search.js      DIA.data.search     navegador
  │─ Ctrl+K ──────→│                     │                 │
  │                │─ dialog.showModal() ─────────────────→│ (foco preso, Escape nativo)
  │─ digita "rag" ─→│─ normalize + filtra →│               │
  │←─ grupos e itens│                     │                │
  │─ ↓ ↓ Enter ───→│─ location.assign(url) ───────────────→│
```

---

## Divergências em relação à especificação original do idealizador

Registradas para que não sejam "corrigidas" de volta por engano.

| Especificação original | Nesta SPEC | Origem |
|---|---|---|
| Markdown pode ser renderizado no navegador | Renderizado no build; bibliotecas não vão ao navegador | ADR-02, aprovado no MVP Scope |
| Fallback de conteúdo via GitHub | Não existe | ADR-02 |
| `sessionStorage` para estado temporário | Não usado | ADR-05 |
| Logo colorido | Símbolo monocromático na interface | Decisão de 29/11/2026 |
| Laboratório como oito simulações distintas | Um stepper dirigido por dados + estimador de tokens | ADR-09, aprovado no MVP Scope |
| `content/articles`, `content/glossary`, `content/materials` | Não criados no MVP; glossário vive em `data/glossary.json` | YAGNI; criar quando houver conteúdo |
| Arquivos extras de dados | `paths.json`, `lab.json`, `highlights.json` acrescentados | Separar conteúdo de layout |
| Classe `js` em `<html>` e seletor `html:not(.js)` | `assets/css/nojs.css` carregado dentro de `<noscript>`; controles que dependem de script levam `data-js` | Sem script inline não há como marcar `<html>` antes da primeira pintura; `<noscript>` evita o menu piscar aberto no celular (passo 4) |
| Botão de pesquisa no cabeçalho desde o passo 4 | Entra no passo 12, junto com `search.js` | Evitar controle sem função na interface |
| Ícone monocromático por tecnologia | Um ícone genérico por categoria | Evitar uso de marcas de terceiros (passo 5) |
| Filtros por botões | Tutoriais filtrados por caixas de seleção nativas | Três filtros combinados; menos espaço e acessibilidade nativa (passo 11) |
| Testes em navegador apenas manuais | `tests/browser-check.mjs`, que controla o Chrome headless sem dependências | Tornar repetíveis as conferências de largura, teclado e sem JavaScript (passo 16) |
