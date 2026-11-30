## O que você vai fazer

Definir um agente com um nome e um conjunto de instruções, executá-lo e ler a resposta final.

## Antes de começar

O SDK usa os modelos da OpenAI, o que exige uma chave de API configurada como variável de ambiente. Siga a documentação oficial e nunca escreva a chave dentro do código.

```bash
pip install openai-agents
```

## O código

```python
from agents import Agent, Runner

agente = Agent(
    name="Tutor",
    instructions="Você explica conceitos de IA em português, em até três frases.",
)

resultado = Runner.run_sync(agente, "O que é um token?")
print(resultado.final_output)
```

## Lendo o código

- `Agent` reúne o que define o agente: um nome e as **instruções**, que orientam o comportamento em todas as respostas.
- `Runner.run_sync` executa o agente com um pedido e espera terminar.
- `final_output` é a resposta final, depois de todos os passos internos.

## O que vem depois

Agentes ganham utilidade quando recebem **ferramentas** e quando um agente **repassa** a tarefa a outro, mais especializado. O SDK também registra cada passo da execução, o que ajuda a entender por que um resultado saiu de certa forma.

## Atenção à versão

Este exemplo segue o guia de início do repositório oficial do SDK, consultado em novembro de 2026. Confira a documentação atual antes de usar em um projeto.
