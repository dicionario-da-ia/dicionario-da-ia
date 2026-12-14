/* =====================================================================
   Dicionário da IA
   NEBULA STRIKE — Protocolo Estelar
   Quebra-cabeça de blocos em queda com ambientação espacial.
   HTML5 Canvas + CSS3 + JavaScript puro. Sem dependências externas.
   ===================================================================== */
(function () {
  'use strict';

  /* ============================== CONSTANTES ============================== */
  var COLS = 12;
  var ROWS = 20;
  var LOCK_DELAY = 500;        // ms
  var MAX_LOCK_RESETS = 15;
  var LINE_POINTS = [0, 100, 300, 500, 800];
  var MAX_PARTICLES = 460;

  var COLORS = {
    I: '#4fe3ff', J: '#5b8cff', L: '#ffa63d',
    O: '#ffe14d', S: '#5cf2a0', T: '#c07bff', Z: '#ff5d8f'
  };
  var GHOST_COLOR = '#8ff0ff';

  /* ============================== UTILITÁRIOS ============================== */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t; }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    return {
      r: parseInt(h.substring(0, 2), 16),
      g: parseInt(h.substring(2, 4), 16),
      b: parseInt(h.substring(4, 6), 16)
    };
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  }

  /* ============================== ARMAZENAMENTO ============================== */
  var store = {
    get: function (k, d) {
      try {
        var v = window.localStorage.getItem(k);
        return v === null ? d : v;
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, String(v)); } catch (e) { /* silencioso */ }
    }
  };
  var KEYS = { best: 'nebulaStrike.best', sound: 'nebulaStrike.sound', vol: 'nebulaStrike.volume' };

  /* ============================== ÁUDIO (Web Audio API) ============================== */
  var Audio = (function () {
    var ctx = null, master = null, ok = true;
    var muted = store.get(KEYS.sound, '1') === '0';
    var volume = clamp(parseFloat(store.get(KEYS.vol, '0.3')) || 0.3, 0, 1);
    var lastPlay = {};

    function ensure() {
      if (!ok) return false;
      if (ctx) {
        if (ctx.state === 'suspended' && ctx.resume) { ctx.resume(); }
        return true;
      }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { ok = false; return false; }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : volume * 0.5;
        master.connect(ctx.destination);
      } catch (e) { ok = false; ctx = null; }
      return !!ctx;
    }

    function tone(o) {
      if (!ensure() || muted) return;
      var t0 = ctx.currentTime + (o.delay || 0);
      var dur = o.dur || 0.12;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0, t0);
      if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
      var peak = (o.gain == null ? 0.3 : o.gain);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var dest = master;
      if (o.filter) {
        var bp = ctx.createBiquadFilter();
        bp.type = 'lowpass';
        bp.frequency.value = o.filter;
        bp.connect(master);
        dest = bp;
      }
      osc.connect(g); g.connect(dest);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    }

    function noise(o) {
      if (!ensure() || muted) return;
      var t0 = ctx.currentTime + (o.delay || 0);
      var dur = o.dur || 0.25;
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) { d[i] = (Math.random() * 2 - 1) * (1 - i / len); }
      var src = ctx.createBufferSource(); src.buffer = buf;
      var bp = ctx.createBiquadFilter();
      bp.type = o.type || 'bandpass';
      bp.frequency.setValueAtTime(o.f0 || 800, t0);
      if (o.f1) bp.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t0 + dur);
      bp.Q.value = o.q || 1.2;
      var g = ctx.createGain();
      g.gain.setValueAtTime(o.gain == null ? 0.25 : o.gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }

    function throttle(key, ms) {
      var now = performance.now();
      if (lastPlay[key] && now - lastPlay[key] < ms) return false;
      lastPlay[key] = now; return true;
    }

    var api = {
      unlock: function () { ensure(); },
      isMuted: function () { return muted; },
      getVolume: function () { return volume; },
      setMuted: function (m) {
        muted = !!m;
        store.set(KEYS.sound, muted ? '0' : '1');
        if (master) master.gain.value = muted ? 0 : volume * 0.5;
      },
      setVolume: function (v) {
        volume = clamp(v, 0, 1);
        store.set(KEYS.vol, volume.toFixed(2));
        if (master && !muted) master.gain.value = volume * 0.5;
      },
      play: function (name, opt) {
        if (muted || !ensure()) return;
        switch (name) {
          case 'move':
            if (!throttle('move', 45)) return;
            tone({ type: 'square', f0: 320, f1: 260, dur: 0.05, gain: 0.10, filter: 1400 });
            break;
          case 'rotate':
            tone({ type: 'triangle', f0: 520, f1: 760, dur: 0.08, gain: 0.13 });
            break;
          case 'lock':
            tone({ type: 'sine', f0: 180, f1: 90, dur: 0.11, gain: 0.24 });
            noise({ f0: 1800, f1: 400, dur: 0.09, gain: 0.10 });
            break;
          case 'harddrop':
            noise({ f0: 2400, f1: 200, dur: 0.22, gain: 0.24 });
            tone({ type: 'sawtooth', f0: 420, f1: 60, dur: 0.2, gain: 0.16, filter: 900 });
            break;
          case 'hold':
            tone({ type: 'sine', f0: 620, f1: 980, dur: 0.1, gain: 0.15 });
            tone({ type: 'sine', f0: 980, f1: 1320, dur: 0.1, gain: 0.1, delay: 0.06 });
            break;
          case 'clear':
            var n = clamp((opt && opt.lines) || 1, 1, 4);
            noise({ f0: 3200, f1: 300, dur: 0.3, gain: 0.2 });
            for (var i = 0; i < n + 1; i++) {
              tone({ type: 'sawtooth', f0: 300 + i * 200, f1: 1200 + i * 320, dur: 0.22, gain: 0.12, delay: i * 0.045, filter: 2600 });
            }
            break;
          case 'combo':
            tone({ type: 'square', f0: 700, f1: 1500, dur: 0.16, gain: 0.12 });
            tone({ type: 'sine', f0: 1500, f1: 2200, dur: 0.18, gain: 0.08, delay: 0.08 });
            break;
          case 'level':
            [0, 0.09, 0.18, 0.27].forEach(function (d, i) {
              tone({ type: 'triangle', f0: 440 * Math.pow(1.26, i), dur: 0.22, gain: 0.13, delay: d });
            });
            noise({ f0: 400, f1: 4000, dur: 0.5, gain: 0.12 });
            break;
          case 'gameover':
            tone({ type: 'sawtooth', f0: 260, f1: 45, dur: 1.1, gain: 0.2, filter: 700 });
            noise({ f0: 900, f1: 90, dur: 1.2, gain: 0.16 });
            break;
          case 'ui':
            tone({ type: 'square', f0: 880, f1: 1180, dur: 0.06, gain: 0.10, filter: 3000 });
            break;
          case 'blast':
            if (!throttle('blast', 240)) return;
            noise({ f0: 700, f1: 120, dur: 0.3, gain: 0.07 });
            break;
          default: break;
        }
      }
    };
    return api;
  })();

  /* ============================== PEÇAS ============================== */
  var SHAPES = {
    I: ['....', 'XXXX', '....', '....'],
    J: ['X..', 'XXX', '...'],
    L: ['..X', 'XXX', '...'],
    O: ['XX', 'XX'],
    S: ['.XX', 'XX.', '...'],
    T: ['.X.', 'XXX', '...'],
    Z: ['XX.', '.XX', '...']
  };

  function parse(m) {
    var n = m.length;
    return { size: n, cells: m.map(function (row) { return row.split('').map(function (ch) { return ch === 'X' ? 1 : 0; }); }) };
  }
  function rotateCw(m) {
    var n = m.size, out = [];
    for (var r = 0; r < n; r++) {
      var line = [];
      for (var c = 0; c < n; c++) line.push(m.cells[n - 1 - c][r]);
      out.push(line);
    }
    return { size: n, cells: out };
  }
  function rotateCcw(m) {
    var n = m.size, out = [];
    for (var r = 0; r < n; r++) {
      var line = [];
      for (var c = 0; c < n; c++) line.push(m.cells[c][n - 1 - r]);
      out.push(line);
    }
    return { size: n, cells: out };
  }
  function cellsOf(m) {
    var list = [];
    for (var r = 0; r < m.size; r++) {
      for (var c = 0; c < m.size; c++) {
        if (m.cells[r][c]) list.push({ x: c, y: r });
      }
    }
    return list;
  }

  var PIECES = {};
  Object.keys(SHAPES).forEach(function (k) {
    var base = parse(SHAPES[k]);
    var rots = [base, rotateCw(base), rotateCw(rotateCw(base)), rotateCw(rotateCw(rotateCw(base)))];
    PIECES[k] = {
      id: k,
      color: COLORS[k],
      rots: rots,
      cells: rots.map(cellsOf),
      spawnX: Math.floor((COLS - base.size) / 2),
      spawnY: k === 'I' ? -1 : 0
    };
  });

  /* SRS: tabelas de "wall kick" (y já invertida para coordenadas de tela) */
  var KICK_JLSTZ = {
    '01': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '10': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '12': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '21': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '23': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '32': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '30': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '03': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
  };
  var KICK_I = {
    '01': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '10': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '12': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '21': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '23': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '32': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '30': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '03': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
  };

  function Bag() {
    this.queue = [];
  }
  Bag.prototype.refill = function () {
    var types = Object.keys(PIECES);
    for (var i = types.length - 1; i > 0; i--) {
      var j = randInt(0, i);
      var t = types[i]; types[i] = types[j]; types[j] = t;
    }
    for (var k = 0; k < types.length; k++) this.queue.push(types[k]);
  };
  Bag.prototype.next = function () {
    if (this.queue.length < 5) this.refill();
    return this.queue.shift();
  };

  /* ============================== ESTADO GLOBAL ============================== */
  var Game = {
    state: 'idle',           // idle | running | paused | gameOver
    grid: [],
    cur: null,
    hold: null,
    canHold: true,
    bag: new Bag(),
    queue: [],
    score: 0, lines: 0, level: 1, combo: -1, best: 0,
    gravityAcc: 0, lockTimer: 0, lockResets: 0, grounded: false,
    clearAnim: null,
    gameOverT: 0,
    newRecord: false,
    renderX: 0, renderRot: 0
  };

  function emptyGrid() {
    var g = new Array(ROWS), r, c;
    for (r = 0; r < ROWS; r++) { g[r] = new Array(COLS); for (c = 0; c < COLS; c++) g[r][c] = null; }
    return g;
  }

  function collides(type, rot, x, y) {
    var cells = PIECES[type].cells[rot];
    for (var i = 0; i < cells.length; i++) {
      var cx = x + cells[i].x, cy = y + cells[i].y;
      if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
      if (cy >= 0 && Game.grid[cy][cx]) return true;
    }
    return false;
  }

  function ghostY() {
    var y = Game.cur.y;
    while (!collides(Game.cur.type, Game.cur.rot, Game.cur.x, y + 1)) y++;
    return y;
  }

  /* ============================== EFEITOS ============================== */
  var Fx = {
    particles: [], cuts: [], rings: [], floaters: [], trail: [], shake: 0, quality: 1,

    reset: function () {
      this.particles.length = 0; this.cuts.length = 0; this.rings.length = 0;
      this.floaters.length = 0; this.trail.length = 0; this.shake = 0;
    },

    burst: function (x, y, color, count, power) {
      var limit = Math.floor(MAX_PARTICLES * this.quality);
      var n = Math.min(count, limit - this.particles.length);
      for (var i = 0; i < n; i++) {
        var a = rand(0, Math.PI * 2), sp = rand(0.4, 1) * power;
        this.particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - power * 0.2,
          life: 0, max: rand(320, 760), size: rand(1.6, 3.8), color: color, g: 0.00035
        });
      }
    },

    cut: function (row) { this.cuts.push({ row: row, t: 0, dur: 340 }); },
    ring: function (x, y, color) { this.rings.push({ x: x, y: y, t: 0, dur: 420, color: color }); },
    float: function (x, y, text, color) { this.floaters.push({ x: x, y: y, t: 0, dur: 900, text: text, color: color }); },
    addTrail: function (x0, y0, x1, y1) { this.trail.push({ x: x0, y: y0, x1: x1, y1: y1, t: 0, dur: 300 }); },

    update: function (dt) {
      var i, p;
      for (i = this.particles.length - 1; i >= 0; i--) {
        p = this.particles[i];
        p.life += dt;
        if (p.life >= p.max) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06;
        p.vy += p.g * dt; p.vx *= 0.995;
      }
      for (i = this.cuts.length - 1; i >= 0; i--) { this.cuts[i].t += dt; if (this.cuts[i].t > this.cuts[i].dur) this.cuts.splice(i, 1); }
      for (i = this.rings.length - 1; i >= 0; i--) { this.rings[i].t += dt; if (this.rings[i].t > this.rings[i].dur) this.rings.splice(i, 1); }
      for (i = this.floaters.length - 1; i >= 0; i--) { this.floaters[i].t += dt; if (this.floaters[i].t > this.floaters[i].dur) this.floaters.splice(i, 1); }
      for (i = this.trail.length - 1; i >= 0; i--) { this.trail[i].t += dt; if (this.trail[i].t > this.trail[i].dur) this.trail.splice(i, 1); }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 0.012);
    }
  };

  /* ============================== CENÁRIO ESPACIAL ============================== */
  var Background = {
    cv: null, ctx: null, w: 0, h: 0, dpr: 1,
    stars: [], ships: [], shots: [], neb: null, planets: [],
    hyper: 0, shipTimer: 0, shotTimer: 0, parX: 0, parY: 0, tParX: 0, tParY: 0,

    init: function (cv) {
      this.cv = cv; this.ctx = cv.getContext('2d');
      this.resize();
      var self = this;
      window.addEventListener('resize', function () { self.resize(); });
      window.addEventListener('pointermove', function (e) {
        self.tParX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 22;
        self.tParY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 14;
      }, { passive: true });
    },

    resize: function () {
      this.dpr = clamp(window.devicePixelRatio || 1, 1, 2);
      this.w = Math.max(1, window.innerWidth);
      this.h = Math.max(1, window.innerHeight);
      this.cv.width = Math.floor(this.w * this.dpr);
      this.cv.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.buildStars();
      this.buildNebula();
      this.buildPlanets();
    },

    buildStars: function () {
      var area = this.w * this.h;
      var density = Fx.quality < 0.6 ? 0.00006 : 0.00012;
      var n = clamp(Math.round(area * density), 60, 320);
      this.stars = [];
      for (var i = 0; i < n; i++) {
        var layer = i % 3;
        this.stars.push({
          x: rand(0, this.w), y: rand(0, this.h),
          r: layer === 2 ? rand(0.9, 1.9) : (layer === 1 ? rand(0.6, 1.2) : rand(0.3, 0.8)),
          sp: layer === 2 ? rand(0.012, 0.03) : (layer === 1 ? rand(0.006, 0.014) : rand(0.002, 0.006)),
          a: rand(0.25, 0.95), tw: rand(0.001, 0.004), ph: rand(0, 6.28), layer: layer
        });
      }
    },

    buildNebula: function () {
      var w = Math.max(64, Math.floor(this.w * 0.75)), h = Math.max(64, Math.floor(this.h * 0.75));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d');
      var blobs = [
        { x: 0.2, y: 0.22, r: 0.55, col: 'rgba(60,120,220,0.20)' },
        { x: 0.78, y: 0.35, r: 0.48, col: 'rgba(150,90,220,0.18)' },
        { x: 0.55, y: 0.82, r: 0.6, col: 'rgba(30,170,190,0.14)' },
        { x: 0.1, y: 0.7, r: 0.4, col: 'rgba(220,90,140,0.10)' }
      ];
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var rad = g.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, b.r * Math.max(w, h) * 0.6);
        rad.addColorStop(0, b.col);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.fillRect(0, 0, w, h);
      }
      this.neb = c;
    },

    buildPlanets: function () {
      this.planets = [
        { x: 0.82, y: 0.18, r: Math.min(this.w, this.h) * 0.11, c1: '#3f6ea8', c2: '#0b1730', ring: true },
        { x: 0.12, y: 0.86, r: Math.min(this.w, this.h) * 0.06, c1: '#8a5bbf', c2: '#160f2c', ring: false }
      ];
    },

    spawnShip: function () {
      var fromLeft = Math.random() < 0.5;
      var scale = rand(0.5, 1.15);
      var kind = randInt(0, 2); // 0 cruzador, 1 destróier, 2 caça
      this.ships.push({
        kind: kind, x: fromLeft ? -140 : this.w + 140, y: rand(this.h * 0.08, this.h * 0.9),
        vx: (fromLeft ? 1 : -1) * rand(0.02, 0.055), s: scale, dir: fromLeft ? 1 : -1,
        a: rand(0.28, 0.55)
      });
    },

    spawnShot: function () {
      var fromShip = this.ships.length > 0 && Math.random() < 0.7;
      var x = rand(this.w * 0.05, this.w * 0.95);
      var y = fromShip ? rand(this.h * 0.1, this.h * 0.9) : rand(this.h * 0.1, this.h * 0.9);
      var ang = rand(-0.9, 0.9) + (Math.random() < 0.5 ? 0 : Math.PI);
      var col = Math.random() < 0.5 ? '#ff6b8a' : '#7dff9f';
      this.shots.push({ x: x, y: y, vx: Math.cos(ang) * 0.55, vy: Math.sin(ang) * 0.55, len: rand(14, 34), life: 0, dur: rand(600, 1100), col: col });
    },

    update: function (dt) {
      var i;
      this.parX = lerp(this.parX, this.tParX, 0.04);
      this.parY = lerp(this.parY, this.tParY, 0.04);

      for (i = 0; i < this.stars.length; i++) {
        var s = this.stars[i];
        s.y += s.sp * dt * (this.hyper > 0 ? 6 : 1);
        s.ph += s.tw * dt;
        if (s.y > this.h + 4) { s.y = -4; s.x = rand(0, this.w); }
      }

      if (this.hyper > 0) this.hyper = Math.max(0, this.hyper - dt);

      this.shipTimer -= dt;
      if (this.shipTimer <= 0) { this.shipTimer = rand(6000, 15000); if (Fx.quality > 0.4) this.spawnShip(); }
      for (i = this.ships.length - 1; i >= 0; i--) {
        var sh = this.ships[i];
        sh.x += sh.vx * dt;
        if (sh.x < -220 || sh.x > this.w + 220) this.ships.splice(i, 1);
      }

      this.shotTimer -= dt;
      if (this.shotTimer <= 0) { this.shotTimer = rand(900, 3200); if (Fx.quality > 0.4) this.spawnShot(); }
      for (i = this.shots.length - 1; i >= 0; i--) {
        var b = this.shots[i];
        b.life += dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.life > b.dur) this.shots.splice(i, 1);
      }
    },

    shipPath: function (g, kind, s) {
      g.beginPath();
      if (kind === 0) { // cruzador de ataque: casco alongado com asas laterais
        g.moveTo(-46 * s, 0); g.lineTo(-16 * s, -7 * s); g.lineTo(30 * s, -5 * s);
        g.lineTo(46 * s, 0); g.lineTo(30 * s, 5 * s); g.lineTo(-16 * s, 7 * s);
      } else if (kind === 1) { // destróier estelar: navalha longa e fina
        g.moveTo(-64 * s, 0); g.lineTo(-30 * s, -5 * s); g.lineTo(56 * s, -3 * s);
        g.lineTo(70 * s, 0); g.lineTo(56 * s, 3 * s); g.lineTo(-30 * s, 5 * s);
      } else { // caça: núcleo com painéis verticais
        g.moveTo(-10 * s, -4 * s); g.lineTo(14 * s, -3 * s); g.lineTo(20 * s, 0);
        g.lineTo(14 * s, 3 * s); g.lineTo(-10 * s, 4 * s);
      }
      g.closePath();
    },

    drawShip: function (g, sh) {
      g.save();
      g.translate(sh.x, sh.y);
      g.scale(sh.dir, 1);
      g.globalAlpha = sh.a;

      if (sh.kind === 2) {
        g.fillStyle = 'rgba(120,190,255,0.16)';
        g.fillRect(-12 * sh.s, -20 * sh.s, 4 * sh.s, 40 * sh.s);
        g.strokeStyle = 'rgba(160,220,255,0.5)'; g.lineWidth = 1;
        g.strokeRect(-12 * sh.s, -20 * sh.s, 4 * sh.s, 40 * sh.s);
        g.strokeRect(-12 * sh.s, -20 * sh.s + 0, 0.01, 0.01);
        g.beginPath(); g.moveTo(-10 * sh.s, -20 * sh.s); g.lineTo(-10 * sh.s, 20 * sh.s); g.stroke();
      }
      if (sh.kind === 0) {
        g.fillStyle = 'rgba(120,180,240,0.18)';
        g.fillRect(-26 * sh.s, -18 * sh.s, 30 * sh.s, 36 * sh.s);
        g.strokeStyle = 'rgba(150,205,255,0.35)'; g.lineWidth = 1;
        g.strokeRect(-26 * sh.s, -18 * sh.s, 30 * sh.s, 36 * sh.s);
      }
      if (sh.kind === 1) {
        g.fillStyle = 'rgba(150,150,175,0.16)';
        g.fillRect(-40 * sh.s, -9 * sh.s, 60 * sh.s, 18 * sh.s);
      }

      var grad = g.createLinearGradient(-60 * sh.s, 0, 70 * sh.s, 0);
      grad.addColorStop(0, 'rgba(40,66,100,0.85)');
      grad.addColorStop(0.6, 'rgba(120,165,210,0.9)');
      grad.addColorStop(1, 'rgba(200,235,255,0.95)');
      g.fillStyle = grad;
      this.shipPath(g, sh.kind, sh.s);
      g.fill();

      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(120,220,255,0.75)';
      var ex = (sh.kind === 1 ? -66 : (sh.kind === 0 ? -48 : -12)) * sh.s;
      g.beginPath(); g.ellipse(ex, 0, 10 * sh.s, 2.4 * sh.s, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    },

    render: function (dt, dim) {
      var g = this.ctx, i;
      g.clearRect(0, 0, this.w, this.h);

      // nebula com deriva lenta
      if (this.neb && Fx.quality > 0.3) {
        var t = performance.now() * 0.00004;
        var nw = this.neb.width, nh = this.neb.height;
        g.globalAlpha = 0.85;
        g.drawImage(this.neb, (this.w - nw) / 2 + Math.sin(t) * 18 + this.parX * 0.4,
          (this.h - nh) / 2 + Math.cos(t * 0.8) * 14 + this.parY * 0.4);
        g.globalAlpha = 1;
      }

      // planetas
      for (i = 0; i < this.planets.length; i++) {
        var p = this.planets[i];
        var px = p.x * this.w + this.parX * 0.15, py = p.y * this.h + this.parY * 0.15;
        var rg = g.createRadialGradient(px - p.r * 0.35, py - p.r * 0.35, p.r * 0.1, px, py, p.r);
        rg.addColorStop(0, p.c1); rg.addColorStop(1, p.c2);
        g.globalAlpha = 0.5;
        g.fillStyle = rg;
        g.beginPath(); g.arc(px, py, p.r, 0, Math.PI * 2); g.fill();
        if (p.ring) {
          g.strokeStyle = 'rgba(160,200,255,0.22)'; g.lineWidth = 2;
          g.beginPath(); g.ellipse(px, py, p.r * 1.7, p.r * 0.42, -0.35, 0, Math.PI * 2); g.stroke();
        }
        g.globalAlpha = 1;
      }

      // estrelas
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < this.stars.length; i++) {
        var s = this.stars[i];
        var a = s.a * (0.6 + 0.4 * Math.sin(s.ph));
        var ox = this.parX * (s.layer + 1) * 0.12, oy = this.parY * (s.layer + 1) * 0.12;
        g.fillStyle = 'rgba(210,240,255,' + a.toFixed(3) + ')';
        if (this.hyper > 0) {
          var len = (1 - this.hyper / 900) * 90 + 12;
          g.fillRect(s.x + ox, s.y + oy, 1.2, len);
        } else {
          g.beginPath(); g.arc(s.x + ox, s.y + oy, s.r, 0, Math.PI * 2); g.fill();
        }
      }

      // naves
      for (i = 0; i < this.ships.length; i++) this.drawShip(g, this.ships[i]);

      // disparos
      for (i = 0; i < this.shots.length; i++) {
        var b = this.shots[i];
        var k = 1 - b.life / b.dur;
        g.strokeStyle = rgba(b.col, 0.55 * k);
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.lineTo(b.x - b.vx * b.len * 2, b.y - b.vy * b.len * 2);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';

      if (dim > 0) {
        g.fillStyle = 'rgba(2,5,12,' + (dim * 0.72).toFixed(3) + ')';
        g.fillRect(0, 0, this.w, this.h);
      }
    },

    hyperspace: function () { this.hyper = 900; }
  };

  /* ============================== DESENHO ============================== */
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function drawBlock(g, px, py, size, color, opts) {
    opts = opts || {};
    var alpha = opts.alpha == null ? 1 : opts.alpha;
    var inset = Math.max(1, size * 0.06);
    var x = px + inset, y = py + inset, w = size - inset * 2, h = size - inset * 2;
    var r = Math.max(2, size * 0.16);
    var rgbv = hexToRgb(color);

    g.save();
    g.globalAlpha = alpha;

    if (opts.glow !== false) {
      g.shadowColor = rgba(color, 0.75);
      g.shadowBlur = size * 0.5;
    }
    var lg = g.createLinearGradient(x, y, x + w * 0.4, y + h);
    lg.addColorStop(0, 'rgba(' + Math.min(255, rgbv.r + 70) + ',' + Math.min(255, rgbv.g + 70) + ',' + Math.min(255, rgbv.b + 70) + ',0.98)');
    lg.addColorStop(0.55, color);
    lg.addColorStop(1, 'rgba(' + Math.floor(rgbv.r * 0.45) + ',' + Math.floor(rgbv.g * 0.45) + ',' + Math.floor(rgbv.b * 0.5) + ',0.98)');
    g.fillStyle = lg;
    roundRect(g, x, y, w, h, r);
    g.fill();
    g.shadowBlur = 0;

    // bisel superior
    g.fillStyle = 'rgba(255,255,255,0.30)';
    roundRect(g, x + w * 0.12, y + h * 0.08, w * 0.76, h * 0.2, r * 0.6);
    g.fill();

    // núcleo luminoso
    var cg = g.createRadialGradient(x + w * 0.5, y + h * 0.58, 0, x + w * 0.5, y + h * 0.58, w * 0.5);
    cg.addColorStop(0, 'rgba(255,255,255,0.28)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cg;
    roundRect(g, x, y, w, h, r); g.fill();

    // contorno
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = Math.max(1, size * 0.035);
    roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, r);
    g.stroke();

    g.restore();
  }

  var View = {
    cv: null, ctx: null, css: { w: 360, h: 600 }, dpr: 1,
    cell: 18, offX: 0, offY: 0, bw: 216, bh: 360,
    nextCvs: [], holdCv: null, areaEl: null, wrapEl: null,

    init: function (cv) {
      this.cv = cv; this.ctx = cv.getContext('2d');
      this.nextCvs = Array.prototype.slice.call(document.querySelectorAll('[data-next]'));
      this.holdCv = document.getElementById('holdCanvas');
      // #boardArea é a área neutra: o JS nunca escrene tamanho nela,
      // então é a única fonte de medida estável (sem realimentação do ResizeObserver).
      this.areaEl = document.getElementById('boardArea') || cv.parentNode;
      this.wrapEl = document.getElementById('boardWrap');
    },

    layout: function () {
      var area = this.areaEl, wrap = this.wrapEl;
      if (!area || !wrap || !this.cv) return false;

      var box = area.getBoundingClientRect();
      var availW = box.width, availH = box.height;
      if (!(availW >= 40) || !(availH >= 40)) return false; // espaço inexistente: mantém o último layout

      var cs = getComputedStyle(wrap);
      var chromeX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
                  + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
      var chromeY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0)
                  + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);

      var wAvail = availW - chromeX, hAvail = availH - chromeY;
      if (!(wAvail >= 40) || !(hAvail >= 40)) return false;

      var cell = Math.floor(Math.min(wAvail / COLS, hAvail / ROWS));
      if (!isFinite(cell) || cell < 1) return false;
      cell = clamp(cell, 6, 96);

      this.dpr = clamp(window.devicePixelRatio || 1, 1, 2);
      var bw = cell * COLS, bh = cell * ROWS;
      var cw = Math.floor(bw * this.dpr), ch = Math.floor(bh * this.dpr);
      var changed = (cell !== this.cell) || (this.cv.width !== cw) || (this.cv.height !== ch);
      if (!changed) return false;

      this.cell = cell; this.bw = bw; this.bh = bh;
      this.offX = 0; this.offY = 0;

      wrap.style.width = (bw + chromeX) + 'px';
      wrap.style.height = (bh + chromeY) + 'px';

      this.cv.style.width = bw + 'px';
      this.cv.style.height = bh + 'px';
      this.cv.width = cw;
      this.cv.height = ch;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.syncMini();
      Touch.cell = cell;
      return true;
    },

    syncMini: function () {
      var list = this.nextCvs.concat([this.holdCv]);
      for (var i = 0; i < list.length; i++) {
        var c = list[i]; if (!c) continue;
        var r = c.getBoundingClientRect();
        var w = Math.round(r.width) || 56, h = Math.round(r.height) || 38;
        if (c.width !== Math.floor(w * this.dpr) || c.height !== Math.floor(h * this.dpr)) {
          c.width = Math.floor(w * this.dpr);
          c.height = Math.floor(h * this.dpr);
        }
        c.getContext('2d').setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        c._w = w; c._h = h;
      }
    },

    drawMini: function (canvas, typeId, dimmed) {
      if (!canvas) return;
      var g = canvas.getContext('2d');
      var w = canvas._w || 56, h = canvas._h || 38;
      g.clearRect(0, 0, w, h);
      if (!typeId) return;
      var p = PIECES[typeId];
      var cells = p.cells[0];
      var minX = 99, maxX = -99, minY = 99, maxY = -99;
      for (var i = 0; i < cells.length; i++) {
        minX = Math.min(minX, cells[i].x); maxX = Math.max(maxX, cells[i].x);
        minY = Math.min(minY, cells[i].y); maxY = Math.max(maxY, cells[i].y);
      }
      var size = Math.min((w - 8) / (maxX - minX + 1), (h - 8) / (maxY - minY + 1));
      size = Math.max(4, size);
      var ox = (w - (maxX - minX + 1) * size) / 2 - minX * size;
      var oy = (h - (maxY - minY + 1) * size) / 2 - minY * size;
      for (var j = 0; j < cells.length; j++) {
        drawBlock(g, ox + cells[j].x * size, oy + cells[j].y * size, size, p.color, { alpha: dimmed ? 0.35 : 1, glow: !dimmed });
      }
    },

    renderBoard: function (time, dt) {
      var g = this.ctx, cell = this.cell, i;
      g.clearRect(0, 0, this.bw, this.bh);

      // fundo holográfico
      var bg = g.createLinearGradient(0, 0, 0, this.bh);
      bg.addColorStop(0, 'rgba(6,16,32,0.55)');
      bg.addColorStop(1, 'rgba(3,8,18,0.75)');
      g.fillStyle = bg;
      g.fillRect(0, 0, this.bw, this.bh);

      g.save();
      if (Fx.shake > 0) {
        g.translate(rand(-Fx.shake, Fx.shake), rand(-Fx.shake, Fx.shake));
      }

      // grade
      g.strokeStyle = 'rgba(111,228,255,0.07)';
      g.lineWidth = 1;
      g.beginPath();
      for (i = 1; i < COLS; i++) { g.moveTo(i * cell + 0.5, 0); g.lineTo(i * cell + 0.5, this.bh); }
      for (i = 1; i < ROWS; i++) { g.moveTo(0, i * cell + 0.5); g.lineTo(this.bw, i * cell + 0.5); }
      g.stroke();

      // scanning line
      var scanY = ((time * 0.03) % (this.bh + 60)) - 30;
      var sg = g.createLinearGradient(0, scanY - 22, 0, scanY + 22);
      sg.addColorStop(0, 'rgba(111,228,255,0)');
      sg.addColorStop(0.5, 'rgba(111,228,255,0.06)');
      sg.addColorStop(1, 'rgba(111,228,255,0)');
      g.fillStyle = sg;
      g.fillRect(0, scanY - 22, this.bw, 44);

      // blocos fixos
      var overProg = Game.state === 'gameOver' ? clamp(Game.gameOverT / 1600, 0, 1) : 0;
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var v = Game.grid[r][c];
          if (!v) continue;
          var px = c * cell, py = r * cell;
          if (overProg > 0) {
            var delay = (ROWS - r) / ROWS * 0.6;
            var k = clamp((overProg - delay) / 0.4, 0, 1);
            g.save();
            g.translate(px + cell / 2, py + cell / 2);
            g.scale(1 - k * 0.6, 1 - k * 0.6);
            drawBlock(g, -cell / 2, -cell / 2, cell, v.color, { alpha: 1 - k });
            g.restore();
            if (k > 0 && k < 1 && Math.random() < 0.08 * Fx.quality) {
              Fx.burst(px + cell / 2, py + cell / 2, v.color, 1, 0.9);
            }
          } else {
            drawBlock(g, px, py, cell, v.color, { glow: Fx.quality > 0.4 });
          }
        }
      }

      // ghost + peça atual
      if (Game.cur && Game.state === 'running') {
        var gy = ghostY();
        var gcells = PIECES[Game.cur.type].cells[Game.cur.rot];
        g.save();
        g.globalAlpha = 0.3;
        g.strokeStyle = rgba(GHOST_COLOR, 0.85);
        g.lineWidth = Math.max(1, cell * 0.08);
        g.setLineDash([Math.max(2, cell * 0.2), Math.max(2, cell * 0.16)]);
        for (i = 0; i < gcells.length; i++) {
          var gx = (Game.cur.x + gcells[i].x) * cell, gyy = (gy + gcells[i].y) * cell;
          if (gyy + cell <= 0) continue;
          roundRect(g, gx + cell * 0.12, gyy + cell * 0.12, cell * 0.76, cell * 0.76, cell * 0.16);
          g.stroke();
        }
        g.restore();

        // interpoladores suaves
        Game.renderX = lerp(Game.renderX, Game.cur.x, 1 - Math.pow(0.001, dt / 1000));
        Game.renderRot = lerp(Game.renderRot, Game.cur.rot, 1 - Math.pow(0.0005, dt / 1000));
        var rx = Game.renderX, rr = Game.renderRot;
        for (i = 0; i < gcells.length; i++) {
          var cx = rx + gcells[i].x, cy = Game.cur.y + gcells[i].y;
          var px2 = cx * cell, py2 = cy * cell;
          if (py2 + cell <= 0) continue;
          drawBlock(g, px2, py2, cell, PIECES[Game.cur.type].color, { glow: Fx.quality > 0.4 });
        }
        // brilho de rotação sutil
        if (Math.abs(rr - Game.cur.rot) > 0.02) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = rgba(PIECES[Game.cur.type].color, 0.10);
          g.fillRect(0, 0, this.bw, this.bh);
          g.restore();
        }
      }

            // rastro de queda instantânea (uma trilha única do topo até o fundo)
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < Fx.trail.length; i++) {
        var tr = Fx.trail[i];
        var k2 = 1 - tr.t / tr.dur;
        var hgt = tr.yBottom - tr.yTop;
        if (hgt <= 0) continue;
        var lg2 = g.createLinearGradient(tr.x, tr.yTop, tr.x, tr.yBottom);
        lg2.addColorStop(0, rgba(GHOST_COLOR, 0));
        lg2.addColorStop(1, rgba(GHOST_COLOR, 0.42 * k2));
        g.fillStyle = lg2;
        g.fillRect(tr.x - cell * 0.34, tr.yTop, cell * 0.68, hgt);
      }
      g.restore();


      // cortes de sabre de luz
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < Fx.cuts.length; i++) {
        var cut = Fx.cuts[i];
        var p3 = cut.t / cut.dur;
        var wExp = easeOut(clamp(p3 * 1.6, 0, 1));
        var y3 = cut.row * cell + cell / 2;
        var halfW = this.bw / 2 * wExp;
        var alpha3 = 1 - p3;
        var grad = g.createLinearGradient(this.bw / 2 - halfW, 0, this.bw / 2 + halfW, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, 'rgba(255,255,255,' + (0.9 * alpha3).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(this.bw / 2 - halfW, y3 - cell * 0.12 * (1 - p3), halfW * 2, cell * 0.24 * (1 - p3));
        g.fillStyle = rgba(GHOST_COLOR, 0.35 * alpha3);
        g.fillRect(this.bw / 2 - halfW, y3 - cell * 0.4 * (1 - p3 * 0.5), halfW * 2, cell * 0.8 * (1 - p3 * 0.5));
      }
      g.restore();

      // partículas
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < Fx.particles.length; i++) {
        var pt = Fx.particles[i];
        var pk = 1 - pt.life / pt.max;
        g.fillStyle = rgba(pt.color, 0.85 * pk);
        g.beginPath();
        g.arc(pt.x, pt.y, pt.size * pk + 0.4, 0, Math.PI * 2);
        g.fill();
      }
      // ondas de choque
      for (i = 0; i < Fx.rings.length; i++) {
        var rg2 = Fx.rings[i];
        var rk = rg2.t / rg2.dur;
        g.strokeStyle = rgba(rg2.color, 0.5 * (1 - rk));
        g.lineWidth = 2.2 * (1 - rk) + 0.4;
        g.beginPath();
        g.arc(rg2.x, rg2.y, easeOut(rk) * cell * 3.4, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();

      // pontuação flutuante
      for (i = 0; i < Fx.floaters.length; i++) {
        var f = Fx.floaters[i];
        var fk = f.t / f.dur;
        g.save();
        g.globalAlpha = 1 - fk;
        g.fillStyle = f.color;
        g.font = '700 ' + Math.max(11, cell * 0.62) + 'px "Segoe UI", system-ui, sans-serif';
        g.textAlign = 'center';
        g.shadowColor = f.color; g.shadowBlur = 12;
        g.fillText(f.text, f.x, f.y - easeOut(fk) * cell * 1.6);
        g.restore();
      }

      g.restore();

      // moldura luminosa (sabres de luz)
      var pulse = Game.state === 'running' ? 0.5 + 0.5 * Math.sin(time * 0.002) : 0.35;
      g.save();
      g.strokeStyle = rgba(Game.state === 'gameOver' ? '#ff5d73' : GHOST_COLOR, 0.35 + pulse * 0.35);
      g.lineWidth = 2;
      g.shadowColor = rgba(Game.state === 'gameOver' ? '#ff5d73' : GHOST_COLOR, 0.8);
      g.shadowBlur = 14;
      g.strokeRect(1, 1, this.bw - 2, this.bh - 2);
      g.restore();
    }
  };

  /* ============================== INTERFACE ============================== */
  var UI = {
    el: {},
    init: function () {
      var ids = ['score', 'best', 'level', 'lines', 'combo', 'comboValue', 'bestStart',
        'finalScore', 'finalLevel', 'finalLines', 'finalBest', 'recordBadge',
        'btnStart', 'btnResume', 'btnRestart2', 'btnMenu2', 'btnAgain', 'btnMenu3',
        'btnAudio', 'btnAudio2', 'volumeRange', 'volumeRange2', 'btnPause',
        'hintDesktop', 'hintTouch', 'flash'];
      for (var i = 0; i < ids.length; i++) this.el[ids[i]] = document.getElementById(ids[i]);
    },

    syncStats: function () {
      this.el.score.textContent = fmt(Game.score);
      this.el.best.textContent = fmt(Game.best);
      this.el.level.textContent = String(Game.level);
      this.el.lines.textContent = String(Game.lines);
      var c = Math.max(0, Game.combo);
      this.el.comboValue.textContent = String(c);
      this.el.combo.classList.toggle('active', c > 0);
    },

    syncPieces: function () {
      for (var i = 0; i < View.nextCvs.length; i++) {
        View.drawMini(View.nextCvs[i], Game.queue[i], false);
      }
      View.drawMini(View.holdCv, Game.hold, !Game.canHold);
    },

    setState: function (s) {
      document.body.classList.remove('state-idle', 'state-running', 'state-paused', 'state-gameOver');
      document.body.classList.add('state-' + s);
      var bp = document.getElementById('btnPause');
      bp.setAttribute('aria-label', s === 'running' ? 'Pausar' : 'Continuar');
    },

    syncAudioUI: function () {
      var muted = Audio.isMuted();
      this.el.btnAudio.setAttribute('aria-pressed', muted ? 'false' : 'true');
      this.el.btnAudio.setAttribute('aria-label', muted ? 'Ativar sons' : 'Desativar sons');
      this.el.btnAudio2.textContent = 'Som: ' + (muted ? 'Desligado' : 'Ligado');
      var v = Math.round(Audio.getVolume() * 100);
      this.el.volumeRange.value = String(v);
      this.el.volumeRange2.value = String(v);
      if (muted) { this.el.volumeRange.value = '0'; this.el.volumeRange2.value = '0'; }
    },

    flash: function (text, amber) {
      var host = this.el.flash;
      while (host.firstChild) host.removeChild(host.firstChild);
      var d = document.createElement('div');
      d.className = 'flash-msg' + (amber ? ' amber' : '');
      d.textContent = text;
      host.appendChild(d);
      window.setTimeout(function () { if (d.parentNode === host) host.removeChild(d); }, 1000);
    },

    pulse: function () {
      var b = document.body;
      b.classList.remove('pulse');
      void b.offsetWidth;
      b.classList.add('pulse');
    },

    showResults: function () {
      this.el.finalScore.textContent = fmt(Game.score);
      this.el.finalLevel.textContent = String(Game.level);
      this.el.finalLines.textContent = String(Game.lines);
      this.el.finalBest.textContent = fmt(Game.best);
      this.el.recordBadge.classList.toggle('show', Game.newRecord);
    },

    showBestOnStart: function () {
      this.el.bestStart.textContent = fmt(Game.best);
    }
  };

  /* ============================== LÓGICA DO JOGO ============================== */
  function gravityInterval(level) {
    return Math.max(70, 900 * Math.pow(0.86, level - 1));
  }

  function resetGame() {
    Game.grid = emptyGrid();
    Game.bag = new Bag();
    Game.queue = [Game.bag.next(), Game.bag.next(), Game.bag.next()];
    Game.hold = null;
    Game.canHold = true;
    Game.score = 0; Game.lines = 0; Game.level = 1; Game.combo = -1;
    Game.gravityAcc = 0; Game.lockTimer = 0; Game.lockResets = 0; Game.grounded = false;
    Game.clearAnim = null; Game.gameOverT = 0; Game.newRecord = false;
        Game.cur = null; Game.renderX = 0; Game.renderRot = 0;
    KeyState.left = false; KeyState.right = false; KeyState.down = false;
    KeyState.dir = 0; KeyState.das = 0; KeyState.arr = 0;
    softAcc = 0;
    Touch.active = false; Touch.id = null; Touch.mode = 'none';
    Touch.consumed = false; Touch.softAcc = 0; Touch.velY = 0;
    Fx.reset();
    UI.syncStats();
    UI.syncPieces();
  }

    function spawnPiece(type) {
    var t = type || Game.queue.shift();
    Game.queue.push(Game.bag.next());
    var p = PIECES[t];
    var piece = { type: t, rot: 0, x: p.spawnX, y: p.spawnY };
    if (collides(t, 0, piece.x, piece.y)) {
      Game.cur = piece;
      gameOver();
      return;
    }
    Game.cur = piece;
    Game.gravityAcc = 0; Game.lockTimer = 0; Game.lockResets = 0; Game.grounded = false;
    Game.renderX = piece.x;
    Game.renderRot = piece.rot;
    UI.syncPieces();
  }


  function tryMove(dx, dy) {
    if (!Game.cur) return false;
    if (collides(Game.cur.type, Game.cur.rot, Game.cur.x + dx, Game.cur.y + dy)) return false;
    Game.cur.x += dx; Game.cur.y += dy;
    onPieceMoved();
    return true;
  }

  function onPieceMoved() {
    if (!isGrounded()) { Game.lockTimer = 0; }
    else if (Game.lockResets < MAX_LOCK_RESETS) { Game.lockTimer = 0; Game.lockResets++; }
  }

  function isGrounded() {
    return Game.cur ? collides(Game.cur.type, Game.cur.rot, Game.cur.x, Game.cur.y + 1) : false;
  }

  function tryRotate(dir) {
    if (!Game.cur || Game.cur.type === 'O') { Audio.play('rotate'); return; }
    var from = Game.cur.rot;
    var to = (from + (dir > 0 ? 1 : 3)) % 4;
    var table = (Game.cur.type === 'I' ? KICK_I : KICK_JLSTZ)[String(from) + String(to)] || [[0, 0]];
    for (var i = 0; i < table.length; i++) {
      var nx = Game.cur.x + table[i][0], ny = Game.cur.y + table[i][1];
      if (!collides(Game.cur.type, to, nx, ny)) {
        Game.cur.rot = to; Game.cur.x = nx; Game.cur.y = ny;
        Audio.play('rotate');
        onPieceMoved();
        return;
      }
    }
  }

  function softDrop() {
    if (!Game.cur) return;
    if (tryMove(0, 1)) { Game.score += 1; Audio.play('move'); }
    else { Game.lockTimer = LOCK_DELAY; }
    UI.syncStats();
  }

    function hardDrop() {
    if (!Game.cur || Game.state !== 'running' || Game.clearAnim) return;
    var fromY = Game.cur.y;
    var dest = ghostY();
    var dist = dest - fromY;

    if (dist > 0) {
      var cells = PIECES[Game.cur.type].cells[Game.cur.rot];
      var minX = 99, maxX = -99, minY = 99, maxY = -99;
      for (var i = 0; i < cells.length; i++) {
        if (cells[i].x < minX) minX = cells[i].x;
        if (cells[i].x > maxX) maxX = cells[i].x;
        if (cells[i].y < minY) minY = cells[i].y;
        if (cells[i].y > maxY) maxY = cells[i].y;
      }
      var cx = (Game.cur.x + (minX + maxX + 1) / 2) * View.cell;
      Fx.addTrail(cx, (fromY + minY) * View.cell, (dest + maxY + 1) * View.cell);
    }

    Game.cur.y = dest;
    Game.score += dist * 2;
    Audio.play('harddrop');
    Fx.shake = Math.min(4, 1.4 + dist * 0.12);
    lockPiece();
  }


  function doHold() {
    if (!Game.cur || !Game.canHold || Game.clearAnim) return;
    var prev = Game.hold;
    Game.hold = Game.cur.type;
    Game.canHold = false;
    Audio.play('hold');
    if (prev) spawnPiece(prev); else spawnPiece(null);
    UI.syncPieces();
  }

  function lockPiece() {
    var p = Game.cur, cells = PIECES[p.type].cells[p.rot];
    var anyVisible = false;
    for (var i = 0; i < cells.length; i++) {
      var cx = p.x + cells[i].x, cy = p.y + cells[i].y;
      if (cy < 0) continue;
      Game.grid[cy][cx] = { color: PIECES[Game.cur.type].color };
      anyVisible = true;
    }
    Game.cur = null;
    Game.canHold = true;
    Audio.play('lock');

    if (!anyVisible) { gameOver(); return; }

    var full = [];
    for (var r = 0; r < ROWS; r++) {
      var isFull = true;
      for (var c = 0; c < COLS; c++) if (!Game.grid[r][c]) { isFull = false; break; }
      if (isFull) full.push(r);
    }

    if (full.length) {
      startClear(full);
    } else {
      Game.combo = -1;
      UI.syncStats();
      spawnPiece(null);
    }
  }

  function startClear(rows) {
    Game.clearAnim = { rows: rows, t: 0, dur: 300 };
    Game.combo++;
    var combo = Game.combo;
    var level = Game.level;
    var gained = LINE_POINTS[Math.min(rows.length, 4)] * level;
    if (combo > 0) gained += 50 * combo * level;
    Game.score += gained;
    Game.lines += rows.length;

    var newLevel = Math.floor(Game.lines / 10) + 1;

    Audio.play('clear', { lines: rows.length });
    if (combo > 0) Audio.play('combo');

    var cell = View.cell;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      Fx.cut(r);
      for (var c = 0; c < COLS; c++) {
        var col = Game.grid[r][c] ? Game.grid[r][c].color : GHOST_COLOR;
        Fx.burst(c * cell + cell / 2, r * cell + cell / 2, col, Fx.quality > 0.6 ? 8 : 4, 2.2 + rows.length * 0.5);
      }
      Fx.ring(cell * COLS / 2, r * cell + cell / 2, GHOST_COLOR);
    }
    Fx.shake = Math.min(7, 1.6 + rows.length * 1.4);
    Fx.float(View.bw / 2, rows[0] * cell + cell * 0.4, '+' + fmt(gained), combo > 0 ? '#ffd166' : '#bff4ff');

    var names = ['', 'LINHA LIMPA', 'DUPLA DE IMPACTO', 'TRIPLO DE COMBATE', 'QUADRICORTE ANIQUILADO'];
    UI.flash(names[Math.min(rows.length, 4)] + (combo > 1 ? '  COMBO x' + combo : ''), rows.length >= 4);
    UI.pulse();

    UI.syncStats();
    UI.syncPieces();
  }

    function finishClear() {
    var rows = Game.clearAnim.rows.slice().sort(function (a, b) { return b - a; }); // decrescente
    for (var i = 0; i < rows.length; i++) {
      Game.grid.splice(rows[i], 1);
      Game.grid.unshift(new Array(COLS));
      for (var c = 0; c < COLS; c++) Game.grid[0][c] = null;
    }
    Game.clearAnim = null;

    var newLevel = Math.floor(Game.lines / 10) + 1;
    if (newLevel > Game.level) {
      Game.level = newLevel;
      Audio.play('level');
      Background.hyperspace();
      UI.flash('NÍVEL ' + Game.level, true);
      UI.pulse();
    }
    UI.syncStats();
    spawnPiece(null);
  }


  function gameOver() {
    if (Game.state === 'gameOver') return;
    Game.state = 'gameOver';
    Game.cur = null;
    Game.gameOverT = 0;
    Game.newRecord = Game.score > Game.best;
    if (Game.newRecord) { Game.best = Game.score; store.set(KEYS.best, Game.best); }
    Audio.play('gameover');
    UI.setState('gameOver');
    UI.syncStats();
    UI.showBestOnStart();
    window.setTimeout(function () { if (Game.state === 'gameOver') UI.showResults(); }, 520);
    Fx.shake = 5;
  }

  function startGame() {
    resetGame();
    Game.state = 'running';
    UI.setState('running');
    Audio.unlock();
    Audio.play('ui');
    spawnPiece(null);
  }

  function pauseGame() {
    if (Game.state !== 'running') return;
    Game.state = 'paused';
    UI.setState('paused');
    Audio.play('ui');
  }

  function resumeGame() {
    if (Game.state !== 'paused') return;
    Game.state = 'running';
    UI.setState('running');
    Audio.play('ui');
  }

  function togglePause() {
    if (Game.state === 'running') pauseGame();
    else if (Game.state === 'paused') resumeGame();
  }

  function goMenu() {
    resetGame();
    Game.state = 'idle';
    UI.setState('idle');
    UI.showBestOnStart();
    Audio.play('ui');
  }

  /* ============================== ENTRADA: TECLADO ============================== */
  var KeyState = { left: false, right: false, down: false, das: 0, arr: 0, dir: 0 };
  var DAS = 150, ARR = 45, SOFT = 45;
  var softAcc = 0;

  var PREVENT = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Space: 1, Enter: 1 };

  function isPlayable() { return Game.state === 'running' && !Game.clearAnim; }

  function onKeyDown(e) {
    var t = e.target;
    var tag = (t && t.tagName) ? String(t.tagName).toLowerCase() : '';
    var isRange = tag === 'input' && /range/i.test(t.type || '');
    var code = e.code;
    if (code === 'Space' || code.indexOf('Arrow') === 0) {
      if (!isRange) e.preventDefault();
    } else if (code === 'Enter' && !isRange) {
      e.preventDefault();
    }

    Audio.unlock();

    if (code === 'KeyM' && !e.repeat) { toggleMute(); return; }
    if (code === 'KeyP' && !e.repeat) { if (Game.state === 'running' || Game.state === 'paused') togglePause(); return; }
    if (code === 'Escape' && !e.repeat) { startGame(); return; }
    if (code === 'Enter' && !e.repeat && !isRange) {
      if (Game.state === 'idle' || Game.state === 'gameOver') { startGame(); return; }
      if (Game.state === 'paused') { resumeGame(); return; }
    }

    if (!isPlayable()) return;

    switch (code) {
      case 'ArrowLeft':
        if (!KeyState.left) { KeyState.left = true; KeyState.dir = -1; KeyState.das = 0; KeyState.arr = 0; tryMove(-1, 0); Audio.play('move'); }
        break;
      case 'ArrowRight':
        if (!KeyState.right) { KeyState.right = true; KeyState.dir = 1; KeyState.das = 0; KeyState.arr = 0; tryMove(1, 0); Audio.play('move'); }
        break;
      case 'ArrowDown':
        if (!KeyState.down) { KeyState.down = true; softAcc = 0; softDrop(); }
        break;
      case 'ArrowUp':
        if (!e.repeat) tryRotate(1);
        break;
      case 'KeyZ':
        if (!e.repeat) tryRotate(-1);
        break;
      case 'KeyX':
        if (!e.repeat) tryRotate(1);
        break;
      case 'Space':
        if (!e.repeat) hardDrop();
        break;
      case 'KeyC':
        if (!e.repeat) doHold();
        break;
      default: break;
    }
  }

  window.addEventListener('keydown', onKeyDown);


  window.addEventListener('keyup', function (e) {
    switch (e.code) {
      case 'ArrowLeft': KeyState.left = false; if (!KeyState.right) KeyState.dir = 0; break;
      case 'ArrowRight': KeyState.right = false; if (!KeyState.left) KeyState.dir = 0; break;
      case 'ArrowDown': KeyState.down = false; softAcc = 0; break;
      default: break;
    }
  });

  function updateKeyboardRepeat(dt) {
    if (!isPlayable()) { KeyState.dir = 0; softAcc = 0; return; }
    if (KeyState.dir !== 0) {
      KeyState.das += dt;
      if (KeyState.das >= DAS) {
        KeyState.arr += dt;
        while (KeyState.arr >= ARR) {
          KeyState.arr -= ARR;
          if (tryMove(KeyState.dir, 0)) Audio.play('move');
        }
      }
    }
    if (KeyState.down) {
      var iv = Math.min(SOFT, gravityInterval(Game.level));
      softAcc += dt;
      while (softAcc >= iv) {
        softAcc -= iv;
        if (tryMove(0, 1)) Game.score += 1;
      }
      UI.syncStats();
    }
  }

  /* ============================== ENTRADA: TOQUE ============================== */
  var Touch = {
    active: false, id: null, startX: 0, startY: 0, lastX: 0, lastY: 0,
    startT: 0, mode: 'none', consumed: false, softAcc: 0, cell: 18,
    velT: 0, velY: 0
  };

  function initTouch() {
    var cv = View.cv;
    Touch.cell = View.cell;

    cv.addEventListener('pointerdown', function (e) {
      Audio.unlock();
      if (Touch.active) return;
      if (Game.state !== 'running') return;
      Touch.active = true; Touch.id = e.pointerId;
      Touch.startX = Touch.lastX = e.clientX;
      Touch.startY = Touch.lastY = e.clientY;
      Touch.startT = performance.now();
      Touch.mode = 'none'; Touch.consumed = false; Touch.softAcc = 0;
      Touch.velY = 0; Touch.velT = performance.now();
      Touch.cell = View.cell;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignora */ }
      e.preventDefault();
    });

    cv.addEventListener('pointermove', function (e) {
      if (!Touch.active || e.pointerId !== Touch.id || Touch.consumed) return;
      e.preventDefault();
      if (!isPlayable()) return;

      var dx = e.clientX - Touch.startX;
      var dy = e.clientY - Touch.startY;
      var adx = Math.abs(dx), ady = Math.abs(dy);
      var now = performance.now();

      if (Touch.mode === 'none') {
        if (adx > 12 || ady > 12) Touch.mode = adx > ady ? 'h' : 'v';
      }

      if (Touch.mode === 'h') {
        var steps = Math.round((e.clientX - Touch.lastX) / Math.max(8, Touch.cell));
        if (steps !== 0) {
          for (var i = 0; i < Math.abs(steps); i++) {
            if (tryMove(steps > 0 ? 1 : -1, 0)) Audio.play('move');
          }
          Touch.lastX = e.clientX;
        }
      } else if (Touch.mode === 'v') {
        var ddy = e.clientY - Touch.lastY;
        if (ddy > 0) {
          // gesto rápido para baixo = queda instantânea
          var dtv = Math.max(1, now - Touch.velT);
          Touch.velY = ddy / dtv;
          Touch.velT = now;
          if (ady > 70 && dy > 0 && (now - Touch.startT) < 260 && Touch.velY > 0.55) {
            Touch.consumed = true;
            hardDrop();
            return;
          }
          Touch.softAcc += ddy;
          var thr = Math.max(10, Touch.cell);
          while (Touch.softAcc >= thr) {
            Touch.softAcc -= thr;
            if (tryMove(0, 1)) { Game.score += 1; }
          }
          UI.syncStats();
        }
        Touch.lastY = e.clientY;
      }
    });

    function endTouch(e) {
      if (!Touch.active || (e && e.pointerId !== Touch.id)) return;
      Touch.active = false;
      var dur = performance.now() - Touch.startT;
      var dx = e ? (e.clientX - Touch.startX) : 0;
      var dy = e ? (e.clientY - Touch.startY) : 0;
      var adx = Math.abs(dx), ady = Math.abs(dy);

      if (!Touch.consumed && Game.state === 'running' && isPlayable()) {
        if (dur < 240 && adx < 14 && ady < 14) {
          tryRotate(1);
        } else if (ady > 48 && ady > adx && dy < 0 && dur < 420) {
          doHold();
        }
      }
      Touch.id = null;
      if (e) e.preventDefault();
    }

    cv.addEventListener('pointerup', endTouch);
    cv.addEventListener('pointercancel', endTouch);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    cv.addEventListener('dblclick', function (e) { e.preventDefault(); });
  }

  /* ============================== ENTRADA: BOTÕES ============================== */
  var heldButton = { act: null, timer: 0, acc: 0 };

  function pressAction(act, down) {
    if (!act) return;
    switch (act) {
      case 'left': if (down) { KeyState.dir = -1; KeyState.das = 0; KeyState.arr = 0; tryMove(-1, 0); Audio.play('move'); } else if (KeyState.dir === -1) KeyState.dir = 0; break;
      case 'right': if (down) { KeyState.dir = 1; KeyState.das = 0; KeyState.arr = 0; tryMove(1, 0); Audio.play('move'); } else if (KeyState.dir === 1) KeyState.dir = 0; break;
      case 'soft': KeyState.down = down; softAcc = 0; if (down && isPlayable()) softDrop(); break;
      case 'cw': if (down && isPlayable()) tryRotate(1); break;
      case 'ccw': if (down && isPlayable()) tryRotate(-1); break;
      case 'hard': if (down) hardDrop(); break;
      case 'hold': if (down && isPlayable()) doHold(); break;
      default: break;
    }
  }

  function initButtons() {
    var btns = document.querySelectorAll('.tc');
    Array.prototype.forEach.call(btns, function (b) {
      var act = b.getAttribute('data-act');
      var downFn = function (e) {
        e.preventDefault();
        Audio.unlock();
        b.classList.add('pressed');
        pressAction(act, true);
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignora */ }
      };
      var upFn = function (e) {
        b.classList.remove('pressed');
        pressAction(act, false);
        if (e) e.preventDefault();
      };
      b.addEventListener('pointerdown', downFn);
      b.addEventListener('pointerup', upFn);
      b.addEventListener('pointercancel', upFn);
      b.addEventListener('lostpointercapture', function () { b.classList.remove('pressed'); pressAction(act, false); });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });

    function bindClick(el, fn) {
      if (!el) return;
      el.addEventListener('click', function () { Audio.unlock(); fn(); });
    }

    bindClick(document.getElementById('btnStart'), startGame);
    bindClick(document.getElementById('btnResume'), resumeGame);
    bindClick(document.getElementById('btnRestart2'), startGame);
    bindClick(document.getElementById('btnAgain'), startGame);
    bindClick(document.getElementById('btnMenu2'), goMenu);
    bindClick(document.getElementById('btnMenu3'), goMenu);
    bindClick(document.getElementById('btnPause'), function () {
      if (Game.state === 'idle' || Game.state === 'gameOver') startGame();
      else togglePause();
    });

    bindClick(document.getElementById('btnAudio'), function () { toggleMute(); });
    bindClick(document.getElementById('btnAudio2'), function () { toggleMute(); });

    function volHandler(input) {
      input.addEventListener('input', function () {
        var v = clamp(parseInt(input.value, 10) / 100, 0, 1);
        Audio.setVolume(v);
        if (v > 0 && Audio.isMuted()) Audio.setMuted(false);
        UI.syncAudioUI();
      });
      input.addEventListener('change', function () { Audio.play('ui'); });
    }
    volHandler(document.getElementById('volumeRange'));
    volHandler(document.getElementById('volumeRange2'));
  }

  function toggleMute() {
    Audio.setMuted(!Audio.isMuted());
    if (!Audio.isMuted()) Audio.play('ui');
    UI.syncAudioUI();
  }

  /* ============================== LOOPS DE TEMPO ============================== */
  function updateGame(dt) {
    if (Game.state === 'gameOver') {
      Game.gameOverT += dt;
      return;
    }
    if (Game.state !== 'running') return;

    if (Game.clearAnim) {
      Game.clearAnim.t += dt;
      if (Game.clearAnim.t >= Game.clearAnim.dur) finishClear();
      return;
    }
    if (!Game.cur) return;

    updateKeyboardRepeat(dt);

    var interval = gravityInterval(Game.level);
    if (!KeyState.down) {
      Game.gravityAcc += dt;
      while (Game.gravityAcc >= interval) {
        Game.gravityAcc -= interval;
        if (!collides(Game.cur.type, Game.cur.rot, Game.cur.x, Game.cur.y + 1)) {
          Game.cur.y++;
          Game.lockTimer = 0;
          Game.lockResets = 0;
        } else break;
      }
    }

    if (isGrounded()) {
      Game.lockTimer += dt;
      if (Game.lockTimer >= LOCK_DELAY) lockPiece();
    } else {
      Game.lockTimer = 0;
    }
  }

  var lastTime = 0, rafId = 0, perfSamples = 0, perfSum = 0, degraded = false;

  function frame(ts) {
    rafId = window.requestAnimationFrame(frame);
    if (!lastTime) lastTime = ts;
    var dt = ts - lastTime;
    lastTime = ts;
    if (dt > 100) dt = 100; // evita saltos após abas ocultas

    // medição de performance (redução automática de qualidade)
    if (dt > 0 && !degraded) {
      perfSum += dt; perfSamples++;
      if (perfSamples >= 90) {
        var avg = perfSum / perfSamples;
        if (avg > 24) {
          degraded = true;
          Fx.quality = 0.45;
          Background.buildStars();
        }
        perfSum = 0; perfSamples = 0;
      }
    }

    updateGame(dt);
    Fx.update(dt);
    Background.update(dt);

    var dim = Game.state === 'gameOver' ? clamp(Game.gameOverT / 1400, 0, 1)
      : (Game.state === 'paused' ? 0.45 : (Game.state === 'idle' ? 0.25 : 0));
    Background.render(dt, dim);
    View.renderBoard(ts, dt);
  }

  /* ============================== CICLO DE VIDA ============================== */
  function onResize() {
    View.layout();
    Touch.cell = View.cell;
  }

  function init() {
    var reduceMotion = false;
    try {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      reduceMotion = !!mq.matches;
      if (reduceMotion) Fx.quality = 0.35;
    } catch (e) { reduceMotion = false; }

    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch');
    } else if (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) {
      document.body.classList.add('touch');
    }

    UI.init();
    Background.init(document.getElementById('bgCanvas'));
    View.init(document.getElementById('gameCanvas'));

    Game.best = parseInt(store.get(KEYS.best, '0'), 10) || 0;
    Game.state = 'idle';

        resetGame();
    View.layout();          // única chamada de medição no boot (idempotente)
    initTouch();
    initButtons();
    UI.setState('idle');
    UI.syncStats();
    UI.syncPieces();
    UI.showBestOnStart();
    UI.syncAudioUI();

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { window.setTimeout(onResize, 250); });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { View.layout(); });
      ro.observe(document.getElementById('boardArea') || document.getElementById('boardWrap'));
    }


    document.addEventListener('visibilitychange', function () {
      if (document.hidden && Game.state === 'running') pauseGame();
      lastTime = 0;
    });
    window.addEventListener('blur', function () {
      if (Game.state === 'running') pauseGame();
      KeyState.left = KeyState.right = KeyState.down = false;
      KeyState.dir = 0;
    });
    window.addEventListener('pagehide', function () {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    });
    window.addEventListener('pageshow', function () {
      if (!rafId) { lastTime = 0; rafId = window.requestAnimationFrame(frame); }
    });

    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

    rafId = window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
