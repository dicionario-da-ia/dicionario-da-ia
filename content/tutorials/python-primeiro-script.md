## O que você vai fazer

Escrever um programa curto que guarda uma lista de tarefas e mostra quantas faltam. Ele usa os três elementos que mais aparecem em código gerado por IA: variáveis, listas e funções.

## O código

Salve em um arquivo chamado `tarefas.py`:

```python
tarefas = ["ler a aula", "fazer o quiz", "revisar o resumo"]
concluidas = ["ler a aula"]


def pendentes(todas, feitas):
    """Devolve as tarefas que ainda não foram concluídas."""
    return [tarefa for tarefa in todas if tarefa not in feitas]


restantes = pendentes(tarefas, concluidas)
print(f"Faltam {len(restantes)} tarefas:")
for tarefa in restantes:
    print("-", tarefa)
```

## Como executar

Com o Python instalado, abra o terminal na pasta do arquivo:

```bash
python tarefas.py
```

## Lendo o código

- `tarefas` e `concluidas` são **listas**: sequências de valores entre colchetes.
- `def pendentes(...)` define uma **função**, um trecho de código com nome que pode ser reutilizado.
- A linha com `for ... if ...` dentro de colchetes monta uma nova lista só com as tarefas que não estão em `feitas`.
- `print` mostra o resultado no terminal.

## Experimente

Acrescente uma tarefa à lista `concluidas` e execute de novo. O número de pendentes deve diminuir.
