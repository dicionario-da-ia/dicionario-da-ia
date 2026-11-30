## Do texto à ação

Um modelo de linguagem só produz texto. Se você pedir que ele reserve uma passagem, ele descreve como reservar. Não reserva.

Um [agente de IA](/termos/agentes-de-ia/) é um sistema construído em volta do modelo para que esse texto vire ação. O modelo decide o que fazer, um programa executa a decisão por meio de uma **ferramenta**, e o resultado volta para o modelo, que decide o próximo passo.

## O laço

Todo agente, por mais sofisticado que pareça, repete o mesmo ciclo:

1. **Pensar:** o modelo recebe o objetivo e o que já aconteceu, e escolhe uma ação.
2. **Agir:** o programa executa a ferramenta escolhida, como ler um arquivo ou fazer uma busca.
3. **Observar:** o resultado é acrescentado ao contexto.
4. **Repetir**, até a tarefa terminar.

Em código, a ideia cabe em poucas linhas. O exemplo abaixo é ilustrativo: `chamar_modelo` e `executar` representam partes que cada projeto implementa à sua maneira.

```python
MAX_PASSOS = 8

def agente(objetivo):
    contexto = [objetivo]
    for _ in range(MAX_PASSOS):
        decisao = chamar_modelo(contexto)
        if decisao.ferramenta is None:
            return decisao.texto          # o modelo considera a tarefa concluída
        resultado = executar(decisao.ferramenta, decisao.argumentos)
        contexto.append(resultado)        # o que foi observado volta ao modelo
    return "Limite de passos atingido."
```

## Por que o limite de passos

Sem uma condição de parada, um agente pode ficar em círculos: tentar a mesma ação, receber o mesmo erro e tentar de novo. O limite de passos é a proteção mais simples contra isso.

Outras proteções comuns são restringir quais ferramentas o agente pode usar e exigir aprovação humana para ações que não podem ser desfeitas. Esse conjunto de proteções chama-se [guardrails](/termos/guardrails/).

## Agente não é sempre a resposta

Agentes custam mais, demoram mais e erram de formas mais difíceis de prever do que uma única chamada ao modelo. Se a tarefa tem passos fixos e conhecidos, um programa comum que chama o modelo em um ponto específico costuma ser mais confiável.

Vale usar um agente quando o caminho até o resultado não pode ser definido de antemão.

## Para levar desta aula

Um agente é um modelo dentro de um laço, com ferramentas à disposição e limites definidos. Entender o laço é o primeiro passo para entender qualquer framework de agentes.
