# Publicação no Cloudflare Pages

> O site **ainda não foi publicado**. Este documento descreve o procedimento. Publicar é decisão do responsável pelo projeto.

## Antes de publicar

- [ ] Revisar o conteúdo provisório (aulas, termos, quizzes, tutoriais, laboratório).
- [ ] Confirmar a versão do Node disponível no build do Cloudflare Pages (veja "Versão do Node").
- [ ] Definir o endereço do site e atualizar `baseUrl` em `config/site.json`.
- [ ] Rodar `node scripts/build.mjs`, `node --test` e `node tests/browser-check.mjs` sem erros.
- [ ] Repetir a auditoria Lighthouse em produção (os números atuais, em [`validation-report.md`](validation-report.md), são do servidor local).
- [x] Fazer o primeiro commit e enviar o repositório ao GitHub: https://github.com/dicionario-da-ia/dicionario-da-ia

## Configuração do projeto

No painel do Cloudflare, crie um projeto Pages ligado ao repositório do GitHub com:

| Campo | Valor |
|---|---|
| Framework preset | None |
| Build command | `node scripts/build.mjs` |
| Build output directory | `site` |
| Root directory | `/` |
| Production branch | `main` |

Não há comando de instalação: o projeto não tem dependências.

## Versão do Node

O arquivo `.node-version` pede o Node 22. O projeto usa recursos disponíveis a partir dessa versão, foi desenvolvido no Node 24 e passa no Node 22 na integração contínua.

**Premissa a confirmar:** que a imagem de build do Cloudflare Pages respeita `.node-version` e oferece o Node 22 ou superior. Confira a documentação vigente do Cloudflare antes de publicar. Se necessário, defina a variável de ambiente `NODE_VERSION` nas configurações do projeto.

## Endereço do site

Todos os endereços absolutos (canônicos, mapa do site, `llms.txt`, imagem de compartilhamento) derivam de um único campo:

```json
"baseUrl": "https://dicionario-da-ia.dicionariodaia.workers.dev"
```

O projeto foi criado no Cloudflare como **Worker de arquivos estáticos**, e não como Pages: o painel executa `npx wrangler deploy` depois do build, com a configuração de `wrangler.jsonc` (diretório `site`, página 404 e observabilidade desligada). Por isso o endereço é `workers.dev`, e não `pages.dev`. Ao ligar um domínio próprio, atualize `baseUrl` (sempre `https:`, sem barra no final) e gere o site de novo.

## Cabeçalhos e redirecionamentos

- `public/_headers` define a política de segurança de conteúdo, a proteção contra inclusão em outros sites e o cache longo de `/assets/*`. Os arquivos em `/assets/` são referenciados com um hash do conteúdo, então o cache longo é seguro.
- `public/_redirects` está vazio. Sempre que o endereço de uma página já publicada mudar, acrescente uma linha `origem destino 301`.

Depois da primeira publicação, confira no navegador que os cabeçalhos estão sendo aplicados e que o console não mostra bloqueios da política de segurança.

## Imagem de compartilhamento

`public/og.png` (1200 × 630) é gerado a partir de `assets/images/brand/og.svg`. O build não gera a imagem; ele só confere que ela existe e tem o tamanho certo.

Para regenerar depois de editar o SVG, use o Chrome em modo headless, ajustando os caminhos:

```bash
chrome --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=3000 --screenshot=public/og.png file:///caminho/absoluto/assets/images/brand/og.svg
```

## Integração contínua

`.github/workflows/ci.yml` roda a cada envio e a cada pull request: validação, build, testes e verificação de sintaxe. O fluxo não publica nada; a publicação é feita pelo Cloudflare Pages ao detectar mudanças no branch `main`.

O fluxo já rodou com sucesso no repositório oficial, com as versões `v4` de `actions/checkout` e `actions/setup-node`.

## Voltar atrás

No painel do Cloudflare Pages, a lista de implantações permite restaurar uma versão anterior. A alternativa é reverter o commit no branch `main`.

Critérios para voltar atrás: erro no console em produção, recurso próprio bloqueado pela política de segurança ou link interno quebrado.

## Serviços complementares

Workers, D1, R2, Resend, Oracle Cloud e Supabase **não são usados** nesta versão. Estão previstos apenas como possibilidades em [`roadmap.md`](roadmap.md).
