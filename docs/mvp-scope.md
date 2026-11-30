# MVP Scope: Dicionário da IA

> Documento 1 de 4 (MVP Scope → PRD → SPEC → CLAUDE.md).
> Fonte de requisitos: `prompt.md` do idealizador (23 seções), análise da stack do site de referência e respostas de 29/11/2026.
> Marcações: **Premissa** = suposição a confirmar. **estimativa** = dado sem fonte verificada.

---

## 1. Visão Geral do Produto

**Nome:** Dicionário da IA
**Tagline:** Inteligência Artificial para todos.

**Descrição.** Portal educacional aberto, em português brasileiro, que explica Inteligência Artificial do letramento digital à construção de aplicações. Nasce como landing page estática com glossário interativo, sete trilhas de aprendizagem, aulas, tutoriais, quizzes e laboratório de simulações, com arquitetura preparada para crescer até um portal completo.

**Problema.** O conhecimento de qualidade sobre IA está majoritariamente em inglês, espalhado em tutoriais de frameworks e voltado a quem já programa. Quem está começando não encontra um caminho único, em português, que vá do "o que é um token" até "como construir um agente", passando por segurança e ética.

**Proposta de valor.** Um único lugar, gratuito e sem cadastro, onde qualquer pessoa descobre de onde começar, consulta um termo em linguagem simples e técnica, e segue uma trilha com progresso salvo no próprio navegador.

**Diferenciais.**

- Português brasileiro nativo, com linguagem inclusiva e dois níveis de definição (simples e técnica) para cada termo.
- Cobre o arco completo: letramento, ferramentas, prompts, Vibe Coding, agentes, segurança, ética.
- Sem cadastro, sem cookies, sem analytics, sem paywall.
- Código e conteúdo abertos (MIT + CC BY 4.0), com autoria identificada de um professor federal.
- Custo operacional zero: site estático no plano gratuito do Cloudflare Pages.

---

## 2. Pesquisa de Mercado e Público-Alvo

### 2.1 Tamanho de mercado

Não há fonte verificada nesta sessão para dimensionar o mercado. Os números abaixo são ordens de grandeza para orientar prioridade, não metas.

| Recorte | Definição | Ordem de grandeza |
|---|---|---|
| TAM | Falantes de português com acesso à internet | centenas de milhões (**estimativa**) |
| SAM | Brasileiros que já usam ou querem aprender a usar IA generativa: estudantes, professores, profissionais de escritório, desenvolvedores | dezenas de milhões (**estimativa**) |
| SOM | Alcance orgânico realista no primeiro ano via redes do projeto, IFTO/UAB e busca | alguns milhares de visitantes mensais (**estimativa**) |

> 💡 **Sugestão:** como a especificação proíbe analytics, o SOM não poderá ser medido pelo site. O painel do Cloudflare Pages (Web Analytics do lado do servidor, sem cookies) dá contagem de requisições sem violar a regra. Decidir no PRD se isso é aceitável.

### 2.2 Tendências relevantes

1. Adoção em massa de assistentes de IA por público não técnico, criando demanda por letramento (**estimativa**, sem fonte verificada).
2. Vibe Coding: pessoas sem formação em programação construindo aplicações com assistentes de código.
3. Agentes e MCP tornando-se o vocabulário padrão do desenvolvimento com IA.
4. Preocupação institucional com uso ético em educação (integridade acadêmica, LGPD).
5. Buscadores e assistentes consumindo conteúdo via `llms.txt` e dados estruturados, de caráter ainda experimental.

### 2.3 Mapa competitivo

| Concorrente | Pontos fortes | Lacunas | Posicionamento |
|---|---|---|---|
| Agentic AI from Scratch (referência) | Currículo profundo, design editorial forte, código aberto | Só inglês, só agentes, exige programar | Curso técnico para devs |
| Documentação oficial dos fornecedores de IA | Atualizada, autoritativa | Inglês, focada no próprio produto, sem trilha para leigos | Referência de produto |
| Cursos em plataformas de vídeo e MOOCs | Volume, vídeo, certificados | Fragmentado, muitas vezes pago, pouca consulta rápida | Curso longo |
| Glossários de IA em blogs brasileiros | Português, SEO | Rasos, sem trilha, sem interatividade, cheios de anúncios | Conteúdo de captação |

