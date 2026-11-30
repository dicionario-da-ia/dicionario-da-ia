# Dicionário da IA

**Inteligência Artificial para todos.**

Portal educacional aberto, em português brasileiro, sobre Inteligência Artificial: um dicionário de termos, sete trilhas de aprendizagem com aulas e quiz, tutoriais práticos e um laboratório de simulações didáticas. Sem cadastro, sem cookies e sem rastreamento.

O site é HTML, CSS e JavaScript puros, gerados por um script Node sem dependências a partir de arquivos Markdown e JSON.

> **Situação:** versão inicial em desenvolvimento. Os textos de aulas, termos, quizzes, tutoriais e laboratório são **provisórios** e aguardam revisão do autor. O site ainda não foi publicado.

[![CI](https://github.com/dicionario-da-ia/dicionario-da-ia/actions/workflows/ci.yml/badge.svg)](https://github.com/dicionario-da-ia/dicionario-da-ia/actions/workflows/ci.yml)

## Executar localmente

Requisito único: [Node.js](https://nodejs.org/) 22 ou superior. Não existe etapa de instalação.

```bash
node scripts/build.mjs      # valida o conteúdo e gera a pasta site/
node scripts/serve.mjs      # serve site/ em http://127.0.0.1:4173
```

Não há modo de observação: depois de editar qualquer arquivo, rode o build de novo.

## Comandos

| Finalidade | Comando |
|---|---|
| Validar o conteúdo sem gerar nada | `node scripts/build.mjs --check` |
| Gerar o site | `node scripts/build.mjs` |
| Servir o site gerado | `node scripts/serve.mjs` |
| Testes automatizados | `node --test` |
| Verificação em navegador (requer Chrome ou Edge) | `node tests/browser-check.mjs` |

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `config/site.json` | Nome, lema, endereço do site, menu, canais oficiais e dados do autor |
| `data/` | Dados estruturados: trilhas, glossário, tecnologias, tutoriais, laboratório, perguntas frequentes |
| `content/phases/` | Aulas: um diretório por aula, com `metadata.json`, `docs/pt-br.md` e `quiz.json` |
| `content/tutorials/` | Texto dos tutoriais, um arquivo Markdown por tutorial |
| `templates/` | Estrutura das páginas, ícones e diagramas do laboratório |
| `assets/` | CSS, JavaScript do navegador, fontes e imagens |
| `scripts/` | Gerador do site |
| `public/` | Arquivos copiados como estão para a raiz do site |
| `tests/` | Testes automatizados |
| `site/` | Saída gerada. Nunca editar; não é versionada |

## Editar conteúdo

Todo texto do portal está em `config/`, `data/` e `content/`. Nenhuma edição de conteúdo exige mexer em layout.

- **Corrigir um termo do dicionário:** edite `data/glossary.json`.
- **Revisar uma aula:** edite `content/phases/<trilha>/<aula>/docs/pt-br.md`. Quando o texto estiver revisado, mude `"provisional"` para `false` no `metadata.json` da aula e o aviso de conteúdo provisório some.
- **Publicar uma aula nova:** crie o diretório da aula com `metadata.json` e `docs/pt-br.md`, e mude o `status` dela para `"published"` em `data/curriculum.json`.
- **Acrescentar um termo:** inclua um item em `data/glossary.json`. A página do termo, a busca e o mapa do site são atualizados no build.

O build recusa conteúdo inconsistente e aponta o arquivo e o campo. Por exemplo, um termo relacionado que não existe, uma aula publicada sem texto ou um link com esquema não permitido.

Conteúdo com `status` diferente de `"published"` aparece no site com o rótulo "Em breve" ou "Em desenvolvimento", sem link, sem página e fora da pesquisa e do mapa do site.

## Documentação

- [`docs/architecture.md`](docs/architecture.md): como o projeto funciona e por quê.
- [`docs/deploy-cloudflare-pages.md`](docs/deploy-cloudflare-pages.md): publicação.
- [`docs/validation-report.md`](docs/validation-report.md): o que foi testado e o que está pendente.
- [`docs/roadmap.md`](docs/roadmap.md): próximos passos.
- [`docs/prd.md`](docs/prd.md) e [`docs/spec.md`](docs/spec.md): requisitos e especificação técnica.

## Contribuir

Correções e sugestões são bem-vindas pelo [repositório do projeto](https://github.com/dicionario-da-ia/dicionario-da-ia). Antes de enviar uma alteração, rode `node scripts/build.mjs` e `node --test`.

Regras de conteúdo: português brasileiro, linguagem acessível, sem estatísticas, depoimentos ou referências inventados, e nomes originais das tecnologias preservados.

## Autor

Vinícius Istofel, professor do IFTO, Campus Palmas. Contato: [dicionariodaia@gmail.com](mailto:dicionariodaia@gmail.com).

## Licenças

- **Código:** MIT. Veja [`LICENSE`](LICENSE).
- **Conteúdo educacional** (`content/` e `data/`): Creative Commons Atribuição 4.0 Internacional. Veja [`LICENSE-CONTENT`](LICENSE-CONTENT).
- **Fotografia do autor e marca do projeto:** todos os direitos reservados.
- **Fontes e bibliotecas de terceiros:** licenças em [`assets/fonts/`](assets/fonts/README.md) e [`assets/vendor/`](assets/vendor/README.md).
