// script.js — Lógica do Jogo da Velha (Galáxia Neon): Canvas, IA minimax e interação.
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constantes
  // ---------------------------------------------------------------------------

  // As 8 combinações de vitória: 3 linhas, 3 colunas e 2 diagonais (índices 0-8).
  const LINHAS_VITORIA = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // linhas
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // colunas
    [0, 4, 8], [2, 4, 6],             // diagonais
  ];

  const CORES = {
    azul: '#00f0ff',
    vermelho: '#ff2d55',
    dourado: '#ffd700',
    grade: 'rgba(0, 240, 255, 0.55)',
  };

  // ---------------------------------------------------------------------------
  // Referências de DOM e estado do jogo
  // ---------------------------------------------------------------------------

  const canvas = document.getElementById('tabuleiro');
  const ctx = canvas.getContext('2d');
  const mensagemEl = document.getElementById('mensagem');
  const botaoNova = document.getElementById('nova-partida');
  const elJogador = document.getElementById('pontos-jogador');
  const elIa = document.getElementById('pontos-ia');
  const elEmpate = document.getElementById('pontos-empate');

  const estado = {
    tabuleiro: Array(9).fill(null), // 'X' | 'O' | null
    fim: false,          // partida encerrada? (bloqueia cliques)
    linhaVencedora: null, // array com os 3 índices vencedores (ou null)
    pulsando: false,      // animação de brilho da linha vencedora ativa?
    iaPensando: false,    // IA aguardando o atraso artificial?
  };

  // Placar da sessão (em memória; não precisa de persistência entre recargas).
  const placar = { jogador: 0, ia: 0, empates: 0 };

  // Flash visual da célula tocada (feedback tátil), com timestamp de expiração.
  let flash = { indice: -1, ate: 0 };

  // ---------------------------------------------------------------------------
  // Utilidades de regra do jogo
  // ---------------------------------------------------------------------------

  /**
   * Verifica o resultado de um tabuleiro.
   * @returns {'X'|'O'|'EMPATE'|null} null = partida em andamento.
   */
  function verificarResultado(tab) {
    for (const linha of LINHAS_VITORIA) {
      const [a, b, c] = linha;
      if (tab[a] && tab[a] === tab[b] && tab[a] === tab[c]) {
        return { vencedor: tab[a], linha };
      }
    }
    if (tab.every((v) => v !== null)) return { vencedor: 'EMPATE', linha: null };
    return null;
  }

  /** Índices das células vazias. */
  function celulasVazias(tab) {
    const v = [];
    for (let i = 0; i < 9; i++) if (tab[i] === null) v.push(i);
    return v;
  }

  // ---------------------------------------------------------------------------
  // IA: minimax com poda alfa-beta
  // ---------------------------------------------------------------------------

  /**
   * Minimax com poda alfa-beta.
   * Pontos de vista: 'O' (IA) maximiza, 'X' (jogador) minimiza.
   * `profundidade` é somada/subtraída para que vitórias mais rápidas
   * valham mais que vitórias tardias (e derrotas tardias sejam preferidas).
   */
  function minimax(tab, jogador, alfa, beta, profundidade) {
    const res = verificarResultado(tab);
    if (res) {
      if (res.vencedor === 'O') return 10 - profundidade; // IA venceu
      if (res.vencedor === 'X') return profundidade - 10; // jogador venceu
      return 0; // empate
    }

    if (jogador === 'O') {
      // Camada MAX (IA): busca o maior valor possível.
      let melhor = -Infinity;
      for (const i of celulasVazias(tab)) {
        tab[i] = 'O';
        melhor = Math.max(melhor, minimax(tab, 'X', alfa, beta, profundidade + 1));
        tab[i] = null;
        alfa = Math.max(alfa, melhor);
        if (beta <= alfa) break; // poda beta: o jogador nunca deixará chegar aqui
      }
      return melhor;
    }

    // Camada MIN (jogador): busca o menor valor possível.
    let pior = Infinity;
    for (const i of celulasVazias(tab)) {
      tab[i] = 'X';
      pior = Math.min(pior, minimax(tab, 'O', alfa, beta, profundidade + 1));
      tab[i] = null;
      beta = Math.min(beta, pior);
      if (beta <= alfa) break; // poda alfa: a IA nunca deixará chegar aqui
    }
    return pior;
  }

  /**
   * Escolhe o lance da IA com "justiça" controlada:
   * 1. Sempre toma vitória imediata própria (se existir).
   * 2. Sempre bloqueia vitória imediata do adversário (se existir).
   * 3. Com ~20% de chance, joga um lance alternativo válido (falha proposital).
   * 4. Caso contrário, joga o lance ótimo segundo o minimax.
   */
  function escolherLanceIA() {
    const vazias = celulasVazias(estado.tabuleiro);
    if (vazias.length === 0) return -1;

    // 1) Vitória própria imediata (não pode ser ignorada).
    for (const i of vazias) {
      estado.tabuleiro[i] = 'O';
      const ganho = verificarResultado(estado.tabuleiro);
      estado.tabuleiro[i] = null;
      if (ganho && ganho.vencedor === 'O') return i;
    }

    // 2) Bloqueio de vitória imediata do adversário (não pode ser ignorado).
    for (const i of vazias) {
      estado.tabuleiro[i] = 'X';
      const perigo = verificarResultado(estado.tabuleiro);
      estado.tabuleiro[i] = null;
      if (perigo && perigo.vencedor === 'X') return i;
    }

    // 3) Aleatoriedade controlada (~20%) para dificultar leitura sem ser injusto.
    if (Math.random() < 0.2) {
      return vazias[Math.floor(Math.random() * vazias.length)];
    }

    // 4) Lance ótimo via minimax com poda alfa-beta.
    let melhorValor = -Infinity;
    let melhorLance = vazias[0];
    for (const i of vazias) {
      estado.tabuleiro[i] = 'O';
      const valor = minimax(estado.tabuleiro, 'X', -Infinity, Infinity, 1);
      estado.tabuleiro[i] = null;
      if (valor > melhorValor) {
        melhorValor = valor;
        melhorLance = i;
      }
    }
    return melhorLance;
  }

  /** Agenda a jogada da IA com atraso artificial (300–600 ms) sem travar a UI. */
  function jogadaIA() {
    estado.iaPensando = true;
    setMensagem('A IA está calculando…', '');
    const atraso = 300 + Math.random() * 300;
    setTimeout(() => {
      estado.iaPensando = false;
      const lance = escolherLanceIA();
      if (lance < 0) return; // segurança: não deve ocorrer
      estado.tabuleiro[lance] = 'O';
      processarFim();
      if (!estado.fim) setMensagem('Sua vez, Jedi!', '');
      desenhar(performance.now());
    }, atraso);
  }

  // ---------------------------------------------------------------------------
  // Fluxo da partida
  // ---------------------------------------------------------------------------

  function setMensagem(texto, cls) {
    mensagemEl.textContent = texto;
    mensagemEl.className = 'mensagem' + (cls ? ' ' + cls : '');
  }

  function atualizarPlacar() {
    elJogador.textContent = String(placar.jogador);
    elIa.textContent = String(placar.ia);
    elEmpate.textContent = String(placar.empates);
  }

  /** Checa vitória/empate após cada jogada; encerra a partida se necessário. */
  function processarFim() {
    const res = verificarResultado(estado.tabuleiro);
    if (!res) return;

    estado.fim = true;
    estado.linhaVencedora = res.linha;

    if (res.vencedor === 'EMPATE') {
      placar.empates++;
      setMensagem('Empate!', 'mensagem-empate');
      estado.linhaVencedora = null;
      estado.pulsando = false;
    } else if (res.vencedor === 'X') {
      placar.jogador++;
      setMensagem('Vitória do Lado Azul!', '');
      estado.pulsando = true; // ativa brilho pulsante (loop rAF apenas agora)
    } else {
      placar.ia++;
      setMensagem('A IA Venceu!', 'mensagem-ia');
      estado.pulsando = true;
    }
    atualizarPlacar();
  }

  /** Reinicia o tabuleiro sem recarregar a página. */
  function novaPartida() {
    estado.tabuleiro.fill(null);
    estado.fim = false;
    estado.linhaVencedora = null;
    estado.pulsando = false;
    estado.iaPensando = false;
    flash = { indice: -1, ate: 0 };
    setMensagem('Sua vez, Jedi! Clique em uma célula.', '');
    desenhar(performance.now());
  }

  /** Jogada do jogador (X), com validações de índice/turno/célula ocupada. */
  function jogadaJogador(indice) {
    if (estado.fim || estado.iaPensando) return;
    if (!Number.isInteger(indice) || indice < 0 || indice > 8) return;
    if (estado.tabuleiro[indice] !== null) return;

    estado.tabuleiro[indice] = 'X';
    processarFim();
    if (!estado.fim) jogadaIA();
    desenhar(performance.now());
  }

  // ---------------------------------------------------------------------------
  // Canvas: dimensionamento (devicePixelRatio) e desenho sob demanda
  // ---------------------------------------------------------------------------

  let ladoCss = 0; // lado do tabuleiro em pixels CSS

  /**
   * Ajusta o backing store do Canvas ao tamanho CSS atual, usando
   * devicePixelRatio para nitidez em telas de alta densidade.
   */
  function ajustarCanvas() {
    const ret = canvas.getBoundingClientRect();
    ladoCss = Math.max(180, Math.min(ret.width, ret.height));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(ladoCss * dpr);
    canvas.height = Math.round(ladoCss * dpr);
    // Escala do contexto para trabalhar em coordenadas CSS.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    desenhar(performance.now());
  }

  /** Desenha uma marca 'X' neon. */
  function desenharX(cx, cy, r) {
    ctx.strokeStyle = CORES.azul;
    ctx.shadowColor = CORES.azul;
    ctx.shadowBlur = 14;
    ctx.lineWidth = Math.max(3, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  /** Desenha uma marca 'O' neon. */
  function desenharO(cx, cy, r) {
    ctx.strokeStyle = CORES.vermelho;
    ctx.shadowColor = CORES.vermelho;
    ctx.shadowBlur = 14;
    ctx.lineWidth = Math.max(3, r * 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  /**
   * Renderiza o tabuleiro. É chamada sob demanda (jogadas, resize, fim de jogo).
   * O único loop contínuo de rAF acontece quando há linha vencedora pulsando
   * (estado.pulsando), encerrando assim que a partida reinicia — sem CPU ociosa.
   */
  function desenhar(t) {
    if (ladoCss <= 0) return;
    const c = ladoCss / 3; // lado de cada célula
    const agora = t || performance.now();

    ctx.clearRect(0, 0, ladoCss, ladoCss);

    // Grade neon (2 linhas verticais + 2 horizontais).
    ctx.strokeStyle = CORES.grade;
    ctx.shadowColor = CORES.azul;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i++) {
      const p = c * i;
      ctx.beginPath();
      ctx.moveTo(p, c * 0.12);
      ctx.lineTo(p, c * 2.88);
      ctx.moveTo(c * 0.12, p);
      ctx.lineTo(c * 2.88, p);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Marcas (X e O) e flash da célula tocada.
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const lin = Math.floor(i / 3);
      const cx = c * col + c / 2;
      const cy = c * lin + c / 2;

      if (flash.indice === i && agora < flash.ate) {
        // Feedback visual dourado no toque (desaparece sozinho após 250 ms).
        ctx.fillStyle = 'rgba(255, 215, 0, 0.18)';
        ctx.fillRect(c * col + 3, c * lin + 3, c - 6, c - 6);
      }

      const valor = estado.tabuleiro[i];
      if (valor === 'X') desenharX(cx, cy, c * 0.26);
      else if (valor === 'O') desenharO(cx, cy, c * 0.26);
    }

    // Linha vencedora dourada com brilho pulsante (alpha senoidal).
    if (estado.linhaVencedora) {
      const pulso = 0.6 + 0.4 * Math.sin(agora / 180);
      const [a, , z] = estado.linhaVencedora;
      const centro = (idx) => ({
        x: c * (idx % 3) + c / 2,
        y: c * Math.floor(idx / 3) + c / 2,
      });
      const pa = centro(a);
      const pz = centro(z);
      ctx.strokeStyle = CORES.dourado;
      ctx.shadowColor = CORES.dourado;
      ctx.shadowBlur = 18 * pulso;
      ctx.globalAlpha = pulso;
      ctx.lineWidth = Math.max(4, c * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pz.x, pz.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    // Mantém o loop de animação apenas enquanto a linha vencedora pulsa.
    if (estado.pulsando) requestAnimationFrame(desenhar);
  }

  // ---------------------------------------------------------------------------
  // Eventos: Pointer Events (mouse + toque unificados) e resize com debounce
  // ---------------------------------------------------------------------------

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // evita seleção de texto/scroll acidental
    const ret = canvas.getBoundingClientRect();
    // Converte coordenadas do ponteiro para o índice da célula (0-8).
    const coluna = Math.floor(((e.clientX - ret.left) / ret.width) * 3);
    const linha = Math.floor(((e.clientY - ret.top) / ret.height) * 3);
    if (coluna < 0 || coluna > 2 || linha < 0 || linha > 2) return; // clique fora
    const indice = linha * 3 + coluna;

    if (!estado.fim && !estado.iaPensando && estado.tabuleiro[indice] === null) {
      // Flash de feedback no toque (expira em 250 ms; redesenha ao expirar).
      flash = { indice, ate: performance.now() + 250 };
      setTimeout(() => {
        if (flash.indice === indice) flash = { indice: -1, ate: 0 };
        desenhar(performance.now());
      }, 260);
    }

    jogadaJogador(indice);
  });

  botaoNova.addEventListener('click', novaPartida);

  // Resize com debounce de 150 ms para reposicionar/redesenhar sem excesso.
  let timerResize = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timerResize);
    timerResize = setTimeout(ajustarCanvas, 150);
  });

  // ---------------------------------------------------------------------------
  // Inicialização
  // ---------------------------------------------------------------------------
  novaPartida();
  ajustarCanvas();
})();
