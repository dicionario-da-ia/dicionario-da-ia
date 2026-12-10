(function () {
  "use strict";

  // ===== 1. CONFIG =====
  const CONFIG = Object.freeze({
    MUNDO: { L: 1000, A: 625 },
    PASSO: 1 / 120,
    DT_MAX: 0.25,
    DPR_MAX: 2,
    // Faixas verticais (y = linha dos pes)
    Y_HORIZONTE: 122,
    Y_MARGEM: 215,
    Y_FILEIRAS: [300, 385, 470, 555],
    ALTURA_GELO: 34,
    // Margem e iglu
    REFUGIO_X: 70,
    PORTA_X: 840,
    PORTA_FAIXA: 34,
    IGLU_X: 765,
    IGLU_L: 164,
    // Jogador
    JOGADOR_X_INICIAL: 240,
    VEL_ANDAR: 250,
    VEL_AR: 230,
    DUR_SALTO: 0.46,
    ALTURA_ARCO: 56,
    MEIA_LARGURA_PES: 10,
    LIMITE_X: [18, 982],
    // Gelo
    FAIXA_WRAP: [-120, 1120],
    PECA_L: 78,
    PECA_GAP: 6,
    PECAS_POR_GRUPO: 3,
    GRUPOS_POR_FILEIRA: 3,
    FASE_DIVISAO: 3,
    BLOCO_UNIDO_L: 180,
    DIVISAO_SEP_MAX: 76,
    VEL_BASE: 45,
    VEL_INC: 6,
    VEL_MAX: 140,
    // Temperatura e pontos
    TEMP_INICIAL: 45,
    TEMP_CRITICA: 10,
    BLOCOS_IGLU: 15,
    PTS_BLOCO: 10,
    PTS_ENTRADA: 160,
    PTS_GRAU: 10,
    PTS_PEIXE: 200,
    M_MAX: 9,
    RESERVAS_INICIAIS: 3,
    RESERVAS_MAX: 9,
    BONUS_RESERVA: 5000,
    // Perigos e urso
    FASE_URSO: 4,
    URSO_X_INICIAL: 920,
    URSO_HESITACAO: 1.0,
    VEL_URSO_BASE: 70,
    VEL_URSO_INC: 10,
    VEL_URSO_MAX: 150,
    RAIO_CONTATO: 26,
    RAIO_PEIXE: 26,
    RAIO_URSO: 36,
    FASES_POR_TURNO: 4,
    // Tempos de transicao
    T_PERDA: 1.5,
    T_VITORIA: 2.2,
    T_AVISO: 2.0,
    PARTICULAS_MAX: 80,
    CHAVES: { RECORDE: "aurora.recorde", SOM: "aurora.som" },
    CORES: Object.freeze({
      ceuTopo: "#2b2060",
      ceuMeio: "#9b4f9e",
      ceuHorizonte: "#ff8f6b",
      sol: "#ffd36b",
      noiteTopo: "#0b1038",
      noiteHorizonte: "#283a8c",
      aurora1: "#3fe0b0",
      aurora2: "#8a5cff",
      marFundo: "#0a2552",
      marCobalto: "#1d4f9c",
      marReflexo: "#5fa8d9",
      geloTopo: "#f4fbff",
      geloLateral: "#8fd8f2",
      geloAtivo: "#4f9be3",
      geloFissura: "#1d4f96",
      margemNeve: "#e8f1f9",
      margemRocha: "#2b3344",
      iglu: "#eaf4fb",
      igluSombra: "#a7c6de",
      portaLuz: "#ffb347",
      parka: "#2a5bd7",
      capuz: "#f08a24",
      pele: "#f2c29b",
      caranguejo: "#e0482f",
      molusco: "#e7b43a",
      ganso: "#f4f4f4",
      bico: "#f39a2b",
      peixe: "#7ccf4a",
      urso: "#f3efe6",
      alerta: "#ff5a5a"
    }),
    FASES: Object.freeze([
      { perigos: ["ganso"], chancePeixe: 0.55 },
      { perigos: ["caranguejo", "caranguejo"], chancePeixe: 0.48 },
      { perigos: ["molusco", "ganso", "molusco"], chancePeixe: 0.42 },
      { perigos: ["ganso", "caranguejo", "caranguejo"], chancePeixe: 0.38 },
      { perigos: ["caranguejo", "molusco", "molusco"], chancePeixe: 0.35 },
      { perigos: ["ganso", "caranguejo", "molusco"], chancePeixe: 0.32 },
      { perigos: ["caranguejo", "ganso", "molusco", "caranguejo"], chancePeixe: 0.3 },
      { perigos: ["ganso", "molusco", "caranguejo", "ganso"], chancePeixe: 0.3 }
    ])
  });

  const PARAMS_URL = new URLSearchParams(window.location.search);
  const MODO_TESTE = PARAMS_URL.has("teste");
  const MODO_DEBUG = PARAMS_URL.has("debug");

  // ===== 2. UTIL =====
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function wrap(x, min, max) {
    const largura = max - min;
    let r = (x - min) % largura;
    if (r < 0) r += largura;
    return r + min;
  }

  const armazenamento = {
    lerRecorde() {
      try {
        const bruto = window.localStorage.getItem(CONFIG.CHAVES.RECORDE);
        if (bruto === null) return 0;
        const n = Number(bruto);
        return Number.isSafeInteger(n) && n >= 0 ? n : 0;
      } catch (e) {
        console.info("Armazenamento indisponivel para leitura de recorde.");
        return 0;
      }
    },
    salvarRecorde(valor) {
      try {
        const n = Math.max(0, Math.floor(valor));
        window.localStorage.setItem(CONFIG.CHAVES.RECORDE, String(n));
      } catch (e) {
        console.info("Armazenamento indisponivel para gravar recorde.");
      }
    },
    lerSom() {
      try {
        const bruto = window.localStorage.getItem(CONFIG.CHAVES.SOM);
        return bruto === "0" ? false : true;
      } catch (e) {
        console.info("Armazenamento indisponivel para leitura de som.");
        return true;
      }
    },
    salvarSom(ligado) {
      try {
        window.localStorage.setItem(CONFIG.CHAVES.SOM, ligado ? "1" : "0");
      } catch (e) {
        console.info("Armazenamento indisponivel para gravar som.");
      }
    }
  };

  // ===== 3. REGRAS =====
  function multiplicador(fase) {
    return Math.min(Math.max(1, Math.floor(fase)), CONFIG.M_MAX);
  }

  function pontosBloco(fase) {
    return CONFIG.PTS_BLOCO * multiplicador(fase);
  }

  function bonusEntrada(fase, graus) {
    const m = multiplicador(fase);
    const g = Math.max(0, Math.floor(graus));
    return {
      entrada: CONFIG.PTS_ENTRADA * m,
      temp: CONFIG.PTS_GRAU * g * m
    };
  }

  function reservasGanhas(antes, depois) {
    return (
      Math.floor(depois / CONFIG.BONUS_RESERVA) -
      Math.floor(antes / CONFIG.BONUS_RESERVA)
    );
  }

  function somarPontos(est, n) {
    if (n <= 0) return 0;
    const antes = est.pontos;
    est.pontos += n;
    const ganhas = reservasGanhas(antes, est.pontos);
    if (ganhas > 0) {
      est.reservas = Math.min(CONFIG.RESERVAS_MAX, est.reservas + ganhas);
    }
    if (est.pontos > est.recorde) {
      est.recorde = est.pontos;
      est.bateuRecorde = true;
    }
    return ganhas;
  }

  function velocidadeFileira(fase, i) {
    const base = Math.min(
      CONFIG.VEL_MAX,
      CONFIG.VEL_BASE + CONFIG.VEL_INC * (Math.max(1, fase) - 1)
    );
    return Math.min(CONFIG.VEL_MAX, base * (1 + 0.08 * i));
  }

  function sentidoInicial(i) {
    return i % 2 === 0 ? 1 : -1;
  }

  function turno(fase) {
    return Math.floor((Math.max(1, fase) - 1) / CONFIG.FASES_POR_TURNO) % 2 === 0
      ? "dia"
      : "noite";
  }

  // ===== 4. MUNDO =====
  function yNivel(nivel) {
    return nivel < 0 ? CONFIG.Y_MARGEM : CONFIG.Y_FILEIRAS[nivel];
  }

  function calcularCicloDivisao(u) {
    if (u < 0.2) {
      return { abertura: 0, preDivisao: u >= 0.13 };
    }
    if (u < 0.45) {
      const t = (u - 0.2) / 0.25;
      return { abertura: 0.5 - 0.5 * Math.cos(Math.PI * t), preDivisao: false };
    }
    if (u < 0.65) {
      return { abertura: 1, preDivisao: false };
    }
    if (u < 0.9) {
      const t = (u - 0.65) / 0.25;
      return { abertura: 0.5 + 0.5 * Math.cos(Math.PI * t), preDivisao: false };
    }
    return { abertura: 0, preDivisao: false };
  }

  function sincronizarPecasFileira(f, vSep) {
    const minW = CONFIG.FAIXA_WRAP[0];
    const maxW = CONFIG.FAIXA_WRAP[1];
    const vCorrente = f.vel * f.sentido;
    const pecas = [];
    const dividido = f.divide && f.sep > 1.5;

    for (let g = 0; g < f.grupos.length; g++) {
      const gr = f.grupos[g];
      if (!dividido) {
        pecas.push({
          x: wrap(gr.cx - gr.larg * 0.5, minW, maxW),
          l: gr.larg,
          vx: vCorrente,
          lado: 0,
          variante: gr.variante,
          rachando: f.divide && f.preDivisao
        });
      } else {
        const meia = gr.larg * 0.5;
        const d = f.sep * 0.5;
        pecas.push({
          x: wrap(gr.cx - meia - d, minW, maxW),
          l: meia,
          vx: vCorrente - 0.5 * vSep,
          lado: -1,
          variante: gr.variante,
          rachando: false
        });
        pecas.push({
          x: wrap(gr.cx + d, minW, maxW),
          l: meia,
          vx: vCorrente + 0.5 * vSep,
          lado: 1,
          variante: (gr.variante + 1) % 3,
          rachando: false
        });
      }
    }
    f.pecas = pecas;
  }

  function criarFileira(i, fase) {
    const circuito = CONFIG.FAIXA_WRAP[1] - CONFIG.FAIXA_WRAP[0];
    const passoGrupo = circuito / CONFIG.GRUPOS_POR_FILEIRA;
    const offsetInicial = i * 135 + (fase % 3) * 35;
    const grupos = [];

    for (let g = 0; g < CONFIG.GRUPOS_POR_FILEIRA; g++) {
      const cx = wrap(
        CONFIG.FAIXA_WRAP[0] + g * passoGrupo + offsetInicial + CONFIG.BLOCO_UNIDO_L * 0.5,
        CONFIG.FAIXA_WRAP[0],
        CONFIG.FAIXA_WRAP[1]
      );
      grupos.push({
        cx,
        larg: CONFIG.BLOCO_UNIDO_L,
        variante: (i * 3 + g) % 3
      });
    }

    const divide = fase >= CONFIG.FASE_DIVISAO;
    const faseDivisao = divide ? (i * 0.22) % 1 : 0;
    const velDivisao = divide
      ? 0.22 + Math.min(0.16, (fase - CONFIG.FASE_DIVISAO) * 0.025)
      : 0;
    const ciclo = calcularCicloDivisao(faseDivisao);

    const fileira = {
      i,
      y: CONFIG.Y_FILEIRAS[i],
      sentido: sentidoInicial(i),
      vel: velocidadeFileira(fase, i),
      ativada: false,
      divide,
      faseDivisao,
      velDivisao,
      sepMax: CONFIG.DIVISAO_SEP_MAX,
      sep: divide ? ciclo.abertura * CONFIG.DIVISAO_SEP_MAX : 0,
      vSep: 0,
      preDivisao: divide && ciclo.preDivisao,
      grupos,
      pecas: []
    };

    sincronizarPecasFileira(fileira, 0);
    return fileira;
  }

  function moverFileira(f, dt) {
    const dx = f.vel * f.sentido * dt;
    for (let i = 0; i < f.grupos.length; i++) {
      f.grupos[i].cx = wrap(
        f.grupos[i].cx + dx,
        CONFIG.FAIXA_WRAP[0],
        CONFIG.FAIXA_WRAP[1]
      );
    }

    let vSep = 0;
    if (f.divide && dt > 0) {
      const sepAnt = f.sep;
      f.faseDivisao = (f.faseDivisao + f.velDivisao * dt) % 1;
      const ciclo = calcularCicloDivisao(f.faseDivisao);
      f.sep = ciclo.abertura * f.sepMax;
      f.preDivisao = ciclo.preDivisao;
      vSep = (f.sep - sepAnt) / dt;
    }
    f.vSep = vSep;
    sincronizarPecasFileira(f, vSep);
  }

  function pecaSob(f, x) {
    const circuito = CONFIG.FAIXA_WRAP[1] - CONFIG.FAIXA_WRAP[0];
    const margemPes = CONFIG.MEIA_LARGURA_PES - 2; // pes [x-8, x+8] tocando topo visivel [px+4, px+l-4]
    let melhor = null;
    let menorDist = Infinity;
    for (let i = 0; i < f.pecas.length; i++) {
      const p = f.pecas[i];
      for (let k = -1; k <= 1; k++) {
        const px = p.x + k * circuito;
        const topoEsq = px + 4;
        const topoDir = px + p.l - 4;
        if (x + margemPes >= topoEsq && x - margemPes <= topoDir) {
          const distCentro = Math.abs(x - (px + p.l * 0.5));
          if (distCentro < menorDist) {
            menorDist = distCentro;
            melhor = p;
          }
        }
      }
    }
    return melhor;
  }

  function pecaSobAnterior(f, x, dt) {
    const circuito = CONFIG.FAIXA_WRAP[1] - CONFIG.FAIXA_WRAP[0];
    const margemPes = CONFIG.MEIA_LARGURA_PES - 2;
    let melhor = null;
    let menorDist = Infinity;
    for (let i = 0; i < f.pecas.length; i++) {
      const p = f.pecas[i];
      const vx = p.vx !== undefined ? p.vx : f.vel * f.sentido;
      for (let k = -1; k <= 1; k++) {
        const pxAnt = p.x + k * circuito - vx * dt;
        const topoEsq = pxAnt + 4;
        const topoDir = pxAnt + p.l - 4;
        if (x + margemPes >= topoEsq && x - margemPes <= topoDir) {
          const distCentro = Math.abs(x - (pxAnt + p.l * 0.5));
          if (distCentro < menorDist) {
            menorDist = distCentro;
            melhor = p;
          }
        }
      }
    }
    return melhor;
  }

  function criarEntidade(tipo, fileiraIdx, fase, atrasoInicial) {
    const velRef = velocidadeFileira(fase, fileiraIdx);
    const sentido = Math.random() < 0.5 ? 1 : -1;
    const mult =
      tipo === "ganso"
        ? rand(1.0, 1.25)
        : tipo === "peixe"
          ? rand(0.8, 1.1)
          : rand(0.68, 0.98);
    const xInicial =
      atrasoInicial > 0
        ? sentido > 0
          ? -80
          : CONFIG.MUNDO.L + 80
        : rand(120, 880);
    return {
      tipo,
      fileira: fileiraIdx,
      x: xInicial,
      sentido,
      vel: Math.max(38, velRef * mult),
      faseAnim: Math.random(),
      ativo: atrasoInicial <= 0,
      espera: atrasoInicial
    };
  }

  function criarEntidades(fase) {
    const cfgFase = CONFIG.FASES[Math.min(fase - 1, CONFIG.FASES.length - 1)];
    const indices = [0, 1, 2, 3];
    // Embaralhar fileiras para distribuir perigos
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }

    const perigos = [];
    const ocupadas = new Set();
    for (let i = 0; i < cfgFase.perigos.length && i < 4; i++) {
      const idxFileira = indices[i];
      ocupadas.add(idxFileira);
      perigos.push(criarEntidade(cfgFase.perigos[i], idxFileira, fase, rand(0.4, 2.2)));
    }

    const peixes = [];
    for (let f = 0; f < 4; f++) {
      const chance = ocupadas.has(f) ? cfgFase.chancePeixe * 0.55 : cfgFase.chancePeixe;
      if (Math.random() < chance || (f === 1 && peixes.length === 0 && fase <= 2)) {
        peixes.push(criarEntidade("peixe", f, fase, rand(0.6, 3.0)));
      }
    }

    let urso = null;
    if (fase >= CONFIG.FASE_URSO) {
      const velUrso = Math.min(
        CONFIG.VEL_URSO_MAX,
        CONFIG.VEL_URSO_BASE + CONFIG.VEL_URSO_INC * (fase - CONFIG.FASE_URSO)
      );
      urso = {
        x: CONFIG.URSO_X_INICIAL,
        sentido: -1,
        vel: velUrso,
        faseAnim: 0,
        rugindo: 0,
        hesitacao: CONFIG.URSO_HESITACAO
      };
    }

    return { perigos, peixes, urso };
  }

  function atualizarEntidadeFileira(e, dt, ehPeixe) {
    e.faseAnim = (e.faseAnim + dt * (e.tipo === "ganso" ? 3.4 : 2.2)) % 1;
    if (!e.ativo) {
      e.espera -= dt;
      if (e.espera <= 0) {
        e.ativo = true;
        e.sentido = Math.random() < 0.5 ? 1 : -1;
        e.x = e.sentido > 0 ? -70 : CONFIG.MUNDO.L + 70;
      }
      return;
    }

    e.x += e.vel * e.sentido * dt;
    if (e.sentido > 0 && e.x > CONFIG.MUNDO.L + 85) {
      e.ativo = false;
      e.espera = ehPeixe ? rand(2.2, 4.8) : rand(1.0, 3.2);
    } else if (e.sentido < 0 && e.x < -85) {
      e.ativo = false;
      e.espera = ehPeixe ? rand(2.2, 4.8) : rand(1.0, 3.2);
    }
  }

  function atualizarUrso(urso, jogador, dt) {
    if (!urso) return;
    const minUrsoX = CONFIG.REFUGIO_X + CONFIG.RAIO_URSO + 8;
    const maxUrsoX = 940;

    if (urso.rugindo > 0) {
      urso.rugindo = Math.max(0, urso.rugindo - dt);
    }

    if (urso.hesitacao > 0) {
      urso.hesitacao = Math.max(0, urso.hesitacao - dt);
      urso.x += urso.sentido * urso.vel * 0.35 * dt;
    } else if (
      jogador.nivel === -1 &&
      jogador.x > CONFIG.REFUGIO_X &&
      !emTransicao(jogador)
    ) {
      const dx = jogador.x - urso.x;
      if (Math.abs(dx) > 4) {
        urso.sentido = dx > 0 ? 1 : -1;
      }
      urso.x += urso.sentido * urso.vel * 1.08 * dt;
    } else {
      urso.x += urso.sentido * urso.vel * 0.75 * dt;
      if (urso.x <= minUrsoX + 4) urso.sentido = 1;
      if (urso.x >= maxUrsoX - 4) urso.sentido = -1;
    }

    urso.x = clamp(urso.x, minUrsoX, maxUrsoX);
    urso.faseAnim = (urso.faseAnim + dt * 2.1) % 1;
  }

  // ===== 5. JOGADOR =====
  function criarJogador() {
    return {
      x: CONFIG.JOGADOR_X_INICIAL,
      yVisual: CONFIG.Y_MARGEM,
      yPes: CONFIG.Y_MARGEM,
      nivel: -1,
      alvo: -1,
      t: 0,
      sentidoOlhar: 1,
      estado: "parado",
      fasePassos: 0,
      dirExpulsao: 1,
      timerEstado: 0
    };
  }

  function apoiado(j) {
    return j.estado === "parado" || j.estado === "correndo" || j.estado === "pousando";
  }

  function emTransicao(j) {
    return (
      j.estado === "caindo" ||
      j.estado === "congelado" ||
      j.estado === "expulso" ||
      j.estado === "entrando"
    );
  }

  function iniciarSalto(est, dir) {
    const j = est.jogador;
    if (!apoiado(j) || emTransicao(j)) return false;
    const alvo = j.nivel + dir;
    if (alvo < -1 || alvo > 3) return false; // INV-04
    j.alvo = alvo;
    j.estado = "ar";
    j.t = 0;
    audio.tocar("salto");
    emitirParticulas(est, j.x, j.yPes, 5, "#ffffff", 45);
    return true;
  }

  function cairNaAgua(est) {
    const j = est.jogador;
    if (est.estado !== "jogando") return;
    j.estado = "caindo";
    j.timerEstado = 0;
    emitirParticulas(est, j.x, j.yPes, 16, "#8fd8f2", 120);
    emitirParticulas(est, j.x, j.yPes, 8, "#ffffff", 95);
    perderTentativa(est, "agua");
  }

  function construirBloco(est, fileira) {
    if (est.blocos >= CONFIG.BLOCOS_IGLU || fileira.ativada) return false;
    fileira.ativada = true;
    est.blocos += 1;
    est.destaqueBloco = 1.0;

    const pts = pontosBloco(est.fase);
    const reservasExtras = somarPontos(est, pts);
    adicionarTextoFlutuante(est, est.jogador.x, est.jogador.yPes - 42, "+" + pts, "#eaf7ff");
    if (reservasExtras > 0) {
      adicionarTextoFlutuante(est, est.jogador.x, est.jogador.yPes - 64, "+1 Reserva!", "#ffd36b");
    }

    emitirParticulas(est, CONFIG.PORTA_X, CONFIG.Y_MARGEM - 36, 10, "#fff4d2", 80);
    audio.tocar("bloco");

    // 4 fileiras azuis -> renovam para brancas sem 5o bloco automatico
    let todasAzuis = true;
    for (let i = 0; i < est.fileiras.length; i++) {
      if (!est.fileiras[i].ativada) {
        todasAzuis = false;
        break;
      }
    }
    if (todasAzuis) {
      for (let i = 0; i < est.fileiras.length; i++) {
        est.fileiras[i].ativada = false;
      }
    }

    if (est.blocos === CONFIG.BLOCOS_IGLU) {
      est.portaAberta = true;
      audio.tocar("porta");
      ui.aviso("Iglu pronto. Volte à porta!", 2.6);
      emitirParticulas(est, CONFIG.PORTA_X, CONFIG.Y_MARGEM - 28, 18, "#ffb347", 110);
    }
    return true;
  }

  function inverterCorrente(est) {
    if (est.estado !== "jogando") return false;
    const j = est.jogador;
    // INV-05: apenas apoiado em fileira de gelo
    if (!apoiado(j) || j.nivel < 0) return false;
    const f = est.fileiras[j.nivel];
    if (!f) return false;

    f.sentido *= -1;
    // INV-10: custa 1 bloco se blocos < 15; iglu completo nao desconta
    if (est.blocos < CONFIG.BLOCOS_IGLU) {
      if (est.blocos > 0) {
        est.blocos -= 1;
        adicionarTextoFlutuante(est, CONFIG.PORTA_X, CONFIG.Y_MARGEM - 52, "-1 bloco", "#ffb347");
      }
    }
    est.portaAberta = est.blocos === CONFIG.BLOCOS_IGLU;
    audio.tocar("inverter");
    emitirParticulas(est, j.x, j.yPes - 4, 10, "#8fd8f2", 90);
    return true;
  }

  function pousar(est) {
    const j = est.jogador;
    j.nivel = j.alvo;
    j.t = 0;
    j.yPes = yNivel(j.nivel);
    j.yVisual = j.yPes;

    if (j.nivel === -1) {
      j.estado = "pousando";
      j.timerEstado = 0.08;
      audio.tocar("pouso");
      emitirParticulas(est, j.x, j.yPes, 6, "#e8f1f9", 45);
      return;
    }

    const fileira = est.fileiras[j.nivel];
    const peca = pecaSob(fileira, j.x);
    if (!peca) {
      cairNaAgua(est);
      return;
    }

    j.estado = "pousando";
    j.timerEstado = 0.08;
    audio.tocar("pouso");
    emitirParticulas(est, j.x, j.yPes, 7, "#ffffff", 55);

    if (!fileira.ativada && est.blocos < CONFIG.BLOCOS_IGLU) {
      construirBloco(est, fileira);
    }
  }

  function atualizarJogador(est, dt) {
    const j = est.jogador;

    if (j.estado === "expulso") {
      j.timerEstado -= dt;
      j.x += j.dirExpulsao * 185 * dt;
      j.yVisual = j.yPes - Math.sin((1 - j.timerEstado / 0.35) * Math.PI) * 14;
      if (j.timerEstado <= 0) {
        cairNaAgua(est);
      }
      return;
    }

    if (j.estado === "caindo") {
      j.timerEstado += dt;
      j.yVisual = j.yPes + Math.min(34, j.timerEstado * 52);
      return;
    }

    if (j.estado === "congelado") {
      j.timerEstado += dt;
      return;
    }

    if (j.estado === "entrando") {
      j.timerEstado += dt;
      j.x = lerp(j.x, CONFIG.PORTA_X, Math.min(1, dt * 8));
      j.yVisual = CONFIG.Y_MARGEM - 4;
      return;
    }

    if (j.estado === "pousando") {
      j.timerEstado -= dt;
      if (j.timerEstado <= 0) {
        j.estado = "parado";
      }
    }

    // Arraste da plataforma quando apoiado em gelo (inclui abertura/fechamento das metades)
    if (apoiado(j) && j.nivel >= 0) {
      const f = est.fileiras[j.nivel];
      const pecaArraste = pecaSobAnterior(f, j.x, dt) || pecaSob(f, j.x);
      const vxPeca =
        pecaArraste && pecaArraste.vx !== undefined
          ? pecaArraste.vx
          : f.vel * f.sentido;
      j.x += vxPeca * dt;
      // Se o bloco acabou de rachar exatamente sob os pes, acomoda na metade escolhida
      if (pecaArraste && pecaArraste.lado && f.vSep > 0 && comandos.eixoX === 0) {
        j.x += pecaArraste.lado * 10 * dt;
      }
    }

    // Movimento lateral do jogador
    if (comandos.eixoX !== 0) {
      j.sentidoOlhar = comandos.eixoX;
      const vel = j.estado === "ar" ? CONFIG.VEL_AR : CONFIG.VEL_ANDAR;
      j.x += comandos.eixoX * vel * dt;
      if (apoiado(j)) {
        j.estado = "correndo";
        j.fasePassos = (j.fasePassos + dt * 11) % (Math.PI * 2);
      }
    } else if (j.estado === "correndo") {
      j.estado = "parado";
    }

    j.x = clamp(j.x, CONFIG.LIMITE_X[0], CONFIG.LIMITE_X[1]);
    if (apoiado(j) && j.nivel >= 0 && !pecaSob(est.fileiras[j.nivel], j.x)) {
      cairNaAgua(est);
      return;
    }

    // Comandos de borda (salto e inverter)
    if (comandos.inverter) {
      comandos.inverter = false;
      inverterCorrente(est);
    }

    if (comandos.cima) {
      // Se estiver na porta aberta na margem, cima tambem aciona entrada
      if (
        apoiado(j) &&
        j.nivel === -1 &&
        est.portaAberta &&
        Math.abs(j.x - CONFIG.PORTA_X) < CONFIG.PORTA_FAIXA
      ) {
        comandos.cima = false;
        entrarIglu(est);
        return;
      }
      comandos.cima = false;
      iniciarSalto(est, -1);
    } else if (comandos.baixo) {
      comandos.baixo = false;
      iniciarSalto(est, 1);
    }

    // Evolucao do salto
    if (j.estado === "ar") {
      j.t += dt / CONFIG.DUR_SALTO;
      if (j.t >= 1) {
        pousar(est);
      } else {
        j.yPes = lerp(yNivel(j.nivel), yNivel(j.alvo), j.t);
        j.yVisual = j.yPes - Math.sin(Math.PI * j.t) * CONFIG.ALTURA_ARCO;
      }
    } else {
      j.yPes = yNivel(j.nivel);
      j.yVisual = j.yPes;
    }
  }

  // ===== 6. COLISAO & TRANSICOES DE PARTIDA =====
  function perderTentativa(est, causa) {
    // INV-08: executa uma unica vez por ocorrencia
    if (est.estado !== "jogando") return false;
    est.estado = "perdeu";
    est.causaPerda = causa;
    est.timerTransicao = CONFIG.T_PERDA;
    ui.setEstadoApp("perdeu");

    if (causa === "agua") {
      audio.tocar("agua");
      ui.aviso("Caiu na água gelada!", 1.3);
    } else if (causa === "congelar") {
      est.jogador.estado = "congelado";
      est.jogador.timerEstado = 0;
      audio.tocar("congelar");
      ui.aviso("0°! Congelou!", 1.4);
    } else if (causa === "urso") {
      est.jogador.estado = "caindo";
      if (est.urso) est.urso.rugindo = 0.9;
      audio.tocar("urso");
      ui.aviso("O urso polar alcançou você!", 1.4);
    }
    return true;
  }

  function entrarIglu(est) {
    // INV-09: credita bonus uma unica vez
    if (est.estado !== "jogando" || est.bonusCreditado || !est.portaAberta) {
      return false;
    }
    est.bonusCreditado = true;
    est.estado = "vitoria";
    est.timerTransicao = CONFIG.T_VITORIA;
    est.jogador.estado = "entrando";
    est.jogador.timerEstado = 0;
    ui.setEstadoApp("vitoria");

    const graus = Math.max(0, Math.floor(est.temperatura));
    const bonus = bonusEntrada(est.fase, graus);
    const r1 = somarPontos(est, bonus.entrada);
    const r2 = somarPontos(est, bonus.temp);
    const totalBonus = bonus.entrada + bonus.temp;

    adicionarTextoFlutuante(
      est,
      CONFIG.PORTA_X - 20,
      CONFIG.Y_MARGEM - 66,
      "+" + bonus.entrada + " iglu  +" + bonus.temp + " (" + graus + "°)",
      "#ffd36b"
    );
    if (r1 + r2 > 0) {
      adicionarTextoFlutuante(
        est,
        CONFIG.PORTA_X - 20,
        CONFIG.Y_MARGEM - 92,
        "+" + (r1 + r2) + " Reserva!",
        "#3fe0b0"
      );
    }

    audio.tocar("entrar");
    ui.aviso("Abrigo seguro! Bônus +" + totalBonus, 2.0);
    emitirParticulas(est, CONFIG.PORTA_X, CONFIG.Y_MARGEM - 24, 22, "#ffb347", 120);
    return true;
  }

  function verificarColisoes(est) {
    if (est.estado !== "jogando") return;
    const j = est.jogador;
    if (j.estado === "expulso" || emTransicao(j)) return;

    // Porta aberta na margem: entrar ao caminhar/pousar no centro do arco da porta
    if (
      apoiado(j) &&
      j.nivel === -1 &&
      est.portaAberta &&
      Math.abs(j.x - CONFIG.PORTA_X) <= 22
    ) {
      entrarIglu(est);
      return;
    }

    // Urso polar na margem (respeitando refugio a esquerda - INV-07)
    if (
      est.urso &&
      apoiado(j) &&
      j.nivel === -1 &&
      j.x > CONFIG.REFUGIO_X &&
      Math.abs(est.urso.x - j.x) < CONFIG.RAIO_URSO
    ) {
      j.x = Math.max(CONFIG.LIMITE_X[0], j.x - 36);
      perderTentativa(est, "urso");
      return;
    }

    // Peixes: coleta apoiado na fileira ou na metade final/inicial do salto sobre ela
    for (let i = 0; i < est.peixes.length; i++) {
      const p = est.peixes[i];
      if (!p.ativo) continue;
      const naFileira =
        (apoiado(j) && j.nivel === p.fileira) ||
        (j.estado === "ar" &&
          ((j.alvo === p.fileira && j.t >= 0.58) ||
            (j.nivel === p.fileira && j.t <= 0.32)));
      if (naFileira && Math.abs(p.x - j.x) < CONFIG.RAIO_PEIXE) {
        p.ativo = false;
        p.espera = rand(3.2, 6.0);
        const extras = somarPontos(est, CONFIG.PTS_PEIXE);
        audio.tocar("peixe");
        emitirParticulas(est, p.x, yNivel(p.fileira) - 8, 12, "#7ccf4a", 95);
        emitirParticulas(est, p.x, yNivel(p.fileira) - 4, 8, "#8fd8f2", 80);
        adicionarTextoFlutuante(
          est,
          p.x,
          yNivel(p.fileira) - 34,
          "+" + CONFIG.PTS_PEIXE,
          "#9ef567"
        );
        if (extras > 0) {
          adicionarTextoFlutuante(est, p.x, yNivel(p.fileira) - 56, "+1 Reserva!", "#ffd36b");
        }
      }
    }

    // Perigos: INV-06 dano somente com jogador apoiado
    if (apoiado(j) && j.nivel >= 0) {
      for (let i = 0; i < est.perigos.length; i++) {
        const e = est.perigos[i];
        if (!e.ativo || e.fileira !== j.nivel) continue;
        if (Math.abs(e.x - j.x) < CONFIG.RAIO_CONTATO) {
          j.estado = "expulso";
          j.dirExpulsao = e.sentido;
          j.timerEstado = 0.32;
          audio.tocar("pouso");
          emitirParticulas(est, j.x, j.yPes - 12, 10, "#ff8f6b", 85);
          return;
        }
      }
    }
  }

  // Particulas e textos flutuantes
  function emitirParticulas(est, x, y, qtd, cor, velMax) {
    if (prefereMovimentoReduzido) qtd = Math.min(3, qtd);
    for (let i = 0; i < qtd; i++) {
      if (est.particulas.length >= CONFIG.PARTICULAS_MAX) {
        est.particulas.shift();
      }
      const ang = rand(-Math.PI, 0);
      const v = rand(velMax * 0.3, velMax);
      est.particulas.push({
        x,
        y,
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v - 20,
        vida: rand(0.35, 0.75),
        vidaMax: 0.75,
        raio: rand(2, 4.5),
        cor
      });
    }
  }

  function adicionarTextoFlutuante(est, x, y, texto, cor) {
    est.textos.push({
      x: clamp(x, 70, 930),
      y,
      texto,
      cor,
      vida: 1.15,
      vidaMax: 1.15
    });
  }

  function atualizarEfeitos(est, dt) {
    if (est.destaqueBloco > 0) {
      est.destaqueBloco = Math.max(0, est.destaqueBloco - dt * 1.8);
    }
    for (let i = est.particulas.length - 1; i >= 0; i--) {
      const pt = est.particulas[i];
      pt.vida -= dt;
      if (pt.vida <= 0) {
        est.particulas.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 210 * dt;
    }
    for (let i = est.textos.length - 1; i >= 0; i--) {
      const tx = est.textos[i];
      tx.vida -= dt;
      if (tx.vida <= 0) {
        est.textos.splice(i, 1);
        continue;
      }
      tx.y -= 26 * dt;
    }
  }

  // ===== 7. ENTRADA =====
  const comandos = {
    eixoX: 0,
    cima: false,
    baixo: false,
    inverter: false
  };

  const teclasAtivas = {
    esquerda: false,
    direita: false
  };

  const ponteirosAtivos = new Map();

  function recalcularEixoX() {
    let esq = teclasAtivas.esquerda;
    let dir = teclasAtivas.direita;
    ponteirosAtivos.forEach((info) => {
      if (info.acao === "esquerda") esq = true;
      if (info.acao === "direita") dir = true;
    });
    comandos.eixoX = (dir ? 1 : 0) - (esq ? 1 : 0);
  }

  function liberarTudo() {
    teclasAtivas.esquerda = false;
    teclasAtivas.direita = false;
    ponteirosAtivos.forEach((info) => {
      if (info.botao) info.botao.classList.remove("ativo");
    });
    ponteirosAtivos.clear();
    comandos.eixoX = 0;
    comandos.cima = false;
    comandos.baixo = false;
    comandos.inverter = false;
  }

  function acionarAcaoDiscreta(acao) {
    audio.iniciar();
    if (acao === "jogar") {
      iniciarNovaPartida();
    } else if (acao === "pausa") {
      if (jogo.estado === "jogando") pausarJogo();
      else if (jogo.estado === "pausado") retomarJogo();
    } else if (acao === "continuar") {
      if (jogo.estado === "pausado") retomarJogo();
    } else if (acao === "reiniciar") {
      iniciarNovaPartida();
    } else if (acao === "som") {
      alternarSom();
    } else if (jogo.estado === "jogando") {
      if (acao === "cima") comandos.cima = true;
      else if (acao === "baixo") comandos.baixo = true;
      else if (acao === "inverter") comandos.inverter = true;
    }
  }

  function configurarEntrada() {
    window.addEventListener("keydown", (ev) => {
      const cod = ev.code;
      const ehTeclaJogo =
        cod === "ArrowLeft" ||
        cod === "ArrowRight" ||
        cod === "ArrowUp" ||
        cod === "ArrowDown" ||
        cod === "KeyA" ||
        cod === "KeyD" ||
        cod === "KeyW" ||
        cod === "KeyS" ||
        cod === "Space";

      if (ehTeclaJogo && jogo.estado === "jogando") {
        ev.preventDefault();
      }

      if (cod === "KeyM" && !ev.repeat) {
        audio.iniciar();
        alternarSom();
        return;
      }

      if ((cod === "KeyP" || cod === "Escape") && !ev.repeat) {
        if (jogo.estado === "jogando") {
          ev.preventDefault();
          pausarJogo();
        } else if (jogo.estado === "pausado") {
          ev.preventDefault();
          retomarJogo();
        }
        return;
      }

      if (jogo.estado !== "jogando") return;
      audio.iniciar();

      if (cod === "ArrowLeft" || cod === "KeyA") {
        teclasAtivas.esquerda = true;
        recalcularEixoX();
      } else if (cod === "ArrowRight" || cod === "KeyD") {
        teclasAtivas.direita = true;
        recalcularEixoX();
      } else if ((cod === "ArrowUp" || cod === "KeyW") && !ev.repeat) {
        comandos.cima = true;
      } else if ((cod === "ArrowDown" || cod === "KeyS") && !ev.repeat) {
        comandos.baixo = true;
      } else if (cod === "Space" && !ev.repeat) {
        comandos.inverter = true;
      }
    });

    window.addEventListener("keyup", (ev) => {
      const cod = ev.code;
      if (cod === "ArrowLeft" || cod === "KeyA") {
        teclasAtivas.esquerda = false;
        recalcularEixoX();
      } else if (cod === "ArrowRight" || cod === "KeyD") {
        teclasAtivas.direita = false;
        recalcularEixoX();
      }
    });

    // Controles de toque via Pointer Events (suporta multiplos dedos simultaneos)
    const areaControles = document.getElementById("controles");
    if (areaControles) {
      areaControles.addEventListener("pointerdown", (ev) => {
        const btn = ev.target.closest("[data-acao]");
        if (!btn) return;
        ev.preventDefault();
        audio.iniciar();
        const acao = btn.getAttribute("data-acao");
        try {
          btn.setPointerCapture(ev.pointerId);
        } catch (e) {
          // Ignorar falha opcional de capture
        }
        btn.classList.add("ativo");
        ponteirosAtivos.set(ev.pointerId, { acao, botao: btn });

        if (acao === "esquerda" || acao === "direita") {
          recalcularEixoX();
        } else {
          acionarAcaoDiscreta(acao);
        }
      });

      const liberarPonteiro = (ev) => {
        const info = ponteirosAtivos.get(ev.pointerId);
        if (!info) return;
        if (info.botao) info.botao.classList.remove("ativo");
        ponteirosAtivos.delete(ev.pointerId);
        recalcularEixoX();
      };

      areaControles.addEventListener("pointerup", liberarPonteiro);
      areaControles.addEventListener("pointercancel", liberarPonteiro);
      areaControles.addEventListener("lostpointercapture", liberarPonteiro);
    }

    // Botoes de interface (HUD e dialogos)
    document.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-acao]");
      if (!btn) return;
      if (btn.closest("#controles")) return; // ja tratado em pointerdown
      const acao = btn.getAttribute("data-acao");
      acionarAcaoDiscreta(acao);
    });

    // Impedir Escape nativo de fechar dialogos sem passar pela maquina de estados
    const dialogos = document.querySelectorAll("dialog");
    dialogos.forEach((dlg) => {
      dlg.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        if (jogo.estado === "pausado") retomarJogo();
      });
    });

    window.addEventListener("blur", () => {
      liberarTudo();
    });
  }

  // ===== 8. AUDIO =====
  const audio = (function criarAudio() {
    let ctx = null;
    let master = null;
    let compressor = null;
    let bufferRuido = null;
    let disponivel = true;
    const vozes = [];
    const MAX_VOZES = 8;

    function garantirContexto() {
      if (!disponivel) return false;
      if (ctx) return true;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) {
          disponivel = false;
          ui.marcarSomIndisponivel();
          console.info("Web Audio API ausente neste navegador.");
          return false;
        }
        ctx = new Ctx();
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.ratio.value = 6;
        master = ctx.createGain();
        master.gain.value = jogo.somLigado ? 0.45 : 0;
        compressor.connect(master);
        master.connect(ctx.destination);

        // Buffer de 1s de ruido branco
        const tam = ctx.sampleRate;
        bufferRuido = ctx.createBuffer(1, tam, ctx.sampleRate);
        const canal = bufferRuido.getChannelData(0);
        for (let i = 0; i < tam; i++) {
          canal[i] = Math.random() * 2 - 1;
        }
        return true;
      } catch (e) {
        disponivel = false;
        ui.marcarSomIndisponivel();
        console.info("Audio bloqueado ou indisponivel.");
        return false;
      }
    }

    function registrarVoz(ganho, fim) {
      const agora = ctx.currentTime;
      for (let i = vozes.length - 1; i >= 0; i--) {
        if (vozes[i].fim <= agora) vozes.splice(i, 1);
      }
      if (vozes.length >= MAX_VOZES) {
        const antiga = vozes.shift();
        try {
          antiga.ganho.gain.cancelScheduledValues(agora);
          antiga.ganho.gain.setTargetAtTime(0.0001, agora, 0.015);
        } catch (e) {
          // Ignorar
        }
      }
      vozes.push({ ganho, fim });
    }

    function notaOsc(tipo, fIni, fFim, tIni, dur, vol) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = tipo;
      osc.frequency.setValueAtTime(fIni, tIni);
      if (fFim !== fIni) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fFim), tIni + dur);
      }
      g.gain.setValueAtTime(0.0001, tIni);
      g.gain.linearRampToValueAtTime(vol, tIni + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, tIni + dur + 0.045);
      osc.connect(g);
      g.connect(compressor);
      osc.start(tIni);
      osc.stop(tIni + dur + 0.055);
      registrarVoz(g, tIni + dur + 0.06);
    }

    function notaRuido(tipoFiltro, fIni, fFim, q, tIni, dur, vol) {
      if (!bufferRuido) return;
      const src = ctx.createBufferSource();
      src.buffer = bufferRuido;
      src.loop = true;
      const filtro = ctx.createBiquadFilter();
      filtro.type = tipoFiltro;
      filtro.Q.value = q;
      filtro.frequency.setValueAtTime(fIni, tIni);
      if (fFim !== fIni) {
        filtro.frequency.exponentialRampToValueAtTime(Math.max(40, fFim), tIni + dur);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tIni);
      g.gain.linearRampToValueAtTime(vol, tIni + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tIni + dur + 0.045);
      src.connect(filtro);
      filtro.connect(g);
      g.connect(compressor);
      src.start(tIni);
      src.stop(tIni + dur + 0.055);
      registrarVoz(g, tIni + dur + 0.06);
    }

    return {
      iniciar() {
        if (!garantirContexto()) return;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      },
      setLigado(bool) {
        jogo.somLigado = Boolean(bool);
        armazenamento.salvarSom(jogo.somLigado);
        if (ctx && master) {
          const t = ctx.currentTime;
          master.gain.cancelScheduledValues(t);
          master.gain.setTargetAtTime(jogo.somLigado ? 0.45 : 0, t, 0.02);
        }
      },
      suspender() {
        if (ctx && ctx.state === "running") {
          ctx.suspend().catch(() => {});
        }
      },
      retomar() {
        if (ctx && ctx.state === "suspended" && jogo.somLigado) {
          ctx.resume().catch(() => {});
        }
      },
      ehDisponivel() {
        return disponivel;
      },
      tocar(nome) {
        if (!jogo.somLigado || !disponivel) return;
        if (!garantirContexto()) return;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        try {
          const t = ctx.currentTime;
          switch (nome) {
            case "salto":
              notaRuido("bandpass", 1200, 2500, 2.2, t, 0.12, 0.24);
              notaOsc("sine", 280, 520, t, 0.1, 0.14);
              break;
            case "pouso":
              notaOsc("sine", 145, 78, t, 0.09, 0.26);
              notaRuido("lowpass", 650, 220, 1.0, t, 0.06, 0.14);
              break;
            case "bloco":
              notaOsc("triangle", 1320, 1320, t, 0.18, 0.24);
              notaOsc("triangle", 1760, 1760, t + 0.045, 0.22, 0.22);
              break;
            case "peixe":
              notaOsc("sine", 580, 1120, t, 0.14, 0.22);
              notaOsc("sine", 980, 1350, t + 0.08, 0.07, 0.18);
              notaOsc("sine", 1200, 1620, t + 0.14, 0.08, 0.18);
              break;
            case "inverter": {
              const osc = ctx.createOscillator();
              const fil = ctx.createBiquadFilter();
              const g = ctx.createGain();
              osc.type = "sawtooth";
              osc.frequency.setValueAtTime(190, t);
              osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
              fil.type = "bandpass";
              fil.Q.value = 2.4;
              fil.frequency.setValueAtTime(300, t);
              fil.frequency.exponentialRampToValueAtTime(950, t + 0.18);
              g.gain.setValueAtTime(0.0001, t);
              g.gain.linearRampToValueAtTime(0.24, t + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
              osc.connect(fil);
              fil.connect(g);
              g.connect(compressor);
              osc.start(t);
              osc.stop(t + 0.23);
              registrarVoz(g, t + 0.24);
              break;
            }
            case "alerta":
              notaOsc("sine", 880, 860, t, 0.08, 0.2);
              break;
            case "porta":
              notaOsc("triangle", 523.25, 523.25, t, 0.45, 0.22);
              notaOsc("triangle", 659.25, 659.25, t + 0.04, 0.45, 0.2);
              notaOsc("triangle", 783.99, 783.99, t + 0.08, 0.5, 0.22);
              break;
            case "entrar": {
              const notas = [523.25, 659.25, 783.99, 1046.5];
              for (let i = 0; i < notas.length; i++) {
                notaOsc("triangle", notas[i], notas[i], t + i * 0.11, 0.2, 0.24);
              }
              break;
            }
            case "agua":
              notaRuido("lowpass", 900, 180, 1.4, t, 0.48, 0.36);
              notaOsc("sine", 210, 68, t, 0.35, 0.24);
              break;
            case "congelar": {
              const cristal = [1480, 1180, 920, 680, 440];
              for (let i = 0; i < cristal.length; i++) {
                notaOsc("triangle", cristal[i], cristal[i] * 0.92, t + i * 0.11, 0.18, 0.2);
              }
              break;
            }
            case "urso": {
              const osc = ctx.createOscillator();
              const lfo = ctx.createOscillator();
              const lfoG = ctx.createGain();
              const fil = ctx.createBiquadFilter();
              const g = ctx.createGain();
              osc.type = "sawtooth";
              osc.frequency.setValueAtTime(95, t);
              osc.frequency.linearRampToValueAtTime(68, t + 0.48);
              lfo.frequency.value = 18;
              lfoG.gain.value = 14;
              lfo.connect(lfoG);
              lfoG.connect(osc.frequency);
              fil.type = "lowpass";
              fil.frequency.value = 380;
              g.gain.setValueAtTime(0.0001, t);
              g.gain.linearRampToValueAtTime(0.32, t + 0.03);
              g.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
              osc.connect(fil);
              fil.connect(g);
              g.connect(compressor);
              osc.start(t);
              lfo.start(t);
              osc.stop(t + 0.54);
              lfo.stop(t + 0.54);
              registrarVoz(g, t + 0.55);
              break;
            }
            case "perdeu":
              notaOsc("triangle", 392, 380, t, 0.16, 0.22);
              notaOsc("triangle", 329.6, 320, t + 0.15, 0.16, 0.22);
              notaOsc("triangle", 261.6, 248, t + 0.3, 0.26, 0.24);
              break;
            case "fim": {
              const seq = [392, 349.2, 329.6, 293.7, 220];
              for (let i = 0; i < seq.length; i++) {
                notaOsc("triangle", seq[i], seq[i] * 0.97, t + i * 0.22, 0.28, 0.24);
              }
              break;
            }
          }
        } catch (e) {
          // Segue sem interromper o loop
        }
      }
    };
  })();

  // ===== 9. RENDER =====
  const canvas = document.getElementById("cena");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const palco = document.getElementById("palco");

  let prefereMovimentoReduzido = false;
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefereMovimentoReduzido = mq.matches;
    if (mq.addEventListener) {
      mq.addEventListener("change", (e) => {
        prefereMovimentoReduzido = e.matches;
      });
    }
  }

  const vista = {
    cssL: 1000,
    cssA: 625,
    dpr: 1,
    escala: 1,
    offX: 0,
    offY: 0
  };

  const caches = {
    fundoDia: null,
    fundoNoite: null,
    pecas: new Map()
  };

  const estrelas = [];
  const flocosNeve = [];
  for (let i = 0; i < 65; i++) {
    estrelas.push({
      x: (i * 173) % 1000,
      y: 8 + ((i * 89) % 104),
      r: 0.8 + (i % 3) * 0.65,
      fase: i * 0.7
    });
  }
  for (let i = 0; i < 38; i++) {
    flocosNeve.push({
      x: (i * 257) % 1000,
      y: (i * 163) % 625,
      r: 1.2 + (i % 3) * 0.8,
      vx: -12 - (i % 5) * 4,
      vy: 18 + (i % 4) * 7
    });
  }

  function criarBufferCanvas(larg, alt) {
    const c = document.createElement("canvas");
    c.width = larg;
    c.height = alt;
    return c;
  }

  function gerarCacheFundo(modoTurno) {
    const c = criarBufferCanvas(1000, 625);
    const g = c.getContext("2d");
    const ehNoite = modoTurno === "noite";

    // Ceu
    const gradCeu = g.createLinearGradient(0, 0, 0, CONFIG.Y_HORIZONTE);
    if (ehNoite) {
      gradCeu.addColorStop(0, CONFIG.CORES.noiteTopo);
      gradCeu.addColorStop(0.65, "#192668");
      gradCeu.addColorStop(1, CONFIG.CORES.noiteHorizonte);
    } else {
      gradCeu.addColorStop(0, CONFIG.CORES.ceuTopo);
      gradCeu.addColorStop(0.45, "#633686");
      gradCeu.addColorStop(0.75, CONFIG.CORES.ceuMeio);
      gradCeu.addColorStop(0.93, CONFIG.CORES.ceuHorizonte);
      gradCeu.addColorStop(1, "#ffc573");
    }
    g.fillStyle = gradCeu;
    g.fillRect(0, 0, 1000, CONFIG.Y_HORIZONTE + 4);

    // Brilho solar ou luar no horizonte
    const brilho = g.createRadialGradient(
      500,
      CONFIG.Y_HORIZONTE,
      8,
      500,
      CONFIG.Y_HORIZONTE,
      ehNoite ? 210 : 280
    );
    if (ehNoite) {
      brilho.addColorStop(0, "rgba(130, 235, 200, 0.35)");
      brilho.addColorStop(0.5, "rgba(138, 92, 255, 0.16)");
      brilho.addColorStop(1, "rgba(11, 16, 56, 0)");
    } else {
      brilho.addColorStop(0, "rgba(255, 238, 165, 0.92)");
      brilho.addColorStop(0.35, "rgba(255, 175, 105, 0.5)");
      brilho.addColorStop(0.75, "rgba(255, 120, 140, 0.15)");
      brilho.addColorStop(1, "rgba(43, 32, 96, 0)");
    }
    g.fillStyle = brilho;
    g.fillRect(150, 0, 700, CONFIG.Y_HORIZONTE + 10);

    // Cortinas suaves de aurora no ceu diurno/crepuscular (fiel as imagens 1-6)
    if (!ehNoite) {
      for (let i = 0; i < 5; i++) {
        const ax = 180 + i * 155;
        const gradAur = g.createLinearGradient(ax, 10, ax + 30, CONFIG.Y_HORIZONTE - 10);
        gradAur.addColorStop(0, "rgba(63, 224, 176, 0)");
        gradAur.addColorStop(0.5, i % 2 === 0 ? "rgba(110, 235, 175, 0.22)" : "rgba(185, 110, 245, 0.2)");
        gradAur.addColorStop(1, "rgba(255, 180, 120, 0)");
        g.fillStyle = gradAur;
        g.beginPath();
        g.moveTo(ax - 35, 12);
        g.quadraticCurveTo(ax + 15, 65, ax - 10, CONFIG.Y_HORIZONTE - 6);
        g.lineTo(ax + 48, CONFIG.Y_HORIZONTE - 6);
        g.quadraticCurveTo(ax + 65, 60, ax + 20, 12);
        g.closePath();
        g.fill();
      }
    }

    // Mar distante entre o horizonte (122) e a margem (162)
    const gradMarDist = g.createLinearGradient(0, CONFIG.Y_HORIZONTE, 0, 172);
    if (ehNoite) {
      gradMarDist.addColorStop(0, "#1d3175");
      gradMarDist.addColorStop(1, "#0f2354");
    } else {
      gradMarDist.addColorStop(0, "#d17a8e");
      gradMarDist.addColorStop(0.45, "#6f5d96");
      gradMarDist.addColorStop(1, "#274985");
    }
    g.fillStyle = gradMarDist;
    g.fillRect(0, CONFIG.Y_HORIZONTE, 1000, 52);

    // Reflexo do sol no mar distante
    if (!ehNoite) {
      for (let i = 0; i < 8; i++) {
        const ry = CONFIG.Y_HORIZONTE + 3 + i * 4.5;
        const rw = 140 - i * 12;
        g.fillStyle = "rgba(255, 222, 145, " + (0.55 - i * 0.05) + ")";
        g.fillRect(500 - rw * 0.5, ry, rw, 2.2);
      }
    }

    // Geleiras rasas no horizonte
    g.fillStyle = ehNoite ? "#5b7bb2" : "#b9cee6";
    const geleiras = [
      [30, 133, 145, 5],
      [220, 138, 88, 4],
      [630, 135, 95, 4],
      [815, 131, 160, 5]
    ];
    for (let i = 0; i < geleiras.length; i++) {
      const gl = geleiras[i];
      g.beginPath();
      g.ellipse(gl[0] + gl[2] * 0.5, gl[1], gl[2] * 0.5, gl[3], 0, Math.PI, 0);
      g.fill();
    }

    // Mar principal (canal das 4 fileiras)
    const gradMar = g.createLinearGradient(0, 225, 0, 625);
    gradMar.addColorStop(0, ehNoite ? "#0d2554" : "#1c4a8f");
    gradMar.addColorStop(0.28, CONFIG.CORES.marCobalto);
    gradMar.addColorStop(0.7, "#0e316b");
    gradMar.addColorStop(1, CONFIG.CORES.marFundo);
    g.fillStyle = gradMar;
    g.fillRect(0, 220, 1000, 405);

    // Reflexo rosado suave sob a margem
    if (!ehNoite) {
      const refMargem = g.createRadialGradient(500, 248, 10, 500, 255, 190);
      refMargem.addColorStop(0, "rgba(235, 140, 175, 0.28)");
      refMargem.addColorStop(1, "rgba(29, 79, 156, 0)");
      g.fillStyle = refMargem;
      g.fillRect(280, 228, 440, 70);
    }

    // Margem rochosa e bancos de neve (Y_MARGEM = 215 e a linha dos pes)
    // Dunas de neve de fundo na margem
    g.fillStyle = ehNoite ? "#9bb7d9" : "#d7e7f7";
    g.beginPath();
    g.moveTo(0, 158);
    g.quadraticCurveTo(115, 138, 260, 156);
    g.quadraticCurveTo(430, 168, 600, 158);
    g.quadraticCurveTo(780, 140, 1000, 152);
    g.lineTo(1000, 232);
    g.lineTo(0, 232);
    g.closePath();
    g.fill();

    // Plato rochoso escuro central (como nas imagens 1, 2, 4 e 6)
    const gradRocha = g.createLinearGradient(0, 160, 0, 238);
    gradRocha.addColorStop(0, ehNoite ? "#2b354d" : "#49566e");
    gradRocha.addColorStop(0.65, CONFIG.CORES.margemRocha);
    gradRocha.addColorStop(1, "#1a2130");
    g.fillStyle = gradRocha;
    g.beginPath();
    g.moveTo(0, 176);
    g.quadraticCurveTo(190, 162, 420, 160);
    g.quadraticCurveTo(580, 160, 720, 174);
    g.lineTo(1000, 178);
    g.lineTo(1000, 232);
    g.lineTo(860, 236);
    g.lineTo(690, 233);
    g.lineTo(520, 238);
    g.lineTo(340, 234);
    g.lineTo(160, 237);
    g.lineTo(0, 233);
    g.closePath();
    g.fill();

    // Borda chanfrada da falesia rochosa junto a agua
    g.fillStyle = "#161d2b";
    g.beginPath();
    g.moveTo(0, 226);
    g.lineTo(160, 231);
    g.lineTo(340, 227);
    g.lineTo(520, 232);
    g.lineTo(690, 226);
    g.lineTo(860, 230);
    g.lineTo(1000, 226);
    g.lineTo(1000, 240);
    g.lineTo(860, 243);
    g.lineTo(690, 239);
    g.lineTo(520, 244);
    g.lineTo(340, 240);
    g.lineTo(160, 243);
    g.lineTo(0, 239);
    g.closePath();
    g.fill();

    // Manto de neve sobre a direita (base do iglu) e esquerda (refugio)
    const gradNeve = g.createLinearGradient(0, 150, 0, 232);
    gradNeve.addColorStop(0, ehNoite ? "#c6ddf5" : "#f4faff");
    gradNeve.addColorStop(1, ehNoite ? "#88aad1" : "#bfd8ee");
    g.fillStyle = gradNeve;

    // Banco de neve do iglu (direita)
    g.beginPath();
    g.moveTo(625, 206);
    g.quadraticCurveTo(720, 174, 845, 170);
    g.quadraticCurveTo(940, 170, 1000, 182);
    g.lineTo(1000, 233);
    g.quadraticCurveTo(885, 236, 760, 231);
    g.quadraticCurveTo(675, 226, 625, 206);
    g.closePath();
    g.fill();

    // Banco de neve do refugio (extremo esquerdo x <= 85)
    g.beginPath();
    g.moveTo(0, 166);
    g.quadraticCurveTo(65, 168, 128, 196);
    g.quadraticCurveTo(102, 228, 0, 233);
    g.closePath();
    g.fill();

    // Pedras de gelo demarcando o refugio seguro (x = 74)
    g.fillStyle = ehNoite ? "#7ea8d6" : "#b3d7f2";
    g.beginPath();
    g.moveTo(64, 222);
    g.lineTo(72, 198);
    g.lineTo(82, 205);
    g.lineTo(86, 224);
    g.closePath();
    g.fill();
    g.strokeStyle = "#ffffffaa";
    g.lineWidth = 1.5;
    g.stroke();

    // Pegadas sutis na margem
    g.fillStyle = "rgba(18, 25, 38, 0.42)";
    for (let i = 0; i < 7; i++) {
      const px = 480 + i * 26;
      const py = 212 + (i % 2) * 5;
      g.beginPath();
      g.ellipse(px, py, 4.5, 2.6, 0.1, 0, Math.PI * 2);
      g.fill();
    }

    // Placas decorativas de gelo nas bordas costeiras (como nas imagens)
    const placas = [
      [-10, 240, 95, 26],
      [918, 242, 95, 25]
    ];
    for (let i = 0; i < placas.length; i++) {
      const pl = placas[i];
      g.fillStyle = ehNoite ? "#5b92c9" : "#86c8e8";
      g.beginPath();
      g.roundRect(pl[0], pl[1] + 7, pl[2], pl[3] - 6, 8);
      g.fill();
      g.fillStyle = ehNoite ? "#bedaf5" : "#eef8ff";
      g.beginPath();
      g.roundRect(pl[0], pl[1], pl[2], pl[3] - 10, 8);
      g.fill();
    }

    return c;
  }

  function obterCachePeca(larg, ativada, variante) {
    const chave = larg + ":" + (ativada ? "1" : "0") + ":" + variante;
    if (caches.pecas.has(chave)) return caches.pecas.get(chave);

    const padX = 12;
    const padY = 18;
    const c = criarBufferCanvas(larg + padX * 2, CONFIG.ALTURA_GELO + padY * 2);
    const g = c.getContext("2d");
    const ox = padX;
    const oy = padY; // y = 0 relativo e a linha dos pes no topo da placa

    // Ondulacao na agua ao redor da base
    g.strokeStyle = ativada ? "rgba(120, 195, 255, 0.42)" : "rgba(175, 230, 255, 0.45)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(ox + larg * 0.5, oy + 14, larg * 0.54, 13, 0, 0, Math.PI * 2);
    g.stroke();

    // Contorno irregular organico do bloco de gelo (Path2D / curvas)
    const d1 = (variante - 1) * 2.2;
    const ptsTopo = [
      [3, 0],
      [14, -7 + d1 * 0.4],
      [larg * 0.34, -9 - d1 * 0.3],
      [larg * 0.54, -7 + d1 * 0.5],
      [larg * 0.76, -9 + d1 * 0.2],
      [larg - 12, -6 - d1 * 0.4],
      [larg - 3, 0],
      [larg - 8, 6],
      [larg * 0.68, 8 - d1 * 0.3],
      [larg * 0.35, 8 + d1 * 0.3],
      [9, 6]
    ];

    // Parede lateral 3D submersa/frontal
    const altParede = 14;
    const gradLat = g.createLinearGradient(0, oy, 0, oy + altParede + 8);
    if (ativada) {
      gradLat.addColorStop(0, "#2f74c4");
      gradLat.addColorStop(1, "#164382");
    } else {
      gradLat.addColorStop(0, CONFIG.CORES.geloLateral);
      gradLat.addColorStop(1, "#3d8ec4");
    }
    g.fillStyle = gradLat;
    g.beginPath();
    g.moveTo(ox + ptsTopo[0][0], oy + ptsTopo[0][1]);
    g.lineTo(ox + ptsTopo[6][0], oy + ptsTopo[6][1]);
    g.lineTo(ox + ptsTopo[6][0] - 2, oy + altParede);
    g.lineTo(ox + ptsTopo[7][0], oy + ptsTopo[7][1] + altParede);
    g.lineTo(ox + ptsTopo[8][0], oy + ptsTopo[8][1] + altParede);
    g.lineTo(ox + ptsTopo[9][0], oy + ptsTopo[9][1] + altParede);
    g.lineTo(ox + ptsTopo[10][0], oy + ptsTopo[10][1] + altParede);
    g.lineTo(ox + ptsTopo[0][0] + 2, oy + altParede);
    g.closePath();
    g.fill();

    // Facetas verticais na parede do gelo
    g.strokeStyle = ativada ? "rgba(20, 58, 118, 0.55)" : "rgba(255, 255, 255, 0.45)";
    g.lineWidth = 1.2;
    for (let k = 7; k <= 10; k++) {
      g.beginPath();
      g.moveTo(ox + ptsTopo[k][0], oy + ptsTopo[k][1]);
      g.lineTo(ox + ptsTopo[k][0], oy + ptsTopo[k][1] + altParede);
      g.stroke();
    }

    // Superficie superior do gelo
    const gradTopo = g.createLinearGradient(0, oy - 10, 0, oy + 9);
    if (ativada) {
      gradTopo.addColorStop(0, "#6bb5f5");
      gradTopo.addColorStop(1, CONFIG.CORES.geloAtivo);
    } else {
      gradTopo.addColorStop(0, "#ffffff");
      gradTopo.addColorStop(1, "#d9effc");
    }
    g.fillStyle = gradTopo;
    g.beginPath();
    g.moveTo(ox + ptsTopo[0][0], oy + ptsTopo[0][1]);
    for (let k = 1; k < ptsTopo.length; k++) {
      g.lineTo(ox + ptsTopo[k][0], oy + ptsTopo[k][1]);
    }
    g.closePath();
    g.fill();

    g.strokeStyle = ativada ? "#9fd4ff" : "#ffffff";
    g.lineWidth = 1.4;
    g.stroke();

    // Fissuras marcadas na versao azul (distincao por forma alem da cor - RF-17)
    if (ativada) {
      g.strokeStyle = CONFIG.CORES.geloFissura;
      g.lineWidth = 1.8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(ox + larg * 0.22, oy - 3);
      g.lineTo(ox + larg * 0.38, oy + 2);
      g.lineTo(ox + larg * 0.52, oy - 2);
      g.moveTo(ox + larg * 0.38, oy + 2);
      g.lineTo(ox + larg * 0.44, oy + 6);
      g.moveTo(ox + larg * 0.64, oy - 4);
      g.lineTo(ox + larg * 0.74, oy + 1);
      g.lineTo(ox + larg * 0.84, oy - 1);
      g.stroke();
    } else {
      // Brilho suave de neve fresca no gelo branco
      g.fillStyle = "rgba(255, 255, 255, 0.75)";
      g.beginPath();
      g.ellipse(ox + larg * 0.38, oy - 2, larg * 0.2, 3.2, -0.05, 0, Math.PI * 2);
      g.fill();
    }

    const item = { canvas: c, padX, padY };
    caches.pecas.set(chave, item);
    return item;
  }

  function redimensionar() {
    if (!canvas || !palco) return;
    const ret = palco.getBoundingClientRect();
    const cssL = Math.max(200, ret.width);
    const cssA = Math.max(160, ret.height);
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.DPR_MAX);

    vista.cssL = cssL;
    vista.cssA = cssA;
    vista.dpr = dpr;
    canvas.width = Math.round(cssL * dpr);
    canvas.height = Math.round(cssA * dpr);

    const s = Math.min(cssL / CONFIG.MUNDO.L, cssA / CONFIG.MUNDO.A);
    vista.escala = s;
    vista.offX = (cssL - CONFIG.MUNDO.L * s) * 0.5;
    vista.offY = (cssA - CONFIG.MUNDO.A * s) * 0.5;
  }

  function desenharIglu(g, blocos, portaAberta, destaque, tempo) {
    const cx = CONFIG.IGLU_X + CONFIG.IGLU_L * 0.5; // ~847
    const baseY = CONFIG.Y_MARGEM - 2;
    const rx = 76;
    const ryDome = 74;

    // Sombra projetada na neve
    g.fillStyle = "rgba(18, 38, 72, 0.25)";
    g.beginPath();
    g.ellipse(cx, baseY + 6, rx + 10, 15, 0, 0, Math.PI * 2);
    g.fill();

    if (blocos <= 0) {
      // Demarcacao discreta da fundacao na neve para orientar novos jogadores
      g.strokeStyle = "rgba(155, 195, 230, 0.45)";
      g.setLineDash([6, 5]);
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(cx, baseY - 2, rx - 6, 14, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      return;
    }

    // Parede interna traseira visivel enquanto a cupula ainda nao fechou (blocos 1..13)
    if (blocos < 14) {
      const nivelAnel = blocos <= 5 ? 1 : blocos <= 10 ? 2 : 3;
      const altParede = nivelAnel * 17;
      g.fillStyle = "#8ab2d4";
      g.strokeStyle = "#5b86ad";
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(cx, baseY - altParede + 6, rx - (nivelAnel - 1) * 9, 13, 0, Math.PI, Math.PI * 2);
      g.lineTo(cx + rx - (nivelAnel - 1) * 9, baseY - 2);
      g.ellipse(cx, baseY - 2, rx - (nivelAnel - 1) * 9, 13, 0, 0, Math.PI, true);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // 15 blocos: 1-5 base, 6-10 paredes curvas, 11-14 cupula, 15 fecho + tunel da porta
    for (let b = 1; b <= blocos && b <= 14; b++) {
      let faixa = 0;
      let idx = 0;
      let totalFaixa = 5;
      if (b <= 5) {
        faixa = 0;
        idx = b - 1;
        totalFaixa = 5;
      } else if (b <= 10) {
        faixa = 1;
        idx = b - 6;
        totalFaixa = 5;
      } else {
        faixa = 2;
        idx = b - 11;
        totalFaixa = 4;
      }

      const yInf = baseY - faixa * 19;
      const ySup = yInf - 19;
      const rInf = rx - faixa * 11;
      const rSup = rx - (faixa + 1) * 12;

      const a0 = (idx / totalFaixa) * Math.PI;
      const a1 = ((idx + 1) / totalFaixa) * Math.PI;
      const x0i = cx - Math.cos(a0) * rInf;
      const x1i = cx - Math.cos(a1) * rInf;
      const x0s = cx - Math.cos(a0) * rSup;
      const x1s = cx - Math.cos(a1) * rSup;
      const curvInf = Math.sin((a0 + a1) * 0.5) * 9;
      const curvSup = Math.sin((a0 + a1) * 0.5) * 7;

      const ehNovo = b === blocos && destaque > 0;
      const gradBloco = g.createLinearGradient(x0i, ySup, x1i, yInf + 8);
      if (ehNovo) {
        gradBloco.addColorStop(0, "#ffffff");
        gradBloco.addColorStop(1, "#ffe3a3");
      } else {
        const sombraDir = (idx / totalFaixa) * 0.25;
        gradBloco.addColorStop(0, "#f5fbff");
        gradBloco.addColorStop(1, sombraDir > 0.12 ? "#a8cae3" : "#cde4f5");
      }

      g.fillStyle = gradBloco;
      g.strokeStyle = "#5f8bb3";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x0i, yInf + curvInf * 0.6);
      g.quadraticCurveTo((x0i + x1i) * 0.5, yInf + curvInf, x1i, yInf + curvInf * 0.6);
      g.lineTo(x1s, ySup + curvSup * 0.6);
      g.quadraticCurveTo((x0s + x1s) * 0.5, ySup + curvSup, x0s, ySup + curvSup * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // Calota do topo e tunel arqueado da porta (15o bloco fecha tudo e abre a porta)
    if (blocos >= 15) {
      const gradTopo = g.createLinearGradient(cx - 35, baseY - ryDome, cx + 35, baseY - 52);
      gradTopo.addColorStop(0, "#ffffff");
      gradTopo.addColorStop(1, "#bcd8ee");
      g.fillStyle = gradTopo;
      g.strokeStyle = "#5f8bb3";
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(cx, baseY - 55, 42, 16, 0, Math.PI, Math.PI * 2);
      g.quadraticCurveTo(cx, baseY - 48, cx - 42, baseY - 55);
      g.fill();
      g.stroke();
    }

    // Tunel da porta frontal em PORTA_X (comeca a se formar a partir do bloco 3)
    if (blocos >= 3) {
      const px = CONFIG.PORTA_X;
      const py = baseY + 4;
      const altArco = blocos >= 15 ? 36 : Math.min(30, 14 + blocos * 1.2);

      // Corpo externo do tunel de entrada
      const gradTunel = g.createLinearGradient(px - 26, py - altArco, px + 26, py);
      gradTunel.addColorStop(0, "#f4fbff");
      gradTunel.addColorStop(1, "#9dc1de");
      g.fillStyle = gradTunel;
      g.strokeStyle = "#5882aa";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(px - 25, py);
      g.lineTo(px - 25, py - altArco * 0.45);
      g.quadraticCurveTo(px - 25, py - altArco - 6, px, py - altArco - 6);
      g.quadraticCurveTo(px + 25, py - altArco - 6, px + 25, py - altArco * 0.45);
      g.lineTo(px + 25, py);
      g.closePath();
      g.fill();
      g.stroke();

      // Abertura da porta: bloqueada/escura antes de 15, iluminada com luz ambar em 15
      if (portaAberta) {
        const pulso = 0.88 + Math.sin(tempo * 5.5) * 0.12;
        const brilhoPorta = g.createRadialGradient(
          px,
          py - 12,
          3,
          px,
          py - 14,
          44 * pulso
        );
        brilhoPorta.addColorStop(0, "#fff2bd");
        brilhoPorta.addColorStop(0.45, CONFIG.CORES.portaLuz);
        brilhoPorta.addColorStop(1, "rgba(255, 179, 71, 0)");
        g.fillStyle = brilhoPorta;
        g.beginPath();
        g.ellipse(px, py - 4, 42, 24, 0, 0, Math.PI * 2);
        g.fill();

        const gradInt = g.createLinearGradient(px, py - altArco + 4, px, py);
        gradInt.addColorStop(0, "#b85b0c");
        gradInt.addColorStop(0.55, "#ff9e2c");
        gradInt.addColorStop(1, "#ffe49c");
        g.fillStyle = gradInt;
      } else {
        g.fillStyle = "#1a355b";
      }

      g.beginPath();
      g.moveTo(px - 15, py);
      g.lineTo(px - 15, py - altArco * 0.42);
      g.quadraticCurveTo(px - 15, py - altArco + 3, px, py - altArco + 3);
      g.quadraticCurveTo(px + 15, py - altArco + 3, px + 15, py - altArco * 0.42);
      g.lineTo(px + 15, py);
      g.closePath();
      g.fill();
    }
  }

  function desenharUrso(g, urso, tempo) {
    if (!urso) return;
    g.save();
    g.translate(urso.x, CONFIG.Y_MARGEM - 2);

    // Sombra
    g.fillStyle = "rgba(12, 22, 42, 0.35)";
    g.beginPath();
    g.ellipse(0, 3, 34, 7, 0, 0, Math.PI * 2);
    g.fill();

    g.scale(urso.sentido, 1);
    const passo = Math.sin(urso.faseAnim * Math.PI * 2);
    const balanco = Math.abs(passo) * 1.8;

    // Pernas traseiras
    g.fillStyle = "#d9d3c7";
    g.strokeStyle = "#6e6a63";
    g.lineWidth = 1.4;
    g.beginPath();
    g.roundRect(-24 - passo * 5, -20, 11, 20, 4);
    g.roundRect(10 + passo * 5, -20, 11, 20, 4);
    g.fill();
    g.stroke();

    // Corpo robusto do urso polar
    const gradCorpo = g.createLinearGradient(0, -44, 0, -10);
    gradCorpo.addColorStop(0, "#fbf8f1");
    gradCorpo.addColorStop(1, "#dfd8ca");
    g.fillStyle = gradCorpo;
    g.beginPath();
    g.moveTo(-30, -20 - balanco);
    g.quadraticCurveTo(-32, -43 - balanco, -8, -44 - balanco);
    g.quadraticCurveTo(14, -45 - balanco, 25, -34 - balanco);
    g.quadraticCurveTo(30, -22 - balanco, 20, -16 - balanco);
    g.lineTo(-22, -15 - balanco);
    g.closePath();
    g.fill();
    g.stroke();

    // Pernas dianteiras
    g.fillStyle = CONFIG.CORES.urso;
    g.beginPath();
    g.roundRect(-20 + passo * 6, -19, 12, 20, 4);
    g.roundRect(13 - passo * 6, -19, 12, 20, 4);
    g.fill();
    g.stroke();

    // Cabeca e focinho
    g.save();
    g.translate(27, -33 - balanco);
    if (urso.rugindo > 0) g.rotate(-0.18);
    g.fillStyle = "#faf6ee";
    g.beginPath();
    g.arc(-4, -8, 4.5, 0, Math.PI * 2); // orelha
    g.fill();
    g.stroke();

    g.beginPath();
    g.ellipse(2, 0, 13, 10, 0.12, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Focinho, nariz e olho
    g.fillStyle = "#232733";
    g.beginPath();
    g.arc(13.5, -1, 2.5, 0, Math.PI * 2);
    g.arc(4, -3.5, 1.6, 0, Math.PI * 2);
    g.fill();

    if (urso.rugindo > 0 || Math.sin(tempo * 2.5) > 0.7) {
      g.fillStyle = "rgba(255, 255, 255, 0.45)";
      g.beginPath();
      g.ellipse(21, 1, 6, 3.2, 0.1, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    g.restore();
  }

  function desenharEntidade(g, e, yBase) {
    if (!e.ativo) return;
    g.save();
    g.translate(e.x, yBase);

    if (e.tipo === "caranguejo") {
      const osc = Math.sin(e.faseAnim * Math.PI * 2);
      // Ondas na agua
      g.strokeStyle = "rgba(180, 232, 255, 0.55)";
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(0, 3, 24, 6, 0, 0, Math.PI * 2);
      g.stroke();

      // Patas laterais
      g.strokeStyle = "#9c2814";
      g.lineWidth = 2.4;
      g.lineCap = "round";
      for (let lado = -1; lado <= 1; lado += 2) {
        for (let p = 0; p < 3; p++) {
          const dy = -5 + p * 3;
          const dx = (14 + p * 2.5) * lado;
          g.beginPath();
          g.moveTo(8 * lado, dy);
          g.lineTo(dx, dy - 3 + osc * lado * (p % 2 ? 2 : -2));
          g.lineTo(dx + 4 * lado, 3);
          g.stroke();
        }
      }

      // Pincas erguidas (como nas imagens 1, 2, 4 e 6)
      g.fillStyle = CONFIG.CORES.caranguejo;
      g.strokeStyle = "#7a1b0c";
      g.lineWidth = 1.4;
      for (let lado = -1; lado <= 1; lado += 2) {
        g.save();
        g.translate(12 * lado, -12);
        g.rotate(lado * (0.25 + osc * 0.14));
        g.beginPath();
        g.arc(3 * lado, -6, 6.2, 0.3, Math.PI * 1.85);
        g.lineTo(0, -4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Carapaca vermelha-alaranjada
      const gradCar = g.createRadialGradient(-3, -11, 2, 0, -8, 16);
      gradCar.addColorStop(0, "#ff7c52");
      gradCar.addColorStop(1, CONFIG.CORES.caranguejo);
      g.fillStyle = gradCar;
      g.beginPath();
      g.ellipse(0, -8, 14, 9.5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Olhos
      g.fillStyle = "#191c26";
      g.beginPath();
      g.arc(-4.5, -15, 1.8, 0, Math.PI * 2);
      g.arc(4.5, -15, 1.8, 0, Math.PI * 2);
      g.fill();
    } else if (e.tipo === "molusco") {
      // Concha dourada que abre e fecha (distinta do peixe verde - RF-09)
      const abertura = Math.max(0, Math.sin(e.faseAnim * Math.PI * 2)) * 7;
      g.strokeStyle = "rgba(190, 232, 255, 0.5)";
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(0, 2, 21, 5.5, 0, 0, Math.PI * 2);
      g.stroke();

      // Valva inferior
      g.fillStyle = "#bd8619";
      g.strokeStyle = "#694605";
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(0, -2, 15, 6, 0, 0, Math.PI);
      g.closePath();
      g.fill();
      g.stroke();

      // Interior escuro + brilho de perola quando aberta
      if (abertura > 0.8) {
        g.fillStyle = "#2b1b2e";
        g.beginPath();
        g.ellipse(0, -3, 13, 3 + abertura * 0.5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#fff6e6";
        g.beginPath();
        g.arc(2, -3 - abertura * 0.2, 2.8, 0, Math.PI * 2);
        g.fill();
      }

      // Valva superior estriada em leque dourado (imagens 2 e 6)
      const gradConcha = g.createLinearGradient(0, -20 - abertura, 0, -2);
      gradConcha.addColorStop(0, "#ffe07d");
      gradConcha.addColorStop(1, CONFIG.CORES.molusco);
      g.fillStyle = gradConcha;
      g.beginPath();
      g.moveTo(-16, -3 - abertura * 0.4);
      g.quadraticCurveTo(0, -24 - abertura, 16, -3 - abertura * 0.4);
      g.quadraticCurveTo(0, -1, -16, -3 - abertura * 0.4);
      g.fill();
      g.stroke();

      // Estrias radiais da concha
      g.strokeStyle = "rgba(120, 78, 8, 0.55)";
      g.lineWidth = 1.1;
      for (let r = -2; r <= 2; r++) {
        g.beginPath();
        g.moveTo(0, -2);
        g.lineTo(r * 5.2, -14 - abertura * 0.8 + Math.abs(r) * 1.5);
        g.stroke();
      }
    } else if (e.tipo === "ganso") {
      // Ganso das neves voando baixo sobre a fileira
      const asa = Math.sin(e.faseAnim * Math.PI * 2);
      const yVoo = -24 + asa * 3.5;

      // Sombra na agua/gelo
      g.fillStyle = "rgba(10, 22, 48, 0.28)";
      g.beginPath();
      g.ellipse(0, 1, 15, 4, 0, 0, Math.PI * 2);
      g.fill();

      g.scale(e.sentido, 1);
      g.translate(0, yVoo);

      // Asa de tras
      g.fillStyle = "#cfdbe8";
      g.strokeStyle = "#4d5d73";
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(-4, -2);
      g.quadraticCurveTo(-8, -16 * asa - 6, 6, -14 * asa - 4);
      g.lineTo(4, 0);
      g.closePath();
      g.fill();
      g.stroke();

      // Corpo e pescoco esticado
      g.fillStyle = CONFIG.CORES.ganso;
      g.beginPath();
      g.ellipse(-3, 0, 14, 7, -0.08, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.beginPath();
      g.moveTo(8, -2);
      g.quadraticCurveTo(16, -5, 19, -4);
      g.quadraticCurveTo(16, 2, 7, 3);
      g.closePath();
      g.fill();
      g.stroke();

      // Cabeca e bico laranja
      g.beginPath();
      g.arc(19, -4.5, 4.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = CONFIG.CORES.bico;
      g.beginPath();
      g.moveTo(22.5, -6);
      g.lineTo(29, -4);
      g.lineTo(22.5, -2.2);
      g.closePath();
      g.fill();

      g.fillStyle = "#1b2230";
      g.beginPath();
      g.arc(20.2, -5.2, 1.1, 0, Math.PI * 2);
      g.fill();

      // Asa da frente batendo
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(-6, -1);
      g.quadraticCurveTo(-2, 18 * asa, 10, 14 * asa + 2);
      g.lineTo(5, 2);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (e.tipo === "peixe") {
      // Peixe verde-limao saltando/ondulando com respingos (imagens 4, 5 e 6)
      const ond = Math.sin(e.faseAnim * Math.PI * 2);
      const saltoPeixe = -8 - Math.abs(ond) * 7;

      // Respingos de agua na superficie
      g.strokeStyle = "rgba(205, 242, 255, 0.72)";
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(0, 2, 18, 4.5, 0, 0, Math.PI * 2);
      g.stroke();

      g.scale(e.sentido, 1);
      g.translate(0, saltoPeixe);
      g.rotate(-0.18 * ond);

      // Cauda bifurcada
      g.fillStyle = "#56ab2c";
      g.strokeStyle = "#265712";
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(-12, 0);
      g.lineTo(-22, -7 + ond * 2);
      g.lineTo(-18, 0);
      g.lineTo(-22, 7 + ond * 2);
      g.closePath();
      g.fill();
      g.stroke();

      // Corpo fusiforme verde-amarelado
      const gradPeixe = g.createLinearGradient(0, -8, 0, 8);
      gradPeixe.addColorStop(0, "#63bd35");
      gradPeixe.addColorStop(0.55, CONFIG.CORES.peixe);
      gradPeixe.addColorStop(1, "#c8f285");
      g.fillStyle = gradPeixe;
      g.beginPath();
      g.moveTo(16, 0);
      g.quadraticCurveTo(4, -10, -13, 0);
      g.quadraticCurveTo(4, 10, 16, 0);
      g.closePath();
      g.fill();
      g.stroke();

      // Barbatana dorsal
      g.fillStyle = "#56ab2c";
      g.beginPath();
      g.moveTo(-3, -6);
      g.lineTo(3, -11);
      g.lineTo(6, -5);
      g.closePath();
      g.fill();

      // Olho vivo
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(9.5, -2, 2.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#142018";
      g.beginPath();
      g.arc(10, -2, 1.2, 0, Math.PI * 2);
      g.fill();
    }

    g.restore();
  }

  function desenharExplorador(g, j, tempo) {
    // Sombra no plano de destino/apoio (RF-03: sombra indica onde vai pousar)
    const escalaSombra =
      j.estado === "ar" ? 1 - Math.sin(Math.PI * j.t) * 0.32 : 1;
    if (j.estado !== "caindo") {
      g.fillStyle = j.estado === "ar" ? "rgba(8, 20, 46, 0.42)" : "rgba(8, 20, 46, 0.34)";
      g.beginPath();
      g.ellipse(j.x, j.yPes + 1, 14 * escalaSombra, 5 * escalaSombra, 0, 0, Math.PI * 2);
      g.fill();
    }

    g.save();
    g.translate(j.x, j.yVisual);

    if (j.estado === "entrando") {
      const k = clamp(1 - j.timerEstado * 1.1, 0.15, 1);
      g.globalAlpha = k;
      g.scale(k, k);
    }

    if (j.estado === "caindo") {
      // Afundando com aneis de agua
      g.strokeStyle = "#bfeaff";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, -6, 18 + j.timerEstado * 18, 6, 0, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.rect(-35, -70, 70, 68);
      g.clip();
    }

    g.scale(j.sentidoOlhar, 1);

    const noAr = j.estado === "ar";
    const correndo = j.estado === "correndo";
    const passo = correndo ? Math.sin(j.fasePassos) : noAr ? 0.95 : 0;
    const respiro = j.estado === "parado" ? Math.sin(tempo * 3.5) * 1.1 : 0;

    // Mochila marrom nas costas (como nas imagens 1-6)
    g.fillStyle = "#8c5327";
    g.strokeStyle = "#3d210c";
    g.lineWidth = 1.4;
    g.beginPath();
    g.roundRect(-14, -31 + respiro, 9, 15, 3);
    g.fill();
    g.stroke();
    g.fillStyle = "#b8763e";
    g.beginPath();
    g.ellipse(-9.5, -31 + respiro, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Pernas (calca azul-marinho e botas mostarda com pelo)
    const angPernaEsq = noAr ? -0.55 : passo * 0.48;
    const angPernaDir = noAr ? 0.58 : -passo * 0.48;
    const desenharPerna = (ang, offX) => {
      g.save();
      g.translate(offX, -13 + respiro);
      g.rotate(ang);
      g.fillStyle = "#1c2b4b";
      g.strokeStyle = "#0e172b";
      g.lineWidth = 1.3;
      g.beginPath();
      g.roundRect(-3.5, 0, 7, 9, 2.5);
      g.fill();
      g.stroke();

      // Punho de pelo da bota
      g.fillStyle = "#f2e6cf";
      g.beginPath();
      g.roundRect(-4.5, 6.5, 9, 3.5, 1.5);
      g.fill();

      // Bota mostarda/caramelo
      g.fillStyle = "#d99429";
      g.strokeStyle = "#5c3908";
      g.beginPath();
      g.roundRect(-4, 9.5, 10, 5.5, 2.5);
      g.fill();
      g.stroke();
      g.restore();
    };
    desenharPerna(angPernaEsq, -4);
    desenharPerna(angPernaDir, 4);

    // Braco de tras
    g.save();
    g.translate(4, -27 + respiro);
    g.rotate(noAr ? -0.75 : -passo * 0.5 - 0.2);
    g.fillStyle = "#1f47ad";
    g.strokeStyle = "#0f245e";
    g.lineWidth = 1.3;
    g.beginPath();
    g.roundRect(-2.5, 0, 6, 11, 3);
    g.fill();
    g.stroke();
    g.fillStyle = "#c97428";
    g.beginPath();
    g.arc(0.5, 12, 3.4, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Parka azul com barra de pelo creme e detalhes dourados
    const gradParka = g.createLinearGradient(-10, -32, 10, -12);
    gradParka.addColorStop(0, "#3f73f0");
    gradParka.addColorStop(1, CONFIG.CORES.parka);
    g.fillStyle = gradParka;
    g.strokeStyle = "#102766";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-8, -31 + respiro);
    g.lineTo(8, -31 + respiro);
    g.lineTo(11, -13 + respiro);
    g.lineTo(-10, -13 + respiro);
    g.closePath();
    g.fill();
    g.stroke();

    // Detalhe frontal amarelo/laranja da parka
    g.strokeStyle = "#f5ab35";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(2, -30 + respiro);
    g.lineTo(2, -14 + respiro);
    g.stroke();

    // Barra de pelo da parka
    g.fillStyle = "#f5ebd6";
    g.strokeStyle = "#8a7558";
    g.lineWidth = 1.1;
    g.beginPath();
    g.roundRect(-11, -15.5 + respiro, 22.5, 4.2, 2);
    g.fill();
    g.stroke();

    // Braco da frente
    g.save();
    g.translate(-5, -27 + respiro);
    g.rotate(noAr ? 0.85 : passo * 0.5 + 0.25);
    g.fillStyle = CONFIG.CORES.parka;
    g.strokeStyle = "#102766";
    g.lineWidth = 1.3;
    g.beginPath();
    g.roundRect(-3, 0, 6.2, 11, 3);
    g.fill();
    g.stroke();
    g.fillStyle = "#f5ebd6";
    g.fillRect(-3.4, 8.5, 7, 2.5);
    g.fillStyle = "#d97d24";
    g.beginPath();
    g.arc(0, 12.5, 3.5, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Capuz laranja com borda fofa de pelo, rosto e oculos de neve na testa
    g.save();
    g.translate(0, -39 + respiro);

    // Capuz externo laranja
    const gradCapuz = g.createRadialGradient(-3, -3, 2, 0, 0, 13);
    gradCapuz.addColorStop(0, "#ffa63b");
    gradCapuz.addColorStop(1, CONFIG.CORES.capuz);
    g.fillStyle = gradCapuz;
    g.strokeStyle = "#6e3405";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, 11.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Debrum de pelo creme
    g.fillStyle = "#f6edd9";
    g.beginPath();
    g.arc(1.2, 0.4, 9.2, 0, Math.PI * 2);
    g.fill();

    // Rosto
    g.fillStyle = CONFIG.CORES.pele;
    g.beginPath();
    g.arc(2, 0.8, 6.8, 0, Math.PI * 2);
    g.fill();

    // Franja de cabelo castanho
    g.fillStyle = "#4d2c16";
    g.beginPath();
    g.arc(2, -1.2, 6.6, Math.PI * 1.08, Math.PI * 1.95);
    g.fill();

    // Olhos e sorriso
    g.fillStyle = "#1b2130";
    g.beginPath();
    g.arc(1.2, 0.8, 1.05, 0, Math.PI * 2);
    g.arc(5.2, 0.8, 1.05, 0, Math.PI * 2);
    g.fill();

    // Bochecha rosada pelo frio
    g.fillStyle = "rgba(235, 110, 95, 0.45)";
    g.beginPath();
    g.arc(-0.2, 2.6, 1.4, 0, Math.PI * 2);
    g.arc(6.4, 2.6, 1.3, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "#7a3b10";
    g.lineWidth = 1.2;
    g.beginPath();
    if (j.estado === "expulso" || j.estado === "caindo" || j.estado === "congelado") {
      g.arc(3.3, 4.2, 1.6, 0, Math.PI * 2);
    } else {
      g.arc(3.2, 2.8, 2.2, 0.15, Math.PI - 0.15);
    }
    g.stroke();

    // Oculos de neve (goggles) apoiados no topo do capuz (assinatura visual das imagens!)
    g.fillStyle = "#dce9f5";
    g.strokeStyle = "#2b3d54";
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(-3.5, -9.2, 12.5, 5.2, 2.4);
    g.fill();
    g.stroke();

    g.fillStyle = "#3a5a82";
    g.beginPath();
    g.roundRect(-2, -8.1, 9.6, 3.1, 1.4);
    g.fill();

    // Sopro de ar frio saindo da boca
    if (!prefereMovimentoReduzido && j.estado !== "congelado" && j.estado !== "caindo") {
      const vapor = (Math.sin(tempo * 3.2) + 1) * 0.5;
      if (vapor > 0.25) {
        g.fillStyle = "rgba(240, 250, 255, " + (0.38 * vapor) + ")";
        g.beginPath();
        g.ellipse(12 + vapor * 4, 2 - vapor * 2, 4 + vapor * 2.5, 2.4 + vapor, -0.1, 0, Math.PI * 2);
        g.fill();
      }
    }

    g.restore();

    // Bloco de gelo cristalizado caso tenha congelado a 0 graus
    if (j.estado === "congelado") {
      g.fillStyle = "rgba(135, 215, 255, 0.55)";
      g.strokeStyle = "#e6f8ff";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-18, 2);
      g.lineTo(-15, -48);
      g.lineTo(0, -56);
      g.lineTo(16, -46);
      g.lineTo(18, 2);
      g.closePath();
      g.fill();
      g.stroke();
    }

    g.restore();
  }

  function desenharCena(tempo) {
    if (!ctx) return;
    const est = jogo;
    const modoTurno = turno(est.fase);
    const ehNoite = modoTurno === "noite";

    if (!caches.fundoDia) caches.fundoDia = gerarCacheFundo("dia");
    if (!caches.fundoNoite) caches.fundoNoite = gerarCacheFundo("noite");

    // 1. Preenchimento full-bleed alem de 1000x625 para evitar tarjas (ADR-04)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const yHorizTela = (vista.offY + CONFIG.Y_HORIZONTE * vista.escala) * vista.dpr;
    const gradExtCeu = ctx.createLinearGradient(0, 0, 0, Math.max(1, yHorizTela));
    if (ehNoite) {
      gradExtCeu.addColorStop(0, CONFIG.CORES.noiteTopo);
      gradExtCeu.addColorStop(1, CONFIG.CORES.noiteHorizonte);
    } else {
      gradExtCeu.addColorStop(0, CONFIG.CORES.ceuTopo);
      gradExtCeu.addColorStop(0.7, CONFIG.CORES.ceuMeio);
      gradExtCeu.addColorStop(1, CONFIG.CORES.ceuHorizonte);
    }
    ctx.fillStyle = gradExtCeu;
    ctx.fillRect(0, 0, canvas.width, Math.max(0, yHorizTela + 2));

    const gradExtMar = ctx.createLinearGradient(0, Math.max(0, yHorizTela), 0, canvas.height);
    gradExtMar.addColorStop(0, ehNoite ? "#13295e" : CONFIG.CORES.marCobalto);
    gradExtMar.addColorStop(1, CONFIG.CORES.marFundo);
    ctx.fillStyle = gradExtMar;
    ctx.fillRect(0, Math.max(0, yHorizTela), canvas.width, canvas.height - Math.max(0, yHorizTela));

    // 2. Transformacao para o mundo logico 1000x625
    const s = vista.escala * vista.dpr;
    ctx.setTransform(s, 0, 0, s, vista.offX * vista.dpr, vista.offY * vista.dpr);

    // Fundo pre-renderizado
    ctx.drawImage(ehNoite ? caches.fundoNoite : caches.fundoDia, 0, 0);

    // Estrelas e aurora animada no turno da noite
    if (ehNoite) {
      for (let i = 0; i < estrelas.length; i++) {
        const st = estrelas[i];
        const cintila = prefereMovimentoReduzido
          ? 0.8
          : 0.45 + 0.55 * Math.sin(tempo * 2.2 + st.fase);
        ctx.fillStyle = "rgba(235, 246, 255, " + cintila.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ondas de aurora boreal
      for (let b = 0; b < 2; b++) {
        const desl = prefereMovimentoReduzido ? 0 : Math.sin(tempo * 0.8 + b * 1.7) * 28;
        const gradA = ctx.createLinearGradient(0, 12, 0, 112);
        gradA.addColorStop(0, "rgba(63, 224, 176, 0)");
        gradA.addColorStop(
          0.5,
          b === 0 ? "rgba(63, 224, 176, 0.28)" : "rgba(138, 92, 255, 0.24)"
        );
        gradA.addColorStop(1, "rgba(40, 58, 140, 0)");
        ctx.fillStyle = gradA;
        ctx.beginPath();
        ctx.moveTo(40, 95);
        ctx.bezierCurveTo(280 + desl, 18, 680 - desl, 110, 960, 34);
        ctx.lineTo(960, 88);
        ctx.bezierCurveTo(680 - desl, 140, 280 + desl, 54, 40, 120);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Espuma viva batendo na falesia da margem
    ctx.strokeStyle = "rgba(210, 240, 255, 0.42)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 20; x < 980; x += 90) {
      const osc = prefereMovimentoReduzido ? 0 : Math.sin(tempo * 2.4 + x * 0.03) * 1.5;
      ctx.moveTo(x, 242 + osc);
      ctx.quadraticCurveTo(x + 28, 239 + osc, x + 56, 242 + osc);
    }
    ctx.stroke();

    // Iglu em 15 etapas na margem direita
    desenharIglu(ctx, est.blocos, est.portaAberta, est.destaqueBloco, tempo);

    // Urso polar na margem
    desenharUrso(ctx, est.urso, tempo);

    // Se o jogador estiver na margem (ou saltando a partir/para a margem acima da fileira 0)
    const nivelDesenhoJog =
      est.jogador.estado === "ar"
        ? Math.max(est.jogador.nivel, est.jogador.alvo)
        : est.jogador.nivel;

    if (nivelDesenhoJog === -1) {
      desenharExplorador(ctx, est.jogador, tempo);
    }

    // 4 fileiras de cima para baixo (pintor)
    const circuito = CONFIG.FAIXA_WRAP[1] - CONFIG.FAIXA_WRAP[0];
    for (let i = 0; i < est.fileiras.length; i++) {
      const f = est.fileiras[i];

      // Reflexos horizontais sutis da corrente na agua
      ctx.strokeStyle = "rgba(115, 185, 240, 0.2)";
      ctx.lineWidth = 1.5;
      const deslAgua = prefereMovimentoReduzido
        ? 0
        : ((tempo * f.vel * f.sentido * 0.4) % 120);
      ctx.beginPath();
      for (let rx = -120; rx < 1120; rx += 120) {
        ctx.moveTo(rx + deslAgua, f.y + 18);
        ctx.lineTo(rx + deslAgua + 48, f.y + 18);
      }
      ctx.stroke();

      // Pecas de gelo (com copia fantasma nas bordas de wrap para telas largas)
      for (let k = 0; k < f.pecas.length; k++) {
        const p = f.pecas[k];
        const sprite = obterCachePeca(p.l, f.ativada, p.variante);
        for (let rep = -1; rep <= 1; rep++) {
          const px = p.x + rep * circuito;
          if (px + p.l < -160 || px > 1160) continue;
          ctx.drawImage(sprite.canvas, px - sprite.padX, f.y - sprite.padY);
          // Aviso visual de rachadura central instantes antes do bloco dividir em dois
          if (p.rachando) {
            const mx = px + p.l * 0.5;
            ctx.strokeStyle = f.ativada ? "#0f2f63" : "#3a88c9";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(mx - 1, f.y - 8);
            ctx.lineTo(mx + 2, f.y - 1);
            ctx.lineTo(mx - 2, f.y + 6);
            ctx.lineTo(mx + 1, f.y + 18);
            ctx.stroke();
          }
        }
      }

      // Peixes e perigos desta fileira
      for (let k = 0; k < est.peixes.length; k++) {
        if (est.peixes[k].fileira === i) {
          desenharEntidade(ctx, est.peixes[k], f.y);
        }
      }
      for (let k = 0; k < est.perigos.length; k++) {
        if (est.perigos[k].fileira === i) {
          desenharEntidade(ctx, est.perigos[k], f.y);
        }
      }

      // Explorador quando pertence a esta camada de profundidade
      if (nivelDesenhoJog === i) {
        desenharExplorador(ctx, est.jogador, tempo);
      }
    }

    // Neve caindo suavemente no ar
    if (!prefereMovimentoReduzido) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      for (let i = 0; i < flocosNeve.length; i++) {
        const fl = flocosNeve[i];
        const fx = wrap(fl.x + tempo * fl.vx, -40, 1040);
        const fy = wrap(fl.y + tempo * fl.vy, 0, 625);
        ctx.beginPath();
        ctx.arc(fx, fy, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Particulas de impacto/agua/bloco
    for (let i = 0; i < est.particulas.length; i++) {
      const pt = est.particulas[i];
      ctx.globalAlpha = clamp(pt.vida / pt.vidaMax, 0, 1);
      ctx.fillStyle = pt.cor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.raio, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Textos flutuantes (+200, +bloco, bonus)
    if (est.textos.length > 0) {
      ctx.font = "800 18px system-ui, 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i < est.textos.length; i++) {
        const tx = est.textos[i];
        ctx.globalAlpha = clamp(tx.vida / tx.vidaMax, 0, 1);
        ctx.fillStyle = "#08142e";
        ctx.fillText(tx.texto, tx.x + 1.5, tx.y + 1.5);
        ctx.fillStyle = tx.cor;
        ctx.fillText(tx.texto, tx.x, tx.y);
      }
      ctx.globalAlpha = 1;
    }

    // Sobreposicao de depuracao (?debug)
    if (MODO_DEBUG) {
      desenharDebug(ctx, est);
    }
  }

  function desenharDebug(g, est) {
    g.save();
    g.lineWidth = 1.5;

    // Topo visivel de apoio de cada peca
    g.strokeStyle = "#3fe0b0";
    for (let i = 0; i < est.fileiras.length; i++) {
      const f = est.fileiras[i];
      for (let k = 0; k < f.pecas.length; k++) {
        const p = f.pecas[k];
        g.strokeRect(p.x + 4, f.y - 4, p.l - 8, 8);
      }
    }

    // Refugio e porta
    g.strokeStyle = "#ffd36b";
    g.beginPath();
    g.moveTo(CONFIG.REFUGIO_X, 175);
    g.lineTo(CONFIG.REFUGIO_X, 235);
    g.stroke();
    g.strokeRect(
      CONFIG.PORTA_X - CONFIG.PORTA_FAIXA,
      CONFIG.Y_MARGEM - 35,
      CONFIG.PORTA_FAIXA * 2,
      36
    );

    // Raios de contato
    g.strokeStyle = "#ff5a5a";
    for (let i = 0; i < est.perigos.length; i++) {
      const e = est.perigos[i];
      if (!e.ativo) continue;
      g.beginPath();
      g.arc(e.x, yNivel(e.fileira) - 8, CONFIG.RAIO_CONTATO, 0, Math.PI * 2);
      g.stroke();
    }
    if (est.urso) {
      g.beginPath();
      g.arc(est.urso.x, CONFIG.Y_MARGEM - 16, CONFIG.RAIO_URSO, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = "#7ccf4a";
    for (let i = 0; i < est.peixes.length; i++) {
      const p = est.peixes[i];
      if (!p.ativo) continue;
      g.beginPath();
      g.arc(p.x, yNivel(p.fileira) - 8, CONFIG.RAIO_PEIXE, 0, Math.PI * 2);
      g.stroke();
    }

    // Pes do jogador
    const j = est.jogador;
    g.strokeStyle = "#ffffff";
    g.strokeRect(j.x - 8, j.yPes - 3, 16, 6);

    // Painel FPS e estado
    g.fillStyle = "rgba(6, 14, 34, 0.82)";
    g.fillRect(10, 10, 285, 50);
    g.fillStyle = "#3fe0b0";
    g.font = "700 13px monospace";
    g.textAlign = "left";
    g.fillText(
      "FPS: " + Math.round(medidorFps.valor) + " | est: " + est.estado + " | jog: " + j.estado,
      18,
      28
    );
    g.fillText(
      "x: " + Math.round(j.x) + " niv: " + j.nivel + " bloc: " + est.blocos + "/15",
      18,
      46
    );
    g.restore();
  }

  // ===== 10. UI =====
  const ui = (function criarUi() {
    const elApp = document.getElementById("app");
    const elPontos = document.getElementById("pontos");
    const elTemp = document.getElementById("temperatura");
    const elFase = document.getElementById("fase");
    const elProgIglu = document.getElementById("progresso-iglu");
    const elReservas = document.getElementById("reservas");
    const elBtnInverter = document.getElementById("btn-inverter");
    const elBtnSom = document.getElementById("btn-som");
    const elBtnSomPausa = document.getElementById("btn-som-pausa");
    const elAviso = document.getElementById("aviso");
    const elRecInicio = document.getElementById("recorde-inicio");
    const elPontosFim = document.getElementById("pontos-fim");
    const elRecFim = document.getElementById("recorde-fim");
    const elNovoRec = document.getElementById("novo-recorde");

    const ultimo = {
      pontos: -1,
      temp: -1,
      critica: false,
      fase: -1,
      blocos: -1,
      reservas: -1,
      podeInverter: null,
      turno: ""
    };

    let timerAviso = null;

    return {
      atualizarHud(est) {
        if (est.pontos !== ultimo.pontos && elPontos) {
          elPontos.textContent = String(est.pontos);
          ultimo.pontos = est.pontos;
        }
        const tempInt = Math.max(0, Math.ceil(est.temperatura));
        if (tempInt !== ultimo.temp && elTemp) {
          elTemp.textContent = tempInt + "°";
          ultimo.temp = tempInt;
        }
        const critica = tempInt < CONFIG.TEMP_CRITICA && est.estado === "jogando";
        if (critica !== ultimo.critica && elTemp) {
          elTemp.classList.toggle("critica", critica);
          ultimo.critica = critica;
        }
        if (est.fase !== ultimo.fase && elFase) {
          elFase.textContent = String(est.fase);
          ultimo.fase = est.fase;
        }
        if (est.blocos !== ultimo.blocos && elProgIglu) {
          elProgIglu.value = est.blocos;
          elProgIglu.textContent = est.blocos + "/" + CONFIG.BLOCOS_IGLU;
          ultimo.blocos = est.blocos;
        }
        if (est.reservas !== ultimo.reservas && elReservas) {
          elReservas.textContent = String(est.reservas);
          ultimo.reservas = est.reservas;
        }
        const podeInv =
          est.estado === "jogando" &&
          apoiado(est.jogador) &&
          est.jogador.nivel >= 0;
        if (podeInv !== ultimo.podeInverter && elBtnInverter) {
          elBtnInverter.setAttribute("aria-disabled", podeInv ? "false" : "true");
          ultimo.podeInverter = podeInv;
        }
        const t = turno(est.fase);
        if (t !== ultimo.turno && elApp) {
          elApp.setAttribute("data-turno", t);
          ultimo.turno = t;
        }
      },
      atualizarSom(ligado) {
        const str = ligado ? "true" : "false";
        if (elBtnSom) {
          elBtnSom.setAttribute("aria-pressed", str);
          elBtnSom.setAttribute(
            "aria-label",
            ligado ? "Silenciar som" : "Ativar som"
          );
        }
        if (elBtnSomPausa) {
          elBtnSomPausa.setAttribute("aria-pressed", str);
          elBtnSomPausa.textContent = ligado ? "Som: Ligado" : "Som: Desligado";
        }
      },
      marcarSomIndisponivel() {
        if (elBtnSom) {
          elBtnSom.classList.add("indisponivel");
          elBtnSom.title = "Som indisponível";
        }
      },
      aviso(texto, duracao) {
        if (!elAviso) return;
        elAviso.textContent = texto;
        elAviso.classList.add("visivel");
        if (timerAviso) clearTimeout(timerAviso);
        timerAviso = setTimeout(() => {
          elAviso.classList.remove("visivel");
        }, (duracao || CONFIG.T_AVISO) * 1000);
      },
      abrir(id) {
        liberarTudo();
        const dlg = document.getElementById(id);
        if (!dlg || dlg.open) return;
        try {
          if (typeof dlg.showModal === "function") {
            dlg.showModal();
          } else {
            dlg.setAttribute("open", "");
            dlg.classList.add("modal-fallback");
          }
        } catch (e) {
          dlg.setAttribute("open", "");
          dlg.classList.add("modal-fallback");
        }
        const btn = dlg.querySelector("button");
        if (btn) btn.focus();
      },
      fechar(id) {
        const dlg = document.getElementById(id);
        if (!dlg || !dlg.open) return;
        try {
          if (typeof dlg.close === "function") dlg.close();
          else dlg.removeAttribute("open");
        } catch (e) {
          dlg.removeAttribute("open");
        }
        dlg.classList.remove("modal-fallback");
      },
      fecharTodos() {
        this.fechar("tela-inicio");
        this.fechar("tela-pausa");
        this.fechar("tela-fim");
      },
      setEstadoApp(nome) {
        if (elApp) elApp.setAttribute("data-estado", nome);
      },
      atualizarInicio(recorde) {
        if (elRecInicio) elRecInicio.textContent = String(recorde);
      },
      mostrarFim(pontos, recorde, bateuRecorde) {
        if (elPontosFim) elPontosFim.textContent = String(pontos);
        if (elRecFim) elRecFim.textContent = String(recorde);
        if (elNovoRec) elNovoRec.hidden = !bateuRecorde;
        this.abrir("tela-fim");
      }
    };
  })();

  // ===== 11. LOOP & ESTADO DE SESSAO =====
  const jogo = {
    estado: "inicio",
    fase: 1,
    pontos: 0,
    reservas: CONFIG.RESERVAS_INICIAIS,
    recorde: armazenamento.lerRecorde(),
    bateuRecorde: false,
    temperatura: CONFIG.TEMP_INICIAL,
    acumTemp: 0,
    blocos: 0,
    portaAberta: false,
    bonusCreditado: false,
    destaqueBloco: 0,
    fileiras: [],
    perigos: [],
    peixes: [],
    urso: null,
    jogador: criarJogador(),
    particulas: [],
    textos: [],
    timerTransicao: 0,
    causaPerda: null,
    somLigado: armazenamento.lerSom()
  };

  function prepararFase(est, numFase) {
    est.fase = numFase;
    est.temperatura = CONFIG.TEMP_INICIAL;
    est.acumTemp = 0;
    est.blocos = 0;
    est.portaAberta = false;
    est.bonusCreditado = false;
    est.destaqueBloco = 0;
    est.causaPerda = null;
    est.fileiras = [
      criarFileira(0, numFase),
      criarFileira(1, numFase),
      criarFileira(2, numFase),
      criarFileira(3, numFase)
    ];
    const ents = criarEntidades(numFase);
    est.perigos = ents.perigos;
    est.peixes = ents.peixes;
    est.urso = ents.urso;
    est.jogador = criarJogador();
    est.particulas = [];
    est.textos = [];
  }

  function iniciarNovaPartida() {
    liberarTudo();
    ui.fecharTodos();
    jogo.pontos = 0;
    jogo.reservas = CONFIG.RESERVAS_INICIAIS;
    jogo.bateuRecorde = false;
    prepararFase(jogo, 1);
    jogo.estado = "jogando";
    ui.setEstadoApp("jogando");
    ui.atualizarHud(jogo);
    ui.aviso("Fase 1 — Construa o iglu!", 1.8);
    audio.retomar();
  }

  function pausarJogo() {
    if (jogo.estado !== "jogando") return;
    jogo.estado = "pausado";
    liberarTudo();
    audio.suspender();
    ui.setEstadoApp("pausado");
    ui.abrir("tela-pausa");
    ui.atualizarHud(jogo);
  }

  function retomarJogo() {
    if (jogo.estado !== "pausado") return;
    ui.fechar("tela-pausa");
    liberarTudo();
    jogo.estado = "jogando";
    ui.setEstadoApp("jogando");
    audio.retomar();
    ui.atualizarHud(jogo);
  }

  function alternarSom() {
    audio.setLigado(!jogo.somLigado);
    ui.atualizarSom(jogo.somLigado);
  }

  function verificarInvariantesDebug(est) {
    console.assert(
      est.blocos >= 0 && est.blocos <= CONFIG.BLOCOS_IGLU,
      "INV-01 violado: blocos fora de 0..15"
    );
    console.assert(
      est.reservas >= 0 && est.reservas <= CONFIG.RESERVAS_MAX,
      "INV-01 violado: reservas fora de 0..9"
    );
    console.assert(
      est.temperatura >= 0 && est.temperatura <= CONFIG.TEMP_INICIAL,
      "INV-01 violado: temperatura fora de 0..45"
    );
    console.assert(
      est.portaAberta === (est.blocos === CONFIG.BLOCOS_IGLU),
      "INV-02 violado: portaAberta inconsistente"
    );
    console.assert(est.fileiras.length === 4, "INV-03 violado: fileiras != 4");
  }

  function simular(dt) {
    const est = jogo;

    // Na tela inicial, anima suavemente o cenario ao fundo sem descontar relogio
    if (est.estado === "inicio") {
      for (let i = 0; i < est.fileiras.length; i++) {
        moverFileira(est.fileiras[i], dt * 0.6);
      }
      for (let i = 0; i < est.peixes.length; i++) {
        atualizarEntidadeFileira(est.peixes[i], dt * 0.6, true);
      }
      return;
    }

    if (est.estado === "jogando") {
      for (let i = 0; i < est.fileiras.length; i++) {
        moverFileira(est.fileiras[i], dt);
      }
      for (let i = 0; i < est.perigos.length; i++) {
        atualizarEntidadeFileira(est.perigos[i], dt, false);
      }
      for (let i = 0; i < est.peixes.length; i++) {
        atualizarEntidadeFileira(est.peixes[i], dt, true);
      }
      atualizarUrso(est.urso, est.jogador, dt);
      atualizarJogador(est, dt);
      verificarColisoes(est);

      // RN-05 / INV-12: temperatura so decresce em estado === "jogando"
      if (est.estado === "jogando") {
        est.acumTemp += dt;
        while (est.acumTemp >= 1 && est.estado === "jogando") {
          est.acumTemp -= 1;
          est.temperatura = Math.max(0, est.temperatura - 1);
          if (est.temperatura === CONFIG.TEMP_CRITICA - 1) {
            ui.aviso("Frio crítico!", 1.4);
          }
          if (est.temperatura > 0 && est.temperatura < CONFIG.TEMP_CRITICA) {
            audio.tocar("alerta");
          }
          if (est.temperatura <= 0) {
            perderTentativa(est, "congelar");
          }
        }
      }
      atualizarEfeitos(est, dt);
    } else if (est.estado === "perdeu") {
      for (let i = 0; i < est.fileiras.length; i++) {
        moverFileira(est.fileiras[i], dt * 0.4);
      }
      atualizarJogador(est, dt);
      atualizarEfeitos(est, dt);

      est.timerTransicao -= dt;
      if (est.timerTransicao <= 0) {
        armazenamento.salvarRecorde(est.recorde);
        if (est.reservas > 0) {
          est.reservas -= 1;
          audio.tocar("perdeu");
          prepararFase(est, est.fase);
          est.estado = "jogando";
          ui.setEstadoApp("jogando");
          ui.aviso("Nova tentativa — Fase " + est.fase, 1.5);
        } else {
          est.estado = "fim";
          audio.tocar("fim");
          ui.setEstadoApp("fim");
          ui.atualizarInicio(est.recorde);
          ui.mostrarFim(est.pontos, est.recorde, est.bateuRecorde);
        }
      }
    } else if (est.estado === "vitoria") {
      for (let i = 0; i < est.fileiras.length; i++) {
        moverFileira(est.fileiras[i], dt * 0.45);
      }
      atualizarJogador(est, dt);
      atualizarEfeitos(est, dt);

      est.timerTransicao -= dt;
      if (est.timerTransicao <= 0) {
        armazenamento.salvarRecorde(est.recorde);
        const proxFase = est.fase + 1;
        const mudouTurno = turno(proxFase) !== turno(est.fase);
        prepararFase(est, proxFase);
        est.estado = "jogando";
        ui.setEstadoApp("jogando");
        ui.aviso(
          mudouTurno
            ? "Fase " + proxFase + " — " + (turno(proxFase) === "noite" ? "Noite Polar!" : "Aurora do Dia!")
            : "Fase " + proxFase,
          2.0
        );
      }
    }

    if (MODO_DEBUG) {
      verificarInvariantesDebug(est);
    }
  }

  const medidorFps = {
    valor: 60,
    ultimoQuadro: 0
  };

  let ultimoTempo = 0;
  let acumulador = 0;

  function quadro(agoraMs) {
    try {
      const agora = agoraMs * 0.001;
      if (ultimoTempo === 0) ultimoTempo = agora;
      const dtBruto = agora - ultimoTempo;
      ultimoTempo = agora;

      if (dtBruto > 0) {
        const inst = 1 / dtBruto;
        medidorFps.valor = lerp(medidorFps.valor, inst, 0.08);
      }

      const dt = Math.min(Math.max(0, dtBruto), CONFIG.DT_MAX);
      if (
        jogo.estado === "inicio" ||
        jogo.estado === "jogando" ||
        jogo.estado === "perdeu" ||
        jogo.estado === "vitoria"
      ) {
        acumulador += dt;
        while (acumulador >= CONFIG.PASSO) {
          simular(CONFIG.PASSO);
          acumulador -= CONFIG.PASSO;
        }
      }

      ui.atualizarHud(jogo);
      desenharCena(agora);
    } catch (erro) {
      console.error("Erro recuperado no loop:", erro);
    }
    window.requestAnimationFrame(quadro);
  }

  // ===== 12. AUTOTESTE =====
  function executarAutotestes() {
    let total = 0;
    let ok = 0;

    function verificar(condicao, descricao) {
      total += 1;
      console.assert(condicao, "Falha em autoteste: " + descricao);
      if (condicao) ok += 1;
    }

    // 1. Multiplicador limitado a 9
    verificar(multiplicador(12) === 9 && multiplicador(2) === 2, "multiplicador(12) === 9");

    // 2. Bonus de entrada na fase 2 com 12 graus: 320 + 240
    const b2 = bonusEntrada(2, 12);
    verificar(b2.entrada === 320 && b2.temp === 240, "bonusEntrada(2, 12) -> 320, 240");

    // 3. Ganho atravessando 2 multiplos de 5000 concede +2 reservas
    verificar(reservasGanhas(4900, 10100) === 2, "reservasGanhas(4900, 10100) === 2");

    // 4. somarPontos respeita teto de 9 reservas e soma multiplos
    const estRes = { pontos: 4900, reservas: 8, recorde: 0, bateuRecorde: false };
    somarPontos(estRes, 5200);
    verificar(estRes.reservas === 9, "somarPontos limita reservas em 9");

    // 5. velocidadeFileira limitada a VEL_MAX
    verificar(
      velocidadeFileira(99, 0) <= CONFIG.VEL_MAX &&
        velocidadeFileira(99, 3) <= CONFIG.VEL_MAX,
      "velocidadeFileira <= VEL_MAX"
    );

    // 6. Fileiras vizinhas comecam em sentidos opostos
    verificar(sentidoInicial(0) !== sentidoInicial(1), "sentidos iniciais alternados");

    // 7. Turno dia/noite a cada 4 fases
    verificar(
      turno(1) === "dia" && turno(4) === "dia" && turno(5) === "noite" && turno(8) === "noite" && turno(9) === "dia",
      "turno(4) dia, turno(5) noite"
    );

    // 8. Inverter com blocos 0 mantem blocos 0 e inverte sentido
    const estSim = {
      estado: "jogando",
      fase: 1,
      pontos: 0,
      reservas: 3,
      recorde: 0,
      bateuRecorde: false,
      blocos: 0,
      portaAberta: false,
      destaqueBloco: 0,
      fileiras: [criarFileira(0, 1), criarFileira(1, 1), criarFileira(2, 1), criarFileira(3, 1)],
      jogador: { x: 500, yPes: 300, nivel: 0, estado: "parado" },
      particulas: [],
      textos: []
    };
    const sentAntes = estSim.fileiras[0].sentido;
    inverterCorrente(estSim);
    verificar(
      estSim.blocos === 0 && estSim.fileiras[0].sentido === -sentAntes,
      "inverter com 0 blocos mantem 0"
    );

    // 9. Pouso em fileira azul nao altera blocos; 4a fileira azul renova sem 5o bloco
    construirBloco(estSim, estSim.fileiras[0]);
    const aposPrimeiro = estSim.blocos;
    construirBloco(estSim, estSim.fileiras[0]); // ja azul
    verificar(estSim.blocos === aposPrimeiro, "pouso em azul nao soma bloco");

    construirBloco(estSim, estSim.fileiras[1]);
    construirBloco(estSim, estSim.fileiras[2]);
    construirBloco(estSim, estSim.fileiras[3]); // 4a fileira ativada
    const todasRenovadas = estSim.fileiras.every((f) => !f.ativada);
    verificar(
      estSim.blocos === 4 && todasRenovadas,
      "4a fileira ativada renova todas para brancas sem 5o bloco"
    );

    // 10. Inverter com 15 blocos nao desconta e mantem porta aberta
    estSim.blocos = 15;
    estSim.portaAberta = true;
    inverterCorrente(estSim);
    verificar(
      estSim.blocos === 15 && estSim.portaAberta === true,
      "inverter com 15 blocos mantem iglu completo e porta aberta"
    );

    // 11. Fases avancadas (>= 3): bloco unico divide em dois e volta a ser um ciclicamente
    const filDiv = criarFileira(0, 4);
    const qtdUnidaInicial = filDiv.pecas.length; // 3 blocos inteiros
    let viuDivididoComAguaNoMeio = false;
    let voltouAUnir = false;
    for (let passo = 0; passo < 320; passo++) {
      moverFileira(filDiv, 0.02);
      if (filDiv.pecas.length === CONFIG.GRUPOS_POR_FILEIRA * 2 && filDiv.sep > 40) {
        const centroGrupo0 = filDiv.grupos[0].cx;
        if (pecaSob(filDiv, centroGrupo0) === null) {
          viuDivididoComAguaNoMeio = true;
        }
      } else if (viuDivididoComAguaNoMeio && filDiv.pecas.length === CONFIG.GRUPOS_POR_FILEIRA) {
        voltouAUnir = true;
        break;
      }
    }
    verificar(
      qtdUnidaInicial === CONFIG.GRUPOS_POR_FILEIRA &&
        viuDivididoComAguaNoMeio &&
        voltouAUnir,
      "bloco de gelo divide em dois com agua no meio e volta a unir em 1"
    );

    // 12. Urso nasce afastado do explorador no inicio da fase
    const jogIni = criarJogador();
    const entF4 = criarEntidades(4);
    verificar(
      Boolean(entF4.urso) && Math.abs(entF4.urso.x - jogIni.x) >= 500,
      "urso polar nasce longe do explorador no inicio da fase"
    );

    console.log("Autotestes: " + ok + "/" + total + " ok");
    return { ok, total };
  }

  // Inicializacao
  function iniciar() {
    prepararFase(jogo, 1);
    ui.atualizarSom(jogo.somLigado);
    ui.atualizarInicio(jogo.recorde);
    ui.setEstadoApp("inicio");
    ui.atualizarHud(jogo);
    configurarEntrada();

    // Visibilidade da aba pausa automaticamente e silencia (RF-14)
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        liberarTudo();
        if (jogo.estado === "jogando") {
          pausarJogo();
        } else {
          audio.suspender();
        }
      }
    });

    // Redimensionamento responsivo preservando estado (RF-15)
    redimensionar();
    if (typeof window.ResizeObserver === "function" && palco) {
      const obs = new window.ResizeObserver(() => {
        liberarTudo();
        redimensionar();
      });
      obs.observe(palco);
    } else {
      window.addEventListener("resize", () => {
        liberarTudo();
        redimensionar();
      });
      window.addEventListener("orientationchange", () => {
        liberarTudo();
        redimensionar();
      });
    }

    if (MODO_TESTE) {
      executarAutotestes();
    }

    ui.abrir("tela-inicio");
    window.requestAnimationFrame(quadro);
  }

  iniciar();
})();
