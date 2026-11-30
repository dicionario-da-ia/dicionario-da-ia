## A ideia

[Vibe Coding](/termos/vibe-coding/) é uma forma de desenvolver software em que você descreve, em linguagem natural, o que deseja, e um assistente de IA escreve boa parte do código. Você conduz o trabalho: pede, lê o resultado, testa e pede ajustes.

Isso abriu a programação para muita gente que nunca escreveu uma linha de código. Também mudou a rotina de quem já programa.

## O ciclo de trabalho

O trabalho acontece em voltas curtas, repetidas várias vezes.

1. **Pedir.** Descreva o que o programa deve fazer, com o máximo de clareza.
2. **Revisar.** Leia o que foi gerado. Você entende o que cada parte faz?
3. **Testar.** Execute e verifique se o resultado é o esperado.
4. **Ajustar.** Diga o que está errado ou o que falta, e repita.

## Um exemplo pequeno

Suponha o seguinte pedido a um assistente:

```text
Crie uma função em Python que receba uma lista de notas e devolva a média.
Se a lista estiver vazia, devolva zero.
```

Uma resposta possível:

```python
def media(notas):
    """Devolve a média das notas, ou zero se a lista estiver vazia."""
    if not notas:
        return 0
    return sum(notas) / len(notas)


print(media([7.5, 8.0, 6.5]))  # 7.333...
print(media([]))               # 0
```

Antes de aceitar, vale conferir: a função trata a lista vazia, como foi pedido? Os dois exemplos no final mostram o comportamento esperado? Rodar o código e comparar com um cálculo feito à mão é o teste mais simples que existe.

## O que continua com você

O assistente escreve rápido, mas não responde pelo resultado. Algumas responsabilidades não se delegam:

- **entender** o que o programa faz, pelo menos em linhas gerais;
- **testar** antes de confiar;
- **proteger dados**: não cole senhas, chaves ou informações pessoais no pedido;
- **decidir** o que entra e o que não entra no projeto.

Código que funciona no primeiro teste pode esconder erros em situações que você não testou. Quanto mais importante o uso, mais cuidadosa deve ser a revisão.

## Para levar desta aula

Vibe Coding troca a digitação do código pela direção do trabalho. Quem dirige precisa saber aonde quer chegar e conferir se chegou.
