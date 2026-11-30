/* Página inicial: progresso por trilha, "Continuar aprendendo", favoritos e "Limpar progresso". */
(function () {
  'use strict';

  if (!window.DIA) return;
  var store = window.DIA.store;
  var data = window.DIA.data;

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : many);
  }

  function renderProgress() {
    var progress = store.get();

    // Progresso da trilha = aulas concluídas que ainda existem ÷ aulas publicadas.
    data.tracks.forEach(function (track) {
      var box = document.querySelector('[data-track-progress="' + track.id + '"]');
      if (!box) return;
      var done = track.lessons.filter(function (id) { return progress.completed.indexOf(id) !== -1; }).length;
      var total = track.lessons.length;
      box.querySelector('[data-progress-text]').textContent =
        done + ' de ' + plural(total, 'aula concluída', 'aulas concluídas');
      var bar = box.querySelector('progress');
      bar.max = total || 1;
      bar.value = done;
    });

    document.querySelectorAll('[data-lesson-link]').forEach(function (item) {
      var done = progress.completed.indexOf(item.getAttribute('data-lesson-link')) !== -1;
      item.querySelector('[data-lesson-done]').hidden = !done;
    });

    var last = data.lessons[progress.lastLesson];
    var resume = document.querySelector('[data-continue]');
    if (resume) {
      resume.hidden = !last;
      if (last) {
        resume.href = last.url;
        resume.textContent = 'Continuar aprendendo: ' + last.title;
      }
    }

    renderFavorites(progress.favorites);
  }

  function renderFavorites(favorites) {
    var box = document.querySelector('[data-favorites]');
    if (!box) return;
    var list = box.querySelector('ul');
    list.textContent = '';
    favorites.forEach(function (favorite) {
      var parts = favorite.split(':');
      var source = parts[0] === 'lesson' ? data.lessons : parts[0] === 'term' ? data.terms : {};
      var item = source[parts.slice(1).join(':')];
      if (!item) return; // conteúdo que não existe mais é ignorado
      var li = document.createElement('li');
      var link = document.createElement('a');
      link.href = item.url;
      link.textContent = item.title;
      li.appendChild(link);
      list.appendChild(li);
    });
    box.hidden = list.children.length === 0;
  }

  function initClear() {
    var open = document.querySelector('[data-clear-open]');
    var dialog = document.querySelector('[data-clear-dialog]');
    var status = document.querySelector('[data-progress-status]');
    if (!open || !dialog || !dialog.showModal) return;

    open.addEventListener('click', function () {
      status.textContent = '';
      dialog.showModal();
    });
    dialog.querySelector('[data-clear-cancel]').addEventListener('click', function () {
      dialog.close();
    });
    dialog.querySelector('[data-clear-confirm]').addEventListener('click', function () {
      store.clear();
      dialog.close();
      renderProgress();
      status.textContent = store.failed ? 'Não foi possível apagar o progresso neste navegador.' : 'Progresso apagado.';
    });
  }

  // Filtros combinados: todo [data-filterable] com selects [data-filter] e itens [data-filter-item].
  function initFilters() {
    document.querySelectorAll('[data-filterable]').forEach(function (root) {
      var selects = root.querySelectorAll('[data-filter]');
      var items = root.querySelectorAll('[data-filter-item]');
      var count = root.querySelector('[data-filter-count]');
      var empty = root.querySelector('[data-filter-empty]');

      function apply() {
        var visible = 0;
        items.forEach(function (item) {
          var match = Array.prototype.every.call(selects, function (select) {
            return !select.value || item.getAttribute('data-' + select.getAttribute('data-filter')) === select.value;
          });
          item.hidden = !match;
          if (match) visible++;
        });
        count.textContent = plural(visible, 'tutorial', 'tutoriais');
        empty.hidden = visible !== 0;
      }

      selects.forEach(function (select) { select.addEventListener('change', apply); });
      root.querySelector('[data-filter-clear]').addEventListener('click', function () {
        selects.forEach(function (select) { select.value = ''; });
        apply();
        selects[0].focus();
      });
    });
  }

  renderProgress();
  initClear();
  initFilters();
})();
