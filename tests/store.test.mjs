import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SOURCE = readFileSync(fileURLToPath(new URL('../assets/js/common.js', import.meta.url)), 'utf8');
const KEY = 'dia:progress';

/** localStorage falso. `broken`: 'unavailable' lança sempre; 'readonly' lança só ao gravar a chave de progresso. */
function fakeStorage(initial = {}, broken = null) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem(key, value) {
      if (broken === 'unavailable' || (broken === 'readonly' && key === KEY)) throw new Error('bloqueado');
      items.set(key, String(value));
    },
    removeItem(key) {
      if (broken === 'unavailable') throw new Error('bloqueado');
      items.delete(key);
    },
  };
}

/** Executa common.js em um contexto isolado e devolve window.DIA, o storage e os atributos de <html>. */
function load(storage) {
  const attributes = {};
  const window = { DIA_DATA: undefined };
  if (storage) window.localStorage = storage;
  else Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError'); } });
  const document = {
    documentElement: { setAttribute: (name, value) => { attributes[name] = value; } },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener: () => {},
  };
  vm.runInNewContext(SOURCE, { window, document, location: { pathname: '/x/' }, navigator: {}, setTimeout, console: { warn: () => {} } });
  return { DIA: window.DIA, storage, attributes };
}

const EMPTY = { version: 1, completed: [], quizzes: {}, favorites: [], lastLesson: null };
const plain = (value) => JSON.parse(JSON.stringify(value));

test('normalize: mesmo resultado do build', () => {
  const { DIA } = load(fakeStorage());
  assert.equal(DIA.normalize('  Alucinação '), 'alucinacao');
  assert.equal(DIA.normalize(null), '');
});

test('INV-10: get devolve progresso vazio para dado ausente, corrompido, de outra versão ou com tipo errado', () => {
  for (const saved of [undefined, '', '{', 'null', '42', '"texto"', '[]', '{"version":2,"completed":["a"]}', '{"completed":["a"]}']) {
    const { DIA } = load(fakeStorage(saved === undefined ? {} : { [KEY]: saved }));
    assert.deepEqual(plain(DIA.store.get()), EMPTY, String(saved));
  }
});

test('INV-10: get descarta campos com tipo errado e mantém os válidos', () => {
  const saved = {
    version: 1,
    completed: ['a/b', 7, null, 'c/d'],
    favorites: 'nada',
    lastLesson: 12,
    quizzes: { ok: { score: 2, total: 3 }, maior: { score: 5, total: 3 }, texto: { score: '2', total: 3 }, nulo: null, zero: { score: 0, total: 0 } },
  };
  const { DIA } = load(fakeStorage({ [KEY]: JSON.stringify(saved) }));
  assert.deepEqual(plain(DIA.store.get()), {
    version: 1, completed: ['a/b', 'c/d'], quizzes: { ok: { score: 2, total: 3 } }, favorites: [], lastLesson: null,
  });
});

test('INV-10: storage indisponível não lança, marca a página e mantém tudo vazio', () => {
  for (const storage of [null, fakeStorage({}, 'unavailable')]) {
    const { DIA, attributes } = load(storage);
    assert.equal(DIA.store.available, false);
    assert.ok('data-no-storage' in attributes);
    assert.equal(DIA.store.toggleCompleted('a/b'), true);
    DIA.store.setQuiz('a/b', 1, 2);
    DIA.store.setLastLesson('a/b');
    DIA.store.clear();
    assert.deepEqual(plain(DIA.store.get()), EMPTY);
  }
});

test('storage disponível não marca a página', () => {
  const { DIA, attributes } = load(fakeStorage());
  assert.equal(DIA.store.available, true);
  assert.deepEqual(attributes, {});
});

test('concluir, favoritar e última aula persistem e alternam', () => {
  const storage = fakeStorage();
  const { DIA } = load(storage);
  assert.equal(DIA.store.toggleCompleted('01/a'), true);
  assert.equal(DIA.store.toggleCompleted('02/b'), true);
  assert.equal(DIA.store.toggleCompleted('01/a'), false);
  assert.equal(DIA.store.toggleFavorite('term:rag'), true);
  DIA.store.setLastLesson('02/b');

  // Uma segunda carga da página lê o que a primeira gravou.
  const again = load(storage).DIA.store.get();
  assert.deepEqual(plain(again), { version: 1, completed: ['02/b'], quizzes: {}, favorites: ['term:rag'], lastLesson: '02/b' });
});

test('INV-11: setQuiz guarda só o melhor resultado', () => {
  const { DIA } = load(fakeStorage());
  DIA.store.setQuiz('01/a', 2, 4);
  DIA.store.setQuiz('01/a', 1, 4);
  assert.deepEqual(plain(DIA.store.get().quizzes), { '01/a': { score: 2, total: 4 } });
  DIA.store.setQuiz('01/a', 4, 4);
  assert.deepEqual(plain(DIA.store.get().quizzes), { '01/a': { score: 4, total: 4 } });
});

test('clear apaga tudo', () => {
  const storage = fakeStorage();
  const { DIA } = load(storage);
  DIA.store.toggleCompleted('01/a');
  DIA.store.clear();
  assert.equal(storage.items.has(KEY), false);
  assert.deepEqual(plain(DIA.store.get()), EMPTY);
});

test('falha ao gravar é sinalizada em store.failed e não lança', () => {
  const { DIA } = load(fakeStorage({}, 'readonly'));
  assert.equal(DIA.store.available, true);
  assert.equal(DIA.store.failed, false);
  assert.equal(DIA.store.toggleCompleted('01/a'), true);
  assert.equal(DIA.store.failed, true);
});

test('INV-08: nada além da chave de progresso fica no storage', () => {
  const storage = fakeStorage();
  const { DIA } = load(storage);
  DIA.store.toggleCompleted('01/a');
  DIA.store.setQuiz('01/a', 1, 2);
  DIA.store.toggleFavorite('lesson:01/a');
  DIA.store.setLastLesson('01/a');
  assert.deepEqual([...storage.items.keys()], [KEY]);
});
