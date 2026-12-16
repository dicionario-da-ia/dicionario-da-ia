# Checklist de aceite em dispositivos e revisão de publicação

Candidato: Jardim do Éden 1.0.0 RC1. Os resultados abaixo precisam de preenchimento por quem testar em navegador/dispositivo real. O funcionamento automatizado não comprova FPS, acessibilidade visual ou interação física.

## Matriz mínima

| Ambiente | Tamanho de referência CSS | Resultado |
|---|---|---|
| Android/Chrome, celular pequeno | 320 × 568 ou equivalente | Pendente |
| Android/Chrome, celular comum | 390 × 844 ou equivalente | Pendente |
| iOS/Safari, celular | tela física, com safe area | Pendente |
| Tablet, portrait/paisagem | 768 × 1024 e rotação | Pendente |
| Chrome, Edge, Firefox, desktop | 1366 × 768 e 1920 × 1080 | Pendente |
| Mobile, paisagem | 844 × 390 ou equivalente | Pendente |

## Jogabilidade e interface

- [ ] Abrir index.html com a internet desligada; o carregamento termina e o menu aparece.
- [ ] O cenário preserva 9:16, sem distorção e sem sobreposição dos HUDs à área útil.
- [ ] Deslizar nas quatro direções, inclusive com gestos rápidos em sequência, mantém controle previsível.
- [ ] Teclado (setas e WASD), pausa, retomada, reinício, volta ao menu e fim de rodada funcionam.
- [ ] Encaixe entre cabeça, segmentos do corpo e cauda permanece contínuo, inclusive em curvas.
- [ ] As oito frutas, as colisões e os obstáculos são claramente distinguíveis.
- [ ] Verificar os cinco níveis em partida ou rodada de teste.
- [ ] Ao girar o dispositivo, redimensionar, perder foco ou retornar de outra aba, a partida continua pausada até ação explícita.
- [ ] Testar 10 minutos de jogo real, múltiplas rodadas e transições, sem travamentos ou lentidão progressiva.

## Responsividade e acessibilidade

- [ ] Modais permanecem dentro da janela e rolam até os últimos botões.
- [ ] Cartões bíblicos, referências, alternativas e feedback são legíveis com zoom e fontes amplas.
- [ ] Alvos de toque e controles são acionáveis com precisão em todos os dispositivos.
- [ ] O tabuleiro não rola durante gestos; conteúdo educativo rola verticalmente.
- [ ] Navegação por Tab, Shift+Tab, Enter, Espaço e Escape; foco nunca fica preso atrás do modal.
- [ ] Testar leitor de tela: nomes, botões, progresso, feedback e abertura/fechamento de modais.
- [ ] Testar áudio inicialmente desligado, toggle, persistência e ausência de reprodução automática.
- [ ] Testar movimento reduzido configurado no jogo e no sistema operacional.
- [ ] Verificar contraste, legibilidade, volume e balanço dos efeitos em ambiente silencioso.

## Educação e persistência

- [ ] Biblioteca disponível desde o menu, seis cartões e desafios completos.
- [ ] Respostas erradas permitem revisão e novas tentativas sem perda de score ou comprimento.
- [ ] Descobertas a cada cinco frutas acumuladas, inclusive através de novas partidas.
- [ ] Estudar durante uma partida congela movimento e efeitos; não há retomada automática.
- [ ] Fechar estudo retorna ao estado correto; recorde, respostas e preferências sobrevivem à recarga.
- [ ] Limpar respostas exige confirmação e não elimina pontuação ou descobertas.
- [ ] Testar em navegador sem armazenamento local ou em modo privado.
- [ ] Revisão pastoral em perspectiva reformada: referências, paráfrases e distinção entre criação, queda e redenção.
- [ ] Definir a faixa etária, validar compreensão da linguagem e adequação da dificuldade.

## Desempenho e aprovação

- [ ] Medir FPS e tempo de resposta em aparelhos físicos durante partida leve e avançada. Meta inicial: 60 FPS quando possível, sem comprometer a frequência lógica.
- [ ] Usar ferramentas de desempenho do navegador para verificar memória estável em várias partidas.
- [ ] Revisar sincronismo visual/sonoro e corrigir eventuais artefatos.
- [ ] Registrar versão do sistema, navegador, aparelho, resultado e evidências.
- [ ] Só remover o sufixo RC após resolver falhas impeditivas, revisar o conteúdo e concluir o aceite em dispositivos reais.

### Automação opcional em PC

Os testes locais não dependem do navegador. Para o teste adicional de navegador Chromium, instale Playwright apenas no ambiente de QA:

```bash
npm install --no-save playwright
npx playwright install chromium
node tests/browser-check.cjs
```

Este roteiro automatiza seis tamanhos de janela, abertura offline, estudo livre, resposta, configurações, entrada, pausa e erros JavaScript. Ele está incluído como instrumento de validação futura, ainda não executado nesta entrega; emulação não equivale a testar Safari/iOS ou hardware real.
