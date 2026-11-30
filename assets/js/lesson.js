/* Página de aula: registra a última aula, marca como concluída e destaca o item atual do índice. */
(function () {
  'use strict';

  var article = document.querySelector('[data-lesson-id]');
  if (!article || !window.DIA) return;

  var store = window.DIA.store;
  var lessonId = article.getAttribute('data-lesson-id');
  var button = article.querySelector('[data-lesson-complete]');
  var status = article.querySelector('[data-lesson-status]');

  store.setLastLesson(lessonId);

  function render(done) {
    button.setAttribute('aria-pressed', String(done));
    button.textContent = done ? 'Concluída ✓ (desfazer)' : 'Marcar como concluída';
  }

  if (button) {
    render(store.get().completed.indexOf(lessonId) !== -1);
    button.addEventListener('click', function () {
      render(store.toggleCompleted(lessonId));
      status.textContent = store.failed ? 'Não foi possível salvar o progresso neste navegador.' : '';
    });
  }

  // Índice: marca o link do título que está na faixa superior da tela.
  var links = {};
  article.querySelectorAll('.toc a').forEach(function (link) {
    links[link.getAttribute('href').slice(1)] = link;
  });
  if (!('IntersectionObserver' in window) || !Object.keys(links).length) return;

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      Object.keys(links).forEach(function (id) { links[id].removeAttribute('aria-current'); });
      links[entry.target.id].setAttribute('aria-current', 'true');
    });
  }, { rootMargin: '-15% 0px -75% 0px' });

  Object.keys(links).forEach(function (id) {
    var heading = document.getElementById(id);
    if (heading) observer.observe(heading);
  });
})();
