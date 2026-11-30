## O que você vai fazer

Enviar um pedido a um agente e acompanhar as mensagens que ele devolve, usando o Claude Agent SDK para Python.

## Antes de começar

O SDK precisa de acesso aos modelos Claude, o que exige uma conta e configuração de autenticação. Siga o guia de instalação da documentação oficial antes de continuar.

```bash
pip install claude-agent-sdk
```

## O código

```python
import anyio
from claude_agent_sdk import query


async def main():
    async for mensagem in query(prompt="Quanto é 2 + 2?"):
        print(mensagem)


anyio.run(main)
```

## Lendo o código

- `query` envia o pedido e devolve as mensagens **aos poucos**, à medida que o agente trabalha. Por isso o laço usa `async for`.
- Cada mensagem é um objeto. Em um programa real você filtra as do assistente e extrai o texto; para um primeiro contato, imprimir tudo mostra o que acontece por dentro.
- `anyio.run(main)` executa a função assíncrona.

## O que vem depois

O mesmo pedido aceita opções para definir instruções, ferramentas permitidas e limites. É por meio delas que você controla o que o agente pode fazer.

## Cuidados

Um agente com ferramentas pode ler e alterar arquivos. Comece em uma pasta de testes e conceda só as permissões necessárias.

## Atenção à versão

Este exemplo segue o guia de início do repositório oficial do SDK, consultado em novembro de 2026. Confira a documentação atual, pois nomes e opções podem mudar.
