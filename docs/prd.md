# PRD: Dicionário da IA

> Documento 2 de 4. Deriva de `docs/mvp-scope.md` (aprovado em 29/11/2026).
> Este documento descreve **o quê e por quê**. Decisões de como construir pertencem à SPEC.
> Nomes de tecnologias que aparecem aqui (Python, MCP, Docker etc.) são **assuntos ensinados** pelo portal, nunca ferramentas usadas para construí-lo.
> Marcações: **Premissa** = suposição a confirmar. **estimativa** = dado sem fonte verificada.

---

## 1. Visão Geral do Produto

**O que é.** Portal educacional aberto, em português brasileiro, sobre Inteligência Artificial. Reúne um dicionário interativo de termos, sete trilhas de aprendizagem com aulas e quizzes, tutoriais práticos, um laboratório de simulações didáticas e seções de boas práticas, segurança e ética.

**Para quem.** Qualquer pessoa: de quem nunca usou IA a estudantes, professores, pesquisadores e desenvolvedores.

**Problema.** Falta, em português, um caminho único e confiável que vá do significado de um termo até a construção de uma aplicação, tratando segurança e ética como parte central.

**Proposta de valor.** Sem cadastro e sem custo, o visitante descobre por onde começar, consulta um termo em linguagem simples e técnica e segue uma trilha com progresso guardado no próprio navegador.

**Princípios de design** (critério de desempate, nesta ordem):

1. **Conteúdo primeiro.** Todo texto educacional é legível mesmo que nenhuma interação funcione.
2. **Honestidade.** Nada simulado, pendente ou provisório é apresentado como real, publicado ou definitivo. Nenhum número é inventado.
3. **Para todos.** Acessibilidade e linguagem inclusiva valem mais que efeito visual.
4. **Privacidade por padrão.** Nenhum dado do visitante sai do navegador.
5. **Três cores.** Branco, preto e azul institucional `#00195E`; a hierarquia vem da tipografia, das linhas e do espaço em branco.

---

## 2. Objetivos e Métricas de Sucesso

**Objetivos do MVP**

| Objetivo | Descrição |
|---|---|
| O1 Presença | Colocar no ar a página inicial completa com todas as seções previstas |
| O2 Consulta | Permitir consultar os 21 termos iniciais com busca e filtros |
| O3 Aprendizagem | Permitir concluir uma aula com quiz em cada uma das sete trilhas |
| O4 Descoberta | Qualquer conteúdo publicado é alcançável pela pesquisa global |
| O5 Base editável | Trocar um texto provisório pelo definitivo não exige mexer em layout |

**Métricas de sucesso**

O portal não coleta dados de uso (princípio 4), portanto as métricas do MVP são de qualidade verificável, não de audiência.

| Métrica | Alvo MVP | Como medir |
|---|---|---|
| Seções previstas implementadas | 16 de 16 | Checklist do relatório de validação |
| Conteúdo publicado alcançável pela pesquisa | 100% | Teste automatizado |
| Links internos quebrados | 0 | Verificação automática na geração |
| Erros críticos no console do navegador | 0 | Teste funcional em navegador |
| Rolagem horizontal nas nove larguras de referência | 0 ocorrências | Teste em navegador |
| Auditoria de qualidade (desempenho, acessibilidade, boas práticas, SEO) | ≥ 95 em cada | Medição real, registrada no relatório; nunca estimada |
| Contraste de texto | Conforme WCAG 2.2 AA | Auditoria |

> 💡 **Sugestão:** se no futuro for desejável saber quantas pessoas acessam, a decisão deve ser tomada explicitamente e registrada, pois altera o princípio 4.

---

## 3. Personas e Casos de Uso

**Marina, 38, professora de ensino médio.** Celular Android e notebook da escola. Usa um assistente de IA para preparar aulas, não sabe explicar seus erros e teme o uso sem critério pelos alunos.

- UC-01: descobrir por onde começar sem conhecimento técnico
- UC-02: consultar o significado de um termo em linguagem simples
- UC-03: seguir uma aula e conferir o que aprendeu
- UC-04: retomar o estudo de onde parou
- UC-05: entender como usar IA com segurança e ética
- UC-06: compartilhar o link de um termo ou de uma aula com alunos

**Rafael, 22, estudante de tecnologia.** Notebook próprio, navega por teclado. Programa o básico e quer construir aplicações com IA.

- UC-07: encontrar rapidamente qualquer conteúdo pelo teclado
- UC-08: ver exemplos de código curtos e copiá-los
- UC-09: filtrar tutoriais pela tecnologia que está estudando
- UC-10: visualizar como funcionam agentes, RAG e MCP
- UC-11: conhecer as tecnologias do ecossistema e chegar à documentação oficial
- UC-12: acompanhar e contribuir com o projeto

**Mapa de Casos de Uso**

| ID | Caso de Uso | Persona | Feature | Prioridade |
|---|---|---|---|---|
| UC-01 | Descobrir por onde começar | Marina | RF-02, RF-03 | Alta |
| UC-02 | Consultar um termo | Marina, Rafael | RF-05 | Alta |
| UC-03 | Seguir aula e conferir aprendizado | Marina, Rafael | RF-06, RF-07, RF-08 | Alta |
| UC-04 | Retomar de onde parou | Marina | RF-09 | Alta |
| UC-05 | Segurança e ética | Marina | RF-14 | Alta |
| UC-06 | Compartilhar link permanente | Marina | RF-05, RF-07 | Média |
| UC-07 | Pesquisa por teclado | Rafael | RF-11 | Alta |
| UC-08 | Copiar exemplos de código | Rafael | RF-10 | Alta |
| UC-09 | Filtrar tutoriais | Rafael | RF-10 | Média |
| UC-10 | Visualizar funcionamento | Rafael | RF-12 | Média |
| UC-11 | Conhecer tecnologias | Rafael | RF-04 | Média |
| UC-12 | Acompanhar e contribuir | Rafael, Marina | RF-16 | Média |

---

## 4. Requisitos Funcionais

### RF-01: Cabeçalho e navegação

