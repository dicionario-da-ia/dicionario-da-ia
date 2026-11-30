# Relatório de validação

**Data:** 29/11/2026 · **Ambiente local:** Windows 11, Node 24.14.1, Chrome instalado localmente (modo headless). **Integração contínua:** GitHub Actions, Ubuntu, Node 22.23.5.

Este relatório registra o que foi **efetivamente executado**, com o resultado observado, e o que **não foi executado**. Nenhum número aqui é estimado.

## Resultado geral

O projeto **não está integralmente concluído**. Dos 19 critérios de aceite globais do PRD, 17 estão atendidos e 2 atendidos com ressalva. A auditoria Lighthouse foi executada e as quatro categorias atingem a meta de 95 nas quatro páginas auditadas, em servidor local. O site foi publicado em 29/11/2026 em `https://dicionario-da-ia.dicionariodaia.workers.dev` e a auditoria foi repetida em produção; a página inicial oscilou entre 90 e 99 em desempenho. O que impede a conclusão é o que depende do autor: o conteúdo continua provisório.

## Testes executados

### Comandos

| Comando | Resultado |
|---|---|
| `node scripts/build.mjs --check` | Saída 0 |
| `node scripts/build.mjs` | Saída 0, 45 páginas geradas |
| `node --test` | 97 testes, 97 aprovados, 0 falhas |
| `node --check` em `assets/js/*.js` | Sem erros (8 arquivos) |
| `node --check` em `scripts/*.mjs` e `tests/*.mjs` | Sem erros |
| `node tests/browser-check.mjs` | Saída 0, nenhum problema |

### Integração contínua

O fluxo `.github/workflows/ci.yml` foi executado no GitHub Actions, no repositório oficial, e terminou com sucesso em todas as etapas: validação, build (45 páginas), testes e verificação de sintaxe. Ele rodou em Ubuntu com o Node 22.23.5, a versão pedida por `.node-version`.

Isso confirma que o projeto funciona no Node 22 e em Linux, e que as versões `v4` de `actions/checkout` e `actions/setup-node` estão em uso. **Não confirma** a versão do Node oferecida pelo build do Cloudflare Pages, que é outro ambiente.

A verificação em navegador e a auditoria Lighthouse não fazem parte do fluxo; foram executadas só localmente.

### O que os 97 testes automatizados cobrem

| Área | Cobertura |
|---|---|
| Validação de conteúdo | Um ou mais casos por regra: JSON inválido, campo ausente, valores fora da lista, identificador duplicado, trilhas fora de ordem, aula publicada sem texto, trilha publicada sem aula, quiz com resposta inválida, termo relacionado inexistente, URL com esquema não permitido, tecnologia inexistente, material publicado sem endereço, caminho fora da pasta, parte de diagrama inexistente, imagem de compartilhamento com tamanho errado |
| Escape e Markdown | Interpolação escapada, HTML bruto escapado, link `javascript:` neutralizado, imagem externa recusada, títulos com identificador único, realce nas oito linguagens |
| Build completo | Páginas de aula, termo e tutorial; conteúdo não publicado sem página e fora de índices; links internos; ausência de script e estilo inline; paleta de três cores em CSS e SVG; hash nos assets; determinismo; nenhuma origem externa |
| Armazenamento local | Dado ausente, corrompido, de outra versão ou com tipos errados; armazenamento indisponível; falha de gravação; melhor resultado do quiz |
| Regras de conteúdo | Nenhuma menção a certificação fora da frase que a nega; só `common.js` acessa o `localStorage`; nenhum script fala com a rede |

### Verificação em navegador (`tests/browser-check.mjs`)

Executada no Chrome em modo headless, contra o site gerado, servido pelo servidor local com os cabeçalhos de segurança de produção.

