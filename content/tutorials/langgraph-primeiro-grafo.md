## O que você vai fazer

Montar um grafo com duas etapas que compartilham um estado. O exemplo não chama nenhum modelo: o objetivo é entender nós, arestas e execução antes de acrescentar a IA.

## Instalação

```bash
pip install -U langgraph
```

## O código

```python
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class Estado(TypedDict):
    pergunta: str
    rascunho: str
    resposta: str


def rascunhar(estado: Estado) -> dict:
    return {"rascunho": f"Rascunho sobre: {estado['pergunta']}"}


def revisar(estado: Estado) -> dict:
    return {"resposta": estado["rascunho"].replace("Rascunho", "Resposta revisada")}


grafo = StateGraph(Estado)
grafo.add_node("rascunhar", rascunhar)
grafo.add_node("revisar", revisar)
grafo.add_edge(START, "rascunhar")
grafo.add_edge("rascunhar", "revisar")
grafo.add_edge("revisar", END)

aplicacao = grafo.compile()
print(aplicacao.invoke({"pergunta": "o que é RAG?"})["resposta"])
```

## Lendo o código

- **Estado** é o dicionário que percorre o grafo. Cada etapa lê o que precisa e devolve só os campos que alterou.
- **Nós** são funções: `rascunhar` e `revisar`.
- **Arestas** definem a ordem: do início para `rascunhar`, depois `revisar`, depois o fim.
- `compile()` transforma a descrição em algo executável, e `invoke()` roda com um estado inicial.

## Próximo passo

Em um agente real, um dos nós chama um modelo de linguagem, e arestas condicionais decidem o caminho de acordo com o resultado. A estrutura continua a mesma.

## Atenção à versão

A biblioteca muda com frequência. Se algum nome não for reconhecido, consulte a documentação oficial atual.