Descrição: cabeçalho fixo no topo com a marca "Dicionário da IA" (símbolo monocromático), itens Educação, Tutoriais, Vibe Coding, Vídeos, Boas Práticas, Segurança, Ética e Sobre, acesso à pesquisa e ícone do GitHub.

Critérios de aceite:
- Os oito itens levam à seção correspondente com rolagem suave.
- O item da seção visível fica identificado como ativo, por algo além da cor.
- Em telas estreitas os itens ficam atrás de um botão de menu que abre e fecha.
- Escape fecha o menu e devolve o foco ao botão.
- Existe um link "Pular para o conteúdo" como primeiro elemento focável.
- Tudo é operável só com teclado, com foco visível.

Regras:
- Com o menu móvel aberto, o foco não escapa para o conteúdo atrás dele | Tipo: Invariante
- Preferência por movimento reduzido desliga a rolagem suave | Tipo: Validação

Tratamento de erros:
- Scripts indisponíveis → os itens continuam funcionando como links de âncora e o menu móvel aparece expandido.

### RF-02: Seção principal (hero)

Descrição: abertura de impacto tipográfico com identificação superior "CONHECIMENTO ABERTO SOBRE INTELIGÊNCIA ARTIFICIAL", título "Dicionário da IA", subtítulo "Inteligência Artificial para todos.", descrição provisória da especificação e três chamadas: Comece a aprender, Explore as trilhas, Acesse o GitHub.

Critérios de aceite:
- Os textos são exatamente os definidos pelo idealizador.
- "Comece a aprender" leva a RF-03; "Explore as trilhas" a RF-06; "Acesse o GitHub" abre o perfil oficial.
- Há um elemento gráfico de diagrama técnico (nós e conexões); nenhum livro como elemento central.
- Se houver progresso salvo, aparece também "Continuar aprendendo" (RF-09).

Regras:
- Nenhuma métrica (estrelas, seguidores, número de alunos) é exibida | Tipo: Invariante

Tratamento de erros:
- Não se aplica (conteúdo estático).

### RF-03: Comece de onde você está

Descrição: quatro caminhos de entrada, cada um com ícone, título, descrição e destino.

| Caminho | Descrição | Destino |
|---|---|---|
| Sou iniciante | Conceitos fundamentais e letramento digital | Trilha 01 |
| Já utilizo IA | Ferramentas, produtividade e engenharia de prompts | Trilha 02 |
| Quero desenvolver aplicações | Vibe Coding, programação e integração de APIs | Trilha 04 |
| Quero me especializar | Agentes, arquiteturas avançadas, segurança e boas práticas | Trilha 05 |

Critérios de aceite:
- Cada card leva à primeira aula publicada da trilha de destino.
- Os quatro cards cabem em uma coluna em telas estreitas e em quatro em telas largas.

Regras:
- Se a trilha de destino não tiver aula publicada, o card leva ao card da trilha na seção de trilhas | Tipo: Validação

### RF-04: Tecnologias e ecossistema

Descrição: apresentação das 19 tecnologias ensinadas, agrupadas em seis categorias: Linguagens (Python, TypeScript); Agentes, frameworks e protocolos (MCP, LangGraph, Claude Agent SDK, OpenAI Agents SDK, Pydantic AI, LlamaIndex); Modelos e integrações (Ollama, APIs); Web e mobile (React, React Native, Expo, Next.js, Tailwind CSS, shadcn/ui); Bancos de dados (PostgreSQL, SQLite); Infraestrutura (Docker).

Critérios de aceite:
- Cada tecnologia mostra nome, ícone monocromático, categoria, descrição resumida, aplicações práticas e link para a documentação oficial.
- Uma faixa com os nomes das tecnologias aparece logo após o hero, como na referência.
- Links externos abrem em nova aba e foram verificados manualmente antes da publicação.
- A seção declara que são objetos de ensino, não tecnologias usadas no portal.

Regras:
- Nomes originais das tecnologias são preservados, sem tradução | Tipo: Invariante
- "APIs" não tem documentação oficial única; seu link leva ao conteúdo interno correspondente | Tipo: Validação
- A faixa animada para quando o visitante prefere movimento reduzido | Tipo: Validação

### RF-05: Dicionário de IA

Descrição: consulta interativa dos 21 termos iniciais (Inteligência Artificial, Machine Learning, Deep Learning, IA Generativa, LLM, Tokens, Embeddings, Engenharia de Prompts, Engenharia de Contexto, Harness Engineering, RAG, Agentes de IA, Sistemas Multiagentes, MCP, Alucinação, Vibe Coding, Fine-tuning, Inferência, Context Window, Guardrails, Prompt Injection).

Critérios de aceite:
- Cada termo tem definição simplificada, definição técnica, exemplo de uso, conceitos relacionados e referências complementares.
- A busca filtra enquanto se digita e ignora maiúsculas, minúsculas e acentos ("alucinacao" encontra "Alucinação").
- Há filtros por categoria e a ordem é alfabética.
- Cada card expande e recolhe; conceitos relacionados levam ao termo correspondente.
- Cada termo tem página própria com endereço permanente, compartilhável.
- Busca sem correspondência mostra mensagem informativa com opção de limpar a busca.
- Adicionar um termo novo exige apenas acrescentar seu conteúdo, sem alterar layout.

Regras:
- Todo conceito relacionado aponta para um termo existente | Tipo: Invariante
- Referências complementares só aparecem se forem fontes reais e verificadas; se não houver, o campo fica vazio e não é exibido | Tipo: Validação
- Busca e filtro de categoria combinam (ambos se aplicam) | Tipo: Validação

Tratamento de erros:
- Scripts indisponíveis → todos os termos aparecem listados em ordem alfabética, com links para suas páginas.

### RF-06: Trilhas de aprendizagem

Descrição: sete trilhas: 01 Fundamentos da IA e Letramento Digital; 02 Ferramentas de Inteligência Artificial; 03 Engenharia de Prompts; 04 Vibe Coding e Desenvolvimento Assistido por IA; 05 Agentes Inteligentes e Automação; 06 Segurança e Boas Práticas; 07 Ética e Uso Responsável da IA.