| Verificação | Resultado |
|---|---|
| Rolagem horizontal em 320, 375, 390, 640, 768, 1024, 1280, 1536 e 1920 px | Nenhuma, em 5 páginas (início, aula, termo, tutorial e página inexistente): 45 combinações |
| Erros e avisos de console, exceções | Nenhum nas 45 combinações |
| Requisições a outra origem | Nenhuma |
| Respostas com erro para recursos do site | Nenhuma (a página inexistente responde 404 de propósito) |
| Navegação por Tab na página inicial, em 1280 px | 154 paradas; a primeira é "Pular para o conteúdo"; todas com contorno de foco visível; nenhuma em elemento invisível |
| Pesquisa global | Ctrl+K abre com o foco no campo; Escape fecha |
| Progresso | Aula marcada como concluída continua marcada ao recarregar; a trilha 01 mostra "1 de 1 aula concluída" |
| Sem JavaScript, aula em 320 px | Texto legível (2.281 caracteres), menu aberto, botão de menu oculto, gabarito visível nas 3 questões, controles que dependem de script ocultos |
| Sem JavaScript, início em 320 px | 21 termos e 15 tutoriais listados, 41 passos do laboratório visíveis, sem rolagem horizontal |

### Auditoria Lighthouse

Lighthouse 13.6.0, executado pelo `npx` (não é dependência do projeto), em modo padrão (emulação de celular com rede e processador limitados), contra o servidor local `scripts/serve.mjs`, que aplica os cabeçalhos de `public/_headers`. Uma execução por página.

**Resultado final**, com `connect-src 'self'`:

| Página | Desempenho | Acessibilidade | Boas práticas | SEO |
|---|---|---|---|---|
| Início | 95 | 100 | 100 | 100 |
| Aula (trilha 01) | 100 | 100 | 100 | 100 |
| Termo (RAG) | 100 | 100 | 100 | 100 |
| Tutorial (servidor MCP) | 100 | 100 | 100 | 100 |

Métricas da página inicial: primeira pintura com conteúdo em 1,5 s, maior pintura com conteúdo em 1,5 s, tempo total de bloqueio de 230 ms, deslocamento acumulado de layout de 0,014.

**Histórico da decisão sobre `connect-src`.** Na primeira medição, com `connect-src 'none'`, o SEO ficou em 92 nas três páginas auditadas. A única auditoria reprovada era "robots.txt is not valid", com a explicação `Fetch of robots.txt failed: ... CSP violation`: a política proibia qualquer requisição feita pela página, e é pela página que o Lighthouse baixa o `robots.txt`. Uma contraprova em cópia temporária, mudando só essa diretiva, levou o SEO a 100. O responsável autorizou a troca para `'self'` em 29/11/2026.

`'self'` permite apenas requisições à própria origem. O site não tem nenhum endereço que receba dados, e um teste automatizado (INV-08) impede que os scripts façam requisições.

**Ressalvas da medição.**

- Servidor local, sem compressão e sem a rede de distribuição do Cloudflare. A medição em produção está na seção seguinte.

### Auditoria Lighthouse em produção

Mesma versão e mesmo modo, em 29/11/2026, contra `https://dicionario-da-ia.dicionariodaia.workers.dev`, a partir de um único computador e uma única rede.

| Página | Desempenho | Acessibilidade | Boas práticas | SEO |
|---|---|---|---|---|
| Início | 90, 98 e 99 (três execuções) | 100 | 100 | 100 |
| Aula (trilha 01) | 98 | 100 | 100 | 100 |
| Termo (RAG) | 100 | 100 | 100 | 100 |
| Tutorial (servidor MCP) | 100 | 100 | 100 | 100 |

As demais páginas tiveram uma execução cada. Nenhuma das quatro registrou erro no console, o que indica que a política de segurança não bloqueia nada do próprio site.

Na página inicial, a variação vem do tempo total de bloqueio: 410 ms, 160 ms e 50 ms nas três execuções, com a maior pintura com conteúdo entre 1,1 s e 1,2 s. O trabalho do processador é quase todo de estilo e layout (cerca de 0,8 a 0,9 s com o processador limitado pela emulação); a execução de scripts ficou perto de 35 ms. A execução de 90 fica abaixo da meta de 95.

