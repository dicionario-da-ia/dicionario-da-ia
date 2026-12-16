# Jardim do Éden | Versão 1.0.0 RC1

Esta é a versão candidata da fase F (QA e preparação para publicação). Preserva todas as funcionalidades das fases anteriores: trilha educativa reformada, biblioteca, desafios, feedback, motor, obstáculos, cinco níveis, animações completas de alimentação, VFX e áudio. A validação com navegador e dispositivos físicos permanece pendente.

## Como executar e jogar

1. Extraia toda a pasta do ZIP.
2. Abra `index.html` no navegador. Não precisa de servidor, internet ou instalação.
3. Escolha **Jogar** ou **Biblioteca bíblica**.
4. Na partida, deslize sobre o tabuleiro no celular ou utilize as setas/WASD no computador. Colete frutas e evite o próprio corpo, obstáculos e bordas.
5. Os botões de pausa, som e livro ficam disponíveis durante a partida. Em paisagem de pouca altura, os controles são reposicionados para as laterais quando há espaço; o tabuleiro permanece vertical. A biblioteca também permanece acessível pelo menu de pausa.
6. Ao abrir um estudo durante uma partida, o jogo permanece pausado até a retomada explícita. Use o botão de fechar ou Escape para voltar. Quando uma descoberta coincide com uma mudança de nível, o cartão fica disponível naquele modal e pode ser estudado ou adiado.
7. Ative o som se desejar. O menu Configurações também permite reduzir movimentos. As preferências são lembradas localmente.

## Trilha de seis temas

| Cartão | Referências de estudo | Descoberta no jardim |
|---|---|---:|
| A bondade da criação | Gênesis 1:1,31; Colossenses 1:16 | 5 frutas acumuladas |
| A provisão divina | Gênesis 2:8-9; Tiago 1:17 | 10 |
| O mandato cultural | Gênesis 1:26-28; 2:15 | 15 |
| O mandamento de Deus | Gênesis 2:16-17; 3:6 | 20 |
| A queda e o pecado | Gênesis 3:1-19; Romanos 5:12-19 | 25 |
| A promessa de redenção | Gênesis 3:15; Gálatas 4:4-5; Hebreus 2:14; Efésios 2:8-10 | 30 |

Cada cartão usa sua própria ilustração original, exibe referências para leitura das Escrituras, síntese pedagógica, compreensão reformada, uma questão de múltipla escolha e feedback explicativo. O desafio pode ser refeito e o conteúdo revisto a qualquer momento.

### Decisão de design pedagógico

Os limiares de descoberta originais foram preservados. Entretanto, **todos os conteúdos estão disponíveis para estudo livre desde o menu inicial**, sem exigir habilidade motora nem pontuação. O formato diferencia três métricas:

- Progresso lúdico: pontuação, recorde, nível e frutas coletadas.
- Descobertas: cartões revelados à medida que o total acumulado de frutas alcança os seis limiares.
- Aprendizagem: temas concluídos por resposta correta, registrados independentemente das descobertas.

Uma tentativa incorreta explica o conteúdo e permite nova tentativa sem punir a partida. Repetir um tema concluído não duplica a conclusão nem a remove em caso de erro. Concluir os seis desafios apresenta uma mensagem de revisão e mantém todos os temas acessíveis. A quantidade de temas concluídos indica somente a conclusão das atividades propostas.

## Fundamentos e salvaguardas doutrinárias

- A Escritura é a autoridade normativa. As referências bíblicas possibilitam a leitura e conferência na própria Bíblia.
- Os textos são paráfrases pedagógicas e sínteses doutrinárias, não citações literais de tradução bíblica específica.
- Os conceitos incluem soberania de Deus na criação, provisão, vocação e responsabilidade humana, mandamento, queda, representatividade de Adão e esperança da redenção em Cristo.
- A interpretação de Gênesis 3:15 é apresentada à luz do Novo Testamento e da leitura cristã reformada.
- A salvação é pela graça mediante a fé; boas obras são fruto da graça, não sua causa.
- A personagem arcade é fictícia, não a serpente tentadora de Gênesis 3.
- O fruto proibido não é identificado como qualquer espécie de fruta. Itens colecionáveis não representam o fruto proibido.
- Pontuação, descoberta e conclusão de atividades não conferem mérito espiritual, nível de fé ou salvação.
- Antes de publicação ou uso formal, recomenda-se revisão pastoral e pedagógica, escolha da faixa etária e aprovação do conteúdo por responsável.

## Persistência e privacidade

