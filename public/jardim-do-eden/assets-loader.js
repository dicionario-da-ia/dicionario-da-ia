/* Biblioteca de carregamento de sprites para HTML5 Canvas; sem dependências.
 * Carregue assets-manifest.js antes deste script. */
(function (global) {
  'use strict';
  class EdenAssetLoader {
    constructor(basePath = '', manifest = global.EDEN_ASSET_MANIFEST, timeoutMs = 8000) {
      if (!manifest) throw new Error('Carregue assets-manifest.js antes do loader.');
      this.manifest = manifest;
      this.basePath = basePath ? basePath.replace(/\/$/, '') + '/' : '';
      this.assets = new Map(manifest.assets.map(a => [a.id, a]));
      this.atlases = new Map(manifest.atlases.map(a => [a.id, a]));
      this.cache = new Map();
      this.loaded = new Map();
      this.timeoutMs = Math.max(100, Number.isFinite(timeoutMs) ? timeoutMs : 8000);
    }
    getAsset(id) {
      const a = this.assets.get(id);
      if (!a) throw new Error('Asset não encontrado: ' + id);
      return a;
    }
    getAnimation(id) {
      const a = this.manifest.animations[id];
      if (!a) throw new Error('Animação não encontrada: ' + id);
      return a;
    }
    image(path) {
      if (this.cache.has(path)) return this.cache.get(path);
      const promise = new Promise((resolve, reject) => {
        const img = new global.Image();
        let settled = false;
        const timer = global.setTimeout(() => finish(false, 'Tempo limite ao carregar ' + path), this.timeoutMs);
        const finish = (ok, message) => {
          if (settled) return;
          settled = true;
          global.clearTimeout(timer);
          img.onload = null; img.onerror = null;
          if (ok) { this.loaded.set(path, img); resolve(img); }
          else reject(new Error(message));
        };
        img.onload = () => finish(true);
        img.onerror = () => finish(false, 'Não foi possível carregar ' + path);
        try { img.src = this.basePath + path; }
        catch (error) { finish(false, String(error)); }
      });
      this.cache.set(path, promise);
      promise.catch(() => { if (this.cache.get(path) === promise) this.cache.delete(path); });
      return promise;
    }
    load(id, options = {}) {
      const a = this.getAsset(id);
      if (options.png && !a.png) return Promise.reject(new Error('PNG não incluído neste pacote: ' + id));
      return this.image(options.png ? a.png : a.path);
    }
    loadAtlas(id, options = {}) {
      const a = this.atlases.get(id);
      if (!a) return Promise.reject(new Error('Atlas não encontrado: ' + id));
      if (options.png && !a.png) return Promise.reject(new Error('PNG não incluído neste pacote: ' + id));
      return this.image(options.png ? a.png : a.path);
    }
    preload(ids, options = {}) {
      return Promise.all(ids.map(id => this.load(id, options)));
    }
    frameIndexAtTime(animationId, elapsedMs) {
      const a = this.getAnimation(animationId);
      const t = Math.max(0, elapsedMs);
      return Math.min(a.frames.length - 1, Math.floor(t / a.duration_ms * a.frames.length));
    }
    drawFrameSync(ctx, animationId, index, x, y, width, height, options = {}) {
      const a = this.getAnimation(animationId);
      const atlas = this.atlases.get(a.atlas);
      const n = Math.max(0, Math.min(a.frames.length - 1, Math.floor(index)));
      const f = atlas.frames[a.frames[n]];
      const img = this.loaded.get(options.png ? atlas.png : atlas.path);
      if (!img) throw new Error('Carregue o atlas antes de renderizar: ' + atlas.id);
      ctx.drawImage(img, f.x, f.y, f.width, f.height, x, y, width, height);
    }
    async drawFrame(ctx, animationId, index, x, y, width, height, options = {}) {
      const a = this.getAnimation(animationId);
      await this.loadAtlas(a.atlas, options);
      this.drawFrameSync(ctx, animationId, index, x, y, width, height, options);
    }
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={EdenAssetLoader};
  global.EdenAssetLoader = EdenAssetLoader;
})(globalThis);
