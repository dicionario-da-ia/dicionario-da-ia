## O que você vai fazer

Guardar anotações em um banco de dados que é apenas um arquivo. O módulo `sqlite3` já vem com o Python, então não há nada a instalar.

## O código

```python
import sqlite3

conexao = sqlite3.connect("anotacoes.db")

conexao.execute("""
    CREATE TABLE IF NOT EXISTS anotacoes (
        id     INTEGER PRIMARY KEY,
        texto  TEXT NOT NULL
    )
""")

nova = "Revisar a aula sobre tokens"
conexao.execute("INSERT INTO anotacoes (texto) VALUES (?)", (nova,))
conexao.commit()

for id_, texto in conexao.execute("SELECT id, texto FROM anotacoes ORDER BY id"):
    print(id_, texto)

conexao.close()
```

## Lendo o código

- `connect` abre o arquivo `anotacoes.db`, criando-o se não existir.
- `CREATE TABLE IF NOT EXISTS` permite executar o programa várias vezes sem erro.
- `commit` grava as alterações em disco.

## O detalhe mais importante

Repare no `?` da linha de inserção. O valor não é colado dentro do texto do comando: ele é passado **separado**, como parâmetro.

Montar o comando juntando textos, como em `"... VALUES ('" + nova + "')"`, abre espaço para um ataque chamado injeção de SQL, em que um valor malicioso altera o comando. Usar `?` evita isso. Ao revisar código gerado por IA que acessa um banco, esta é uma das primeiras coisas a conferir.

## Experimente

Execute o programa duas vezes. Na segunda, a lista mostra duas anotações: os dados ficaram no arquivo.