### 2.4 Personas

**Persona primária: Marina, 38, professora de ensino médio.** Usa um assistente de IA para preparar aulas, mas não sabe explicar por que ele erra. Teme que os alunos usem sem critério. *Dores:* jargão em inglês, medo de usar errado, falta de tempo. *Jobs to be done:* entender os termos que ouve, aprender a usar com segurança, ter material confiável para indicar aos alunos.

**Persona secundária: Rafael, 22, estudante de tecnologia.** Programa o básico e quer construir aplicações com IA. *Dores:* tutoriais desconexos, não sabe a diferença entre RAG, agente e MCP. *Jobs to be done:* seguir um caminho ordenado, ver exemplos de código curtos, consultar um termo rapidamente durante o estudo.

### 2.5 Oportunidade de posicionamento

Gap: não existe, em português, um recurso aberto que una glossário de consulta rápida e trilha estruturada cobrindo do leigo ao desenvolvedor, com segurança e ética como pilares e não como apêndice. O Dicionário da IA ocupa esse espaço com a credibilidade de autoria docente e com a porta de entrada "Comece de onde você está".

---

## 3. Stack Tecnológica Recomendada

A stack é obrigatória pela especificação (seção 5). A tabela registra a escolha, a alternativa descartada e o motivo.

| Camada | Escolha | Alternativa | Trade-off |
|---|---|---|---|
| Frontend | HTML5 semântico + um `style.css` autoral + Vanilla JS em IIFEs | Astro ou Next.js | Sem framework não há ecossistema de componentes, mas também não há build pesado, `node_modules` nem atualização de dependências |
| Gerador | `scripts/build.mjs`, só módulos nativos (`node:fs`, `node:path`, `node:url`, `node:crypto`) | Eleventy | Templates e validação são escritos à mão; em troca, zero dependências e build reproduzível em qualquer Node LTS |
| Conteúdo | Markdown (aulas, tutoriais) + JSON (dados estruturados) | CMS headless | Edição exige Git; em troca, versionamento e revisão por pull request sem custo |
| Markdown e realce | Marked.js e Highlight.js, versões fixadas em `assets/vendor/`, sem npm | CDN (como a referência) | Atualização manual; em troca, sem terceiros na CSP e funcionamento offline do build |
| Backend | Nenhum no MVP | Cloudflare Workers | Sem formulários nem newsletter na fase 1 |
| Banco de dados | Nenhum; `localStorage` para progresso | Cloudflare D1 | Progresso não sincroniza entre dispositivos (informado ao usuário) |
| Auth | Nenhuma | Supabase Auth | Sem área do estudante na fase 1 |
| Infra e deploy | Cloudflare Pages, saída `site/`, comando `node scripts/build.mjs` | Vercel (como a referência) | Decisão do idealizador; `_headers` e `_redirects` nativos |
| CI | GitHub Actions: `--check`, build, `node --test`, `node --check` | Só o build do Pages | Um workflow a manter; em troca, erro pego antes do deploy |
| Fontes | Space Grotesk, Source Serif 4, JetBrains Mono e Geist Pixel Square, hospedadas localmente em `.woff2` | Google Fonts | Mais bytes no repositório; em troca, sem requisição a terceiros |
| IA/LLM | Não se aplica | APIs comerciais | Laboratório é simulação didática, identificada como tal |

**Premissa:** as quatro famílias tipográficas são distribuídas sob SIL OFL e permitem hospedagem local. Conferir a licença de cada uma e copiar o arquivo de licença para `assets/fonts/` antes de publicar.

**Premissa:** Node.js 22 LTS em `.node-version`. Conferir na documentação vigente do Cloudflare Pages qual versão a imagem de build oferece antes da publicação.