Critérios de aceite:
- Cada trilha mostra número, título, descrição, objetivos, pré-requisitos, nível, módulos, aulas, progresso individual e status.
- Os módulos expandem e recolhem, listando as aulas.
- Aula publicada é um link; aula não publicada aparece rotulada "Em breve" ou "Em desenvolvimento", sem link.
- O progresso da trilha mostra "X de Y aulas concluídas", contando apenas aulas publicadas.
- No MVP, cada trilha tem exatamente uma aula publicada.

Regras:
- Status possíveis de trilha e de aula: Publicado, Em desenvolvimento, Em breve | Tipo: Invariante
- Uma trilha só é Publicada se tiver ao menos uma aula publicada | Tipo: Invariante
- Conteúdo passa de Em breve → Em desenvolvimento → Publicado apenas por decisão editorial explícita; nunca automaticamente | Tipo: Transição de Estado

Tratamento de erros:
- Armazenamento local indisponível → as trilhas aparecem sem indicador de progresso.

### RF-07: Página de aula

Descrição: cada aula publicada tem página própria, em endereço no formato `/lessons/<trilha>/<aula>/`.

Critérios de aceite:
- Contém, nesta ordem: trilha de navegação (breadcrumbs), identificação da trilha, título, duração estimada, objetivos, pré-requisitos, índice do conteúdo, conteúdo, exemplos e blocos de código, referências, quiz, botão "Marcar como concluída" e navegação anterior/próxima.
- O conteúdo completo da aula é legível sem que nenhum script execute.
- A página tem título e descrição próprios para buscadores e compartilhamento.
- Aulas provisórias exibem o aviso "Conteúdo provisório, em revisão".
- Blocos de código seguem RF-10.
- Abrir a aula registra-a como "última aula acessada".

Regras:
- Aula não publicada não tem página, não aparece em pesquisa nem em índices públicos | Tipo: Invariante
- "Anterior" e "Próxima" consideram só aulas publicadas, atravessando trilhas na ordem numérica | Tipo: Validação
- Referências bibliográficas só são listadas se reais | Tipo: Validação

Tratamento de erros:
- Endereço de aula inexistente → página "não encontrada" com links para início e trilhas.

### RF-08: Quiz formativo

Descrição: questionário ao final da aula, executado inteiramente no navegador.

Critérios de aceite:
- Suporta múltipla escolha e verdadeiro ou falso.
- Após responder cada questão, mostra se acertou (ícone e texto, não só cor), a resposta correta e uma explicação.
- Ao final mostra a pontuação "X de Y" e o botão "Refazer".
- O melhor resultado fica salvo localmente e aparece ao voltar à aula.
- O texto de apresentação diz que é uma autoavaliação formativa, sem valor de certificação.

Regras:
- Uma questão respondida não pode ser alterada até refazer o quiz | Tipo: Transição de Estado
- Estados: Não iniciado → Em andamento → Concluído; "Refazer" volta a Não iniciado sem apagar o melhor resultado | Tipo: Transição de Estado
- As palavras "certificado", "certificação" e "avaliação oficial" não são usadas para descrever o quiz, salvo para negar | Tipo: Invariante
- Toda questão tem exatamente uma resposta correta e uma explicação | Tipo: Validação

Tratamento de erros:
- Scripts indisponíveis → as questões aparecem como lista legível com o gabarito recolhido em um bloco expansível.
- Armazenamento local indisponível → o quiz funciona, mas o resultado não é guardado.

### RF-09: Progresso de aprendizagem

Descrição: registro local de aulas concluídas, progresso por trilha, resultados de quiz, favoritos e última aula acessada.

Critérios de aceite:
- "Marcar como concluída" alterna o estado da aula e atualiza imediatamente o progresso da trilha.
- "Continuar aprendendo" leva à última aula acessada.
- Aulas e termos podem ser favoritados e desfavoritados.
- "Limpar progresso" pede confirmação e apaga tudo.
- Um aviso visível informa que o progresso fica neste navegador e não é sincronizado entre dispositivos.

Regras:
- Nenhuma informação pessoal é armazenada; apenas identificadores de conteúdo e pontuações | Tipo: Invariante
- Nenhum dado de progresso é enviado para fora do navegador | Tipo: Invariante
- Dados locais ilegíveis ou de formato antigo são descartados silenciosamente e substituídos por progresso vazio | Tipo: Validação
- Identificadores de conteúdo que não existem mais são ignorados na contagem | Tipo: Validação

Tratamento de erros:
- Armazenamento local indisponível → funções de progresso ficam ocultas e um aviso discreto explica o motivo.

### RF-10: Tutoriais e blocos de código

Descrição: grade de 15 tutoriais provisórios (Python, TypeScript, APIs, Agentes de IA, MCP, LangGraph, Claude Agent SDK, OpenAI Agents SDK, Ollama, React, Next.js, Vibe Coding, PostgreSQL, SQLite, Docker), filtrável por tecnologia, categoria e nível, cada um com página própria.

Critérios de aceite:
- Os três filtros combinam entre si; filtro sem resultado mostra estado vazio com "Limpar filtros".
- Cada bloco de código mostra a linguagem, tem realce de sintaxe, botão "Copiar" e rolagem horizontal interna, sem alargar a página.
- Ao copiar, o botão confirma visualmente ("Copiado") por alguns segundos e anuncia a leitores de tela.
- O realce distingue elementos por peso, itálico e sublinhado, dentro das três cores.

Regras:
- Tutoriais provisórios exibem o aviso de conteúdo provisório | Tipo: Invariante
- Exemplos de código devem ser tecnicamente coerentes e mínimos; não prometem resultado que não produzem | Tipo: Validação

Tratamento de erros:
- Cópia negada pelo navegador → o botão mostra "Não foi possível copiar" e o código permanece selecionável.
- Scripts indisponíveis → todos os tutoriais aparecem listados, sem filtros e sem botão de copiar.

### RF-11: Pesquisa global

Descrição: paleta de comandos que pesquisa conceitos, aulas, trilhas, tutoriais, tecnologias e materiais.

Critérios de aceite:
- Abre por Ctrl+K, Cmd+K ou pelo botão no cabeçalho, em qualquer página.
- Resultados aparecem enquanto se digita, agrupados por categoria, ignorando acentos e maiúsculas.
- Setas movem a seleção, Enter abre o resultado, Escape fecha e devolve o foco a quem abriu.
- Com o campo vazio, mostra sugestões de entrada (as sete trilhas).
- Sem correspondência, mostra mensagem informativa.
- Nenhuma consulta sai do navegador.

