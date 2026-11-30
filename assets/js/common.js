/* Comportamento compartilhado por todas as páginas: progresso local, menu móvel, seção ativa,
   favoritos e copiar código. Único arquivo que acessa o localStorage (docs/spec.md ADR-05). */
(function () {
  'use strict';

  var STORE_KEY = 'dia:progress';
  var STORE_VERSION = 1;
  var COPY_FEEDBACK_MS = 2000;

  function emptyProgress() {
    return { version: STORE_VERSION, completed: [], quizzes: {}, favorites: [], lastLesson: null };
  }

  function onlyStrings(value) {
    return Array.isArray(value) ? value.filter(function (item) { return typeof item === 'string'; }) : [];
  }

  // Devolve o localStorage só se ele aceitar escrita (modo privado e bloqueios lançam exceção).
  function openStorage() {
    try {
      var storage = window.localStorage;
      storage.setItem('dia:test', '1');
      storage.removeItem('dia:test');
      return storage;
    } catch (error) {
      return null;
    }
  }

  var storage = openStorage();

  // Sempre devolve uma estrutura válida: dado ausente, corrompido ou de outra versão vira progresso vazio.
  function read() {
    var progress = emptyProgress();
    if (!storage) return progress;
    var saved;
    try {
      saved = JSON.parse(storage.getItem(STORE_KEY));
    } catch (error) {
      return progress;
    }
    if (!saved || typeof saved !== 'object' || saved.version !== STORE_VERSION) return progress;

    progress.completed = onlyStrings(saved.completed);
    progress.favorites = onlyStrings(saved.favorites);
    progress.lastLesson = typeof saved.lastLesson === 'string' ? saved.lastLesson : null;
    if (saved.quizzes && typeof saved.quizzes === 'object') {
      Object.keys(saved.quizzes).forEach(function (id) {
        var quiz = saved.quizzes[id];
        var valid = quiz && Number.isInteger(quiz.score) && Number.isInteger(quiz.total)
          && quiz.score >= 0 && quiz.total > 0 && quiz.score <= quiz.total;
        if (valid) progress.quizzes[id] = { score: quiz.score, total: quiz.total };
      });
    }
    return progress;
  }

  var store = {
    available: storage !== null,
    failed: false, // true quando a última gravação não pôde ser feita

    get: read,

    toggleCompleted: function (lessonId) {
      return toggle('completed', lessonId);
    },

    toggleFavorite: function (id) {
      return toggle('favorites', id);
    },

    // Guarda só o melhor resultado: refazer o quiz nunca reduz a pontuação salva.
    setQuiz: function (lessonId, score, total) {
      var progress = read();
      var saved = progress.quizzes[lessonId];
      if (saved && saved.score >= score) return;
      progress.quizzes[lessonId] = { score: score, total: total };
      write(progress);
    },

    setLastLesson: function (lessonId) {
      var progress = read();
      progress.lastLesson = lessonId;
      write(progress);
    },

    clear: function () {
      if (!storage) return;
      try {
        storage.removeItem(STORE_KEY);
        store.failed = false;
      } catch (error) {
        store.failed = true;
      }
    }
  };

  function write(progress) {
    if (!storage) return;
    try {
      storage.setItem(STORE_KEY, JSON.stringify(progress));
      store.failed = false;
    } catch (error) {
      store.failed = true;
      console.warn('Dicionário da IA: não foi possível salvar o progresso neste navegador.');
    }
  }

  // Inclui ou remove `id` da lista `key`; devolve true se passou a estar na lista.
  function toggle(key, id) {
    var progress = read();
    var index = progress[key].indexOf(id);
    if (index === -1) progress[key].push(id);
    else progress[key].splice(index, 1);
    write(progress);
    return index === -1;
  }

  // Único objeto global do site. normalize usa o mesmo algoritmo de scripts/render.mjs.
  window.DIA = {
    normalize: function (text) {
      return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    },
    store: store,
    data: window.DIA_DATA || { tracks: [], lessons: {}, terms: {} }
  };

  // Sem armazenamento: o CSS esconde os controles de progresso e mostra o aviso.
  if (!store.available) document.documentElement.setAttribute('data-no-storage', '');

  function initNav() {
    var toggleButton = document.querySelector('.nav-toggle');
    var header = document.querySelector('.site-header');
    var nav = document.getElementById('nav');
    if (!toggleButton || !header || !nav) return;

    function isOpen() {
      return toggleButton.getAttribute('aria-expanded') === 'true';
    }

    function setOpen(open) {
      toggleButton.setAttribute('aria-expanded', String(open));
    }

    toggleButton.addEventListener('click', function () {
      setOpen(!isOpen());
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        toggleButton.focus();
      }
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    // Com o menu aberto, o foco nunca fica em conteúdo atrás dele: sair do cabeçalho fecha o menu.
    header.addEventListener('focusout', function (event) {
      if (isOpen() && event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
    });

    // Seção ativa: marca o link do menu cuja seção cruza a faixa logo abaixo do cabeçalho.
    if (!('IntersectionObserver' in window) || location.pathname !== '/') return;
    var links = {};
    nav.querySelectorAll('a[href^="/#"]').forEach(function (link) {
      var section = document.getElementById(link.getAttribute('href').slice(2));
      if (section) links[section.id] = link;
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = links[entry.target.id];
        if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-20% 0px -70% 0px' });

    Object.keys(links).forEach(function (id) {
      observer.observe(document.getElementById(id));
    });
  }

  // Botões [data-favorite="tipo:id"], em aulas e termos.
  function initFavorites() {
    document.querySelectorAll('[data-favorite]').forEach(function (button) {
      var id = button.getAttribute('data-favorite');

      function render(on) {
        button.setAttribute('aria-pressed', String(on));
        button.textContent = on ? 'Nos favoritos ★ (remover)' : 'Adicionar aos favoritos';
      }

      render(store.get().favorites.indexOf(id) !== -1);
      button.addEventListener('click', function () {
        render(store.toggleFavorite(id));
      });
    });
  }

  // Botão "Copiar" em cada bloco de código. O próprio botão é a região viva que anuncia o resultado.
  function initCopy() {
    document.querySelectorAll('figure.code').forEach(function (figure) {
      var code = figure.querySelector('pre');
      var caption = figure.querySelector('figcaption');
      if (!code || !caption) return;

      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'code-copy';
      button.setAttribute('aria-live', 'polite');
      button.textContent = 'Copiar';
      caption.appendChild(button);

      function feedback(text) {
        button.textContent = text;
        setTimeout(function () { button.textContent = 'Copiar'; }, COPY_FEEDBACK_MS);
      }

      button.addEventListener('click', function () {
        if (!navigator.clipboard) return feedback('Não foi possível copiar');
        navigator.clipboard.writeText(code.textContent).then(
          function () { feedback('Copiado'); },
          function () { feedback('Não foi possível copiar'); }
        );
      });
    });
  }

  initNav();
  initFavorites();
  initCopy();
})();
