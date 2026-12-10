(() => {
  'use strict';

  /* ==========================================================================
     CONSTANTES DO MUNDO E CONFIGURAÇÃO DE JOGO
     ========================================================================== */
  const WORLD_WIDTH = 2400;
  const WORLD_HEIGHT = 600;
  const MIN_VIEW_WORLD_WIDTH = 560;
  const CORRIDOR_MIN_X = 64;
  const CORRIDOR_MAX_X = 2336;

  // Coordenadas Y do piso (superfície onde os personagens pisam) para os 4 níveis:
  // 0 = Térreo, 1 = 2º Piso, 2 = 3º Piso, 3 = Terraço com cúpula panorâmica
  const FLOOR_Y = [584, 442, 300, 158];
  const SLAB_HEIGHT = 14;
  const CEILING_TOP = [456, 314, 172, 0];

  // Escadas rolantes douradas em extremidades alternadas (zigue-zague até o terraço)
  const ESCALATORS = [
    { id: 0, fromFloor: 0, toFloor: 1, startX: 2080, endX: 2210, duration: 1.42 },
    { id: 1, fromFloor: 1, toFloor: 2, startX: 320, endX: 190, duration: 1.42 },
    { id: 2, fromFloor: 2, toFloor: 3, startX: 2080, endX: 2210, duration: 1.42 }
  ];

  // Elevador central de latão e vidro (opera nos 3 pisos internos: 0, 1 e 2)
  const ELEVATOR_X = 1200;
  const ELEVATOR_WIDTH = 82;
  const ELEVATOR_ENTRY_HALF_ZONE = 36;

  // Saída de fuga sinalizada na extremidade esquerda do terraço (nível 3)
  const TERRACE_EXIT_X = 112;

  // Limites do corredor central de patrulha dos obstáculos móveis,
  // mantendo livres as áreas de embarque e desembarque das escadas rolantes
  const PATROL_MIN_X = 455;
  const PATROL_MAX_X = 1945;

  // Parâmetros físicos e escala ampliada do policial e objetos (resposta imediata e ágil)
  const CHAR_SCALE = 1.44;
  const OBJ_SCALE = 1.32;
  const COP_SPEED = 232;
  const COP_CROUCH_SPEED = 152;
  const JUMP_VELOCITY = -455;
  const GRAVITY = 1920;
  const INPUT_BUFFER_SECONDS = 0.14;
  const COP_STAND_WIDTH = 26;
  const COP_STAND_HEIGHT = 71;
  const COP_CROUCH_WIDTH = 30;
  const COP_CROUCH_HEIGHT = 42;

  // Regras da partida
  const ROUND_TIME_SECONDS = 50;
  const PENALTY_SECONDS = 9;
  const LOOT_POINTS = 50;
  const INITIAL_RESERVES = 3;
  const MAX_RESERVES = 3;
  const EXTRA_LIFE_STEP = 10000;
  const DEFAULT_HISCORE = 5000;
  const HISCORE_STORAGE_KEY = 'perseguicao_galeria_recorde_v1';
  const SOUND_STORAGE_KEY = 'perseguicao_galeria_som_v1';
  const FIXED_DT = 1 / 120;

  /* ==========================================================================
     REFERÊNCIAS DO DOM
     ========================================================================== */
  const dom = {
    hudScore: document.getElementById('hud-score'),
    scoreValue: document.getElementById('score-value'),
    hiscoreValue: document.getElementById('hiscore-value'),
    hudTime: document.getElementById('hud-time'),
    timeValue: document.getElementById('time-value'),
    stopwatchHand: document.getElementById('stopwatch-hand'),
    hudReserves: document.getElementById('hud-reserves'),
    reservesIcons: document.getElementById('reserves-icons'),
    reservesCount: document.getElementById('reserves-count'),
    roundValue: document.getElementById('round-value'),
    hudFeedback: document.getElementById('hud-feedback'),
    btnSound: document.getElementById('btn-sound'),
    discSound: document.getElementById('disc-sound'),
    iconSoundSvg: document.getElementById('icon-sound-svg'),
    btnSoundLabel: document.getElementById('btn-sound-label'),
    btnRestartHud: document.getElementById('btn-restart-hud'),
    btnPause: document.getElementById('btn-pause'),
    btnPauseLabel: document.getElementById('btn-pause-label'),
    iconPauseSvg: document.getElementById('icon-pause-svg'),

    stageArea: document.getElementById('stage-area'),
    gameCanvas: document.getElementById('game-canvas'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    overlayLayer: document.getElementById('overlay-layer'),

    screenStart: document.getElementById('screen-start'),
    btnStart: document.getElementById('btn-start'),

    screenPause: document.getElementById('screen-pause'),
    pauseReason: document.getElementById('pause-reason'),
    btnResume: document.getElementById('btn-resume'),
    btnRestartPause: document.getElementById('btn-restart-pause'),

    screenRound: document.getElementById('screen-round'),
    roundTag: document.getElementById('round-tag'),
    titleRound: document.getElementById('title-round'),
    roundDetail: document.getElementById('round-detail'),
    roundBonusBox: document.getElementById('round-bonus-box'),
    roundBonusFormula: document.getElementById('round-bonus-formula'),
    roundBonusTotal: document.getElementById('round-bonus-total'),

    screenGameover: document.getElementById('screen-gameover'),
    gameoverReason: document.getElementById('gameover-reason'),
    finalScore: document.getElementById('final-score'),
    finalCaptures: document.getElementById('final-captures'),
    finalRound: document.getElementById('final-round'),
    btnRestart: document.getElementById('btn-restart'),

    touchButtons: Array.from(document.querySelectorAll('.touch-btn'))
  };

  const ctx = dom.gameCanvas.getContext('2d');
  const miniCtx = dom.minimapCanvas.getContext('2d');
  const reserveHelmets = Array.from(dom.reservesIcons.querySelectorAll('.reserve-helmet'));

  /* ==========================================================================
     ESTADO GLOBAL E ENTRADA DE COMANDOS (BAIXA LATÊNCIA + BUFFER)
     ========================================================================== */
  const keysHeld = new Set();
  const activeTouches = new Map();  // touch.identifier -> { control, button }
  const activePointers = new Map(); // pointerId (mouse/caneta) -> { control, button }

  // Retém toques ultrarrápidos (<1 frame) e antecipa comandos (jump/elevator buffer)
  const inputLatches = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false
  };

  const inputBuffers = {
    jump: 0,
    up: 0,
    down: 0
  };

  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    upJustPressed: false,
    downJustPressed: false,
    jumpJustPressed: false
  };

  const prevControlState = {
    up: false,
    down: false,
    jump: false
  };

  const viewport = {
    cssWidth: 960,
    cssHeight: 540,
    dpr: 1,
    scale: 1,
    viewWorldWidth: 960,
    viewWorldHeight: WORLD_HEIGHT,
    offsetY: 0,
    isVerticalZoomed: false,
    miniWidth: 460,
    miniHeight: 68,
    miniDpr: 1
  };

  /* ==========================================================================
     SISTEMA DE EFEITOS SONOROS SINTETIZADOS (WEB AUDIO API - 100% OFFLINE)
     ========================================================================== */
  const sfx = (() => {
    let audioCtx = null;
    let noiseBuffer = null;
    let enabled = true;

    try {
      const saved = window.localStorage && window.localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === '0') enabled = false;
    } catch (_) {
      // Ignora restrições de localStorage
    }

    function ensureContext() {
      if (!enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx) {
        try {
          audioCtx = new AudioCtx({ latencyHint: 'interactive' });
        } catch (_) {
          try {
            audioCtx = new AudioCtx();
          } catch (__) {
            return null;
          }
        }
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (!noiseBuffer && audioCtx) {
        const sampleRate = audioCtx.sampleRate;
        const length = Math.floor(sampleRate * 0.35);
        noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return audioCtx;
    }

    function unlock() {
      if (enabled) ensureContext();
    }

    function setEnabled(val) {
      enabled = Boolean(val);
      try {
        if (window.localStorage) {
          window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
        }
      } catch (_) {
        // Ignora falha silenciosamente
      }
      if (enabled) ensureContext();
    }

    function isEnabled() {
      return enabled;
    }

    function playTone(ac, type, freqStart, freqEnd, startTime, duration, peakGain) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startTime);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
      }
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.014, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }

    function playNoise(ac, filterType, filterFreq, startTime, duration, peakGain) {
      if (!noiseBuffer) return;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, startTime);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(peakGain, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(startTime);
      src.stop(startTime + duration + 0.01);
    }

    return {
      unlock,
      setEnabled,
      isEnabled,

      // Passos do policial correndo (alterna pé esquerdo/direito e postura agachada)
      step(parity = 0, isCrouching = false) {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        const baseFreq = isCrouching ? (parity ? 205 : 180) : (parity ? 172 : 148);
        playTone(ac, 'triangle', baseFreq, 64, now, 0.045, isCrouching ? 0.08 : 0.12);
        playNoise(ac, 'bandpass', isCrouching ? 1050 : 820, now, 0.032, isCrouching ? 0.04 : 0.065);
      },

      // Salto ágil estilo cartoon
      jump() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        playTone(ac, 'sine', 195, 585, now, 0.145, 0.17);
        playTone(ac, 'triangle', 145, 420, now, 0.12, 0.09);
      },

      // Toque suave dos sapatos ao aterrissar do pulo
      land() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        playTone(ac, 'triangle', 135, 52, now, 0.055, 0.13);
        playNoise(ac, 'lowpass', 540, now, 0.04, 0.06);
      },

      // Erro de pulo / tropeço em obstáculo baixo (carrinho, bola ou rádio: −9 s)
      obstacleHit() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        playNoise(ac, 'bandpass', 480, now, 0.085, 0.18);
        playTone(ac, 'sawtooth', 290, 145, now, 0.11, 0.14);
        playTone(ac, 'square', 220, 130, now + 0.095, 0.16, 0.11);
      },

      // Falha ao agachar (colisão no avião) ou perda da tentativa
      attemptFail(isPlane = false) {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        if (isPlane) {
          // Impacto na hélice/fuselagem + queda dramática
          playNoise(ac, 'bandpass', 680, now, 0.16, 0.24);
          playTone(ac, 'sawtooth', 520, 140, now, 0.16, 0.16);
        }
        const notes = [392, 349.23, 311.13, 207.65];
        notes.forEach((freq, idx) => {
          const t = now + (isPlane ? 0.1 : 0) + idx * 0.11;
          const dur = idx === notes.length - 1 ? 0.28 : 0.1;
          playTone(ac, 'sawtooth', freq, idx === notes.length - 1 ? freq * 0.84 : freq, t, dur, 0.12);
        });
      },

      // Sucesso ao capturar o ladrão: trinado do apito policial + fanfarra vitoriosa!
      capture() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;

        // Trinado rápido de apito de guarda ("PRIII-PRIIT!")
        for (let i = 0; i < 5; i++) {
          const t = now + i * 0.032;
          playTone(ac, 'sine', i % 2 === 0 ? 2480 : 2760, i % 2 === 0 ? 2620 : 2420, t, 0.03, 0.12);
        }

        // Fanfarra triunfante em Dó Maior (C5 - E5 - G5 - C6)
        const fanfare = [
          { f: 523.25, t: 0.18, d: 0.09 },
          { f: 659.25, t: 0.28, d: 0.09 },
          { f: 783.99, t: 0.38, d: 0.1 },
          { f: 1046.5, t: 0.49, d: 0.32 }
        ];
        for (const n of fanfare) {
          playTone(ac, 'triangle', n.f, n.f, now + n.t, n.d, 0.18);
          playTone(ac, 'square', n.f * 0.5, n.f * 0.5, now + n.t, n.d, 0.06);
        }
      },

      // Coleta de bolsa de dinheiro ou mala (+50 pts)
      loot() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        playTone(ac, 'sine', 987.77, 987.77, now, 0.065, 0.13);
        playTone(ac, 'sine', 1318.51, 1318.51, now + 0.06, 0.13, 0.15);
      },

      // Campainha clássica de loja ao entrar/sair do elevador
      elevator() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        playTone(ac, 'sine', 1174.66, 1174.66, now, 0.22, 0.12);
      },

      // Reserva extra aos 10.000 pontos
      extraLife() {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        const arp = [659.25, 783.99, 987.77, 1046.5, 1174.66, 1567.98];
        arp.forEach((f, idx) => {
          playTone(ac, 'triangle', f, f, now + idx * 0.065, 0.11, 0.15);
        });
      }
    };
  })();

  function loadHiScore() {
    try {
      const saved = Number(window.localStorage && window.localStorage.getItem(HISCORE_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= DEFAULT_HISCORE) {
        return Math.floor(saved);
      }
    } catch (_) {
      // Ignora restrições de armazenamento local em modo file:// restrito
    }
    return DEFAULT_HISCORE;
  }

  function saveHiScore(val) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(HISCORE_STORAGE_KEY, String(Math.floor(val)));
      }
    } catch (_) {
      // Ignora falha silenciosamente
    }
  }

  const state = {
    mode: 'menu', // 'menu' | 'playing' | 'paused' | 'round_end' | 'gameover'
    roundResolved: false,
    roundOutcome: null, // 'capture' | 'retry'
    roundTransitionTimer: 0,
    score: 0,
    hiScore: loadHiScore(),
    reserves: INITIAL_RESERVES,
    round: 1,
    captures: 0,
    nextExtraLifeScore: EXTRA_LIFE_STEP,
    timeRemaining: ROUND_TIME_SECONDS,
    cameraX: 0,
    cameraY: 0,
    escalatorStepPhase: 0,
    worldClock: 0,
    hudFeedbackTimer: 0,
    pulseTimers: {
      score: 0,
      time: 0,
      reserves: 0
    },
    floatingTexts: [],
    obstacles: [],
    collectibles: [],
    nextEntityId: 1,

    cop: {
      x: 180,
      y: FLOOR_Y[0],
      vx: 0,
      vy: 0,
      floor: 0,
      facing: 1,
      mode: 'normal', // 'normal' | 'escalator' | 'elevator'
      isJumping: false,
      isCrouching: false,
      walkPhase: 0,
      lastStepIndex: 0,
      landingSquash: 0,
      escalatorId: -1,
      escalatorProgress: 0,
      escalatorCooldown: 0,
      elevatorCooldown: 0,
      penaltyGraceTimer: 0,
      activeObstacleContacts: new Set()
    },

    thief: {
      x: 960,
      y: FLOOR_Y[0],
      floor: 0,
      facing: 1,
      speed: 188,
      mode: 'run', // 'run' | 'escalator' | 'captured' | 'escaped'
      walkPhase: 0,
      escalatorId: -1,
      escalatorProgress: 0
    },

    elevator: {
      floorPos: 1.85,
      currentFloor: 2,
      targetFloor: 1,
      direction: -1,
      phase: 'moving', // 'moving' | 'opening' | 'open' | 'closing'
      timer: 0,
      doorOpenRatio: 0
    }
  };

  /* ==========================================================================
     ARQUITETURA E ELEMENTOS DECORATIVOS DA GALERIA (GERADOS UMA VEZ)
     ========================================================================== */
  const storeDecor = buildStoreDecor();

  function buildStoreDecor() {
    const bays = [];
    const sconces = [];
    const signs = [];
    const barriers = [];
    const boutiques = [];
    const terraceRails = [];
    const skyline = [];

    // Pilastras e painéis boiserie a cada 280 unidades ao longo do prédio
    const bayWidth = 280;
    for (let floor = 0; floor < 3; floor++) {
      for (let bx = 80; bx < WORLD_WIDTH - 120; bx += bayWidth) {
        const center = bx + bayWidth * 0.5;
        // Evita sobrepor o poço do elevador central
        if (Math.abs(center - ELEVATOR_X) < 125) continue;
        bays.push({ floor, x: bx, w: bayWidth - 22 });
        sconces.push({ floor, x: bx + 38 });
        sconces.push({ floor, x: bx + bayWidth - 60 });
      }
    }

    // Placas suspensas dos departamentos em português
    const signDefs = [
      { floor: 0, spots: [360, 880, 1520, 1940], labels: ['MALAS', 'JOIAS', 'VITRINES', 'MALAS'], dark: true },
      { floor: 1, spots: [480, 920, 1500, 1880], labels: ['MODA', 'VESTUÁRIO', 'ALFAIATARIA', 'MODA'], dark: false },
      { floor: 2, spots: [480, 920, 1500, 1880], labels: ['BRINQUEDOS', 'ESPORTES', 'LAZER', 'BRINQUEDOS'], dark: false }
    ];
    for (const def of signDefs) {
      def.spots.forEach((sx, idx) => {
        signs.push({
          floor: def.floor,
          x: sx,
          label: def.labels[idx % def.labels.length],
          dark: def.dark
        });
      });
    }

    // Barreiras/balcões azuis listrados (#5579BC) nos andares superiores e vitrines iluminadas no térreo
    const barrierSpots = [290, 680, 960, 1460, 1760];
    for (let floor = 1; floor <= 2; floor++) {
      for (let i = 0; i < barrierSpots.length; i++) {
        const bx = barrierSpots[i] + (floor === 2 ? 25 : -15);
        if (Math.abs(bx - ELEVATOR_X) < 135) continue;
        if (bx < 410 || bx > 1960) continue;
        barriers.push({ floor, x: bx, width: 108 });
      }
    }

    // Vitrines e lojas do térreo (inspiradas em modelo geral.jpeg)
    boutiques.push(
      { x: 290, width: 150, kind: 'archway' },
      { x: 640, width: 122, kind: 'showcase_suit' },
      { x: 930, width: 110, kind: 'barrier' },
      { x: 1480, width: 110, kind: 'barrier' },
      { x: 1760, width: 145, kind: 'showcase_fashion' }
    );

    // Guarda-corpos dourados do terraço
    for (const rx of [250, 560, 880, 1520, 1820]) {
      terraceRails.push({ x: rx, width: 190 });
    }

    // Prédios da silhueta urbana ao pôr do sol (com paralaxe suave)
    const bWidths = [56, 42, 72, 38, 64, 48, 82, 44, 58];
    const bHeights = [42, 28, 56, 34, 48, 62, 36, 52, 30];
    let skyX = -120;
    let sIdx = 0;
    while (skyX < WORLD_WIDTH + 240) {
      const w = bWidths[sIdx % bWidths.length];
      const h = bHeights[(sIdx * 5) % bHeights.length];
      skyline.push({ x: skyX, w, h, litSeed: sIdx });
      skyX += w + 16;
      sIdx++;
    }

    return { bays, sconces, signs, barriers, boutiques, terraceRails, skyline };
  }

  /* ==========================================================================
     UTILITÁRIOS DE PONTUAÇÃO, RELÓGIO E INTERFACE
     ========================================================================== */
  function formatArcadeSixDigits(num) {
    const padded = String(Math.max(0, Math.floor(num))).padStart(6, '0');
    if (padded.length <= 6) {
      return `${padded.slice(0, 3)}.${padded.slice(3)}`;
    }
    return Math.floor(num).toLocaleString('pt-BR');
  }

  function formatNumberPtBr(num) {
    return Math.floor(num).toLocaleString('pt-BR');
  }

  function getDisplayedSeconds() {
    if (state.timeRemaining <= 0) return 0;
    return Math.min(ROUND_TIME_SECONDS, Math.ceil(state.timeRemaining));
  }

  function getBonusMultiplier(captureNumber) {
    if (captureNumber <= 8) return 100;
    if (captureNumber <= 16) return 200;
    return 300;
  }

  function showHudFeedback(text, variant, duration = 1.35) {
    dom.hudFeedback.textContent = text;
    dom.hudFeedback.className = `hud-feedback ${variant}`;
    dom.hudFeedback.hidden = false;
    state.hudFeedbackTimer = duration;
  }

  function triggerHudPulse(target, cssClass, duration = 0.45) {
    const el = target === 'score' ? dom.hudScore : target === 'time' ? dom.hudTime : dom.hudReserves;
    el.classList.remove('pulse-loot', 'pulse-penalty', 'pulse-capture', 'pulse-extra');
    void el.offsetWidth;
    el.classList.add(cssClass);
    state.pulseTimers[target] = duration;
  }

  function spawnFloatingText(x, y, text, color, scale = 1) {
    state.floatingTexts.push({
      x,
      y,
      vy: -40,
      text,
      color,
      scale,
      life: 1.08,
      maxLife: 1.08
    });
  }

  function addScore(points, sourceX, sourceY) {
    state.score += points;
    if (state.score > state.hiScore) {
      state.hiScore = state.score;
      saveHiScore(state.hiScore);
    }

    let grantedReserve = false;

    // Verifica múltiplos de 10.000: registra cada marco uma única vez, mesmo no limite de 3 reservas
    while (state.score >= state.nextExtraLifeScore) {
      state.nextExtraLifeScore += EXTRA_LIFE_STEP;
      if (state.reserves < MAX_RESERVES) {
        state.reserves += 1;
        grantedReserve = true;
      }
    }

    if (grantedReserve) {
      sfx.extraLife();
      showHudFeedback('+1 Reserva!', 'is-extra', 1.9);
      triggerHudPulse('reserves', 'pulse-extra', 0.8);
      const fx = typeof sourceX === 'number' ? sourceX : state.cop.x;
      const fy = typeof sourceY === 'number' ? sourceY - 26 : state.cop.y - 68;
      spawnFloatingText(fx, fy, '+1 RESERVA!', '#57F2FF', 1.15);
    }

    updateHud();
  }

  function updateHud() {
    dom.scoreValue.textContent = formatArcadeSixDigits(state.score);
    if (dom.hiscoreValue) {
      dom.hiscoreValue.textContent = formatArcadeSixDigits(state.hiScore);
    }

    const secs = getDisplayedSeconds();
    dom.timeValue.textContent = String(secs).padStart(2, '0');
    dom.reservesCount.textContent = String(state.reserves);
    dom.roundValue.textContent = String(state.round);

    // Atualiza o ponteiro do cronômetro analógico em tempo real
    if (dom.stopwatchHand) {
      const ratio = Math.max(0, Math.min(1, state.timeRemaining / ROUND_TIME_SECONDS));
      const angle = -Math.PI * 0.5 + (1 - ratio) * Math.PI * 2;
      const hx = 28 + Math.cos(angle) * 13.5;
      const hy = 36 + Math.sin(angle) * 13.5;
      dom.stopwatchHand.setAttribute('x2', hx.toFixed(2));
      dom.stopwatchHand.setAttribute('y2', hy.toFixed(2));
    }

    for (let i = 0; i < reserveHelmets.length; i++) {
      const active = i < state.reserves;
      reserveHelmets[i].classList.toggle('is-active', active);
      reserveHelmets[i].classList.toggle('is-spent', !active);
    }

    const isUrgent = state.mode === 'playing' && secs <= 10 && secs > 0;
    dom.hudTime.classList.toggle('is-urgent', isUrgent);

    const isPaused = state.mode === 'paused';
    dom.btnPauseLabel.textContent = isPaused ? 'Retomar' : 'Pausa';
    dom.btnPause.setAttribute('aria-label', isPaused ? 'Continuar jogo' : 'Pausar jogo');
    if (dom.iconPauseSvg) {
      dom.iconPauseSvg.innerHTML = isPaused
        ? '<polygon points="10,6.5 22,14 10,21.5" fill="currentColor" />'
        : '<rect x="8" y="6.5" width="4.2" height="15" rx="1.8" fill="currentColor" /><rect x="15.8" y="6.5" width="4.2" height="15" rx="1.8" fill="currentColor" />';
    }

    if (dom.btnSound && dom.discSound && dom.iconSoundSvg && dom.btnSoundLabel) {
      const soundOn = sfx.isEnabled();
      dom.btnSound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      dom.btnSound.setAttribute('aria-label', soundOn ? 'Desativar som' : 'Ativar som');
      dom.btnSoundLabel.textContent = soundOn ? 'Som' : 'Mudo';
      dom.discSound.classList.toggle('disc-green', soundOn);
      dom.discSound.classList.toggle('disc-muted', !soundOn);
      dom.iconSoundSvg.innerHTML = soundOn
        ? '<path d="M5 11 H9.5 L15 6.5 V21.5 L9.5 17 H5 Z" fill="currentColor" /><path d="M18.5 10.2 C20.2 11.8, 20.2 16.2, 18.5 17.8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" /><path d="M21.5 7.6 C24.4 10.6, 24.4 17.4, 21.5 20.4" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" />'
        : '<path d="M5 11 H9.5 L15 6.5 V21.5 L9.5 17 H5 Z" fill="currentColor" /><line x1="18.2" y1="10.2" x2="23.8" y2="17.8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /><line x1="23.8" y1="10.2" x2="18.2" y2="17.8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />';
    }
  }

  function setActiveOverlay(overlayId) {
    const screens = [dom.screenStart, dom.screenPause, dom.screenRound, dom.screenGameover];
    let anyVisible = false;
    for (const screen of screens) {
      const visible = screen.id === overlayId;
      screen.hidden = !visible;
      if (visible) anyVisible = true;
    }
    dom.overlayLayer.classList.toggle('is-active', anyVisible);
  }

  /* ==========================================================================
     GERAÇÃO DE RODADAS E PROGRESSÃO DE DIFICULDADE
     ========================================================================== */
  function createDeterministicRng(seed) {
    let s = (seed * 2654435761) >>> 0;
    if (s === 0) s = 123456789;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }

  function resetRoundPositionsAndEntities() {
    const round = state.round;
    const rng = createDeterministicRng(round * 97 + 13);

    state.roundResolved = false;
    state.roundOutcome = null;
    state.timeRemaining = ROUND_TIME_SECONDS;
    state.floatingTexts = [];
    state.obstacles = [];
    state.collectibles = [];

    // Policial inicia no piso inferior à esquerda
    const cop = state.cop;
    cop.x = 180;
    cop.y = FLOOR_Y[0];
    cop.vx = 0;
    cop.vy = 0;
    cop.floor = 0;
    cop.facing = 1;
    cop.mode = 'normal';
    cop.isJumping = false;
    cop.isCrouching = false;
    cop.walkPhase = 0;
    cop.lastStepIndex = 0;
    cop.landingSquash = 0;
    cop.escalatorId = -1;
    cop.escalatorProgress = 0;
    cop.escalatorCooldown = 0;
    cop.elevatorCooldown = 0;
    cop.penaltyGraceTimer = 0;
    cop.activeObstacleContacts.clear();

    // Ladrão inicia adiante no piso inferior; velocidade cresce com limite justo
    const thief = state.thief;
    thief.x = 960;
    thief.y = FLOOR_Y[0];
    thief.floor = 0;
    thief.facing = 1;
    thief.speed = Math.min(213, 188 + (round - 1) * 2.7);
    thief.mode = 'run';
    thief.walkPhase = 0;
    thief.escalatorId = -1;
    thief.escalatorProgress = 0;

    // Elevador inicia descendo para chegar ao térreo logo após o policial alcançar o centro
    const elev = state.elevator;
    elev.floorPos = 1.85;
    elev.currentFloor = 2;
    elev.targetFloor = 1;
    elev.direction = -1;
    elev.phase = 'moving';
    elev.timer = 0;
    elev.doorOpenRatio = 0;

    buildRoundChallenges(round, rng);
    updateCamera(true);
    updateHud();
  }

  function addObstacle(spec) {
    state.obstacles.push({
      id: state.nextEntityId++,
      type: spec.type, // 'cart' | 'ball' | 'radio' | 'plane'
      floor: spec.floor,
      x: spec.x,
      vx: spec.vx || 0,
      bounceHeight: spec.bounceHeight || 46,
      bounceFreq: spec.bounceFreq || 4.1,
      phase: spec.phase || 0,
      wheelAngle: 0,
      propAngle: 0
    });
  }

  function addCollectible(floor, x, kind) {
    state.collectibles.push({
      id: state.nextEntityId++,
      floor,
      x,
      kind, // 'bag' | 'suitcase'
      bobPhase: (x * 0.03) % (Math.PI * 2),
      collected: false
    });
  }

  function buildRoundChallenges(round, rng) {
    // Coletáveis (bolsas de dinheiro e malas roubadas - 50 pts cada)
    const lootLayouts = [
      { floor: 0, spots: [740, 1620] },
      { floor: 1, spots: [1720, 780] },
      { floor: 2, spots: [740, 1660] },
      { floor: 3, spots: [1520, 680] }
    ];
    for (const row of lootLayouts) {
      for (let i = 0; i < row.spots.length; i++) {
        const jitter = Math.round((rng() - 0.5) * 70);
        const lx = row.spots[i] + jitter;
        const kind = (row.floor + i + round) % 2 === 0 ? 'bag' : 'suitcase';
        addCollectible(row.floor, lx, kind);
      }
    }

    // Rodada 1: ensina a perseguição gradualmente com poucos obstáculos e sem aviões
    if (round === 1) {
      addObstacle({ type: 'radio', floor: 0, x: 1470 });
      addObstacle({ type: 'cart', floor: 1, x: 1450, vx: 96 });
      addObstacle({ type: 'radio', floor: 2, x: 880 });
      addObstacle({ type: 'ball', floor: 2, x: 1540, vx: -92, bounceHeight: 46, bounceFreq: 3.9, phase: 0.5 });
      addObstacle({ type: 'cart', floor: 3, x: 960, vx: 104 });
      return;
    }

    // Escalonamento progressivo com limites seguros para saltos e reação
    const levelFactor = Math.min(1, (round - 2) / 9);
    const cartSpeed = Math.round(106 + levelFactor * 48);
    const ballSpeed = Math.round(98 + levelFactor * 44);
    const planeSpeed = Math.round(132 + Math.min(1, Math.max(0, round - 3) / 8) * 42);
    const hasPlanes = round >= 3;

    const planeFloors = new Set();
    if (hasPlanes) {
      planeFloors.add(1);
      if (round >= 4) planeFloors.add(2);
      if (round >= 6) planeFloors.add(3);
      if (round >= 8 && round % 2 === 0) planeFloors.add(0);
    }

    for (let floor = 0; floor < 4; floor++) {
      const flowDir = floor % 2 === 0 ? 1 : -1;
      const moveDir = -flowDir;

      if (planeFloors.has(floor)) {
        const sharedSpeed = planeSpeed;
        addObstacle({
          type: 'plane',
          floor,
          x: 780 + Math.round(rng() * 140),
          vx: moveDir * sharedSpeed
        });
        addObstacle({
          type: floor % 2 === 0 ? 'cart' : 'ball',
          floor,
          x: 1530 + Math.round(rng() * 120),
          vx: moveDir * sharedSpeed,
          bounceHeight: 44 + (round % 3) * 5,
          bounceFreq: 4.0 + levelFactor * 0.5,
          phase: 1.1
        });
      } else {
        if (floor !== 3 || round >= 3) {
          const radioX = floor === 0 ? 1520 : (rng() > 0.5 ? 820 : 1560);
          addObstacle({ type: 'radio', floor, x: radioX });
        }

        const primaryType = (floor + round) % 2 === 0 ? 'cart' : 'ball';
        const spd = primaryType === 'cart' ? cartSpeed : ballSpeed;
        addObstacle({
          type: primaryType,
          floor,
          x: 1020 + Math.round((rng() - 0.5) * 160),
          vx: moveDir * spd,
          bounceHeight: 42 + ((floor + round) % 3) * 6,
          bounceFreq: 3.9 + levelFactor * 0.6,
          phase: rng() * Math.PI
        });

        if (round >= 5 && floor >= 1) {
          const secondX = 1020 + 740 > PATROL_MAX_X ? 620 : 1740;
          addObstacle({
            type: primaryType === 'cart' ? 'ball' : 'cart',
            floor,
            x: secondX,
            vx: moveDir * spd,
            bounceHeight: 48,
            bounceFreq: 4.2,
            phase: 2.0
          });
        }
      }
    }
  }

  /* ==========================================================================
     CONTROLE DE FLUXO DA PARTIDA (INÍCIO, PAUSA, TRANSIÇÃO, FIM DE JOGO)
     ========================================================================== */
  function clearAllInputs() {
    keysHeld.clear();
    for (const entry of activeTouches.values()) {
      entry.button.classList.remove('is-pressed');
    }
    activeTouches.clear();
    for (const entry of activePointers.values()) {
      entry.button.classList.remove('is-pressed');
    }
    activePointers.clear();
    inputLatches.left = false;
    inputLatches.right = false;
    inputLatches.up = false;
    inputLatches.down = false;
    inputLatches.jump = false;
    inputBuffers.jump = 0;
    inputBuffers.up = 0;
    inputBuffers.down = 0;
    input.left = false;
    input.right = false;
    input.up = false;
    input.down = false;
    input.jump = false;
    input.upJustPressed = false;
    input.downJustPressed = false;
    input.jumpJustPressed = false;
    prevControlState.up = false;
    prevControlState.down = false;
    prevControlState.jump = false;
  }

  function startNewGame() {
    clearAllInputs();
    state.score = 0;
    state.reserves = INITIAL_RESERVES;
    state.round = 1;
    state.captures = 0;
    state.nextExtraLifeScore = EXTRA_LIFE_STEP;
    state.hudFeedbackTimer = 0;
    dom.hudFeedback.hidden = true;

    resetRoundPositionsAndEntities();
    state.mode = 'playing';
    setActiveOverlay(null);
    updateHud();
  }

  function pauseGame(customReason) {
    if (state.mode !== 'playing') return;
    clearAllInputs();
    state.mode = 'paused';
    dom.pauseReason.textContent = customReason || 'A perseguição está aguardando o seu retorno.';
    setActiveOverlay('screen-pause');
    updateHud();
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    clearAllInputs();
    state.mode = 'playing';
    setActiveOverlay(null);
    updateHud();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      pauseGame('A perseguição está aguardando o seu retorno.');
    } else if (state.mode === 'paused') {
      resumeGame();
    }
  }

  function triggerCapture() {
    if (state.mode !== 'playing' || state.roundResolved) return;
    state.roundResolved = true;
    state.mode = 'round_end';
    state.roundOutcome = 'capture';
    state.roundTransitionTimer = 2.35;
    state.thief.mode = 'captured';
    clearAllInputs();

    state.captures += 1;
    const secondsLeft = getDisplayedSeconds();
    const multiplier = getBonusMultiplier(state.captures);
    const bonus = secondsLeft * multiplier;

    sfx.capture();
    showHudFeedback('Capturado!', 'is-capture', 2.2);
    triggerHudPulse('score', 'pulse-capture', 0.8);
    spawnFloatingText(state.thief.x, state.thief.y - 84, 'CAPTURADO!', '#59F08E', 1.2);

    addScore(bonus, state.cop.x, state.cop.y - 44);

    dom.roundTag.textContent = `${state.captures}ª Captura`;
    dom.roundTag.className = 'round-tag tag-success';
    dom.titleRound.textContent = 'Ladrão Capturado!';
    dom.roundDetail.textContent = `Perseguição concluída na rodada ${state.round}. Preparando o próximo chamado...`;
    dom.roundBonusBox.hidden = false;
    dom.roundBonusFormula.textContent = `Bônus de tempo: ${secondsLeft} s × ${multiplier}`;
    dom.roundBonusTotal.textContent = `+${formatNumberPtBr(bonus)} pontos`;

    setActiveOverlay('screen-round');
    updateHud();
  }

  function triggerAttemptFailure(reasonText, isPlaneHit = false) {
    if (state.mode !== 'playing' || state.roundResolved) return;
    state.roundResolved = true;
    clearAllInputs();
    sfx.attemptFail(isPlaneHit);

    if (state.reserves > 0) {
      state.reserves -= 1;
      state.mode = 'round_end';
      state.roundOutcome = 'retry';
      state.roundTransitionTimer = 2.25;

      showHudFeedback('Policial atingido!', 'is-penalty', 2.0);
      triggerHudPulse('reserves', 'pulse-penalty', 0.75);

      const reserveMsg = state.reserves === 0
        ? 'Último policial entrará em campo (0 reservas restantes).'
        : `Um policial reserva assumirá a rodada (${state.reserves} ${state.reserves === 1 ? 'reserva restante' : 'reservas restantes'}).`;

      dom.roundTag.textContent = 'Tentativa Perdida';
      dom.roundTag.className = 'round-tag tag-danger';
      dom.titleRound.textContent = 'O Ladrão Levou a Melhor!';
      dom.roundDetail.textContent = `${reasonText} ${reserveMsg}`;
      dom.roundBonusBox.hidden = true;

      setActiveOverlay('screen-round');
      updateHud();
    } else {
      state.mode = 'gameover';
      dom.gameoverReason.textContent = `${reasonText} Não há mais policiais na reserva.`;
      dom.finalScore.textContent = formatNumberPtBr(state.score);
      dom.finalCaptures.textContent = String(state.captures);
      dom.finalRound.textContent = String(state.round);
      setActiveOverlay('screen-gameover');
      updateHud();
    }
  }

  function completeRoundTransition() {
    if (state.mode !== 'round_end') return;
    if (state.roundOutcome === 'capture') {
      state.round += 1;
    }
    resetRoundPositionsAndEntities();
    state.mode = 'playing';
    setActiveOverlay(null);
    updateHud();
  }

  /* ==========================================================================
     LEITURA DE COMANDOS (TECLADO + TOQUE MULTITOQUE DE RESPOSTA IMEDIATA)
     ========================================================================== */
  function triggerControlPress(control) {
    if (!control) return;
    inputLatches[control] = true;

    if (control === 'jump') {
      inputBuffers.jump = INPUT_BUFFER_SECONDS;
    } else if (control === 'up') {
      inputBuffers.up = INPUT_BUFFER_SECONDS;
    } else if (control === 'down') {
      inputBuffers.down = INPUT_BUFFER_SECONDS;
    }

    // Resposta instantânea (0ms) no próprio evento de hardware quando a ação já é válida!
    if (state.mode !== 'playing') return;
    const cop = state.cop;

    if (control === 'jump' && cop.mode === 'normal' && !cop.isJumping) {
      cop.isJumping = true;
      cop.isCrouching = false;
      cop.landingSquash = 0;
      cop.vy = JUMP_VELOCITY;
      inputBuffers.jump = 0;
      inputLatches.jump = false;
      prevControlState.jump = true;
      sfx.jump();
    } else if (
      control === 'up' &&
      cop.mode === 'normal' &&
      !cop.isJumping &&
      cop.elevatorCooldown <= 0 &&
      cop.floor < 3 &&
      Math.abs(cop.x - ELEVATOR_X) <= ELEVATOR_ENTRY_HALF_ZONE &&
      isElevatorOpenAtFloor(cop.floor)
    ) {
      cop.mode = 'elevator';
      cop.x = ELEVATOR_X;
      cop.y = FLOOR_Y[cop.floor];
      cop.vx = 0;
      cop.vy = 0;
      cop.isCrouching = false;
      cop.elevatorCooldown = 0.24;
      cop.activeObstacleContacts.clear();
      inputBuffers.up = 0;
      inputLatches.up = false;
      sfx.elevator();
    } else if (
      control === 'down' &&
      cop.mode === 'elevator' &&
      cop.elevatorCooldown <= 0 &&
      isElevatorOpenAtFloor(state.elevator.currentFloor)
    ) {
      const exitFloor = state.elevator.currentFloor;
      cop.mode = 'normal';
      cop.floor = exitFloor;
      cop.x = ELEVATOR_X;
      cop.y = FLOOR_Y[exitFloor];
      cop.elevatorCooldown = 0.24;
      cop.isCrouching = false;
      inputBuffers.down = 0;
      inputLatches.down = false;
      sfx.elevator();
    } else if (control === 'down' && cop.mode === 'normal' && !cop.isJumping) {
      cop.isCrouching = true;
    } else if (control === 'left' && cop.mode === 'normal') {
      cop.facing = -1;
    } else if (control === 'right' && cop.mode === 'normal') {
      cop.facing = 1;
    }
  }

  function syncInputSnapshot() {
    let left = keysHeld.has('ArrowLeft') || keysHeld.has('KeyA') || inputLatches.left;
    let right = keysHeld.has('ArrowRight') || keysHeld.has('KeyD') || inputLatches.right;
    let up = keysHeld.has('ArrowUp') || keysHeld.has('KeyW') || inputLatches.up;
    let down = keysHeld.has('ArrowDown') || keysHeld.has('KeyS') || inputLatches.down;
    let jump = keysHeld.has('Space') || inputLatches.jump;

    for (const entry of activeTouches.values()) {
      if (entry.control === 'left') left = true;
      else if (entry.control === 'right') right = true;
      else if (entry.control === 'up') up = true;
      else if (entry.control === 'down') down = true;
      else if (entry.control === 'jump') jump = true;
    }

    for (const entry of activePointers.values()) {
      if (entry.control === 'left') left = true;
      else if (entry.control === 'right') right = true;
      else if (entry.control === 'up') up = true;
      else if (entry.control === 'down') down = true;
      else if (entry.control === 'jump') jump = true;
    }

    // Consome os latches de sub-frame após garantir ao menos 1 passo físico completo
    inputLatches.left = false;
    inputLatches.right = false;
    inputLatches.up = false;
    inputLatches.down = false;
    inputLatches.jump = false;

    input.left = left;
    input.right = right;
    input.up = up;
    input.down = down;
    input.jump = jump;

    input.upJustPressed = up && !prevControlState.up;
    input.downJustPressed = down && !prevControlState.down;
    input.jumpJustPressed = jump && !prevControlState.jump;

    prevControlState.up = up;
    prevControlState.down = down;
    prevControlState.jump = jump;
  }

  /* ==========================================================================
     SIMULAÇÃO FÍSICA E REGRAS DE JOGO (EM COORDENADAS DE MUNDO)
     ========================================================================== */
  function stepVisualTimers(dt) {
    if (state.hudFeedbackTimer > 0) {
      state.hudFeedbackTimer -= dt;
      if (state.hudFeedbackTimer <= 0) {
        dom.hudFeedback.hidden = true;
      }
    }

    for (const key of ['score', 'time', 'reserves']) {
      if (state.pulseTimers[key] > 0) {
        state.pulseTimers[key] -= dt;
        if (state.pulseTimers[key] <= 0) {
          const el = key === 'score' ? dom.hudScore : key === 'time' ? dom.hudTime : dom.hudReserves;
          el.classList.remove('pulse-loot', 'pulse-penalty', 'pulse-capture', 'pulse-extra');
        }
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      }
    }
  }

  function stepSimulation(dt) {
    if (state.mode !== 'playing') return;

    state.worldClock += dt;
    state.escalatorStepPhase = (state.escalatorStepPhase + dt * 2.4) % 1;

    // 1. Relógio da tentativa (50 segundos) e ponteiro do cronômetro
    const prevDisp = getDisplayedSeconds();
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (getDisplayedSeconds() !== prevDisp) {
      updateHud();
    } else if (dom.stopwatchHand) {
      const ratio = Math.max(0, Math.min(1, state.timeRemaining / ROUND_TIME_SECONDS));
      const angle = -Math.PI * 0.5 + (1 - ratio) * Math.PI * 2;
      dom.stopwatchHand.setAttribute('x2', (28 + Math.cos(angle) * 13.5).toFixed(2));
      dom.stopwatchHand.setAttribute('y2', (36 + Math.sin(angle) * 13.5).toFixed(2));
    }

    if (state.timeRemaining <= 0) {
      triggerAttemptFailure('O tempo esgotou!');
      return;
    }

    // 2. Elevador central
    updateElevator(dt);

    // 3. Policial
    updateCop(dt);
    if (state.mode !== 'playing') return;

    // 4. Ladrão
    updateThief(dt);
    if (state.mode !== 'playing') return;

    // 5. Obstáculos e Coletáveis
    updateObstacles(dt);
    checkCollectibles();
    checkObstacleCollisions();
    if (state.mode !== 'playing') return;

    // 6. Captura por contato físico no mesmo piso
    checkThiefCapture();

    // 7. Câmera horizontal
    updateCamera(false);
  }

  function isElevatorOpenAtFloor(floor) {
    const elev = state.elevator;
    return (
      floor < 3 &&
      elev.currentFloor === floor &&
      Math.abs(elev.floorPos - floor) < 0.03 &&
      elev.phase === 'open' &&
      elev.doorOpenRatio >= 0.85
    );
  }

  function updateElevator(dt) {
    const elev = state.elevator;
    const TRAVEL_SPEED = 0.68;
    const DOOR_SPEED = 3.6;
    const OPEN_WAIT = 1.55;

    if (elev.phase === 'moving') {
      const dir = Math.sign(elev.targetFloor - elev.floorPos);
      elev.floorPos += dir * TRAVEL_SPEED * dt;

      if ((dir > 0 && elev.floorPos >= elev.targetFloor) || (dir < 0 && elev.floorPos <= elev.targetFloor)) {
        elev.floorPos = elev.targetFloor;
        elev.currentFloor = elev.targetFloor;
        elev.phase = 'opening';
        elev.doorOpenRatio = 0;
      }
    } else if (elev.phase === 'opening') {
      elev.doorOpenRatio = Math.min(1, elev.doorOpenRatio + DOOR_SPEED * dt);
      if (elev.doorOpenRatio >= 1) {
        elev.phase = 'open';
        elev.timer = OPEN_WAIT;
      }
    } else if (elev.phase === 'open') {
      elev.timer -= dt;
      if (elev.timer <= 0) {
        elev.phase = 'closing';
      }
    } else if (elev.phase === 'closing') {
      elev.doorOpenRatio = Math.max(0, elev.doorOpenRatio - DOOR_SPEED * dt);
      if (elev.doorOpenRatio <= 0) {
        if (elev.currentFloor >= 2) elev.direction = -1;
        else if (elev.currentFloor <= 0) elev.direction = 1;
        elev.targetFloor = elev.currentFloor + elev.direction;
        elev.phase = 'moving';
      }
    }

    if (state.cop.mode === 'elevator') {
      state.cop.x = ELEVATOR_X;
      state.cop.y = getWorldYForContinuousFloor(elev.floorPos);
      state.cop.floor = Math.round(elev.floorPos);
    }
  }

  function getWorldYForContinuousFloor(floorPos) {
    const low = Math.max(0, Math.min(2, Math.floor(floorPos)));
    const high = Math.max(0, Math.min(2, Math.ceil(floorPos)));
    const frac = floorPos - low;
    return FLOOR_Y[low] + (FLOOR_Y[high] - FLOOR_Y[low]) * frac;
  }

  function updateCop(dt) {
    const cop = state.cop;

    if (cop.escalatorCooldown > 0) cop.escalatorCooldown = Math.max(0, cop.escalatorCooldown - dt);
    if (cop.elevatorCooldown > 0) cop.elevatorCooldown = Math.max(0, cop.elevatorCooldown - dt);
    if (cop.penaltyGraceTimer > 0) cop.penaltyGraceTimer = Math.max(0, cop.penaltyGraceTimer - dt);
    if (cop.landingSquash > 0) cop.landingSquash = Math.max(0, cop.landingSquash - dt);
    if (inputBuffers.jump > 0) inputBuffers.jump = Math.max(0, inputBuffers.jump - dt);
    if (inputBuffers.up > 0) inputBuffers.up = Math.max(0, inputBuffers.up - dt);
    if (inputBuffers.down > 0) inputBuffers.down = Math.max(0, inputBuffers.down - dt);

    // MODO 1: Dentro do elevador
    if (cop.mode === 'elevator') {
      cop.vx = 0;
      cop.vy = 0;
      cop.isJumping = false;
      cop.isCrouching = false;

      const exitFloor = state.elevator.currentFloor;
      if (cop.elevatorCooldown <= 0 && isElevatorOpenAtFloor(exitFloor) && (input.downJustPressed || input.down || inputBuffers.down > 0)) {
        cop.mode = 'normal';
        cop.floor = exitFloor;
        cop.x = ELEVATOR_X;
        cop.y = FLOOR_Y[exitFloor];
        cop.elevatorCooldown = 0.24;
        cop.isCrouching = false;
        inputBuffers.down = 0;
        sfx.elevator();
      }
      return;
    }

    // MODO 2: Subindo escada rolante
    if (cop.mode === 'escalator') {
      const esc = ESCALATORS[cop.escalatorId];
      cop.escalatorProgress += dt / esc.duration;
      cop.facing = esc.endX >= esc.startX ? 1 : -1;
      cop.walkPhase += dt * 5.2;
      cop.isJumping = false;
      cop.isCrouching = false;

      if (cop.escalatorProgress >= 1) {
        cop.mode = 'normal';
        cop.floor = esc.toFloor;
        cop.x = esc.endX;
        cop.y = FLOOR_Y[esc.toFloor];
        cop.vx = 0;
        cop.vy = 0;
        cop.facing = esc.toFloor % 2 === 1 ? -1 : 1;
        cop.escalatorId = -1;
        cop.escalatorProgress = 0;
        cop.escalatorCooldown = 0.25;
      } else {
        const t = cop.escalatorProgress;
        cop.x = esc.startX + (esc.endX - esc.startX) * t;
        cop.y = FLOOR_Y[esc.fromFloor] + (FLOOR_Y[esc.toFloor] - FLOOR_Y[esc.fromFloor]) * t;
      }
      return;
    }

    // MODO 3: Movimento livre no corredor
    if (
      !cop.isJumping &&
      cop.elevatorCooldown <= 0 &&
      cop.floor < 3 &&
      Math.abs(cop.x - ELEVATOR_X) <= ELEVATOR_ENTRY_HALF_ZONE &&
      isElevatorOpenAtFloor(cop.floor) &&
      (input.upJustPressed || input.up || inputBuffers.up > 0)
    ) {
      cop.mode = 'elevator';
      cop.x = ELEVATOR_X;
      cop.y = FLOOR_Y[cop.floor];
      cop.vx = 0;
      cop.vy = 0;
      cop.isCrouching = false;
      cop.elevatorCooldown = 0.24;
      cop.activeObstacleContacts.clear();
      inputBuffers.up = 0;
      sfx.elevator();
      return;
    }

    cop.isCrouching = !cop.isJumping && input.down;

    if (!cop.isJumping && (input.jumpJustPressed || inputBuffers.jump > 0)) {
      cop.isJumping = true;
      cop.isCrouching = false;
      cop.landingSquash = 0;
      cop.vy = JUMP_VELOCITY;
      inputBuffers.jump = 0;
      sfx.jump();
    }

    let moveDir = 0;
    if (input.left && !input.right) moveDir = -1;
    else if (input.right && !input.left) moveDir = 1;

    const currentMaxSpeed = cop.isCrouching ? COP_CROUCH_SPEED : COP_SPEED;
    cop.vx = moveDir * currentMaxSpeed;
    if (moveDir !== 0) {
      cop.facing = moveDir;
      cop.walkPhase += dt * (cop.isCrouching ? 9.5 : 13.5);

      // Dispara som de passo sincronizado com cada passada no piso
      if (!cop.isJumping) {
        const stepIdx = Math.floor(cop.walkPhase / Math.PI);
        if (stepIdx > cop.lastStepIndex) {
          cop.lastStepIndex = stepIdx;
          sfx.step(stepIdx % 2, cop.isCrouching);
        }
      }
    }

    cop.x += cop.vx * dt;
    cop.x = Math.max(CORRIDOR_MIN_X, Math.min(CORRIDOR_MAX_X, cop.x));

    const groundY = FLOOR_Y[cop.floor];
    if (cop.isJumping) {
      cop.vy += GRAVITY * dt;
      cop.y += cop.vy * dt;
      if (cop.y >= groundY) {
        cop.y = groundY;
        cop.vy = 0;
        cop.isJumping = false;
        cop.lastStepIndex = Math.floor(cop.walkPhase / Math.PI);

        // Se o jogador apertou Saltar instantes antes de tocar o chão (jump buffer), salta no mesmo frame!
        if (inputBuffers.jump > 0) {
          cop.isJumping = true;
          cop.isCrouching = false;
          cop.landingSquash = 0;
          cop.vy = JUMP_VELOCITY;
          inputBuffers.jump = 0;
          sfx.jump();
        } else {
          cop.landingSquash = 0.17;
          sfx.land();
        }
      }
    } else {
      cop.y = groundY;
    }

    // Embarque automático na entrada inferior da escada rolante (inclusive durante um salto)
    if (cop.escalatorCooldown <= 0) {
      for (const esc of ESCALATORS) {
        if (esc.fromFloor !== cop.floor) continue;
        const dx = Math.abs(cop.x - esc.startX);
        const heightAboveFloor = groundY - cop.y;
        if (dx <= 22 && heightAboveFloor >= -2 && heightAboveFloor <= 62) {
          cop.mode = 'escalator';
          cop.escalatorId = esc.id;
          cop.escalatorProgress = 0;
          cop.x = esc.startX;
          cop.y = FLOOR_Y[esc.fromFloor];
          cop.vx = 0;
          cop.vy = 0;
          cop.isJumping = false;
          cop.isCrouching = false;
          cop.activeObstacleContacts.clear();
          break;
        }
      }
    }
  }

  function updateThief(dt) {
    const thief = state.thief;

    if (thief.mode === 'escalator') {
      const esc = ESCALATORS[thief.escalatorId];
      thief.escalatorProgress += dt / esc.duration;
      thief.facing = esc.endX >= esc.startX ? 1 : -1;
      thief.walkPhase += dt * 7.5;

      if (thief.escalatorProgress >= 1) {
        thief.mode = 'run';
        thief.floor = esc.toFloor;
        thief.x = esc.endX;
        thief.y = FLOOR_Y[esc.toFloor];
        thief.escalatorId = -1;
        thief.escalatorProgress = 0;
        thief.facing = esc.toFloor % 2 === 1 ? -1 : 1;
      } else {
        const t = thief.escalatorProgress;
        thief.x = esc.startX + (esc.endX - esc.startX) * t;
        thief.y = FLOOR_Y[esc.fromFloor] + (FLOOR_Y[esc.toFloor] - FLOOR_Y[esc.fromFloor]) * t;
      }
      return;
    }

    if (thief.mode !== 'run') return;

    if (thief.floor < 3) {
      const esc = ESCALATORS[thief.floor];
      const dir = Math.sign(esc.startX - thief.x);
      thief.facing = dir !== 0 ? dir : 1;
      thief.x += thief.facing * thief.speed * dt;
      thief.y = FLOOR_Y[thief.floor];
      thief.walkPhase += dt * 11.8;

      if ((dir > 0 && thief.x >= esc.startX) || (dir < 0 && thief.x <= esc.startX) || Math.abs(thief.x - esc.startX) <= 6) {
        thief.mode = 'escalator';
        thief.escalatorId = esc.id;
        thief.escalatorProgress = 0;
        thief.x = esc.startX;
      }
    } else {
      thief.facing = -1;
      thief.x -= thief.speed * dt;
      thief.y = FLOOR_Y[3];
      thief.walkPhase += dt * 12.2;

      if (thief.x <= TERRACE_EXIT_X) {
        thief.x = TERRACE_EXIT_X;
        thief.mode = 'escaped';
        triggerAttemptFailure('O ladrão escapou pela saída do terraço!');
      }
    }
  }

  function updateObstacles(dt) {
    for (const obs of state.obstacles) {
      if (obs.vx !== 0) {
        obs.x += obs.vx * dt;
        if (obs.vx > 0 && obs.x > PATROL_MAX_X) {
          obs.x = PATROL_MIN_X;
          state.cop.activeObstacleContacts.delete(obs.id);
        } else if (obs.vx < 0 && obs.x < PATROL_MIN_X) {
          obs.x = PATROL_MAX_X;
          state.cop.activeObstacleContacts.delete(obs.id);
        }
      }

      if (obs.type === 'cart') {
        obs.wheelAngle += (obs.vx * dt) / 5.5;
      } else if (obs.type === 'ball') {
        obs.phase += obs.bounceFreq * dt;
        obs.wheelAngle += (obs.vx * dt) / 11;
      } else if (obs.type === 'plane') {
        obs.propAngle += dt * 42;
        obs.phase += dt * 4.5;
      } else if (obs.type === 'radio') {
        obs.phase += dt * 7;
      }
    }

    for (const item of state.collectibles) {
      if (!item.collected) {
        item.bobPhase += dt * 3.4;
      }
    }
  }

  function getCopHitbox() {
    const cop = state.cop;
    const width = cop.isCrouching ? COP_CROUCH_WIDTH : COP_STAND_WIDTH;
    const height = cop.isCrouching ? COP_CROUCH_HEIGHT : COP_STAND_HEIGHT;
    return {
      left: cop.x - width * 0.5,
      right: cop.x + width * 0.5,
      top: cop.y - height,
      bottom: cop.y
    };
  }

  function getObstacleHitbox(obs) {
    const baseFloorY = FLOOR_Y[obs.floor];
    if (obs.type === 'cart') {
      return {
        left: obs.x - 19,
        right: obs.x + 19,
        top: baseFloorY - 31,
        bottom: baseFloorY
      };
    }
    if (obs.type === 'radio') {
      return {
        left: obs.x - 16,
        right: obs.x + 16,
        top: baseFloorY - 25,
        bottom: baseFloorY
      };
    }
    if (obs.type === 'ball') {
      const bounceOffset = Math.abs(Math.sin(obs.phase)) * obs.bounceHeight;
      const centerY = baseFloorY - 14 - bounceOffset;
      return {
        left: obs.x - 12.5,
        right: obs.x + 12.5,
        top: centerY - 12.5,
        bottom: centerY + 12.5
      };
    }
    // Biplano ampliado: voa entre 54 e 74 unidades acima do piso.
    // Policial em pé (71) é atingido em cheio; agachado (42) passa por baixo com 12 unidades de folga!
    const bob = Math.sin(obs.phase) * 1.4;
    return {
      left: obs.x - 22,
      right: obs.x + 22,
      top: baseFloorY - 74 + bob,
      bottom: baseFloorY - 54 + bob
    };
  }

  function boxesOverlap(a, b, pad = 0) {
    return (
      a.left < b.right + pad &&
      a.right > b.left - pad &&
      a.top < b.bottom + pad &&
      a.bottom > b.top - pad
    );
  }

  function checkCollectibles() {
    const cop = state.cop;
    if (cop.mode !== 'normal') return;
    const copBox = getCopHitbox();

    for (const item of state.collectibles) {
      if (item.collected || item.floor !== cop.floor) continue;
      const fy = FLOOR_Y[item.floor];
      const itemBox = {
        left: item.x - 17,
        right: item.x + 17,
        top: fy - 30,
        bottom: fy
      };

      if (boxesOverlap(copBox, itemBox)) {
        item.collected = true;
        sfx.loot();
        showHudFeedback(`+${LOOT_POINTS} pts`, 'is-loot', 1.15);
        triggerHudPulse('score', 'pulse-loot', 0.45);
        spawnFloatingText(item.x, fy - 38, `+${LOOT_POINTS}`, '#FFE159', 1.08);
        addScore(LOOT_POINTS, item.x, fy - 40);
      }
    }
  }

  function checkObstacleCollisions() {
    const cop = state.cop;
    if (cop.mode !== 'normal') return;

    const copBox = getCopHitbox();

    for (const obs of state.obstacles) {
      if (obs.floor !== cop.floor) {
        cop.activeObstacleContacts.delete(obs.id);
        continue;
      }

      const obsBox = getObstacleHitbox(obs);
      const touching = boxesOverlap(copBox, obsBox);

      if (!touching) {
        if (cop.activeObstacleContacts.has(obs.id) && !boxesOverlap(copBox, obsBox, 8)) {
          cop.activeObstacleContacts.delete(obs.id);
        }
        continue;
      }

      if (obs.type === 'plane') {
        triggerAttemptFailure('Colisão com um avião de brinquedo!', true);
        return;
      }

      if (cop.activeObstacleContacts.has(obs.id) || cop.penaltyGraceTimer > 0) {
        cop.activeObstacleContacts.add(obs.id);
        continue;
      }

      cop.activeObstacleContacts.add(obs.id);
      cop.penaltyGraceTimer = 0.55;
      state.timeRemaining = Math.max(0, state.timeRemaining - PENALTY_SECONDS);

      spawnFloatingText(cop.x, cop.y - 78, '−9 s', '#FF6B6B', 1.22);
      showHudFeedback('−9 s', 'is-penalty', 1.25);
      triggerHudPulse('time', 'pulse-penalty', 0.55);
      updateHud();

      if (state.timeRemaining <= 0) {
        triggerAttemptFailure('O relógio zerou com a penalidade!', false);
        return;
      }

      sfx.obstacleHit();
    }
  }

  function checkThiefCapture() {
    const cop = state.cop;
    const thief = state.thief;

    if (cop.mode === 'elevator') return;

    const sameCorridorFloor =
      cop.mode === 'normal' &&
      thief.mode === 'run' &&
      cop.floor === thief.floor;

    const sameEscalator =
      cop.mode === 'escalator' &&
      thief.mode === 'escalator' &&
      cop.escalatorId === thief.escalatorId;

    if (!sameCorridorFloor && !sameEscalator) return;

    const copBox = getCopHitbox();
    const thiefBox = {
      left: thief.x - 14,
      right: thief.x + 14,
      top: thief.y - 68,
      bottom: thief.y
    };

    if (boxesOverlap(copBox, thiefBox)) {
      triggerCapture();
    }
  }

  function updateCamera(snap) {
    const maxCamX = Math.max(0, WORLD_WIDTH - viewport.viewWorldWidth);
    const lookAhead = state.cop.facing * 42;
    const targetX = Math.max(0, Math.min(maxCamX, state.cop.x + lookAhead - viewport.viewWorldWidth * 0.5));

    // Acompanhamento vertical suave quando em zoom de modo paisagem mobile
    const maxCamY = Math.max(0, WORLD_HEIGHT - viewport.viewWorldHeight);
    const copFocusY = state.cop.y - 52;
    const targetY = viewport.isVerticalZoomed
      ? Math.max(0, Math.min(maxCamY, copFocusY - viewport.viewWorldHeight * 0.52))
      : 0;

    if (snap) {
      state.cameraX = targetX;
      state.cameraY = targetY;
    } else {
      state.cameraX += (targetX - state.cameraX) * 0.16;
      state.cameraX = Math.max(0, Math.min(maxCamX, state.cameraX));
      state.cameraY += (targetY - state.cameraY) * 0.14;
      state.cameraY = Math.max(0, Math.min(maxCamY, state.cameraY));
    }
  }

  /* ==========================================================================
     REDIMENSIONAMENTO E NITIDEZ DO CANVAS (DPR + ZOOM INTELIGENTE MOBILE)
     ========================================================================== */
  function resizeCanvases() {
    const rect = dom.stageArea.getBoundingClientRect();
    const cssW = Math.max(240, Math.floor(rect.width));
    const cssH = Math.max(160, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    viewport.cssWidth = cssW;
    viewport.cssHeight = cssH;
    viewport.dpr = dpr;

    dom.gameCanvas.width = Math.round(cssW * dpr);
    dom.gameCanvas.height = Math.round(cssH * dpr);

    const scaleFullBuilding = Math.min(cssH / WORLD_HEIGHT, cssW / MIN_VIEW_WORLD_WIDTH);

    // Em telas horizontais baixas (modo paisagem mobile), aplica zoom inteligente
    // para que personagens e obstáculos fiquem grandes e nítidos, acompanhando verticalmente
    const isShortLandscape = cssW > cssH && cssH < 430;
    if (isShortLandscape) {
      const targetLandscapeScale = Math.min(cssW / 920, cssH / 310);
      viewport.scale = Math.max(scaleFullBuilding, targetLandscapeScale);
    } else {
      viewport.scale = scaleFullBuilding;
    }

    viewport.viewWorldWidth = cssW / viewport.scale;
    viewport.viewWorldHeight = Math.min(WORLD_HEIGHT, cssH / viewport.scale);
    viewport.isVerticalZoomed = WORLD_HEIGHT * viewport.scale > cssH + 2;
    viewport.offsetY = viewport.isVerticalZoomed ? 0 : (cssH - WORLD_HEIGHT * viewport.scale) * 0.5;

    const miniRect = dom.minimapCanvas.getBoundingClientRect();
    const mW = Math.max(160, Math.round(miniRect.width || 460));
    const mH = Math.max(28, Math.round(miniRect.height || 68));
    viewport.miniWidth = mW;
    viewport.miniHeight = mH;
    viewport.miniDpr = dpr;
    dom.minimapCanvas.width = Math.round(mW * dpr);
    dom.minimapCanvas.height = Math.round(mH * dpr);

    updateCamera(true);
  }

  /* ==========================================================================
     RENDERIZAÇÃO ILUSTRADA VETORIAL 2D (ESTÉTICA NOVA GALERIA)
     ========================================================================== */
  function drawRoundedRect(context, x, y, w, h, r) {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function renderWorld() {
    const { cssWidth, cssHeight, dpr, scale, offsetY } = viewport;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Extensões superior (céu crepuscular estrelado) e inferior (embasamento arquitetônico) no modo retrato
    if (offsetY > 0) {
      const topH = offsetY + 2;
      const topSky = ctx.createLinearGradient(0, 0, 0, topH);
      topSky.addColorStop(0, '#2F326E');
      topSky.addColorStop(1, '#4B4E9E');
      ctx.fillStyle = topSky;
      ctx.fillRect(0, 0, cssWidth, topH);

      ctx.fillStyle = 'rgba(255, 244, 196, 0.55)';
      for (let sx = 24; sx < cssWidth; sx += 58) {
        const sy = 10 + ((sx * 17) % Math.max(12, Math.floor(offsetY - 12)));
        ctx.beginPath();
        ctx.arc(sx, sy, (sx % 3 === 0) ? 1.3 : 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const bottomStart = offsetY + WORLD_HEIGHT * scale - 1;
    const bottomH = cssHeight - bottomStart + 2;
    if (bottomH > 0) {
      const baseGrad = ctx.createLinearGradient(0, bottomStart, 0, cssHeight);
      baseGrad.addColorStop(0, '#363E4D');
      baseGrad.addColorStop(0.22, '#282F3B');
      baseGrad.addColorStop(1, '#1B2029');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, bottomStart, cssWidth, bottomH);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, bottomStart + 6);
      ctx.lineTo(cssWidth, bottomStart + 6);
      for (let bx = 32; bx < cssWidth; bx += 64) {
        ctx.moveTo(bx, bottomStart + 6);
        ctx.lineTo(bx, cssHeight);
      }
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(-state.cameraX * scale, offsetY - state.cameraY * scale);
    ctx.scale(scale, scale);

    const viewLeft = state.cameraX - 100;
    const viewRight = state.cameraX + viewport.viewWorldWidth + 100;

    drawTerraceAtrium(viewLeft, viewRight);
    drawInteriorFloors(viewLeft, viewRight);
    drawElevatorShaftAndBack();
    drawEscalators(viewLeft, viewRight);
    drawFloorSlabs(viewLeft, viewRight);
    drawElevatorCabinAndDoors();
    drawCollectibles(viewLeft, viewRight);
    drawObstacles(viewLeft, viewRight);
    drawThief();
    drawCop();
    drawFloatingTexts();

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
     1. TERRAÇO E CÚPULA PANORÂMICA DE VIDRO AO PÔR DO SOL
     -------------------------------------------------------------------------- */
  function drawTerraceAtrium(viewLeft, viewRight) {
    const domeBottomY = 104;
    const floorY3 = FLOOR_Y[3];

    // Céu crepuscular através da claraboia
    const skyGrad = ctx.createLinearGradient(0, 0, 0, domeBottomY);
    skyGrad.addColorStop(0, '#4B4E9E');
    skyGrad.addColorStop(0.36, '#8D5893');
    skyGrad.addColorStop(0.72, '#E47B6A');
    skyGrad.addColorStop(1, '#F9C16A');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(viewLeft, 0, viewRight - viewLeft, domeBottomY);

    // Nuvens suaves ao entardecer
    ctx.fillStyle = 'rgba(182, 92, 128, 0.34)';
    for (let cx = Math.floor(viewLeft / 320) * 320; cx < viewRight + 320; cx += 320) {
      ctx.beginPath();
      ctx.ellipse(cx + 80, 42, 65, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 125, 38, 45, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 240, 62, 55, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Silhueta dos edifícios da cidade com janelas acesas e leve paralaxe
    const parallaxOffset = state.cameraX * 0.25;
    for (const b of storeDecor.skyline) {
      const bx = b.x + parallaxOffset;
      if (bx + b.w < viewLeft || bx > viewRight) continue;
      const by = domeBottomY - b.h;

      ctx.fillStyle = b.litSeed % 2 === 0 ? '#68598A' : '#574A7A';
      ctx.fillRect(bx, by, b.w, b.h);

      // Pequenas janelas iluminadas
      ctx.fillStyle = 'rgba(255, 214, 130, 0.65)';
      for (let wy = by + 7; wy < domeBottomY - 8; wy += 9) {
        for (let wx = bx + 7; wx < bx + b.w - 9; wx += 10) {
          if ((wx + wy + b.litSeed) % 3 !== 0) {
            ctx.fillRect(wx, wy, 4, 4);
          }
        }
      }
    }

    // Travessas horizontais da estrutura metálica da cúpula
    for (const ty of [22, 62]) {
      ctx.fillStyle = '#556073';
      ctx.fillRect(viewLeft, ty, viewRight - viewLeft, 4.5);
      ctx.fillStyle = '#8996AC';
      ctx.fillRect(viewLeft, ty, viewRight - viewLeft, 1.5);
      ctx.strokeStyle = '#1C222E';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(viewLeft, ty);
      ctx.lineTo(viewRight, ty);
      ctx.moveTo(viewLeft, ty + 4.5);
      ctx.lineTo(viewRight, ty + 4.5);
      ctx.stroke();
    }

    // Reflexos diagonais sutis nos painéis de vidro
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let gx = Math.floor(viewLeft / 220) * 220; gx < viewRight + 220; gx += 220) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + 44, 0);
      ctx.lineTo(gx - 18, domeBottomY);
      ctx.lineTo(gx - 62, domeBottomY);
      ctx.closePath();
      ctx.fill();
    }

    // Arcos metálicos curvos da claraboia
    const ribSpacing = 175;
    for (let rx = Math.floor(viewLeft / ribSpacing) * ribSpacing; rx <= viewRight + ribSpacing; rx += ribSpacing) {
      const distFromCenter = (rx - (state.cameraX + viewport.viewWorldWidth * 0.5)) / 700;
      const topShift = distFromCenter * 42;

      ctx.strokeStyle = '#1B212D';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(rx, domeBottomY + 2);
      ctx.quadraticCurveTo(rx + topShift * 0.45, 44, rx + topShift, -2);
      ctx.stroke();

      ctx.strokeStyle = '#6A768C';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(rx, domeBottomY + 2);
      ctx.quadraticCurveTo(rx + topShift * 0.45, 44, rx + topShift, -2);
      ctx.stroke();

      ctx.strokeStyle = '#9BA8BF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx - 1.2, domeBottomY + 2);
      ctx.quadraticCurveTo(rx + topShift * 0.45 - 1.2, 44, rx + topShift - 1.2, -2);
      ctx.stroke();
    }

    // Viga de base da claraboia e parede cinza arquitetônica do terraço (#707070)
    const wallGrad = ctx.createLinearGradient(0, domeBottomY, 0, floorY3);
    wallGrad.addColorStop(0, '#5E6470');
    wallGrad.addColorStop(0.2, '#757B86');
    wallGrad.addColorStop(1, '#666B75');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(viewLeft, domeBottomY, viewRight - viewLeft, floorY3 - domeBottomY);

    ctx.fillStyle = '#4B5260';
    ctx.fillRect(viewLeft, domeBottomY - 3, viewRight - viewLeft, 7);
    ctx.strokeStyle = '#1C222E';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(viewLeft, domeBottomY - 3, viewRight - viewLeft, 7);

    // Divisórias arquitetônicas discretas na mureta do terraço
    ctx.strokeStyle = 'rgba(28, 34, 46, 0.35)';
    ctx.lineWidth = 1.5;
    for (let px = Math.floor(viewLeft / 175) * 175; px < viewRight; px += 175) {
      ctx.beginPath();
      ctx.moveTo(px, domeBottomY + 4);
      ctx.lineTo(px, floorY3 - 10);
      ctx.stroke();
    }

    // Tapete/passarela verde-claro ao longo do piso do terraço
    ctx.fillStyle = '#73AF59';
    ctx.fillRect(viewLeft, floorY3 - 10, viewRight - viewLeft, 10);
    ctx.fillStyle = '#8CC870';
    ctx.fillRect(viewLeft, floorY3 - 10, viewRight - viewLeft, 2);

    // Guarda-corpos dourados no terraço
    for (const rail of storeDecor.terraceRails) {
      if (rail.x + rail.width < viewLeft || rail.x > viewRight) continue;
      drawBrassRailing(rail.x, floorY3 - 10, rail.width, 30);
    }

    // Guarita sinalizada de SAÍDA na extremidade esquerda do terraço
    drawTerraceExit(viewLeft, viewRight);
  }

  function drawBrassRailing(leftX, baseY, width, height) {
    const rightX = leftX + width;
    const topY = baseY - height;

    ctx.save();
    // Balaústres verticais
    for (let bx = leftX + 6; bx <= rightX - 6; bx += 14) {
      ctx.fillStyle = '#C99B2E';
      ctx.fillRect(bx - 1.8, topY + 3, 3.6, height - 3);
      ctx.strokeStyle = '#1D222B';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 1.8, topY + 3, 3.6, height - 3);
    }

    // Corrimão superior curvo em latão polido
    ctx.strokeStyle = '#191E28';
    ctx.lineWidth = 6.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX, baseY);
    ctx.lineTo(leftX, topY + 5);
    ctx.quadraticCurveTo(leftX, topY, leftX + 6, topY);
    ctx.lineTo(rightX - 6, topY);
    ctx.quadraticCurveTo(rightX, topY, rightX, topY + 5);
    ctx.lineTo(rightX, baseY);
    ctx.stroke();

    ctx.strokeStyle = '#ECC454';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(leftX, baseY);
    ctx.lineTo(leftX, topY + 5);
    ctx.quadraticCurveTo(leftX, topY, leftX + 6, topY);
    ctx.lineTo(rightX - 6, topY);
    ctx.quadraticCurveTo(rightX, topY, rightX, topY + 5);
    ctx.lineTo(rightX, baseY);
    ctx.stroke();
    ctx.restore();
  }

  function drawTerraceExit(viewLeft, viewRight) {
    if (TERRACE_EXIT_X + 70 < viewLeft || TERRACE_EXIT_X - 70 > viewRight) return;
    const fy = FLOOR_Y[3];

    ctx.save();
    // Guarita clássica com moldura de latão
    drawRoundedRect(ctx, TERRACE_EXIT_X - 32, fy - 82, 64, 82, 8);
    ctx.fillStyle = '#454C59';
    ctx.fill();
    ctx.strokeStyle = '#151A24';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawRoundedRect(ctx, TERRACE_EXIT_X - 28, fy - 78, 56, 78, 6);
    ctx.strokeStyle = '#E5B842';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vão escuro da escadaria de fuga
    ctx.fillStyle = '#151A26';
    ctx.fillRect(TERRACE_EXIT_X - 18, fy - 56, 36, 56);

    // Letreiro luminoso SAÍDA
    drawRoundedRect(ctx, TERRACE_EXIT_X - 24, fy - 74, 48, 14, 3.5);
    ctx.fillStyle = '#E03E3E';
    ctx.fill();
    ctx.strokeStyle = '#151A24';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAÍDA', TERRACE_EXIT_X, fy - 67);

    // Seta dourada pulsante indicando a rota de fuga
    const pulse = 0.65 + 0.35 * Math.sin(state.worldClock * 6);
    ctx.fillStyle = `rgba(250, 210, 77, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(TERRACE_EXIT_X - 10, fy - 28);
    ctx.lineTo(TERRACE_EXIT_X + 2, fy - 37);
    ctx.lineTo(TERRACE_EXIT_X + 2, fy - 31.5);
    ctx.lineTo(TERRACE_EXIT_X + 11, fy - 31.5);
    ctx.lineTo(TERRACE_EXIT_X + 11, fy - 24.5);
    ctx.lineTo(TERRACE_EXIT_X + 2, fy - 24.5);
    ctx.lineTo(TERRACE_EXIT_X + 2, fy - 19);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
     2. PISOS INTERNOS: PAREDES BOISERIE VERDES, ARANDELAS, PLACAS E VITRINES
     -------------------------------------------------------------------------- */
  function drawInteriorFloors(viewLeft, viewRight) {
    for (let floor = 0; floor < 3; floor++) {
      const topY = CEILING_TOP[floor];
      const botY = FLOOR_Y[floor];

      // Parede verde clássica de loja de departamentos (#378335 enriquecido com profundidade)
      const wallGrad = ctx.createLinearGradient(0, topY, 0, botY - 10);
      wallGrad.addColorStop(0, '#2B7234');
      wallGrad.addColorStop(0.5, '#37863F');
      wallGrad.addColorStop(1, '#2D7635');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(viewLeft, topY, viewRight - viewLeft, botY - topY);

      // Sombra suave abaixo da laje superior
      ctx.fillStyle = 'rgba(12, 34, 15, 0.28)';
      ctx.fillRect(viewLeft, topY, viewRight - viewLeft, 6);

      // Rodapé arquitetônico verde-oliva/dourado e faixa de piso claro onde os personagens correm
      ctx.fillStyle = '#8F8934';
      ctx.fillRect(viewLeft, botY - 16, viewRight - viewLeft, 6);
      ctx.fillStyle = '#73B259';
      ctx.fillRect(viewLeft, botY - 10, viewRight - viewLeft, 10);
      ctx.fillStyle = '#8DC971';
      ctx.fillRect(viewLeft, botY - 10, viewRight - viewLeft, 2);
    }

    // Painéis boiserie com molduras douradas entalhadas e pilastras verticais
    for (const bay of storeDecor.bays) {
      if (bay.x + bay.w + 24 < viewLeft || bay.x - 24 > viewRight) continue;
      const topY = CEILING_TOP[bay.floor];
      const botY = FLOOR_Y[bay.floor];

      // Pilastra esquerda
      drawPilaster(bay.x - 18, topY, botY - 10);

      // Moldura superior principal com cantos recortados clássicos
      drawBoiseriePanel(bay.x + 8, topY + 12, bay.w - 16, 68);

      // Moldura inferior alongada (wainscoting)
      drawRoundedRect(ctx, bay.x + 8, topY + 86, bay.w - 16, 16, 3);
      ctx.strokeStyle = '#9EA444';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Arandelas de parede meia-lua com halo quente
    for (const sc of storeDecor.sconces) {
      if (sc.x + 45 < viewLeft || sc.x - 45 > viewRight) continue;
      const sy = CEILING_TOP[sc.floor] + 40;

      const glow = ctx.createRadialGradient(sc.x, sy, 3, sc.x, sy, 38);
      glow.addColorStop(0, 'rgba(255, 244, 178, 0.34)');
      glow.addColorStop(1, 'rgba(255, 244, 178, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sc.x, sy, 38, 0, Math.PI * 2);
      ctx.fill();

      // Cúpula meia-lua iluminada
      ctx.fillStyle = '#FFF2B2';
      ctx.strokeStyle = '#7A5E18';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sc.x, sy - 2, 9.5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Friso superior de latão da arandela
      ctx.fillStyle = '#D6A83A';
      ctx.fillRect(sc.x - 11, sy - 4, 22, 3);
    }

    // Placas suspensas dos setores
    for (const sg of storeDecor.signs) {
      if (sg.x + 45 < viewLeft || sg.x - 45 > viewRight) continue;
      const topY = CEILING_TOP[sg.floor];

      ctx.strokeStyle = '#1A241C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sg.x - 20, topY);
      ctx.lineTo(sg.x - 20, topY + 10);
      ctx.moveTo(sg.x + 20, topY);
      ctx.lineTo(sg.x + 20, topY + 10);
      ctx.stroke();

      drawRoundedRect(ctx, sg.x - 32, topY + 9, 64, 15, 3);
      ctx.fillStyle = sg.dark ? '#253C63' : '#EFE2BC';
      ctx.fill();
      ctx.strokeStyle = sg.dark ? '#131D30' : '#6E5623';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = sg.dark ? '#DCE8FF' : '#3B2E14';
      ctx.font = '800 7.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sg.label, sg.x, topY + 16.8);
    }

    // Vitrines e ambientação de loja no térreo + barreiras azuis listradas nos pisos superiores
    for (const b of storeDecor.boutiques) {
      if (b.x + b.width < viewLeft || b.x - b.width > viewRight) continue;
      if (b.kind === 'barrier') {
        drawBlueStripedBarrier(b.x, FLOOR_Y[0] - 5, b.width);
      } else if (b.kind === 'showcase_suit') {
        drawGlassShowcase(b.x, FLOOR_Y[0] - 6, b.width, 'suit');
      } else if (b.kind === 'showcase_fashion') {
        drawGlassShowcase(b.x, FLOOR_Y[0] - 6, b.width, 'fashion');
      } else {
        drawBoutiqueArchway(b.x, FLOOR_Y[0] - 10, b.width);
      }
    }

    for (const bar of storeDecor.barriers) {
      if (bar.x + bar.width < viewLeft || bar.x - bar.width > viewRight) continue;
      drawBlueStripedBarrier(bar.x, FLOOR_Y[bar.floor] - 5, bar.width);
    }

    // Colunas externas nas extremidades do edifício
    ctx.fillStyle = '#4B525E';
    ctx.fillRect(0, 0, CORRIDOR_MIN_X - 14, WORLD_HEIGHT);
    ctx.fillRect(CORRIDOR_MAX_X + 14, 0, WORLD_WIDTH - (CORRIDOR_MAX_X + 14), WORLD_HEIGHT);
  }

  function drawPilaster(x, topY, botY) {
    const w = 18;
    const h = botY - topY;
    ctx.fillStyle = '#286B31';
    ctx.fillRect(x, topY, w, h);
    ctx.strokeStyle = '#1B4D22';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, topY, w, h);

    // Frisos internos da pilastra
    ctx.strokeStyle = '#7E943D';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(x + 3.5, topY + 8, w - 7, h - 24);

    // Base da pilastra
    ctx.fillStyle = '#6B7E35';
    ctx.fillRect(x - 2, botY - 12, w + 4, 12);
    ctx.strokeStyle = '#1B4D22';
    ctx.strokeRect(x - 2, botY - 12, w + 4, 12);
  }

  function drawBoiseriePanel(x, y, w, h) {
    const c = 8; // recorte clássico nos cantos
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.arcTo(x + w - c, y + c, x + w, y + c, c);
    ctx.lineTo(x + w, y + h - c);
    ctx.arcTo(x + w - c, y + h - c, x + w - c, y + h, c);
    ctx.lineTo(x + c, y + h);
    ctx.arcTo(x + c, y + h - c, x, y + h - c, c);
    ctx.lineTo(x, y + c);
    ctx.arcTo(x + c, y + c, x + c, y, c);
    ctx.closePath();

    ctx.strokeStyle = '#1E5425';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.strokeStyle = '#B5B04A';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawBlueStripedBarrier(centerX, baseY, width) {
    const left = centerX - width * 0.5;
    const right = centerX + width * 0.5;
    const barTop = baseY - 31;
    const barH = 10;

    ctx.save();
    // Travessa horizontal listrada azul e branca (#5579BC / #D9ECFF)
    ctx.save();
    drawRoundedRect(ctx, left + 7, barTop, width - 14, barH, 2);
    ctx.clip();
    ctx.fillStyle = '#6EA6DF';
    ctx.fillRect(left + 7, barTop, width - 14, barH);
    ctx.fillStyle = '#DFF0FF';
    for (let sx = left - 10; sx < right + 16; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(sx, barTop + barH);
      ctx.lineTo(sx + 8, barTop);
      ctx.lineTo(sx + 15, barTop);
      ctx.lineTo(sx + 7, barTop + barH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawRoundedRect(ctx, left + 7, barTop, width - 14, barH, 2);
    ctx.strokeStyle = '#182438';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cavaletes laterais azuis (#5579BC)
    for (const px of [left + 8, right - 8]) {
      ctx.fillStyle = '#4B7EC2';
      ctx.strokeStyle = '#182438';
      ctx.lineWidth = 1.6;
      drawRoundedRect(ctx, px - 4, barTop - 2, 8, 33, 2);
      ctx.fill();
      ctx.stroke();

      // Sapata de apoio
      drawRoundedRect(ctx, px - 9, baseY - 4, 18, 4.5, 2);
      ctx.fillStyle = '#3A66A3';
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlassShowcase(centerX, baseY, width, theme) {
    const left = centerX - width * 0.5;
    const h = 72;
    const top = baseY - h;

    ctx.save();
    // Caixa de vidro iluminada
    const glassGrad = ctx.createLinearGradient(left, top, left, baseY - 14);
    glassGrad.addColorStop(0, 'rgba(220, 245, 248, 0.42)');
    glassGrad.addColorStop(1, 'rgba(155, 205, 215, 0.25)');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(left, top, width, h - 14);

    if (theme === 'suit') {
      // Manequim de alfaiataria + bolsas douradas na vitrine
      ctx.strokeStyle = '#3B2D1D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, baseY - 15);
      ctx.lineTo(centerX, top + 20);
      ctx.stroke();

      drawRoundedRect(ctx, centerX - 11, top + 20, 22, 26, 5);
      ctx.fillStyle = '#4A79B0';
      ctx.fill();
      ctx.strokeStyle = '#1B2A40';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Duas bolsas em exposição
      drawRoundedRect(ctx, centerX - 34, baseY - 30, 16, 14, 3);
      ctx.fillStyle = '#D99B4E';
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, centerX + 18, baseY - 29, 17, 13, 3);
      ctx.fillStyle = '#E6B83C';
      ctx.fill();
      ctx.stroke();
    } else {
      // Vitrine de moda com vestidos em tons quentes
      for (const [dx, col] of [[-26, '#D98C7A'], [0, '#E8C574'], [26, '#6A9BC7']]) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#2B221A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(centerX + dx - 6, top + 22);
        ctx.lineTo(centerX + dx + 6, top + 22);
        ctx.lineTo(centerX + dx + 10, baseY - 18);
        ctx.lineTo(centerX + dx - 10, baseY - 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Reflexo diagonal no vidro
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 3);
    ctx.lineTo(left + 28, top + 3);
    ctx.lineTo(left + 8, baseY - 16);
    ctx.lineTo(left + 2, baseY - 16);
    ctx.closePath();
    ctx.fill();

    // Base de madeira nobre e moldura metálica
    ctx.fillStyle = '#7A5D3A';
    ctx.fillRect(left - 2, baseY - 14, width + 4, 14);
    ctx.strokeStyle = '#1D222B';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(left, top, width, h - 14);
    ctx.strokeRect(left - 2, baseY - 14, width + 4, 14);
    ctx.restore();
  }

  function drawBoutiqueArchway(centerX, baseY, width) {
    const left = centerX - width * 0.5;
    const h = 84;
    const top = baseY - h;

    ctx.save();
    // Fundo iluminado quente de salão interno com estantes discretas
    ctx.fillStyle = '#F2D6A2';
    ctx.fillRect(left, top, width, h);

    // Estantes de madeira suaves ao fundo
    ctx.fillStyle = '#C99B62';
    for (const sx of [left + 14, left + width - 48]) {
      ctx.fillRect(sx, top + 18, 34, h - 22);
      ctx.strokeStyle = '#8F6838';
      ctx.lineWidth = 1;
      for (let sy = top + 28; sy < baseY - 8; sy += 12) {
        ctx.beginPath();
        ctx.moveTo(sx + 2, sy);
        ctx.lineTo(sx + 32, sy);
        ctx.stroke();
      }
    }

    // Moldura arquitetônica da entrada da seção
    ctx.strokeStyle = '#5C694E';
    ctx.lineWidth = 5;
    ctx.strokeRect(left, top, width, h);
    ctx.strokeStyle = '#1C241E';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left - 2, top - 2, width + 4, h + 2);
    ctx.restore();
  }

  function drawFloorSlabs(viewLeft, viewRight) {
    for (let floor = 0; floor < 4; floor++) {
      const y = FLOOR_Y[floor];
      const slabGrad = ctx.createLinearGradient(0, y, 0, y + SLAB_HEIGHT);
      slabGrad.addColorStop(0, '#ECCB65');
      slabGrad.addColorStop(0.28, '#D2A63C');
      slabGrad.addColorStop(0.75, '#B28622');
      slabGrad.addColorStop(1, '#7D5B12');

      ctx.fillStyle = slabGrad;
      ctx.fillRect(viewLeft, y, viewRight - viewLeft, SLAB_HEIGHT);

      // Linhas de cornija em relevo
      ctx.fillStyle = '#FFF0A8';
      ctx.fillRect(viewLeft, y, viewRight - viewLeft, 2);

      ctx.strokeStyle = '#1D221B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(viewLeft, y);
      ctx.lineTo(viewRight, y);
      ctx.moveTo(viewLeft, y + SLAB_HEIGHT);
      ctx.lineTo(viewRight, y + SLAB_HEIGHT);
      ctx.stroke();
    }
  }

  /* --------------------------------------------------------------------------
     3. ESCADAS ROLANTES DOURADAS COM GUARDA-CORPO E CORRIMÃO CURVO
     -------------------------------------------------------------------------- */
  function drawEscalators(viewLeft, viewRight) {
    for (const esc of ESCALATORS) {
      const minX = Math.min(esc.startX, esc.endX) - 90;
      const maxX = Math.max(esc.startX, esc.endX) + 90;
      if (maxX < viewLeft || minX > viewRight) continue;

      const x1 = esc.startX;
      const y1 = FLOOR_Y[esc.fromFloor];
      const x2 = esc.endX;
      const y2 = FLOOR_Y[esc.toFloor];
      const dir = x2 >= x1 ? 1 : -1;

      ctx.save();

      // Guarda-corpo de latão protegendo o vão no piso superior
      const railLeft = dir > 0 ? x2 - 145 : x2 + 22;
      drawBrassRailing(railLeft, y2 - 8, 122, 28);

      // Recorte escuro na laje superior onde a escada desemboca
      ctx.fillStyle = '#1B3A1E';
      ctx.fillRect(Math.min(x1, x2) + 18, y2 - 2, 102, SLAB_HEIGHT + 4);

      // Balaustrada de vidro azul-claro translúcido
      ctx.fillStyle = 'rgba(175, 224, 245, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x1 - dir * 10, y1 - 4);
      ctx.lineTo(x1 - dir * 10, y1 - 24);
      ctx.lineTo(x2 + dir * 10, y2 - 24);
      ctx.lineTo(x2 + dir * 10, y2 - 4);
      ctx.closePath();
      ctx.fill();

      // Degraus 3D animados subindo pela inclinação
      const numSteps = 11;
      for (let i = 0; i < numSteps; i++) {
        const t = (i + state.escalatorStepPhase) / numSteps;
        const sx = x1 + (x2 - x1) * t;
        const sy = y1 + (y2 - y1) * t;
        ctx.fillStyle = '#DCE3EE';
        ctx.fillRect(sx - 8, sy - 5, 16, 4);
        ctx.fillStyle = '#6D778A';
        ctx.fillRect(sx - 8, sy - 1, 16, 3.5);
        ctx.strokeStyle = '#1B202B';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx - 8, sy - 5, 16, 7.5);
      }

      // Lateral estrutural dourada brilhante da escada rolante
      const trussGrad = ctx.createLinearGradient(x1, y1, x2, y2);
      trussGrad.addColorStop(0, '#C99728');
      trussGrad.addColorStop(0.5, '#F8D66D');
      trussGrad.addColorStop(1, '#C99728');

      ctx.strokeStyle = '#171C26';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1 - dir * 8, y1 + 1);
      ctx.lineTo(x2 + dir * 8, y2 + 2);
      ctx.stroke();

      ctx.strokeStyle = trussGrad;
      ctx.lineWidth = 10.5;
      ctx.beginPath();
      ctx.moveTo(x1 - dir * 8, y1 + 1);
      ctx.lineTo(x2 + dir * 8, y2 + 2);
      ctx.stroke();

      // Corrimão emborrachado escuro contínuo com curvas nas pontas
      ctx.strokeStyle = '#161B24';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(x1 - dir * 8, y1 - 13, 11, dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, dir > 0 ? Math.PI * 1.35 : -Math.PI * 1.35, dir < 0);
      ctx.lineTo(x2 + dir * 6, y2 - 24);
      ctx.arc(x2 + dir * 8, y2 - 13, 11, -Math.PI * 0.5, Math.PI * 0.45, dir < 0);
      ctx.stroke();

      ctx.strokeStyle = '#4A566E';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x1 - dir * 10, y1 - 24);
      ctx.lineTo(x2 + dir * 8, y2 - 24);
      ctx.stroke();

      // Placas metálicas prateadas de embarque e desembarque
      for (const [px, py] of [[x1 - dir * 6, y1], [x2 + dir * 6, y2]]) {
        drawRoundedRect(ctx, px - 20, py - 4, 40, 5.5, 2);
        ctx.fillStyle = '#B8C2D1';
        ctx.fill();
        ctx.strokeStyle = '#1B202B';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /* --------------------------------------------------------------------------
     4. ELEVADOR CENTRAL EM LATÃO DOURADO, VIDRO E CABINE ILUMINADA
     -------------------------------------------------------------------------- */
  function drawElevatorShaftAndBack() {
    const shaftLeft = ELEVATOR_X - ELEVATOR_WIDTH * 0.5;
    const shaftTop = FLOOR_Y[3] - 112; // inclui torre decorativa no terraço como nas referências
    const shaftBottom = FLOOR_Y[0];

    // Fundo escuro do poço
    ctx.fillStyle = '#1D332B';
    ctx.fillRect(shaftLeft, shaftTop, ELEVATOR_WIDTH, shaftBottom - shaftTop);

    // Painéis laterais envidraçados do poço
    ctx.fillStyle = 'rgba(130, 185, 190, 0.16)';
    ctx.fillRect(shaftLeft + 5, shaftTop + 10, 10, shaftBottom - shaftTop - 10);
    ctx.fillRect(shaftLeft + ELEVATOR_WIDTH - 15, shaftTop + 10, 10, shaftBottom - shaftTop - 10);

    // Trilhos internos
    ctx.strokeStyle = '#335249';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ELEVATOR_X - 18, shaftTop + 12);
    ctx.lineTo(ELEVATOR_X - 18, shaftBottom);
    ctx.moveTo(ELEVATOR_X + 18, shaftTop + 12);
    ctx.lineTo(ELEVATOR_X + 18, shaftBottom);
    ctx.stroke();
  }

  function drawElevatorCabinAndDoors() {
    const elev = state.elevator;
    const cabinBottomY = getWorldYForContinuousFloor(elev.floorPos);
    const cabinHeight = 104;
    const cabinTopY = cabinBottomY - cabinHeight;
    const cabinWidth = ELEVATOR_WIDTH - 14;
    const cabinLeft = ELEVATOR_X - cabinWidth * 0.5;

    // Cabine iluminada em verde-água / turquesa brilhante (igual a tela5 e tela6)
    const cabGrad = ctx.createLinearGradient(0, cabinTopY, 0, cabinBottomY);
    cabGrad.addColorStop(0, '#B5FFF4');
    cabGrad.addColorStop(0.5, '#76DBD1');
    cabGrad.addColorStop(1, '#489E99');
    ctx.fillStyle = cabGrad;
    ctx.fillRect(cabinLeft, cabinTopY, cabinWidth, cabinHeight);

    // Fileira de spots luminosos no teto da cabine
    ctx.fillStyle = '#FFFFFF';
    for (let lx = ELEVATOR_X - 18; lx <= ELEVATOR_X + 18; lx += 7) {
      ctx.beginPath();
      ctx.arc(lx, cabinTopY + 6, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Barra interna de latão na parede de fundo da cabine
    ctx.fillStyle = '#D6A83A';
    ctx.fillRect(cabinLeft + 6, cabinBottomY - 46, cabinWidth - 12, 3.5);

    // Policial visível dentro da cabine iluminada quando embarcado
    if (state.cop.mode === 'elevator') {
      drawCopCharacter(ELEVATOR_X, cabinBottomY, state.cop.facing, false, 0, 0, false, false);
    }

    // Molduras clássicas de latão nos 3 pisos internos + guarita decorativa no terraço (piso 3)
    for (let floor = 0; floor < 4; floor++) {
      const fy = FLOOR_Y[floor];
      const frameH = floor === 3 ? 104 : 114;
      const frameTop = fy - frameH;
      const frameLeft = ELEVATOR_X - ELEVATOR_WIDTH * 0.5;
      const innerDoorW = ELEVATOR_WIDTH - 24;
      const innerDoorLeft = ELEVATOR_X - innerDoorW * 0.5;
      const doorH = 88;
      const doorTop = fy - doorH;

      // No terraço o elevador é apenas torre arquitetônica fechada (última subida exige escada rolante)
      const openRatio = (floor < 3 && elev.currentFloor === floor && Math.abs(elev.floorPos - floor) < 0.04)
        ? elev.doorOpenRatio
        : 0;

      const halfDoor = innerDoorW * 0.5;
      const leafW = halfDoor * (1 - openRatio * 0.9);

      if (leafW > 0.6) {
        const doorGrad = ctx.createLinearGradient(innerDoorLeft, doorTop, innerDoorLeft + innerDoorW, doorTop);
        doorGrad.addColorStop(0, '#7D8B74');
        doorGrad.addColorStop(0.5, '#A6B59B');
        doorGrad.addColorStop(1, '#6E7C66');
        ctx.fillStyle = doorGrad;

        // Folha esquerda e folha direita
        ctx.fillRect(innerDoorLeft, doorTop, leafW, doorH);
        ctx.fillRect(innerDoorLeft + innerDoorW - leafW, doorTop, leafW, doorH);

        ctx.strokeStyle = '#1A221E';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(innerDoorLeft, doorTop, leafW, doorH);
        ctx.strokeRect(innerDoorLeft + innerDoorW - leafW, doorTop, leafW, doorH);
      }

      // Colunas laterais caneladas em latão dourado
      ctx.fillStyle = '#D1A234';
      ctx.strokeStyle = '#181E28';
      ctx.lineWidth = 1.6;
      ctx.fillRect(frameLeft, frameTop, 9, frameH);
      ctx.strokeRect(frameLeft, frameTop, 9, frameH);
      ctx.fillRect(frameLeft + ELEVATOR_WIDTH - 9, frameTop, 9, frameH);
      ctx.strokeRect(frameLeft + ELEVATOR_WIDTH - 9, frameTop, 9, frameH);

      // Verga superior e mostrador semicircular de andar com ponteiro
      ctx.fillStyle = '#B88920';
      ctx.fillRect(frameLeft + 9, frameTop, ELEVATOR_WIDTH - 18, 16);
      ctx.strokeRect(frameLeft + 9, frameTop, ELEVATOR_WIDTH - 18, 16);

      if (floor === 3) {
        // Cornija de coroamento da torre do elevador no terraço
        drawRoundedRect(ctx, frameLeft - 5, frameTop - 12, ELEVATOR_WIDTH + 10, 12, 3);
        ctx.fillStyle = '#D9AB3B';
        ctx.fill();
        ctx.stroke();
      }

      // Mostrador meia-lua acima da porta
      ctx.fillStyle = '#FFF2C2';
      ctx.strokeStyle = '#181E28';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ELEVATOR_X, doorTop - 4, 8.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ponteiro indicando posição contínua da cabine (0..2)
      const dialAngle = Math.PI + (elev.floorPos / 2) * Math.PI;
      ctx.strokeStyle = '#C93B2B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ELEVATOR_X, doorTop - 4);
      ctx.lineTo(ELEVATOR_X + Math.cos(dialAngle) * 6.5, doorTop - 4 + Math.sin(dialAngle) * 6.5);
      ctx.stroke();

      // Botoeira lateral de chamada
      if (floor < 3) {
        ctx.fillStyle = '#E5BA4C';
        ctx.fillRect(innerDoorLeft + innerDoorW + 1.5, fy - 48, 5.5, 13);
        ctx.strokeStyle = '#181E28';
        ctx.lineWidth = 1;
        ctx.strokeRect(innerDoorLeft + innerDoorW + 1.5, fy - 48, 5.5, 13);
      }

      // Dica contextual quando a cabine está aberta no andar
      if (state.mode === 'playing' && openRatio > 0.85) {
        if (state.cop.mode === 'normal' && state.cop.floor === floor && Math.abs(state.cop.x - ELEVATOR_X) <= ELEVATOR_ENTRY_HALF_ZONE + 12) {
          drawPromptBadge(ELEVATOR_X, doorTop - 22, '▲ Entrar');
        } else if (state.cop.mode === 'elevator' && elev.currentFloor === floor) {
          drawPromptBadge(ELEVATOR_X, doorTop - 22, '▼ Sair');
        }
      }
    }
  }

  function drawPromptBadge(x, y, label) {
    ctx.save();
    drawRoundedRect(ctx, x - 30, y - 9, 60, 18, 9);
    ctx.fillStyle = 'rgba(20, 36, 89, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#FAD24D';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
     5. COLETÁVEIS E OBSTÁCULOS REDESENHADOS
     -------------------------------------------------------------------------- */
  function drawCollectibles(viewLeft, viewRight) {
    for (const item of state.collectibles) {
      if (item.collected) continue;
      if (item.x + 28 < viewLeft || item.x - 28 > viewRight) continue;

      const fy = FLOOR_Y[item.floor];
      const bob = Math.sin(item.bobPhase) * 2.2;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(item.x, fy - 1, 16, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(item.x, fy - 2 + bob);
      ctx.scale(OBJ_SCALE, OBJ_SCALE);

      if (item.kind === 'bag') {
        // Saco de dinheiro bojudo com contorno escuro estilo cartoon
        const bagGrad = ctx.createRadialGradient(-3, -13, 2, 0, -11, 16);
        bagGrad.addColorStop(0, '#FFE47A');
        bagGrad.addColorStop(0.65, '#E4B232');
        bagGrad.addColorStop(1, '#B38214');

        ctx.fillStyle = bagGrad;
        ctx.strokeStyle = '#141821';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, -3);
        ctx.bezierCurveTo(-16, -13, -8, -20, -3.5, -21);
        ctx.lineTo(3.5, -21);
        ctx.bezierCurveTo(8, -20, 16, -13, 12, -3);
        ctx.quadraticCurveTo(0, 2, -12, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Pregas da boca amarrada do saco
        ctx.beginPath();
        ctx.moveTo(-4, -21);
        ctx.lineTo(-8, -27);
        ctx.lineTo(-1, -24.5);
        ctx.lineTo(3, -27.5);
        ctx.lineTo(7.5, -26);
        ctx.lineTo(4, -21);
        ctx.closePath();
        ctx.fillStyle = '#F7CE5B';
        ctx.fill();
        ctx.stroke();

        // Cordão na boca do saco
        ctx.strokeStyle = '#7A520B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4.5, -20.5);
        ctx.lineTo(4.5, -20.5);
        ctx.stroke();

        ctx.fillStyle = '#5C3D06';
        ctx.font = '900 11.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, -10.5);
      } else {
        // Mala clássica roubada com cantoneiras e cintas
        const caseGrad = ctx.createLinearGradient(-14, -20, 14, -2);
        caseGrad.addColorStop(0, '#F7CD5C');
        caseGrad.addColorStop(0.55, '#DFAA2B');
        caseGrad.addColorStop(1, '#AE7B12');

        // Alça de mão
        ctx.beginPath();
        ctx.arc(0, -20, 5.2, Math.PI, 0);
        ctx.strokeStyle = '#141821';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        drawRoundedRect(ctx, -14, -20, 28, 19, 3.8);
        ctx.fillStyle = caseGrad;
        ctx.fill();
        ctx.strokeStyle = '#141821';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Cintas verticais e fechos dourados
        ctx.fillStyle = '#8F5E0A';
        ctx.fillRect(-8.5, -19.5, 2.8, 18);
        ctx.fillRect(5.7, -19.5, 2.8, 18);
        ctx.fillStyle = '#FFF2A6';
        ctx.fillRect(-9, -12, 3.8, 3);
        ctx.fillRect(5.2, -12, 3.8, 3);
      }

      ctx.restore();
    }
  }

  function drawObstacles(viewLeft, viewRight) {
    for (const obs of state.obstacles) {
      if (obs.x + 48 < viewLeft || obs.x - 48 > viewRight) continue;
      const fy = FLOOR_Y[obs.floor];

      if (obs.type === 'cart') {
        drawShoppingCart(obs.x, fy, obs.vx >= 0 ? 1 : -1, obs.wheelAngle);
      } else if (obs.type === 'ball') {
        drawBeachBall(obs.x, fy, obs.phase, obs.bounceHeight, obs.wheelAngle, obs.vx >= 0 ? 1 : -1);
      } else if (obs.type === 'radio') {
        drawTableRadio(obs.x, fy, obs.phase);
      } else if (obs.type === 'plane') {
        drawToyAirplane(obs.x, fy, obs.vx >= 0 ? 1 : -1, obs.propAngle, obs.phase);
      }
    }
  }

  function drawShoppingCart(x, fy, dir, wheelAngle) {
    ctx.save();
    ctx.translate(x, fy);
    ctx.scale(dir * OBJ_SCALE, OBJ_SCALE);

    // Sombra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, -1, 17, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chassi inferior metálico com contorno escuro
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -7.5);
    ctx.lineTo(12, -7.5);
    ctx.moveTo(-12, -7.5);
    ctx.lineTo(-16, -26);
    ctx.lineTo(-20, -28.5);
    ctx.stroke();

    ctx.strokeStyle = '#B8C4D6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -7.5);
    ctx.lineTo(12, -7.5);
    ctx.moveTo(-12, -7.5);
    ctx.lineTo(-16, -26);
    ctx.lineTo(-20, -28.5);
    ctx.stroke();

    // Cesto aramado dourado/metálico (como em modelo geral.jpeg e tela2)
    ctx.fillStyle = 'rgba(246, 202, 74, 0.34)';
    ctx.beginPath();
    ctx.moveTo(-15, -25);
    ctx.lineTo(16, -22);
    ctx.lineTo(13, -11);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.strokeStyle = '#E8BE46';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Grade interna do cesto
    ctx.strokeStyle = '#262E3D';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-13.5, -18);
    ctx.lineTo(14.2, -16.5);
    ctx.moveTo(-12.8, -14.2);
    ctx.lineTo(13.5, -13.5);
    for (const gx of [-8, -2, 4, 10]) {
      ctx.moveTo(gx, -23.5);
      ctx.lineTo(gx - 0.8, -11.2);
    }
    ctx.stroke();

    // Manopla do carrinho
    ctx.fillStyle = '#E64545';
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-20, -28.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rodas giratórias com garfo
    for (const wx of [-10.5, 10.5]) {
      ctx.save();
      ctx.translate(wx, -4.6);
      ctx.rotate(wheelAngle);
      ctx.fillStyle = '#1C2230';
      ctx.beginPath();
      ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#CFD8E8';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-2.8, 0);
      ctx.lineTo(2.8, 0);
      ctx.moveTo(0, -2.8);
      ctx.lineTo(0, 2.8);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawBeachBall(x, fy, phase, bounceHeight, rot, dir) {
    const bounceOffset = Math.abs(Math.sin(phase)) * bounceHeight;
    const radius = 11.5;
    const cy = fy - radius * OBJ_SCALE - bounceOffset;

    ctx.save();
    // Sombra dinâmica no chão
    const shadowScale = Math.max(0.38, 1 - bounceOffset / 92);
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 * shadowScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, fy - 1, 15 * shadowScale, 3.8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Linhas sutis de trajetória do quique (como em tela7.jpeg)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x - dir * 28, fy - 4);
    ctx.quadraticCurveTo(x - dir * 15, cy + 4, x - dir * 6, cy + 2);
    ctx.stroke();

    ctx.translate(x, cy);
    ctx.scale(OBJ_SCALE, OBJ_SCALE);
    ctx.rotate(rot);

    // Bola de praia vibrante com gomos curvos, brilho especular e contorno escuro
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    const sliceColors = ['#E53E3E', '#357AE8', '#F6B935'];
    for (let i = 0; i < 3; i++) {
      const a0 = (i * Math.PI * 2) / 3;
      const a1 = a0 + Math.PI / 3;
      ctx.fillStyle = sliceColors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, a0, a1);
      ctx.closePath();
      ctx.fill();
    }

    // Brilho especular estilo cartoon
    ctx.rotate(-rot);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.beginPath();
    ctx.ellipse(-3.8, -4.2, 3.8, 2.1, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTableRadio(x, fy, phase) {
    ctx.save();
    ctx.translate(x, fy);
    ctx.scale(OBJ_SCALE, OBJ_SCALE);

    // Sombra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -1, 17, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Alça superior do rádio estilo boombox (tela7.jpeg)
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.lineTo(-8, -24.5);
    ctx.lineTo(8, -24.5);
    ctx.lineTo(10, -20);
    ctx.stroke();

    // Corpo do rádio verde-oliva metálico com acabamento dourado
    drawRoundedRect(ctx, -15.5, -20.5, 31, 19.5, 4);
    ctx.fillStyle = '#536E47';
    ctx.fill();
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Dois alto-falantes circulares laterais
    for (const sx of [-8.5, 8.5]) {
      ctx.fillStyle = '#232D23';
      ctx.beginPath();
      ctx.arc(sx, -10.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C9B458';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#8BA37E';
      ctx.beginPath();
      ctx.arc(sx, -10.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Visor central do sintonizador
    ctx.fillStyle = '#E8D592';
    ctx.fillRect(-3, -16.5, 6, 11);
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-3, -16.5, 6, 11);

    // Faíscas musicais douradas animadas nos cantos superiores (igual a tela7.jpeg)
    const sparkPulse = 0.55 + 0.45 * Math.sin(phase);
    ctx.strokeStyle = `rgba(255, 232, 112, ${sparkPulse.toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 12, -24);
      ctx.lineTo(side * 16, -30);
      ctx.lineTo(side * 13, -30);
      ctx.lineTo(side * 17, -35);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawToyAirplane(x, fy, dir, propAngle, phase) {
    const bob = Math.sin(phase) * 1.4;
    const cy = fy - 64 + bob;

    ctx.save();
    // Sombra suave projetada no piso abaixo do avião
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, fy - 2, 20, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, cy);
    ctx.scale(dir * OBJ_SCALE, OBJ_SCALE);

    // Espirais brancas de vento atrás da cauda (como em modelo geral.jpeg e tela6)
    const swirlShift = (state.worldClock * 26) % 12;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.quadraticCurveTo(-30 - swirlShift * 0.4, -7, -37 - swirlShift * 0.5, -2);
    ctx.arc(-39 - swirlShift * 0.5, -4.5, 2.6, Math.PI * 0.5, Math.PI * 2.1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-21, 3);
    ctx.quadraticCurveTo(-28 - swirlShift * 0.3, 7, -34 - swirlShift * 0.4, 4);
    ctx.stroke();

    // Leme traseiro amarelo e vermelho
    ctx.fillStyle = '#E53E3E';
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-17, -1);
    ctx.lineTo(-23, -10);
    ctx.lineTo(-13, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fuselagem do biplano amarelo-ouro
    const bodyGrad = ctx.createLinearGradient(0, -8, 0, 7);
    bodyGrad.addColorStop(0, '#FFE05C');
    bodyGrad.addColorStop(1, '#E09F1F');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-19, -3);
    ctx.quadraticCurveTo(-3, -8.5, 14, -4.5);
    ctx.lineTo(16, 4);
    ctx.quadraticCurveTo(-2, 7.5, -19, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Faixa vermelha lateral na fuselagem
    ctx.fillStyle = '#E53E3E';
    ctx.beginPath();
    ctx.moveTo(-14, -0.5);
    ctx.lineTo(11, -1.2);
    ctx.lineTo(11, 1.8);
    ctx.lineTo(-14, 1.5);
    ctx.closePath();
    ctx.fill();

    // Asa inferior e asa superior do biplano com montantes vermelhos
    ctx.strokeStyle = '#B82828';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3, -9);
    ctx.lineTo(-4, 3);
    ctx.moveTo(6, -9);
    ctx.lineTo(5, 3);
    ctx.stroke();

    // Asa superior
    drawRoundedRect(ctx, -9, -11.5, 21, 4, 2);
    ctx.fillStyle = '#FFE46B';
    ctx.fill();
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Asa inferior
    drawRoundedRect(ctx, -7, 1.5, 18, 4, 2);
    ctx.fillStyle = '#F2B62E';
    ctx.fill();
    ctx.stroke();

    // Trem de pouso com rodinha preta
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(2, 5);
    ctx.lineTo(5, 9.5);
    ctx.stroke();
    ctx.fillStyle = '#1D2330';
    ctx.beginPath();
    ctx.arc(5, 9.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#CFD8E8';
    ctx.beginPath();
    ctx.arc(5, 9.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Nariz metálico e disco translúcido da hélice girando em alta velocidade
    ctx.fillStyle = '#DCE4F2';
    ctx.strokeStyle = '#141821';
    ctx.lineWidth = 1.6;
    ctx.fillRect(13.5, -4, 3.5, 8);
    ctx.strokeRect(13.5, -4, 3.5, 8);

    ctx.fillStyle = 'rgba(235, 245, 255, 0.45)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(19, 0, 3.2, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const bladeLen = 9.5 * Math.abs(Math.cos(propAngle)) + 2;
    ctx.strokeStyle = '#2B3345';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(19, -bladeLen);
    ctx.lineTo(19, bladeLen);
    ctx.stroke();

    ctx.fillStyle = '#E53E3E';
    ctx.beginPath();
    ctx.arc(18.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
     6. PERSONAGENS ILUSTRADOS (POLICIAL COM APITO/CASSETETE & LADRÃO LISTRADO)
     -------------------------------------------------------------------------- */
  function drawCop() {
    const cop = state.cop;
    if (cop.mode === 'elevator') return;

    const blinking = cop.penaltyGraceTimer > 0 && Math.floor(cop.penaltyGraceTimer * 18) % 2 === 0;
    const isMoving = Math.abs(cop.vx) > 1 || cop.mode === 'escalator';
    const walkSin = isMoving ? Math.sin(cop.walkPhase) : 0;
    const kneeFlex = cop.landingSquash > 0 ? Math.sin((cop.landingSquash / 0.17) * Math.PI) : 0;

    drawCopCharacter(
      cop.x,
      cop.y,
      cop.facing,
      cop.isCrouching,
      walkSin,
      kneeFlex,
      blinking,
      cop.isJumping,
      isMoving
    );
  }

  function drawCopCharacter(x, y, facing, isCrouching, walkSin, kneeFlex, blinking, isJumping = false, isMoving = false) {
    ctx.save();
    if (blinking) ctx.globalAlpha = 0.52;

    if (!isJumping) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y - 1, 17, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(x, y);
    ctx.scale(facing * CHAR_SCALE, CHAR_SCALE);

    const crouchDrop = isCrouching ? 19 : kneeFlex * 6.5;
    const torsoLean = isCrouching ? 0.28 : (isMoving ? 0.14 : 0.03);
    const hipY = -20 + crouchDrop * 0.56;
    const stride = isJumping ? 0.82 : walkSin;

    // Braço traseiro (punho fechado balançando para trás na corrida)
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(torsoLean);
    const torsoH = isCrouching ? 14.5 : 19;
    const backArmX = -7 - stride * 5;
    const backArmY = -torsoH + 10;

    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -torsoH + 5);
    ctx.lineTo(backArmX, backArmY);
    ctx.stroke();

    ctx.strokeStyle = '#1F56A6';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-2, -torsoH + 5);
    ctx.lineTo(backArmX, backArmY);
    ctx.stroke();

    ctx.fillStyle = '#F2B88B';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(backArmX - 1, backArmY + 1, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pernas em calça azul-marinho escuro com contorno cartoon
    for (const side of [-1, 1]) {
      const s = stride * side;
      const kneeX = s * 5.5 + (isCrouching || kneeFlex > 0.1 ? 5.5 : 1.8);
      const kneeY = hipY + (isCrouching ? 6.5 : 10 - kneeFlex * 2);
      const footX = s * 9.5 + (isCrouching ? -1.5 : 0);
      const footY = -2.8 - Math.max(0, -s * 4);

      // Contorno preto da perna
      ctx.strokeStyle = '#121622';
      ctx.lineWidth = 8.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Preenchimento da calça
      ctx.strokeStyle = side === -1 ? '#1B253D' : '#263557';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Sapato preto lustroso
      ctx.fillStyle = '#161A24';
      ctx.strokeStyle = '#0D1017';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(footX + 2.4, footY + 1, 5, 2.6, side === 1 && s > 0.2 ? -0.35 : 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Tronco: túnica policial azul-royal com abas, cinto, distintivo e fileira dupla de botões
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(torsoLean);

    // Abas inferiores do casaco
    ctx.fillStyle = '#2563B8';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.lineTo(-11.5, 4.5);
    ctx.lineTo(9.5, 4);
    ctx.lineTo(8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Corpo da túnica
    const coatGrad = ctx.createLinearGradient(-8, -torsoH, 8, 0);
    coatGrad.addColorStop(0, '#4183DC');
    coatGrad.addColorStop(0.55, '#2563B8');
    coatGrad.addColorStop(1, '#1B4B91');
    drawRoundedRect(ctx, -8.5, -torsoH, 17, torsoH + 2, 6);
    ctx.fillStyle = coatGrad;
    ctx.fill();
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Cinto preto com fivela dourada
    ctx.fillStyle = '#171C28';
    ctx.fillRect(-8.3, -4.2, 16.6, 3.4);
    ctx.fillStyle = '#FAD24D';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1;
    ctx.fillRect(2.2, -4.6, 3.8, 4.2);
    ctx.strokeRect(2.2, -4.6, 3.8, 4.2);

    // Fileira dupla de botões dourados + escudo no peito
    ctx.fillStyle = '#FAD24D';
    for (const by of [-torsoH + 5.5, -torsoH + 10.5]) {
      ctx.beginPath();
      ctx.arc(1.2, by, 1.25, 0, Math.PI * 2);
      ctx.arc(4.8, by, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cabeça cartoon expressiva com bochecha inflada soprando o apito prateado
    const headY = -torsoH - 7.2;
    ctx.fillStyle = '#F4BD90';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1.2, headY, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orelha
    ctx.beginPath();
    ctx.arc(-4.2, headY + 0.8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nariz arredondado e bochecha inflada
    ctx.fillStyle = '#EDA674';
    ctx.beginPath();
    ctx.arc(4.4, headY + 2.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4BD90';
    ctx.beginPath();
    ctx.ellipse(7.8, headY + 0.2, 2.7, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Olho determinado e sobrancelha grossa inclinada
    ctx.fillStyle = '#121622';
    ctx.beginPath();
    ctx.arc(4.8, headY - 1.5, 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2B1D14';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2.4, headY - 4);
    ctx.lineTo(6.6, headY - 2.7);
    ctx.stroke();

    // Apito prateado na boca + cordão branco (policial e ladrão.jpeg)
    ctx.strokeStyle = '#EEF3FC';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(2, -torsoH + 2);
    ctx.quadraticCurveTo(6, headY + 6, 8.5, headY + 3.4);
    ctx.stroke();

    ctx.fillStyle = '#DCE5F5';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6.8, headY + 2.6);
    ctx.lineTo(11.2, headY + 2.2);
    ctx.arc(11.6, headY + 3.5, 1.7, -Math.PI * 0.5, Math.PI * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sopro animado saindo do apito ao correr
    if (isMoving && Math.sin(state.worldClock * 20) > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(13.5, headY + 1.2);
      ctx.lineTo(16.2, headY - 0.5);
      ctx.moveTo(14, headY + 3.2);
      ctx.lineTo(16.8, headY + 3.4);
      ctx.stroke();
    }

    // Capacete clássico alto (Bobby Helmet) com estrela dourada frontal
    const helmGrad = ctx.createLinearGradient(-7, headY - 15, 7, headY - 3);
    helmGrad.addColorStop(0, '#364873');
    helmGrad.addColorStop(0.45, '#1D2845');
    helmGrad.addColorStop(1, '#12192E');
    ctx.fillStyle = helmGrad;
    ctx.strokeStyle = '#101420';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-7.2, headY - 3);
    ctx.bezierCurveTo(-7.5, headY - 15.5, 9.2, headY - 15.5, 8.2, headY - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Botão metálico no topo do capacete
    ctx.fillStyle = '#DCE5F5';
    ctx.beginPath();
    ctx.ellipse(0.6, headY - 13.5, 2, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Aba curva do capacete
    ctx.fillStyle = '#141C33';
    ctx.beginPath();
    ctx.moveTo(-9.5, headY - 2.6);
    ctx.quadraticCurveTo(0.8, headY - 5.2, 10.5, headY - 2.2);
    ctx.quadraticCurveTo(1, headY - 0.8, -9.5, headY - 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Estrela dourada no capacete
    ctx.fillStyle = '#FAD24D';
    ctx.strokeStyle = '#6E4B07';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(3.8, headY - 8.2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Braço dianteiro erguendo o cassetete de madeira (abaixa o cassetete quando agachado!)
    const handX = isCrouching ? 11.5 : 11.5 - stride * 2.2;
    const handY = isCrouching ? -torsoH + 8 : -torsoH - 1 + stride * 2;

    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -torsoH + 5);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    ctx.strokeStyle = '#2E72CE';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(2, -torsoH + 5);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Divisa dourada no punho da manga
    ctx.strokeStyle = '#FAD24D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(handX - 2.5, handY - 1.5);
    ctx.lineTo(handX - 1, handY + 2);
    ctx.stroke();

    // Cassetete de madeira (truncheon) com alça
    ctx.save();
    ctx.translate(handX + 1, handY);
    ctx.rotate(isCrouching ? 1.25 : -0.32 + stride * 0.12);

    drawRoundedRect(ctx, -2.1, -15.5, 4.2, 17, 2.1);
    ctx.fillStyle = '#9E6234';
    ctx.fill();
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Mão segurando o cabo
    ctx.fillStyle = '#F4BD90';
    ctx.beginPath();
    ctx.arc(0, -1, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  function drawThief() {
    const thief = state.thief;
    if (thief.mode === 'escaped') return;

    const walkSin = thief.mode === 'captured' ? 0 : Math.sin(thief.walkPhase);

    ctx.save();
    // Sombra no piso
    ctx.fillStyle = 'rgba(0, 0, 0, 0.27)';
    ctx.beginPath();
    ctx.ellipse(thief.x, thief.y - 1, 17, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(thief.x, thief.y);
    ctx.scale(thief.facing * CHAR_SCALE, CHAR_SCALE);

    const hipY = -20;
    const torsoH = 19;
    const lean = thief.mode === 'captured' ? 0 : 0.2;

    // Braço traseiro segurando o saco de dinheiro "$" balançando atrás (policial e ladrão.jpeg)
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    const backHandX = -11 - walkSin * 3.5;
    const backHandY = -torsoH + 4 + walkSin * 2;

    // Saco de dinheiro na mão do ladrão
    ctx.save();
    ctx.translate(backHandX - 4, backHandY + 7);
    ctx.rotate(0.35 + walkSin * 0.12);
    ctx.fillStyle = '#EAB938';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#614106';
    ctx.font = '900 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
    ctx.restore();

    // Braço traseiro listrado
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 6.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -torsoH + 4);
    ctx.lineTo(backHandX, backHandY);
    ctx.stroke();

    ctx.strokeStyle = '#F2F5FC';
    ctx.lineWidth = 4.2;
    ctx.setLineDash([3.2, 3.2]);
    ctx.beginPath();
    ctx.moveTo(-2, -torsoH + 4);
    ctx.lineTo(backHandX, backHandY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#F4BD90';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(backHandX, backHandY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pernas listradas em preto e branco com contorno cartoon
    for (const side of [-1, 1]) {
      const s = walkSin * side;
      const kneeX = s * 5.8 + 2.2;
      const kneeY = hipY + 9.5;
      const footX = s * 10.2;
      const footY = -2.8 - Math.max(0, -s * 4.2);

      ctx.strokeStyle = '#121622';
      ctx.lineWidth = 7.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.strokeStyle = '#20242E';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.strokeStyle = '#F4F6FC';
      ctx.lineWidth = 4.6;
      ctx.setLineDash([3.4, 3.4]);
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sapato escuro
      ctx.fillStyle = '#181C26';
      ctx.strokeStyle = '#0E1118';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(footX + 2.4, footY + 1, 4.8, 2.5, side === 1 && s > 0.2 ? -0.35 : 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Tronco listrado preto e branco inclinado para a frente
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);

    ctx.save();
    drawRoundedRect(ctx, -7.8, -torsoH, 15.6, torsoH + 1.5, 5.5);
    ctx.clip();
    for (let sy = -torsoH; sy < 3; sy += 3.7) {
      const isBlack = Math.floor((sy + torsoH) / 3.7) % 2 === 0;
      ctx.fillStyle = isBlack ? '#1C202B' : '#F4F7FC';
      ctx.fillRect(-10, sy, 20, 3.8);
    }
    ctx.restore();

    drawRoundedRect(ctx, -7.8, -torsoH, 15.6, torsoH + 1.5, 5.5);
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Braço dianteiro carregando maleta dourada roubada
    const frontHandX = 11.5 - walkSin * 3.5;
    const frontHandY = -torsoH + 6 - walkSin * 2;

    // Maleta dourada na mão dianteira
    ctx.save();
    ctx.translate(frontHandX + 4, frontHandY + 5);
    ctx.rotate(-0.45 - walkSin * 0.15);
    drawRoundedRect(ctx, -6.5, -5, 13, 10, 2);
    ctx.fillStyle = '#F2BD39';
    ctx.fill();
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 6.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -torsoH + 4.5);
    ctx.lineTo(frontHandX, frontHandY);
    ctx.stroke();

    ctx.strokeStyle = '#F4F7FC';
    ctx.lineWidth = 4.2;
    ctx.setLineDash([3.2, 3.2]);
    ctx.beginPath();
    ctx.moveTo(2, -torsoH + 4.5);
    ctx.lineTo(frontHandX, frontHandY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#F4BD90';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(frontHandX, frontHandY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cabeça do ladrão: queixo com barba por fazer, sorriso largo, máscara preta e gorro listrado
    const headY = -torsoH - 6.8;
    ctx.fillStyle = '#F2BA8D';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1.5, headY, 6.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sombra de barba por fazer e sorriso branco travesso
    ctx.fillStyle = 'rgba(85, 75, 70, 0.25)';
    ctx.beginPath();
    ctx.arc(2.4, headY + 2.2, 4.5, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(3.6, headY + 1.8, 3.1, 0.08, Math.PI * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nariz saliente
    ctx.fillStyle = '#F2BA8D';
    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(8.2, headY - 0.2, 2.8, 1.7, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Máscara preta nos olhos com olhos brancos arregalados
    drawRoundedRect(ctx, -2.2, headY - 4, 9.6, 4.2, 2);
    ctx.fillStyle = '#141821';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(2.5, headY - 1.9, 1.45, 0, Math.PI * 2);
    ctx.arc(5.5, headY - 1.9, 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#121622';
    ctx.beginPath();
    ctx.arc(2.9, headY - 1.9, 0.65, 0, Math.PI * 2);
    ctx.arc(5.8, headY - 1.9, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Gorro listrado preto e branco (vertical/horizontal clássico)
    ctx.save();
    ctx.beginPath();
    ctx.arc(1.3, headY - 3.8, 6.6, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#F4F7FC';
    ctx.fillRect(-7, headY - 12, 17, 9);
    ctx.fillStyle = '#1B1F2B';
    for (let gx = -6; gx <= 8; gx += 4.2) {
      ctx.fillRect(gx, headY - 12, 2.1, 9);
    }
    ctx.restore();

    ctx.strokeStyle = '#121622';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(1.3, headY - 3.8, 6.6, Math.PI, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawFloatingTexts() {
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(15 * ft.scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#101522';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  /* ==========================================================================
     RENDERIZAÇÃO DO RADAR MINIMAPA EM TEMPO REAL (ESTÉTICA HOLOGRÁFICA CIANO)
     ========================================================================== */
  function renderMinimap() {
    const w = viewport.miniWidth;
    const h = viewport.miniHeight;
    const dpr = viewport.miniDpr;

    miniCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    miniCtx.clearRect(0, 0, w, h);

    const padX = 8;
    const padY = 5;
    const mapW = w - padX * 2;
    const mapH = h - padY * 2;
    const bandH = mapH / 4;

    const toMiniX = (worldX) => padX + (worldX / WORLD_WIDTH) * mapW;
    const floorBandBottom = (floorIdx) => padY + (4 - floorIdx) * bandH;

    // Fundo escuro translúcido do radar com faixas sutis por andar
    const bgGrad = miniCtx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#1A2B3D');
    bgGrad.addColorStop(1, '#101B28');
    miniCtx.fillStyle = bgGrad;
    miniCtx.fillRect(0, 0, w, h);

    for (let floor = 0; floor < 4; floor++) {
      const top = padY + (3 - floor) * bandH;
      miniCtx.fillStyle = floor === 3
        ? 'rgba(130, 145, 168, 0.16)'
        : (floor % 2 === 0 ? 'rgba(55, 140, 95, 0.18)' : 'rgba(45, 115, 85, 0.12)');
      miniCtx.fillRect(padX, top, mapW, bandH);

      // Linhas divisórias luminosas ciano dos andares
      miniCtx.fillStyle = 'rgba(72, 215, 255, 0.72)';
      miniCtx.fillRect(padX, top + bandH - 1.6, mapW, 1.6);
    }

    // Indicador da saída de fuga na extremidade esquerda do terraço
    const exitMiniX = toMiniX(TERRACE_EXIT_X);
    miniCtx.fillStyle = '#FF5252';
    miniCtx.fillRect(exitMiniX - 2.5, padY + 2, 5, bandH - 4);

    // Poço central dourado do elevador (pisos 0 a 2)
    const elevMiniX = toMiniX(ELEVATOR_X);
    miniCtx.strokeStyle = '#E6B532';
    miniCtx.lineWidth = 1.6;
    miniCtx.beginPath();
    miniCtx.moveTo(elevMiniX, padY + bandH);
    miniCtx.lineTo(elevMiniX, padY + mapH - 1);
    miniCtx.stroke();
    miniCtx.fillStyle = '#E6B532';
    miniCtx.fillRect(elevMiniX - 5, padY + bandH - 1, 10, 2);
    miniCtx.fillRect(elevMiniX - 5, padY + mapH - 2, 10, 2);

    // Escadas rolantes representadas por diagonais douradas nítidas
    for (const esc of ESCALATORS) {
      const sx1 = toMiniX(esc.startX);
      const sy1 = floorBandBottom(esc.fromFloor) - 2;
      const sx2 = toMiniX(esc.endX);
      const sy2 = floorBandBottom(esc.toFloor) - 2;

      miniCtx.strokeStyle = '#0D131D';
      miniCtx.lineWidth = 4.2;
      miniCtx.lineCap = 'round';
      miniCtx.beginPath();
      miniCtx.moveTo(sx1, sy1);
      miniCtx.lineTo(sx2, sy2);
      miniCtx.stroke();

      miniCtx.strokeStyle = '#F7C948';
      miniCtx.lineWidth = 2.2;
      miniCtx.beginPath();
      miniCtx.moveTo(sx1, sy1);
      miniCtx.lineTo(sx2, sy2);
      miniCtx.stroke();
    }

    // Pontos dourados discretos para objetos de valor ainda não coletados
    for (const item of state.collectibles) {
      if (item.collected) continue;
      const ix = toMiniX(item.x);
      const iy = floorBandBottom(item.floor) - bandH * 0.42;
      miniCtx.fillStyle = '#FAD24D';
      miniCtx.beginPath();
      miniCtx.arc(ix, iy, 2.1, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // Moldura sutil da janela atual da câmera (horizontal e vertical quando em zoom)
    const camLeft = toMiniX(state.cameraX);
    const camW = (viewport.viewWorldWidth / WORLD_WIDTH) * mapW;
    const camTop = padY + (state.cameraY / WORLD_HEIGHT) * mapH;
    const camH = (viewport.viewWorldHeight / WORLD_HEIGHT) * mapH;
    miniCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    miniCtx.lineWidth = 1;
    miniCtx.strokeRect(camLeft, camTop + 0.5, Math.min(mapW, camW), Math.min(mapH - 1, camH));

    // Cabine do elevador: retângulo cinza atualizado em tempo real
    const elevContinuousBottom = padY + (4 - state.elevator.floorPos) * bandH;
    miniCtx.fillStyle = '#A8B0BC';
    miniCtx.strokeStyle = state.elevator.doorOpenRatio > 0.8 ? '#FFFFFF' : '#232A36';
    miniCtx.lineWidth = 1.3;
    miniCtx.fillRect(elevMiniX - 5, elevContinuousBottom - bandH + 2, 10, bandH - 4.5);
    miniCtx.strokeRect(elevMiniX - 5, elevContinuousBottom - bandH + 2, 10, bandH - 4.5);

    // Ladrão no minimapa: losango branco em tempo real
    if (state.thief.mode !== 'escaped') {
      const tx = toMiniX(state.thief.x);
      let tFloorContinuous = state.thief.floor;
      if (state.thief.mode === 'escalator') {
        const esc = ESCALATORS[state.thief.escalatorId];
        tFloorContinuous = esc.fromFloor + (esc.toFloor - esc.fromFloor) * state.thief.escalatorProgress;
      }
      const ty = padY + (3.5 - tFloorContinuous) * bandH;

      const r = 5.2;
      miniCtx.fillStyle = '#FFFFFF';
      miniCtx.strokeStyle = '#101522';
      miniCtx.lineWidth = 1.5;
      miniCtx.beginPath();
      miniCtx.moveTo(tx, ty - r);
      miniCtx.lineTo(tx + r, ty);
      miniCtx.lineTo(tx, ty + r);
      miniCtx.lineTo(tx - r, ty);
      miniCtx.closePath();
      miniCtx.fill();
      miniCtx.stroke();
    }

    // Policial no minimapa: círculo escuro com contorno claro (e estrela dourada central)
    const cx = toMiniX(state.cop.x);
    let cFloorContinuous = state.cop.floor;
    if (state.cop.mode === 'escalator') {
      const esc = ESCALATORS[state.cop.escalatorId];
      cFloorContinuous = esc.fromFloor + (esc.toFloor - esc.fromFloor) * state.cop.escalatorProgress;
    } else if (state.cop.mode === 'elevator') {
      cFloorContinuous = state.elevator.floorPos;
    } else if (state.cop.isJumping) {
      const jumpFrac = Math.max(0, (FLOOR_Y[state.cop.floor] - state.cop.y) / 142);
      cFloorContinuous += jumpFrac * 0.45;
    }
    const cy = padY + (3.5 - cFloorContinuous) * bandH;

    miniCtx.fillStyle = '#112259';
    miniCtx.strokeStyle = '#FFFFFF';
    miniCtx.lineWidth = 2;
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, 4.8, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.stroke();

    miniCtx.fillStyle = '#FAD24D';
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, 1.6, 0, Math.PI * 2);
    miniCtx.fill();
  }

  /* ==========================================================================
     EVENTOS DE INTERFACE, TECLADO, TOQUE DIRETO (0ms) E VISIBILIDADE
     ========================================================================== */
  function refreshButtonVisualState(button) {
    if (!button) return;
    let pressed = false;
    for (const entry of activeTouches.values()) {
      if (entry.button === button) {
        pressed = true;
        break;
      }
    }
    if (!pressed) {
      for (const entry of activePointers.values()) {
        if (entry.button === button) {
          pressed = true;
          break;
        }
      }
    }
    button.classList.toggle('is-pressed', pressed);
  }

  function findTouchButtonAtPoint(clientX, clientY) {
    const margin = 8;
    for (const btn of dom.touchButtons) {
      const rect = btn.getBoundingClientRect();
      if (
        clientX >= rect.left - margin &&
        clientX <= rect.right + margin &&
        clientY >= rect.top - margin &&
        clientY <= rect.bottom + margin
      ) {
        return btn;
      }
    }
    return null;
  }

  function releaseTouchControl(touchId) {
    const entry = activeTouches.get(touchId);
    if (!entry) return;
    activeTouches.delete(touchId);
    refreshButtonVisualState(entry.button);
  }

  function releasePointerControl(pointerId) {
    const entry = activePointers.get(pointerId);
    if (!entry) return;
    activePointers.delete(pointerId);
    refreshButtonVisualState(entry.button);
  }

  function toggleSound() {
    sfx.setEnabled(!sfx.isEnabled());
    updateHud();
    if (sfx.isEnabled()) {
      sfx.loot();
      showHudFeedback('Som ativado', 'is-extra', 0.95);
    } else {
      showHudFeedback('Som desativado', 'is-penalty', 0.95);
    }
  }

  function bindEventsOnce() {
    dom.btnStart.addEventListener('click', () => {
      sfx.unlock();
      startNewGame();
    });
    dom.btnResume.addEventListener('click', () => {
      sfx.unlock();
      resumeGame();
    });
    dom.btnRestartPause.addEventListener('click', () => {
      sfx.unlock();
      startNewGame();
    });
    dom.btnRestart.addEventListener('click', () => {
      sfx.unlock();
      startNewGame();
    });
    if (dom.btnSound) {
      dom.btnSound.addEventListener('click', toggleSound);
    }
    if (dom.btnRestartHud) {
      dom.btnRestartHud.addEventListener('click', () => {
        sfx.unlock();
        startNewGame();
        showHudFeedback('Nova partida!', 'is-extra', 1.1);
      });
    }
    dom.btnPause.addEventListener('click', () => {
      sfx.unlock();
      togglePause();
    });

    const trackedKeys = new Set([
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'
    ]);

    window.addEventListener('keydown', (e) => {
      sfx.unlock();

      if (e.code === 'KeyM') {
        e.preventDefault();
        toggleSound();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (state.mode === 'playing' || state.mode === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (trackedKeys.has(e.code)) {
        if (state.mode === 'playing') {
          e.preventDefault();
          const wasHeld = keysHeld.has(e.code);
          keysHeld.add(e.code);
          if (!wasHeld) {
            if (e.code === 'Space') triggerControlPress('jump');
            else if (e.code === 'ArrowUp' || e.code === 'KeyW') triggerControlPress('up');
            else if (e.code === 'ArrowDown' || e.code === 'KeyS') triggerControlPress('down');
            else if (e.code === 'ArrowLeft' || e.code === 'KeyA') triggerControlPress('left');
            else if (e.code === 'ArrowRight' || e.code === 'KeyD') triggerControlPress('right');
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (trackedKeys.has(e.code)) {
        keysHeld.delete(e.code);
      }
    });

    // 1. Eventos Touch nativos (touchstart/touchmove/touchend/touchcancel) para resposta imediata 0ms em celulares
    for (const btn of dom.touchButtons) {
      btn.addEventListener('contextmenu', (e) => e.preventDefault());

      btn.addEventListener('touchstart', (e) => {
        document.body.classList.add('touch-enabled');
        sfx.unlock();
        e.preventDefault();
        const control = btn.getAttribute('data-control');
        if (!control) return;

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          activeTouches.set(t.identifier, { control, button: btn });
          btn.classList.add('is-pressed');
          triggerControlPress(control);
        }
      }, { passive: false });

      // 2. Fallback Pointer Events apenas para mouse/caneta (evita atraso de gesture disambiguation no touch mobile)
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
          document.body.classList.add('touch-enabled');
          return;
        }
        sfx.unlock();
        e.preventDefault();
        const control = btn.getAttribute('data-control');
        if (!control) return;

        activePointers.set(e.pointerId, { control, button: btn });
        btn.classList.add('is-pressed');
        triggerControlPress(control);
      });

      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const entry = activePointers.get(e.pointerId);
        if (!entry) return;
        const targetBtn = findTouchButtonAtPoint(e.clientX, e.clientY);
        if (targetBtn !== entry.button) {
          releasePointerControl(e.pointerId);
        }
      });

      btn.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch') return;
        releasePointerControl(e.pointerId);
      });

      btn.addEventListener('pointercancel', (e) => {
        if (e.pointerType === 'touch') return;
        releasePointerControl(e.pointerId);
      });
    }

    // Acompanha movimentação e liberação de todos os dedos na tela (inclusive deslize entre Esq./Dir. ou saída do botão)
    window.addEventListener('touchmove', (e) => {
      if (activeTouches.size === 0) return;
      let handled = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const entry = activeTouches.get(t.identifier);
        if (!entry) continue;
        handled = true;

        const hoveredBtn = findTouchButtonAtPoint(t.clientX, t.clientY);
        if (!hoveredBtn) {
          releaseTouchControl(t.identifier);
        } else if (hoveredBtn !== entry.button) {
          const prevBtn = entry.button;
          const nextControl = hoveredBtn.getAttribute('data-control');
          if (nextControl) {
            activeTouches.set(t.identifier, { control: nextControl, button: hoveredBtn });
            refreshButtonVisualState(prevBtn);
            hoveredBtn.classList.add('is-pressed');
            triggerControlPress(nextControl);
          } else {
            releaseTouchControl(t.identifier);
          }
        }
      }
      if (handled) {
        e.preventDefault();
      }
    }, { passive: false });

    const onWindowTouchEnd = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        releaseTouchControl(e.changedTouches[i].identifier);
      }
    };
    window.addEventListener('touchend', onWindowTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onWindowTouchEnd, { passive: true });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch') releasePointerControl(e.pointerId);
    });

    window.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      if (e.pointerType === 'touch') {
        document.body.classList.add('touch-enabled');
      }
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearAllInputs();
        if (state.mode === 'playing') {
          pauseGame('Jogo pausado automaticamente porque a aba perdeu visibilidade.');
        }
      }
    });

    window.addEventListener('blur', () => {
      clearAllInputs();
    });

    window.addEventListener('resize', resizeCanvases);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => resizeCanvases());
      ro.observe(dom.stageArea);
    }
  }

  /* ==========================================================================
     CICLO ÚNICO DE ANIMAÇÃO E ATUALIZAÇÃO INDEPENDENTE DE TAXA DE QUADROS
     ========================================================================== */
  let lastFrameTime = 0;
  let accumulator = 0;

  function mainLoop(timestamp) {
    if (lastFrameTime === 0) lastFrameTime = timestamp;
    const rawDt = Math.max(0, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;

    const clampedDt = Math.min(0.05, rawDt);

    if (!document.hidden) {
      stepVisualTimers(clampedDt);

      if (state.mode === 'playing') {
        accumulator += clampedDt;
        while (accumulator >= FIXED_DT && state.mode === 'playing') {
          syncInputSnapshot();
          stepSimulation(FIXED_DT);
          accumulator -= FIXED_DT;
        }
        if (state.mode !== 'playing') {
          accumulator = 0;
        }
      } else if (state.mode === 'round_end') {
        accumulator = 0;
        state.roundTransitionTimer -= clampedDt;
        if (state.roundTransitionTimer <= 0) {
          completeRoundTransition();
        }
      } else {
        accumulator = 0;
      }
    }

    renderWorld();
    renderMinimap();
    requestAnimationFrame(mainLoop);
  }

  function init() {
    resizeCanvases();
    resetRoundPositionsAndEntities();
    setActiveOverlay('screen-start');
    updateHud();
    bindEventsOnce();
    requestAnimationFrame(mainLoop);
  }

  init();
})();
