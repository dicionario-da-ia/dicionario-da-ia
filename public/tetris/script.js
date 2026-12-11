(function () {
  'use strict';

  /* ==================== Parâmetros ajustáveis ==================== */
  var COLS = 10;
  var ROWS = 20;
  var LINES_PER_LEVEL = 10;
  var LOCK_DELAY = 500;
  var MAX_LOCK_RESETS = 15;
  var SOFT_DROP_INTERVAL = 35;
  var CLEAR_DURATION = 200;      // apenas visual
  var LOCK_FLASH_DURATION = 120; // apenas visual
  var DAS = 165;
  var ARR = 45;
  var STORAGE_KEY = 'tetris.arcade.recorde';
  var LINE_SCORE = [0, 100, 300, 500, 800];

  var COLORS = {
    I: '#2fe6ff',
    J: '#4d7cff',
    L: '#ff9f2e',
    O: '#ffe14d',
    S: '#3ef08a',
    T: '#c46bff',
    Z: '#ff5470'
  };

  var SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    O: [[1, 1], [1, 1]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
  };

  var TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
  var KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, -2]];

  /* ==================== Utilidades ==================== */
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

  function copyMatrix(matrix) {
    return matrix.map(function (row) { return row.slice(); });
  }

  function rotateMatrix(matrix, direction) {
    var n = matrix.length;
    var out = [];
    for (var r = 0; r < n; r++) { out.push(new Array(n).fill(0)); }
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (direction > 0) { out[x][n - 1 - y] = matrix[y][x]; }
        else { out[n - 1 - x][y] = matrix[y][x]; }
      }
    }
    return out;
  }

  function eachCell(piece, cb) {
    for (var r = 0; r < piece.matrix.length; r++) {
      for (var c = 0; c < piece.matrix.length; c++) {
        if (piece.matrix[r][c]) { cb(piece.x + c, piece.y + r); }
      }
    }
  }

  function createBoard() {
    var board = [];
    for (var y = 0; y < ROWS; y++) { board.push(new Array(COLS).fill(null)); }
    return board;
  }

  /* ==================== Elementos de interface ==================== */
  var dom = {
    board: document.getElementById('board'),
    preview: document.getElementById('preview'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayText: document.getElementById('overlay-text'),
    overlayStats: document.getElementById('overlay-stats'),
    overlayHint: document.getElementById('overlay-hint'),
    overlayButton: document.getElementById('overlay-button'),
    btnStart: document.getElementById('btnStart'),
    btnPause: document.getElementById('btnPause'),
    btnResume: document.getElementById('btnResume'),
    btnRestart: document.getElementById('btnRestart'),
    score: document.getElementById('score'),
    highScore: document.getElementById('highScore'),
    level: document.getElementById('level'),
    lines: document.getElementById('lines'),
    levelProgress: document.getElementById('levelProgress'),
    progressBar: document.getElementById('progressBar'),
    status: document.getElementById('status'),
    toast: document.getElementById('tetrisToast'),
    touch: document.querySelector('.touch')
  };

  var boardCtx = dom.board.getContext('2d');
  var previewCtx = dom.preview.getContext('2d');

  var reduceMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener: function () {} };

  var cellSize = 28;
  var dpr = 1;
  var previewKey = null;

  /* ==================== Estado ==================== */
  var state = {
    phase: 'idle',
    board: createBoard(),
    bag: [],
    nextQueue: [],
    active: null,
    score: 0,
    lines: 0,
    level: 1,
    highScore: 0,
    gravityAcc: 0,
    lockTimer: 0,
    lockResets: 0,
    clearing: null,
    flash: null
  };

  var input = { left: false, right: false, down: false, das: 0, arr: 0 };
  var lastTime = 0;

  /* ==================== Recorde ==================== */
  function loadHighScore() {
    try {
      var parsed = parseInt(window.localStorage.getItem(STORAGE_KEY), 10);
      return (isFinite(parsed) && parsed >= 0) ? parsed : 0;
    } catch (err) { return 0; }
  }

  function saveHighScore(value) {
    try { window.localStorage.setItem(STORAGE_KEY, String(value)); }
    catch (err) { /* recorde apenas em memória */ }
  }

  function updateRecord() {
    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
    }
  }

  /* ==================== Saco de sete ==================== */
  function refillBag(bag) {
    var pool = TYPES.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    for (var k = 0; k < pool.length; k++) { bag.push(pool[k]); }
  }

  function takeType() {
    if (state.bag.length < 7) { refillBag(state.bag); }
    return state.bag.shift();
  }

  function ensureNextQueue() {
    while (state.nextQueue.length < 5) { state.nextQueue.push(takeType()); }
  }

  function createPiece(type) {
    var matrix = copyMatrix(SHAPES[type]);
    var size = matrix.length;
    return {
      type: type,
      matrix: matrix,
      size: size,
      x: Math.floor((COLS - size) / 2),
      y: type === 'I' ? -1 : 0
    };
  }

  /* ==================== Colisão ==================== */
  function collides(piece, x, y, matrix) {
    var m = matrix || piece.matrix;
    var size = m.length;
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        if (!m[r][c]) { continue; }
        var bx = x + c;
        var by = y + r;
        if (bx < 0 || bx >= COLS || by >= ROWS) { return true; }
        if (by >= 0 && state.board[by][bx]) { return true; }
      }
    }
    return false;
  }

  function isGrounded(piece) { return collides(piece, piece.x, piece.y + 1, piece.matrix); }

  function getGhostY(piece) {
    var y = piece.y;
    var guard = 0;
    while (!collides(piece, piece.x, y + 1, piece.matrix) && guard < ROWS * 2) { y++; guard++; }
    return y;
  }

  /* ==================== Movimento e rotação ==================== */
  function moveHorizontal(dir) {
    if (state.phase !== 'running' || !state.active) { return; }
    var piece = state.active;
    var wasGrounded = isGrounded(piece);
    if (collides(piece, piece.x + dir, piece.y, piece.matrix)) { return; }
    piece.x += dir;
    if (wasGrounded && !isGrounded(piece)) { state.lockTimer = 0; }
  }

  function rotatePiece(direction) {
    if (state.phase !== 'running' || !state.active) { return; }
    var piece = state.active;
    if (piece.type === 'O') { return; }

    var rotated = rotateMatrix(piece.matrix, direction);
    var wasGrounded = isGrounded(piece);

    for (var i = 0; i < KICKS.length; i++) {
      var nx = piece.x + KICKS[i][0];
      var ny = piece.y + KICKS[i][1];
      if (!collides(piece, nx, ny, rotated)) {
        piece.matrix = rotated;
        piece.x = nx;
        piece.y = ny;
        if (wasGrounded) { renewLockDelay(); }
        return;
      }
    }
  }

  function stepDown() {
    var piece = state.active;
    if (!piece) { return false; }
    if (!collides(piece, piece.x, piece.y + 1, piece.matrix)) { piece.y += 1; return true; }
    return false;
  }

  function renewLockDelay() {
    if (state.lockResets >= MAX_LOCK_RESETS) { return; }
    state.lockResets += 1;
    state.lockTimer = 0;
  }

  /* ==================== Pontuação ==================== */
  function addScore(points) {
    if (points <= 0) { return; }
    state.score += points;
    updateRecord();
  }

  function softDropStep() {
    if (state.phase !== 'running' || !state.active) { return; }
    if (stepDown()) { addScore(1); }
    state.gravityAcc = 0;
    if (isGrounded(state.active)) { renewLockDelay(); }
  }

  function hardDrop() {
    if (state.phase !== 'running' || !state.active) { return; }
    var piece = state.active;
    var distance = 0;
    while (!collides(piece, piece.x, piece.y + 1, piece.matrix) && distance < ROWS * 2) {
      piece.y += 1;
      distance++;
    }
    if (distance > 0) { addScore(distance * 2); }
    lockPiece();
  }

  function gravityInterval() {
    return Math.max(80, 800 * Math.pow(0.85, state.level - 1));
  }

  /* ==================== Fixação e eliminação ==================== */
  function lockPiece() {
    var piece = state.active;
    if (!piece) { return; }

    var rowsUsed = [];
    eachCell(piece, function (x, y) {
      if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
        state.board[y][x] = piece.type;
        if (rowsUsed.indexOf(y) === -1) { rowsUsed.push(y); }
      }
    });

    state.active = null;
    state.gravityAcc = 0;
    state.lockTimer = 0;

    if (!reduceMotionQuery.matches && rowsUsed.length) {
      state.flash = { rows: rowsUsed, elapsed: 0 };
    }

    resolveLines();
  }

  function resolveLines() {
    var full = [];
    for (var y = 0; y < ROWS; y++) {
      var isFull = true;
      for (var x = 0; x < COLS; x++) {
        if (!state.board[y][x]) { isFull = false; break; }
      }
      if (isFull) { full.push(y); }
    }

    if (!full.length) { spawnPiece(); return; }

    if (state.clearing) { state.clearing = null; }
    applyClear(full);

    if (reduceMotionQuery.matches) { spawnPiece(); return; }

    var cells = [];
    full.forEach(function (row) {
      for (var c = 0; c < COLS; c++) { cells.push({ x: c, y: row }); }
    });
    state.clearing = { cells: cells, elapsed: 0 }; // só animação

    spawnPiece();
  }

  function applyClear(rows) {
    var rowSet = {};
    rows.forEach(function (r) { rowSet[r] = true; });

    var kept = state.board.filter(function (_, index) { return !rowSet[index]; });
    while (kept.length < ROWS) { kept.unshift(new Array(COLS).fill(null)); }
    state.board = kept;

    var count = clamp(rows.length, 0, 4);
    addScore(LINE_SCORE[count] * state.level);

    var before = state.lines;
    state.lines += count;
    state.level = Math.floor(state.lines / LINES_PER_LEVEL) + 1;

    if (before < state.level && count === 4) { showTetrisToast(); }
  }

  function showTetrisToast() {
    if (!dom.toast) { return; }
    dom.toast.hidden = false;
    dom.toast.style.animation = 'none';
    void dom.toast.offsetWidth;
    dom.toast.style.animation = '';
    window.setTimeout(function () { dom.toast.hidden = true; }, reduceMotionQuery.matches ? 200 : 1200);
  }

  function spawnPiece() {
    ensureNextQueue();
    var piece = createPiece(state.nextQueue.shift());
    ensureNextQueue();

    state.active = piece;
    state.gravityAcc = 0;
    state.lockTimer = 0;
    state.lockResets = 0;
    renderPreview(true);

    if (collides(piece, piece.x, piece.y, piece.matrix)) { endGame(); }
  }

  /* ==================== Estados ==================== */
  /* ==================== Estados ==================== */
  function setPhase(phase) {
    state.phase = phase;
    syncUi();
  }

  function clearInput() {
    input.left = false;
    input.right = false;
    input.down = false;
    input.das = 0;
    input.arr = 0;
    var pressed = document.querySelectorAll('.touch-btn.is-pressed');
    for (var i = 0; i < pressed.length; i++) { pressed[i].classList.remove('is-pressed'); }
  }

  function startNewGame() {
    resetGame();
    setPhase('running');
    spawnPiece();
    updateHud();
  }

  function startGame() {
    if (state.phase === 'running' || state.phase === 'paused') { return; }
    startNewGame();
  }

  function restartGame() {
    clearInput();
    startNewGame();
  }


  function startGame() {
    if (state.phase === 'running' || state.phase === 'paused') { return; }
    resetGame();
    setPhase('running');
    spawnPiece();
    updateHud();
  }

  function pauseGame() {
    if (state.phase !== 'running') { return; }
    clearInput();
    setPhase('paused');
  }

  function resumeGame() {
    if (state.phase !== 'paused') { return; }
    setPhase('running');
  }

  function endGame() {
    clearInput();
    updateRecord();
    setPhase('gameOver');
  }

  function resetGame() {
    state.board = createBoard();
    state.bag = [];
    state.nextQueue = [];
    refillBag(state.bag);
    ensureNextQueue();
    state.active = null;
    state.score = 0;
    state.lines = 0;
    state.level = 1;
    state.gravityAcc = 0;
    state.lockTimer = 0;
    state.lockResets = 0;
    state.clearing = null;
    state.flash = null;
    clearInput();
    if (dom.toast) { dom.toast.hidden = true; }
    updateHud();
    renderPreview(true);
  }

  /* ==================== Interface ==================== */
  function updateHud() {
    dom.score.textContent = String(state.score);
    dom.highScore.textContent = String(state.highScore);
    dom.level.textContent = String(state.level);
    dom.lines.textContent = String(state.lines);

    var inLevel = state.lines % LINES_PER_LEVEL;
    dom.levelProgress.textContent = inLevel + '/' + LINES_PER_LEVEL;
    dom.progressBar.style.width = (inLevel / LINES_PER_LEVEL * 100) + '%';
  }

  function syncUi() {
    var phase = state.phase;

    dom.btnStart.disabled = !(phase === 'idle' || phase === 'gameOver');
    dom.btnPause.disabled = phase !== 'running';
    dom.btnResume.disabled = phase !== 'paused';
    dom.btnRestart.disabled = phase === 'idle';

    dom.overlay.hidden = phase === 'running';
    dom.overlayStats.hidden = true;
    dom.overlayHint.hidden = true;

    if (phase === 'idle') {
      dom.overlayTitle.textContent = 'Tetris';
      dom.overlayText.textContent = 'Complete linhas horizontais para eliminá-las e subir de nível.';
      dom.overlayButton.textContent = 'Iniciar jogo';
      dom.status.textContent = 'Pressione Enter ou Iniciar jogo.';
    } else if (phase === 'paused') {
      dom.overlayTitle.textContent = 'Partida pausada';
      dom.overlayText.textContent = 'Gravidade e prazo de fixação congelados.';
      dom.overlayButton.textContent = 'Continuar';
      dom.status.textContent = 'Jogo pausado. Pressione P ou Continuar.';
    } else if (phase === 'gameOver') {
      dom.overlayTitle.textContent = 'Fim de jogo';
      dom.overlayText.textContent = 'A próxima peça não coube no topo do tabuleiro.';
      dom.overlayStats.hidden = false;
      dom.overlayStats.textContent = 'Pontuação final: ' + state.score + ' · Recorde: ' + state.highScore;
      dom.overlayButton.textContent = 'Reiniciar';
      dom.overlayHint.hidden = false;
      dom.status.textContent = 'Fim de jogo. Esc inicia outra partida.';
    } else {
      dom.status.textContent = 'Em jogo. Setas movem, X gira, Z gira ao contrário, Espaço derruba.';
    }

    syncTouchVisibility();
  }

  function syncTouchVisibility() {
    var coarse = false;
    try {
      coarse = window.matchMedia('(pointer: coarse)').matches ||
               'ontouchstart' in window ||
               (navigator.maxTouchPoints || 0) > 0;
    } catch (err) { coarse = false; }
    if (dom.touch) { dom.touch.setAttribute('data-visible', coarse ? 'true' : 'false'); }
  }

  /* ==================== Renderização ==================== */
  function shade(hex, amount) {
    var value = parseInt(hex.slice(1), 16);
    var r = (value >> 16) & 255;
    var g = (value >> 8) & 255;
    var b = value & 255;
    if (amount >= 0) {
      r += (255 - r) * amount; g += (255 - g) * amount; b += (255 - b) * amount;
    } else {
      var k = 1 + amount;
      r *= k; g *= k; b *= k;
    }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  function drawBlock(ctx, px, py, size, color, opts) {
    opts = opts || {};
    var pad = Math.max(1, Math.round(size * 0.07));
    var x = px + pad;
    var y = py + pad;
    var w = size - pad * 2;

    ctx.save();
    if (opts.ghost) {
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(x, y, w, w);
      ctx.strokeStyle = color;
      ctx.globalAlpha = .85;
      ctx.lineWidth = Math.max(1, size * 0.07);
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
      ctx.restore();
      return;
    }

    ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = opts.glow ? size * 0.55 : 0;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, w);
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillRect(x, y, w, Math.max(1, w * 0.18));
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(x, y + w - Math.max(1, w * 0.16), w, Math.max(1, w * 0.16));

    ctx.strokeStyle = shade(color, -0.45);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
    ctx.restore();
  }

  function render() {
    var ctx = boardCtx;
    var size = cellSize;
    var w = COLS * size;
    var h = ROWS * size;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#080d20');
    bg.addColorStop(1, '#04060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(120,200,255,.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var cx = 1; cx < COLS; cx++) {
      ctx.moveTo(cx * size + 0.5, 0);
      ctx.lineTo(cx * size + 0.5, h);
    }
    for (var cy = 1; cy < ROWS; cy++) {
      ctx.moveTo(0, cy * size + 0.5);
      ctx.lineTo(w, cy * size + 0.5);
    }
    ctx.stroke();

    var flashRows = {};
    if (state.flash) {
      for (var f = 0; f < state.flash.rows.length; f++) { flashRows[state.flash.rows[f]] = true; }
    }

    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var type = state.board[y][x];
        if (!type) { continue; }
        var alpha = 1;
        if (flashRows[y]) { alpha = 0.55 + 0.45 * Math.abs(Math.sin(state.flash.elapsed / 26)); }
        drawBlock(ctx, x * size, y * size, size, COLORS[type], { alpha: alpha, glow: !!flashRows[y] });
      }
    }

    if (state.clearing) {
      var progress = clamp(state.clearing.elapsed / CLEAR_DURATION, 0, 1);
      var pulse = reduceMotionQuery.matches ? 1 : (0.5 + 0.5 * Math.sin(state.clearing.elapsed / 24));
      ctx.save();
      ctx.globalAlpha = (1 - progress) * pulse;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (var i = 0; i < state.clearing.cells.length; i++) {
        var cell = state.clearing.cells[i];
        ctx.fillRect(cell.x * size, cell.y * size, size, size);
      }
      ctx.restore();
    }

    var piece = state.active;
    if (piece) {
      var ghostY = getGhostY(piece);
      eachCell(piece, function (x, y) {
        if (y >= 0) { drawBlock(ctx, x * size, y * size, size, COLORS[piece.type], { ghost: true }); }
      });
      eachCell(piece, function (x, y) {
        if (y >= 0 && y < ROWS) {
          drawBlock(ctx, x * size, y * size, size, COLORS[piece.type], { glow: true });
        }
      });
    }
  }

  function renderPreview(force) {
    var type = state.nextQueue[0] || null;
    var rect = dom.preview.getBoundingClientRect();
    var cssW = Math.max(60, Math.round(rect.width));
    var cssH = Math.max(40, Math.round(rect.height));

    var key = type + '|' + cssW + 'x' + cssH + '|' + dpr;
    if (!force && key === previewKey) { return; }
    previewKey = key;

    if (dom.preview.width !== Math.round(cssW * dpr) || dom.preview.height !== Math.round(cssH * dpr)) {
      dom.preview.width = Math.round(cssW * dpr);
      dom.preview.height = Math.round(cssH * dpr);
    }

    var ctx = previewCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (!type) { return; }

    var matrix = SHAPES[type];
    var minR = matrix.length, maxR = -1, minC = matrix.length, maxC = -1;
    for (var r = 0; r < matrix.length; r++) {
      for (var c = 0; c < matrix.length; c++) {
        if (matrix[r][c]) {
          if (r < minR) { minR = r; }
          if (r > maxR) { maxR = r; }
          if (c < minC) { minC = c; }
          if (c > maxC) { maxC = c; }
        }
      }
    }

    var cols = maxC - minC + 1;
    var rows = maxR - minR + 1;
    var size = clamp(Math.floor(Math.min((cssW - 16) / cols, (cssH - 16) / rows)), 8, 22);
    var offsetX = Math.round((cssW - cols * size) / 2);
    var offsetY = Math.round((cssH - rows * size) / 2);

    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        if (matrix[minR + y][minC + x]) {
          drawBlock(ctx, offsetX + x * size, offsetY + y * size, size, COLORS[type], { glow: true });
        }
      }
    }
  }

  function resizeCanvases() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    var availableWidth = Math.max(160, dom.board.parentElement.clientWidth - 20);
    var availableHeight = Math.max(240, window.innerHeight - 260);
    cellSize = clamp(Math.floor(Math.min(availableWidth / COLS, availableHeight / ROWS)), 12, 38);

    document.documentElement.style.setProperty('--cell', cellSize + 'px');

    dom.board.width = Math.round(COLS * cellSize * dpr);
    dom.board.height = Math.round(ROWS * cellSize * dpr);
    dom.board.style.width = (COLS * cellSize) + 'px';
    dom.board.style.height = (ROWS * cellSize) + 'px';

    renderPreview(true);
    render();
  }

  /* ==================== Entrada ==================== */
  var GAME_KEYS = {
    ArrowLeft: true, ArrowRight: true, ArrowUp: true, ArrowDown: true,
    Space: true, KeyX: true, KeyZ: true, KeyP: true, Escape: true, Enter: true
  };

  function onKeyDown(event) {
    var code = event.code;
    if (!GAME_KEYS[code]) { return; }
    if (event.ctrlKey || event.metaKey || event.altKey) { return; }
    if (code !== 'Enter' || state.phase === 'running') { event.preventDefault(); }
    if (code === 'KeyR') { if (!event.repeat) { restartGame(); } return; }

    if (code === 'Escape') { if (!event.repeat) { startGame(); } return; }

    if (code === 'KeyP') {
      if (event.repeat) { return; }
      if (state.phase === 'running') { pauseGame(); }
      else if (state.phase === 'paused') { resumeGame(); }
      return;
    }

    if (code === 'Enter') {
      if (event.repeat) { return; }
      if (state.phase === 'idle' || state.phase === 'gameOver') { startGame(); }
      else if (state.phase === 'paused') { resumeGame(); }
      return;
    }

    if (state.phase !== 'running') { return; }

    if (code === 'ArrowLeft') {
      input.left = true; input.das = 0; input.arr = 0;
      if (!event.repeat) { moveHorizontal(-1); }
      return;
    }
    if (code === 'ArrowRight') {
      input.right = true; input.das = 0; input.arr = 0;
      if (!event.repeat) { moveHorizontal(1); }
      return;
    }
    if (code === 'ArrowDown') {
      input.down = true;
      if (!event.repeat) { softDropStep(); }
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyX') { if (!event.repeat) { rotatePiece(1); } return; }
    if (code === 'KeyZ') { if (!event.repeat) { rotatePiece(-1); } return; }
    if (code === 'Space') { if (!event.repeat) { hardDrop(); } return; }
  }

  function onKeyUp(event) {
    var code = event.code;
    if (code === 'ArrowLeft') { input.left = false; input.das = 0; }
    else if (code === 'ArrowRight') { input.right = false; input.das = 0; }
    else if (code === 'ArrowDown') { input.down = false; }
  }

  function releaseAll() {
    clearInput();
    if (state.phase === 'running') { pauseGame(); }
  }

  function bindTouchButtons() {
    var buttons = dom.touch ? dom.touch.querySelectorAll('.touch-btn') : [];
    Array.prototype.forEach.call(buttons, function (button) {
      var action = button.getAttribute('data-touch');

      var press = function (event) {
        event.preventDefault();
        button.classList.add('is-pressed');
        if (button.setPointerCapture && event.pointerId !== undefined) {
          try { button.setPointerCapture(event.pointerId); } catch (err) { /* ignora */ }
        }
        handleTouchAction(action, true);
      };

      var release = function (event) {
        if (event) { event.preventDefault(); }
        button.classList.remove('is-pressed');
        handleTouchAction(action, false);
      };

      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('contextmenu', function (event) { event.preventDefault(); });

      button.addEventListener('touchstart', function (event) {
        if (window.PointerEvent) { return; }
        event.preventDefault();
        button.classList.add('is-pressed');
        handleTouchAction(action, true);
      }, { passive: false });
      button.addEventListener('touchend', function (event) {
        if (window.PointerEvent) { return; }
        event.preventDefault();
        button.classList.remove('is-pressed');
        handleTouchAction(action, false);
      }, { passive: false });
      button.addEventListener('touchcancel', function () {
        if (window.PointerEvent) { return; }
        button.classList.remove('is-pressed');
        handleTouchAction(action, false);
      });
    });
  }

  function handleTouchAction(action, isDown) {
    if (action === 'drop') { if (isDown) { hardDrop(); } return; }
    if (action === 'cw') { if (isDown) { rotatePiece(1); } return; }
    if (action === 'ccw') { if (isDown) { rotatePiece(-1); } return; }

    if (state.phase !== 'running') { return; }

    if (action === 'left') {
      input.left = isDown; input.das = 0; input.arr = 0;
      if (isDown) { moveHorizontal(-1); }
    } else if (action === 'right') {
      input.right = isDown; input.das = 0; input.arr = 0;
      if (isDown) { moveHorizontal(1); }
    } else if (action === 'down') {
      input.down = isDown;
      if (isDown) { softDropStep(); }
    }
  }

  /* ==================== Ciclo principal ==================== */
  function handleAutoRepeat(dt) {
    var direction = input.left && !input.right ? -1 : (input.right && !input.left ? 1 : 0);
    if (!direction || !state.active) { input.das = 0; input.arr = 0; return; }

    input.das += dt;
    if (input.das < DAS) { return; }

    input.arr += dt;
    while (input.arr >= ARR) {
      input.arr -= ARR;
      if (collides(state.active, state.active.x + direction, state.active.y, state.active.matrix)) { break; }
      moveHorizontal(direction);
    }
  }

  function update(dt) {
    if (state.flash) {
      state.flash.elapsed += dt;
      if (state.flash.elapsed >= LOCK_FLASH_DURATION) { state.flash = null; }
    }

    if (state.clearing) {
      state.clearing.elapsed += dt;
      if (state.clearing.elapsed >= CLEAR_DURATION) { state.clearing = null; }
    }

    if (state.phase !== 'running' || !state.active) { return; }

    handleAutoRepeat(dt);

    var piece = state.active;
    var interval = input.down ? SOFT_DROP_INTERVAL : gravityInterval();

    state.gravityAcc += dt;
    var guard = 0;
    while (state.gravityAcc >= interval && guard < ROWS * 2) {
      if (collides(piece, piece.x, piece.y + 1, piece.matrix)) { state.gravityAcc = 0; break; }
      piece.y += 1;
      state.gravityAcc -= interval;
      guard++;
      if (input.down) { addScore(1); }
    }

    if (isGrounded(piece)) {
      state.lockTimer += dt;
      if (state.lockTimer >= LOCK_DELAY) { lockPiece(); }
    } else {
      state.lockTimer = 0;
    }
  }

  function frame(timestamp) {
    if (!lastTime) { lastTime = timestamp; }
    var dt = timestamp - lastTime;
    lastTime = timestamp;
    if (dt > 250) { dt = 250; }

    update(dt);
    render();
    renderPreview(false);
    window.requestAnimationFrame(frame);
  }

  /* ==================== Inicialização ==================== */
  function init() {
    state.highScore = loadHighScore();

    resetGame();
    setPhase('idle');

    dom.btnStart.addEventListener('click', function () { startGame(); });
    dom.btnPause.addEventListener('click', function () { pauseGame(); });
    dom.btnResume.addEventListener('click', function () { resumeGame(); });
    dom.btnRestart.addEventListener('click', function () { restartGame(); });
    dom.overlayButton.addEventListener('click', function () {
      if (state.phase === 'paused') { resumeGame(); } else { startGame(); }
    });

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { releaseAll(); } });

    window.addEventListener('resize', resizeCanvases);
    window.addEventListener('orientationchange', resizeCanvases);
    if (reduceMotionQuery.addEventListener) { reduceMotionQuery.addEventListener('change', render); }

    bindTouchButtons();
    resizeCanvases();
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
