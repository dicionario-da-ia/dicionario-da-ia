## O que você vai fazer

Executar um modelo de linguagem aberto no seu próprio computador. Nada do que você digitar sai da máquina, o que é útil para estudar e para testar com dados que não devem ir para a nuvem.

## Antes de começar

Instale o Ollama seguindo as instruções da documentação oficial para o seu sistema. Modelos locais ocupam alguns gigabytes em disco e exigem memória; escolha um modelo compatível com o seu computador na biblioteca do Ollama.

## Baixar e conversar

No terminal, troque `nome-do-modelo` pelo modelo escolhido:

```bash
ollama pull nome-do-modelo
ollama run nome-do-modelo
```

O primeiro comando baixa o modelo. O segundo abre uma conversa no terminal. Para sair, digite `/bye`.

## Ver o que está instalado

```bash
ollama list
```

## Usar pela API local

Enquanto o Ollama está em execução, ele responde em `http://localhost:11434`. Isso permite que seus programas usem o modelo:

```bash
curl http://localhost:11434/api/generate -d '{
  "model": "nome-do-modelo",
  "prompt": "Explique o que é um token em uma frase.",
  "stream": false
}'
```

A resposta vem em JSON, com o texto gerado no campo `response`. O tutorial sobre APIs mostra a mesma chamada em Python.

## O que esperar

Modelos que cabem em um computador pessoal são, em geral, menores que os oferecidos em serviços na nuvem. As respostas podem ser mais lentas e menos precisas. Para aprender como tudo funciona, são mais que suficientes.
