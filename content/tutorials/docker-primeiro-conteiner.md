## O que você vai fazer

Empacotar um script Python em uma imagem e executá-lo em um contêiner. O programa roda isolado do resto do computador e do mesmo jeito em qualquer máquina com Docker.

## O script

Em uma pasta vazia, crie `ola.py`:

```python
import platform

print("Olá de dentro do contêiner!")
print("Python", platform.python_version())
```

## A receita

Na mesma pasta, crie um arquivo chamado `Dockerfile`, sem extensão:

```dockerfile
FROM python:3.13-slim

WORKDIR /app
COPY ola.py .

CMD ["python", "ola.py"]
```

- `FROM` escolhe a imagem de base, que já traz o Python instalado.
- `WORKDIR` define a pasta de trabalho dentro do contêiner.
- `COPY` leva o script para dentro da imagem.
- `CMD` diz o que executar quando o contêiner iniciar.

## Construir e executar

```bash
docker build -t meu-ola .
docker run --rm meu-ola
```

O primeiro comando monta a imagem e lhe dá o nome `meu-ola`. O segundo cria um contêiner a partir dela, executa o script e, por causa de `--rm`, remove o contêiner ao terminar.

## Por que isso importa para IA

Contêineres resolvem dois problemas comuns: "na minha máquina funciona" e a execução de código em que você ainda não confia. Rodar um programa gerado por IA dentro de um contêiner, sem acesso aos seus arquivos, limita o estrago de um erro.

## Experimente

Altere a mensagem em `ola.py`, construa a imagem de novo e execute. A mudança só aparece depois do novo `docker build`.