> 💡 **Sugestão (decisão a confirmar no PRD):** renderizar o Markdown **no build**, e não no navegador. O `build.mjs` pode importar o Marked e o Highlight direto de `assets/vendor/` (arquivos locais, sem npm). Resultado: a aula inteira já vem no HTML, funciona sem JavaScript, melhora SEO e acessibilidade, dispensa enviar duas bibliotecas ao visitante e elimina a superfície de XSS em tempo de execução. A especificação permite renderização no cliente e pede que a arquitetura fique "preparada para pré-renderização"; fazer direto no build entrega esse futuro com menos código. A alternativa (cliente, igual à referência) continua viável.

---

## 4. APIs e Integrações Externas

| Serviço | Finalidade | Justificativa |
|---|---|---|
| GitHub | Repositório, revisão, Actions | Canal oficial do projeto; CI gratuito para repositório público |
| Cloudflare Pages | Build e hospedagem estática | Plano gratuito, cabeçalhos de segurança via `_headers` |
| Links externos (YouTube, Instagram, Threads, LinkedIn, documentações oficiais) | Navegação de saída | Apenas `<a>` com `rel="noopener noreferrer"`; nenhum player ou script incorporado |

Sem pagamentos, e-mail transacional, storage, analytics ou rastreamento de erros no MVP.

| Categoria | Situação no MVP | Fase prevista |
|---|---|---|
| Pagamentos | Não se aplica | Sem previsão |
| E-mail | Apenas link `mailto:` | Fase 2 (Resend) |
| Storage de arquivos | Repositório Git | Fase 2 (Cloudflare R2) |
| Analytics | Proibido pela especificação | Ver sugestão em 2.1 |
| Observabilidade | CI + logs de build do Pages | Fase 2, se houver Workers |

---

## 5. Arquitetura do Sistema

```
                 FONTES (versionadas no Git)
 ┌────────────┬───────────────┬──────────────┬───────────────┐
 │ config/    │ data/*.json   │ content/     │ templates/    │
 │ site.json  │ curriculum,   │ phases/**/   │ layout, home, │
 │            │ glossary, ... │ docs/pt-br.md│ lesson, ...   │
 │            │               │ quiz.json    │               │
 └─────┬──────┴───────┬───────┴──────┬───────┴───────┬───────┘
       └──────────────┴──────┬───────┴───────────────┘
                             ▼
                 ┌───────────────────────┐
                 │  scripts/build.mjs    │   --check: valida e sai
                 │  1 validar            │
                 │  2 renderizar páginas │
                 │  3 índice de busca    │
                 │  4 SEO, sitemap, llms │
                 │  5 copiar e versionar │
                 │    assets por hash    │
                 └───────────┬───────────┘
                             ▼
                 ┌───────────────────────┐
                 │  site/ (descartável)  │
                 │  index.html, 404.html │
                 │  lessons/**/index.html│
                 │  tutoriais/, termos/  │
                 │  assets/ + data.js    │
                 │  sitemap, robots,     │
                 │  llms.txt, _headers   │
                 └───────────┬───────────┘
        git push → GitHub Actions (CI) → Cloudflare Pages
                             ▼
                 ┌───────────────────────┐
                 │ Navegador             │
                 │ HTML estático         │
                 │ + JS progressivo:     │
                 │ busca, filtros, quiz, │
                 │ laboratório           │
                 │ localStorage:progresso│
                 └───────────────────────┘
```

**Padrões adotados.**

- *Static First:* todo o conteúdo existe em HTML antes de qualquer script rodar.
- *Progressive Enhancement:* busca, filtros, quiz e progresso são camadas sobre HTML já legível; `<details>` nativo para os expansíveis.
- *Separation of Concerns:* conteúdo (`content/`, `data/`), apresentação (`templates/`, `style.css`), comportamento (`assets/js/`), geração (`scripts/`).
- *Fail fast no build:* dado inválido ou arquivo ausente interrompe o build com mensagem que aponta o arquivo.
- *Carregamento seletivo:* cada página inclui apenas os scripts que usa.

**Gargalos e riscos técnicos do MVP.**

