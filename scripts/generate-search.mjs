import { normalize } from './render.mjs';

/** Uma entrada do índice: grupo, título, descrição, url e texto de busca já normalizado. */
function entry(group, title, description, url, keywords = []) {
  return { g: group, t: title, d: description, u: url, k: normalize([title, description, ...keywords].join(' ')) };
}

/**
 * Índice da pesquisa global. Só conteúdo publicado (INV-01).
 * A ordem dos grupos aqui é a ordem em que aparecem na paleta.
 */
export function buildSearchIndex(site) {
  return [
    ...site.glossary.terms.map((term) => entry('conceito', term.term, term.simple, term.url)),
    ...site.lessons.map((lesson) => entry('aula', lesson.title, lesson.description, lesson.url, lesson.keywords)),
    ...site.tracks.filter((track) => track.status === 'published')
      .map((track) => entry('trilha', `Trilha ${track.id}: ${track.title}`, track.description, `/#trilha-${track.id}`)),
    ...site.tutorials.items.filter((item) => item.url)
      .map((item) => entry('tutorial', item.title, item.description, item.url, [item.technology])),
    ...site.technologies.items.map((item) => entry('tecnologia', item.name, item.summary, `/#tec-${item.slug}`)),
    ...site.materials.filter((item) => item.status === 'published')
      .map((item) => entry('material', item.title, item.description, item.url)),
  ];
}

/** Dados que o navegador precisa para a pesquisa, o progresso e os favoritos. Só conteúdo publicado. */
export function buildData(site) {
  return {
    search: buildSearchIndex(site),
    tracks: site.tracks.map((track) => ({
      id: track.id,
      title: track.title,
      url: `/#trilha-${track.id}`,
      lessons: site.lessons.filter((lesson) => lesson.trackId === track.id).map((lesson) => lesson.id),
    })),
    lessons: Object.fromEntries(site.lessons.map((lesson) => [lesson.id, { title: lesson.title, url: lesson.url }])),
    terms: Object.fromEntries(site.glossary.terms.map((term) => [term.slug, { title: term.term, url: term.url }])),
  };
}

/** Conteúdo de site/assets/js/data.js. "<" é escapado por precaução, como no JSON-LD. */
export function buildDataJs(site) {
  const json = JSON.stringify(buildData(site)).replace(/</g, '\\u003c');
  return `/* Gerado por scripts/build.mjs. Não editar. */\nwindow.DIA_DATA = ${json};\n`;
}
