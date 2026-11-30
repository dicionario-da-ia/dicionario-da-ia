## O que você vai fazer

Criar uma tabela para guardar termos de um glossário, inserir alguns registros e consultá-los.

## Criar a tabela

```sql
CREATE TABLE termos (
    id         SERIAL PRIMARY KEY,
    nome       TEXT NOT NULL UNIQUE,
    categoria  TEXT NOT NULL,
    definicao  TEXT NOT NULL,
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

- `SERIAL PRIMARY KEY` cria um identificador numérico gerado automaticamente.
- `NOT NULL` impede registros incompletos.
- `UNIQUE` impede dois termos com o mesmo nome.

## Inserir registros

```sql
INSERT INTO termos (nome, categoria, definicao) VALUES
    ('Token', 'modelos', 'Pedaço de texto processado pelo modelo.'),
    ('RAG', 'tecnicas', 'Busca em documentos antes de gerar a resposta.'),
    ('Alucinação', 'seguranca', 'Informação falsa apresentada como verdadeira.');
```

## Consultar

```sql
SELECT nome, definicao
FROM termos
WHERE categoria = 'modelos'
ORDER BY nome;
```

A consulta devolve só os termos da categoria pedida, em ordem alfabética.

## Contar por categoria

```sql
SELECT categoria, COUNT(*) AS total
FROM termos
GROUP BY categoria
ORDER BY total DESC;
```

## Por que as restrições importam

Regras como `NOT NULL` e `UNIQUE` ficam no próprio banco. Mesmo que um programa, ou um código gerado por IA, tente gravar um dado inválido, o banco recusa. É uma proteção que não depende de quem escreveu a aplicação.