- Motor de templates feito à mão: manter mínimo (substituição de marcadores com escape por padrão) para não virar um framework próprio.
- CSP estrita sem JavaScript inline exige que `data.js` e JSON-LD sejam tratados com cuidado (JSON-LD é `application/ld+json`, não executável, mas precisa de escape de `</script>`).
- Realce de sintaxe com três cores: depende de peso, itálico e sublinhado; precisa de tema próprio para o Highlight.js.
- Volume de conteúdo provisório: 21 termos, 7 aulas, 15 tutoriais, 19 tecnologias, 8 simulações. É o maior custo do MVP, não o código.

---

## 6. Modelagem de Dados (Prévia)

Não há banco. As entidades são arquivos JSON e Markdown validados no build.

**Trilha** (`data/curriculum.json`)

| Campo | Tipo | Descrição |
|---|---|---|
| id | string `"01"`..`"07"` | Identificação numérica, única |
| slug | string | Usado na URL e no diretório `content/phases/` |
| title, description | string | Texto exibido |
| level | `iniciante` \| `intermediario` \| `avancado` | Nível de dificuldade |
| objectives, prerequisites | string[] | Listas exibidas no card |
| status | `published` \| `in-development` \| `coming-soon` | Disponibilidade |
| modules | Módulo[] | Agrupamento expansível de aulas |

**Aula** (item de módulo + diretório `content/phases/<trilha>/<aula>/`)

| Campo | Tipo | Descrição |
|---|---|---|
| id, slug, title | string | Identificação e URL `/lessons/<trilha>/<aula>/` |
| description | string | Meta description e resumo, obrigatória |
| durationMinutes | inteiro > 0 | Duração estimada |
| objectives, prerequisites | string[] | Exibidos no topo da aula |
| status | igual à trilha | Aula não publicada não gera página nem entra em índices |
| content | caminho relativo | `docs/pt-br.md`, obrigatório se `published` |
| quiz | caminho relativo | `quiz.json`, opcional |

**Quiz** (`quiz.json`): `questions[]` com `type` (`multiple-choice` \| `true-false`), `prompt`, `options[]`, `answer` (índice), `explanation`.

**Termo do glossário** (`data/glossary.json`): `slug`, `term`, `category`, `simple`, `technical`, `example`, `related[]` (slugs), `references[]` (`{label, url}`).

**Tecnologia** (`data/technologies.json`): `slug`, `name`, `category`, `icon`, `summary`, `uses[]`, `docsUrl`.

**Tutorial** (`data/tutorials.json` + Markdown): `slug`, `title`, `technology`, `category`, `level`, `status`, `content`.

**Material ou vídeo** (`data/videos.json`): `slug`, `title`, `format`, `status`, `url` (obrigatória apenas se `published`).

**FAQ** (`data/faq.json`): `question`, `answer`.

**Configuração** (`config/site.json`): nome, tagline, `baseUrl`, links oficiais, dados do autor, itens de navegação.

**Relacionamentos.** Trilha 1:N Módulo 1:N Aula 0..1 Quiz. Termo N:N Termo (via `related`). Tutorial N:1 Tecnologia. Os quatro caminhos de entrada apontam para trilhas.

**Progresso local** (`localStorage`, chave única versionada)

| Campo | Tipo | Descrição |
|---|---|---|
| version | inteiro | Versão do esquema; valor desconhecido descarta e recria |
| completed | string[] | IDs `trilha/aula` concluídas |
| quizzes | objeto | `{ "trilha/aula": { score, total } }` |
| favorites | string[] | IDs de conteúdos favoritos |
| lastLesson | string \| null | Última aula acessada |

**Segurança.** Nenhum dado pessoal é coletado ou enviado. O progresso nunca sai do navegador. Todo valor vindo de JSON é escapado ao entrar em template; URLs são validadas por protocolo (`https:`, `mailto:`, caminhos relativos).

---

## 7. Regras de Negócio Centrais

**Regras críticas.**

