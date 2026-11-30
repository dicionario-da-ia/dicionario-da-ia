// Servidor estático local de site/. Uso: node scripts/serve.mjs [--port 4173]
// Aplica os cabeçalhos de site/_headers para que a CSP de produção valha também em desenvolvimento.
import { createServer as createHttpServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUT_DIR, safeJoin } from './validate.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** Lê o formato _headers do Cloudflare Pages: linha de padrão, depois linhas indentadas "Nome: valor". */
function parseHeaders(dir) {
  const file = join(dir, '_headers');
  const rules = [];
  if (!existsSync(file)) return rules;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ prefix: line.trim().replace(/\*$/, ''), headers: [] });
    else if (rules.length) {
      const i = line.indexOf(':');
      rules.at(-1).headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

function resolveFile(dir, pathname) {
  try {
    let file = safeJoin(dir, `.${decodeURIComponent(pathname)}`);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    return existsSync(file) ? file : null;
  } catch {
    return null;
  }
}

export function createServer(dir) {
  const rules = parseHeaders(dir);
  return createHttpServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const found = resolveFile(dir, pathname);
    const file = found ?? join(dir, '404.html');

    for (const rule of rules) {
      if (pathname.startsWith(rule.prefix)) for (const [name, value] of rule.headers) res.setHeader(name, value);
    }
    if (!existsSync(file)) {
      res.writeHead(404, { 'Content-Type': TYPES['.txt'] }).end('404');
      return;
    }
    res.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const dir = resolve(fileURLToPath(new URL('..', import.meta.url)), OUT_DIR);
  const portArg = process.argv.indexOf('--port');
  const port = portArg > -1 ? Number(process.argv[portArg + 1]) : 4173;
  if (!existsSync(dir)) {
    console.error('site/ não existe. Rode antes: node scripts/build.mjs');
    process.exit(1);
  }
  createServer(dir).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
}