Também conferido em produção: cabeçalhos de `public/_headers` aplicados; endereço inexistente devolve 404 com a página própria; endereços canônicos, mapa do site e imagem de compartilhamento usam o endereço publicado; build do Cloudflare com Node 22.23.5. O arquivo `_redirects` não tem regras, então não havia redirecionamento a testar.
- Uma execução por página em cada rodada. A nota de desempenho da página inicial variou entre 95 e 99 nas três rodadas feitas; 95 é exatamente o limite da meta, sem folga.
- Sugestões não pontuadas como reprovação crítica: CSS e JavaScript não minificados (cerca de 7 KB e 3 KB de economia estimada) e regras de CSS não usadas em cada página, consequência de haver uma única folha de estilo. O projeto não usa minificador por decisão de arquitetura.
- A categoria nova "Agentic Browsing", fora das quatro metas, marcou 100 na rodada final.

### Conferências manuais durante o desenvolvimento

Feitas no painel de navegador, passo a passo, com captura de tela:

- Menu móvel: abre, fecha com Escape e devolve o foco ao botão.
- Dicionário: busca sem acentos, filtro por categoria, estado vazio e "Limpar busca".
- Quiz: confirmar sem escolher, resposta certa e errada, pontuação, "Refazer", melhor resultado mantido.
- Progresso: concluir, favoritar aula e termo, "Continuar aprendendo", "Limpar progresso" com confirmação.
- Tutoriais: filtros combinados, estado vazio e "Limpar filtros".
- Pesquisa: setas, Enter, Escape, busca sem acentos, sem resultado.
- Laboratório: os seis passos de cada um dos sete diagramas, com o destaque correto; estimador de tokens.
- Realce de código em Python, TypeScript e SQL; rolagem interna de linha longa.
- Imagem de compartilhamento: aparência e dimensões.

### Exemplos de código

| Situação | Exemplos |
|---|---|
| Executados no Python 3.14; a saída confere com o texto | Primeiro script em Python, agente em Python puro, SQLite com Python, Vibe Coding, exemplo da aula da trilha 04 |
| Nomes conferidos no repositório oficial, sem execução | Servidor MCP, Claude Agent SDK, OpenAI Agents SDK, LangGraph (só as classes principais), Ollama |
| Sem conferência externa | TypeScript, React, Next.js, PostgreSQL, Docker, APIs |

### Links externos

Os 18 endereços de documentação oficial das tecnologias responderam com sucesso em 29/11/2026. Três foram atualizados para o endereço de destino do redirecionamento (Claude Agent SDK, Pydantic AI, LlamaIndex). Os canais oficiais do projeto (GitHub, Instagram, Threads, YouTube, LinkedIn) **não foram verificados**.

## Critérios de aceite globais (PRD, seção 15)

| # | Critério | Situação | Evidência |
|---|---|---|---|
| 1 | Geração conclui sem erros; modo de verificação passa | Atendido | Comandos acima |
| 2 | As 16 seções previstas estão presentes e em ordem | Atendido | Teste de ordem das seções; inspeção do HTML gerado |
| 3 | Os 21 termos têm página própria e a busca ignora acentos | Atendido | 21 páginas geradas; conferência manual |
| 4 | 7 trilhas, cada uma com 1 aula publicada e as demais "Em breve" | Atendido | Teste do currículo real; 7 páginas de aula |
| 5 | Quiz: responder, ver pontuação, refazer, marcar como concluída | Atendido | Conferência manual na aula da trilha 01 |
| 6 | Progresso sobrevive a recarregar e é apagado por "Limpar progresso" | Atendido | Verificação em navegador e conferência manual |
| 7 | Ctrl+K e Cmd+K abrem a pesquisa; setas, Enter e Escape funcionam | Atendido com ressalva | Ctrl+K, setas, Enter e Escape verificados. **Cmd+K não foi testado** (sem macOS) |
| 8 | Filtros do dicionário e dos tutoriais funcionam e mostram estado vazio | Atendido | Conferência manual |
| 9 | As 8 experiências do laboratório funcionam e exibem o rótulo de simulação | Atendido | Conferência manual das 8 |
| 10 | Com scripts desativados, aulas, termos e tutoriais são legíveis | Atendido | Verificação em navegador (aula e início). Páginas de termo e de tutorial não têm conteúdo dependente de script |
| 11 | Nenhuma requisição a terceiros ao carregar qualquer página | Atendido | Verificação em navegador e teste de origens externas |
| 12 | Sem rolagem horizontal nas nove larguras | Atendido | 45 combinações de largura e página |
| 13 | Toda a navegação é possível só com teclado, com foco visível | Atendido com ressalva | Tab percorre a página inicial inteira com foco visível. **As demais páginas não foram percorridas com Tab**, e não houve teste com leitor de tela |
| 14 | Nenhum erro crítico no console | Atendido | 45 combinações sem erro, aviso ou exceção |
| 15 | Somente as três cores na interface | Atendido | Teste de paleta em CSS e SVG. Ressalva visual: controles nativos (opção de quiz desabilitada, lista da caixa de seleção) usam a aparência do navegador |
| 16 | Nenhum link interno quebrado; nenhum link para algo inexistente | Atendido | Conferência de links no build; documentos legais sem link |
| 17 | Os testes automatizados passam | Atendido | 97 de 97 |
| 18 | Auditorias reais executadas e registradas | Atendido | Lighthouse 13.6.0 em quatro páginas, todas as categorias em 95 ou mais, em servidor local |
| 19 | Documentação cobre execução, publicação, arquitetura e pendências | Atendido | `README.md` e `docs/` |