Regras:
- Só conteúdo publicado é pesquisável | Tipo: Invariante
- Enquanto aberta, o foco permanece dentro da paleta | Tipo: Invariante

Tratamento de erros:
- Scripts indisponíveis → o botão de pesquisa não é exibido.

### RF-12: Laboratório interativo

Descrição: oito experiências executadas localmente: Anatomia de um prompt, Compreensão de tokens, Fluxo de funcionamento de agentes, Arquitetura RAG, Comunicação via MCP, Orquestração multiagentes, Engenharia de contexto, Harness Engineering.

Critérios de aceite:
- Sete experiências são diagramas em passos: o visitante avança e volta, e a cada passo o diagrama destaca uma parte e um texto explica o que acontece.
- "Compreensão de tokens" tem campo de texto: o visitante digita e vê o texto dividido em pedaços e uma contagem rotulada "estimativa aproximada".
- Todas exibem o rótulo "Simulação didática. Nenhum modelo de IA é consultado."
- Passos operáveis por teclado; o texto do passo atual é anunciado a leitores de tela.
- Nada digitado é armazenado ou enviado.

Regras:
- Nenhuma experiência se apresenta como integração real com modelo de linguagem | Tipo: Invariante
- Estimativa de tokens é sempre acompanhada da palavra "aproximada" | Tipo: Invariante
- Estados de um diagrama: passo 1 … passo N; "Anterior" desabilitado no primeiro, "Próximo" vira "Recomeçar" no último | Tipo: Transição de Estado

Tratamento de erros:
- Scripts indisponíveis → cada experiência mostra o diagrama completo e todos os passos como lista numerada.

### RF-13: Vídeos e materiais educacionais

Descrição: seção para videoaulas, tutoriais em vídeo, cursos, apostilas, guias, artigos e materiais complementares, em cards com filtro por formato.

Critérios de aceite:
- No MVP todos os itens aparecem como "Em breve", sem link de acesso.
- A seção traz chamada para o canal oficial do YouTube, como link externo.
- Nenhum player de vídeo é carregado automaticamente.

Regras:
- Nenhum vídeo, curso ou arquivo inexistente é anunciado como disponível | Tipo: Invariante
- Um item só recebe link quando publicado e com endereço oficial real | Tipo: Validação

### RF-14: Boas práticas, Segurança e Ética

Descrição: três quadros de destaque (fundo azul institucional, texto branco).

- **Boas práticas:** qualidade, validação de resultados, engenharia de prompts, supervisão humana, produtividade e confiabilidade.
- **Segurança:** privacidade, LGPD, proteção de dados, segurança de APIs, prevenção de ataques, prompt injection e proteção de informações sensíveis.
- **Ética:** transparência, responsabilidade, vieses algorítmicos, propriedade intelectual, integridade acadêmica e uso consciente.

Critérios de aceite:
- Cada quadro lista seus tópicos e leva à trilha correspondente (Boas práticas e Segurança → Trilha 06; Ética → Trilha 07).
- Todo elemento dentro dos quadros (texto, ícone, link, foco) é branco.

### RF-15: Quem está por trás do projeto

Descrição: seção institucional com fotografia, nome (Vinícius Istofel), identificação profissional ("Professor Federal | Analista de Sistemas | Especialista em Inteligência Artificial"), biografia fornecida e link do LinkedIn.

Critérios de aceite:
- A biografia é reproduzida integralmente, sem reescrita.
- A fotografia é a original fornecida, sem alteração de feições; pode apenas ser redimensionada e recortada em proporção.
- Foto ao lado da biografia em telas largas e acima em telas estreitas.
- A foto tem texto alternativo descritivo.

Regras:
- Dados do autor vêm de um único ponto de configuração editável | Tipo: Invariante

### RF-16: Comunidade e colaboração

Descrição: canais oficiais e chamadas para acompanhar, compartilhar e contribuir.

Critérios de aceite:
- Exibe exclusivamente: GitHub (`github.com/dicionario-da-ia`), Instagram (`instagram.com/dicionariodaia`), Threads (`threads.com/@dicionariodaia`), YouTube (`youtube.com/@DicionáriodaIA`), LinkedIn do autor e e-mail `dicionariodaia@gmail.com`.
- O e-mail é um link de correio; não há formulário.
- Nenhuma métrica de comunidade é exibida.

Regras:
- Nenhum canal fora da lista oficial é exibido | Tipo: Invariante
- Não existe formulário que simule envio | Tipo: Invariante

### RF-17: Perguntas frequentes

Descrição: sete perguntas em componentes expansíveis: O que é o Dicionário da IA? Preciso saber programar para aprender IA? O que é letramento digital? O que é Vibe Coding? Como começar a desenvolver aplicações com IA? Como utilizar IA com segurança? Como contribuir com o projeto?

Critérios de aceite:
- Cada pergunta abre e fecha por clique, Enter ou Espaço, e informa seu estado a leitores de tela.
- Funciona sem scripts.

### RF-18: Rodapé

Descrição: identidade institucional, descrição resumida, links rápidos, redes sociais, GitHub, e-mail, Política de Privacidade, Termos de Uso, direitos autorais e ano.

Critérios de aceite:
- "Política de Privacidade" e "Termos de Uso" aparecem como texto com a indicação "pendente de publicação", sem link.
- O ano exibido é o ano corrente.
- Informa as licenças: código sob MIT, conteúdo sob CC BY 4.0.

Regras:
- Nenhum link aparenta levar a um documento que não existe | Tipo: Invariante

### RF-19: Descoberta por buscadores e assistentes

Descrição: cada página publicada é encontrável e bem apresentada ao ser compartilhada.

Critérios de aceite:
- Cada página tem título, descrição, endereço canônico e dados de compartilhamento próprios, com imagem institucional 1200 × 630.
- Existem mapa do site, instruções para robôs, um resumo do portal para assistentes de IA e página "não encontrada".
- Dados estruturados descrevem o site, o autor, as aulas e a trilha de navegação, só para o que está publicado.

