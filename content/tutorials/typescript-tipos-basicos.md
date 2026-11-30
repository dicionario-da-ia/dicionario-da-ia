## O que você vai fazer

Descrever o formato de uma mensagem de conversa com uma `interface` e escrever uma função que só aceita dados nesse formato.

## O código

```typescript
interface Mensagem {
  papel: "usuario" | "assistente";
  texto: string;
}

function resumir(mensagens: Mensagem[]): string {
  const doUsuario = mensagens.filter((m) => m.papel === "usuario").length;
  return `${mensagens.length} mensagens, ${doUsuario} do usuário`;
}

const conversa: Mensagem[] = [
  { papel: "usuario", texto: "O que é um token?" },
  { papel: "assistente", texto: "É um pedaço de texto que o modelo processa." },
];

console.log(resumir(conversa));
```

## Lendo o código

- `interface Mensagem` declara que toda mensagem tem um `papel` e um `texto`.
- `"usuario" | "assistente"` restringe o papel a esses dois valores. Qualquer outro texto é apontado como erro.
- `Mensagem[]` significa "uma lista de mensagens".

## Por que isso ajuda

Se você escrever `papel: "sistema"` ou esquecer o campo `texto`, o editor avisa antes de o programa rodar. Em projetos com IA, em que os dados passam por várias etapas, esse aviso antecipado evita muitos erros.

## Experimente

Acrescente um campo opcional `data?: string` à interface e veja que as mensagens existentes continuam válidas.