## Pendências

### Bloqueiam a declaração de conclusão

1. **Desempenho da página inicial depende do tamanho da página.** Três execuções em produção deram 90, 98 e 99; a meta é 95. A causa é o layout de cerca de 1.900 elementos em uma única tarefa. Uma regra de CSS (`content-visibility: auto` nas seções) passou a adiar o layout do que está fora da tela; três novas execuções em produção deram 100, 99 e 98, com tempo de bloqueio de 60, 130 e 150 ms. São seis execuções ao todo, de um único computador: não garantem a meta em toda medição. Não foram conferidos a busca do navegador em seções adiadas nem a barra de rolagem em celular real.

### Dependem do autor

2. **Conteúdo provisório.** Todos os textos de termos, aulas, quizzes, tutoriais e laboratório foram escritos como provisórios e precisam de revisão antes da publicação.
3. **Botão "Copiar" dos blocos de código.** O caminho de falha foi visto funcionando. O caminho de sucesso não pôde ser confirmado, porque o painel de navegador usado nega acesso à área de transferência. Testar em um navegador comum.
4. **Endereço do site.** `baseUrl` usa um subdomínio provisório.
5. **Versão do Node no Cloudflare Pages.** O projeto pede o Node 22 e passou nessa versão no GitHub Actions. Confirmado em 29/11/2026: o build do Cloudflare usou o Node 22.23.5.
6. **Canais oficiais.** Os links de redes sociais não foram verificados.

### Limitações conhecidas

7. **Cmd+K** tratado no código, não testado. O botão mostra "Ctrl K" também em macOS.
8. **Faixa animada de tecnologias** sem botão de pausa. Pausa ao passar o mouse e com a preferência de movimento reduzido. Pode não atender ao critério da WCAG sobre conteúdo em movimento.
9. **Leitor de tela** não testado. Os atributos de acessibilidade foram escritos conforme as práticas recomendadas, sem verificação com tecnologia assistiva.
10. **Contraste** não medido com ferramenta. A paleta usa azul-escuro e preto sobre branco, e branco sobre azul-escuro.
11. **Diagramas do laboratório no celular** rolam dentro da moldura em vez de encolher.
12. **Fundo dos diálogos** usa um padrão de cruzes em vez de véu escuro, para ficar nas três cores; a página atrás continua visível.
13. **Índice da aula no celular** fica sempre aberto.
14. **Falha de carregamento de script.** Se o JavaScript estiver ativo, mas `common.js` não carregar, o menu móvel não abre. Os links rápidos do rodapé continuam disponíveis.
15. **Dados estruturados** não passaram por validador externo.
16. **Imagem de compartilhamento** não testada em redes sociais.
17. **Página inicial com 133 KB de HTML**, por conter os oito diagramas e todas as seções. O efeito no desempenho será conhecido com a auditoria.
18. **Exemplos de frameworks** não executados.

## Como repetir

```bash
node scripts/build.mjs --check
node scripts/build.mjs
node --test
node tests/browser-check.mjs
```