Regras:
- Endereços canônicos derivam de um único endereço base configurável | Tipo: Invariante
- O resumo para assistentes é complementar; não substitui mapa do site nem instruções para robôs | Tipo: Invariante
- Conteúdo não publicado é excluído de todos os índices | Tipo: Invariante

### RF-20: Integridade do conteúdo na geração

Descrição: o portal só é gerado se o conteúdo estiver íntegro. Existe um modo de verificação que confere tudo sem gerar nada.

Critérios de aceite:
- A geração é interrompida, apontando o arquivo e o campo, quando: falta campo obrigatório; aula publicada sem texto; identificador duplicado; conceito relacionado inexistente; link interno quebrado; endereço externo com esquema não permitido; quiz sem resposta correta ou sem explicação.
- Gerar duas vezes a partir do mesmo conteúdo produz resultado idêntico.

Regras:
- Páginas geradas nunca são editadas à mão | Tipo: Invariante
- Só são aceitos endereços externos seguros (web segura e correio) | Tipo: Validação

---

## 5. Requisitos Não-Funcionais

| Categoria | Requisito | Métrica | Prioridade |
|---|---|---|---|
| Performance | Nota de desempenho em auditoria real | ≥ 95 | Alta |
| Performance | Cada página carrega só os comportamentos que usa | Verificável por página | Média |
| Performance | Imagens abaixo da dobra carregam sob demanda | 100% | Média |
| Acessibilidade | Conformidade | WCAG 2.2 AA; nota ≥ 95 | Alta |
| Acessibilidade | Operação completa por teclado, foco sempre visível | 100% dos controles | Alta |
| Acessibilidade | Estado nunca comunicado só por cor | 0 exceções | Alta |
| Acessibilidade | Respeito à preferência por movimento reduzido | Todas as animações | Alta |
| Compatibilidade | Duas últimas versões estáveis dos principais navegadores de computador e celular | **Premissa** | Alta |
| Responsividade | Sem rolagem horizontal em 320, 375, 390, 640, 768, 1024, 1280, 1536 e 1920 px | 0 ocorrências | Alta |
| Privacidade | Nenhum cookie, rastreador, impressão digital ou envio de dados | 0 requisições a terceiros no carregamento | Alta |
| Segurança | Conteúdo nunca é interpretado como código executável; a página não pode ser embutida em outros sites | Verificável nos cabeçalhos de resposta | Alta |
| Identidade | Somente `#FFFFFF`, `#000000` e `#00195E` na interface; sem gradientes; só tema claro | 0 exceções fora de fotografias | Alta |
| Idioma | Interface inteiramente em português brasileiro | 100% | Alta |
| Redação | Sem travessões nos textos editoriais; sem texto de preenchimento genérico | 0 ocorrências | Média |
| Manutenibilidade | Trocar um texto não exige editar layout | Verificável | Alta |
| Manutenibilidade | Regras de integridade (RF-20) e de progresso (RF-09) cobertas por testes automatizados | Todas as regras listadas | Média |
| Custo | Operação sem custo recorrente no MVP | R$ 0 | Alta |

---

## 6. Arquitetura de Informação e Navegação

### 6.1 Layout principal

Página inicial (telas largas):

```
┌──────────────────────────────────────────────────────────────┐
│ [símbolo] Dicionário da IA   Educação Tutoriais Vibe Coding  │
│                Vídeos Boas Práticas Segurança Ética Sobre 🔍 ⌥│ fixo
├──────────────────────────────────────────────────────────────┤
│ CONHECIMENTO ABERTO SOBRE IA          ┌────────────────────┐ │
│ DICIONÁRIO DA IA                      │ diagrama de nós e  │ │
│ Inteligência Artificial para todos.   │ conexões           │ │
│ [Comece a aprender] [Trilhas] [GitHub]└────────────────────┘ │
├──────────────────────────────────────────────────────────────┤
│ COMECE DE ONDE VOCÊ ESTÁ   [card] [card] [card] [card]       │
├──────────────────────────────────────────────────────────────┤
│ PYTHON · TYPESCRIPT · MCP · LANGGRAPH · ...  (faixa)         │
├──────────────────────────────────────────────────────────────┤
│ TECNOLOGIAS E ECOSSISTEMA (6 categorias)                     │
│ DICIONÁRIO DE IA  [busca] [categorias]  cards expansíveis    │
│ TRILHAS 01–07     cards com módulos expansíveis e progresso  │
│ TUTORIAIS         [tecnologia][categoria][nível] grade       │
│ LABORATÓRIO       8 simulações                               │
│ VÍDEOS E MATERIAIS [formato] cards "Em breve"                │
│ ■ BOAS PRÁTICAS ■ SEGURANÇA ■ ÉTICA   (quadros azuis)        │
│ QUEM ESTÁ POR TRÁS   [foto] | nome, cargo, biografia         │
│ COMUNIDADE   GitHub Instagram Threads YouTube LinkedIn E-mail│
│ PERGUNTAS FREQUENTES                                         │
├──────────────────────────────────────────────────────────────┤
│ Rodapé: identidade, links, redes, licenças, ano              │
└──────────────────────────────────────────────────────────────┘
```

Página de aula (telas largas):

```
┌──────────────────────────────────────────────────────────────┐
│ cabeçalho fixo                                               │
├──────────────────────────────────────────────────────────────┤
│ Início › Trilha 01 › Título da aula                          │
│ TRILHA 01 · 15 min         ┌───────────────┐                 │
│ Título da aula             │ NESTA AULA    │                 │
│ Objetivos · Pré-requisitos │ índice        │                 │
│ ─────────────────────────  └───────────────┘                 │
│ conteúdo, exemplos, código                                   │
│ referências                                                  │
│ QUIZ                                                         │
│ [Marcar como concluída]                                      │
│ ← Aula anterior                         Próxima aula →       │
└──────────────────────────────────────────────────────────────┘
```

Em telas estreitas tudo fica em uma coluna; o índice vai para um bloco expansível acima do conteúdo.

### 6.2 Hierarquia de páginas

