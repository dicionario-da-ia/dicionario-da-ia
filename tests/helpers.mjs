import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURE = fileURLToPath(new URL('./fixtures/valid', import.meta.url));

export const BUILD = fileURLToPath(new URL('../scripts/build.mjs', import.meta.url));

export function tempDir() {
  return mkdtempSync(join(tmpdir(), 'dia-'));
}

/** Copia a fixture válida para um diretório temporário e aplica `mutate` ao JSON de `file`. */
export function fixture(file, mutate) {
  const root = tempDir();
  cpSync(FIXTURE, root, { recursive: true });
  if (file) {
    const path = join(root, file);
    const data = JSON.parse(readFileSync(path, 'utf8'));
    mutate(data);
    writeFileSync(path, JSON.stringify(data));
  }
  return root;
}
