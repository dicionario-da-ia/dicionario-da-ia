# Arquitetura

Resumo de como o Dicionário da IA funciona. A especificação completa, com as decisões numeradas (ADR) e as invariantes (INV), está em [`spec.md`](spec.md).

## Visão geral

```
config/  data/  content/          fontes de conteúdo (JSON e Markdown)
templates/  assets/  public/      estrutura, estilo, comportamento e arquivos estáticos
            │
            ▼
   scripts/build.mjs              valida tudo, depois gera
            │
            ▼
        site/                     HTML estático pronto para publicar
            │
            ▼
       navegador                  lê HTML completo; JavaScript só acrescenta interação
```

Não há servidor de aplicação, banco de dados, autenticação nem chamada de rede em tempo de uso.

## Princípios

1. **Estático primeiro.** Todo o conteúdo existe em HTML antes de qualquer script rodar. O Markdown é convertido no build, não no navegador.
2. **Melhoria progressiva.** Busca, filtros, quiz interativo, progresso e laboratório são camadas sobre HTML já legível. Sem JavaScript, o menu fica aberto, os termos e tutoriais ficam listados, o gabarito do quiz abre em um bloco expansível e os passos do laboratório aparecem em lista.
3. **Zero dependências.** Sem `package.json`, sem `node_modules`, sem bundler. Duas bibliotecas de terceiros (Marked e Highlight.js) ficam em `assets/vendor/`, com versão fixada, e são usadas só pelo build.
4. **Falhar cedo.** Conteúdo inconsistente interrompe o build com `arquivo: campo: problema`.
5. **Privacidade por padrão.** Nenhum cookie, rastreador ou requisição a terceiros. O progresso fica no `localStorage` do visitante e nunca sai do navegador.

## O gerador

| Arquivo | Responsabilidade |
|---|---|
| `scripts/build.mjs` | Orquestra: valida, limpa `site/`, copia arquivos, gera páginas, confere links internos |
| `scripts/validate.mjs` | Lê as fontes, aplica as regras de integridade e devolve o modelo do site |
| `scripts/render.mjs` | Transforma o modelo em HTML: templates, Markdown, seções, dados estruturados |
| `scripts/generate-search.mjs` | Índice da pesquisa e `data.js` |
| `scripts/generate-sitemap.mjs` | `sitemap.xml`, `robots.txt` e `llms.txt` |
| `scripts/serve.mjs` | Servidor local, que aplica os mesmos cabeçalhos de segurança da produção |

Ordem do build: validar, verificar a imagem de compartilhamento, limpar a saída, copiar `public/` e `assets/`, gravar `data.js`, versionar as referências do CSS, gerar as páginas, gravar os arquivos de descoberta, conferir todos os links internos.

O build é determinístico: a mesma fonte produz arquivos idênticos. A única exceção prevista é o ano do rodapé.

## Segurança do HTML gerado

- Toda interpolação de dado passa pela função `html` de `render.mjs`, que escapa por padrão. Só valores marcados como seguros pelo próprio gerador passam sem escape.
- Templates aceitam apenas `{{valor}}` (escapado), `{{{html}}}` (já seguro) e `{{{asset:caminho}}}`. Não há laços nem condicionais em template.
- No Markdown, HTML bruto é escapado, links têm o esquema conferido (`https:`, `mailto:` ou caminho interno) e imagens só podem ser internas.
- A política de segurança de conteúdo em `public/_headers` proíbe script e estilo inline e qualquer origem externa.

## O navegador

| Arquivo | Carregado em | Responsabilidade |
|---|---|---|
| `data.js` (gerado) | todas as páginas | Índice de pesquisa, trilhas, aulas e termos publicados |
| `common.js` | todas | `DIA.store` (progresso), menu, seção ativa, favoritos, copiar código |
| `search.js` | todas | Pesquisa global |
| `app.js` | início | Progresso por trilha, continuar, favoritos, limpar, filtros de tutoriais |
| `glossary.js` | início | Busca e filtro do dicionário |
| `lab.js` | início | Diagrama em passos e estimador de tokens |
| `lesson.js` | aulas | Última aula, concluir, índice ativo |
| `quiz.js` | aulas com quiz | Questionário |

Há um único objeto global, `window.DIA`. Só `common.js` acessa o `localStorage`, em uma única chave versionada, `dia:progress`. Dado ausente, corrompido ou de outra versão vira progresso vazio, sem erro.

## Identidade visual

Apenas três cores: `#ffffff`, `#000000` e `#00195e`. Não há tons intermediários, opacidade parcial nem gradientes. Estado e hierarquia vêm de tipografia, espessura e estilo de linha, e inversão de cores. Os valores ficam em variáveis no início de `assets/css/style.css`. Um teste automatizado recusa qualquer outra cor em CSS ou SVG.

## Decisões que diferem da especificação original

A tabela completa está no final de [`spec.md`](spec.md). As principais:

| Tema | Decisão |
|---|---|
| Markdown | Convertido no build; as bibliotecas não vão para o navegador |
| Sem JavaScript | Folha `nojs.css` dentro de `<noscript>`, em vez de uma classe em `<html>` |
| Laboratório | Um componente de passos dirigido por dados atende a sete das oito experiências |
| Logo | Versão monocromática na interface; o original colorido fica fora do site |
| Ícones de tecnologias | Um ícone genérico por categoria, sem logotipos de terceiros |
| Filtros de tutoriais | Caixas de seleção nativas |

## Testes

`node --test` roda 97 testes sem navegador: regras de validação, escape e Markdown, build completo sobre um mini-site de exemplo, armazenamento local com `localStorage` simulado, determinismo e ausência de origens externas.

`node tests/browser-check.mjs` abre o Chrome em modo headless, sem dependências, e confere nove larguras, navegação por Tab, pesquisa por teclado, persistência do progresso e o comportamento sem JavaScript. Não roda no CI.
