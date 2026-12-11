(function () {
  'use strict';

  /* ==========================================================================
     1. Configuração
     ========================================================================== */
  const CONFIG = Object.freeze({
    grid: { columns: 21, rows: 21 },
    startLength: 3,
    baseStepMs: 145,
    minStepMs: 72,
    stepReductionPerFood: 2.6,
    pointsPerFood: 10,
    maxDeltaMs: 250,
    maxParticles: 180,
    swipeThresholdPx: 24,
    storageKey: 'neon-snake:high-score'
  });

  const STATE = Object.freeze({ IDLE: 'idle', RUNNING: 'running', GAME_OVER: 'gameOver' });

  const DIRECTIONS = Object.freeze({
    up: { name: 'up', x: 0, y: -1 },
    down: { name: 'down', x: 0, y: 1 },
    left: { name: 'left', x: -1, y: 0 },
    right: { name: 'right', x: 1, y: 0 }
  });

  const KEY_TO_DIRECTION = Object.freeze({
    ArrowUp: DIRECTIONS.up,
    ArrowDown: DIRECTIONS.down,
    ArrowLeft: DIRECTIONS.left,
    ArrowRight: DIRECTIONS.right,
    w: DIRECTIONS.up,
    s: DIRECTIONS.down,
    a: DIRECTIONS.left,
    d: DIRECTIONS.right
  });

  const PALETTE = Object.freeze({
    head: [154, 255, 205],
    tail: [46, 196, 255],
    bodyGlow: 'rgba(92, 255, 157, 0.30)',
    boardTop: '#0a1226',
    boardBottom: '#05070f',
    gridLine: 'rgba(96, 214, 255, 0.07)',
    edge: 'rgba(92, 255, 157, 0.16)',
    vignette: 'rgba(0, 0, 0, 0.42)',
    foodCore: '#ffd9ef',
    foodMid: '#ff2fa0',
    foodOuter: 'rgba(255, 47, 160, 0)',
    foodRing: 'rgba(255, 130, 200, 0.45)',
    eye: '#04101f'
  });

  const STATE_LABELS = Object.freeze({ idle: 'Aguardando', running: 'Em jogo', gameOver: 'Fim de jogo' });

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================================
     2. Elementos do DOM
     ========================================================================== */
  const elements = {
    board: document.getElementById('board'),
    canvas: document.getElementById('game-canvas'),
    score: document.getElementById('score'),
    highScore: document.getElementById('high-score'),
    level: document.getElementById('level'),
    state: document.getElementById('state'),
    finalScore: document.getElementById('final-score'),
    recordBadge: document.getElementById('record-badge'),
    btnStart: document.getElementById('btn-start'),
    btnStartAlt: document.getElementById('btn-start-2'),
    btnRestart: document.getElementById('btn-restart'),
    btnRestartAlt: document.getElementById('btn-restart-2')
  };

  const context = elements.canvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas 2D indisponível neste navegador.');
  }

  /* ==========================================================================
     3. Persistência do recorde
     ========================================================================== */
  const highScoreStorage = {
    read() {
      try {
        const raw = window.localStorage.getItem(CONFIG.storageKey);
        const parsed = Number.parseInt(raw, 10);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      } catch (error) {
        return 0;
      }
    },
    write(value) {
      try {
        window.localStorage.setItem(CONFIG.storageKey, String(value));
      } catch (error) {
        /* Armazenamento indisponível (modo privado/bloqueado): jogo segue funcionando. */
      }
    }
  };

  /* ==========================================================================
     4. Estado do jogo
     ========================================================================== */
  const game = {
    state: STATE.IDLE,
    snake: [],
    previousSnake: [],
    direction: DIRECTIONS.right,
    directionQueue: [],
    food: null,
    score: 0,
    highScore: highScoreStorage.read(),
    stepMs: CONFIG.baseStepMs,
    foodsEaten: 0
  };

  const view = { cellSize: 0, boardSize: 0 };
  const particles = [];

  const timing = { lastTimestamp: 0, accumulator: 0, animationFrameId: null };
  let lastHud = { score: null, highScore: null, level: null, state: null };

  /* ==========================================================================
     5. Utilidades matemáticas e de desenho
     ========================================================================== */
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (from, to, amount) => from + (to - from) * amount;

  const randomInt = (maxExclusive) => {
    if (maxExclusive <= 0) return 0;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buffer = new Uint32Array(1);
      crypto.getRandomValues(buffer);
      return buffer[0] % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  };

  const mixColor = (from, to, amount) => {
    const r = Math.round(lerp(from[0], to[0], amount));
    const g = Math.round(lerp(from[1], to[1], amount));
    const b = Math.round(lerp(from[2], to[2], amount));
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  };

  function roundedRectPath(target, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    target.beginPath();
    target.moveTo(x + r, y);
    target.arcTo(x + width, y, x + width, y + height, r);
    target.arcTo(x + width, y + height, x, y + height, r);
    target.arcTo(x, y + height, x, y, r);
    target.arcTo(x, y, x + width, y, r);
    target.closePath();
  }

  /* ==========================================================================
     6. Layout responsivo do canvas
     ========================================================================== */
  function resizeCanvas() {
    const rect = elements.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const devicePixelRatio = clamp(window.devicePixelRatio || 1, 1, 2);
    const width = Math.round(rect.width * devicePixelRatio);
    const height = Math.round(rect.height * devicePixelRatio);

    if (elements.canvas.width !== width || elements.canvas.height !== height) {
      elements.canvas.width = width;
      elements.canvas.height = height;
    }

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    view.boardSize = Math.min(rect.width, rect.height);
    view.cellSize = view.boardSize / CONFIG.grid.columns;
  }

  /* ==========================================================================
     7. HUD
     ========================================================================== */
  function bump(element) {
    if (prefersReducedMotion) return;
    element.classList.remove('is-bumped');
    void element.offsetWidth; /* reinicia a animação CSS */
    element.classList.add('is-bumped');
  }

  function renderHud(force) {
    const level = Math.floor((CONFIG.baseStepMs - game.stepMs) / CONFIG.stepReductionPerFood) + 1;

    if (force || game.score !== lastHud.score) {
      elements.score.value = String(game.score);
      lastHud.score = game.score;
    }
    if (force || game.highScore !== lastHud.highScore) {
      elements.highScore.value = String(game.highScore);
      lastHud.highScore = game.highScore;
    }
    if (force || level !== lastHud.level) {
      elements.level.value = String(level);
      lastHud.level = level;
    }
    if (force || game.state !== lastHud.state) {
      elements.state.value = STATE_LABELS[game.state];
      lastHud.state = game.state;
    }
  }

  /* ==========================================================================
     8. Ciclo de vida dos estados
     ========================================================================== */
  function setState(nextState) {
    game.state = nextState;
    elements.board.dataset.state = nextState;
    renderHud(false);
  }

  function resetGame() {
    const centerX = Math.floor(CONFIG.grid.columns / 2);
    const centerY = Math.floor(CONFIG.grid.rows / 2);

    game.snake = [];
    for (let offset = 0; offset < CONFIG.startLength; offset += 1) {
      game.snake.push({ x: centerX - offset, y: centerY });
    }

    game.previousSnake = game.snake.map(function (segment) { return { x: segment.x, y: segment.y }; });
    game.direction = DIRECTIONS.right;
    game.directionQueue = [];
    game.score = 0;
    game.foodsEaten = 0;
    game.stepMs = CONFIG.baseStepMs;
    game.food = spawnFood();

    particles.length = 0;
    timing.accumulator = 0;
    timing.lastTimestamp = 0;

    elements.recordBadge.hidden = true;
    renderHud(true);
  }

  function startGame() {
    resetGame();
    setState(STATE.RUNNING);
    startLoop();
  }

  function endGame(reason) {
    if (game.state !== STATE.RUNNING) return;

    setState(STATE.GAME_OVER);
    spawnBurst(game.snake[0], reason === 'win' ? PALETTE.foodCore : [255, 120, 180], 26);

    const isNewRecord = game.score > game.highScore;
    if (isNewRecord) {
      game.highScore = game.score;
      highScoreStorage.write(game.highScore);
    }

    elements.finalScore.value = String(game.score);
    elements.recordBadge.hidden = !isNewRecord;
    renderHud(true);

    if (!prefersReducedMotion) {
      elements.board.classList.add('is-shaking');
      elements.board.addEventListener('animationend', function handler() {
        elements.board.classList.remove('is-shaking');
        elements.board.removeEventListener('animationend', handler);
      });
    }
  }

  /* ==========================================================================
     9. Lógica do jogo
     ========================================================================== */
  function isInsideGrid(cell) {
    return cell.x >= 0 && cell.x < CONFIG.grid.columns && cell.y >= 0 && cell.y < CONFIG.grid.rows;
  }

  function isOccupied(cell) {
    return game.snake.some(function (segment) { return segment.x === cell.x && segment.y === cell.y; });
  }

  function spawnFood() {
    const freeCells = [];
    for (let y = 0; y < CONFIG.grid.rows; y += 1) {
      for (let x = 0; x < CONFIG.grid.columns; x += 1) {
        if (!isOccupied({ x: x, y: y })) freeCells.push({ x: x, y: y });
      }
    }
    if (freeCells.length === 0) return null;
    return freeCells[randomInt(freeCells.length)];
  }

  function queueDirection(direction) {
    if (!direction || game.state !== STATE.RUNNING) return;

    const reference = game.directionQueue.length > 0
      ? game.directionQueue[game.directionQueue.length - 1]
      : game.direction;

    /* Bloqueia reversão instantânea e entradas repetidas. */
    if (direction.x === -reference.x && direction.y === -reference.y) return;
    if (direction.x === reference.x && direction.y === reference.y) return;
    if (game.directionQueue.length >= 2) return;

    game.directionQueue.push(direction);
  }

  function step() {
    if (game.directionQueue.length > 0) {
      game.direction = game.directionQueue.shift();
    }

    const head = game.snake[0];
    const next = { x: head.x + game.direction.x, y: head.y + game.direction.y };

    if (!isInsideGrid(next)) {
      endGame('wall');
      return;
    }

    const willGrow = Boolean(game.food) && next.x === game.food.x && next.y === game.food.y;

    /* Sem crescimento a cauda abandona a célula atual, então ela não conta como colisão. */
    const selfCollision = game.snake.some(function (segment, index) {
      if (!willGrow && index === game.snake.length - 1) return false;
      return segment.x === next.x && segment.y === next.y;
    });

    if (selfCollision) {
      endGame('self');
      return;
    }

    game.previousSnake = game.snake.map(function (segment) { return { x: segment.x, y: segment.y }; });
    game.snake.unshift(next);

    if (willGrow) {
      game.score += CONFIG.pointsPerFood;
      game.foodsEaten += 1;
      game.stepMs = Math.max(CONFIG.minStepMs, CONFIG.baseStepMs - game.foodsEaten * CONFIG.stepReductionPerFood);
      spawnFoodBurst(game.food);
      game.food = spawnFood();
      renderHud(false);
      bump(elements.score);
      if (game.food === null) endGame('win');
    } else {
      game.snake.pop();
    }
  }

  /* ==========================================================================
     10. Loop principal (uma única instância de requestAnimationFrame)
     ========================================================================== */
  function loop(timestamp) {
    timing.animationFrameId = window.requestAnimationFrame(loop);

    if (timing.lastTimestamp === 0) {
      timing.lastTimestamp = timestamp;
      render(timestamp, 1);
      return;
    }

    const deltaMs = clamp(timestamp - timing.lastTimestamp, 0, CONFIG.maxDeltaMs);
    timing.lastTimestamp = timestamp;

    if (game.state === STATE.RUNNING) {
      timing.accumulator += deltaMs;
      let guard = 0;
      while (game.state === STATE.RUNNING && timing.accumulator >= game.stepMs && guard < 5) {
        timing.accumulator -= game.stepMs;
        guard += 1;
        step();
      }
      if (game.state !== STATE.RUNNING) timing.accumulator = 0;
    }

    render(timestamp, deltaMs);
  }

  function startLoop() {
    if (timing.animationFrameId !== null) return;
    timing.lastTimestamp = 0;
    timing.animationFrameId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (timing.animationFrameId === null) return;
    window.cancelAnimationFrame(timing.animationFrameId);
    timing.animationFrameId = null;
  }

  /* ==========================================================================
     11. Partículas
     ========================================================================== */
  function spawnParticles(cell, count, color) {
    for (let i = 0; i < count && particles.length < CONFIG.maxParticles; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = view.cellSize * (1.6 + Math.random() * 3.2);
      particles.push({
        x: (cell.x + 0.5) * view.cellSize,
        y: (cell.y + 0.5) * view.cellSize,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 320 + Math.random() * 380,
        maxLife: 700,
        size: view.cellSize * (0.08 + Math.random() * 0.1),
        color: color
      });
    }
  }

  const spawnBurst = (cell, color, count) => spawnParticles(cell, count, color);
  const spawnFoodBurst = (cell) => spawnParticles(cell, 14, PALETTE.foodMid);

  function updateParticles(deltaMs) {
    const seconds = deltaMs / 1000;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= deltaMs;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * seconds;
      particle.y += particle.vy * seconds;
      particle.vx *= 0.96;
      particle.vy *= 0.96;
    }
  }

  function drawParticles(target) {
    if (particles.length === 0) return;
    target.save();
    target.globalCompositeOperation = 'lighter';
    for (const particle of particles) {
      const ratio = clamp(particle.life / particle.maxLife, 0, 1);
      target.globalAlpha = ratio;
      target.fillStyle = particle.color;
      target.beginPath();
      target.arc(particle.x, particle.y, particle.size * (0.5 + ratio), 0, Math.PI * 2);
      target.fill();
    }
    target.restore();
  }

  /* ==========================================================================
     12. Renderização
     ========================================================================== */
  function drawBackground(target) {
    const size = view.boardSize;
    const cell = view.cellSize;

    const gradient = target.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, PALETTE.boardTop);
    gradient.addColorStop(1, PALETTE.boardBottom);
    target.fillStyle = gradient;
    target.fillRect(0, 0, size, size);

    target.beginPath();
    for (let column = 1; column < CONFIG.grid.columns; column += 1) {
      const offset = Math.round(column * cell) + 0.5;
      target.moveTo(offset, 0);
      target.lineTo(offset, size);
    }
    for (let row = 1; row < CONFIG.grid.rows; row += 1) {
      const offset = Math.round(row * cell) + 0.5;
      target.moveTo(0, offset);
      target.lineTo(size, offset);
    }
    target.strokeStyle = PALETTE.gridLine;
    target.lineWidth = 1;
    target.stroke();
  }

  function drawFood(target, time) {
    if (!game.food) return;

    const pulse = prefersReducedMotion ? 1 : 1 + Math.sin(time / 260) * 0.12;
    const cell = view.cellSize;
    const centerX = (game.food.x + 0.5) * cell;
    const centerY = (game.food.y + 0.5) * cell;
    const radius = cell * 0.32 * pulse;

    const halo = target.createRadialGradient(centerX, centerY, radius * 0.4, centerX, centerY, radius * 2.6);
    halo.addColorStop(0, 'rgba(255, 47, 160, 0.35)');
    halo.addColorStop(1, PALETTE.foodOuter);
    target.fillStyle = halo;
    target.beginPath();
    target.arc(centerX, centerY, radius * 2.6, 0, Math.PI * 2);
    target.fill();

    const body = target.createRadialGradient(
      centerX - radius * 0.3, centerY - radius * 0.35, radius * 0.15,
      centerX, centerY, radius
    );
    body.addColorStop(0, PALETTE.foodCore);
    body.addColorStop(0.55, PALETTE.foodMid);
    body.addColorStop(1, '#b4116b');

    target.save();
    target.shadowColor = PALETTE.foodMid;
    target.shadowBlur = cell * 0.7;
    target.fillStyle = body;
    target.beginPath();
    target.arc(centerX, centerY, radius, 0, Math.PI * 2);
    target.fill();
    target.restore();

    target.strokeStyle = PALETTE.foodRing;
    target.lineWidth = Math.max(1, cell * 0.05);
    target.beginPath();
    target.arc(centerX, centerY, radius * (1.35 + (1 - pulse) * 0.8), 0, Math.PI * 2);
    target.stroke();
  }

  function getRenderPoints(alpha) {
    const points = [];
    for (let i = 0; i < game.snake.length; i += 1) {
      const to = game.snake[i];
      const from = game.previousSnake[i] || game.previousSnake[game.previousSnake.length - 1] || to;
      points.push({
        x: (lerp(from.x, to.x, alpha) + 0.5) * view.cellSize,
        y: (lerp(from.y, to.y, alpha) + 0.5) * view.cellSize
      });
    }
    return points;
  }

  function drawSnake(target, points) {
    const cell = view.cellSize;
    const thickness = cell * 0.76;

    if (points.length === 1) {
      points = [points[0], { x: points[0].x + 0.01, y: points[0].y }];
    }

    target.save();
    target.lineCap = 'round';
    target.lineJoin = 'round';

    /* Halo: caminho completo com brilho. */
    target.beginPath();
    target.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) target.lineTo(points[i].x, points[i].y);
    target.strokeStyle = PALETTE.bodyGlow;
    target.lineWidth = thickness;
    target.shadowColor = 'rgba(92, 255, 157, 0.55)';
    target.shadowBlur = cell * 0.9;
    target.stroke();
    target.shadowBlur = 0;

    /* Corpo com gradiente cabeça -> cauda. */
    for (let i = 0; i < points.length - 1; i += 1) {
      const amount = points.length > 2 ? i / (points.length - 2) : 0;
      target.strokeStyle = mixColor(PALETTE.head, PALETTE.tail, clamp(amount, 0, 1));
      target.lineWidth = thickness * (1 - 0.18 * clamp(amount, 0, 1));
      target.beginPath();
      target.moveTo(points[i].x, points[i].y);
      target.lineTo(points[i + 1].x, points[i + 1].y);
      target.stroke();
    }

    /* Olhos da cabeça. */
    const head = points[0];
    const eyeOffset = thickness * 0.2;
    const eyeRadius = Math.max(1.2, thickness * 0.12);
    const perpendicular = { x: -game.direction.y, y: game.direction.x };
    const forward = { x: game.direction.x * cell * 0.12, y: game.direction.y * cell * 0.12 };

    target.fillStyle = PALETTE.eye;
    for (const side of [-1, 1]) {
      target.beginPath();
      target.arc(
        head.x + forward.x + perpendicular.x * eyeOffset * side,
        head.y + forward.y + perpendicular.y * eyeOffset * side,
        eyeRadius, 0, Math.PI * 2
      );
      target.fill();
    }

    target.restore();
  }

  function drawFrame(target) {
    target.strokeStyle = PALETTE.edge;
    target.lineWidth = 2;
    roundedRectPath(target, 1, 1, view.boardSize - 2, view.boardSize - 2, Math.min(16, view.cellSize));
    target.stroke();
  }

  function render(timestamp, deltaMs) {
    if (view.cellSize <= 0) return;

    const alpha = game.state === STATE.RUNNING ? clamp(timing.accumulator / game.stepMs, 0, 1) : 1;

    context.clearRect(0, 0, view.boardSize, view.boardSize);
    drawBackground(context);
    drawFood(context, timestamp);
    drawSnake(context, getRenderPoints(alpha));
    updateParticles(deltaMs);
    drawParticles(context);
    drawFrame(context);
  }

  /* ==========================================================================
     13. Entrada (teclado, botões e gestos)
     ========================================================================== */
  function handleKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key === 'Enter') {
      if (game.state !== STATE.RUNNING) {
        event.preventDefault(); /* evita o clique duplicado no botão focado */
        startGame();
      }
      return;
    }

    if (key === 'Escape') {
      event.preventDefault();
      startGame();
      return;
    }

    const direction = KEY_TO_DIRECTION[key];
    if (!direction) return;

    event.preventDefault(); /* impede o scroll da página com as setas */
    queueDirection(direction);
  }

  let swipeStart = null;

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swipeStart = { x: event.clientX, y: event.clientY };
  }

  function handlePointerUp(event) {
    if (!swipeStart) return;
    const deltaX = event.clientX - swipeStart.x;
    const deltaY = event.clientY - swipeStart.y;
    swipeStart = null;

    if (Math.abs(deltaX) < CONFIG.swipeThresholdPx && Math.abs(deltaY) < CONFIG.swipeThresholdPx) return;

    queueDirection(
      Math.abs(deltaX) > Math.abs(deltaY)
        ? (deltaX > 0 ? DIRECTIONS.right : DIRECTIONS.left)
        : (deltaY > 0 ? DIRECTIONS.down : DIRECTIONS.up)
    );
  }

  function bindEvents() {
    document.addEventListener('keydown', handleKeyDown);

    /* Listeners únicos, registrados uma só vez no init. */
    elements.btnStart.addEventListener('click', startGame);
    elements.btnStartAlt.addEventListener('click', startGame);
    elements.btnRestart.addEventListener('click', startGame);
    elements.btnRestartAlt.addEventListener('click', startGame);

    elements.board.addEventListener('pointerdown', handlePointerDown);
    elements.board.addEventListener('pointerup', handlePointerUp);
    elements.board.addEventListener('pointercancel', function () { swipeStart = null; });

    window.addEventListener('resize', resizeCanvas);
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(resizeCanvas).observe(elements.board);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopLoop();
      } else {
        resizeCanvas();
        renderHud(true);
        startLoop();
      }
    });
  }

  /* ==========================================================================
     14. Bootstrap
     ========================================================================== */
  function init() {
    bindEvents();
    resizeCanvas();
    resetGame();
    setState(STATE.IDLE);
    startLoop();
  }

  init();
})();
