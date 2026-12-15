/* ==========================================================================
     Dicionário da IA: STAR WARS - The Phantom Apprentice
	 Todos os direitos reservados
	 Créditos: The Walt Disney Company
   ========================================================================== */

(() => {
  'use strict';

  /* ==========================================================================
     CONSTANTES E DEFINIÇÕES DE PEÇAS (12 COLUNAS x 20 LINHAS VISÍVEIS)
     ========================================================================== */
  const COLS = 12;
  const VISIBLE_ROWS = 20;
  const HIDDEN_ROWS = 3;
  const TOTAL_ROWS = VISIBLE_ROWS + HIDDEN_ROWS;

  const STATES = Object.freeze({
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    GAME_OVER: 'gameOver'
  });

  const PIECE_TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  const PIECES = Object.freeze({
    I: {
      color: '#27f3ff',
      light: '#b8fcff',
      dark: '#09778c',
      glow: 'rgba(39, 243, 255, 0.65)',
      shapes: [
        [[0, 1], [1, 1], [2, 1], [3, 1]],
        [[2, 0], [2, 1], [2, 2], [2, 3]],
        [[0, 2], [1, 2], [2, 2], [3, 2]],
        [[1, 0], [1, 1], [1, 2], [1, 3]]
      ],
      size: 4
    },
    J: {
      color: '#3b82ff',
      light: '#b4d0ff',
      dark: '#163b88',
      glow: 'rgba(59, 130, 255, 0.65)',
      shapes: [
        [[0, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [2, 2]],
        [[1, 0], [1, 1], [0, 2], [1, 2]]
      ],
      size: 3
    },
    L: {
      color: '#ff9429',
      light: '#ffd5a8',
      dark: '#964706',
      glow: 'rgba(255, 148, 41, 0.65)',
      shapes: [
        [[2, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 2]],
        [[0, 1], [1, 1], [2, 1], [0, 2]],
        [[0, 0], [1, 0], [1, 1], [1, 2]]
      ],
      size: 3
    },
    O: {
      color: '#ffd633',
      light: '#fff3b8',
      dark: '#967406',
      glow: 'rgba(255, 214, 51, 0.65)',
      shapes: [
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]]
      ],
      size: 2
    },
    S: {
      color: '#22f298',
      light: '#b8ffe0',
      dark: '#0a7a49',
      glow: 'rgba(34, 242, 152, 0.65)',
      shapes: [
        [[1, 0], [2, 0], [0, 1], [1, 1]],
        [[1, 0], [1, 1], [2, 1], [2, 2]],
        [[1, 1], [2, 1], [0, 2], [1, 2]],
        [[0, 0], [0, 1], [1, 1], [1, 2]]
      ],
      size: 3
    },
    T: {
      color: '#c25eff',
      light: '#eccaff',
      dark: '#5e1d8c',
      glow: 'rgba(194, 94, 255, 0.65)',
      shapes: [
        [[1, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [1, 2]],
        [[1, 0], [0, 1], [1, 1], [1, 2]]
      ],
      size: 3
    },
    Z: {
      color: '#ff3366',
      light: '#ffb8ca',
      dark: '#8f1030',
      glow: 'rgba(255, 51, 102, 0.65)',
      shapes: [
        [[0, 0], [1, 0], [1, 1], [2, 1]],
        [[2, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [1, 2], [2, 2]],
        [[1, 0], [0, 1], [1, 1], [0, 2]]
      ],
      size: 3
    }
  });

  // Tabelas SRS + ajustes estendidos próximos às paredes e obstáculos
  const KICKS_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2], [1, 0], [0, -1]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2], [-1, 0], [0, -1]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2], [-1, 0], [0, -1]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2], [1, 0], [0, -1]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2], [-1, 0], [0, -1]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2], [1, 0], [0, -1]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2], [1, 0], [0, -1]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2], [-1, 0], [0, -1]]
  };

  const KICKS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2], [-1, 0], [2, 0], [0, -1]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2], [1, 0], [-2, 0], [0, -1]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1], [1, 0], [-2, 0], [0, -1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1], [-1, 0], [2, 0], [0, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2], [1, 0], [-2, 0], [0, -1]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2], [-1, 0], [2, 0], [0, -1]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1], [-1, 0], [2, 0], [0, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1], [1, 0], [-2, 0], [0, -1]]
  };

  /* ==========================================================================
     ARMAZENAMENTO SEGURO (LOCALSTORAGE COM FALLBACK EM MEMÓRIA)
     ========================================================================== */
  class StorageManager {
    constructor() {
      this.memory = new Map();
    }

    get(key, fallback) {
      try {
        const val = window.localStorage.getItem(key);
        return val !== null ? val : fallback;
      } catch (_) {
        return this.memory.has(key) ? this.memory.get(key) : fallback;
      }
    }

    set(key, value) {
      const str = String(value);
      this.memory.set(key, str);
      try {
        window.localStorage.setItem(key, str);
      } catch (_) {
        // Fallback silencioso caso o LocalStorage esteja bloqueado
      }
    }
  }

  /* ==========================================================================
     SISTEMA DE ÁUDIO HÍBRIDO (WEB AUDIO BUFFER MP3 NO MOBILE/WEB + FALLBACK FILE://)
     ========================================================================== */
  class AudioSynthesizer {
    constructor(storage) {
      this.storage = storage;
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.noiseBuffer = null;

      const savedVol = parseInt(this.storage.get('kyberfall_volume', '28'), 10);
      this.volume = Number.isFinite(savedVol) ? Math.max(0, Math.min(100, savedVol)) / 100 : 0.28;
      this.muted = this.storage.get('kyberfall_muted', 'false') === 'true';

      this.lastPlayed = new Map();
      this.activeVoices = 0;
      this.maxVoices = 10;

      this.isFileProtocol = !window.location || window.location.protocol === 'file:';

      // Música de fundo contínua: sounds/the-path-of-the-force.mp3
      // Web Audio AudioBuffer garante funcionamento 100% no iOS/Android sem depender de HTTP 206 Range
      this.rawBgmBytes = null;
      this.bgmBuffer = null;
      this.bgmDecoding = false;
      this.bgmSource = null;
      this.bgmOffset = 0;
      this.bgmStartCtxTime = 0;

      // Fallback HTMLAudioElement para música de fundo (modo offline file:// no PC)
      this.bgm = null;
      this.bgmConfirmedPlaying = false;
      this.bgmPlayInFlight = false;
      this.bgmFailed = false;

      // Efeito de sabre ao eliminar linhas: sounds/lightsaber-clash.mp3
      this.rawSaberBytes = null;
      this.saberBuffer = null;
      this.saberDecoding = false;
      this.saberPool = [];
      this.saberPoolIdx = 0;
      this.saberFailed = false;

      this.iosUnlocked = false;
      this._initMediaElements();
    }

    _initMediaElements() {
      if (this.isFileProtocol) {
        // Modo local file:// no PC: usa HTMLAudioElement (evita bloqueio CORS de fetch em file://)
        this._initFallbackHtmlBgm();
        try {
          for (let i = 0; i < 3; i++) {
            const sfx = new Audio('sounds/lightsaber-clash.mp3');
            sfx.preload = 'auto';
            sfx.addEventListener('error', () => {
              this.saberFailed = true;
            });
            this.saberPool.push(sfx);
          }
        } catch (_) {
          this.saberFailed = true;
        }
      } else {
        // Em HTTP/HTTPS (mobile, tablet e web), baixa os dois MP3 via GET 200 padrão e reproduz
        // pelo mesmo motor Web Audio API que funciona com latência zero no iOS e Android
        this._fetchBinary(
          'sounds/lightsaber-clash.mp3',
          (buf) => {
            this.rawSaberBytes = buf;
            this.saberFailed = false;
            this._decodeSaberIfReady();
          },
          () => {
            this.saberFailed = true;
          }
        );

        this._fetchBinary(
          'sounds/the-path-of-the-force.mp3',
          (buf) => {
            this.rawBgmBytes = buf;
            this.bgmFailed = false;
            this._decodeBgmIfReady();
          },
          () => {
            this._initFallbackHtmlBgm();
          }
        );
      }
    }

    _initFallbackHtmlBgm() {
      if (this.bgm) return;
      try {
        this.bgm = new Audio('sounds/the-path-of-the-force.mp3');
        this.bgm.loop = true;
        this.bgm.preload = 'auto';
        this.bgm.setAttribute('playsinline', '');
        this.bgm.muted = this.muted;
        try {
          this.bgm.volume = this._getBgmVolume();
        } catch (_) {}

        this.bgm.addEventListener('playing', () => {
          this.bgmConfirmedPlaying = true;
          this.bgmPlayInFlight = false;
        });
        this.bgm.addEventListener('pause', () => {
          this.bgmConfirmedPlaying = false;
        });
        this.bgm.addEventListener('ended', () => {
          this.bgmConfirmedPlaying = false;
        });
        this.bgm.addEventListener('error', () => {
          this.bgmFailed = true;
          this.bgmPlayInFlight = false;
        });
      } catch (_) {
        this.bgmFailed = true;
      }
    }

    _fetchBinary(url, onSuccess, onFailure) {
      const handleBuffer = (buf) => {
        if (buf && buf.byteLength > 0) {
          onSuccess(buf);
        } else if (onFailure) {
          onFailure();
        }
      };

      const loadViaXHR = () => {
        try {
          const xhr = new XMLHttpRequest();
          xhr.open('GET', url, true);
          xhr.responseType = 'arraybuffer';
          xhr.onload = () => {
            if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 0) {
              handleBuffer(xhr.response);
            } else if (onFailure) {
              onFailure();
            }
          };
          xhr.onerror = () => {
            if (onFailure) onFailure();
          };
          xhr.send();
        } catch (_) {
          if (onFailure) onFailure();
        }
      };

      if (typeof window.fetch === 'function') {
        window.fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
          .then(handleBuffer)
          .catch(loadViaXHR);
      } else {
        loadViaXHR();
      }
    }

    _decodeAudioBuffer(rawBytes, onDecoded, onError) {
      if (!this.ctx || !rawBytes) return;
      let settled = false;
      const done = (decoded) => {
        if (settled) return;
        settled = true;
        if (decoded) {
          onDecoded(decoded);
        } else {
          onError();
        }
      };
      const fail = () => {
        if (settled) return;
        settled = true;
        onError();
      };

      try {
        const copy = rawBytes.slice(0);
        const maybePromise = this.ctx.decodeAudioData(copy, done, fail);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(done).catch(fail);
        }
      } catch (_) {
        fail();
      }
    }

    _decodeSaberIfReady() {
      if (!this.ctx || !this.rawSaberBytes || this.saberBuffer || this.saberDecoding) return;
      this.saberDecoding = true;
      this._decodeAudioBuffer(
        this.rawSaberBytes,
        (decoded) => {
          this.saberDecoding = false;
          this.saberBuffer = decoded;
          this.saberFailed = false;
          this.rawSaberBytes = null;
        },
        () => {
          this.saberDecoding = false;
        }
      );
    }

    _decodeBgmIfReady() {
      if (!this.ctx || !this.rawBgmBytes || this.bgmBuffer || this.bgmDecoding) return;
      this.bgmDecoding = true;
      this._decodeAudioBuffer(
        this.rawBgmBytes,
        (decoded) => {
          this.bgmDecoding = false;
          this.bgmBuffer = decoded;
          this.bgmFailed = false;
          this.rawBgmBytes = null;
          this._startWebAudioBGM();
        },
        () => {
          this.bgmDecoding = false;
          this._initFallbackHtmlBgm();
          this._tryStartBGM();
        }
      );
    }

    _startWebAudioBGM() {
      if (!this.ctx || !this.masterGain || !this.bgmBuffer) return false;
      if (this.muted || this.volume <= 0.001) return false;

      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }

      if (this.bgmSource) return true;

      try {
        if (!this.bgmGain) {
          this.bgmGain = this.ctx.createGain();
          this.bgmGain.gain.value = 0.85;
          this.bgmGain.connect(this.masterGain);
        }

        const src = this.ctx.createBufferSource();
        src.buffer = this.bgmBuffer;
        src.loop = true;
        src.connect(this.bgmGain);

        const dur = this.bgmBuffer.duration || 1;
        const offset = ((this.bgmOffset % dur) + dur) % dur;
        src.start(0, offset);

        this.bgmSource = src;
        this.bgmStartCtxTime = this.ctx.currentTime - offset;
        return true;
      } catch (_) {
        return false;
      }
    }

    _stopWebAudioBGM() {
      if (!this.bgmSource) return;
      try {
        if (this.ctx && this.bgmBuffer) {
          const dur = this.bgmBuffer.duration || 1;
          this.bgmOffset = Math.max(0, (this.ctx.currentTime - this.bgmStartCtxTime) % dur);
        }
        this.bgmSource.stop(0);
        this.bgmSource.disconnect();
      } catch (_) {}
      this.bgmSource = null;
    }

    _getBgmVolume() {
      if (this.muted) return 0;
      return Math.max(0, Math.min(1, this.volume * 0.85));
    }

    _getSaberVolume(lines = 1) {
      if (this.muted) return 0;
      const boost = 1.35 + Math.min(4, lines) * 0.08;
      return Math.max(0, Math.min(1, this.volume * boost));
    }

    _tryStartBGM() {
      if (this.muted || this.volume <= 0.001) return;

      // 1. Prioridade em HTTP/HTTPS (mobile, tablet e web): Web Audio AudioBufferSourceNode
      if (this.bgmBuffer && this.ctx && this.masterGain) {
        this._startWebAudioBGM();
        return;
      }
      if (this.rawBgmBytes && this.ctx) {
        this._decodeBgmIfReady();
        return;
      }

      // 2. Fallback HTMLAudioElement (modo local file:// no PC)
      if (!this.bgm || this.bgmFailed) return;
      if (this.bgmConfirmedPlaying && !this.bgm.paused) return;
      if (this.bgmPlayInFlight) return;

      this.bgm.muted = false;
      try {
        this.bgm.volume = this._getBgmVolume();
      } catch (_) {}

      this.bgmPlayInFlight = true;
      try {
        const playPromise = this.bgm.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              this.bgmConfirmedPlaying = true;
              this.bgmPlayInFlight = false;
            })
            .catch(() => {
              this.bgmConfirmedPlaying = false;
              this.bgmPlayInFlight = false;
            });
        } else {
          this.bgmPlayInFlight = false;
        }
      } catch (_) {
        this.bgmPlayInFlight = false;
      }
    }

    _playSaberClash(lines = 1) {
      if (this.muted || this.volume <= 0.001) return true;

      // 1. Prioridade: Web Audio API AudioBuffer (mistura sobre a música sem pausá-la no iOS/Android)
      if (this.saberBuffer && this.ctx && this.masterGain) {
        if (this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
        try {
          const src = this.ctx.createBufferSource();
          src.buffer = this.saberBuffer;
          const gainNode = this.ctx.createGain();
          gainNode.gain.value = 1.35 + Math.min(4, lines) * 0.08;
          src.connect(gainNode);
          gainNode.connect(this.masterGain);
          src.start(0);
          return true;
        } catch (_) {}
      }

      // 2. Fallback: HTMLAudioElement (modo offline file:// no PC ou antes da decodificação)
      if (this.saberFailed || this.saberPool.length === 0) return false;

      const sfx = this.saberPool[this.saberPoolIdx];
      this.saberPoolIdx = (this.saberPoolIdx + 1) % this.saberPool.length;

      try {
        sfx.muted = false;
        try {
          sfx.volume = this._getSaberVolume(lines);
        } catch (_) {}
        sfx.currentTime = 0;
        const p = sfx.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    unlock(fromTrustedGesture = false) {
      if (!this.ctx && fromTrustedGesture) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          try {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.muted ? 0 : this.volume;
            this.masterGain.connect(this.ctx.destination);
            this._buildNoiseBuffer();
          } catch (_) {
            this.ctx = null;
          }
        }
      }

      if (this.ctx) {
        if (this.ctx.state !== 'running') {
          const res = this.ctx.resume();
          if (res && typeof res.then === 'function') {
            res.then(() => {
              if (this.ctx && this.ctx.state === 'running') {
                this.iosUnlocked = true;
              }
              this._decodeSaberIfReady();
              this._decodeBgmIfReady();
              this._startWebAudioBGM();
            }).catch(() => {});
          }
        } else {
          this.iosUnlocked = true;
        }

        // Pulso silencioso de 1 sample para destravar saída Web Audio no iOS Safari / iPadOS
        if (fromTrustedGesture && !this.iosUnlocked) {
          try {
            const silent = this.ctx.createBuffer(1, 1, 22050);
            const src = this.ctx.createBufferSource();
            src.buffer = silent;
            src.connect(this.ctx.destination);
            src.start(0);
          } catch (_) {}
        }

        this._decodeSaberIfReady();
        this._decodeBgmIfReady();
      }

      if (fromTrustedGesture) {
        this._tryStartBGM();
      }
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    setVolume(percent) {
      const clamped = Math.max(0, Math.min(100, percent));
      this.volume = clamped / 100;
      this.storage.set('kyberfall_volume', Math.round(clamped));
      if (this.volume > 0 && this.muted) {
        this.muted = false;
        this.storage.set('kyberfall_muted', 'false');
      }
      this._syncGain();
    }

    toggleMute() {
      this.muted = !this.muted;
      this.storage.set('kyberfall_muted', String(this.muted));
      this._syncGain();
      if (!this.muted) {
        this.unlock(true);
        this.play('ui');
      }
      return this.muted;
    }

    _syncGain() {
      // Sincroniza música via Web Audio Buffer
      if (this.bgmBuffer) {
        if (this.muted || this.volume <= 0.001) {
          this._stopWebAudioBGM();
        } else {
          this._startWebAudioBGM();
        }
      }

      // Sincroniza fallback HTMLAudioElement (modo local file://)
      if (this.bgm && !this.bgmFailed) {
        this.bgm.muted = this.muted;
        try {
          this.bgm.volume = this._getBgmVolume();
        } catch (_) {}
        if (this.muted || this.volume <= 0.001) {
          if (!this.bgm.paused) this.bgm.pause();
        } else if (!this.bgmBuffer) {
          this._tryStartBGM();
        }
      }

      // Sincroniza pool fallback do sabre
      for (let i = 0; i < this.saberPool.length; i++) {
        this.saberPool[i].muted = this.muted;
        if (this.muted) {
          this.saberPool[i].pause();
        }
      }

      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.015);
    }

    _canTrigger(tag, cooldownMs) {
      if (this.muted || this.volume <= 0.001) return false;
      this.unlock();
      if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return false;
      if (this.activeVoices >= this.maxVoices) return false;

      const nowMs = performance.now();
      const prev = this.lastPlayed.get(tag) || 0;
      if (nowMs - prev < cooldownMs) return false;
      this.lastPlayed.set(tag, nowMs);
      return true;
    }

    _tone({ type = 'sine', f1 = 440, f2 = 440, dur = 0.1, gain = 0.2, delay = 0, filterFreq = 0 }) {
      if (!this.ctx || !this.masterGain) return;
      const start = this.ctx.currentTime + delay;
      const end = start + dur;

      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, f1), start);
      if (f2 !== f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), end);
      }

      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(gain, start + Math.min(0.012, dur * 0.25));
      env.gain.exponentialRampToValueAtTime(0.0001, end);

      if (filterFreq > 0) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, start);
        osc.connect(filter);
        filter.connect(env);
      } else {
        osc.connect(env);
      }

      env.connect(this.masterGain);
      this.activeVoices++;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      osc.start(start);
      osc.stop(end + 0.01);
    }

    _noise({ dur = 0.15, gain = 0.16, bandpass = 900, q = 1.4, delay = 0 }) {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const start = this.ctx.currentTime + delay;
      const end = start + dur;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(bandpass, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, bandpass * 0.35), end);
      filter.Q.value = q;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(gain, start + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, end);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);

      this.activeVoices++;
      src.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      src.start(start);
      src.stop(end + 0.01);
    }

    play(sound, param = 1) {
      switch (sound) {
        case 'move':
          if (!this._canTrigger('move', 28)) return;
          this._tone({ type: 'triangle', f1: 310, f2: 430, dur: 0.036, gain: 0.14 });
          break;

        case 'rotate':
          if (!this._canTrigger('rotate', 45)) return;
          // Zunido magnético estilo sabre de luz
          this._tone({ type: 'sawtooth', f1: 190, f2: 520, dur: 0.085, gain: 0.14, filterFreq: 1600 });
          this._tone({ type: 'sine', f1: 380, f2: 680, dur: 0.075, gain: 0.12 });
          break;

        case 'lock':
          if (!this._canTrigger('lock', 40)) return;
          this._tone({ type: 'sine', f1: 165, f2: 56, dur: 0.09, gain: 0.26 });
          this._noise({ dur: 0.045, gain: 0.08, bandpass: 1400, q: 2.0 });
          break;

        case 'hardDrop':
          if (!this._canTrigger('hardDrop', 65)) return;
          this._tone({ type: 'sawtooth', f1: 680, f2: 82, dur: 0.15, gain: 0.22, filterFreq: 2100 });
          this._tone({ type: 'sine', f1: 140, f2: 42, dur: 0.16, gain: 0.28 });
          this._noise({ dur: 0.11, gain: 0.14, bandpass: 1100, q: 1.2 });
          break;

        case 'hold':
          if (!this._canTrigger('hold', 80)) return;
          this._tone({ type: 'triangle', f1: 360, f2: 540, dur: 0.07, gain: 0.16 });
          this._tone({ type: 'triangle', f1: 540, f2: 720, dur: 0.08, gain: 0.15, delay: 0.05 });
          break;

        case 'lineClear': {
          const lines = Math.max(1, Math.min(4, param));
          // Reproduz sounds/lightsaber-clash.mp3 ao eliminar 1 ou mais linhas
          if (this._playSaberClash(lines)) break;

          // Fallback sintetizado caso o arquivo MP3 não esteja disponível
          if (!this._canTrigger('lineClear', 70)) return;
          this._tone({
            type: 'sawtooth',
            f1: 220 * (1 + lines * 0.12),
            f2: 880 + lines * 140,
            dur: 0.18 + lines * 0.04,
            gain: 0.2,
            filterFreq: 2600
          });
          const notes = [523.25, 659.25, 783.99, 1046.5];
          for (let i = 0; i < lines; i++) {
            this._tone({
              type: 'triangle',
              f1: notes[i],
              f2: notes[i] * 1.015,
              dur: 0.18,
              gain: 0.16,
              delay: i * 0.045
            });
          }
          break;
        }

        case 'explosion':
          if (!this._canTrigger('explosion', 90)) return;
          this._noise({ dur: 0.22, gain: 0.2, bandpass: 520, q: 0.85 });
          this._tone({ type: 'sine', f1: 115, f2: 34, dur: 0.24, gain: 0.25 });
          break;

        case 'combo': {
          if (!this._canTrigger('combo', 80)) return;
          const mult = Math.min(8, Math.max(1, param));
          const base = 440 * Math.pow(1.06, mult);
          this._tone({ type: 'sine', f1: base, f2: base * 1.25, dur: 0.11, gain: 0.15, delay: 0.04 });
          this._tone({ type: 'triangle', f1: base * 1.5, f2: base * 1.5, dur: 0.14, gain: 0.14, delay: 0.1 });
          break;
        }

        case 'levelUp':
          if (!this._canTrigger('levelUp', 250)) return;
          // Salto hiperespacial
          this._tone({ type: 'sawtooth', f1: 130, f2: 920, dur: 0.42, gain: 0.18, filterFreq: 2400 });
          this._tone({ type: 'triangle', f1: 587.33, f2: 587.33, dur: 0.22, gain: 0.17, delay: 0.18 });
          this._tone({ type: 'triangle', f1: 880, f2: 880, dur: 0.32, gain: 0.19, delay: 0.28 });
          break;

        case 'gameOver':
          if (!this._canTrigger('gameOver', 400)) return;
          this._tone({ type: 'sawtooth', f1: 320, f2: 180, dur: 0.26, gain: 0.2, filterFreq: 1100 });
          this._tone({ type: 'sawtooth', f1: 180, f2: 62, dur: 0.48, gain: 0.22, delay: 0.2, filterFreq: 750 });
          this._noise({ dur: 0.35, gain: 0.12, bandpass: 380, q: 1.0, delay: 0.15 });
          break;

        case 'ui':
          if (!this._canTrigger('ui', 35)) return;
          this._tone({ type: 'sine', f1: 580, f2: 860, dur: 0.04, gain: 0.14 });
          break;
      }
    }
  }

  /* ==========================================================================
     CENÁRIO ESPACIAL CINEMATOGRÁFICO (PARALLAX, NAVES AUTORAIS E BATALHAS)
     ========================================================================== */
  class SpaceBackdropRenderer {
    constructor(canvas, reducedMotion) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.reducedMotion = reducedMotion;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this.quality = 1; // 1 = completo, 0.55 = econômico
      this.stars = [];
      this.ships = [];
      this.lasers = [];
      this.flashes = [];

      // Verifica disponibilidade da imagem oficial em images/wallpaper.jpg
      this.useProceduralFallback = false;
      this.wallpaperProbe = new Image();
      this.wallpaperProbe.onerror = () => {
        this.useProceduralFallback = true;
      };
      this.wallpaperProbe.src = 'images/wallpaper.jpg';

      this.shipTimer = 2.2;
      this.warpFactor = 0;
      this.warpDecay = false;
      this.time = 0;

      this.resize();
    }

    setQuality(q) {
      if (Math.abs(this.quality - q) > 0.1) {
        this.quality = q;
        this._initStars();
      }
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._initStars();
    }

    _initStars() {
      const area = this.width * this.height;
      const baseCount = Math.min(220, Math.max(75, Math.floor(area / 7500)));
      const count = Math.floor(baseCount * (this.reducedMotion ? 0.5 : this.quality));
      this.stars = [];

      const colors = ['#ffffff', '#cceeff', '#ffe9c4', '#9ad8ff'];
      for (let i = 0; i < count; i++) {
        const layer = i % 3; // 0 = fundo distante, 1 = médio, 2 = próximo
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          size: layer === 0 ? 0.8 : layer === 1 ? 1.3 : 1.9,
          speed: layer === 0 ? 4 : layer === 1 ? 11 : 22,
          alpha: 0.3 + Math.random() * 0.65,
          twinkleSpeed: 1 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
          color: colors[i % colors.length]
        });
      }
    }

    triggerHyperspace() {
      if (this.reducedMotion) return;
      this.warpFactor = 1;
      this.warpDecay = true;
      // Lança esquadrilha comemorativa ao saltar de nível
      this._spawnShip(true);
    }

    _spawnShip(forceFighter = false) {
      const maxShips = this.quality < 0.7 ? 3 : 6;
      if (this.ships.length >= maxShips) return;

      // 6 arquétipos originais inspirados nas classes conceituais solicitadas
      const classes = forceFighter
        ? ['quadWingA', 'splitWingB', 'hexInterceptor', 'saucerFreighter']
        : ['venatorCruiser', 'imperialDreadnought', 'hexInterceptor', 'saucerFreighter', 'quadWingA', 'splitWingB'];

      const type = classes[Math.floor(Math.random() * classes.length)];
      const isCapital = type === 'venatorCruiser' || type === 'imperialDreadnought';
      const dir = Math.random() < 0.5 ? 1 : -1;
      const scale = isCapital ? 0.65 + Math.random() * 0.45 : 0.55 + Math.random() * 0.45;
      const margin = isCapital ? 140 : 60;

      const yBand = isCapital
        ? 0.12 + Math.random() * 0.55
        : 0.1 + Math.random() * 0.78;

      const speed = isCapital
        ? (16 + Math.random() * 12) * scale
        : (58 + Math.random() * 48) * scale;

      const faction = (type === 'imperialDreadnought' || type === 'hexInterceptor') ? 'crimson' : 'alliance';

      this.ships.push({
        type,
        faction,
        isCapital,
        x: dir === 1 ? -margin : this.width + margin,
        y: this.height * yBand,
        vx: dir * speed,
        vy: (Math.random() - 0.5) * (isCapital ? 2 : 12),
        dir,
        scale,
        fireCooldown: 0.7 + Math.random() * 1.8,
        alpha: isCapital ? 0.34 : 0.46
      });
    }

    _fireLaser(ship) {
      if (this.lasers.length > 14 || this.reducedMotion) return;
      // Define cor de disparo por facção / classe
      let color = '#ff3355';
      if (ship.type === 'hexInterceptor' || ship.type === 'imperialDreadnought') {
        color = '#28ff88';
      } else if (ship.type === 'venatorCruiser') {
        color = '#38f9ff';
      }

      const speed = ship.isCapital ? 260 : 380;
      const spreadY = (Math.random() - 0.5) * 45;

      this.lasers.push({
        x: ship.x + ship.dir * (ship.isCapital ? 34 : 16) * ship.scale,
        y: ship.y + (Math.random() - 0.5) * (ship.isCapital ? 12 : 4),
        vx: ship.dir * speed,
        vy: spreadY,
        color,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.45
      });
    }

    update(dt) {
      this.time += dt;

      if (this.warpDecay) {
        this.warpFactor = Math.max(0, this.warpFactor - dt * 0.72);
        if (this.warpFactor <= 0) this.warpDecay = false;
      }

      const motionScale = this.reducedMotion ? 0.15 : 1;
      const warpBoost = 1 + this.warpFactor * 18;

      // Atualiza estrelas com parallax
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.y += s.speed * warpBoost * motionScale * dt;
        if (s.y > this.height + 24) {
          s.y = -12;
          s.x = Math.random() * this.width;
        }
      }

      if (this.reducedMotion) return;

      // Gerencia surgimento ocasional de naves
      this.shipTimer -= dt;
      if (this.shipTimer <= 0) {
        this._spawnShip(false);
        this.shipTimer = 3.2 + Math.random() * 4.2;
      }

      // Atualiza naves
      for (let i = this.ships.length - 1; i >= 0; i--) {
        const sh = this.ships[i];
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.fireCooldown -= dt;

        if (sh.fireCooldown <= 0) {
          if (Math.random() < 0.65) this._fireLaser(sh);
          sh.fireCooldown = sh.isCapital ? 1.1 + Math.random() * 1.5 : 0.9 + Math.random() * 1.8;
        }

        if (sh.x < -200 || sh.x > this.width + 200) {
          this.ships.splice(i, 1);
        }
      }

      // Atualiza disparos de energia
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const l = this.lasers[i];
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.life += dt;

        if (l.life >= l.maxLife) {
          if (Math.random() < 0.35 && this.flashes.length < 6) {
            this.flashes.push({ x: l.x, y: l.y, r: 2, maxR: 12 + Math.random() * 8, alpha: 0.5, color: l.color });
          }
          this.lasers.splice(i, 1);
        }
      }

      // Pequenos impactos distantes
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const f = this.flashes[i];
        f.r += 34 * dt;
        f.alpha -= 1.1 * dt;
        if (f.alpha <= 0) this.flashes.splice(i, 1);
      }
    }

    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      if (this.useProceduralFallback) {
        // Fallback procedural caso images/wallpaper.jpg não seja encontrada
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#02040a');
        bgGrad.addColorStop(0.5, '#050b1c');
        bgGrad.addColorStop(1, '#030611');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        this._drawNebula(w * 0.18, h * 0.25, Math.max(w, h) * 0.42, 'rgba(26, 86, 168, 0.14)');
        this._drawNebula(w * 0.82, h * 0.72, Math.max(w, h) * 0.45, 'rgba(138, 22, 78, 0.11)');
        this._drawNebula(w * 0.55, h * 0.18, Math.max(w, h) * 0.3, 'rgba(20, 148, 170, 0.08)');

        const driftY = Math.sin(this.time * 0.06) * 6;
        this._drawDistantGalaxy(w * 0.82, h * 0.18 + driftY * 0.4);
        this._drawRingedPlanet(w * 0.14, h * 0.74 + driftY, Math.min(w, h) * 0.085);
        this._drawMoon(w * 0.87, h * 0.46 - driftY * 0.5, Math.min(w, h) * 0.028);
      } else {
        // Limpa com transparência para exibir images/wallpaper.jpg em todas as resoluções
        ctx.clearRect(0, 0, w, h);
      }

      // Estrelas dinâmicas sutis (e rastros de hiperespaço nas mudanças de nível)
      const starOpacityScale = this.useProceduralFallback ? 1 : (0.45 + this.warpFactor * 0.55);
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const twinkle = 0.72 + 0.28 * Math.sin(this.time * s.twinkleSpeed + s.phase);
        const alpha = Math.min(1, s.alpha * twinkle * starOpacityScale);

        if (this.warpFactor > 0.04) {
          const streakLen = s.speed * this.warpFactor * 3.4;
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = s.size;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y - streakLen);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        } else {
          ctx.fillStyle = s.color;
          ctx.globalAlpha = alpha;
          ctx.fillRect(s.x, s.y, s.size, s.size);
        }
      }
      ctx.globalAlpha = 1;

      // 5. Naves espaciais autorais ao fundo
      for (let i = 0; i < this.ships.length; i++) {
        this._drawShip(this.ships[i]);
      }

      // 6. Disparos laser discretos
      for (let i = 0; i < this.lasers.length; i++) {
        const l = this.lasers[i];
        const fade = 1 - l.life / l.maxLife;
        ctx.save();
        ctx.globalAlpha = fade * 0.55;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(l.x - l.vx * 0.045, l.y - l.vy * 0.045);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Micro-explosões distantes de escudos
      for (let i = 0; i < this.flashes.length; i++) {
        const f = this.flashes[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.alpha);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawNebula(x, y, r, colorStop) {
      const ctx = this.ctx;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colorStop);
      g.addColorStop(1, 'rgba(3, 6, 16, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    _drawDistantGalaxy(x, y) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.42);
      ctx.scale(1, 0.38);

      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 76);
      g.addColorStop(0, 'rgba(220, 245, 255, 0.34)');
      g.addColorStop(0.3, 'rgba(90, 175, 255, 0.16)');
      g.addColorStop(0.7, 'rgba(155, 75, 220, 0.07)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRingedPlanet(x, y, r) {
      if (r < 16) return;
      const ctx = this.ctx;
      ctx.save();

      // Arco traseiro dos anéis
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.28);
      ctx.scale(1, 0.32);
      ctx.strokeStyle = 'rgba(120, 195, 235, 0.16)';
      ctx.lineWidth = r * 0.26;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Corpo do planeta com terminador de luz
      const pg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      pg.addColorStop(0, 'rgba(54, 118, 168, 0.45)');
      pg.addColorStop(0.6, 'rgba(18, 42, 78, 0.55)');
      pg.addColorStop(1, 'rgba(3, 7, 18, 0.92)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Arco frontal dos anéis
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.28);
      ctx.scale(1, 0.32);
      ctx.strokeStyle = 'rgba(145, 220, 255, 0.22)';
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    _drawMoon(x, y, r) {
      if (r < 6) return;
      const ctx = this.ctx;
      const mg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      mg.addColorStop(0, 'rgba(215, 130, 110, 0.35)');
      mg.addColorStop(1, 'rgba(12, 14, 28, 0.85)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawShip(sh) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.scale(sh.dir * sh.scale, sh.scale);
      ctx.globalAlpha = sh.alpha;

      switch (sh.type) {
        case 'venatorCruiser':
          // Cruzador cunha bicefálico autoral com faixa dorsal carmesim
          ctx.fillStyle = '#2d3e58';
          ctx.beginPath();
          ctx.moveTo(74, 0);
          ctx.lineTo(18, -15);
          ctx.lineTo(-10, -11);
          ctx.lineTo(-22, -19);
          ctx.lineTo(-66, -15);
          ctx.lineTo(-74, -5);
          ctx.lineTo(-74, 5);
          ctx.lineTo(-66, 15);
          ctx.lineTo(-22, 19);
          ctx.lineTo(-10, 11);
          ctx.lineTo(18, 15);
          ctx.closePath();
          ctx.fill();

          // Faixa tática dorsal
          ctx.fillStyle = '#8b263e';
          ctx.fillRect(-46, -2.5, 92, 5);

          // Torres gêmeas de comando
          ctx.fillStyle = '#4c6487';
          ctx.fillRect(-52, -9, 14, 4);
          ctx.fillRect(-52, 5, 14, 4);

          // Propulsores iônicos
          ctx.fillStyle = '#38f9ff';
          ctx.fillRect(-77, -10, 4, 5);
          ctx.fillRect(-77, 5, 4, 5);
          break;

        case 'imperialDreadnought':
          // Destróier angular escalonado autoral
          ctx.fillStyle = '#253349';
          ctx.beginPath();
          ctx.moveTo(86, 0);
          ctx.lineTo(-62, -26);
          ctx.lineTo(-78, -14);
          ctx.lineTo(-78, 14);
          ctx.lineTo(-62, 26);
          ctx.closePath();
          ctx.fill();

          // Superestrutura escalonada
          ctx.fillStyle = '#3b4f6e';
          ctx.beginPath();
          ctx.moveTo(28, 0);
          ctx.lineTo(-48, -13);
          ctx.lineTo(-58, 0);
          ctx.lineTo(-48, 13);
          ctx.closePath();
          ctx.fill();

          // Ponte elevada
          ctx.fillStyle = '#5c769c';
          ctx.fillRect(-56, -7, 10, 14);

          // Três reatores traseiros
          ctx.fillStyle = '#7df9ff';
          ctx.fillRect(-81, -11, 4, 5);
          ctx.fillRect(-81, -2.5, 4, 5);
          ctx.fillRect(-81, 6, 4, 5);
          break;

        case 'hexInterceptor':
          // Caça orbital de painéis solares duplos e cabine central esférica
          ctx.strokeStyle = '#4e6585';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-10, -14);
          ctx.lineTo(10, -14);
          ctx.moveTo(-10, 14);
          ctx.lineTo(10, 14);
          ctx.moveTo(0, -14);
          ctx.lineTo(0, 14);
          ctx.stroke();

          ctx.fillStyle = '#344763';
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ff3864';
          ctx.beginPath();
          ctx.arc(2, 0, 1.8, 0, Math.PI * 2);
          ctx.fill();
          break;

        case 'saucerFreighter':
          // Cargueiro discoidal assimétrico com mandíbulas frontais e propulsor curvo
          ctx.fillStyle = '#3d5170';
          ctx.beginPath();
          ctx.arc(-4, 0, 15, 0, Math.PI * 2);
          ctx.fill();

          // Mandíbulas frontais
          ctx.beginPath();
          ctx.moveTo(6, -10);
          ctx.lineTo(24, -5);
          ctx.lineTo(24, -1.8);
          ctx.lineTo(8, -2.2);
          ctx.moveTo(6, 10);
          ctx.lineTo(24, 5);
          ctx.lineTo(24, 1.8);
          ctx.lineTo(8, 2.2);
          ctx.fill();

          // Cabine lateral assimétrica
          ctx.fillStyle = '#627ea6';
          ctx.fillRect(2, 11, 11, 4.5);

          // Barra luminosa de hiperpropulsão
          ctx.strokeStyle = '#38f9ff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(-4, 0, 15.5, Math.PI * 0.72, Math.PI * 1.28);
          ctx.stroke();
          break;

        case 'quadWingA':
          // Caça de ataque com nariz longo e quatro pontas de canhão
          ctx.fillStyle = '#4b6180';
          ctx.beginPath();
          ctx.moveTo(22, 0);
          ctx.lineTo(-12, -3.5);
          ctx.lineTo(-16, -14);
          ctx.lineTo(-19, -14);
          ctx.lineTo(-17, -3.5);
          ctx.lineTo(-17, 3.5);
          ctx.lineTo(-19, 14);
          ctx.lineTo(-16, 14);
          ctx.lineTo(-12, 3.5);
          ctx.closePath();
          ctx.fill();

          // Faixa carmesim de esquadrão e motores duplos
          ctx.fillStyle = '#ff4b72';
          ctx.fillRect(-8, -1.5, 14, 3);
          ctx.fillRect(-20, -8, 3.5, 3);
          ctx.fillRect(-20, 5, 3.5, 3);
          break;

        case 'splitWingB':
          // Caça avançado de asas bipartidas em tesoura e motores ciano
          ctx.fillStyle = '#384c6b';
          ctx.beginPath();
          ctx.moveTo(24, 0);
          ctx.lineTo(-8, -3);
          ctx.lineTo(-14, -15);
          ctx.lineTo(-18, -12);
          ctx.lineTo(-13, 0);
          ctx.lineTo(-18, 12);
          ctx.lineTo(-14, 15);
          ctx.lineTo(-8, 3);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#38f9ff';
          ctx.fillRect(-10, -1.4, 18, 2.8);
          ctx.fillRect(-19, -6, 3.5, 2.8);
          ctx.fillRect(-19, 3.2, 3.5, 2.8);
          break;
      }

      ctx.restore();
    }
  }

  /* ==========================================================================
     SISTEMA DE EFEITOS VISUAIS DO TABULEIRO (SABRE, PARTÍCULAS, TEXTO FLUTUANTE)
     ========================================================================== */
  class BoardFXManager {
    constructor(reducedMotion) {
      this.reducedMotion = reducedMotion;
      this.slashes = [];
      this.particles = [];
      this.shockwaves = [];
      this.popups = [];
      this.dropTrails = [];
      this.maxParticles = reducedMotion ? 45 : 220;
    }

    setBudget(maxP) {
      this.maxParticles = this.reducedMotion ? 45 : maxP;
    }

    clear() {
      this.slashes.length = 0;
      this.particles.length = 0;
      this.shockwaves.length = 0;
      this.popups.length = 0;
      this.dropTrails.length = 0;
    }

    addDropTrail(colStart, colEnd, yFrom, yTo, color) {
      if (this.reducedMotion || yTo <= yFrom) return;
      this.dropTrails.push({
        colStart,
        colEnd,
        yFrom,
        yTo,
        color,
        life: 0,
        maxLife: 0.24
      });
    }

    addLineClearFX(rows, rowColors, points, label, combo) {
      const intensity = rows.length; // 1..4
      const saberColors = ['#38f9ff', '#22f298', '#ffd633', '#ff2a6d'];
      const bladeColor = saberColors[Math.min(3, intensity - 1)];

      // Corte horizontal de sabre de luz para cada linha eliminada
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const visRow = rows[rIdx] - HIDDEN_ROWS;
        if (visRow < 0) continue;

        this.slashes.push({
          row: visRow,
          color: bladeColor,
          intensity,
          life: 0,
          maxLife: 0.32 + intensity * 0.05
        });

        // Onda de choque discreta no centro da linha
        if (!this.reducedMotion && this.shockwaves.length < 8) {
          this.shockwaves.push({
            col: COLS * 0.5,
            row: visRow + 0.5,
            r: 0.3,
            maxR: 3.5 + intensity * 1.4,
            color: bladeColor,
            life: 0,
            maxLife: 0.38
          });
        }

        // Fragmentação dos blocos em partículas luminosas e faíscas
        const perCell = this.reducedMotion ? 1 : Math.min(6, 2 + intensity);
        const colorsInRow = rowColors[rIdx] || [];
        for (let c = 0; c < COLS; c++) {
          const cellColor = colorsInRow[c] || bladeColor;
          for (let p = 0; p < perCell; p++) {
            if (this.particles.length >= this.maxParticles) break;
            const angle = Math.random() * Math.PI * 2;
            const speed = (2.2 + Math.random() * (4.5 + intensity * 1.6));
            this.particles.push({
              x: c + 0.5 + (Math.random() - 0.5) * 0.6,
              y: visRow + 0.5 + (Math.random() - 0.5) * 0.6,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.6,
              size: 0.11 + Math.random() * 0.16,
              color: p % 2 === 0 ? cellColor : '#ffffff',
              life: 0,
              maxLife: 0.38 + Math.random() * 0.32
            });
          }
        }
      }

      // Pontuação flutuante sobre as linhas eliminadas
      const avgVisRow = Math.max(2, (rows[0] - HIDDEN_ROWS));
      const text = combo > 1 ? `+${points} (${label} • x${combo})` : `+${points} ${label}`;
      this.popups.push({
        x: COLS * 0.5,
        y: avgVisRow,
        text,
        color: intensity >= 4 ? '#ffd633' : '#7df9ff',
        life: 0,
        maxLife: 1.05
      });
    }

    addDisintegrationRow(visRow, rowCells) {
      for (let c = 0; c < COLS; c++) {
        const type = rowCells[c];
        if (!type) continue;
        if (this.particles.length >= this.maxParticles) break;
        const def = PIECES[type];
        this.particles.push({
          x: c + 0.5,
          y: visRow + 0.5,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -0.8 - Math.random() * 2.2,
          size: 0.2,
          color: def ? def.color : '#ff3366',
          life: 0,
          maxLife: 0.65 + Math.random() * 0.3
        });
      }
    }

    update(dt) {
      for (let i = this.dropTrails.length - 1; i >= 0; i--) {
        this.dropTrails[i].life += dt;
        if (this.dropTrails[i].life >= this.dropTrails[i].maxLife) {
          this.dropTrails.splice(i, 1);
        }
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life += dt;
        if (this.slashes[i].life >= this.slashes[i].maxLife) {
          this.slashes.splice(i, 1);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life += dt;
        const t = sw.life / sw.maxLife;
        sw.r = 0.4 + (sw.maxR - 0.4) * t;
        if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 8.5 * dt; // Gravidade suave nos fragmentos
        if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life += dt;
        pop.y -= 1.45 * dt;
        if (pop.life >= pop.maxLife) this.popups.splice(i, 1);
      }
    }

    render(ctx, cellSize) {
      // 1. Rastro luminoso da queda instantânea
      for (let i = 0; i < this.dropTrails.length; i++) {
        const tr = this.dropTrails[i];
        const alpha = (1 - tr.life / tr.maxLife) * 0.42;
        const x = tr.colStart * cellSize;
        const w = (tr.colEnd - tr.colStart + 1) * cellSize;
        const y1 = Math.max(0, tr.yFrom * cellSize);
        const y2 = Math.max(y1, tr.yTo * cellSize);

        const grad = ctx.createLinearGradient(0, y1, 0, y2);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(1, tr.color);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y1, Math.max(2, w - 4), y2 - y1);
        ctx.restore();
      }

      // 2. Ondas de choque
      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        const alpha = (1 - sw.life / sw.maxLife) * 0.55;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          sw.col * cellSize,
          sw.row * cellSize,
          sw.r * cellSize,
          sw.r * cellSize * 0.35,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // 3. Cortes horizontais de sabre de luz
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const t = sl.life / sl.maxLife;
        const progress = Math.min(1, t * 3.2);
        const fade = 1 - Math.pow(t, 1.5);
        const cy = (sl.row + 0.5) * cellSize;
        const width = COLS * cellSize * progress;
        const bladeH = Math.max(4, cellSize * (0.28 + sl.intensity * 0.08) * fade);

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = sl.color;
        ctx.fillRect(0, cy - bladeH, width, bladeH * 2);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, cy - bladeH * 0.42, width, bladeH * 0.84);
        ctx.restore();
      }

      // 4. Partículas e faíscas
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const alpha = 1 - pt.life / pt.maxLife;
        const sz = Math.max(2, pt.size * cellSize * alpha);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x * cellSize - sz * 0.5, pt.y * cellSize - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 5. Pontuação flutuante
      for (let i = 0; i < this.popups.length; i++) {
        const pop = this.popups[i];
        const alpha = 1 - Math.pow(pop.life / pop.maxLife, 1.6);
        const fontSize = Math.max(11, Math.round(cellSize * 0.52));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#020816';
        ctx.fillText(pop.text, pop.x * cellSize + 1, pop.y * cellSize + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x * cellSize, pop.y * cellSize);
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
     CONTROLADOR PRINCIPAL DO JOGO STAR WARS
     ========================================================================== */
  class KyberFallGame {
    constructor() {
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.storage = new StorageManager();
      this.audio = new AudioSynthesizer(this.storage);

      // Elementos DOM
      this.dom = {
        appShell: document.getElementById('app-shell'),
        spaceCanvas: document.getElementById('space-bg'),
        boardStage: document.getElementById('board-stage'),
        saberFrame: document.getElementById('saber-frame'),
        gameCanvas: document.getElementById('game-canvas'),
        holdCanvas: document.getElementById('hold-canvas'),
        nextCanvas: document.getElementById('next-canvas'),
        holdCard: document.getElementById('hold-trigger-card'),
        tacticalBanner: document.getElementById('tactical-banner'),
        comboChip: document.getElementById('combo-chip'),
        hudCombo: document.getElementById('hud-combo'),
        hudScore: document.getElementById('hud-score'),
        hudBest: document.getElementById('hud-best'),
        hudLevel: document.getElementById('hud-level'),
        hudLines: document.getElementById('hud-lines'),
        hudScoreDesk: document.getElementById('hud-score-desk'),
        hudBestDesk: document.getElementById('hud-best-desk'),
        hudLevelDesk: document.getElementById('hud-level-desk'),
        hudLinesDesk: document.getElementById('hud-lines-desk'),
        idleBest: document.getElementById('idle-best-score'),
        overlayIdle: document.getElementById('overlay-idle'),
        overlayPaused: document.getElementById('overlay-paused'),
        overlayGameOver: document.getElementById('overlay-gameover'),
        goScore: document.getElementById('go-score'),
        goBest: document.getElementById('go-best'),
        goLevel: document.getElementById('go-level'),
        goLines: document.getElementById('go-lines'),
        newRecordBadge: document.getElementById('new-record-badge'),
        btnStartGame: document.getElementById('btn-start-game'),
        btnResume: document.getElementById('btn-resume'),
        btnRestartPause: document.getElementById('btn-restart-pause'),
        btnMenuPause: document.getElementById('btn-menu-pause'),
        btnPlayAgain: document.getElementById('btn-play-again'),
        btnMenuGameOver: document.getElementById('btn-menu-gameover'),
        btnPauseTop: document.getElementById('btn-pause-top'),
        btnRestartTop: document.getElementById('btn-restart-top'),
        btnStartSide: document.getElementById('btn-start-side'),
        btnRestartSide: document.getElementById('btn-restart-side'),
        btnHoldSide: document.getElementById('btn-hold-side'),
        btnAudioTop: document.getElementById('btn-audio-top'),
        btnAudioIdle: document.getElementById('btn-audio-idle'),
        btnAudioPause: document.getElementById('btn-audio-pause'),
        volTop: document.getElementById('volume-top'),
        volIdle: document.getElementById('volume-idle'),
        volPause: document.getElementById('volume-pause'),
        touchConsole: document.getElementById('touch-console')
      };

      // Detecção de dispositivo tátil para destacar instruções adequadas
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        document.body.classList.add('is-touch-device');
      }

      this.gameCtx = this.dom.gameCanvas.getContext('2d');
      this.holdCtx = this.dom.holdCanvas.getContext('2d');
      this.nextCtx = this.dom.nextCanvas.getContext('2d');

      this.space = new SpaceBackdropRenderer(this.dom.spaceCanvas, this.reducedMotion);
      this.fx = new BoardFXManager(this.reducedMotion);

      // Dimensões renderizadas do tabuleiro
      this.cellSize = 24;
      this.dpr = 1;
      this.miniMetrics = { w: 88, holdH: 60, nextH: 186, cell: 15 };

      // Estado da partida
      this.state = STATES.IDLE;
      this.grid = this._createEmptyGrid();
      this.bag = [];
      this.nextQueue = [];
      this.activePiece = null;
      this.heldType = null;
      this.canHold = true;

      // Estatísticas
      const savedBest = parseInt(this.storage.get('kyberfall_best_score', '0'), 10);
      this.bestScore = Number.isFinite(savedBest) && savedBest >= 0 ? savedBest : 0;
      this.score = 0;
      this.level = 1;
      this.lines = 0;
      this.combo = -1;
      this.backToBack = false;
      this.isNewRecord = false;

      // Temporizadores de física da peça
      this.dropAccumulator = 0;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.maxLockResets = 14;
      this.lockDelayMs = 500;

      // Animação progressiva de desintegração no Game Over
      this.gameOverSequence = {
        active: false,
        rowCursor: TOTAL_ROWS - 1,
        stepTimer: 0,
        dimFactor: 0,
        modalShown: false
      };

      // Controle de repetição contínua (DAS / ARR) para teclado e botões virtuais
      this.inputState = {
        horizDir: 0,
        leftHeld: false,
        rightHeld: false,
        softDropHeld: false,
        dasTimer: 0,
        arrTimer: 0,
        softTimer: 0,
        dasDelay: 0.145,
        arrRate: 0.042,
        softRate: 0.038
      };

      // Estado de gestos por Pointer Events no tabuleiro
      this.gesture = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        startTime: 0,
        anchorX: 0,
        anchorY: 0,
        movedCells: false,
        droppedCells: false,
        consumed: false,
        samples: []
      };

      // Monitoramento automático de performance (FPS)
      this.fpsMonitor = { frames: 0, elapsed: 0 };
      this.bannerTimeout = null;
      this.pulseTimeout = null;

      this._syncAudioUI();
      this._updateHUD();
      this._resizeAll();
      this._renderMiniPanels();
      this._bindEvents();

      // Loop único controlado por deltaTime
      this.lastFrameTime = performance.now();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _createEmptyGrid() {
      return Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
    }

    /* ========================================================================
       CONTROLE DE ESTADOS E TRANSIÇÕES
       ======================================================================== */
    setState(nextState) {
      if (this.state === nextState) return;
      this.state = nextState;
      this.dom.appShell.dataset.state = nextState;
      this._clearHeldInputs();

      // Visibilidade dos painéis holográficos
      this._toggleOverlay(this.dom.overlayIdle, nextState === STATES.IDLE);
      this._toggleOverlay(this.dom.overlayPaused, nextState === STATES.PAUSED);

      if (nextState !== STATES.GAME_OVER) {
        this._toggleOverlay(this.dom.overlayGameOver, false);
      }
    }

    _toggleOverlay(el, show) {
      if (show) {
        el.hidden = false;
        // Garante transição suave no próximo quadro
        requestAnimationFrame(() => el.classList.add('is-active'));
      } else {
        el.classList.remove('is-active');
        el.hidden = true;
      }
    }

    startNewGame() {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      this.audio.unlock(true);
      this.audio.play('ui');

      this.grid = this._createEmptyGrid();
      this.bag = [];
      this.nextQueue = [];
      this.heldType = null;
      this.canHold = true;

      this.score = 0;
      this.level = 1;
      this.lines = 0;
      this.combo = -1;
      this.backToBack = false;
      this.isNewRecord = false;

      this.dropAccumulator = 0;
      this.lockTimer = 0;
      this.lockResets = 0;

      this.gameOverSequence.active = false;
      this.gameOverSequence.dimFactor = 0;
      this.gameOverSequence.modalShown = false;

      this.fx.clear();
      this._toggleOverlay(this.dom.overlayGameOver, false);

      this._refillQueue();
      this._spawnNextPiece();
      this._updateComboUI();
      this._updateHUD();
      this._renderMiniPanels();
      this.setState(STATES.RUNNING);
    }

    pauseGame() {
      if (this.state !== STATES.RUNNING) return;
      this.audio.play('ui');
      this.setState(STATES.PAUSED);
    }

    resumeGame() {
      if (this.state !== STATES.PAUSED) return;
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      this.audio.unlock(true);
      this.audio.play('ui');
      this.setState(STATES.RUNNING);
    }

    togglePause() {
      if (this.state === STATES.RUNNING) {
        this.pauseGame();
      } else if (this.state === STATES.PAUSED) {
        this.resumeGame();
      } else if (this.state === STATES.IDLE || this.state === STATES.GAME_OVER) {
        this.startNewGame();
      }
    }

    returnToMenu() {
      this.audio.play('ui');
      this.grid = this._createEmptyGrid();
      this.activePiece = null;
      this.heldType = null;
      this.nextQueue = [];
      this.fx.clear();
      this.gameOverSequence.active = false;
      this.gameOverSequence.dimFactor = 0;
      this._renderMiniPanels();
      this._updateHUD();
      this.setState(STATES.IDLE);
    }

    _triggerGameOver() {
      if (this.state === STATES.GAME_OVER) return;
      this.activePiece = null;
      this.audio.play('gameOver');
      this.setState(STATES.GAME_OVER);

      // Prepara resultados finais
      this.dom.goScore.textContent = this._fmt(this.score);
      this.dom.goBest.textContent = this._fmt(this.bestScore);
      this.dom.goLevel.textContent = String(this.level);
      this.dom.goLines.textContent = String(this.lines);
      this.dom.newRecordBadge.hidden = !this.isNewRecord;

      // Inicia desintegração progressiva dos blocos antes de revelar o painel
      this.gameOverSequence.active = true;
      this.gameOverSequence.rowCursor = HIDDEN_ROWS;
      this.gameOverSequence.stepTimer = 0;
      this.gameOverSequence.dimFactor = 0;
      this.gameOverSequence.modalShown = false;
    }

    /* ========================================================================
       DISTRIBUIÇÃO EQUILIBRADA (7-BAG), SPAWN, MOVIMENTO, ROTAÇÃO E COLISÃO
       ======================================================================== */
    _refillQueue() {
      while (this.nextQueue.length < 7) {
        if (this.bag.length === 0) {
          this.bag = PIECE_TYPES.slice();
          for (let i = this.bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = this.bag[i];
            this.bag[i] = this.bag[j];
            this.bag[j] = tmp;
          }
        }
        this.nextQueue.push(this.bag.pop());
      }
    }

    _createPieceInstance(type) {
      const def = PIECES[type];
      const spawnX = Math.floor((COLS - def.size) / 2);
      // Posiciona a nova peça exatamente na entrada das 20 linhas visíveis
      const spawnY = type === 'I' ? HIDDEN_ROWS - 1 : HIDDEN_ROWS;
      return {
        type,
        rot: 0,
        x: spawnX,
        y: spawnY,
        visX: spawnX,
        visY: spawnY,
        rotAnim: 0
      };
    }

    _spawnNextPiece() {
      this._refillQueue();
      const nextType = this.nextQueue.shift();
      this._refillQueue();

      const piece = this._createPieceInstance(nextType);
      this.canHold = true;
      this.dom.holdCard.classList.remove('is-locked');
      if (this.dom.btnHoldSide) this.dom.btnHoldSide.classList.remove('is-locked');

      // Encerra a partida quando não houver espaço para inserir uma nova peça
      if (!this._isValid(piece.type, piece.rot, piece.x, piece.y)) {
        this._renderMiniPanels();
        this._triggerGameOver();
        return false;
      }

      this.activePiece = piece;
      this.dropAccumulator = 0;
      this.lockTimer = 0;
      this.lockResets = 0;
      this._renderMiniPanels();
      return true;
    }

    _isValid(type, rot, px, py) {
      const cells = PIECES[type].shapes[rot];
      for (let i = 0; i < cells.length; i++) {
        const cx = px + cells[i][0];
        const cy = py + cells[i][1];
        if (cx < 0 || cx >= COLS || cy >= TOTAL_ROWS) return false;
        if (cy >= 0 && this.grid[cy][cx] !== null) return false;
      }
      return true;
    }

    _isGrounded() {
      if (!this.activePiece) return false;
      const p = this.activePiece;
      return !this._isValid(p.type, p.rot, p.x, p.y + 1);
    }

    _registerAdjustment() {
      if (this._isGrounded() && this.lockResets < this.maxLockResets) {
        this.lockTimer = 0;
        this.lockResets++;
      }
    }

    moveHorizontal(dx) {
      if (this.state !== STATES.RUNNING || !this.activePiece) return false;
      const p = this.activePiece;
      if (this._isValid(p.type, p.rot, p.x + dx, p.y)) {
        p.x += dx;
        this._registerAdjustment();
        this.audio.play('move');
        return true;
      }
      return false;
    }

    rotatePiece(dir = 1) {
      if (this.state !== STATES.RUNNING || !this.activePiece) return false;
      const p = this.activePiece;
      if (p.type === 'O') {
        this.audio.play('rotate');
        return true;
      }

      const nextRot = (p.rot + (dir === 1 ? 1 : 3)) % 4;
      const key = `${p.rot}>${nextRot}`;
      const table = p.type === 'I' ? KICKS_I[key] : KICKS_JLSTZ[key];

      for (let i = 0; i < table.length; i++) {
        const kx = table[i][0];
        const ky = table[i][1];
        if (this._isValid(p.type, nextRot, p.x + kx, p.y + ky)) {
          p.x += kx;
          p.y += ky;
          p.rot = nextRot;
          p.rotAnim = dir * 0.25;
          this._registerAdjustment();
          this.audio.play('rotate');
          return true;
        }
      }
      return false;
    }

    softDropStep() {
      if (this.state !== STATES.RUNNING || !this.activePiece) return false;
      const p = this.activePiece;
      if (this._isValid(p.type, p.rot, p.x, p.y + 1)) {
        p.y += 1;
        this.dropAccumulator = 0;
        this._addScore(1);
        return true;
      }
      return false;
    }

    hardDrop() {
      if (this.state !== STATES.RUNNING || !this.activePiece) return;
      const p = this.activePiece;
      const ghostY = this._getGhostY();
      const distance = Math.max(0, ghostY - p.y);

      if (distance > 0) {
        const cells = PIECES[p.type].shapes[p.rot];
        let minCol = COLS;
        let maxCol = 0;
        let minRow = TOTAL_ROWS;
        let maxRow = 0;
        for (let i = 0; i < cells.length; i++) {
          minCol = Math.min(minCol, p.x + cells[i][0]);
          maxCol = Math.max(maxCol, p.x + cells[i][0]);
          minRow = Math.min(minRow, p.y + cells[i][1]);
          maxRow = Math.max(maxRow, ghostY + cells[i][1]);
        }
        this.fx.addDropTrail(
          minCol,
          maxCol,
          minRow - HIDDEN_ROWS,
          maxRow - HIDDEN_ROWS + 1,
          PIECES[p.type].color
        );
        this._addScore(distance * 2);
      }

      p.y = ghostY;
      p.visY = ghostY;
      this.audio.play('hardDrop');
      this._lockActivePiece(true);
    }

    holdPiece() {
      if (this.state !== STATES.RUNNING || !this.activePiece || !this.canHold) return;
      const currentType = this.activePiece.type;

      if (this.heldType === null) {
        this.heldType = currentType;
        if (!this._spawnNextPiece()) return;
      } else {
        const swapType = this.heldType;
        this.heldType = currentType;
        const swapped = this._createPieceInstance(swapType);
        if (!this._isValid(swapped.type, swapped.rot, swapped.x, swapped.y)) {
          this._renderMiniPanels();
          this._triggerGameOver();
          return;
        }
        this.activePiece = swapped;
        this.dropAccumulator = 0;
        this.lockTimer = 0;
        this.lockResets = 0;
      }

      this.canHold = false;
      this.dom.holdCard.classList.add('is-locked');
      if (this.dom.btnHoldSide) this.dom.btnHoldSide.classList.add('is-locked');
      this.audio.play('hold');
      this._renderMiniPanels();
    }

    _getGhostY() {
      if (!this.activePiece) return 0;
      const p = this.activePiece;
      let gy = p.y;
      while (this._isValid(p.type, p.rot, p.x, gy + 1)) {
        gy++;
      }
      return gy;
    }

    _getDropIntervalMs() {
      // Aumenta gradualmente a velocidade a cada nível
      return Math.max(52, Math.round(860 * Math.pow(0.835, this.level - 1)));
    }

    _lockActivePiece(fromHardDrop = false) {
      if (!this.activePiece) return;
      const p = this.activePiece;
      const cells = PIECES[p.type].shapes[p.rot];
      let allHidden = true;

      for (let i = 0; i < cells.length; i++) {
        const cx = p.x + cells[i][0];
        const cy = p.y + cells[i][1];
        if (cy >= 0 && cy < TOTAL_ROWS && cx >= 0 && cx < COLS) {
          this.grid[cy][cx] = p.type;
        }
        if (cy >= HIDDEN_ROWS) {
          allHidden = false;
        }
      }

      if (!fromHardDrop) {
        this.audio.play('lock');
      }

      if (allHidden) {
        this._triggerGameOver();
        return;
      }

      this._processCompletedLines();
      if (this.state === STATES.RUNNING) {
        this._spawnNextPiece();
      }
    }

    _processCompletedLines() {
      const fullRows = [];
      const rowColors = [];

      for (let r = 0; r < TOTAL_ROWS; r++) {
        let complete = true;
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] === null) {
            complete = false;
            break;
          }
        }
        if (complete) {
          fullRows.push(r);
          rowColors.push(this.grid[r].map((t) => (t ? PIECES[t].color : '#38f9ff')));
        }
      }

      if (fullRows.length === 0) {
        this.combo = -1;
        this._updateComboUI();
        return;
      }

      const cleared = fullRows.length;
      this.combo += 1;

      // Remove linhas preenchidas e insere novas linhas vazias no topo
      const nextGrid = [];
      for (let r = 0; r < TOTAL_ROWS; r++) {
        if (!fullRows.includes(r)) {
          nextGrid.push(this.grid[r]);
        }
      }
      while (nextGrid.length < TOTAL_ROWS) {
        nextGrid.unshift(Array(COLS).fill(null));
      }
      this.grid = nextGrid;

      // Cálculo de pontuação progressiva, combos e bonificações
      const baseTable = [0, 100, 300, 500, 800];
      let clearPoints = (baseTable[Math.min(4, cleared)] || cleared * 220) * this.level;

      const labels = ['', 'CORTE SIMPLES', 'CORTE DUPLO', 'IMPACTO TRIPLO', 'SABRE QUÁDRUPLO'];
      let label = labels[Math.min(4, cleared)];

      if (cleared >= 4) {
        if (this.backToBack) {
          clearPoints = Math.round(clearPoints * 1.5);
          label = 'B2B QUÁDRUPLO';
        }
        this.backToBack = true;
      } else {
        this.backToBack = false;
      }

      const comboBonus = this.combo > 0 ? 50 * this.combo * this.level : 0;
      const totalEarned = clearPoints + comboBonus;
      this._addScore(totalEarned);

      // Atualiza linhas e progressão de nível
      const prevLevel = this.level;
      this.lines += cleared;
      this.level = Math.floor(this.lines / 10) + 1;

      // Efeitos especiais e áudio exclusivo de sabre (lightsaber-clash.mp3)
      this.fx.addLineClearFX(fullRows, rowColors, totalEarned, label, this.combo + 1);
      this.audio.play('lineClear', cleared);
      if (cleared >= 2 && this.audio.saberFailed && !this.audio.saberBuffer) {
        this.audio.play('explosion');
      }

      if (this.combo >= 1) {
        if (this.audio.saberFailed && !this.audio.saberBuffer) {
          this.audio.play('combo', this.combo);
        }
        this._pulseSaberFrame('is-combo-pulse');
        this._showTacticalBanner(`COMBO x${this.combo + 1} • ${label}`, true);
      } else if (cleared >= 4) {
        this._pulseSaberFrame('is-combo-pulse');
        this._showTacticalBanner(label, true);
      }

      if (this.level > prevLevel) {
        this.audio.play('levelUp');
        this.space.triggerHyperspace();
        this._pulseSaberFrame('is-level-pulse');
        this._showTacticalBanner(`SALTO HIPERESPACIAL • NÍVEL ${this.level}`, false);
      }

      this._updateComboUI();
      this._updateHUD();
    }

    _addScore(pts) {
      if (pts <= 0) return;
      this.score += pts;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.isNewRecord = true;
        this.storage.set('kyberfall_best_score', this.bestScore);
      }
      this._updateHUD();
    }

    /* ========================================================================
       ATUALIZAÇÃO DE INTERFACE, HUD E EFEITOS DE BORDA
       ======================================================================== */
    _fmt(num) {
      return num.toLocaleString('pt-BR');
    }

    _updateHUD() {
      const s = this._fmt(this.score);
      const b = this._fmt(this.bestScore);
      const lv = String(this.level);
      const ln = String(this.lines);

      this.dom.hudScore.textContent = s;
      this.dom.hudBest.textContent = b;
      this.dom.hudLevel.textContent = lv;
      this.dom.hudLines.textContent = ln;

      this.dom.hudScoreDesk.textContent = s;
      this.dom.hudBestDesk.textContent = b;
      this.dom.hudLevelDesk.textContent = lv;
      this.dom.hudLinesDesk.textContent = ln;

      this.dom.idleBest.textContent = b;
    }

    _updateComboUI() {
      if (this.combo >= 1) {
        this.dom.hudCombo.textContent = `x${this.combo + 1}`;
        this.dom.comboChip.classList.add('is-active');
      } else {
        this.dom.hudCombo.textContent = 'x1';
        this.dom.comboChip.classList.remove('is-active');
      }
    }

    _showTacticalBanner(message, isGold) {
      const el = this.dom.tacticalBanner;
      el.textContent = message;
      el.classList.toggle('is-gold', Boolean(isGold));
      el.classList.add('is-visible');

      if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
      this.bannerTimeout = setTimeout(() => {
        el.classList.remove('is-visible');
      }, 1350);
    }

    _pulseSaberFrame(cls) {
      const frame = this.dom.saberFrame;
      frame.classList.remove('is-combo-pulse', 'is-level-pulse');
      void frame.offsetWidth;
      frame.classList.add(cls);

      if (this.pulseTimeout) clearTimeout(this.pulseTimeout);
      this.pulseTimeout = setTimeout(() => {
        frame.classList.remove('is-combo-pulse', 'is-level-pulse');
      }, 900);
    }

    _syncAudioUI() {
      const muted = this.audio.muted;
      const pct = Math.round(this.audio.volume * 100);

      document.body.classList.toggle('is-muted', muted);
      this.dom.btnAudioTop.setAttribute('aria-pressed', String(muted));
      this.dom.btnAudioIdle.setAttribute('aria-pressed', String(muted));
      this.dom.btnAudioPause.setAttribute('aria-pressed', String(muted));

      const label = muted ? 'SOM: DESATIVADO' : 'SOM: ATIVADO';
      this.dom.btnAudioIdle.textContent = label;
      this.dom.btnAudioPause.textContent = label;

      this.dom.volTop.value = String(pct);
      this.dom.volIdle.value = String(pct);
      this.dom.volPause.value = String(pct);
    }

    /* ========================================================================
       LOOP PRINCIPAL (REQUESTANIMATIONFRAME + DELTATIME)
       ======================================================================== */
    _loop(now) {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      // Monitoramento automático de performance para dispositivos menos potentes
      this.fpsMonitor.frames++;
      this.fpsMonitor.elapsed += rawDt;
      if (this.fpsMonitor.elapsed >= 2.0) {
        const fps = this.fpsMonitor.frames / this.fpsMonitor.elapsed;
        if (fps < 42) {
          this.space.setQuality(0.55);
          this.fx.setBudget(90);
        } else if (fps > 55) {
          this.space.setQuality(1);
          this.fx.setBudget(220);
        }
        this.fpsMonitor.frames = 0;
        this.fpsMonitor.elapsed = 0;
      }

      this.space.update(dt);
      this.space.render();

      if (this.state === STATES.RUNNING) {
        this._updateContinuousInput(dt);
        this._updateGameplay(dt);
      } else if (this.state === STATES.GAME_OVER && this.gameOverSequence.active) {
        this._updateGameOverSequence(dt);
      }

      this.fx.update(dt);
      this._renderBoard();

      requestAnimationFrame(this._loop);
    }

    _updateContinuousInput(dt) {
      const inp = this.inputState;

      // Movimentação horizontal contínua (DAS + ARR)
      if (inp.horizDir !== 0) {
        inp.dasTimer += dt;
        if (inp.dasTimer >= inp.dasDelay) {
          inp.arrTimer += dt;
          while (inp.arrTimer >= inp.arrRate) {
            inp.arrTimer -= inp.arrRate;
            if (!this.moveHorizontal(inp.horizDir)) break;
          }
        }
      }

      // Queda acelerada contínua
      if (inp.softDropHeld) {
        inp.softTimer += dt;
        while (inp.softTimer >= inp.softRate) {
          inp.softTimer -= inp.softRate;
          if (!this.softDropStep()) break;
        }
      }
    }

    _updateGameplay(dt) {
      const p = this.activePiece;
      if (!p) return;

      // Interpolação visual suave para movimentação e rotação
      const lerp = this.reducedMotion ? 1 : Math.min(1, dt * 26);
      p.visX += (p.x - p.visX) * lerp;
      p.visY += (p.y - p.visY) * lerp;
      p.rotAnim *= Math.max(0, 1 - dt * 18);

      // Gravidade baseada em deltaTime
      const dropIntervalSec = this._getDropIntervalMs() / 1000;
      if (!this._isGrounded()) {
        this.dropAccumulator += dt;
        while (this.dropAccumulator >= dropIntervalSec) {
          this.dropAccumulator -= dropIntervalSec;
          if (this._isValid(p.type, p.rot, p.x, p.y + 1)) {
            p.y += 1;
          } else {
            this.dropAccumulator = 0;
            break;
          }
        }
      } else {
        this.dropAccumulator = 0;
        this.lockTimer += dt * 1000;
        if (this.lockTimer >= this.lockDelayMs) {
          this._lockActivePiece(false);
        }
      }
    }

    _updateGameOverSequence(dt) {
      const seq = this.gameOverSequence;
      seq.dimFactor = Math.min(0.68, seq.dimFactor + dt * 0.95);
      seq.stepTimer += dt;

      while (seq.stepTimer >= 0.028 && seq.rowCursor < TOTAL_ROWS) {
        seq.stepTimer -= 0.028;
        const r = seq.rowCursor;
        const visRow = r - HIDDEN_ROWS;
        if (visRow >= 0) {
          this.fx.addDisintegrationRow(visRow, this.grid[r]);
        }
        this.grid[r].fill(null);
        seq.rowCursor++;
      }

      if (seq.rowCursor >= TOTAL_ROWS && !seq.modalShown) {
        seq.modalShown = true;
        seq.active = false;
        this._toggleOverlay(this.dom.overlayGameOver, true);
      }
    }

    /* ========================================================================
       RENDERIZAÇÃO HOLOGRÁFICA DO TABULEIRO E BLOCOS 3D ESTILIZADOS
       ======================================================================== */
    _resizeAll() {
      this.space.resize();

      // Calcula maior tamanho inteiro de célula 12x20 que cabe perfeitamente no palco
      const stageRect = this.dom.boardStage.getBoundingClientRect();
      const padW = Math.max(120, stageRect.width - 10);
      const padH = Math.max(200, stageRect.height - 8);

      const cellByW = Math.floor(padW / COLS);
      const cellByH = Math.floor(padH / VISIBLE_ROWS);
      this.cellSize = Math.max(12, Math.min(cellByW, cellByH));

      const cssW = this.cellSize * COLS;
      const cssH = this.cellSize * VISIBLE_ROWS;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      const canvas = this.dom.gameCanvas;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.round(cssW * this.dpr);
      canvas.height = Math.round(cssH * this.dpr);
      this.gameCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Ajusta resolução dos mini-canvases conforme espaço disponível e devicePixelRatio
      const compactWings = window.innerWidth < 820 && !(window.innerHeight <= 540 && window.innerWidth > window.innerHeight);
      if (compactWings) {
        this.miniMetrics = { w: 48, holdH: 38, nextH: 120, cell: 10 };
      } else {
        this.miniMetrics = { w: 96, holdH: 66, nextH: 198, cell: 16 };
      }

      this._setupMiniCanvas(this.dom.holdCanvas, this.holdCtx, this.miniMetrics.w, this.miniMetrics.holdH);
      this._setupMiniCanvas(this.dom.nextCanvas, this.nextCtx, this.miniMetrics.w, this.miniMetrics.nextH);
      this._renderMiniPanels();
    }

    _setupMiniCanvas(canvas, ctx, logicalW, logicalH) {
      const dpr = this.dpr;
      canvas.style.width = `${logicalW}px`;
      canvas.style.height = `${logicalH}px`;
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _renderBoard() {
      const ctx = this.gameCtx;
      const cs = this.cellSize;
      const w = COLS * cs;
      const h = VISIBLE_ROWS * cs;

      // Fundo holográfico translúcido controlado
      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, 'rgba(4, 11, 26, 0.86)');
      bg.addColorStop(0.5, 'rgba(6, 16, 36, 0.82)');
      bg.addColorStop(1, 'rgba(3, 8, 20, 0.9)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Grade holográfica sutil e marcadores táticos
      ctx.strokeStyle = 'rgba(56, 249, 255, 0.075)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 1; c < COLS; c++) {
        const x = c * cs + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let r = 1; r < VISIBLE_ROWS; r++) {
        const y = r * cs + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Blocos fixados no tabuleiro
      for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
        const visRow = r - HIDDEN_ROWS;
        for (let c = 0; c < COLS; c++) {
          const type = this.grid[r][c];
          if (type) {
            this._drawKyberBlock(ctx, c * cs, visRow * cs, cs, PIECES[type], 1);
          }
        }
      }

      // Ghost Piece (projeção holográfica da aterrissagem) e Peça Ativa
      if (this.activePiece && (this.state === STATES.RUNNING || this.state === STATES.PAUSED)) {
        const p = this.activePiece;
        const def = PIECES[p.type];
        const cells = def.shapes[p.rot];
        const ghostY = this._getGhostY();

        // Projeção de aterrissagem
        if (ghostY > p.y) {
          for (let i = 0; i < cells.length; i++) {
            const gx = p.x + cells[i][0];
            const gy = ghostY + cells[i][1] - HIDDEN_ROWS;
            if (gy >= 0) {
              this._drawGhostCell(ctx, gx * cs, gy * cs, cs, def);
            }
          }
        }

        // Peça ativa com interpolação suave
        ctx.save();
        if (Math.abs(p.rotAnim) > 0.005 && !this.reducedMotion) {
          const centerOffset = def.size * 0.5;
          const cx = (p.visX + centerOffset) * cs;
          const cy = (p.visY - HIDDEN_ROWS + centerOffset) * cs;
          ctx.translate(cx, cy);
          ctx.rotate(p.rotAnim);
          ctx.translate(-cx, -cy);
        }

        for (let i = 0; i < cells.length; i++) {
          const bx = (p.visX + cells[i][0]) * cs;
          const by = (p.visY + cells[i][1] - HIDDEN_ROWS) * cs;
          if (by + cs > 0) {
            this._drawKyberBlock(ctx, bx, by, cs, def, 1);
          }
        }
        ctx.restore();
      }

      // Camada de efeitos especiais (sabres, explosões, partículas e pontuação flutuante)
      this.fx.render(ctx, cs);

      // Escurecimento suave no Game Over
      if (this.gameOverSequence.dimFactor > 0) {
        ctx.fillStyle = `rgba(2, 5, 14, ${this.gameOverSequence.dimFactor})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    _drawKyberBlock(ctx, x, y, size, def, alpha = 1) {
      const pad = 1;
      const bx = x + pad;
      const by = y + pad;
      const bs = Math.max(4, size - pad * 2);
      const bevel = Math.max(2, Math.floor(bs * 0.16));

      ctx.save();
      ctx.globalAlpha = alpha;

      // Base principal do cristal
      ctx.fillStyle = def.color;
      ctx.fillRect(bx, by, bs, bs);

      // Chanfro superior e esquerdo iluminado (3D estilizado)
      ctx.fillStyle = def.light;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bs, by);
      ctx.lineTo(bx + bs - bevel, by + bevel);
      ctx.lineTo(bx + bevel, by + bevel);
      ctx.lineTo(bx + bevel, by + bs - bevel);
      ctx.lineTo(bx, by + bs);
      ctx.closePath();
      ctx.fill();

      // Chanfro inferior e direito sombreado (profundidade)
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.moveTo(bx + bs, by + bs);
      ctx.lineTo(bx, by + bs);
      ctx.lineTo(bx + bevel, by + bs - bevel);
      ctx.lineTo(bx + bs - bevel, by + bs - bevel);
      ctx.lineTo(bx + bs - bevel, by + bevel);
      ctx.lineTo(bx + bs, by);
      ctx.closePath();
      ctx.fill();

      // Núcleo energético interno com reflexo especular
      const coreX = bx + bevel;
      const coreY = by + bevel;
      const coreS = Math.max(2, bs - bevel * 2);
      const g = ctx.createLinearGradient(coreX, coreY, coreX + coreS, coreY + coreS);
      g.addColorStop(0, def.light);
      g.addColorStop(0.35, def.color);
      g.addColorStop(1, def.dark);
      ctx.fillStyle = g;
      ctx.fillRect(coreX, coreY, coreS, coreS);

      // Ponto de brilho interno estilo cristal kyber
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.fillRect(coreX + 1.5, coreY + 1.5, Math.max(2, coreS * 0.35), Math.max(1.5, coreS * 0.18));

      ctx.restore();
    }

    _drawGhostCell(ctx, x, y, size, def) {
      const pad = 2;
      const bx = x + pad;
      const by = y + pad;
      const bs = Math.max(4, size - pad * 2);
      const corner = Math.max(3, Math.floor(bs * 0.28));

      ctx.save();
      ctx.fillStyle = def.color;
      ctx.globalAlpha = 0.13;
      ctx.fillRect(bx, by, bs, bs);

      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);

      // Cantoneiras holográficas luminosas para identificação imediata
      ctx.strokeStyle = def.light;
      ctx.beginPath();
      ctx.moveTo(bx, by + corner);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + corner, by);

      ctx.moveTo(bx + bs - corner, by);
      ctx.lineTo(bx + bs, by);
      ctx.lineTo(bx + bs, by + corner);

      ctx.moveTo(bx, by + bs - corner);
      ctx.lineTo(bx, by + bs);
      ctx.lineTo(bx + corner, by + bs);

      ctx.moveTo(bx + bs - corner, by + bs);
      ctx.lineTo(bx + bs, by + bs);
      ctx.lineTo(bx + bs, by + bs - corner);
      ctx.stroke();

      ctx.restore();
    }

    _renderMiniPanels() {
      const { w, holdH, nextH, cell } = this.miniMetrics;

      // Painel RESERVA (Hold)
      this.holdCtx.clearRect(0, 0, w, holdH);
      if (this.heldType) {
        this._drawMiniPiece(
          this.holdCtx,
          this.heldType,
          w * 0.5,
          holdH * 0.5,
          cell,
          this.canHold ? 1 : 0.42
        );
      }

      // Painel PRÓXIMAS (3 próximas peças)
      this.nextCtx.clearRect(0, 0, w, nextH);
      const slotH = nextH / 3;
      for (let i = 0; i < 3; i++) {
        const type = this.nextQueue[i];
        if (!type) continue;
        const cy = slotH * (i + 0.5);
        this._drawMiniPiece(this.nextCtx, type, w * 0.5, cy, cell, i === 0 ? 1 : 0.86);

        if (i < 2) {
          this.nextCtx.strokeStyle = 'rgba(56, 249, 255, 0.12)';
          this.nextCtx.beginPath();
          this.nextCtx.moveTo(6, slotH * (i + 1));
          this.nextCtx.lineTo(w - 6, slotH * (i + 1));
          this.nextCtx.stroke();
        }
      }
    }

    _drawMiniPiece(ctx, type, centerX, centerY, cellSz, alpha) {
      const def = PIECES[type];
      const cells = def.shapes[0];
      let minX = 99;
      let maxX = -99;
      let minY = 99;
      let maxY = -99;

      for (let i = 0; i < cells.length; i++) {
        minX = Math.min(minX, cells[i][0]);
        maxX = Math.max(maxX, cells[i][0]);
        minY = Math.min(minY, cells[i][1]);
        maxY = Math.max(maxY, cells[i][1]);
      }

      const pw = (maxX - minX + 1) * cellSz;
      const ph = (maxY - minY + 1) * cellSz;
      const startX = centerX - pw * 0.5;
      const startY = centerY - ph * 0.5;

      for (let i = 0; i < cells.length; i++) {
        const dx = startX + (cells[i][0] - minX) * cellSz;
        const dy = startY + (cells[i][1] - minY) * cellSz;
        this._drawKyberBlock(ctx, dx, dy, cellSz, def, alpha);
      }
    }

    /* ========================================================================
       CONTROLES (TECLADO, GESTOS POINTER EVENTS E BOTÕES VIRTUAIS)
       ======================================================================== */
    _clearHeldInputs() {
      this.inputState.horizDir = 0;
      this.inputState.leftHeld = false;
      this.inputState.rightHeld = false;
      this.inputState.softDropHeld = false;
      this.inputState.dasTimer = 0;
      this.inputState.arrTimer = 0;
      this.inputState.softTimer = 0;

      const pressed = this.dom.touchConsole.querySelectorAll('.is-pressed');
      for (let i = 0; i < pressed.length; i++) {
        pressed[i].classList.remove('is-pressed');
      }
    }

    _setHorizontalHold(dir, active) {
      const inp = this.inputState;
      if (dir === -1) inp.leftHeld = active;
      if (dir === 1) inp.rightHeld = active;

      let nextDir = 0;
      if (active) {
        nextDir = dir;
      } else if (inp.leftHeld) {
        nextDir = -1;
      } else if (inp.rightHeld) {
        nextDir = 1;
      }

      if (nextDir !== inp.horizDir) {
        inp.horizDir = nextDir;
        inp.dasTimer = 0;
        inp.arrTimer = 0;
        if (nextDir !== 0 && this.state === STATES.RUNNING) {
          this.moveHorizontal(nextDir);
        }
      }
    }

    _setSoftDropHold(active) {
      const inp = this.inputState;
      if (inp.softDropHeld === active) return;
      inp.softDropHeld = active;
      inp.softTimer = 0;
      if (active && this.state === STATES.RUNNING) {
        this.softDropStep();
      }
    }

    _bindEvents() {
      // Redimensionamento e mudança de orientação preservando a partida
      window.addEventListener('resize', () => this._resizeAll());

      // Desbloqueia Web Audio e inicia trilha sonora apenas em click e touchend (nunca em pointerup,
      // evitando rejeição de promessa no iOS Safari / Android Chrome)
      document.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('#btn-audio-top, #btn-audio-idle, #btn-audio-pause')) {
          return;
        }
        this.audio.unlock(true);
      });

      document.addEventListener('touchend', (e) => {
        // Em botões e controles, deixa o evento click nativo fazer o desbloqueio sem colisão
        if (e.target && e.target.closest && e.target.closest('button, input, label, a')) {
          return;
        }
        this.audio.unlock(true);
      }, { passive: true });

      // Pausa automática da partida ao perder visibilidade (mantendo música conforme estado de mute)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === STATES.RUNNING) {
          this.pauseGame();
        } else if (!document.hidden) {
          this.audio._tryStartBGM();
        }
      });

      window.addEventListener('blur', () => {
        if (this.state === STATES.RUNNING) {
          this.pauseGame();
        }
      });

      // Botões da interface e diálogos
      this.dom.btnStartGame.addEventListener('click', () => this.startNewGame());
      this.dom.btnResume.addEventListener('click', () => this.resumeGame());
      this.dom.btnRestartPause.addEventListener('click', () => this.startNewGame());
      this.dom.btnMenuPause.addEventListener('click', () => this.returnToMenu());
      this.dom.btnPlayAgain.addEventListener('click', () => this.startNewGame());
      this.dom.btnMenuGameOver.addEventListener('click', () => this.returnToMenu());

      this.dom.btnPauseTop.addEventListener('click', () => this.togglePause());
      this.dom.btnRestartTop.addEventListener('click', () => {
        if (this.state !== STATES.IDLE) this.startNewGame();
      });

      this.dom.btnStartSide.addEventListener('click', () => this.togglePause());
      this.dom.btnRestartSide.addEventListener('click', () => this.startNewGame());

      if (this.dom.btnHoldSide) {
        this.dom.btnHoldSide.addEventListener('click', () => {
          this.audio.unlock(true);
          if (this.state === STATES.RUNNING) {
            this.holdPiece();
          }
        });
      }

      // Toque/clique no card de Reserva também aciona troca sem propagar gesto de rotação
      this.dom.holdCard.addEventListener('click', () => {
        this.audio.unlock(true);
        if (this.state === STATES.RUNNING) {
          this.holdPiece();
        }
      });

      // Controles de áudio sincronizados
      const onMuteClick = () => {
        this.audio.toggleMute();
        this._syncAudioUI();
      };
      this.dom.btnAudioTop.addEventListener('click', onMuteClick);
      this.dom.btnAudioIdle.addEventListener('click', onMuteClick);
      this.dom.btnAudioPause.addEventListener('click', onMuteClick);

      const onVolumeInput = (e) => {
        this.audio.unlock();
        this.audio.setVolume(Number(e.target.value));
        this._syncAudioUI();
      };
      this.dom.volTop.addEventListener('input', onVolumeInput);
      this.dom.volIdle.addEventListener('input', onVolumeInput);
      this.dom.volPause.addEventListener('input', onVolumeInput);

      // Teclado para computadores
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
      window.addEventListener('keyup', (e) => this._onKeyUp(e));

      // Botões virtuais (Pointer Events com repetição contínua)
      this._bindVirtualButtons();

      // Gestos de um dedo no palco do tabuleiro (Pointer Events)
      this._bindBoardGestures();
    }

    _onKeyDown(e) {
      const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '];
      if (gameKeys.includes(e.code) || gameKeys.includes(e.key)) {
        e.preventDefault();
      }

      this.audio.unlock(true);

      // Atalho global de som (M)
      if (e.code === 'KeyM' && !e.repeat) {
        this.audio.toggleMute();
        this._syncAudioUI();
        return;
      }

      // Enter -> Iniciar ou Continuar
      if (e.code === 'Enter' && !e.repeat) {
        if (this.state === STATES.IDLE || this.state === STATES.GAME_OVER) {
          e.preventDefault();
          this.startNewGame();
          return;
        }
        if (this.state === STATES.PAUSED) {
          e.preventDefault();
          this.resumeGame();
          return;
        }
      }

      // ESC -> Reiniciar
      if (e.code === 'Escape' && !e.repeat) {
        if (this.state !== STATES.IDLE) {
          e.preventDefault();
          this.startNewGame();
        }
        return;
      }

      // P -> Pausar ou Continuar
      if (e.code === 'KeyP' && !e.repeat) {
        if (this.state === STATES.RUNNING) {
          this.pauseGame();
        } else if (this.state === STATES.PAUSED) {
          this.resumeGame();
        }
        return;
      }

      if (this.state !== STATES.RUNNING) return;

      switch (e.code) {
        case 'ArrowLeft':
          if (!e.repeat) this._setHorizontalHold(-1, true);
          break;
        case 'ArrowRight':
          if (!e.repeat) this._setHorizontalHold(1, true);
          break;
        case 'ArrowDown':
          if (!e.repeat) this._setSoftDropHold(true);
          break;
        case 'ArrowUp':
          if (!e.repeat) this.rotatePiece(1);
          break;
        case 'KeyZ':
          if (!e.repeat) this.rotatePiece(-1);
          break;
        case 'Space':
          if (!e.repeat) this.hardDrop();
          break;
        case 'KeyC':
          if (!e.repeat) this.holdPiece();
          break;
      }
    }

    _onKeyUp(e) {
      switch (e.code) {
        case 'ArrowLeft':
          this._setHorizontalHold(-1, false);
          break;
        case 'ArrowRight':
          this._setHorizontalHold(1, false);
          break;
        case 'ArrowDown':
          this._setSoftDropHold(false);
          break;
      }
    }

    _bindVirtualButtons() {
      const buttons = this.dom.touchConsole.querySelectorAll('.ctrl-btn');
      buttons.forEach((btn) => {
        const action = btn.dataset.action;

        const release = (e) => {
          btn.classList.remove('is-pressed');
          if (e && btn.hasPointerCapture && btn.hasPointerCapture(e.pointerId)) {
            try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
          }
          if (action === 'left') this._setHorizontalHold(-1, false);
          if (action === 'right') this._setHorizontalHold(1, false);
          if (action === 'softDrop') this._setSoftDropHold(false);
        };

        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          btn.classList.add('is-pressed');
          if (btn.setPointerCapture) {
            try { btn.setPointerCapture(e.pointerId); } catch (_) {}
          }

          if (this.state !== STATES.RUNNING) return;

          switch (action) {
            case 'left':
              this._setHorizontalHold(-1, true);
              break;
            case 'right':
              this._setHorizontalHold(1, true);
              break;
            case 'softDrop':
              this._setSoftDropHold(true);
              break;
            case 'rotateCW':
              this.rotatePiece(1);
              break;
            case 'rotateCCW':
              this.rotatePiece(-1);
              break;
            case 'hardDrop':
              this.hardDrop();
              break;
            case 'hold':
              this.holdPiece();
              break;
          }
        });

        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('lostpointercapture', release);
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
      });
    }

    _bindBoardGestures() {
      // Permite controle por toque tanto no tabuleiro central quanto em todas as áreas laterais livres
      const touchZone = document.body;
      const g = this.gesture;

      this.dom.boardStage.addEventListener('contextmenu', (e) => e.preventDefault());

      touchZone.addEventListener('pointerdown', (e) => {
        if (this.state !== STATES.RUNNING || g.active) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (
          e.target &&
          e.target.closest &&
          e.target.closest('button, input, label, a, .topbar, .holo-overlay, #hold-trigger-card, .touch-console')
        ) {
          return;
        }
        e.preventDefault();
        this.audio.unlock(false);

        const now = performance.now();
        g.active = true;
        g.pointerId = e.pointerId;
        g.startX = e.clientX;
        g.startY = e.clientY;
        g.anchorX = e.clientX;
        g.anchorY = e.clientY;
        g.startTime = now;
        g.movedCells = false;
        g.droppedCells = false;
        g.consumed = false;
        g.samples = [{ x: e.clientX, y: e.clientY, t: now }];

        if (touchZone.setPointerCapture) {
          try { touchZone.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      touchZone.addEventListener('pointermove', (e) => {
        if (!g.active || e.pointerId !== g.pointerId || g.consumed) return;
        if (this.state !== STATES.RUNNING) return;
        e.preventDefault();

        const now = performance.now();
        g.samples.push({ x: e.clientX, y: e.clientY, t: now });
        // Mantém janela recente de 90ms para cálculo preciso de velocidade de gesto rápido
        while (g.samples.length > 2 && now - g.samples[0].t > 95) {
          g.samples.shift();
        }

        const stepX = Math.max(18, this.cellSize * 0.88);
        const stepY = Math.max(18, this.cellSize * 0.85);
        const totalDx = e.clientX - g.startX;
        const totalDy = e.clientY - g.startY;

        // Deslizar para cima -> Armazenar ou trocar peça (Hold)
        const upThreshold = Math.max(42, this.cellSize * 1.75);
        if (totalDy < -upThreshold && Math.abs(totalDy) > Math.abs(totalDx) * 1.35 && !g.droppedCells) {
          g.consumed = true;
          this.holdPiece();
          return;
        }

        // Deslizar horizontalmente -> Mover proporcionalmente ao deslocamento
        const deltaAnchorX = e.clientX - g.anchorX;
        if (Math.abs(deltaAnchorX) >= stepX) {
          const steps = Math.trunc(deltaAnchorX / stepX);
          const dir = steps > 0 ? 1 : -1;
          for (let i = 0; i < Math.abs(steps); i++) {
            this.moveHorizontal(dir);
          }
          g.anchorX += steps * stepX;
          g.movedCells = true;
        }

        // Verifica velocidade vertical instantânea para não confundir swipe rápido com arrasto lento
        const first = g.samples[0];
        const dtMs = Math.max(1, now - first.t);
        const vy = (e.clientY - first.y) / dtMs;

        // Arrastar para baixo -> Acelerar a queda proporcionalmente
        const deltaAnchorY = e.clientY - g.anchorY;
        if (deltaAnchorY >= stepY && Math.abs(totalDy) > Math.abs(totalDx) * 0.8) {
          // Se o movimento para baixo for muito veloz, reserva para Queda Instantânea ao soltar ou atingir limiar
          if (vy > 1.05 && totalDy > Math.max(46, this.cellSize * 1.85) && Math.abs(totalDy) > Math.abs(totalDx) * 1.4) {
            g.consumed = true;
            this.hardDrop();
            return;
          }

          const vSteps = Math.trunc(deltaAnchorY / stepY);
          for (let i = 0; i < vSteps; i++) {
            this.softDropStep();
          }
          g.anchorY += vSteps * stepY;
          g.droppedCells = true;
        } else if (deltaAnchorY < 0) {
          g.anchorY = e.clientY;
        }
      });

      const finishGesture = (e, cancelled) => {
        if (!g.active || e.pointerId !== g.pointerId) return;
        if (touchZone.hasPointerCapture && touchZone.hasPointerCapture(e.pointerId)) {
          try { touchZone.releasePointerCapture(e.pointerId); } catch (_) {}
        }

        if (!cancelled && !g.consumed && this.state === STATES.RUNNING) {
          const now = performance.now();
          const duration = now - g.startTime;
          const totalDx = e.clientX - g.startX;
          const totalDy = e.clientY - g.startY;
          const absDx = Math.abs(totalDx);
          const absDy = Math.abs(totalDy);

          const first = g.samples[0] || { x: g.startX, y: g.startY, t: g.startTime };
          const windowDt = Math.max(1, now - first.t);
          const vy = (e.clientY - first.y) / windowDt;

          const swipeDist = Math.max(34, this.cellSize * 1.35);
          const tapMaxDist = 14;

          if (vy > 0.72 && totalDy > swipeDist && absDy > absDx * 1.35) {
            // Deslizar rapidamente para baixo -> Queda instantânea
            this.hardDrop();
          } else if (vy < -0.55 && totalDy < -swipeDist && absDy > absDx * 1.35 && !g.droppedCells) {
            // Deslizar rapidamente para cima -> Armazenar ou trocar peça
            this.holdPiece();
          } else if (duration < 250 && absDx < tapMaxDist && absDy < tapMaxDist && !g.movedCells && !g.droppedCells) {
            // Toque rápido -> Girar a peça
            this.rotatePiece(1);
          }
        }

        g.active = false;
        g.pointerId = null;
      };

      touchZone.addEventListener('pointerup', (e) => finishGesture(e, false));
      touchZone.addEventListener('pointercancel', (e) => finishGesture(e, true));
    }
  }

  // Inicialização imediata após carregamento do DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new KyberFallGame());
  } else {
    new KyberFallGame();
  }
})();
