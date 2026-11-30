# Roadmap

Sem datas: o projeto é mantido em tempo parcial. A ordem é o que importa.

## Antes da primeira publicação

| Item | Responsável |
|---|---|
| Revisão do conteúdo provisório: 21 termos, 7 aulas, 21 perguntas de quiz, 15 tutoriais, 8 experiências do laboratório | Autor |
| Confirmação dos títulos das 23 aulas anunciadas como "Em breve" | Autor |
| Conferência dos links de documentação oficial das tecnologias | Autor |
| Nova auditoria Lighthouse em produção | Autor |
| Confirmação da versão do Node no Cloudflare Pages e do endereço do site | Autor |
| Primeiro commit, envio ao GitHub e criação do projeto no Cloudflare Pages | Autor |

## Fase 1: portal estático (em andamento)

Entregue nesta versão: página inicial, dicionário, trilhas, aulas, quiz, tutoriais, laboratório, pesquisa global e progresso local.

Próximos itens da fase 1:

- Conteúdo definitivo das sete trilhas, aula por aula.
- Política de Privacidade e Termos de Uso (hoje indicados como pendentes de publicação).
- Vídeos e materiais reais, ligados ao canal oficial.
- Exemplos de código executáveis versionados, com testes próprios.
- Verificação em navegador integrada ao CI.

## Fase 2: serviços complementares

Só quando houver necessidade real. Nenhum destes serviços é usado hoje.

| Possibilidade | Serviço cogitado |
|---|---|
| Formulário de contato e newsletter com envio real | Cloudflare Workers e Resend |
| Materiais para download | Cloudflare R2 |
| APIs próprias | Cloudflare Workers |

Antes de adotar qualquer um, verificar limites e condições vigentes do plano gratuito. Um formulário só entra no site quando o envio for real.

## Fase 3: plataforma ampliada

| Possibilidade | Observação |
|---|---|
| Contas e área do estudante | Exige política de privacidade publicada e tratamento de dados pessoais |
| Sincronização do progresso entre dispositivos | O formato atual do progresso local, versionado, é a base da importação |
| Assistente de IA e laboratórios com modelos reais | Muda o princípio de não consultar modelos; exige decisão explícita |
| Gestão de conteúdo | Hoje o conteúdo é editado por arquivos e Git |

Banco de dados: Cloudflare D1 ou Supabase, nunca os dois para a mesma finalidade.

## Decisões em aberto

- **Medição de audiência.** O portal não coleta dados de uso. Saber quantas pessoas acessam exigiria rever esse princípio de forma explícita.
- **Ícones das tecnologias.** Hoje há um ícone genérico por categoria. Usar logotipos oficiais depende de conferir as regras de uso de cada marca.
- **Faixa animada de tecnologias.** Pausa ao passar o mouse e com a preferência de movimento reduzido, mas não tem botão de pausa.
