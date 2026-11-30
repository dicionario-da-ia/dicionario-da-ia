/* Dicionário na página inicial: busca sem acentos e filtro por categoria sobre os cards já renderizados. */
(function () {
  'use strict';

  var root = document.querySelector('[data-glossary]');
  if (!root || !window.DIA) return;

  var input = root.querySelector('[data-glossary-search]');
  var filters = root.querySelectorAll('[data-glossary-category]');
  var items = root.querySelectorAll('[data-term]');
  var count = root.querySelector('[data-glossary-count]');
  var empty = root.querySelector('[data-glossary-empty]');
  var category = '';

  function apply() {
    var query = window.DIA.normalize(input.value);
    var visible = 0;
    items.forEach(function (item) {
      var match = item.getAttribute('data-search').indexOf(query) !== -1
        && (!category || item.getAttribute('data-category') === category);
      item.hidden = !match;
      if (match) visible++;
    });
    count.textContent = visible === 1 ? '1 termo' : visible + ' termos';
    empty.hidden = visible !== 0;
  }

  function setCategory(value) {
    category = value;
    filters.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-glossary-category') === value));
    });
  }

  input.addEventListener('input', apply);

  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      setCategory(button.getAttribute('data-glossary-category'));
      apply();
    });
  });

  empty.querySelector('button').addEventListener('click', function () {
    input.value = '';
    setCategory('');
    apply();
    input.focus();
  });
})();
