/* script.js */
// ============================================================
// JOGO DA VELHA — GALÁXIA NEON
// Vanilla ES6+, tudo encapsulado em IIFE (sem globais).
// ============================================================
(function () {
  'use strict';

  // ------------------------------------------------------------
  // CONSTANTES DE TEMA E DO TABULEIRO
  // ------------------------------------------------------------
  const CORES = {
    azul: '#00f0ff',
    vermelho: '#ff2d55',
    dourado: '#ffd700',
    grade: 'rgba(255, 215, 0, 0.55)',
  };

  // As 8 combinações de vitória: 3 linhas, 3 colunas, 2 diagonais
  const LINHAS_VITORIA = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // linhas
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // colunas
    [0, 4, 8], [2, 4, 6],             // diagonais
  ];

  const HUMANO = 'X';
  const IA = 'O';

  // ------------------------------------------------------------
  // ESTADO DO JOGO
  // ------------------------------------------------------------
  let tabuleiro = Array(9).fill(null); // 9 células: null | 'X' | 'O'
  let fimDeJogo = false;               // bloqueia cliques após vitória/empate
  let vezDaIA = false;                 // ignora cliques enquanto a IA "pensa"
  let linhaVencedora = null;           // índice [a,b,c] da trinca vencedora
  let vencedor = null;                 // 'X' | 'O' | 'empate' | null
  let celulaPressionada = -1;          // feedback visual de toque
  let placar = { jogador: 0, ia: 0, empates: 0 };

  // ------------------------------------------------------------
  // REFERÊNCIAS DE DOM
  // ------------------------------------------------------------
  const canvas = document.getElementById('tabuleiro');
  const ctx = canvas.getContext('2d');
  const elMensagem = document.getElementById('mensagem');
  const elPlacarJogador = document.getElementById('placar-jogador');
  const elPlacarIA = document.getElementById('placar-ia');
  const elPlacarEmpates = document.getElementById('placar-empates');
  const btnNova = document.getElementById('btn-nova');

  // ------------------------------------------------------------
  // ESTRELAS DE FUNDO (geradas via box-shadow, custo baixo)
  // ------------------------------------------------------------
  function gerarEstrelas() {
    const criarCamada = (seletor, qtd, maxTamanho) => {
      const el = document.querySelector(seletor);
      const sombras = [];
      for (let i = 0; i < qtd; i++) {
        const x = Math.floor(Math.random() * 100); // vw
        const y = Math.floor(Math.random() * 100); // vh
        const t = Math.random() < 0.85 ? 1 : 2;    // maioria 1px, poucas 2px
        sombras.push(`${x}vw ${y}vh 0 ${t}px rgba(255,255,255,${(0.4 + Math.random() * 0.6).toFixed(2)})`);
      }
      el.style.boxShadow = sombras.join(', ');
    };
    criarCamada('.stars--lenta', 90, 2);
    criarCamada('.stars--rapida', 50, 1);
  }

  // ------------------------------------------------------------
  // CANVAS: DIMENSÕES COM devicePixelRatio (nitidez em telas HiDPI)
  // ------------------------------------------------------------
  let tamanhoLogico = 0; // lado do tabuleiro em pixels CSS

  function redimensionarCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const larguraCSS = canvas.clientWidth; // largura real renderizada via CSS
    if (larguraCSS === 0) return;

    canvas.width = Math.round(larguraCSS * dpr);
    canvas.height = Math.round(larguraCSS * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // escala lógica para nítidez
    tamanhoLogico = larguraCSS;
    agendarRedesenho();
  }

  // Debounce: evita recalcular a cada pixel de resize
  let timerResize = null;
  window.addEventListener('resize', function () {
    clearTimeout(timerResize);
    timerResize = setTimeout(redimensionarCanvas, 150);
  });

  // ------------------------------------------------------------
  // DESENHO NO CANVAS (redesenha sob demanda via requestAnimationFrame)
  // ------------------------------------------------------------
  let redesenhoPendente = false;

  function agendarRedesenho() {
    if (redesenhoPendente) return;
    redesenhoPendente = true;
    requestAnimationFrame(function () {
      redesenhoPendente = false;
      desenhar();
    });
  }

  function centroCelula(indice) {
    const c = indice % 3;
    const l = Math.floor(indice / 3);
    const cel = tamanhoLogico / 3;
    return { x: c * cel + cel / 2, y: l * cel + cel / 2 };
  }

  function desenharX(cx, cy, raio) {
    ctx.save();
    ctx.strokeStyle = CORES.azul;
    ctx.lineWidth = Math.max(3, raio * 0.22);
    ctx.lineCap = 'round';
    ctx.shadowColor = CORES.azul;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(cx - raio, cy - raio);
    ctx.lineTo(cx + raio, cy + raio);
    ctx.moveTo(cx + raio, cy - raio);
    ctx.lineTo(cx - raio, cy + raio);
    ctx.stroke();
    ctx.restore();
  }

  function desenharO(cx, cy, raio) {
    ctx.save();
    ctx.strokeStyle = CORES.vermelho;
    ctx.lineWidth = Math.max(3, raio * 0.22);
    ctx.shadowColor = CORES.vermelho;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, raio, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function desenharBrilhoCelula(indice, cor) {
    const c = indice % 3;
    const l = Math.floor(indice / 3);
    const cel = tamanhoLogico / 3;
    ctx.save();
    ctx.fillStyle = cor;
    ctx.fillRect(c * cel + 3, l * cel + 3, cel - 6, cel - 6);
    ctx.restore();
  }

  function desenharGrade() {
    const t = tamanhoLogico;
    const passo = t / 3;
    ctx.save();
    ctx.strokeStyle = CORES.grade;
    ctx.lineWidth = 2;
    ctx.shadowColor = CORES.dourado;
    ctx.shadowBlur = 8;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(passo * i, t * 0.06);
      ctx.lineTo(passo * i, t * 0.94);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(t * 0.06, passo * i);
      ctx.lineTo(t * 0.94, passo * i);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Linha vencedora com brilho pulsante (alpha varia com o tempo)
  function desenharLinhaVencedora(alphaPulso) {
    if (!linhaVencedora) return;
    const inicio = centroCelula(linhaVencedora[0]);
    const fim = centroCelula(linhaVencedora[2]);
    ctx.save();
    ctx.strokeStyle = CORES.dourado;
    ctx.globalAlpha = 0.55 + 0.45 * alphaPulso;
    ctx.lineWidth = Math.max(5, tamanhoLogico * 0.02);
    ctx.lineCap = 'round';
    ctx.shadowColor = CORES.dourado;
    ctx.shadowBlur = 18 + 14 * alphaPulso;
    ctx.beginPath();
    ctx.moveTo(inicio.x, inicio.y);
    ctx.lineTo(fim.x, fim.y);
    ctx.stroke();
    ctx.restore();
  }

  function desenhar() {
    if (tamanhoLogico === 0) return;
    ctx.clearRect(0, 0, tamanhoLogico, tamanhoLogico);
    desenharGrade();

    // Feedback de célula pressionada (toque/clique)
    if (celulaPressionada >= 0 && tabuleiro[celulaPressionada] === null && !fimDeJogo) {
      desenharBrilhoCelula(celulaPressionada, 'rgba(0, 240, 255, 0.12)');
    }

    // Peças
    for (let i = 0; i < 9; i++) {
      if (tabuleiro[i] === null) continue;
      const { x, y } = centroCelula(i);
      const raio = tamanhoLogico / 3 * 0.26;
      if (tabuleiro[i] === HUMANO) desenharX(x, y, raio);
      else desenharO(x, y, raio);
    }

    // Linha vencedora (pulso controlado pelo loop de animação)
    if (linhaVencedora) {
      const pulso = 0.5 + 0.5 * Math.sin(performance.now() / 300);
      desenharLinhaVencedora(pulso);
    }
  }

  // Loop de animação ativo SOMENTE quando há linha vencedora (brilho pulsante).
  // Fora isso, o redesenho acontece apenas sob demanda (sem loop ocioso).
  let animacaoAtiva = false;

  function iniciarAnimacaoVitoria() {
    if (animacaoAtiva) return;
    animacaoAtiva = true;
    (function loop() {
      if (!animacaoAtiva) return; // para quando a partida reinicia
      desenhar();
      requestAnimationFrame(loop);
    })();
  }

  function pararAnimacaoVitoria() {
    animacaoAtiva = false;
  }

  // ------------------------------------------------------------
  // DETECÇÃO DE VITÓRIA / EMPATE
  // ------------------------------------------------------------
  function avaliarTabuleiro(board) {
    for (const linha of LINHAS_VITORIA) {
      const [a, b, c] = linha;
      if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
        return { vencedor: board[a], linha };
      }
    }
    if (board.every((v) => v !== null)) {
      return { vencedor: 'empate', linha: null };
    }
    return { vencedor: null, linha: null };
  }

  // ------------------------------------------------------------
  // IA: MINIMAX COM PODA ALFA-BETA
  //
  // - A IA ('O') é a maximizadora; o humano ('X') é o minimizador.
  // - Pontuação favorece vitórias rápidas e penaliza vitórias tardias:
  //     vitória da IA: 10 - profundidade
  //     vitória humana: profundidade - 10
  //     empate: 0
  // - A poda alfa-beta descarta ramos que não podem alterar o resultado,
  //   tornando a busca instantânea no tabuleiro 3x3.
  // ------------------------------------------------------------
  function minimax(board, jogador, alfa, beta, profundidade) {
    const resultado = avaliarTabuleiro(board);

    if (resultado.vencedor === IA) return 10 - profundidade;
    if (resultado.vencedor === HUMANO) return profundidade - 10;
    if (resultado.vencedor === 'empate') return 0;

    if (jogador === IA) {
      // Nodo maximizador (IA tenta maximizar)
      let melhor = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] !== null) continue;
        board[i] = IA;
        melhor = Math.max(melhor, minimax(board, HUMANO, alfa, beta, profundidade + 1));
        board[i] = null;
        alfa = Math.max(alfa, melhor);
        if (beta <= alfa) break; // poda beta: o humano nunca deixará este ramo acontecer
      }
      return melhor;
    } else {
      // Nodo minimizador (humano tenta minimizar o score da IA)
      let pior = Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] !== null) continue;
        board[i] = HUMANO;
        pior = Math.min(pior, minimax(board, IA, alfa, beta, profundidade + 1));
        board[i] = null;
        beta = Math.min(beta, pior);
        if (beta <= alfa) break; // poda alfa: a IA nunca escolherá este ramo
      }
      return pior;
    }
  }

  // Escolhe o lance da IA com "justiça controlada":
  // - Nunca ignora a própria vitória imediata.
  // - Nunca permite lance que entregue vitória imediata ao adversário.
  // - ~20% de chance de jogar um lance alternativo seguro (não ótimo).
  function escolherLanceIA() {
    const livres = [];
    for (let i = 0; i < 9; i++) if (tabuleiro[i] === null) livres.push(i);
    if (livres.length === 0) return -1;

    // Avalia cada lance raiz com minimax completo
    const avaliados = livres.map((m) => {
      tabuleiro[m] = IA;
      const score = minimax(tabuleiro, HUMANO, -Infinity, Infinity, 1);
      tabuleiro[m] = null;
      return { lance: m, score };
    });

    const melhorScore = Math.max(...avaliados.map((a) => a.score));

    // 1) Vitória imediata disponível (score = 10 - 1 = 9): sempre jogar
    if (melhorScore === 9) {
      return avaliados.find((a) => a.score === 9).lance;
    }

    // 2) Lances "seguros": score >= 0 (não entrega vitória ao humano)
    const seguros = avaliados.filter((a) => a.score >= 0);

    // 3) Aleatoriedade controlada (~20%) entre lances seguros
    if (seguros.length > 1 && Math.random() < 0.2) {
      return seguros[Math.floor(Math.random() * seguros.length)].lance;
    }

    // 4) Lance ótimo (pode haver empates técnicos; escolhe o primeiro ótimo)
    return avaliados.find((a) => a.score === melhorScore).lance;
  }

  // ------------------------------------------------------------
  // FLUXO DE JOGO
  // ------------------------------------------------------------
  function atualizarPlacar() {
    elPlacarJogador.textContent = String(placar.jogador);
    elPlacarIA.textContent = String(placar.ia);
    elPlacarEmpates.textContent = String(placar.empates);
  }

  function finalizarPartida(resultado) {
    fimDeJogo = true;
    vezDaIA = false;
    linhaVencedora = resultado.linha;
    vencedor = resultado.vencedor;

    if (resultado.vencedor === HUMANO) {
      placar.jogador++;
      elMensagem.textContent = 'Vitória do Lado Azul!';
    } else if (resultado.vencedor === IA) {
      placar.ia++;
      elMensagem.textContent = 'A IA Venceu!';
    } else {
      placar.empates++;
      elMensagem.textContent = 'Empate!';
    }

    atualizarPlacar();
    if (linhaVencedora) iniciarAnimacaoVitoria(); // pulso dourado ativo
    else agendarRedesenho();
  }

  function jogadaHumano(indice) {
    // Validação: índices válidos, célula livre, jogo ativo, vez do humano
    if (fimDeJogo || vezDaIA) return;
    if (!Number.isInteger(indice) || indice < 0 || indice > 8) return;
    if (tabuleiro[indice] !== null) return;

    tabuleiro[indice] = HUMANO;
    celulaPressionada = -1;

    const resultado = avaliarTabuleiro(tabuleiro);
    if (resultado.vencedor) {
      finalizarPartida(resultado);
      return;
    }

    // Vez da IA com atraso artificial (300–600 ms) sem travar a interface
    vezDaIA = true;
    elMensagem.textContent = 'A IA Sombria está calculando...';
    agendarRedesenho();

    const atraso = 300 + Math.random() * 300;
    setTimeout(function () {
      if (fimDeJogo) return; // proteção: partida reiniciada durante o atraso
      const lance = escolherLanceIA();
      if (lance === -1) return;
      tabuleiro[lance] = IA;
      vezDaIA = false;

      const res = avaliarTabuleiro(tabuleiro);
      if (res.vencedor) {
        finalizarPartida(res);
      } else {
        elMensagem.textContent = 'Sua vez, Jedi. Clique em uma célula.';
        agendarRedesenho();
      }
    }, atraso);
  }

  function novaPartida() {
    tabuleiro = Array(9).fill(null);
    fimDeJogo = false;
    vezDaIA = false;
    linhaVencedora = null;
    vencedor = null;
    celulaPressionada = -1;
    pararAnimacaoVitoria();
    elMensagem.textContent = 'Sua vez, Jedi. Clique em uma célula.';
    agendarRedesenho();
  }

  // ------------------------------------------------------------
  // ENTRADA: POINTER EVENTS (unifica mouse e toque)
  // ------------------------------------------------------------
  function indicePeloPonto(evento) {
    const ret = canvas.getBoundingClientRect();
    const x = evento.clientX - ret.left;
    const y = evento.clientY - ret.top;
    const cel = ret.width / 3;
    const coluna = Math.floor(x / cel);
    const linha = Math.floor(y / cel);
    // Ignora cliques fora do tabuleiro (bordas arredondadas/margens)
    if (coluna < 0 || coluna > 2 || linha < 0 || linha > 2) return -1;
    return linha * 3 + coluna;
  }

  canvas.addEventListener('pointerdown', function (evento) {
    evento.preventDefault(); // evita seleção/scroll acidental
    const indice = indicePeloPonto(evento);
    if (indice === -1) return;
    celulaPressionada = indice; // feedback visual de toque
    agendarRedesenho();
    jogadaHumano(indice);
  });

  canvas.addEventListener('pointerup', function () {
    if (celulaPressionada !== -1) {
      celulaPressionada = -1;
      agendarRedesenho();
    }
  });

  canvas.addEventListener('pointercancel', function () {
    celulaPressionada = -1;
    agendarRedesenho();
  });

  btnNova.addEventListener('click', novaPartida);

  // ------------------------------------------------------------
  // INICIALIZAÇÃO
  // ------------------------------------------------------------
  gerarEstrelas();
  redimensionarCanvas();
  atualizarPlacar();
})();
