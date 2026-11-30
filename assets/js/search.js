/* Pesquisa global: paleta de comandos sobre o índice estático de data.js. Nada sai do navegador. */
(function () {
  'use strict';

  var openers = document.querySelectorAll('[data-search-open]');
  if (!window.DIA || !openers.length) return;

  // Sem <dialog> modal não há paleta: o botão some em vez de ficar sem função.
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) {
    openers.forEach(function (button) { button.hidden = true; });
    return;
  }

  var GROUPS = [
    ['conceito', 'Conceitos'], ['aula', 'Aulas'], ['trilha', 'Trilhas'],
    ['tutorial', 'Tutoriais'], ['tecnologia', 'Tecnologias'], ['material', 'Materiais']
  ];
  var MAX_PER_GROUP = 8;

  var normalize = window.DIA.normalize;
  var index = (window.DIA.data.search || []).map(function (item) {
    return { item: item, title: normalize(item.t) };
  });

  var dialog, input, list, status, lastFocus;
  var options = [];
  var active = -1;

  function el(tag, attributes, text) {
    var node = document.createElement(tag);
    Object.keys(attributes || {}).forEach(function (name) { node.setAttribute(name, attributes[name]); });
    if (text) node.textContent = text;
    return node;
  }

  function build() {
    dialog = el('dialog', { class: 'search-dialog', 'aria-label': 'Pesquisar no site' });
    var label = el('label', { class: 'visually-hidden', for: 'search-input' }, 'Pesquisar conceitos, aulas, trilhas, tutoriais e tecnologias');
    input = el('input', {
      id: 'search-input', class: 'field-input', type: 'search', role: 'combobox', autocomplete: 'off', spellcheck: 'false',
      placeholder: 'Pesquisar', 'aria-expanded': 'true', 'aria-controls': 'search-results', 'aria-autocomplete': 'list'
    });
    list = el('div', { id: 'search-results', class: 'search-results', role: 'listbox', 'aria-label': 'Resultados' });
    status = el('p', { class: 'search-status', 'aria-live': 'polite' });
    var hint = el('p', { class: 'search-hint' }, '↑ ↓ para navegar · Enter para abrir · Esc para fechar');
    [label, input, status, list, hint].forEach(function (node) { dialog.appendChild(node); });
    document.body.appendChild(dialog);

    input.addEventListener('input', render);
    input.addEventListener('keydown', onKey);
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close(); // clique fora da caixa
    });
    dialog.addEventListener('close', function () {
      if (lastFocus) lastFocus.focus();
    });
  }

  // Título que começa com a consulta vale 3, que a contém vale 2, descrição ou palavras-chave valem 1.
  function score(entry, query) {
    if (entry.title.indexOf(query) === 0) return 3;
    if (entry.title.indexOf(query) !== -1) return 2;
    return entry.item.k.indexOf(query) !== -1 ? 1 : 0;
  }

  function search(query) {
    if (!query) {
      return index.filter(function (entry) { return entry.item.g === 'trilha'; })
        .map(function (entry) { return entry.item; });
    }
    return index
      .map(function (entry) { return { item: entry.item, score: score(entry, query) }; })
      .filter(function (found) { return found.score > 0; })
      .sort(function (a, b) { return b.score - a.score || a.item.t.localeCompare(b.item.t, 'pt-BR'); })
      .map(function (found) { return found.item; });
  }

  function render() {
    var query = normalize(input.value);
    var results = search(query);
    list.textContent = '';
    options = [];

    GROUPS.forEach(function (group) {
      var items = results.filter(function (item) { return item.g === group[0]; }).slice(0, MAX_PER_GROUP);
      if (!items.length) return;
      var box = el('div', { role: 'group', 'aria-labelledby': 'search-group-' + group[0] });
      box.appendChild(el('div', { id: 'search-group-' + group[0], class: 'search-group' }, group[1]));
      items.forEach(function (item) {
        var option = el('a', { id: 'search-option-' + options.length, class: 'search-option', role: 'option', href: item.u, 'aria-selected': 'false', tabindex: '-1' });
        option.appendChild(el('strong', {}, item.t));
        option.appendChild(el('span', {}, item.d));
        box.appendChild(option);
        options.push(option);
      });
      list.appendChild(box);
    });

    if (!options.length) status.textContent = 'Nenhum resultado para "' + input.value.trim() + '".';
    else if (!query) status.textContent = 'Comece por uma trilha ou digite para pesquisar.';
    else status.textContent = options.length === 1 ? '1 resultado' : options.length + ' resultados';
    select(options.length ? 0 : -1);
  }

  function select(position) {
    if (active > -1 && options[active]) options[active].setAttribute('aria-selected', 'false');
    active = position;
    if (active === -1) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    options[active].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', options[active].id);
    options[active].scrollIntoView({ block: 'nearest' });
  }

  function onKey(event) {
    var last = options.length - 1;
    // Em campos de busca, o navegador usa o primeiro Escape para limpar o texto; aqui ele sempre fecha.
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    if (event.key === 'Enter') {
      if (active > -1) location.assign(options[active].href);
      event.preventDefault();
      return;
    }
    if (last < 0) return;
    var next = { ArrowDown: active === last ? 0 : active + 1, ArrowUp: active <= 0 ? last : active - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }

  function open() {
    if (!dialog) build();
    if (dialog.open) return;
    lastFocus = document.activeElement;
    input.value = '';
    active = -1;
    render();
    dialog.showModal();
    input.focus();
  }

  openers.forEach(function (button) { button.addEventListener('click', open); });
  document.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      open();
    }
  });
})();
