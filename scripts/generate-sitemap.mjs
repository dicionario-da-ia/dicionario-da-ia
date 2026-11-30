// Arquivos de descoberta: sitemap.xml, robots.txt e llms.txt. Só conteúdo publicado (INV-01).
// Nenhuma data é gravada, para que dois builds da mesma fonte sejam idênticos (INV-07).

const xml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

/** Caminhos de todas as páginas publicadas, na ordem em que aparecem no site. */
export function publishedPaths(site) {
  return [
    '/',
    ...site.lessons.map((lesson) => lesson.url),
    ...site.tutorials.items.filter((item) => item.url).map((item) => item.url),
    ...site.glossary.terms.map((term) => term.url),
  ];
}

export function buildSitemap(site) {
  const urls = publishedPaths(site).map((path) => `  <url><loc>${xml(site.config.baseUrl + path)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function buildRobots(site) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site.config.baseUrl}/sitemap.xml\n`;
}

/** Resumo do portal para assistentes de IA. Complementar e experimental: não substitui sitemap nem robots. */
export function buildLlmsTxt(site) {
  const { config } = site;
  const link = (title, path, description) => `- [${title}](${config.baseUrl}${path}): ${description}`;
  const sections = [
    `# ${config.name}`,
    `> ${config.tagline} ${config.description}`,
    [
      `Portal educacional aberto, em português brasileiro, mantido por ${config.author.name}.`,
      `Código sob licença ${config.licenses.code}; conteúdo sob licença ${config.licenses.content}.`,
      'Os textos estão marcados como provisórios enquanto passam por revisão do autor.',
      'Este arquivo é um recurso complementar e experimental; a lista completa de páginas está em sitemap.xml.',
    ].join('\n'),
    ['## Trilhas e aulas', ...site.lessons.map((lesson) => link(`Trilha ${lesson.trackId}: ${lesson.title}`, lesson.url, lesson.description))].join('\n'),
    ['## Dicionário', ...site.glossary.terms.map((term) => link(term.term, term.url, term.simple))].join('\n'),
    ['## Tutoriais', ...site.tutorials.items.filter((item) => item.url).map((item) => link(item.title, item.url, item.description))].join('\n'),
    ['## Opcional', link('Laboratório interativo', '/#laboratorio', 'Simulações didáticas que rodam no navegador, sem consultar modelos de IA.'),
      `- [Repositório do projeto](${config.links.github}): Código-fonte e conteúdo no GitHub.`].join('\n'),
  ];
  return `${sections.join('\n\n')}\n`;
}
