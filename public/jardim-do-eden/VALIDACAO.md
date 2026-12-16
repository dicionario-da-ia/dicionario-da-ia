# Validação técnica | Jardim do Éden 1.0.0 RC1

## Resultado consolidado

| Grupo | Aprovados |
|---|---:|
| Motor e progressão | 32/32 |
| Multimídia | 8/8 |
| Aprendizagem | 13/13 |
| QA, robustez, agendamento, dimensionamento e estresse | 10/10 |
| Integridade do pacote | 4/4 |
| Total de testes lógicos, dados e pacote | 67/67 |
| Cenários de integração DOM/Canvas/AudioContext simulados | 5/5 |

A suíte `node tools/run-tests.cjs` executou todos os grupos sem dependências de terceiros. Foram verificadas sintaxe dos scripts, coerência JSON/JS do manifesto e conteúdo bíblico, referências locais, IDs HTML, assinaturas WebP, quadros dos atlas, decodificação e dimensões de todos os 88 assets do manifesto (86 recursos e dois atlas). Os 88 arquivos gráficos e o JSON educativo coincidem byte a byte com a versão anterior.

### Estresse lógico integrado

A simulação determinística percorreu **600,1 segundos virtuais**, 4.494 passos lógicos, 15 rodadas encerradas, 523 frutas coletadas, todos os níveis de 1 a 5 e conclusão dos seis temas da aprendizagem. Foram verificadas invariantes da grade, corpo, obstáculos, fruta e independência das métricas. Este teste acelera o tempo virtual, não representa dez minutos de uso em hardware ou renderização real.

### Robustez e desempenho

- Agendamento deduplicado: um único callback de frame pendente; ausência de loop contínuo após menu, pausa e estudo, confirmada no DOM simulado.
- Fundo e obstáculos em camada estática reutilizada, confirmando ausência de redesenho da imagem de fundo a cada frame em uma cena estável.
- Limite de 1.800.000 pixels por Canvas e DPR máximo 2. As dimensões calculadas foram verificadas em nove tamanhos de referência, incluindo celular, tablet, desktop e paisagem. Essa é uma verificação matemática, não medição visual.
- Manifesto de execução reduzido de 70.331 para 42.770 bytes (aproximadamente 39%); JSON completo permanece editável.
- Loader com cache, timeout, falha imediata, tentativas posteriores, fallback visual e testes de ausência de manifesto.
- Pausa por perda de foco, atraso de frame e redimensionamento; liberação do ponteiro e restauração do Canvas.
- Controle de movimento reduzido, isolamento do plano de fundo do diálogo, Escape em confirmações e configurações, atualização de progresso no menu e preservação do estado após estudo.

### Integridade e privacidade

O arquivo HTML abre localmente sem fetch, servidor, backend, CDN ou bibliotecas externas. Não há autenticação, envio de dados pessoais ou telemetria. Testes de referências indicam que HTML e CSS utilizam caminhos locais; verificação offline em navegador real permanece pendente. O armazenamento local versionado está preservado.

## Limitações de validação e decisão de release

O comando Chromium existia, mas seu binário estava ausente. A instalação de Playwright também não tinha um navegador executável. Não foi possível executar o novo teste real de navegador, inspecionar renderização ou capturar telas. O teste opcional `tests/browser-check.cjs` foi incluído e sua sintaxe verificada, mas permanece não executado. Não se afirma FPS, consumo de memória real ou compatibilidade certificada com Android, iOS ou desktop.

A faixa etária ainda não foi definida e o conteúdo educativo precisa de revisão pastoral/pedagógica. Não foi publicada nenhuma versão. O sufixo RC1 é intencional e representa a candidata tecnicamente preparada, com aceite final condicionado ao checklist TESTE_MANUAL.md.

Os seis temas, o estudo livre, os marcos de descoberta e a separação entre desempenho lúdico e aprendizagem permanecem intactos. Nenhuma conquista representa mérito espiritual.