1. Conteúdo com `status` diferente de `published` não gera página, não entra no sitemap, no índice de busca nem no `llms.txt`. Aparece apenas como card rotulado "Em desenvolvimento" ou "Em breve", sem link.
2. O build falha se uma aula `published` não tiver Markdown, se um `related` apontar para termo inexistente, se houver slug duplicado ou link interno quebrado.
3. A interface usa somente `#FFFFFF`, `#000000` e `#00195E`. Fotografias e imagens editoriais são a única exceção.
4. Nenhum estado é comunicado só por cor: resposta certa ou errada no quiz leva ícone e texto.
5. Nada simulado é apresentado como real: o laboratório é rotulado "Simulação didática"; contagem de tokens é rotulada "aproximada".
6. Nenhum número inventado: sem seguidores, estrelas, depoimentos, certificações ou métricas.
7. Links jurídicos (Privacidade, Termos) aparecem como "Pendente de publicação", sem link.
8. Quiz é formativo: nunca usar as palavras "certificado" ou "avaliação oficial".

**Onboarding.** Não há cadastro. O visitante chega ao hero, lê a proposta e escolhe um dos quatro caminhos de "Comece de onde você está", que leva à trilha correspondente.

**Fluxo principal.** Trilha → aula → leitura → quiz → "Marcar como concluída" → próxima aula. Em paralelo: `Ctrl+K` ou a seção Dicionário para consultar um termo. Ao voltar, o botão "Continuar aprendendo" leva à última aula.

**Fluxo de saída (equivalente a churn).** "Limpar progresso" apaga a chave do `localStorage` após confirmação. Não há conta a cancelar.

**Edge cases tratados no MVP.**

- `localStorage` indisponível (modo privado, bloqueio): o site funciona sem progresso e exibe aviso discreto.
- Dado local corrompido ou de versão antiga: descartado sem erro.
- Busca sem resultados: estado vazio informativo.
- JavaScript desativado: todo o conteúdo permanece legível; busca, filtros e quiz interativo ficam indisponíveis.
- `prefers-reduced-motion`: animações desligadas.
- URL do YouTube com acento (`@DicionáriodaIA`): codificada em percent-encoding no `href`.

---

## 8. Monetização e Modelo de Negócio

**Modelo:** nenhum. Projeto educacional gratuito e aberto, mantido pelo idealizador. Custo de infraestrutura previsto: R$ 0 (planos gratuitos do GitHub e do Cloudflare Pages). **Premissa:** não há meta de receita no MVP nem nas fases 2 e 3.

Não há tiers nem conversão para pago. O "retorno" esperado é alcance, uso em sala de aula e contribuições no GitHub.

> 💡 **Sugestão:** se um domínio próprio for registrado depois, esse passa a ser o único custo recorrente. Registrar a decisão em `config/site.json` (`baseUrl`) basta para trocar todas as URLs canônicas.

---

## 9. Roadmap de Features

| # | Feature | Prioridade | Complexidade | Dependências |
|---|---|---|---|---|
| 1 | Design system (tokens, tipografia local, componentes base) | Essencial MVP | Média | Nenhuma |
| 2 | Gerador `build.mjs` com validação e `--check` | Essencial MVP | Alta | Nenhuma |
| 3 | Layout, header fixo, menu móvel, footer | Essencial MVP | Média | 1, 2 |
| 4 | Hero + "Comece de onde você está" | Essencial MVP | Baixa | 3 |
| 5 | Tecnologias e ecossistema (19 itens) | Essencial MVP | Baixa | 3 |
| 6 | Dicionário interativo (21 termos, busca, filtros, permalink) | Essencial MVP | Média | 2, 3 |
| 7 | Trilhas (7) com módulos expansíveis e progresso | Essencial MVP | Média | 2, 3, 10 |
| 8 | Páginas de aula (7 aulas, uma por trilha) | Essencial MVP | Média | 2 |
| 9 | Quiz | Essencial MVP | Média | 8 |
| 10 | Progresso local versionado | Essencial MVP | Média | Nenhuma |
| 11 | Tutoriais (15) com filtros e blocos de código com copiar | Essencial MVP | Média | 2 |
| 12 | Pesquisa global (Command Palette) | Essencial MVP | Média | 2 |
| 13 | Laboratório interativo (8 simulações) | Essencial MVP | Alta | 3 |
| 14 | Vídeos e materiais (estrutura, itens "Em breve") | Essencial MVP | Baixa | 3 |
| 15 | Boas práticas, Segurança, Ética, Autor, Comunidade, FAQ | Essencial MVP | Baixa | 3 |
| 16 | SEO: metadados, JSON-LD, sitemap, robots, llms.txt, OG, 404 | Essencial MVP | Média | 2 |
| 17 | Segurança: `_headers` com CSP, escape, validação de URL | Essencial MVP | Média | 2 |
| 18 | Testes (`node --test`) e CI no GitHub Actions | Essencial MVP | Média | 2 |
| 19 | Documentação: README, arquitetura, deploy, relatório de validação | Essencial MVP | Baixa | Todas |
| 20 | Conteúdo definitivo das trilhas | Pós-MVP v1 | Alta | 8 |
| 21 | Formulário de contato e newsletter (Workers + Resend) | Pós-MVP v1 | Média | Fase 2 |
| 22 | Materiais para download (R2) | Pós-MVP v1 | Baixa | Fase 2 |
| 23 | Autenticação, área do estudante, sincronização de progresso | Futuro | Alta | Fase 3 |
| 24 | Assistente de IA e laboratórios com modelos reais | Futuro | Alta | Fase 3 |

