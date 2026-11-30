## O que você vai fazer

Criar um endereço no seu projeto Next.js que responde em JSON. É nesse tipo de rota, executada no servidor, que uma aplicação web chama um modelo de linguagem sem expor a chave de API ao navegador.

## Onde fica o arquivo

No roteador de aplicativo do Next.js, o caminho da pasta define o endereço. Um arquivo em `app/api/ola/route.ts` responde em `/api/ola`.

## O código

```typescript
export async function GET() {
  return Response.json({ mensagem: "Olá do servidor" });
}

export async function POST(requisicao: Request) {
  const { texto } = await requisicao.json();

  if (typeof texto !== "string" || !texto.trim()) {
    return Response.json({ erro: "Envie um campo de texto." }, { status: 400 });
  }

  return Response.json({ recebido: texto, caracteres: texto.length });
}
```

## Lendo o código

- Cada função exportada com o nome de um método (`GET`, `POST`) atende a esse tipo de requisição.
- `Response.json` devolve um objeto como JSON.
- A rota `POST` **valida** o que recebeu antes de usar. Dados que chegam de fora nunca devem ser tratados como confiáveis.

## Testar

Com o servidor de desenvolvimento rodando:

```bash
curl http://localhost:3000/api/ola
```

## Próximo passo

No lugar de devolver a contagem de caracteres, a rota `POST` chamaria a API de um modelo, lendo a chave de uma variável de ambiente do servidor. O navegador conversa só com a sua rota.

## Atenção à versão

O Next.js muda entre versões. Confira a documentação oficial da versão que você instalou.
