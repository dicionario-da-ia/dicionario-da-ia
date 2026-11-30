/* Quiz formativo. O build entrega perguntas e gabarito legíveis; este script torna a resposta interativa. */
(function () {
  'use strict';

  var quiz = document.querySelector('[data-quiz]');
  var article = document.querySelector('[data-lesson-id]');
  if (!quiz || !article || !window.DIA) return;

  var store = window.DIA.store;
  var lessonId = article.getAttribute('data-lesson-id');
  var questions = Array.prototype.slice.call(quiz.querySelectorAll('[data-question]'));
  var result = quiz.querySelector('[data-quiz-result]');
  var scoreLine = quiz.querySelector('[data-quiz-score]');
  var bestLine = quiz.querySelector('[data-quiz-best]');
  var score = 0;
  var answered = 0;

  function showBest() {
    var best = store.get().quizzes[lessonId];
    bestLine.textContent = best ? 'Seu melhor resultado: ' + best.score + ' de ' + best.total + '.' : '';
  }

  function setLocked(question, locked) {
    question.querySelectorAll('input').forEach(function (input) { input.disabled = locked; });
    question.querySelector('[data-quiz-confirm]').disabled = locked;
  }

  function confirm(question) {
    var feedback = question.querySelector('[data-quiz-feedback]');
    var chosen = question.querySelector('input:checked');
    feedback.hidden = false;
    if (!chosen) {
      feedback.textContent = 'Escolha uma alternativa.';
      return;
    }

    var correct = chosen.value === question.getAttribute('data-answer');
    // O texto do gabarito vem do próprio HTML gerado: "Resposta: ... explicação".
    feedback.textContent = (correct ? '✓ Correto. ' : '✗ Incorreto. ') + question.querySelector('[data-quiz-key]').textContent;
    question.setAttribute('data-state', correct ? 'correct' : 'incorrect');
    setLocked(question, true);

    answered++;
    if (correct) score++;
    if (answered === questions.length) finish();
  }

  function finish() {
    store.setQuiz(lessonId, score, questions.length);
    scoreLine.textContent = 'Você acertou ' + score + ' de ' + questions.length + '.'
      + (store.failed ? ' Não foi possível salvar o resultado neste navegador.' : '');
    result.hidden = false;
    showBest();
  }

  // Refazer limpa as respostas, mas nunca o melhor resultado salvo.
  function reset() {
    score = 0;
    answered = 0;
    questions.forEach(function (question) {
      question.removeAttribute('data-state');
      question.querySelectorAll('input').forEach(function (input) { input.checked = false; });
      var feedback = question.querySelector('[data-quiz-feedback]');
      feedback.hidden = true;
      feedback.textContent = '';
      setLocked(question, false);
    });
    result.hidden = true;
    questions[0].querySelector('input').focus();
  }

  questions.forEach(function (question) {
    question.querySelector('.quiz-answer').hidden = true; // com script, o gabarito só aparece após confirmar
    question.querySelector('[data-quiz-confirm]').addEventListener('click', function () { confirm(question); });
  });
  quiz.querySelector('[data-quiz-retry]').addEventListener('click', reset);
  showBest();
})();
