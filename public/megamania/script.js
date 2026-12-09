/* ===== Pesadelo Orbital — script.js ===== */
(() => {
  'use strict';

  // ===== CONST =====
  const LARGURA = 800, ALTURA = 600;
  const PASSO = 1 / 60;
  const MAX_PASSOS_QUADRO = 5;
  const NAVE_Y = 560, NAVE_VEL = 320;
  const NAVE_LARG = 44, NAVE_ALT = 30;
  const MISSIL_VEL_RAPIDO = 900, MISSIL_VEL_LENTO = 450;
  const MISSIL_COMP = 18, RASTRO_COMP = 40;
  const ENERGIA_MAX = 80;
  const ENERGIA_CONSUMO = 2;          // unidades por segundo de jogo ativo
  const ENERGIA_BAIXA = 20;
  const RESERVAS_INICIAIS = 3, RESERVAS_MAX = 6;
  const MARCO_PONTOS = 10000, PLACAR_MAX = 999999;
  const PONTOS_CICLO2 = 90;
  const ENTRADA_ONDA = 0.8;
  const INVULNERAVEL_RETORNO = 1.5;
  const EXPLOSAO_DURACAO = 1.0;
  const RECARGA_DURACAO = 1.6;
  const TIRO_INIMIGO_VEL = 260, TIRO_INIMIGO_VEL_MAX = 380;
  const TIROS_INIMIGOS_TETO = 5;
  const FATOR_CICLO = 0.12, FATOR_CICLO_MAX = 1.6;
  const MARGEM = 40;                  // margem do wrap fora do campo
  const LIMITE_RECUO = 250;           // inimigos abaixo disto recuam após perda
  const RECUO = 400;

  const parametros = new URLSearchParams(window.location.search);
  const DEBUG = parametros.has('debug');
  const TESTE = parametros.has('teste');
  const movimentoReduzido = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const particulasMax = () => (movimentoReduzido.matches ? 60 : 160);

  const PALETAS = [
    { nome: 'magenta', base: '#e03ad8', claro: '#ff9cf6', escuro: '#5e0f59' },
    { nome: 'verde', base: '#3dff8a', claro: '#c2ffdb', escuro: '#0d6b37' },
    { nome: 'dourado', base: '#e9b949', claro: '#fff0b8', escuro: '#7a5410' }
  ];

  const CORES = {
    fundo: '#05060d',
    cascoClaro: '#8fb4ff',
    casco: '#4a78c8',
    cascoEscuro: '#1b2f63',
    propulsor: '#33e6ff',
    tiroJogador: '#ff2a2a',
    tiroJogadorNucleo: '#ffd0d0',
    tiroInimigo: '#3d8bff',
    tiroInimigoNucleo: '#cfe4ff',
    chamaInimigo: '#ffb347',
    energia: '#f5c232',
    pontos: '#4fd8ff',
    texto: '#e8edf7'
  };

  const ONDAS = [
    { tipo: 'torradeira', pts: 20, qtd: 18, padrao: 'fileiras', tirosMax: 2, cad: 1.6, w: 34, h: 26, cores: [2] },
    { tipo: 'pato', pts: 30, qtd: 12, padrao: 'oscilaDesce', tirosMax: 2, cad: 1.4, w: 32, h: 28, cores: [2, 0] },
    { tipo: 'guardaChuva', pts: 40, qtd: 15, padrao: 'cruzaOnda', tirosMax: 3, cad: 1.2, w: 36, h: 30, cores: [0] },
    { tipo: 'despertador', pts: 50, qtd: 12, padrao: 'zigueZague', tirosMax: 3, cad: 1.2, w: 32, h: 32, cores: [1] },
    { tipo: 'cacto', pts: 60, qtd: 15, padrao: 'cruzaOnda', tirosMax: 4, cad: 0.8, w: 20, h: 28, cores: [1] },
    { tipo: 'xicara', pts: 70, qtd: 12, padrao: 'colunas', tirosMax: 3, cad: 1.1, w: 34, h: 26, cores: [2] },
    { tipo: 'meia', pts: 80, qtd: 15, padrao: 'ondaVertical', tirosMax: 4, cad: 1.0, w: 28, h: 32, cores: [0] },
    { tipo: 'abacaxi', pts: 90, qtd: 10, padrao: 'queda', tirosMax: 3, cad: 1.2, w: 28, h: 36, cores: [2, 1] }
  ];

  const TEXTOS = {
    vez: (n) => `Vez do Jogador ${n}`,
    onda: (o, c) => `Onda ${String(o + 1).padStart(2, '0')} · Ciclo ${c}`,
    vitoria: (n) => `Vitória do Jogador ${n}!`,
    empate: 'Empate!',
    resultado1p: 'Sua pontuação final',
    bonus: (b) => `Bônus +${b}`,
    naveExtra: '+1 nave',
    somLigado: 'Som ligado',
    somDesligado: 'Som desligado',
    reservas: (n) => `Naves de reserva: ${n}`
  };

  // ===== DOM =====
  const $ = (id) => document.getElementById(id);
  const el = {
    jogo: $('jogo'),
    campo: $('campo'),
    areaCampo: document.querySelector('.area-campo'),
    telaInicial: $('tela-inicial'),
    form: $('form-modo'),
    btnJogar: $('btn-jogar'),
    lentoJ1: $('lento-j1'),
    lentoJ2: $('lento-j2'),
    opcaoLentoJ2: $('opcao-lento-j2'),
    avisoSuporte: $('aviso-suporte'),
    telaPausa: $('tela-pausa'),
    btnContinuar: $('btn-continuar'),
    btnReiniciar: $('btn-reiniciar'),
    telaVez: $('tela-vez'),
    textoVez: $('texto-vez'),
    btnConfirmarVez: $('btn-confirmar-vez'),
    telaMaximo: $('tela-maximo'),
    textoMaximo: $('texto-maximo'),
    btnMaximoOk: $('btn-maximo-ok'),
    telaFim: $('tela-fim'),
    resultadoJ1: $('resultado-j1'),
    resultadoJ2: $('resultado-j2'),
    blocoResultadoJ2: $('bloco-resultado-j2'),
    textoVencedor: $('texto-vencedor'),
    btnJogarNovamente: $('btn-jogar-novamente'),
    barraEnergia: $('barra-energia'),
    barraEnergiaPreenchida: $('barra-energia-preenchida'),
    valorEnergia: $('valor-energia'),
    valorPontos: $('valor-pontos'),
    reservas: $('reservas'),
    rotuloJogador: $('rotulo-jogador'),
    valorOnda: $('valor-onda'),
    valorCiclo: $('valor-ciclo'),
    btnPausa: $('btn-pausa'),
    botoesSom: Array.from(document.querySelectorAll('.btn-som')),
    toqueEsq: $('toque-esq'),
    toqueDir: $('toque-dir'),
    toqueTiro: $('toque-tiro')
  };

  const ctx = el.campo.getContext ? el.campo.getContext('2d') : null;

  // ===== ESTADO =====
  const partida = {
    modoGuiado: true,
    doisJogadores: false,
    ativo: 0,
    jogadores: [],
    tela: 'menu',
    fase: 'entrada',
    tFase: 0,
    duracaoFase: ENTRADA_ONDA,
    nave: { x: LARGURA / 2, incl: 0 },
    missil: null,
    tirosInimigos: [],
    tTiro: 1,
    particulas: [],
    popups: [],
    estrelas: [],
    banner: null,
    maximoPendente: false,
    tVez: 0,
    tv: 0 // tempo visual (congela na pausa)
  };

  const cmd = { esq: false, dir: false, tiro: false, tiroSolto: true, tiroPendente: false };
  const limpadoresToque = [];
  let entradaLigada = false;
  let rafId = 0;
  let quadrosContados = 0;
  let fps = 0;
  let tFps = 0;

  const view = { dpr: 1, escala: 1, offX: 0, offY: 0, cw: 0, ch: 0 };

  function atual() {
    return partida.jogadores[partida.ativo];
  }

  function novoJogador(id, lento) {
    return {
      id,
      pontos: 0,
      reservas: RESERVAS_INICIAIS,
      energia: ENERGIA_MAX,
      onda: 0,
      ciclo: 1,
      ultimoMarco: 0,
      missilLento: !!lento,
      inimigos: [],
      encerrado: false,
      maximo: false,
      tOnda: 0,
      avisoBaixa: false
    };
  }

  // ===== REGRAS PURAS =====
  function valorAlvo(ondaIdx, ciclo) {
    return ciclo > 1 ? PONTOS_CICLO2 : ONDAS[ondaIdx].pts;
  }

  function calcularBonus(energia, ondaIdx, ciclo) {
    return Math.floor(Math.max(0, energia)) * valorAlvo(ondaIdx, ciclo);
  }

  function fatorCiclo(ciclo) {
    return Math.min(1 + FATOR_CICLO * (ciclo - 1), FATOR_CICLO_MAX);
  }

  /** Soma pontos com teto, concede reservas por marco (cada marco uma única vez). */
  function somarPontos(jog, pts) {
    const novo = Math.min(jog.pontos + pts, PLACAR_MAX);
    jog.pontos = novo;
    let extras = 0;
    while (Math.floor(novo / MARCO_PONTOS) > jog.ultimoMarco) {
      jog.ultimoMarco++;
      if (jog.reservas < RESERVAS_MAX) {
        jog.reservas++;
        extras++;
      }
    }
    let maximo = false;
    if (novo >= PLACAR_MAX && !jog.maximo) {
      jog.maximo = true;
      maximo = true;
    }
    return { extras, maximo };
  }

  function wrapX(x) {
    const L = LARGURA + 2 * MARGEM;
    return (((x + MARGEM) % L) + L) % L - MARGEM;
  }

  /** Wrap orbital da base do inimigo. Retorna true se reapareceu pelo topo. */
  function aplicarWrap(ini) {
    ini.bx = wrapX(ini.bx);
    if (ini.by > ALTURA + MARGEM) {
      ini.by -= ALTURA + 2 * MARGEM;
      return true;
    }
    return false;
  }

  function multHorizontal(t, ciclo) {
    if (ciclo < 2) return 1;
    const f = t % 2.5;
    if (f < 0.4) return 0;
    if (f < 1.0) return 1.8;
    return 1;
  }

  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ===== ONDAS =====
  function criarOnda(jog, rand = Math.random) {
    const def = ONDAS[jog.onda];
    const c = jog.ciclo;
    const k = fatorCiclo(c);
    const lista = [];
    const cor = (i) => PALETAS[(def.cores[i % def.cores.length] + c - 1) % 3];
    const add = (bx, by, i, extra) => {
      lista.push(Object.assign({
        id: lista.length,
        tipo: def.tipo,
        padrao: def.padrao,
        w: def.w,
        h: def.h,
        bx,
        by,
        x: wrapX(bx),
        y: by,
        fase: rand() * Math.PI * 2,
        giro: rand() * Math.PI * 2,
        col: 0,
        vx: 0,
        incl: 0,
        vapor: 0,
        vivo: true,
        cor: cor(i)
      }, extra || {}));
    };
    const faixa = LARGURA + 2 * MARGEM;

    switch (def.padrao) {
      case 'fileiras':
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 6; i++) add(i * (faixa / 6) + r * 49, 60 + r * 58, r);
        }
        break;
      case 'oscilaDesce':
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 4; i++) add(100 + i * 200 + (r % 2) * 100, 50 + r * 65, r);
        }
        break;
      case 'cruzaOnda':
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 5; i++) add(i * (faixa / 5) + r * 58, 60 + r * 55, r);
        }
        break;
      case 'zigueZague':
        for (let g = 0; g < 4; g++) {
          for (let m = 0; m < 3; m++) add(60 + g * 220, 40 + m * 45 + (g % 2) * 30, g);
        }
        break;
      case 'colunas':
        for (let l = 0; l < 3; l++) {
          for (let r = 0; r < 4; r++) add(200 + l * 200, 40 + r * 80 + l * 40, r, { col: l });
        }
        break;
      case 'ondaVertical':
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 5; i++) {
            const bx = i * (faixa / 5) + r * 58;
            add(bx, 130 + r * 55, r, { fase: bx * 0.012 + r * 0.6 });
          }
        }
        break;
      case 'queda': {
        const ordem = Array.from({ length: def.qtd }, (_, i) => i).sort(() => rand() - 0.5);
        for (let i = 0; i < def.qtd; i++) {
          const vx = c > 1 ? (rand() < 0.5 ? -1 : 1) * (40 + 60 * (k - 1)) : 0;
          add(60 + i * 72 + rand() * 20, -40 - ordem[i] * 58, i, { vx });
        }
        break;
      }
    }
    jog.inimigos = lista;
    jog.tOnda = 0;
    jog.deslocColunas = 0;
    jog.avisoBaixa = false;
  }

  function novoXQueda(jog, ini, rand = Math.random) {
    let x = 60 + rand() * 680;
    for (let tent = 0; tent < 8; tent++) {
      const perto = jog.inimigos.some((o) => o !== ini && o.vivo && Math.abs(o.bx - x) < 60 && o.by < 120);
      if (!perto) break;
      x = 60 + rand() * 680;
    }
    return x;
  }

  function moverInimigos(jog, h) {
    const def = ONDAS[jog.onda];
    const c = jog.ciclo;
    const k = fatorCiclo(c);
    jog.tOnda += h;
    const t = jog.tOnda;
    const mult = multHorizontal(t, c);

    // colunas: deslocamento do grupo segue 0, +1, 0, -1
    let colA = 0, colB = 0, progCol = 1;
    if (def.padrao === 'colunas') {
      const intervalo = c > 1 ? Math.max(1.2, 3 - 0.4 * (c - 1)) : 3;
      const n = Math.floor(t / intervalo);
      const seq = [0, 1, 0, -1];
      colB = seq[n % 4];
      colA = n > 0 ? seq[(n - 1) % 4] : 0;
      progCol = ease(Math.min(1, (t - n * intervalo) / 0.5));
      if (n !== jog.deslocColunas) {
        jog.deslocColunas = n;
        for (const ini of jog.inimigos) {
          if (!ini.vivo) continue;
          ini.vapor = 1;
          if (ini.y > -20 && ini.y < ALTURA) emitirVapor(ini.x, ini.y - 12);
        }
      }
    }

    for (const ini of jog.inimigos) {
      if (!ini.vivo) continue;
      ini.vapor = Math.max(0, ini.vapor - h * 1.5);
      switch (def.padrao) {
        case 'fileiras':
          ini.bx += 90 * k * mult * h;
          aplicarWrap(ini);
          ini.x = ini.bx;
          ini.y = ini.by + Math.sin(t * 3 + ini.fase) * 2;
          ini.incl = mult > 1 ? 0.12 : 0;
          break;
        case 'oscilaDesce': {
          const fr = c > 1 ? 1.2 * 1.3 : 1.2;
          ini.by += 18 * k * (c > 1 ? 1.3 : 1) * h;
          aplicarWrap(ini);
          const arg = fr * t + ini.fase;
          ini.x = wrapX(ini.bx + 120 * Math.sin(arg));
          ini.y = ini.by;
          ini.incl = 0.25 * Math.cos(arg);
          break;
        }
        case 'cruzaOnda': {
          const fr = c > 1 ? 0.35 * 1.2 : 0.35;
          ini.bx += 110 * k * mult * h;
          aplicarWrap(ini);
          ini.x = ini.bx;
          ini.y = ini.by + 140 * (0.5 - 0.5 * Math.cos(fr * t));
          ini.incl = Math.sin(t * 2 + ini.fase) * 0.08;
          break;
        }
        case 'zigueZague': {
          const periodo = c > 1 ? Math.max(0.6, 1.1 / k) : 1.1;
          const dir = Math.floor(t / periodo) % 2 === 0 ? 1 : -1;
          ini.bx += dir * 150 * k * h;
          ini.by += 45 * k * h;
          aplicarWrap(ini);
          ini.x = ini.bx;
          ini.y = ini.by;
          ini.giro += 4 * h;
          ini.incl = dir * 0.12;
          break;
        }
        case 'colunas': {
          const xa = 200 + ini.col * 200 + colA * 100;
          const xb = 200 + ini.col * 200 + colB * 100;
          ini.by += 35 * k * h;
          aplicarWrap(ini);
          ini.bx = xa + (xb - xa) * progCol;
          ini.x = ini.bx;
          ini.y = ini.by;
          ini.incl = progCol < 1 ? Math.sign(xb - xa) * 0.15 * Math.sin(progCol * Math.PI) : 0;
          break;
        }
        case 'ondaVertical': {
          const arg = 1.6 * t + ini.fase;
          ini.bx += 120 * k * mult * h;
          aplicarWrap(ini);
          ini.x = ini.bx;
          ini.y = ini.by + 90 * Math.sin(arg);
          ini.incl = 0.25 * Math.cos(arg);
          break;
        }
        case 'queda':
          ini.by += 120 * k * h;
          ini.bx += ini.vx * h;
          if (aplicarWrap(ini)) ini.bx = novoXQueda(jog, ini);
          ini.x = ini.bx;
          ini.y = ini.by;
          ini.giro += 1.5 * h;
          ini.incl = 0.3 * Math.sin(ini.giro);
          break;
      }
    }
  }

  function vivos(jog) {
    let n = 0;
    for (const ini of jog.inimigos) if (ini.vivo) n++;
    return n;
  }

  function tetoTiros(jog) {
    const def = ONDAS[jog.onda];
    return Math.min(def.tirosMax + Math.floor((jog.ciclo - 1) / 2), TIROS_INIMIGOS_TETO);
  }

  function dispararInimigos(jog, h) {
    partida.tTiro -= h;
    if (partida.tTiro > 0) return;
    const def = ONDAS[jog.onda];
    const c = jog.ciclo;
    let cad = Math.max(0.45, def.cad / (1 + 0.1 * (c - 1)));
    let cands = jog.inimigos.filter((i) => i.vivo && i.y > 10 && i.y < 430 && i.x > 10 && i.x < LARGURA - 10);
    if (def.padrao === 'ondaVertical') {
      const baixos = cands.filter((i) => i.y > 260);
      if (baixos.length) cands = baixos;
      else cad *= 2;
    }
    partida.tTiro = cad * (0.7 + Math.random() * 0.6);
    if (!cands.length || partida.tirosInimigos.length >= tetoTiros(jog)) return;

    let atirador;
    if (Math.random() < 0.5) {
      cands.sort((a, b) => Math.abs(a.x - partida.nave.x) - Math.abs(b.x - partida.nave.x));
      atirador = cands[Math.floor(Math.random() * Math.min(3, cands.length))];
    } else {
      atirador = cands[Math.floor(Math.random() * cands.length)];
    }
    const vel = Math.min(TIRO_INIMIGO_VEL * (1 + 0.08 * (c - 1)), TIRO_INIMIGO_VEL_MAX);
    const vx = clamp((partida.nave.x - atirador.x) * 0.25, -70, 70);
    const norma = Math.hypot(vx, vel) / vel;
    partida.tirosInimigos.push({ x: atirador.x, y: atirador.y + atirador.h / 2, vx: vx / norma, vy: vel / norma });
  }

  // ===== SIMULAÇÃO =====
  function prepararEntrada(duracao, centralizar) {
    partida.fase = 'entrada';
    partida.tFase = 0;
    partida.duracaoFase = duracao;
    partida.missil = null;
    partida.tirosInimigos = [];
    partida.tTiro = 1.2;
    if (centralizar) {
      partida.nave.x = LARGURA / 2;
      partida.nave.incl = 0;
    }
  }

  function mostrarBanner(texto, cor) {
    partida.banner = { texto, cor: cor || CORES.texto, vida: 1.6, max: 1.6 };
  }

  function atualizarNave(h) {
    const nave = partida.nave;
    const dir = (cmd.dir ? 1 : 0) - (cmd.esq ? 1 : 0);
    nave.x = clamp(nave.x + dir * NAVE_VEL * h, NAVE_LARG / 2, LARGURA - NAVE_LARG / 2);
    nave.incl += (dir - nave.incl) * Math.min(1, h * 10);
  }

  function atualizarMissil(h, jog) {
    const guiado = partida.modoGuiado;
    // tiroPendente garante que um toque rápido (pressionar e soltar entre dois passos) não se perca
    const pedido = cmd.tiro || cmd.tiroPendente;
    cmd.tiroPendente = false;
    if (!partida.missil && pedido && (guiado || cmd.tiroSolto)) {
      partida.missil = { x: partida.nave.x, y: NAVE_Y - 20 };
      if (!guiado) cmd.tiroSolto = !cmd.tiro; // se já soltou, o próximo toque vale
      Som.tocar('tiro');
    }
    const m = partida.missil;
    if (!m) return;
    const vel = jog.missilLento ? MISSIL_VEL_LENTO : MISSIL_VEL_RAPIDO;
    const yAnt = m.y;
    m.y -= vel * h;
    if (guiado) m.x = partida.nave.x;

    // varredura do segmento percorrido (evita atravessar alvos)
    let alvo = null;
    for (const ini of jog.inimigos) {
      if (!ini.vivo) continue;
      const hw = ini.w / 2 + 2, hh = ini.h / 2;
      if (Math.abs(m.x - ini.x) > hw) continue;
      if (m.y > ini.y + hh || yAnt + MISSIL_COMP < ini.y - hh) continue;
      if (!alvo || ini.y > alvo.y) alvo = ini;
    }
    if (alvo) {
      partida.missil = null;
      destruirInimigo(jog, alvo, m.x);
      return;
    }
    if (m.y < -MISSIL_COMP) partida.missil = null;
  }

  function destruirInimigo(jog, ini, xImpacto) {
    ini.vivo = false;
    const pts = valorAlvo(jog.onda, jog.ciclo);
    explodir(ini.x, ini.y, ini.cor, false, xImpacto);
    Som.tocar('acerto');
    partida.popups.push({ x: ini.x, y: ini.y - 10, texto: `+${pts}`, cor: CORES.pontos, vida: 0.8, max: 0.8 });
    pontuar(jog, pts);
    if (vivos(jog) === 0) concluirOnda(jog);
  }

  function pontuar(jog, pts) {
    const r = somarPontos(jog, pts);
    if (r.extras > 0) {
      Som.tocar('extra');
      partida.popups.push({ x: partida.nave.x, y: NAVE_Y - 40, texto: TEXTOS.naveExtra, cor: CORES.propulsor, vida: 1.2, max: 1.2 });
    }
    if (r.maximo) partida.maximoPendente = true;
  }

  function concluirOnda(jog) {
    const e = Math.floor(Math.max(0, jog.energia));   // energia registrada ANTES da recarga
    const bonus = calcularBonus(e, jog.onda, jog.ciclo);
    jog.energia = e;
    pontuar(jog, bonus);
    partida.recargaDe = e;
    partida.missil = null;
    partida.tirosInimigos = [];
    partida.fase = 'recarga';
    partida.tFase = 0;
    Som.tocar('onda');
    mostrarBanner(TEXTOS.bonus(bonus), CORES.energia);
  }

  function proximaOnda(jog) {
    jog.onda = (jog.onda + 1) % ONDAS.length;
    if (jog.onda === 0) jog.ciclo++;
    criarOnda(jog);
    jog.energia = ENERGIA_MAX;
    prepararEntrada(ENTRADA_ONDA, false);
    mostrarBanner(TEXTOS.onda(jog.onda, jog.ciclo));
  }

  function atualizarTiros(h) {
    const lista = partida.tirosInimigos;
    for (let i = lista.length - 1; i >= 0; i--) {
      const t = lista[i];
      t.x += t.vx * h;
      t.y += t.vy * h;
      if (t.y > ALTURA + 20 || t.x < -20 || t.x > LARGURA + 20) lista.splice(i, 1);
    }
  }

  function colisoesNave(jog) {
    const nx = partida.nave.x;
    const topo = NAVE_Y - 12, base = NAVE_Y + 14, meia = 16;
    for (const t of partida.tirosInimigos) {
      if (Math.abs(t.x - nx) < meia + 2 && t.y + 6 > topo && t.y - 6 < base) {
        perderNave();
        return;
      }
    }
    for (const ini of jog.inimigos) {
      if (!ini.vivo) continue;
      if (Math.abs(ini.x - nx) < meia + ini.w * 0.42 && ini.y + ini.h * 0.42 > topo && ini.y - ini.h * 0.42 < base) {
        perderNave();
        return;
      }
    }
  }

  function atualizarEnergia(h, jog) {
    jog.energia = Math.max(0, jog.energia - ENERGIA_CONSUMO * h);
    if (!jog.avisoBaixa && jog.energia < ENERGIA_BAIXA) {
      jog.avisoBaixa = true;
      Som.tocar('energiaBaixa');
    }
    if (jog.energia <= 0 && vivos(jog) > 0) perderNave();
  }

  /** Uma única perda por ocorrência: só age durante o combate. */
  function perderNave() {
    if (partida.fase !== 'combate') return;
    partida.fase = 'explosao';
    partida.tFase = 0;
    partida.missil = null;
    explodir(partida.nave.x, NAVE_Y, { base: CORES.propulsor, claro: '#ffffff', escuro: CORES.casco }, true);
    Som.tocar('perda');
  }

  function recuarInimigos(jog) {
    for (const ini of jog.inimigos) {
      if (!ini.vivo) continue;
      if (['oscilaDesce', 'zigueZague', 'colunas', 'queda'].includes(ini.padrao) && ini.by > LIMITE_RECUO) {
        ini.by -= RECUO;
        ini.y = ini.by;
      }
    }
  }

  function outroAtivo() {
    if (!partida.doisJogadores) return -1;
    const o = 1 - partida.ativo;
    return partida.jogadores[o] && !partida.jogadores[o].encerrado ? o : -1;
  }

  function resolverPerda() {
    const jog = atual();
    partida.missil = null;
    partida.tirosInimigos = [];
    if (jog.reservas > 0) {
      jog.reservas--;
      jog.energia = ENERGIA_MAX;
      jog.avisoBaixa = false;
      recuarInimigos(jog);
      const o = outroAtivo();
      if (o !== -1) trocarVez(o);
      else prepararEntrada(INVULNERAVEL_RETORNO, true);
    } else {
      jog.encerrado = true;
      seguirAposEncerramento();
    }
  }

  function seguirAposEncerramento() {
    const o = outroAtivo();
    if (o !== -1) trocarVez(o);
    else mostrarFim();
  }

  function trocarVez(idx) {
    limparComandos();
    partida.ativo = idx;
    partida.missil = null;
    partida.tirosInimigos = [];
    partida.nave.x = LARGURA / 2;
    partida.nave.incl = 0;
    el.textoVez.textContent = TEXTOS.vez(idx + 1);
    partida.tVez = performance.now();
    mostrarTela('vez');
  }

  function confirmarVez() {
    if (partida.tela !== 'vez') return;
    limparComandos();
    mostrarTela('jogo');
    const jog = atual();
    prepararEntrada(INVULNERAVEL_RETORNO, true);
    mostrarBanner(`Jogador ${jog.id} · ${TEXTOS.onda(jog.onda, jog.ciclo)}`);
  }

  function mostrarMaximo() {
    const jog = atual();
    jog.encerrado = true;
    partida.missil = null;
    partida.tirosInimigos = [];
    limparComandos();
    el.textoMaximo.textContent = formatarMilhar(PLACAR_MAX);
    mostrarTela('maximo');
  }

  function mostrarFim() {
    limparComandos();
    const [j1, j2] = partida.jogadores;
    el.resultadoJ1.textContent = pad6(j1.pontos);
    if (partida.doisJogadores && j2) {
      el.blocoResultadoJ2.hidden = false;
      el.resultadoJ2.textContent = pad6(j2.pontos);
      el.textoVencedor.textContent = j1.pontos === j2.pontos ? TEXTOS.empate : TEXTOS.vitoria(j1.pontos > j2.pontos ? 1 : 2);
    } else {
      el.blocoResultadoJ2.hidden = true;
      el.textoVencedor.textContent = TEXTOS.resultado1p;
    }
    mostrarTela('fim');
  }

  function atualizarEstrelas(h) {
    if (movimentoReduzido.matches) return;
    for (const s of partida.estrelas) {
      s.y += s.v * h;
      if (s.y > ALTURA) {
        s.y -= ALTURA;
        s.x = Math.random() * LARGURA;
      }
    }
  }

  function atualizarEfeitos(h) {
    const ps = partida.particulas;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.vida -= h;
      if (p.vida <= 0) { ps.splice(i, 1); continue; }
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (p.tipo === 'detrito') { p.vy += 120 * h; p.rot += p.vr * h; }
      if (p.tipo === 'vapor') { p.vx *= 0.98; p.tam += 14 * h; }
      if (p.tipo === 'faisca') { p.vx *= 0.96; p.vy *= 0.96; }
    }
    const pp = partida.popups;
    for (let i = pp.length - 1; i >= 0; i--) {
      pp[i].vida -= h;
      pp[i].y -= 30 * h;
      if (pp[i].vida <= 0) pp.splice(i, 1);
    }
    if (partida.banner) {
      partida.banner.vida -= h;
      if (partida.banner.vida <= 0) partida.banner = null;
    }
  }

  function atualizar(h) {
    if (partida.tela !== 'jogo') return;
    const jog = atual();
    if (!jog) return;
    partida.tv += h;
    partida.tFase += h;
    atualizarEstrelas(h);
    atualizarEfeitos(h);

    switch (partida.fase) {
      case 'entrada':
        atualizarNave(h);
        moverInimigos(jog, h);
        atualizarTiros(h);
        if (partida.tFase >= partida.duracaoFase) {
          partida.fase = 'combate';
          partida.tFase = 0;
        }
        break;
      case 'combate':
        atualizarNave(h);
        atualizarMissil(h, jog);
        if (partida.fase !== 'combate') break; // onda concluída
        moverInimigos(jog, h);
        atualizarTiros(h);
        dispararInimigos(jog, h);
        colisoesNave(jog);
        if (partida.fase !== 'combate') break;
        atualizarEnergia(h, jog);
        break;
      case 'explosao':
        if (partida.tFase >= EXPLOSAO_DURACAO) resolverPerda();
        break;
      case 'recarga': {
        const p = Math.min(1, partida.tFase / RECARGA_DURACAO);
        jog.energia = partida.recargaDe + (ENERGIA_MAX - partida.recargaDe) * ease(p);
        atualizarNave(h);
        if (p >= 1) proximaOnda(jog);
        break;
      }
    }

    if (partida.maximoPendente && partida.tela === 'jogo') {
      partida.maximoPendente = false;
      mostrarMaximo();
    }
  }

  // ===== EFEITOS =====
  function addParticula(p) {
    if (partida.particulas.length >= particulasMax()) return;
    partida.particulas.push(p);
  }

  function explodir(x, y, paleta, grande, xImpacto) {
    const n = movimentoReduzido.matches ? (grande ? 14 : 6) : (grande ? 34 : 16);
    addParticula({ tipo: 'clarao', x: xImpacto != null ? xImpacto : x, y, vx: 0, vy: 0, vida: 0.18, max: 0.18, tam: grande ? 34 : 20, cor: '#ffffff', rot: 0, vr: 0 });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (grande ? 90 : 60) + Math.random() * (grande ? 220 : 160);
      const cores = [paleta.claro, paleta.base, '#ffffff'];
      addParticula({ tipo: 'faisca', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.35 + Math.random() * 0.35, max: 0.7, tam: 1.5 + Math.random() * 1.5, cor: cores[i % 3], rot: 0, vr: 0 });
    }
    const nd = movimentoReduzido.matches ? 2 : (grande ? 10 : 5);
    for (let i = 0; i < nd; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 100;
      addParticula({ tipo: 'detrito', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, vida: 0.6 + Math.random() * 0.4, max: 1, tam: 2 + Math.random() * 3, cor: paleta.escuro, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12 });
    }
  }

  function emitirVapor(x, y) {
    const n = movimentoReduzido.matches ? 1 : 3;
    for (let i = 0; i < n; i++) {
      addParticula({ tipo: 'vapor', x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 20, vy: -25 - Math.random() * 20, vida: 0.7, max: 0.7, tam: 3, cor: '#ffffff', rot: 0, vr: 0 });
    }
  }

  function criarEstrelas() {
    partida.estrelas = [];
    const camadas = [{ n: 60, v: 8, r: 0.8, a: 0.45 }, { n: 35, v: 18, r: 1.2, a: 0.65 }, { n: 15, v: 34, r: 1.7, a: 0.9 }];
    for (const c of camadas) {
      for (let i = 0; i < c.n; i++) {
        partida.estrelas.push({ x: Math.random() * LARGURA, y: Math.random() * ALTURA, v: c.v, r: c.r, a: c.a, f: Math.random() * 6 });
      }
    }
  }

  // ===== RENDER =====
  function ajustarCanvas() {
    const r = el.areaCampo.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = Math.max(1, Math.round(r.width));
    const ch = Math.max(1, Math.round(r.height));
    view.dpr = dpr;
    view.cw = cw;
    view.ch = ch;
    el.campo.width = Math.round(cw * dpr);
    el.campo.height = Math.round(ch * dpr);
    view.escala = Math.min(cw / LARGURA, ch / ALTURA);
    view.offX = (cw - LARGURA * view.escala) / 2;
    view.offY = (ch - ALTURA * view.escala) / 2;
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function elipse(x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  }

  function metal(y0, y1, p) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, p.claro);
    g.addColorStop(0.45, p.base);
    g.addColorStop(1, p.escuro);
    return g;
  }

  function cilindro(x0, x1, p) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, p.escuro);
    g.addColorStop(0.35, p.claro);
    g.addColorStop(0.6, p.base);
    g.addColorStop(1, p.escuro);
    return g;
  }

  function chama(x, y, larg, comp, cor) {
    if (comp <= 0.5) return;
    const g = ctx.createLinearGradient(0, y, 0, y + comp);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, cor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - larg / 2, y);
    ctx.quadraticCurveTo(x, y + comp * 1.25, x + larg / 2, y);
    ctx.closePath();
    ctx.fill();
  }

  function reflexo(x, y, rx, ry, rot, a) {
    ctx.fillStyle = `rgba(255,255,255,${a || 0.35})`;
    elipse(x, y, rx, ry, rot);
    ctx.fill();
  }

  const DESENHA = {
    torradeira(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      chama(-9, 13, 6, 8 * fl, CORES.chamaInimigo);
      chama(9, 13, 6, 8 * fl, CORES.chamaInimigo);
      const sobe = 3 + 3 * Math.sin(t * 4 + e.fase);
      ctx.fillStyle = '#b9772f';
      rr(-11.5, -13 - sobe, 8, 10, 2); ctx.fill();
      rr(3.5, -11.5 - sobe, 8, 10, 2); ctx.fill();
      ctx.fillStyle = '#e8b56a';
      rr(-10.5, -12.5 - sobe, 6, 3, 1.5); ctx.fill();
      rr(4.5, -11 - sobe, 6, 3, 1.5); ctx.fill();
      ctx.fillStyle = metal(-10, 13, p);
      rr(-17, -10, 34, 23, 7); ctx.fill();
      ctx.strokeStyle = p.escuro; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = 'rgba(12,8,16,0.9)';
      rr(-12.5, -9, 9, 3, 1.5); ctx.fill();
      rr(3.5, -9, 9, 3, 1.5); ctx.fill();
      ctx.fillStyle = p.claro;
      rr(16, -3, 5, 3, 1.5); ctx.fill();
      rr(17.5, -6, 2, 9, 1); ctx.fill();
      ctx.fillStyle = p.escuro;
      elipse(-8, 5, 2.6, 2.6); ctx.fill();
      rr(-15, 11, 30, 3, 1.5); ctx.fill();
      reflexo(-11, 1, 2, 7, 0, 0.35);
    },

    pato(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      chama(-3, 14, 7, 9 * fl, CORES.chamaInimigo);
      ctx.fillStyle = metal(-12, 8, p);
      ctx.beginPath();
      ctx.moveTo(-11, 3);
      ctx.quadraticCurveTo(-21, -1, -18, -11);
      ctx.quadraticCurveTo(-12, -5, -7, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = metal(-5, 15, p);
      elipse(0, 5, 16, 10); ctx.fill();
      ctx.strokeStyle = p.escuro; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      elipse(-3, 6, 8, 5, -0.3); ctx.fill();
      ctx.fillStyle = metal(-16, 0, p);
      elipse(7, -8, 8, 8); ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(13, -10);
      ctx.quadraticCurveTo(21, -10, 20, -5.5);
      ctx.quadraticCurveTo(16, -3.5, 13, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      elipse(9, -10, 2.4, 2.4); ctx.fill();
      ctx.fillStyle = '#10121a';
      elipse(9.7, -10, 1.3, 1.3); ctx.fill();
      reflexo(4, -12, 3, 1.4, -0.5, 0.45);
      reflexo(-4, 0, 6, 2, -0.2, 0.3);
    },

    guardaChuva(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      chama(-4, 17, 5, 7 * fl, CORES.chamaInimigo);
      ctx.strokeStyle = '#c9cfdb';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(0, 12);
      ctx.arc(-4, 12, 4, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.fillStyle = metal(-18, 2, p);
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(-18, -18, 0, -18);
      ctx.quadraticCurveTo(18, -18, 18, 0);
      for (let x = 18; x > -18; x -= 9) ctx.quadraticCurveTo(x - 4.5, -5, x - 9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = p.escuro;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      for (const x of [-9, 0, 9]) {
        ctx.moveTo(0, -18);
        ctx.quadraticCurveTo(x * 0.5, -10, x, 0);
      }
      ctx.stroke();
      reflexo(-8, -10, 5, 2.5, -0.7, 0.4);
    },

    despertador(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      ctx.strokeStyle = p.escuro;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 11); ctx.lineTo(-11, 16);
      ctx.moveTo(8, 11); ctx.lineTo(11, 16);
      ctx.stroke();
      chama(-11, 17, 5, 7 * fl, CORES.chamaInimigo);
      chama(11, 17, 5, 7 * fl, CORES.chamaInimigo);
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(s * 10, -12);
        ctx.rotate(s * 0.5);
        ctx.fillStyle = metal(-6, 0, p);
        ctx.beginPath();
        ctx.arc(0, 0, 6, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = p.claro;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(0, -19);
      ctx.stroke();
      ctx.fillStyle = p.claro;
      elipse(0, -19.5, 2, 2); ctx.fill();
      ctx.fillStyle = metal(-14, 14, p);
      elipse(0, 0, 14, 14); ctx.fill();
      const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#c9cfdc');
      ctx.fillStyle = g;
      elipse(0, 0, 10.5, 10.5); ctx.fill();
      ctx.strokeStyle = '#3a4152';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
      }
      ctx.stroke();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#151a26';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(e.giro) * 8, -Math.cos(e.giro) * 8);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(e.giro / 12) * 5.5, -Math.cos(e.giro / 12) * 5.5);
      ctx.stroke();
      ctx.fillStyle = p.escuro;
      elipse(0, 0, 1.5, 1.5); ctx.fill();
      reflexo(-6, -7, 3, 1.5, -0.7, 0.55);
    },

    cacto(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      chama(0, 15, 6, 8 * fl, CORES.chamaInimigo);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = p.base;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-4, 4); ctx.lineTo(-9, 4); ctx.lineTo(-9, -5);
      ctx.moveTo(4, -2); ctx.lineTo(9, -2); ctx.lineTo(9, -10);
      ctx.stroke();
      ctx.strokeStyle = p.claro;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, 2); ctx.lineTo(-10, -5);
      ctx.moveTo(8, -4); ctx.lineTo(8, -10);
      ctx.stroke();
      ctx.fillStyle = cilindro(-5.5, 5.5, p);
      rr(-5.5, -15, 11, 30, 5.5); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2, -12); ctx.lineTo(-2, 13);
      ctx.moveTo(2, -12); ctx.lineTo(2, 13);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const [x, y, d] of [[-5, -8, -1], [5, -4, 1], [-5, 6, -1], [5, 9, 1], [0, -15, 0], [-11, -3, -1], [11, -8, 1]]) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + d * 2.5, y - (d === 0 ? 2.5 : 1));
      }
      ctx.stroke();
      reflexo(-2.5, -6, 1.2, 5, 0, 0.4);
    },

    xicara(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      chama(0, 15, 6, 7 * fl, CORES.chamaInimigo);
      const av = 0.25 + 0.5 * e.vapor;
      ctx.strokeStyle = `rgba(255,255,255,${av})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const dx of [-4, 4]) {
        const o = Math.sin(t * 3 + dx + e.fase) * 2;
        ctx.moveTo(dx, -12);
        ctx.bezierCurveTo(dx + 3 + o, -15, dx - 3 - o, -18, dx + o, -22 - e.vapor * 4);
      }
      ctx.stroke();
      ctx.fillStyle = metal(7, 15, p);
      elipse(0, 11, 17, 3.5); ctx.fill();
      ctx.strokeStyle = p.base;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(13, 0, 5, -1.3, 1.3);
      ctx.stroke();
      ctx.fillStyle = metal(-9, 10, p);
      ctx.beginPath();
      ctx.moveTo(-13, -9);
      ctx.lineTo(13, -9);
      ctx.bezierCurveTo(13, 4, 9, 10, 0, 10);
      ctx.bezierCurveTo(-9, 10, -13, 4, -13, -9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.claro;
      elipse(0, -9, 13, 3); ctx.fill();
      ctx.fillStyle = '#3a2416';
      elipse(0, -9, 11, 2); ctx.fill();
      ctx.strokeStyle = p.escuro;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -1);
      ctx.quadraticCurveTo(0, 3, 12, -1);
      ctx.stroke();
      reflexo(-8, -2, 1.6, 5, 0.2, 0.45);
    },

    meia(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      ctx.translate(-4, 0);
      chama(-1, 17, 6, 7 * fl, CORES.chamaInimigo);
      ctx.fillStyle = metal(-16, 16, p);
      ctx.beginPath();
      ctx.moveTo(-8, -16);
      ctx.lineTo(6, -16);
      ctx.lineTo(6, 2);
      ctx.quadraticCurveTo(6, 6, 10, 6);
      ctx.lineTo(12, 6);
      ctx.quadraticCurveTo(17, 6, 17, 11);
      ctx.quadraticCurveTo(17, 16, 12, 16);
      ctx.lineTo(-2, 16);
      ctx.quadraticCurveTo(-8, 16, -8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = p.escuro;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.claro;
      rr(-9, -18, 16, 7, 2); ctx.fill();
      ctx.fillStyle = p.escuro;
      ctx.fillRect(-9, -15.2, 16, 1.5);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-8, -5, 14, 2);
      ctx.fillRect(-8, 0, 14, 1.4);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      elipse(-3, 11, 5, 4.5); ctx.fill();
      elipse(13.5, 11, 3.5, 4.5); ctx.fill();
      reflexo(-5, -8, 1.2, 4, 0, 0.35);
    },

    abacaxi(e, t) {
      const p = e.cor;
      const fl = 0.8 + 0.2 * Math.sin(t * 30 + e.fase);
      const coroa = p.nome === 'verde' ? PALETAS[2] : PALETAS[1];
      chama(0, 18, 6, 8 * fl, CORES.chamaInimigo);
      ctx.fillStyle = metal(-28, -8, coroa);
      ctx.beginPath();
      for (const [tx, ty] of [[-9, -21], [-4, -26], [0, -28], [4, -26], [9, -21]]) {
        ctx.moveTo(-3, -9);
        ctx.quadraticCurveTo(tx * 0.6, (ty - 9) / 2, tx, ty);
        ctx.quadraticCurveTo(tx * 0.2 + 1, (ty - 9) / 2, 3, -9);
      }
      ctx.fill();
      ctx.fillStyle = metal(-10, 18, p);
      elipse(0, 4, 11, 14); ctx.fill();
      ctx.save();
      elipse(0, 4, 11, 14);
      ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let d = -30; d <= 30; d += 6) {
        ctx.moveTo(d - 15, -12); ctx.lineTo(d + 15, 20);
        ctx.moveTo(d + 15, -12); ctx.lineTo(d - 15, 20);
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = p.escuro;
      elipse(0, 4, 11, 14);
      ctx.stroke();
      reflexo(-4, -1, 2.5, 6, 0.2, 0.35);
    }
  };

  function desenharFundo() {
    ctx.fillStyle = CORES.fundo;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    let g = ctx.createRadialGradient(170, 150, 10, 170, 150, 320);
    g.addColorStop(0, 'rgba(58,29,110,0.32)');
    g.addColorStop(1, 'rgba(58,29,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    g = ctx.createRadialGradient(630, 380, 10, 630, 380, 340);
    g.addColorStop(0, 'rgba(15,42,92,0.36)');
    g.addColorStop(1, 'rgba(15,42,92,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    const tv = partida.tv;
    for (const s of partida.estrelas) {
      const a = movimentoReduzido.matches ? s.a : s.a * (0.75 + 0.25 * Math.sin(tv * 2 + s.f));
      ctx.fillStyle = `rgba(214,226,255,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function desenharNave() {
    const nave = partida.nave;
    let ignicao = 1;
    let alpha = 1;
    if (partida.fase === 'entrada') {
      const p = partida.tFase / partida.duracaoFase;
      ignicao = Math.min(1, p * 1.6);
      if (partida.duracaoFase > ENTRADA_ONDA) alpha = 0.55 + 0.45 * (Math.floor(partida.tFase * 10) % 2);
    }
    const tv = partida.tv;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(nave.x, NAVE_Y);
    ctx.rotate(nave.incl * 0.18);
    ctx.scale(1 - Math.abs(nave.incl) * 0.12, 1);
    const fl = ignicao * (0.85 + 0.15 * Math.sin(tv * 40));
    chama(-8, 13, 7, 16 * fl, CORES.propulsor);
    chama(8, 13, 7, 16 * fl, CORES.propulsor);
    const casco = ctx.createLinearGradient(-22, 0, 22, 0);
    casco.addColorStop(0, CORES.cascoEscuro);
    casco.addColorStop(0.5, CORES.cascoClaro);
    casco.addColorStop(1, CORES.cascoEscuro);
    ctx.fillStyle = casco;
    ctx.beginPath();
    ctx.moveTo(-5, -2); ctx.lineTo(-22, 8); ctx.lineTo(-22, 13); ctx.lineTo(-6, 11);
    ctx.moveTo(5, -2); ctx.lineTo(22, 8); ctx.lineTo(22, 13); ctx.lineTo(6, 11);
    ctx.fill();
    ctx.fillStyle = CORES.cascoEscuro;
    rr(-11, 5, 6, 9, 2); ctx.fill();
    rr(5, 5, 6, 9, 2); ctx.fill();
    ctx.fillStyle = casco;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.bezierCurveTo(4, -15, 6, -8, 7, -2);
    ctx.lineTo(7, 12);
    ctx.lineTo(-7, 12);
    ctx.lineTo(-7, -2);
    ctx.bezierCurveTo(-6, -8, -4, -15, 0, -21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(0, 10);
    ctx.stroke();
    const cab = ctx.createLinearGradient(0, -13, 0, -1);
    cab.addColorStop(0, '#d8fbff');
    cab.addColorStop(1, CORES.propulsor);
    ctx.fillStyle = cab;
    elipse(0, -7, 3, 6); ctx.fill();
    ctx.fillStyle = CORES.tiroJogador;
    elipse(-21, 8, 1.6, 1.6); ctx.fill();
    elipse(21, 8, 1.6, 1.6); ctx.fill();
    ctx.restore();
  }

  function desenharMissil() {
    const m = partida.missil;
    if (!m) return;
    const g = ctx.createLinearGradient(0, m.y, 0, m.y + MISSIL_COMP + RASTRO_COMP);
    g.addColorStop(0, 'rgba(255,42,42,0.9)');
    g.addColorStop(1, 'rgba(255,42,42,0)');
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,42,42,0.25)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x, m.y + MISSIL_COMP);
    ctx.stroke();
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x, m.y + MISSIL_COMP + RASTRO_COMP);
    ctx.stroke();
    ctx.strokeStyle = CORES.tiroJogadorNucleo;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x, m.y + MISSIL_COMP);
    ctx.stroke();
  }

  function desenharTirosInimigos() {
    ctx.lineCap = 'round';
    for (const t of partida.tirosInimigos) {
      const a = Math.atan2(t.vy, t.vx);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(61,139,255,0.35)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(4, 0);
      ctx.stroke();
      ctx.strokeStyle = CORES.tiroInimigo;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.strokeStyle = CORES.tiroInimigoNucleo;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function desenharParticulas() {
    for (const p of partida.particulas) {
      const a = Math.min(0.8, p.vida / p.max);
      ctx.globalAlpha = a;
      if (p.tipo === 'faisca') {
        ctx.strokeStyle = p.cor;
        ctx.lineWidth = p.tam;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.tipo === 'detrito') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.cor;
        ctx.fillRect(-p.tam / 2, -p.tam / 2, p.tam, p.tam * 0.6);
        ctx.restore();
      } else if (p.tipo === 'vapor') {
        ctx.globalAlpha = a * 0.4;
        ctx.fillStyle = p.cor;
        elipse(p.x, p.y, p.tam, p.tam);
        ctx.fill();
      } else if (p.tipo === 'clarao') {
        const r = p.tam * (1 - p.vida / p.max) + 4;
        ctx.globalAlpha = a * 0.7;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        elipse(p.x, p.y, r, r);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function desenharTextos() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of partida.popups) {
      ctx.globalAlpha = Math.min(1, p.vida / p.max * 1.5);
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = p.cor;
      ctx.fillText(p.texto, p.x, p.y);
    }
    const b = partida.banner;
    if (b) {
      ctx.globalAlpha = Math.min(1, b.vida / 0.4, (b.max - b.vida) / 0.2 + 0.2);
      ctx.font = '900 30px "Segoe UI Black", "Arial Black", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(b.texto.toUpperCase(), LARGURA / 2 + 2, ALTURA * 0.45 + 2);
      ctx.fillStyle = b.cor;
      ctx.fillText(b.texto.toUpperCase(), LARGURA / 2, ALTURA * 0.45);
    }
    ctx.globalAlpha = 1;
  }

  function desenharDebug(jog) {
    ctx.strokeStyle = 'rgba(0,255,0,0.7)';
    ctx.lineWidth = 1;
    if (jog) {
      for (const ini of jog.inimigos) {
        if (ini.vivo) ctx.strokeRect(ini.x - ini.w / 2, ini.y - ini.h / 2, ini.w, ini.h);
      }
    }
    ctx.strokeRect(partida.nave.x - 16, NAVE_Y - 12, 32, 26);
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00ff66';
    const linhas = [
      `fps ${fps}`,
      `fase ${partida.fase}`,
      jog ? `vivos ${vivos(jog)}/${jog.inimigos.length}` : '',
      `tiros inimigos ${partida.tirosInimigos.length}${jog ? '/' + tetoTiros(jog) : ''}`,
      jog ? `energia ${jog.energia.toFixed(2)}` : '',
      `particulas ${partida.particulas.length}`
    ];
    linhas.forEach((l, i) => ctx.fillText(l, 8, 16 + i * 14));
  }

  function desenhar() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.campo.width, el.campo.height);
    const s = view.escala * view.dpr;
    ctx.setTransform(s, 0, 0, s, view.offX * view.dpr, view.offY * view.dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, LARGURA, ALTURA);
    ctx.clip();
    desenharFundo();

    const jog = atual();
    if (jog && partida.tela !== 'menu') {
      const tv = partida.tv;
      for (const ini of jog.inimigos) {
        if (!ini.vivo || ini.y < -40 || ini.y > ALTURA + 40) continue;
        ctx.save();
        ctx.translate(ini.x, ini.y);
        if (ini.incl) ctx.rotate(ini.incl);
        DESENHA[ini.tipo](ini, tv);
        ctx.restore();
      }
      desenharMissil();
      if (partida.fase !== 'explosao' && partida.tela !== 'fim') desenharNave();
      desenharParticulas();
      desenharTirosInimigos(); // por cima das partículas: sempre visíveis
      desenharTextos();
      if (DEBUG) desenharDebug(jog);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(51,230,255,0.18)';
    ctx.lineWidth = 1 / view.escala;
    ctx.strokeRect(0, 0, LARGURA, ALTURA);
  }

  // ===== HUD / TELAS =====
  const hud = {};
  const pad6 = (n) => String(n).padStart(6, '0');
  const formatarMilhar = (n) => n.toLocaleString('pt-BR');

  function setTexto(no, chave, v) {
    if (hud[chave] !== v) {
      hud[chave] = v;
      no.textContent = v;
    }
  }

  function atualizarHUD() {
    const j = atual() || { id: 1, pontos: 0, reservas: RESERVAS_INICIAIS, energia: ENERGIA_MAX, onda: 0, ciclo: 1 };
    const e = Math.floor(Math.max(0, j.energia));
    setTexto(el.valorEnergia, 'energia', String(e));
    const escala = (Math.max(0, j.energia) / ENERGIA_MAX).toFixed(3);
    if (hud.barra !== escala) {
      hud.barra = escala;
      el.barraEnergiaPreenchida.style.transform = `scaleX(${escala})`;
      el.barraEnergia.setAttribute('aria-valuenow', String(e));
    }
    const baixa = e < ENERGIA_BAIXA && partida.tela !== 'menu';
    if (hud.baixa !== baixa) {
      hud.baixa = baixa;
      el.barraEnergia.classList.toggle('baixa', baixa);
    }
    setTexto(el.valorPontos, 'pontos', pad6(j.pontos));
    if (hud.reservas !== j.reservas) {
      hud.reservas = j.reservas;
      el.reservas.replaceChildren();
      for (let i = 0; i < Math.min(j.reservas, RESERVAS_MAX); i++) {
        const s = document.createElement('span');
        s.className = 'mini-nave';
        s.setAttribute('aria-hidden', 'true');
        el.reservas.appendChild(s);
      }
      el.reservas.setAttribute('aria-label', TEXTOS.reservas(j.reservas));
    }
    setTexto(el.rotuloJogador, 'jogador', String(j.id));
    setTexto(el.valorOnda, 'onda', String(j.onda + 1).padStart(2, '0'));
    setTexto(el.valorCiclo, 'ciclo', String(j.ciclo));
  }

  const SOBREPOSICOES = {
    menu: el.telaInicial,
    pausa: el.telaPausa,
    vez: el.telaVez,
    maximo: el.telaMaximo,
    fim: el.telaFim
  };

  function mostrarTela(nome) {
    partida.tela = nome;
    el.jogo.dataset.tela = nome;
    for (const [k, no] of Object.entries(SOBREPOSICOES)) no.hidden = k !== nome;
    if (nome === 'jogo' || nome === 'vez') {
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    } else if (nome === 'pausa') {
      el.btnContinuar.focus();
    } else if (nome === 'fim') {
      el.btnJogarNovamente.focus();
    } else if (nome === 'menu') {
      el.btnJogar.focus();
    }
  }

  function iniciarPartida() {
    if (!ctx) return;
    Som.iniciar();
    const dados = new FormData(el.form);
    partida.doisJogadores = dados.get('jogadores') === '2';
    partida.modoGuiado = dados.get('missil') !== 'reto';
    partida.jogadores = [novoJogador(1, el.lentoJ1.checked)];
    if (partida.doisJogadores) partida.jogadores.push(novoJogador(2, el.lentoJ2.checked));
    for (const j of partida.jogadores) criarOnda(j);
    partida.ativo = 0;
    partida.particulas = [];
    partida.popups = [];
    partida.banner = null;
    partida.maximoPendente = false;
    limparComandos();
    prepararEntrada(ENTRADA_ONDA, true);
    if (partida.doisJogadores) {
      trocarVez(0);
    } else {
      mostrarTela('jogo');
      mostrarBanner(TEXTOS.onda(0, 1));
    }
  }

  function pausar() {
    if (partida.tela !== 'jogo') return;
    limparComandos();
    mostrarTela('pausa');
  }

  function continuar() {
    if (partida.tela !== 'pausa') return;
    limparComandos();
    mostrarTela('jogo');
  }

  function alternarPausa() {
    if (partida.tela === 'jogo') pausar();
    else if (partida.tela === 'pausa') continuar();
  }

  function reiniciar() {
    limparComandos();
    partida.jogadores = [];
    partida.ativo = 0;
    partida.missil = null;
    partida.tirosInimigos = [];
    partida.particulas = [];
    partida.popups = [];
    partida.banner = null;
    partida.maximoPendente = false;
    partida.fase = 'entrada';
    mostrarTela('menu');
  }

  // ===== ÁUDIO =====
  const AC = window.AudioContext || window.webkitAudioContext;
  const Som = {
    ctx: null,
    saida: null,
    ruido: null,
    ligado: true,
    disponivel: !!AC,

    iniciar() {
      if (!this.disponivel) return;
      try {
        if (!this.ctx) {
          this.ctx = new AC();
          this.saida = this.ctx.createGain();
          this.saida.gain.value = 0.45;
          this.saida.connect(this.ctx.destination);
          const n = Math.floor(this.ctx.sampleRate * 0.6);
          this.ruido = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
          const d = this.ruido.getChannelData(0);
          for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (err) {
        this.disponivel = false;
        console.info('Áudio indisponível:', err);
        atualizarBotoesSom();
      }
    },

    tom(t0, tipo, f0, f1, dur, vol) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = tipo;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(this.saida);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    },

    chiado(t0, dur, vol, freq) {
      const c = this.ctx;
      const s = c.createBufferSource();
      s.buffer = this.ruido;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(freq, t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.2), t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f).connect(g).connect(this.saida);
      s.start(t0);
      s.stop(t0 + dur + 0.02);
    },

    sons: {
      tiro(s, t) { s.tom(t, 'square', 1100, 260, 0.12, 0.07); },
      acerto(s, t) { s.chiado(t, 0.22, 0.5, 2400); s.tom(t, 'triangle', 320, 70, 0.2, 0.18); },
      energiaBaixa(s, t) { s.tom(t, 'square', 440, 440, 0.09, 0.08); s.tom(t + 0.14, 'square', 330, 330, 0.09, 0.08); },
      perda(s, t) { s.tom(t, 'sawtooth', 420, 40, 0.9, 0.16); s.chiado(t, 0.7, 0.6, 900); },
      extra(s, t) { [523, 659, 784, 1047].forEach((f, i) => s.tom(t + i * 0.07, 'triangle', f, f, 0.09, 0.14)); },
      onda(s, t) { [392, 523, 659, 784].forEach((f, i) => s.tom(t + i * 0.1, 'triangle', f, f * 1.01, 0.14, 0.15)); }
    },

    tocar(nome) {
      if (!this.ligado || !this.ctx || this.ctx.state !== 'running') return;
      try {
        this.sons[nome](this, this.ctx.currentTime + 0.005);
      } catch (err) { /* som nunca interrompe o jogo */ }
    }
  };

  function atualizarBotoesSom() {
    for (const b of el.botoesSom) {
      b.setAttribute('aria-pressed', String(Som.ligado && Som.disponivel));
      b.setAttribute('aria-label', Som.ligado && Som.disponivel ? TEXTOS.somLigado : TEXTOS.somDesligado);
      b.disabled = !Som.disponivel;
    }
  }

  // ===== ENTRADA =====
  function limparComandos() {
    cmd.esq = false;
    cmd.dir = false;
    cmd.tiro = false;
    cmd.tiroSolto = true;
    cmd.tiroPendente = false;
    for (const f of limpadoresToque) f();
  }

  function ligarToque(no, chave) {
    const ativos = new Set();
    const soltar = () => {
      ativos.clear();
      no.classList.remove('ativo');
    };
    no.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Som.iniciar();
      if (partida.tela !== 'jogo') return;
      ativos.add(e.pointerId);
      try { no.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
      no.classList.add('ativo');
      cmd[chave] = true;
      if (chave === 'tiro') cmd.tiroPendente = true;
    });
    const fim = (e) => {
      if (!ativos.delete(e.pointerId)) return;
      if (ativos.size > 0) return;
      no.classList.remove('ativo');
      cmd[chave] = false;
      if (chave === 'tiro') cmd.tiroSolto = true;
    };
    for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture']) no.addEventListener(tipo, fim);
    no.addEventListener('contextmenu', (e) => e.preventDefault());
    limpadoresToque.push(soltar);
  }

  function ligarEntrada() {
    if (entradaLigada) return;
    entradaLigada = true;

    window.addEventListener('keydown', (e) => {
      const k = e.code;
      Som.iniciar();
      if (partida.tela === 'vez' && (k === 'Space' || k === 'Enter' || k === 'NumpadEnter')) {
        e.preventDefault();
        if (!e.repeat && performance.now() - partida.tVez > 350) confirmarVez();
        return;
      }
      if (k === 'KeyP' || k === 'Escape') {
        if (partida.tela === 'jogo' || partida.tela === 'pausa') {
          e.preventDefault();
          if (!e.repeat) alternarPausa();
        }
        return;
      }
      if (partida.tela !== 'jogo') return;
      if (k === 'ArrowLeft' || k === 'KeyA') { cmd.esq = true; e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'KeyD') { cmd.dir = true; e.preventDefault(); }
      else if (k === 'Space') {
        e.preventDefault();
        if (e.repeat) return; // repetição automática ignorada
        cmd.tiro = true;
        cmd.tiroPendente = true;
      } else if (DEBUG && k === 'KeyN' && partida.fase === 'combate') {
        const jog = atual();
        for (const ini of jog.inimigos) ini.vivo = false;
        concluirOnda(jog);
      } else if (DEBUG && k === 'KeyK') {
        const jog = atual();
        let primeiro = true;
        for (const ini of jog.inimigos) {
          if (!ini.vivo) continue;
          if (primeiro) { primeiro = false; continue; }
          ini.vivo = false;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.code;
      if (k === 'ArrowLeft' || k === 'KeyA') cmd.esq = false;
      else if (k === 'ArrowRight' || k === 'KeyD') cmd.dir = false;
      else if (k === 'Space') {
        cmd.tiro = false;
        cmd.tiroSolto = true;
        if (partida.tela === 'jogo' || partida.tela === 'vez') e.preventDefault();
      }
    });

    ligarToque(el.toqueEsq, 'esq');
    ligarToque(el.toqueDir, 'dir');
    ligarToque(el.toqueTiro, 'tiro');

    window.addEventListener('pointerdown', () => Som.iniciar(), { passive: true });
    window.addEventListener('blur', () => {
      limparComandos();
      pausar();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        limparComandos();
        pausar();
      }
    });

    el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      iniciarPartida();
    });
    for (const r of el.form.querySelectorAll('input[name="jogadores"]')) {
      r.addEventListener('change', () => {
        el.opcaoLentoJ2.hidden = el.form.querySelector('input[name="jogadores"]:checked').value !== '2';
      });
    }
    el.btnContinuar.addEventListener('click', continuar);
    el.btnReiniciar.addEventListener('click', reiniciar);
    el.btnConfirmarVez.addEventListener('click', confirmarVez);
    el.btnMaximoOk.addEventListener('click', () => {
      if (partida.tela === 'maximo') seguirAposEncerramento();
    });
    el.btnJogarNovamente.addEventListener('click', reiniciar);
    el.btnPausa.addEventListener('click', () => {
      alternarPausa();
      if (partida.tela === 'jogo') el.btnPausa.blur();
    });
    for (const b of el.botoesSom) {
      b.addEventListener('click', () => {
        Som.iniciar();
        Som.ligado = !Som.ligado;
        atualizarBotoesSom();
        if (partida.tela === 'jogo') b.blur();
      });
    }

    const ro = window.ResizeObserver ? new ResizeObserver(ajustarCanvas) : null;
    if (ro) ro.observe(el.areaCampo);
    window.addEventListener('resize', ajustarCanvas);
    window.addEventListener('orientationchange', ajustarCanvas);
  }

  // ===== LOOP =====
  let ultimoTs = null;
  let acumulador = 0;

  function quadro(ts) {
    rafId = requestAnimationFrame(quadro);
    if (ultimoTs === null) ultimoTs = ts;
    const dt = Math.min((ts - ultimoTs) / 1000, 0.25);
    ultimoTs = ts;

    if (partida.tela === 'jogo') {
      acumulador += dt;
      let n = 0;
      while (acumulador >= PASSO && n < MAX_PASSOS_QUADRO) {
        atualizar(PASSO);
        acumulador -= PASSO;
        n++;
      }
      if (n === MAX_PASSOS_QUADRO) acumulador = 0;
    } else {
      acumulador = 0;
      if (partida.tela === 'menu') {
        partida.tv += dt;
        atualizarEstrelas(dt);
      }
    }

    desenhar();
    atualizarHUD();

    quadrosContados++;
    tFps += dt;
    if (tFps >= 1) {
      fps = quadrosContados;
      quadrosContados = 0;
      tFps = 0;
    }
  }

  // ===== TESTE =====
  function autoverificar() {
    const falhas = [];
    let total = 0;
    const checar = (cond, nome) => {
      total++;
      console.assert(cond, nome);
      if (!cond) falhas.push(nome);
    };
    let s = 7;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    checar(calcularBonus(30, 0, 1) === 600, 'T1 bônus 30 × 20 = 600');
    checar(calcularBonus(30.9, 0, 1) === 600, 'T1b bônus usa energia inteira');
    checar(valorAlvo(0, 2) === 90 && valorAlvo(7, 1) === 90 && valorAlvo(0, 1) === 20, 'T2 valores por ciclo');

    let j = novoJogador(1, false);
    j.pontos = 9990;
    let r = somarPontos(j, 20);
    checar(r.extras === 1 && j.reservas === 4 && j.ultimoMarco === 1, 'T3 marco de 10.000 concede reserva');
    r = somarPontos(j, 20);
    checar(r.extras === 0 && j.reservas === 4, 'T3b marco não se repete');

    j = novoJogador(1, false);
    j.reservas = 6; j.pontos = 19990; j.ultimoMarco = 1;
    r = somarPontos(j, 20);
    checar(j.reservas === 6 && j.ultimoMarco === 2 && r.extras === 0, 'T4 limite de 6 reservas e marco registrado');

    j = novoJogador(1, false);
    j.pontos = 999950; j.ultimoMarco = 99; j.reservas = 6;
    r = somarPontos(j, 600);
    checar(j.pontos === PLACAR_MAX && r.maximo === true, 'T5 placar trava em 999.999');

    const ini = { bx: -50, by: 100, vivo: true };
    const ref = ini;
    aplicarWrap(ini);
    checar(ref === ini && ini.vivo === true && ini.bx > LARGURA && ini.bx < LARGURA + MARGEM, 'T6 wrap lateral preserva o inimigo');
    ini.by = ALTURA + MARGEM + 5;
    checar(aplicarWrap(ini) === true && ini.by < 0 && ini.vivo, 'T6b wrap vertical volta pelo topo');

    checar(fatorCiclo(50) === FATOR_CICLO_MAX && fatorCiclo(1) === 1, 'T7 teto de velocidade por ciclo');

    j = novoJogador(1, false);
    for (let o = 0; o < 8; o++) {
      j.onda = o;
      criarOnda(j, rand);
      checar(j.inimigos.length === ONDAS[o].qtd, `T8 onda ${o + 1} cria ${ONDAS[o].qtd} alvos`);
      const n0 = vivos(j);
      for (let k = 0; k < 600; k++) moverInimigos(j, PASSO);
      checar(vivos(j) === n0, `T9 onda ${o + 1}: 10 s de movimento não alteram a contagem`);
      checar(j.inimigos.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)), `T10 onda ${o + 1}: posições finitas`);
    }
    j.ciclo = 30;
    j.onda = 6;
    checar(tetoTiros(j) <= TIROS_INIMIGOS_TETO, 'T11 teto de tiros simultâneos');

    const resultado = falhas.length ? `FALHAS (${falhas.length}/${total}): ${falhas.join(' | ')}` : `TESTES OK (${total})`;
    if (falhas.length) console.error(resultado);
    else console.log(resultado);
    el.jogo.dataset.testes = resultado;
  }

  // ===== INÍCIO =====
  function iniciar() {
    if (!ctx) {
      el.avisoSuporte.hidden = false;
      el.btnJogar.disabled = true;
      console.error('Canvas 2D indisponível.');
      return;
    }
    criarEstrelas();
    ajustarCanvas();
    ligarEntrada();
    atualizarBotoesSom();
    mostrarTela('menu');
    if (TESTE) autoverificar();
    if (DEBUG) window.__pesadelo = { partida, cmd, ONDAS, somarPontos, valorAlvo };
    if (!rafId) rafId = requestAnimationFrame(quadro);
  }

  iniciar();
})();
