/* Neon Snake — estado, loop, render, partículas, áudio e controles por toque. */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
   * Configuração e constantes
   * ------------------------------------------------------------------ */
  const CONFIG = Object.freeze({
    columns: 24,
    rows: 24,
    baseStepMs: 155,
    minStepMs: 72,
    stepReductionPerFood: 2.6,
    pointsPerFood: 10,
    storageKey: 'neonSnake.highScore',
    maxFrameDelta: 240,
    swipeThresholdPx: 24,
    tapSlopPx: 14,
    tapMaxMs: 320,
    shakeDurationMs: 320
  });

  const STATE = Object.freeze({ IDLE: 'idle', RUNNING: 'running', GAME_OVER: 'gameOver' });

  const DIRECTIONS = Object.freeze({
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 }
  });

  const UI = {
    score: document.getElementById('score'),
    highScore: document.getElementById('highScore'),
    speed: document.getElementById('speed'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlayText: document.getElementById('overlayText'),
    overlayScore: document.getElementById('overlayScore'),
    startBtn: document.getElementById('startBtn'),
    restartBtn: document.getElementById('restartBtn'),
    soundBtn: document.getElementById('soundBtn'),
    stage: document.querySelector('.stage')
  };

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  /* ------------------------------------------------------------------
   * Áudio — Web Audio API, sem arquivos externos
   * ------------------------------------------------------------------ */
  const Sound = (() => {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    let master = null;
    let muted = false;

    const ensure = () => {
      if (audioCtx || !AudioCtor) return audioCtx;
      audioCtx = new AudioCtor();
      master = audioCtx.createGain();
      master.gain.value = 0.32;
      master.connect(audioCtx.destination);
      return audioCtx;
    };

    const unlock = () => {
      const context = ensure();
      if (context && context.state === 'suspended') context.resume();
    };

    const tone = ({ type = 'triangle', from, to, duration, gain = 0.5, delay = 0 }) => {
      if (muted) return;
      const context = ensure();
      if (!context) return;

      const start = context.currentTime + delay;
      const osc = context.createOscillator();
      const envelope = context.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);

      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(envelope).connect(master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    };

    const noise = ({ duration, gain = 0.4, cutoff = 1200, delay = 0 }) => {
      if (muted) return;
      const context = ensure();
      if (!context) return;

      const start = context.currentTime + delay;
      const frames = Math.floor(context.sampleRate * duration);
      const buffer = context.createBuffer(1, frames, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);

      const source = context.createBufferSource();
      source.buffer = buffer;

      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, start);
      filter.frequency.exponentialRampToValueAtTime(120, start + duration);

      const envelope = context.createGain();
      envelope.gain.setValueAtTime(gain, start);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      source.connect(filter).connect(envelope).connect(master);
      source.start(start);
      source.stop(start + duration + 0.05);
    };

    return {
      unlock,
      eat: () => {
        tone({ type: 'square', from: 520, to: 980, duration: 0.09, gain: 0.32 });
        tone({ type: 'triangle', from: 1240, to: 1760, duration: 0.12, gain: 0.18, delay: 0.05 });
      },
      death: () => {
        tone({ type: 'sawtooth', from: 320, to: 60, duration: 0.55, gain: 0.35 });
        tone({ type: 'square', from: 180, to: 40, duration: 0.4, gain: 0.22, delay: 0.06 });
        noise({ duration: 0.45, gain: 0.3, cutoff: 1800 });
      },
      start: () => {
        tone({ type: 'triangle', from: 440, to: 660, duration: 0.08, gain: 0.24 });
        tone({ type: 'triangle', from: 660, to: 990, duration: 0.1, gain: 0.22, delay: 0.08 });
      },
      toggleMute: () => {
        muted = !muted;
        unlock();
        return muted;
      },
      isMuted: () => muted
    };
  })();

  const haptic = (pattern) => {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  };

  /* ------------------------------------------------------------------
   * Estado do jogo
   * ------------------------------------------------------------------ */
  const game = {
    state: STATE.IDLE,
    snake: [],
    previousSnake: [],
    direction: { x: 1, y: 0 },
    queuedDirections: [],
    food: null,
    score: 0,
    foodsEaten: 0,
    highScore: 0,
    stepMs: CONFIG.baseStepMs,
    accumulator: 0,
    lastTimestamp: 0
  };

  const particles = [];
  const shake = { remainingMs: 0 };

  let frameId = null;

  /* ------------------------------------------------------------------
   * Utilidades
   * ------------------------------------------------------------------ */
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const randomRange = (min, max) => min + Math.random() * (max - min);

  const readHighScore = () => {
    try {
      const value = Number.parseInt(localStorage.getItem(CONFIG.storageKey) ?? '0', 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  };

  const writeHighScore = (value) => {
    try {
      localStorage.setItem(CONFIG.storageKey, String(value));
    } catch {
      /* Armazenamento indisponível: o recorde fica apenas em memória. */
    }
  };

  /* ------------------------------------------------------------------
   * Partículas
   * ------------------------------------------------------------------ */
  const burst = (cell, { count, hue, speed, life, size }) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + randomRange(-0.22, 0.22);
      const velocity = randomRange(speed * 0.45, speed);
      particles.push({
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0,
        maxLife: randomRange(life * 0.6, life),
        size: randomRange(size * 0.55, size),
        hue: hue + randomRange(-14, 14)
      });
    }
  };

  const updateParticles = (deltaSeconds) => {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life += deltaSeconds;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * deltaSeconds;
      p.y += p.vy * deltaSeconds;
      p.vx -= p.vx * 3.4 * deltaSeconds;
      p.vy -= p.vy * 3.4 * deltaSeconds;
    }
  };

  const drawParticles = () => {
    const cell = canvas.width / CONFIG.columns;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.fillStyle = `hsla(${p.hue} 100% 66% / ${t.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x * cell, p.y * cell, p.size * cell * t, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  /* ------------------------------------------------------------------
   * Lógica
   * ------------------------------------------------------------------ */
  const resetGame = () => {
    const centerX = Math.floor(CONFIG.columns / 2);
    const centerY = Math.floor(CONFIG.rows / 2);

    game.snake = [
      { x: centerX - 1, y: centerY },
      { x: centerX - 2, y: centerY },
      { x: centerX - 3, y: centerY }
    ];
    game.previousSnake = game.snake.map((segment) => ({ ...segment }));
    game.direction = { x: 1, y: 0 };
    game.queuedDirections = [];
    game.score = 0;
    game.foodsEaten = 0;
    game.stepMs = CONFIG.baseStepMs;
    game.accumulator = 0;
    game.food = spawnFood();
    particles.length = 0;
    shake.remainingMs = 0;
    updateHud();
  };

  const spawnFood = () => {
    const occupied = new Set(game.snake.map((segment) => `${segment.x}:${segment.y}`));
    const freeCells = [];

    for (let y = 0; y < CONFIG.rows; y += 1) {
      for (let x = 0; x < CONFIG.columns; x += 1) {
        if (!occupied.has(`${x}:${y}`)) freeCells.push({ x, y });
      }
    }

    if (freeCells.length === 0) return null;
    return freeCells[Math.floor(Math.random() * freeCells.length)];
  };

  const isOutOfBounds = ({ x, y }) =>
    x < 0 || y < 0 || x >= CONFIG.columns || y >= CONFIG.rows;

  const hitsSnakeBody = (cell, eatsFood) => {
    // Sem comer, a cauda avança e a última célula deixa de ser obstáculo.
    const limit = eatsFood ? game.snake.length : game.snake.length - 1;
    for (let i = 0; i < limit; i += 1) {
      if (game.snake[i].x === cell.x && game.snake[i].y === cell.y) return true;
    }
    return false;
  };

  const queueDirection = (next) => {
    const reference =
      game.queuedDirections.length > 0
        ? game.queuedDirections[game.queuedDirections.length - 1]
        : game.direction;

    const isReversal = next.x === -reference.x && next.y === -reference.y;
    const isSame = next.x === reference.x && next.y === reference.y;
    if (isReversal || isSame || game.queuedDirections.length >= 2) return;

    game.queuedDirections.push(next);
  };

  const step = () => {
    if (game.queuedDirections.length > 0) {
      game.direction = game.queuedDirections.shift();
    }

    const head = game.snake[0];
    const next = { x: head.x + game.direction.x, y: head.y + game.direction.y };
    const eatsFood = Boolean(game.food) && next.x === game.food.x && next.y === game.food.y;

    if (isOutOfBounds(next) || hitsSnakeBody(next, eatsFood)) {
      endGame();
      return;
    }

    game.previousSnake = game.snake.map((segment) => ({ ...segment }));
    game.snake.unshift(next);

    if (eatsFood) {
      const consumedAt = { ...next };
      game.score += CONFIG.pointsPerFood;
      game.foodsEaten += 1;
      game.stepMs = Math.max(
        CONFIG.minStepMs,
        CONFIG.baseStepMs - game.foodsEaten * CONFIG.stepReductionPerFood
      );
      game.food = spawnFood();

      burst(consumedAt, { count: 18, hue: 330, speed: 9, life: 0.55, size: 0.16 });
      Sound.eat();
      haptic(12);
      updateHud();
    } else {
      game.snake.pop();
    }
  };

  /* ------------------------------------------------------------------
   * Estados / interface
   * ------------------------------------------------------------------ */
  const updateHud = () => {
    UI.score.textContent = String(game.score);
    UI.highScore.textContent = String(game.highScore);
    const speedFactor = CONFIG.baseStepMs / game.stepMs;
    UI.speed.textContent = `${speedFactor.toFixed(1)}×`;
  };

  const setOverlay = (mode) => {
    if (mode === 'hidden') {
      UI.overlay.classList.add('is-hidden');
      UI.overlay.hidden = true;
      return;
    }

    UI.overlay.hidden = false;
    UI.overlayTitle.classList.toggle('overlay__title--danger', mode === 'gameOver');
    UI.startBtn.hidden = mode !== 'idle';
    UI.restartBtn.hidden = mode !== 'gameOver';
    UI.overlayScore.hidden = mode !== 'gameOver';

    if (mode === 'idle') {
      UI.overlayTitle.textContent = 'Neon Snake';
      UI.overlayText.textContent =
        'Deslize o dedo na tela para pilotar a cobra (setas também funcionam). Cada fruta aumenta seu tamanho e a velocidade.';
    } else {
      const record = game.score >= game.highScore && game.score > 0 ? '<em>Novo recorde!</em>' : '';
      UI.overlayTitle.textContent = 'Game Over';
      UI.overlayText.textContent = 'A cobra colidiu. Toque na tela para jogar de novo.';
      UI.overlayScore.innerHTML = `Pontuação final: <strong>${game.score}</strong>${record}`;
    }

    requestAnimationFrame(() => UI.overlay.classList.remove('is-hidden'));
  };

  const startGame = () => {
    resetGame();
    game.state = STATE.RUNNING;
    setOverlay('hidden');
    updateHud();
    Sound.unlock();
    Sound.start();
  };

  const endGame = () => {
    game.state = STATE.GAME_OVER;
    game.accumulator = 0;

    if (game.score > game.highScore) {
      game.highScore = game.score;
      writeHighScore(game.highScore);
    }

    burst(game.snake[0], { count: 26, hue: 158, speed: 12, life: 0.75, size: 0.2 });
    shake.remainingMs = CONFIG.shakeDurationMs;
    Sound.death();
    haptic([30, 40, 60]);

    updateHud();
    setOverlay('gameOver');
  };

  /* ------------------------------------------------------------------
   * Renderização
   * ------------------------------------------------------------------ */
  const fitCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssSize = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
    const size = Math.max(1, Math.round(cssSize * dpr));

    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
  };

  const roundedRect = (x, y, width, height, radius) => {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  };

  const drawBackground = () => {
    const { width, height } = canvas;
    const cell = width / CONFIG.columns;

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#080f20');
    gradient.addColorStop(1, '#03060e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = Math.max(1, cell * 0.03);
    ctx.strokeStyle = 'rgba(94, 234, 255, 0.06)';
    ctx.beginPath();
    for (let i = 1; i < CONFIG.columns; i += 1) {
      const p = Math.round(i * cell) + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, height);
      ctx.moveTo(0, p);
      ctx.lineTo(width, p);
    }
    ctx.stroke();
  };

  const drawFood = (time) => {
    if (!game.food) return;

    const cell = canvas.width / CONFIG.columns;
    const pulse = (Math.sin(time / 260) + 1) / 2;
    const radius = cell * (0.26 + pulse * 0.09);
    const cx = (game.food.x + 0.5) * cell;
    const cy = (game.food.y + 0.5) * cell;

    const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 3.2);
    halo.addColorStop(0, 'rgba(255, 77, 157, 0.38)');
    halo.addColorStop(1, 'rgba(255, 77, 157, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor = 'rgba(255, 77, 157, 0.9)';
    ctx.shadowBlur = cell * 0.9;
    ctx.fillStyle = '#ff5fa8';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.28, cy - radius * 0.3, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  };

  const getRenderedSegments = (alpha) => {
    return game.snake.map((segment, index) => {
      const from = index === 0
        ? (game.previousSnake[0] ?? segment)
        : (game.previousSnake[index - 1] ?? segment);

      return {
        x: lerp(from.x, segment.x, alpha),
        y: lerp(from.y, segment.y, alpha)
      };
    });
  };

  const drawSnake = (alpha) => {
    const cell = canvas.width / CONFIG.columns;
    const segments = getRenderedSegments(alpha);
    if (segments.length === 0) return;

    const inset = cell * 0.08;
    const radius = cell * 0.32;
    const isRunning = game.state === STATE.RUNNING;

    ctx.save();
    ctx.shadowColor = isRunning ? 'rgba(69, 255, 176, 0.55)' : 'rgba(69, 255, 176, 0.28)';
    ctx.shadowBlur = cell * (isRunning ? 0.85 : 0.5);

    for (let i = segments.length - 1; i >= 1; i -= 1) {
      const t = i / segments.length;
      const size = cell * (0.9 - t * 0.16);
      const offset = (cell - size) / 2;
      ctx.fillStyle = `hsl(${156 + t * 26} 100% ${58 - t * 16}%)`;
      roundedRect(
        segments[i].x * cell + offset + inset,
        segments[i].y * cell + offset + inset,
        size - inset * 2,
        size - inset * 2,
        radius
      );
      ctx.fill();
    }

    const head = segments[0];
    ctx.fillStyle = '#7dffd0';
    roundedRect(head.x * cell + inset, head.y * cell + inset, cell - inset * 2, cell - inset * 2, radius * 1.15);
    ctx.fill();
    ctx.restore();

    drawEyes(head, cell);
  };

  const drawEyes = (head, cell) => {
    const { x: dx, y: dy } = game.direction;
    const forward = cell * 0.2;
    const lateral = cell * 0.17;
    const eyeRadius = cell * 0.085;

    ctx.fillStyle = '#04120c';
    for (const sign of [-1, 1]) {
      const cx = (head.x + 0.5) * cell + dx * forward + (dy !== 0 ? sign * lateral : 0);
      const cy = (head.y + 0.5) * cell + dy * forward + (dx !== 0 ? sign * lateral : 0);
      ctx.beginPath();
      ctx.arc(cx, cy, eyeRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawVignette = () => {
    const { width, height } = canvas;
    const gradient = ctx.createRadialGradient(
      width / 2, height / 2, Math.min(width, height) * 0.28,
      width / 2, height / 2, Math.max(width, height) * 0.72
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  };

  const render = (alpha, time, deltaMs) => {
    fitCanvas();
    ctx.save();

    if (shake.remainingMs > 0) {
      const intensity = (shake.remainingMs / CONFIG.shakeDurationMs) * canvas.width * 0.018;
      shake.remainingMs = Math.max(0, shake.remainingMs - deltaMs);
      ctx.translate(randomRange(-intensity, intensity), randomRange(-intensity, intensity));
    }

    drawBackground();
    drawFood(time);
    drawParticles();
    drawSnake(alpha);
    ctx.restore();

    drawVignette();
  };

  /* ------------------------------------------------------------------
   * Loop — única instância de requestAnimationFrame
   * ------------------------------------------------------------------ */
  const frame = (timestamp) => {
    frameId = requestAnimationFrame(frame);

    if (game.lastTimestamp === 0) game.lastTimestamp = timestamp;
    let delta = timestamp - game.lastTimestamp;
    game.lastTimestamp = timestamp;
    if (delta > CONFIG.maxFrameDelta) delta = CONFIG.maxFrameDelta;

    if (game.state === STATE.RUNNING) {
      game.accumulator += delta;
      while (game.accumulator >= game.stepMs) {
        game.accumulator -= game.stepMs;
        step();
        if (game.state !== STATE.RUNNING) {
          game.accumulator = 0;
          break;
        }
      }
    }

    updateParticles(Math.min(delta, CONFIG.maxFrameDelta) / 1000);
    const alpha = game.state === STATE.RUNNING ? clamp01(game.accumulator / game.stepMs) : 1;
    render(alpha, timestamp, delta);
  };

  const startLoop = () => {
    if (frameId !== null) cancelAnimationFrame(frameId);
    game.lastTimestamp = 0;
    frameId = requestAnimationFrame(frame);
  };

  /* ------------------------------------------------------------------
   * Entrada — teclado
   * ------------------------------------------------------------------ */
  const syncSoundButton = () => {
    const muted = Sound.isMuted();
    UI.soundBtn.textContent = muted ? 'Som Off' : 'Som On';
    UI.soundBtn.setAttribute('aria-pressed', String(!muted));
  };

  const isGameplayKey = (code) =>
    code === 'Enter' || code === 'Escape' || code === 'KeyM' || code in DIRECTIONS;

  const handleKeyDown = (event) => {
    if (!isGameplayKey(event.code)) return;
    event.preventDefault();

    if (event.code === 'Enter') {
      if (game.state !== STATE.RUNNING) startGame();
      return;
    }
    if (event.code === 'Escape') {
      startGame();
      return;
    }
    if (event.code === 'KeyM') {
      Sound.toggleMute();
      syncSoundButton();
      return;
    }
    if (game.state !== STATE.RUNNING) return;
    queueDirection(DIRECTIONS[event.code]);
  };

  /* ------------------------------------------------------------------
   * Entrada — toque (swipe para dirigir, toque para iniciar)
   * ------------------------------------------------------------------ */
  let activeTouch = null;

  const isButtonTarget = (target) => target instanceof Element && Boolean(target.closest('button'));

  const handleTouchStart = (event) => {
    if (event.touches.length !== 1 || isButtonTarget(event.target)) {
      activeTouch = null;
      return;
    }

    Sound.unlock();
    const touch = event.touches[0];
    activeTouch = {
      startX: touch.clientX,
      startY: touch.clientY,
      originX: touch.clientX,
      originY: touch.clientY,
      startTime: performance.now(),
      swiped: false
    };
  };

  const handleTouchMove = (event) => {
    if (!activeTouch) return;
    event.preventDefault();

    const touch = event.touches[0];
    const dx = touch.clientX - activeTouch.originX;
    const dy = touch.clientY - activeTouch.originY;

    if (Math.abs(dx) < CONFIG.swipeThresholdPx && Math.abs(dy) < CONFIG.swipeThresholdPx) return;

    const direction = Math.abs(dx) > Math.abs(dy)
      ? { x: Math.sign(dx), y: 0 }
      : { x: 0, y: Math.sign(dy) };

    if (game.state !== STATE.RUNNING) startGame();
    queueDirection(direction);

    // Reposiciona a origem para permitir curvas consecutivas com o mesmo toque.
    activeTouch.originX = touch.clientX;
    activeTouch.originY = touch.clientY;
    activeTouch.swiped = true;
  };

  const handleTouchEnd = (event) => {
    if (!activeTouch) return;
    const touch = event.changedTouches[0];
    const distance = Math.hypot(touch.clientX - activeTouch.startX, touch.clientY - activeTouch.startY);
    const elapsed = performance.now() - activeTouch.startTime;
    const isTap = !activeTouch.swiped && distance < CONFIG.tapSlopPx && elapsed < CONFIG.tapMaxMs;

    if (isTap && game.state !== STATE.RUNNING) startGame();
    activeTouch = null;
  };

  const handleTouchCancel = () => {
    activeTouch = null;
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      game.accumulator = 0;
      game.lastTimestamp = 0;
      activeTouch = null;
    }
  };

  /* ------------------------------------------------------------------
   * Bindings — registrados uma única vez
   * ------------------------------------------------------------------ */
  const bindEvents = () => {
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    UI.startBtn.addEventListener('click', startGame);
    UI.restartBtn.addEventListener('click', startGame);
    UI.soundBtn.addEventListener('click', () => {
      Sound.toggleMute();
      syncSoundButton();
    });
    UI.stage.addEventListener('touchstart', handleTouchStart, { passive: true });
    UI.stage.addEventListener('touchmove', handleTouchMove, { passive: false });
    UI.stage.addEventListener('touchend', handleTouchEnd);
    UI.stage.addEventListener('touchcancel', handleTouchCancel);
    window.addEventListener('resize', fitCanvas);
    window.addEventListener('orientationchange', fitCanvas);
  };

  /* ------------------------------------------------------------------
   * Bootstrap
   * ------------------------------------------------------------------ */
  const init = () => {
    game.highScore = readHighScore();
    resetGame();
    bindEvents();
    fitCanvas();
    setOverlay('idle');
    updateHud();
    syncSoundButton();
    startLoop();
  };

  init();
})();
