## O que você vai fazer

Criar um servidor [MCP](/termos/mcp/) com uma ferramenta. Aplicativos de IA compatíveis com o protocolo poderão descobrir essa ferramenta e usá-la.

## Instalação

O SDK oficial de Python é o pacote `mcp`. Em um ambiente virtual:

```bash
pip install "mcp[cli]"
```

## O servidor

Salve como `server.py`:

```python
from mcp.server import MCPServer

mcp = MCPServer("Demonstração")


@mcp.tool()
def somar(a: int, b: int) -> int:
    """Soma dois números inteiros."""
    return a + b
```

## Lendo o código

- `MCPServer("Demonstração")` cria o servidor e lhe dá um nome.
- `@mcp.tool()` registra a função como ferramenta.
- Os **tipos** dos parâmetros (`a: int`) e o **texto de documentação** não são enfeite: o SDK os usa para descrever a ferramenta ao modelo. É por essa descrição que o modelo decide quando chamá-la.

## Executar

```bash
mcp run server.py
```

Depois, registre o servidor no aplicativo de IA que você usa. Cada aplicativo tem sua forma de configurar servidores MCP; consulte a documentação dele.

## Cuidados

Um servidor MCP dá a um modelo o poder de agir. Comece com ferramentas que só leem dados, e pense duas vezes antes de expor ações que apagam, enviam ou gastam algo.

## Atenção à versão

O SDK evolui rápido. Este exemplo segue o guia de início do repositório oficial, consultado em novembro de 2026. Se algo não funcionar, compare com a documentação atual do protocolo.
