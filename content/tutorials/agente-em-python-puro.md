## O que você vai fazer

Construir o laço de um agente sem nenhuma biblioteca. Para que o exemplo rode em qualquer computador, o modelo é **simulado** por uma função com regras fixas. A estrutura é a mesma de um agente real; só a decisão é de mentira.

## O código

```python
def hora_atual():
    """Ferramenta de exemplo: devolve uma hora fixa."""
    return "14:30"


FERRAMENTAS = {"hora_atual": hora_atual}
MAX_PASSOS = 5


def modelo_simulado(contexto):
    """Faz o papel do modelo: decide a próxima ação a partir do contexto."""
    ultima = contexto[-1]
    if ultima.startswith("resultado:"):
        return {"resposta": f"Agora são {ultima.removeprefix('resultado: ')}."}
    return {"ferramenta": "hora_atual"}


def agente(pedido):
    contexto = [pedido]
    for passo in range(1, MAX_PASSOS + 1):
        decisao = modelo_simulado(contexto)           # pensar
        if "resposta" in decisao:
            return decisao["resposta"]
        resultado = FERRAMENTAS[decisao["ferramenta"]]()   # agir
        contexto.append(f"resultado: {resultado}")         # observar
        print(f"passo {passo}: usei {decisao['ferramenta']} e obtive {resultado}")
    return "Limite de passos atingido."


print(agente("Que horas são?"))
```

## O que acontece

1. O "modelo" recebe o pedido e decide usar a ferramenta `hora_atual`.
2. O programa executa a ferramenta e acrescenta o resultado ao contexto.
3. Na volta seguinte, o "modelo" vê o resultado e produz a resposta final.

## Do simulado ao real

Em um agente de verdade, `modelo_simulado` é substituída por uma chamada a um modelo de linguagem, que recebe a descrição das ferramentas e devolve qual usar. O laço, o dicionário de ferramentas e o limite de passos continuam iguais.

## Experimente

Acrescente uma segunda ferramenta ao dicionário e uma regra em `modelo_simulado` que a escolha quando o pedido contiver a palavra "data".