| Área | Conteúdo | Tipo |
|---|---|---|
| `/` | Página inicial com as 16 seções | Página única com âncoras |
| `/lessons/<trilha>/<aula>/` | Aula | Página por aula |
| Tutorial | Tutorial com código | Página por tutorial |
| Termo | Definições, exemplo, relacionados | Página por termo |
| Não encontrada | Orientação e links | Página única |
| Pesquisa global | Paleta de comandos | Modal em qualquer página |
| Menu móvel | Itens de navegação | Painel sobreposto |

Mapa do menu para as seções: Educação → Trilhas; Tutoriais → Tutoriais; Vibe Coding → Trilha 04; Vídeos → Vídeos e materiais; Boas Práticas, Segurança e Ética → respectivos quadros; Sobre → Quem está por trás.

### 6.3 Estados da tela

| Estado | Gatilho | O que aparece |
|---|---|---|
| Pronto | Carregamento normal | Interface completa |
| Sem scripts | Scripts bloqueados ou falhos | Todo o conteúdo legível; busca, filtros, quiz interativo, progresso e copiar ausentes |
| Sem armazenamento | Navegador bloqueia armazenamento local | Tudo funciona, sem progresso; aviso discreto |
| Sem progresso | Primeira visita | Progresso zerado; sem "Continuar aprendendo" |
| Com progresso | Há aula acessada | "Continuar aprendendo" no hero; indicadores preenchidos |
| Vazio (busca/filtro) | Nenhuma correspondência | Mensagem informativa e ação para limpar |
| Em breve | Conteúdo não publicado | Card com rótulo de status, sem link |
| Não encontrada | Endereço inexistente | Página de orientação com links para início e trilhas |
| Carregando | Não se aplica | O conteúdo já vem pronto; não há estado de espera |

---

## 7. User Flows Detalhados

### UF-01: Primeiro uso

```
[Chega à página inicial]
    │
    ▼
[Lê o hero] → [Clica "Comece a aprender"]
    │
    ▼
[Seção "Comece de onde você está"] → [Escolhe um dos 4 caminhos]
    │
    ▼
[Trilha de destino tem aula publicada?] ── Não ── [Rola até o card da trilha]
    │ Sim
    ▼
[Abre a primeira aula publicada]
    │
    ▼
[Aula registrada como "última acessada"]
```

### UF-02: Estudar uma aula (caminho principal)

```
[Página de aula]
    │
    ▼
[Lê o conteúdo, usa o índice]
    │
    ▼
[Responde o quiz] → [feedback por questão] → [pontuação final]
    │                                              │
    │                                   [Refazer] ─┘
    ▼
[Marcar como concluída] ── armazenamento indisponível ── [botão oculto, aviso]
    │
    ▼
[Progresso da trilha atualizado]
    │
    ▼
[Próxima aula →] ── não há próxima ── [link "Ver todas as trilhas"]
```

### UF-03: Consultar um termo

```
[Qualquer página] ─ Ctrl/Cmd+K ─► [Paleta] ─ digita ─► [resultados agrupados]
                                                   │
                         sem resultado ── [mensagem informativa]
                                                   │ Enter
                                                   ▼
                                           [Página do termo]
                                                   │
                                   [conceito relacionado] → [outro termo]

[Seção Dicionário] ─ digita / escolhe categoria ─► [cards filtrados]
        │                                │
        │                     sem resultado → [estado vazio + limpar]
        ▼
[Expande o card] → [copia o link permanente]
```

### UF-04: Retomar e limpar progresso

```
[Volta ao portal] → [Hero mostra "Continuar aprendendo"] → [Última aula]

[Seção Trilhas] → [Limpar progresso] → [Confirma?] ── Não ── [nada muda]
                                           │ Sim
                                           ▼
                              [Progresso, favoritos e resultados apagados]
                                           │
                                           ▼
                              [Indicadores zerados; aviso "Progresso apagado"]
```

### 7.1 Estados por ação

```
Ação: Pesquisar na paleta
  Gatilho:      digitação no campo
  Validação:    nenhuma; campo vazio mostra sugestões
  Loading:      não há; resultado imediato
  Sucesso:      lista agrupada, primeiro item selecionado
  Erro:         "Nenhum resultado para '<termo>'"
  Estado do UI: página atrás inerte enquanto a paleta está aberta
```

```
Ação: Filtrar dicionário ou tutoriais
  Gatilho:      digitação ou clique em filtro
  Validação:    nenhuma
  Loading:      não há
  Sucesso:      cards atualizados; contagem "N resultados" anunciada
  Erro:         estado vazio com "Limpar filtros"
  Estado do UI: filtro ativo marcado por mais que cor
```

```
Ação: Responder questão do quiz
  Gatilho:      escolher alternativa e confirmar
  Validação:    exige alternativa selecionada → "Escolha uma alternativa"
  Loading:      não há
  Sucesso:      "Correto" ou "Incorreto" com ícone, resposta certa e explicação
  Erro:         não se aplica
  Estado do UI: alternativas da questão ficam bloqueadas após confirmar
```

```
Ação: Marcar aula como concluída
  Gatilho:      clique no botão
  Validação:    armazenamento disponível
  Loading:      não há
  Sucesso:      botão vira "Concluída ✓ (desfazer)"; progresso da trilha atualiza
  Erro:         falha ao gravar → "Não foi possível salvar o progresso neste navegador"
  Estado do UI: nenhum bloqueio
```

```
Ação: Copiar código
  Gatilho:      clique em "Copiar"
  Validação:    nenhuma
  Loading:      não há
  Sucesso:      botão mostra "Copiado" por alguns segundos
  Erro:         "Não foi possível copiar"; código continua selecionável
  Estado do UI: nenhum bloqueio
```

```
Ação: Limpar progresso
  Gatilho:      clique em "Limpar progresso"
  Validação:    confirmação explícita ("Apagar todo o progresso deste navegador?")
  Loading:      não há
  Sucesso:      indicadores zerados; mensagem "Progresso apagado"
  Erro:         não se aplica
  Estado do UI: diálogo de confirmação prende o foco até a decisão
```

```
Ação: Avançar passo no laboratório
  Gatilho:      "Próximo", "Anterior" ou setas do teclado
  Validação:    limites do primeiro e do último passo
  Loading:      não há
  Sucesso:      parte do diagrama destacada; texto do passo atualizado e anunciado
  Erro:         não se aplica
  Estado do UI: "Anterior" desabilitado no passo 1; "Próximo" vira "Recomeçar" no último
```

