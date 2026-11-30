# Dicionário da IA

Portal educacional estático sobre IA, em pt-BR. Docs: `docs/prd.md` (regras) · `docs/spec.md` (ADRs §2, tokens §7, build §11).

## Comandos
`node scripts/build.mjs --check` · `node scripts/build.mjs` · `node --test` · `node scripts/serve.mjs`

## NUNCA
- NUNCA criar `package.json` nem instalar dependência (ADR-01)
- NUNCA renderizar Markdown no navegador (ADR-02)
- NUNCA usar cor fora de `#fff`, `#000`, `#00195e`, nem opacidade ou gradiente (ADR-11)
- NUNCA usar script inline, atributo `style` ou CDN (ADR-06, ADR-10)
- NUNCA acessar `localStorage` fora de `common.js` (ADR-05)
- NUNCA editar `site/`, fazer push ou deploy sem autorização
- NUNCA inventar métricas, referências, links ou conteúdo "disponível"
- Quando cometer um erro, registrar aqui a correção

## Invariantes
- INV-01 [Invariante] Não publicado não gera página nem índice · `tests/build.test.mjs`
- INV-03 [Invariante] Todo dado passa pela tag `html` · `tests/render.test.mjs`

## Build
Passos 1 a 16 da SPEC §11 implementados. Pendências em `docs/validation-report.md`; não declarar concluído.

## Execução
- Toque apenas no que o pedido exige — não refatore, reformate nem "melhore" código adjacente
- Remova só os órfãos que suas mudanças criaram; código morto pré-existente, apenas mencione
- Ambiguidade: declare o que está confuso e pergunte antes de implementar
- Interpretações múltiplas: apresente-as, não escolha em silêncio
- Combine com o estilo existente do arquivo, mesmo que você faria diferente