**Volume de conteúdo provisório acordado:** uma aula completa (Markdown + quiz) por trilha, sete no total; demais aulas listadas como "Em breve".

> 💡 **Sugestão:** o item 13 é o mais caro do MVP. Para reduzir risco, as oito simulações podem compartilhar um único componente de "diagrama em passos" (SVG + botões Anterior/Próximo), ficando só a de tokens com lógica própria. Detalhar no PRD.

---

## 10. Fora do Escopo do MVP

| Item | Motivo da exclusão |
|---|---|
| Modo escuro | A identidade exige fundo branco (especificação 4.4) |
| Backend, banco remoto, autenticação | Fases 2 e 3; não obrigatórios para o portal estático |
| Formulários e newsletter | Proibido simular envio sem integração real |
| Analytics, cookies, service worker | Proibidos pela especificação (5.2, 15) |
| Players de vídeo incorporados | Apenas links oficiais ou carregamento por ação explícita |
| Chamadas a APIs de IA | Laboratório é simulação local |
| Internacionalização | Interface só em pt-BR; a pasta `docs/pt-br.md` já deixa o caminho aberto |
| Política de Privacidade e Termos de Uso | Textos jurídicos ainda não elaborados; exibidos como pendentes |
| Testes Python de exemplos | Só quando existirem exemplos executáveis nas aulas |
| Publicação externa (push, deploy) | Depende de autorização explícita do responsável |
| Fallback de conteúdo via GitHub raw | Desnecessário com renderização no build |

---

## 11. Evolução da Arquitetura

| Cenário | O que muda | O que permanece |
|---|---|---|
| Até 10 mil visitantes mensais | Nada. O Pages serve arquivos estáticos pela CDN | Tudo |
| Centenas de páginas de conteúdo | Índice de busca deixa de ir inteiro em `data.js` e passa a ser JSON carregado ao abrir a paleta; build incremental se passar de alguns segundos | Templates, CSS, fluxo de conteúdo |
| 1 milhão de visitantes mensais | Conferir limites vigentes do plano gratuito; mover mídia pesada para R2 | Arquitetura estática |
| Fase 2 (formulários, e-mail) | Cloudflare Workers + Resend atrás de `/api/*`; CSP ganha `connect-src 'self'` | Site estático intacto |
| Fase 3 (contas, sincronização) | D1 **ou** Supabase, nunca ambos para a mesma finalidade; o esquema versionado do `localStorage` vira o formato de importação | Conteúdo em Markdown e JSON |
| Multi-região | Já atendido pela CDN do Cloudflare | Tudo |

---

## 12. Riscos e Pontos de Atenção