---

## 8. Especificação de Features

**Feature: Dicionário**

Descrição: é a feature que dá nome ao produto; precisa funcionar como consulta rápida e como porta de entrada para as trilhas.

Componentes internos: campo de busca; filtros de categoria; card de termo expansível; página de termo; contador de resultados.

Regras:
- Comparação de texto ignora acentos e caixa | Tipo: Validação
- Categorias iniciais: Fundamentos, Modelos, Técnicas, Agentes, Segurança e Práticas (**Premissa**, ajustável no conteúdo) | Tipo: Validação
- Cada termo pertence a exatamente uma categoria | Tipo: Invariante

Limitações do MVP: sem sugestão de termos pelo público; sem áudio de pronúncia; sem histórico de buscas.

**Feature: Trilhas, aulas e progresso**

Descrição: transforma o portal de vitrine em percurso.

Componentes internos: card de trilha; lista de módulos; página de aula; indicador de progresso; botão de conclusão; "Continuar aprendendo"; favoritos.

Regras:
- Progresso da trilha = aulas concluídas ÷ aulas publicadas | Tipo: Invariante
- Concluir uma aula não exige fazer o quiz | Tipo: Validação
- Limpar progresso é irreversível e exige confirmação | Tipo: Transição de Estado

Limitações do MVP: uma aula publicada por trilha; sem sincronização entre dispositivos; sem exportar ou importar progresso.

**Feature: Laboratório**

Descrição: mostra visualmente o que os termos descrevem; é o equivalente às "máquinas interativas" da referência, porém já funcionais.

Componentes internos: diagrama em passos (compartilhado por sete experiências); controles de passo; painel de explicação; estimador de tokens.

Regras:
- Todas as experiências usam o mesmo padrão de controles | Tipo: Invariante
- O estimador divide o texto por regra simples e declara que modelos reais dividem de forma diferente | Tipo: Invariante

Limitações do MVP: sem edição livre dos diagramas; sem "quebrar" componentes como na referência; sem tokenização fiel a nenhum modelo.

**Feature: Pesquisa global**

Componentes internos: botão no cabeçalho; atalho de teclado; diálogo; lista agrupada.

Regras:
- Ordem dos grupos: Conceitos, Aulas, Trilhas, Tutoriais, Tecnologias, Materiais | Tipo: Validação
- Correspondência no título vale mais que na descrição | Tipo: Validação

Limitações do MVP: busca só em título, descrição e palavras-chave, não no texto integral das aulas; sem tolerância a erros de digitação.

---

## 9. Modelo de Dados

Modelo conceitual. O formato de armazenamento é decisão da SPEC.

| Entidade | Atributos | Observações |
|---|---|---|
| Portal | nome, lema, descrição, endereço base, itens de menu, canais oficiais, licenças | Ponto único de configuração |
| Autor | nome, identificação profissional, biografia, foto, LinkedIn | Um autor no MVP |
| Trilha | número, identificador, título, descrição, objetivos, pré-requisitos, nível, status | Número único de 01 a 07 |
| Módulo | título, ordem | Pertence a uma trilha |
| Aula | identificador, título, descrição, duração, objetivos, pré-requisitos, status, texto, provisória (sim/não) | Pertence a um módulo |
| Quiz | apresentação, questões | Zero ou um por aula |
| Questão | tipo, enunciado, alternativas, resposta correta, explicação | Tipo: múltipla escolha ou verdadeiro/falso |
| Termo | identificador, nome, categoria, definição simples, definição técnica, exemplo, relacionados, referências | Relacionados apontam para outros termos |
| Tecnologia | identificador, nome, categoria, ícone, resumo, aplicações, documentação oficial | Seis categorias |
| Tutorial | identificador, título, tecnologia, categoria, nível, status, texto, provisório | Liga-se a uma tecnologia |
| Material | identificador, título, formato, status, endereço | Endereço só se publicado |
| Pergunta frequente | pergunta, resposta, ordem | |
| Caminho de entrada | título, descrição, ícone, trilha de destino | Quatro itens |
| Experiência de laboratório | identificador, título, descrição, passos (texto e parte destacada) | Oito itens |

**Valores possíveis.** Status: Publicado, Em desenvolvimento, Em breve. Nível: Iniciante, Intermediário, Avançado. Formato de material: Videoaula, Tutorial em vídeo, Curso, Apostila, Guia, Artigo, Material complementar.

**Relacionamentos.** Trilha 1:N Módulo 1:N Aula 0..1 Quiz 1:N Questão. Termo N:N Termo. Tutorial N:1 Tecnologia. Caminho de entrada N:1 Trilha.

**Dados do visitante (somente no navegador):** aulas concluídas, resultados de quiz por aula (melhor pontuação e total), favoritos, última aula acessada, número de versão do formato.

**Evolução do formato local.** O formato carrega um número de versão. Formato desconhecido é descartado. Quando houver sincronização (fase 3), este formato será a base da importação.

---

## 10. Integrações e Dependências

O MVP não consome nenhum serviço em tempo de uso. Todas as ligações externas são links que o visitante escolhe abrir.

| Destino | Propósito | Quando usado |
|---|---|---|
| Perfil oficial no GitHub | Código e contribuição | Clique |
| Instagram, Threads, YouTube | Acompanhar o projeto | Clique |
| LinkedIn do autor | Contato profissional | Clique |
| E-mail oficial | Contato | Clique |
| Documentação oficial de cada tecnologia | Aprofundamento | Clique |

---

## 11. Requisitos de Instalação e Distribuição

Não se aplica: o produto é um site público, sem instalação pelo visitante.

---

## 12. Roadmap e Priorização

Sem datas: o projeto é mantido por uma pessoa em tempo parcial. A ordem é o que importa.

