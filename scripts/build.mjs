// Uso: node scripts/build.mjs [--check] [--root <dir>] [--out <dir>]
// --root aponta para as fontes de conteúdo (config/, data/, content/). Templates, assets e
// public/ vêm sempre do projeto. --root e --out existem para os testes.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BuildError, loadSite, OG_SIZE, OUT_DIR, safeJoin } from './validate.mjs';
import { buildDataJs } from './generate-search.mjs';
import { buildLlmsTxt, buildRobots, buildSitemap } from './generate-sitemap.mjs';
import { loadIcons, loadTemplates, render404, renderHome, renderLesson, renderTerm, renderTutorial } from './render.mjs';

const PROJECT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const EXCLUDED_ASSETS = ['vendor', 'images/brand/logo-original.png', 'images/brand/og.svg'];

function parseArgs(argv) {
  const args = { check: false, root: PROJECT, out: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--root') args.root = resolve(argv[++i]);
    else if (argv[i] === '--out') args.out = resolve(argv[++i]);
    else throw new Error(`argumento desconhecido: ${argv[i]}`);
  }
  args.out ??= join(args.root, OUT_DIR);
  return args;
}

function copyStatic(out) {
  const pub = join(PROJECT, 'public');
  if (existsSync(pub)) cpSync(pub, out, { recursive: true });

  const assets = join(PROJECT, 'assets');
  if (existsSync(assets)) {
    cpSync(assets, join(out, 'assets'), {
      recursive: true,
      filter: (src) => !EXCLUDED_ASSETS.includes(relative(assets, src).split(sep).join('/')),
    });
  }
}

/** Devolve função caminho → "/assets/caminho?v=<hash>" lendo o arquivo já copiado para `out`. */
export function createAssetUrl(out) {
  const cache = new Map();
  return (path) => {
    if (!cache.has(path)) {
      let bytes;
      try {
        bytes = readFileSync(safeJoin(join(out, 'assets'), path));
      } catch {
        throw new BuildError('assets', path, 'asset referenciado não existe');
      }
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
      cache.set(path, `/assets/${path}?v=${hash}`);
    }
    return cache.get(path);
  };
}

/** Versiona os url("../x") do CSS. Roda antes de qualquer hash do próprio CSS ser calculado. */
function versionCssUrls(out, assetUrl) {
  const file = join(out, 'assets', 'css', 'style.css');
  if (!existsSync(file)) return;
  const css = readFileSync(file, 'utf8')
    .replace(/url\(\s*["']?\.\.\/([^"')]+)["']?\s*\)/g, (_, path) => `url("${assetUrl(path)}")`);
  writeFileSync(file, css);
}

function writePage(out, urlPath, content) {
  const file = join(out, urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Todo href/src iniciado por "/" nos HTML gerados deve existir em `out`. */
export function checkInternalLinks(out) {
  const errors = [];
  for (const file of listFiles(out).filter((f) => f.endsWith('.html'))) {
    const page = relative(out, file).split(sep).join('/');
    for (const [, target] of readFileSync(file, 'utf8').matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const path = decodeURIComponent(target);
      if (!existsSync(join(out, path.endsWith('/') ? `${path}index.html` : path))) {
        errors.push(new BuildError(page, target, 'link interno quebrado'));
      }
    }
  }
  if (errors.length) throw new AggregateError(errors, `${errors.length} link(s) interno(s) quebrado(s)`);
}

/** V-16: a imagem de compartilhamento existe e é um PNG de 1200 × 630. Lê só o cabeçalho IHDR. */
export function checkOgImage(file = join(PROJECT, 'public', 'og.png')) {
  let header;
  try {
    header = readFileSync(file).subarray(0, 24);
  } catch {
    throw new BuildError('public/og.png', '(arquivo)', 'imagem de compartilhamento não encontrada');
  }
  const isPng = header.length === 24 && header.toString('latin1', 1, 4) === 'PNG';
  const width = isPng ? header.readUInt32BE(16) : 0;
  const height = isPng ? header.readUInt32BE(20) : 0;
  if (width !== OG_SIZE.width || height !== OG_SIZE.height) {
    throw new BuildError('public/og.png', '(dimensões)', `deve ser um PNG de ${OG_SIZE.width} × ${OG_SIZE.height}; encontrado ${isPng ? `${width} × ${height}` : 'arquivo que não é PNG'}`);
  }
}

/** Valida e, se não for --check, gera o site. Lança AggregateError de BuildError. */
export function build({ root, out, check }) {
  const site = loadSite(root);
  checkOgImage();
  if (check) return { site, pages: 0 };

  if (PROJECT === out || PROJECT.startsWith(out + sep)) {
    throw new Error(`diretório de saída recusado (conteria o projeto): ${out}`);
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  copyStatic(out);
  mkdirSync(join(out, 'assets', 'js'), { recursive: true });
  writeFileSync(join(out, 'assets', 'js', 'data.js'), buildDataJs(site));

  const ctx = {
    templates: loadTemplates(join(PROJECT, 'templates')),
    icons: loadIcons(join(PROJECT, 'templates', 'icons')),
    figures: loadIcons(join(PROJECT, 'templates', 'lab')),
    assetUrl: createAssetUrl(out),
    year: new Date().getFullYear(),
  };
  versionCssUrls(out, ctx.assetUrl);
  const pages = [
    ['/', renderHome(site, ctx)],
    ['/404.html', render404(site, ctx)],
    ...site.glossary.terms.map((term) => [term.url, renderTerm(site, term, ctx)]),
    ...site.lessons.map((lesson) => [lesson.url, renderLesson(site, lesson, ctx)]),
    ...site.tutorials.items.filter((item) => item.url).map((item) => [item.url, renderTutorial(site, item, ctx)]),
  ];
  for (const [path, content] of pages) writePage(out, path, content);
  writeFileSync(join(out, 'sitemap.xml'), buildSitemap(site));
  writeFileSync(join(out, 'robots.txt'), buildRobots(site));
  writeFileSync(join(out, 'llms.txt'), buildLlmsTxt(site));

  checkInternalLinks(out);
  return { site, pages: pages.length };
}

function main(argv) {
  const args = parseArgs(argv);
  let result;
  try {
    result = build(args);
  } catch (err) {
    const errors = err instanceof AggregateError ? err.errors : err instanceof BuildError ? [err] : null;
    if (!errors) throw err;
    for (const e of errors) console.error(e.message);
    console.error(`\nBuild interrompido: ${errors.length} erro(s).`);
    return 1;
  }

  const { config } = result.site;
  console.log(`Validação concluída: ${config.name} (${config.baseUrl})`);
  if (!args.check) console.log(`${result.pages} página(s) gerada(s) em ${args.out}`);
  return 0;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
