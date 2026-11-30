# Bibliotecas de terceiros

Usadas **somente pelo gerador** (`scripts/render.mjs`). Esta pasta não é copiada para `site/` e
nada daqui é enviado ao navegador (docs/spec.md ADR-02). Baixadas em 29/11/2026 do jsDelivr.

Os arquivos foram renomeados de `.js` para `.mjs` para que o Node os trate como módulos ES sem
`package.json`. O conteúdo não foi alterado; os hashes abaixo são dos arquivos como estão aqui.

| Arquivo | Biblioteca | Versão | Origem | Licença | SHA-256 |
|---|---|---|---|---|---|
| `marked/marked.esm.mjs` | Marked | 18.3.0 | `cdn.jsdelivr.net/npm/marked@18.3.0/lib/marked.esm.js` | MIT (`marked/LICENSE`) | `4d2d824f3035e79b6887380d88c6c9ca0958215d1f4f6c053c562d60babc7172` |
| `highlight/highlight.min.mjs` | Highlight.js (linguagens comuns) | 11.12.0 | `cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.12.0/es/highlight.min.js` | BSD-3-Clause (`highlight/LICENSE`) | `1ed8fc5256b738b8875b74e4d3f0754f60d6411fb034d618dfbc4e6e6c9999d7` |
| `highlight/dockerfile.min.mjs` | Highlight.js, gramática Dockerfile | 11.12.0 | `cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.12.0/es/languages/dockerfile.min.js` | BSD-3-Clause | `5a83ccd455a2910e9018f591fc1d2856ff5151ffa9889fc000542e16b329b039` |

Linguagens conferidas: python, typescript, javascript, json, bash, sql, dockerfile, yaml.

Para atualizar: substituir o arquivo, atualizar a linha desta tabela e rodar `node --test`.