| Etapa | Features (RF) | Entregável |
|---|---|---|
| 1 Fundação | RF-20, RF-01, RF-18 | Geração com verificação; página vazia com cabeçalho e rodapé na identidade visual |
| 2 Página inicial institucional | RF-02, RF-03, RF-04, RF-14, RF-15, RF-16, RF-17, RF-13 | Página inicial navegável com conteúdo estático |
| 3 Dicionário | RF-05 | 21 termos com busca, filtros e páginas próprias |
| 4 Trilhas e aulas | RF-06, RF-07, RF-10 (blocos de código) | Sete trilhas, sete aulas publicadas |
| 5 Quiz e progresso | RF-08, RF-09 | Aula concluível, progresso persistente |
| 6 Tutoriais | RF-10 | 15 tutoriais filtráveis |
| 7 Pesquisa | RF-11 | Paleta de comandos |
| 8 Laboratório | RF-12 | Oito experiências |
| 9 Descoberta e validação | RF-19, requisitos não-funcionais | Auditorias reais, relatório de validação, documentação |

**Pós-MVP v1**

| Feature | Prioridade |
|---|---|
| Conteúdo definitivo das trilhas | Alta |
| Política de Privacidade e Termos de Uso | Alta |
| Vídeos e materiais reais | Média |
| Contato e newsletter com envio real | Média |
| Materiais para download | Média |
| Contas, área do estudante, sincronização | Baixa |
| Assistente de IA e laboratórios com modelos reais | Baixa |

---

## 13. Fora de Escopo (MVP)

| Item | Motivo |
|---|---|
| Tema escuro | A identidade exige fundo branco |
| Cadastro, login, área do estudante | Fase 3 |
| Formulários e newsletter | Não é permitido simular envio |
| Medição de audiência | Princípio de privacidade |
| Players de vídeo incorporados | Só links oficiais |
| Consulta a modelos de IA | Laboratório é simulação |
| Outros idiomas | Só português brasileiro no MVP |
| Certificados | Quiz é apenas formativo |
| Comentários, fóruns, envio de conteúdo pelo público | Contribuição acontece pelo GitHub |
| Busca no texto integral das aulas | Título, descrição e palavras-chave bastam para o volume do MVP |
| Publicação na internet | Só com autorização explícita do responsável |

---

## 14. Riscos e Mitigações

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| 1 | Conteúdo provisório ser tomado como definitivo | Média | Alto | Aviso "Conteúdo provisório" em toda aula e tutorial provisórios; revisão do autor antes de publicar |
| 2 | Imprecisão técnica em conteúdo provisório | Média | Alto | Textos curtos e conservadores; sem estatísticas nem referências inventadas |
| 3 | Laboratório consumir esforço desproporcional | Alta | Médio | Padrão único de passos para sete das oito experiências |
| 4 | Três cores prejudicarem legibilidade de código | Média | Baixo | Realce por peso, itálico e sublinhado; validar com amostras reais |
| 5 | Página inicial longa demais | Média | Médio | Carregamento sob demanda de imagens; medir, não supor |
| 6 | Links de documentação oficial mudarem | Média | Baixo | Verificação manual registrada com data no relatório |
| 7 | Marcas de terceiros nos ícones | Baixa | Baixo | Ícones monocromáticos genéricos ou de licença aberta com atribuição |
| 8 | Visitante perder progresso ao trocar de navegador | Alta | Baixo | Aviso explícito de que o progresso é local |

---

## 15. Critérios de Aceite Globais

O MVP é considerado completo quando:

```
1.  ✅ A geração do portal conclui sem erros e o modo de verificação passa
2.  ✅ As 16 seções da página inicial estão presentes e na ordem definida
3.  ✅ Os 21 termos têm página própria e são encontrados pela busca sem acentos
4.  ✅ As 7 trilhas aparecem, cada uma com 1 aula publicada e as demais como "Em breve"
5.  ✅ Em cada aula é possível responder o quiz, ver a pontuação, refazer e marcar como concluída
6.  ✅ O progresso sobrevive a recarregar a página e é apagado por "Limpar progresso"
7.  ✅ Ctrl+K e Cmd+K abrem a pesquisa; setas, Enter e Escape funcionam
8.  ✅ Os filtros de dicionário e tutoriais funcionam e mostram estado vazio
9.  ✅ As 8 experiências do laboratório funcionam e exibem o rótulo de simulação
10. ✅ Com scripts desativados, todo o texto de aulas, termos e tutoriais é legível
11. ✅ Nenhuma requisição a terceiros ocorre ao carregar qualquer página
12. ✅ Não há rolagem horizontal nas nove larguras de referência
13. ✅ Toda a navegação é possível só com teclado, com foco visível
14. ✅ Não há erro crítico no console em nenhuma página
15. ✅ Somente as três cores aparecem na interface (fotografias à parte)
16. ✅ Nenhum link interno está quebrado; nenhum link aparenta levar a algo inexistente
17. ✅ Os testes automatizados passam
18. ✅ Auditorias reais foram executadas e registradas no relatório de validação
19. ✅ A documentação cobre execução local, publicação, arquitetura e pendências
```

Critério não atendido é registrado como pendência; o projeto não é declarado concluído.

---

## 16. Glossário

Termos deste documento (não confundir com os 21 termos do portal).

| Termo | Definição |
|---|---|
| Trilha | Conjunto ordenado de módulos sobre um tema; são sete |
| Módulo | Agrupamento de aulas dentro de uma trilha |
| Aula | Unidade de estudo com texto, exemplos e, opcionalmente, quiz |
| Termo | Verbete do dicionário |
| Tutorial | Guia prático curto ligado a uma tecnologia, fora das trilhas |
| Material | Vídeo, curso, apostila, guia ou artigo listado na seção de vídeos e materiais |
| Publicado | Conteúdo visível, com página própria e presente nos índices |
| Em breve / Em desenvolvimento | Conteúdo anunciado, sem página e sem link |
| Provisório | Conteúdo publicado cujo texto ainda será revisado pelo autor; leva aviso |
| Quiz formativo | Autoavaliação sem valor de certificação |
| Simulação didática | Demonstração que roda no navegador sem consultar modelo de IA |
| Paleta de comandos | Diálogo de pesquisa global aberto por atalho de teclado |
| Progresso | Registro local, no navegador, do que o visitante concluiu |
| Caminho de entrada | Um dos quatro cards de "Comece de onde você está" |
| Azul institucional | A cor `#00195E` |