| Risco | Categoria | Impacto | Mitigação |
|---|---|---|---|
| Conteúdo provisório tecnicamente impreciso ser lido como definitivo | Mercado | Alto | Selo "Conteúdo provisório" nas aulas e revisão do idealizador antes de publicar |
| Motor de templates próprio crescer demais | Técnico | Médio | Limitar a substituição de marcadores e parciais; sem lógica nos templates |
| CSP estrita quebrar alguma funcionalidade | Técnico | Médio | Sem inline desde o primeiro commit; teste em navegador antes do deploy |
| Realce de código pouco legível com três cores | Técnico | Baixo | Tema próprio com peso, itálico e sublinhado; validar com amostras de Python, TS e SQL |
| Licença de alguma fonte impedir hospedagem local | Dependência | Baixo | Conferir OFL antes; fallback de sistema já definido nos tokens |
| Uso da fotografia e de dados do autor | Regulatório (LGPD) | Baixo | Dados fornecidos pelo próprio titular para esse fim; foto usada sem alteração |
| Subdomínio `pages.dev` indisponível ou trocado por domínio próprio | Dependência | Baixo | `baseUrl` único em `config/site.json` |
| Mudança de limites do plano gratuito do Cloudflare | Dependência | Baixo | Saída é uma pasta estática, portável para qualquer hospedagem |
| Marcas de terceiros nos ícones de tecnologias | Regulatório | Baixo | Ícones monocromáticos genéricos ou de conjuntos com licença aberta, com atribuição |
| Links externos de documentação mudarem | Técnico | Baixo | Verificação manual antes da publicação; registrar data no relatório de validação |

**Sugestões proativas sobre itens não definidos.**

> 💡 **Sugestão (retenção):** sem conta nem e-mail, o único mecanismo de retorno é "Continuar aprendendo" e o progresso por trilha. Vale destacar os canais sociais logo após a conclusão de uma aula.

> 💡 **Sugestão (observabilidade):** sem analytics, erros de JavaScript em produção ficam invisíveis. Mitigação barata: teste funcional em navegador como etapa obrigatória do relatório de validação.

> 💡 **Sugestão (logo):** decidido usar versão monocromática `#00195E` em SVG (balão de fala, rede de nós, letras IA) para header, favicon e Open Graph. O PNG colorido original fica preservado em `assets/images/brand/` para uso em redes sociais.

> 💡 **Sugestão (og.png):** o build não gera imagens. A imagem 1200 × 630 precisa ser produzida uma vez (a partir de um SVG, exportada manualmente) e versionada em `public/`.

---

## Resumo Executivo

O Dicionário da IA é um portal educacional gratuito e aberto, em português brasileiro, que leva qualquer pessoa do letramento digital à construção de aplicações com IA. Reúne glossário interativo de 21 termos, sete trilhas, aulas com quiz, tutoriais, laboratório de simulações e seções de boas práticas, segurança e ética, sob a autoria do professor Vinícius Istofel.

A oportunidade está na ausência de um recurso em português que una consulta rápida e trilha estruturada para leigos e desenvolvedores ao mesmo tempo. O posicionamento é "Inteligência Artificial para todos", sem cadastro, sem rastreamento e sem custo.

A stack é deliberadamente mínima: HTML, um CSS autoral e JavaScript puro, gerados por um script Node sem dependências a partir de Markdown e JSON, com Marked e Highlight fixados localmente. Hospedagem no Cloudflare Pages e CI no GitHub Actions. Identidade "Blueprint on Paper" em três cores: branco, preto e `#00195E`.

A arquitetura é estática em primeiro lugar, com JavaScript como camada progressiva e progresso salvo em `localStorage` versionado. A principal recomendação deste documento é renderizar o Markdown no build, o que simplifica segurança, SEO e acessibilidade. O maior custo do MVP é o volume de conteúdo provisório e as oito simulações do laboratório, não a infraestrutura.

Próximo passo: PRD, detalhando requisitos funcionais por seção, critérios de aceitação e as duas decisões em aberto (renderização no build e componente compartilhado do laboratório).

---

## Decisões registradas em 29/11/2026

| Tema | Decisão |
|---|---|
| Logo | Versão monocromática `#00195E` em SVG; original colorido preservado fora da interface |
| Domínio | `https://dicionario-da-ia.pages.dev` como `baseUrl` provisório, a confirmar na criação do projeto |
| Conteúdo provisório | Uma aula completa por trilha (sete), demais como "Em breve" |
| Licença | MIT para o código, CC BY 4.0 para o conteúdo |
