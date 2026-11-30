/* Laboratório: diagrama em passos (um componente para todas as experiências) e estimador de tokens.
   Tudo roda no navegador. Nada do que é digitado é guardado ou enviado. */
(function () {
  'use strict';

  if (!window.DIA) return;

  // ponytail: heurística didática, não é tokenizador de modelo algum. Palavras longas são fatiadas
  // de 4 em 4 caracteres; pontuação vira um pedaço. Trocar só se houver um tokenizador compatível
  // com um modelo específico. A mesma regra existe em scripts/render.mjs (estimateTokens).
  function estimateTokens(text) {
    var pieces = String(text || '').match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
    var tokens = [];
    pieces.forEach(function (piece) {
      for (var i = 0; i < piece.length; i += 4) tokens.push(piece.slice(i, i + 4));
    });
    return tokens;
  }
  window.DIA.estimateTokens = estimateTokens;

  function initSteps(lab) {
    var steps = Array.prototype.slice.call(lab.querySelectorAll('[data-lab-steps] li'));
    var parts = lab.querySelectorAll('[data-part]');
    var prev = lab.querySelector('[data-lab-prev]');
    var next = lab.querySelector('[data-lab-next]');
    var position = lab.querySelector('[data-lab-position]');
    var current = 0;
    if (!steps.length) return;

    function show(index) {
      current = index;
      var active = steps[current].getAttribute('data-highlight').split(' ');
      steps.forEach(function (step, i) {
        if (i === current) step.setAttribute('data-current', '');
        else step.removeAttribute('data-current');
      });
      parts.forEach(function (part) {
        if (active.indexOf(part.getAttribute('data-part')) !== -1) part.setAttribute('data-active', '');
        else part.removeAttribute('data-active');
      });
      position.textContent = 'Passo ' + (current + 1) + ' de ' + steps.length;
      prev.disabled = current === 0;
      next.textContent = current === steps.length - 1 ? 'Recomeçar' : 'Próximo';
    }

    function forward() { show(current === steps.length - 1 ? 0 : current + 1); }
    function back() { if (current > 0) show(current - 1); }

    next.addEventListener('click', forward);
    prev.addEventListener('click', back);
    lab.querySelector('[data-lab-controls]').addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') { event.preventDefault(); forward(); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); back(); }
    });

    lab.setAttribute('data-lab-ready', ''); // a partir daqui o CSS mostra só o passo atual
    show(0);
  }

  function initTokens(lab) {
    var input = lab.querySelector('[data-tokens-input]');
    var list = lab.querySelector('[data-tokens-list]');
    var count = lab.querySelector('[data-tokens-count]');

    function render() {
      var tokens = estimateTokens(input.value);
      list.textContent = '';
      tokens.forEach(function (token) {
        var item = document.createElement('li');
        item.textContent = token;
        list.appendChild(item);
      });
      count.textContent = '≈ ' + tokens.length + (tokens.length === 1 ? ' token' : ' tokens') + ' (estimativa aproximada)';
    }

    input.addEventListener('input', render);
  }

  document.querySelectorAll('[data-lab]').forEach(function (lab) {
    if (lab.getAttribute('data-lab-type') === 'tokens') initTokens(lab);
    else initSteps(lab);
  });
})();
