## O que é uma API

Uma API é a forma como um programa pede algo a outro. Quando um aplicativo envia um texto a um modelo de linguagem e recebe a resposta, ele está usando uma API.

A maioria das APIs de modelos segue o mesmo desenho: você envia uma **requisição** com dados em JSON e recebe uma **resposta** também em JSON.

## A requisição

Uma requisição tem um endereço, um método e um corpo. Para gerar um texto, o corpo costuma informar qual modelo usar e qual é o pedido:

```json
{
  "model": "nome-do-modelo",
  "prompt": "Explique o que é um token em uma frase.",
  "stream": false
}
```

## Fazendo a chamada

O exemplo abaixo usa apenas a biblioteca padrão do Python e chama a API local do Ollama, que roda no seu próprio computador. Veja o tutorial sobre Ollama para deixá-la disponível.

```python
import json
import urllib.request

URL = "http://localhost:11434/api/generate"
corpo = {"model": "nome-do-modelo", "prompt": "Explique o que é um token em uma frase.", "stream": False}

requisicao = urllib.request.Request(
    URL,
    data=json.dumps(corpo).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(requisicao) as resposta:
    dados = json.load(resposta)

print(dados["response"])
```

Troque `nome-do-modelo` pelo modelo que você baixou.

## O que muda em serviços na nuvem

Serviços hospedados exigem uma **chave de API** enviada em um cabeçalho. Essa chave é como uma senha: nunca a escreva direto no código nem a publique em um repositório. O formato exato do corpo e da resposta varia; consulte a documentação do serviço escolhido.
