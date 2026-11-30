## O que você vai fazer

Conduzir um assistente de programação por um ciclo completo: pedir, revisar, testar e ajustar. O programa é simples de propósito, para que a atenção fique no processo.

## 1. O pedido

Um bom pedido diz o que o programa faz, como deve se comportar em casos especiais e como você vai testar:

```text
Crie um programa em Python que leia notas digitadas pelo usuário, uma por linha,
até que ele digite uma linha vazia.

Ao final, mostre a quantidade de notas, a média com uma casa decimal e a maior nota.
Se nenhuma nota for digitada, mostre "Nenhuma nota informada".
Ignore, com um aviso, qualquer entrada que não seja um número.

Inclua comentários curtos explicando cada parte.
```

## 2. A revisão

Antes de executar, leia o que foi gerado e responda:

- o programa trata a lista vazia, como pedido?
- o que acontece se eu digitar uma palavra em vez de um número?
- há algum trecho que eu não entendo? Se houver, peça uma explicação.

## 3. O teste

Um resultado possível para a parte central do programa:

```python
def resumo(notas):
    """Devolve quantidade, média e maior nota, ou None se a lista estiver vazia."""
    if not notas:
        return None
    return len(notas), round(sum(notas) / len(notas), 1), max(notas)


print(resumo([7.5, 8.0, 6.5]))  # (3, 7.3, 8.0)
print(resumo([]))               # None
```

Confira os dois casos à mão. Depois teste entradas inesperadas: uma letra, um número negativo, uma vírgula no lugar do ponto.

## 4. O ajuste

Descreva o problema com precisão. "Não funcionou" ajuda pouco. "Ao digitar 7,5 com vírgula o programa ignora a nota; aceite vírgula como separador decimal" resolve.

## Para lembrar

Não cole senhas, chaves ou dados pessoais no pedido, e não publique código que você não testou.