Em `eden_game_v1`, preservam-se preferências, recordes, total de frutas, partidas e melhor nível. `learning.unlocked` armazena descobertas, `learning.completed` temas concluídos e `learning.attemptsByCard` quantidade de respostas por tema. Dados antigos são aproveitados e IDs inválidos descartados.

A biblioteca permite limpar apenas respostas, tentativas e conclusões mediante confirmação, preservando as descobertas, partidas e configurações. O armazenamento é local, sem cadastro ou transmissão de dados. Quando o navegador não permite localStorage, o funcionamento é mantido durante a sessão.

## Refinamentos desta versão

- Tabuleiro 9:16 preservado; modais aproveitam a janela inteira, com rolagem e alvos de toque confortáveis. Controles laterais em paisagem compatível.
- Configurações de som e movimento reduzido persistentes, respeitando também a preferência do sistema operacional.
- Botão Escape cancela confirmações e retorna de configurações sem retomar acidentalmente a rodada; captura do ponteiro liberada ao pausar.
- Loop de desenho sob demanda: apenas um requestAnimationFrame pendente; sem loop contínuo em menus, pausa ou estudo.
- Camada estática de fundo e obstáculos rasterizada e reutilizada; reprocessada ao alterar mapa ou dimensões. Reutilização de pontos de interpolação e ângulos de curvas sem alocações de conjuntos por segmento.
- Limite de 1.800.000 pixels por Canvas, DPR máximo 2 e dimensão máxima 4096, mantendo a proporção visual.
- Carregamento de imagens com timeout de oito segundos e recuperação por fallback; nenhum serviço remoto necessário.
- Pausa automática após intervalo de renderização superior a um segundo, evitando uma rajada de movimentos depois de bloqueios do navegador.
- Recuperação de contexto Canvas e sanitização adicional de contadores locais.
- Manifesto JavaScript compacto e equivalente ao JSON; assets originais inteiramente preservados.

## Arquitetura e manutenção

- `index.html`, `style.css`, `script.js`: interface e motor Canvas.
- `education.js`: LearningEngine independente e EducationScreen, sem dependências externas.
- `desafios-biblicos.json`: dados pedagógicos editáveis, fonte canônica.
- `desafios-biblicos.js`: representação JavaScript dos mesmos dados para abertura local em file://. O arquivo deve ser sincronizado após mudanças no JSON (veja utilitário abaixo).
- `assets-manifest.js`, `assets-manifest.json`, `assets-loader.js`, `assets/`: catálogo, carregamento, atlas e arte original.
- `tests/`: testes de lógica, mídia, educação, QA e integração simulada; roteiro opcional Chromium.
- `tools/run-tests.cjs`: suíte automatizada local, sem dependências de terceiros.
- `TESTE_MANUAL.md`: checklist de aceite para navegadores/dispositivos reais.
- `VALIDACAO.md`: evidência de testes e limitações.

Para editar o conteúdo, altere o JSON e execute `node tools/sync-content.cjs`. Para mudanças no catálogo, execute `node tools/sync-manifest.cjs`. Os utilitários atualizam a representação local compacta sem dependências externas. A validação garante que JSON e JavaScript coincidam.

## Requisitos preservados

- HTML5 Canvas 2D, CSS3 e JavaScript puro, sem bibliotecas externas.
- Cenário vertical 9:16, fundo original de 900 × 1600 e grade de 9 × 17.
- Swipe, setas e WASD, colisões, oito frutas, crescimento, pontuação e recorde.
- Cinco níveis com velocidade progressiva e obstáculos seguros por busca BFS.
- 18 quadros de alimentação e 18 de VFX; efeitos de aparecimento, coleta, crescimento e pontuação flutuante.
- Efeitos sonoros originais via Web Audio API, estado persistente e inicialmente desativado.
- Acessibilidade com botões semânticos, foco, Escape, navegação por teclado e preferência de movimentos reduzidos.

## Rodar testes (Node.js, opcional)

```bash
node tools/run-tests.cjs
```

A aplicação não depende de Node.js ou de Playwright para ser executada. Veja `VALIDACAO.md` para resultados e `TESTE_MANUAL.md` para o script opcional de navegador Chromium e a matriz de aceite.

## Preparação de publicação

O ZIP é autocontido e executável offline. Para hospedar uma versão estática, publique o conteúdo da pasta em seu servidor estático, preservando os caminhos relativos. Não são necessários back-end, cadastro, banco de dados remoto ou chaves. Esta entrega não publicou o jogo.

O sufixo RC1 identifica uma versão candidata, não a conclusão de validação em dispositivos reais. O aceite visual, sonoro, de toque, performance em hardware e a revisão pastoral/pedagógica são os passos restantes antes da publicação definitiva.
